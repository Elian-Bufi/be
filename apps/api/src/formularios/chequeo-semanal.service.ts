import { Injectable } from '@nestjs/common';
import {
  chequeoDeHoy,
  CodigoDeError,
  ConfigurarChequeoRequestSchema,
  evaluarAutorizacion,
  proximaFechaDelChequeo,
  ResponderChequeoRequestSchema,
  SEMANAS_DEL_CHEQUEO,
  semanasDelChequeo,
  type Alcance,
  type ChequeoDeLaPersonaResponse,
  type ChequeoEncendido,
  type ChequeoRespondido,
  type DiaDelChequeo,
  type LoQueMasCosto,
  type MiChequeoResponse,
  type NivelDelChequeo,
} from '@be/domain';
import type { LoQueMasCostoEnLaSemana, NivelDelChequeoSemanal, Prisma, RespuestaDeChequeoSemanal } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PdpService } from '../autorizacion/pdp.service';
import { exigirA3Vigente } from '../consentimiento/a3-del-titular';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { fechaLocalEn } from '../nutricion/zona';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { esUuid, EjecutorDeFormularios } from './ejecutor';
import { registrarEventoDeFormulario } from './eventos';
import { profesionalesDeLaPersona } from './habitos-de-la-persona';

type Tx = Prisma.TransactionClient;

const DE_LA_PERSONA = 'UC-P33';
const DEL_PROFESIONAL = 'UC-P32';
/** Las áreas desde las que se pide. Antropometría no lleva un seguimiento propio (06 §8.9). */
const AREAS: readonly Alcance[] = ['NUTRICION', 'ENTRENAMIENTO'];

const NIVEL_API: Readonly<Record<NivelDelChequeoSemanal, NivelDelChequeo>> = { BAJO: 'LOW', MEDIO: 'MEDIUM', ALTO: 'HIGH' };
const NIVEL_DE_LA_BASE: Readonly<Record<NivelDelChequeo, NivelDelChequeoSemanal>> = { LOW: 'BAJO', MEDIUM: 'MEDIO', HIGH: 'ALTO' };
const COSTO_API: Readonly<Record<LoQueMasCostoEnLaSemana, LoQueMasCosto>> = {
  NADA: 'NOTHING', HORARIOS: 'SCHEDULE', COCINAR: 'COOKING', FIN_DE_SEMANA: 'WEEKEND', CANTIDADES: 'PORTIONS', ENTRENAR: 'TRAINING',
};
const COSTO_DE_LA_BASE: Readonly<Record<LoQueMasCosto, LoQueMasCostoEnLaSemana>> = {
  NOTHING: 'NADA', SCHEDULE: 'HORARIOS', COOKING: 'COCINAR', WEEKEND: 'FIN_DE_SEMANA', PORTIONS: 'CANTIDADES', TRAINING: 'ENTRENAR',
};

/** Una columna DATE, ida y vuelta, sin pasar por la zona del proceso. */
const dia = (d: Date): string => d.toISOString().slice(0, 10);
const comoFecha = (f: string): Date => new Date(`${f}T00:00:00.000Z`);

const respuestaApi = (r: RespuestaDeChequeoSemanal): ChequeoRespondido => ({
  hunger: NIVEL_API[r.hambre],
  energy: NIVEL_API[r.energia],
  rest: NIVEL_API[r.descanso],
  hardest: COSTO_API[r.loQueMasCosto],
  message: r.mensaje,
  answeredAt: r.momentoDeRegistro.toISOString(),
  corrected: r.version > 1,
});

/** La versión vigente de cada fecha, de la más nueva a la más vieja. `filas` viene por fecha y versión, descendentes. */
function vigentesPorFecha(filas: readonly RespuestaDeChequeoSemanal[]): RespuestaDeChequeoSemanal[] {
  const vistas = new Set<string>();
  return filas.filter((r) => {
    const f = dia(r.fecha);
    if (vistas.has(f)) return false;
    vistas.add(f);
    return true;
  });
}

/** Las últimas respuestas de cada chequeo. El tope alcanza con holgura: una fecha se corrige pocas veces. */
const ULTIMAS_RESPUESTAS = { orderBy: [{ fecha: 'desc' as const }, { version: 'desc' as const }], take: 60 };

interface ChequeoDeLaPersonaHoy {
  readonly encendido: ChequeoEncendido;
  readonly profesional: { readonly identityId: string; readonly displayName: string };
  readonly vigentes: readonly RespuestaDeChequeoSemanal[];
}

/**
 * API-CHS-01 a 04 — el chequeo semanal (DL-261). Lo que garantiza este servicio, con la base detrás:
 * - **el profesional** lo enciende y lo lee solo si hoy acompaña a la persona en Nutrición o en Entrenamiento, con el PDP
 *   permitido. Si no, el 404 de lo inexistente. Ve lo que se le respondió a él: de otro profesional no se entera;
 * - **la persona** responde una vez aunque se lo pidan dos, y sabe quiénes lo leen antes de enviar. A quien ya no la
 *   acompaña no le llega, aunque el chequeo haya quedado encendido;
 * - corregir es una versión nueva de la misma fecha: la respuesta anterior queda.
 */
@Injectable()
export class ChequeoSemanalService {
  constructor(
    private readonly ejecutor: EjecutorDeFormularios,
    private readonly pdp: PdpService,
  ) {}

  // ─── API-CHS-01 ──────────────────────────────────────────────────────────
  deLaPersona(actor: ActorAutenticado, adviseeId: string, ctx: ContextoDeSolicitud): Promise<ChequeoDeLaPersonaResponse> {
    return this.ejecutor.leer({
      operacion: 'API-CHS-01',
      casoDeUso: DEL_PROFESIONAL,
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      lectura: async (tx) => {
        const personaId = await this.exigirQueLaAcompane(tx, 'API-CHS-01', actor.identidadId, adviseeId, ctx);
        return { data: await this.estado(tx, actor.identidadId, personaId) };
      },
    });
  }

  // ─── API-CHS-02 ──────────────────────────────────────────────────────────
  configurar(actor: ActorAutenticado, adviseeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-CHS-02',
      casoDeUso: DEL_PROFESIONAL,
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      clave,
      esquema: ConfigurarChequeoRequestSchema,
      cuerpo,
      huellaExtra: { adviseeId },
      efecto: async (tx, pedido, procedencia) => {
        const yo = actor.identidadId;
        const personaId = await this.exigirQueLaAcompane(tx, 'API-CHS-02', yo, adviseeId, ctx);
        await tomarLosChequeos(tx, personaId);
        const antes = await tx.chequeoSemanal.findUnique({ where: { profesionalId_asesoradoId: { profesionalId: yo, asesoradoId: personaId } } });
        const estado = pedido.status === 'ON' ? 'ENCENDIDO' : 'APAGADO';
        const elDia = pedido.status === 'ON' ? pedido.weekday : (antes?.dia ?? null);
        // Apagar lo que nunca se encendió, o repetir lo mismo, no deja un hecho: ya estaba así.
        const igual = elDia === null || (antes !== null && antes.estado === estado && antes.dia === elDia);
        if (igual) return { estadoHttp: 200, cuerpo: { data: await this.estado(tx, yo, personaId) }, sujetoId: personaId, recurso: antes ? { tipo: 'ChequeoSemanal', id: antes.id } : { tipo: 'Asesorado', id: personaId } };

        const momento = await momentoDeLaBase(tx);
        const datos = { estado, dia: elDia, desde: comoFecha(fechaLocalEn(momento)), momentoDeActualizacion: momento } as const;
        const fila = antes
          ? await tx.chequeoSemanal.update({ where: { id: antes.id }, data: pedido.status === 'ON' ? datos : { estado, momentoDeActualizacion: momento } })
          : await tx.chequeoSemanal.create({ data: { ...datos, profesionalId: yo, asesoradoId: personaId } });
        await registrarEventoDeFormulario(tx, {
          tipo: pedido.status === 'OFF' ? 'ChequeoSemanalApagado' : antes?.estado === 'ENCENDIDO' ? 'ChequeoSemanalCambiado' : 'ChequeoSemanalEncendido',
          profesionalId: yo,
          asesoradoId: personaId,
          recurso: { tipo: 'ChequeoSemanal', id: fila.id },
          estadoPrevio: antes ? `${antes.estado}|${antes.dia}` : null,
          estadoPosterior: `${fila.estado}|${fila.dia}`,
          actorId: yo,
          procedencia,
          momento,
        });
        return { estadoHttp: 200, cuerpo: { data: await this.estado(tx, yo, personaId) }, sujetoId: personaId, recurso: { tipo: 'ChequeoSemanal', id: fila.id } };
      },
    });
  }

  // ─── API-CHS-03 ──────────────────────────────────────────────────────────
  mio(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<MiChequeoResponse> {
    return this.ejecutor.leer({
      operacion: 'API-CHS-03',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        await exigirA3Vigente(tx, actor.identidadId);
        return { data: await this.loMio(tx, actor.identidadId) };
      },
    });
  }

  // ─── API-CHS-04 ──────────────────────────────────────────────────────────
  responder(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-CHS-04',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: ResponderChequeoRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        await exigirA3Vigente(tx, personaId, { bloquear: true });
        await tomarLosChequeos(tx, personaId);
        const chequeos = await this.chequeosDeLaPersona(tx, personaId);
        const hoy = chequeoDeHoy(chequeos.map((c) => c.encendido), fechaLocalEn(await momentoDeLaBase(tx)));
        // Lo que se vio tiene que ser lo que hoy pregunta: si llegó otro día, o el profesional lo apagó, se vuelve a leer.
        if (!hoy || hoy.date !== pedido.date) throw errores.conflictoDeVersion();
        const momento = await momentoDeLaBase(tx);
        const envioId = randomUUID();
        for (const destino of hoy.destinos) {
          const anterior = chequeos.find((c) => c.encendido.id === destino.id)?.vigentes.find((r) => dia(r.fecha) === destino.date);
          const fila = await tx.respuestaDeChequeoSemanal.create({
            data: {
              chequeoId: destino.id,
              envioId,
              fecha: comoFecha(destino.date),
              version: (anterior?.version ?? 0) + 1,
              hambre: NIVEL_DE_LA_BASE[pedido.hunger],
              energia: NIVEL_DE_LA_BASE[pedido.energy],
              descanso: NIVEL_DE_LA_BASE[pedido.rest],
              loQueMasCosto: COSTO_DE_LA_BASE[pedido.hardest],
              mensaje: pedido.message,
              procedencia: procedencia as unknown as Prisma.InputJsonValue,
              momentoDeRegistro: momento,
            },
          });
          await registrarEventoDeFormulario(tx, {
            tipo: anterior ? 'RespuestaDeChequeoCorregida' : 'RespuestaDeChequeoRegistrada',
            profesionalId: chequeos.find((c) => c.encendido.id === destino.id)?.profesional.identityId ?? null,
            asesoradoId: personaId,
            recurso: { tipo: 'RespuestaDeChequeoSemanal', id: fila.id },
            estadoPrevio: anterior ? `v${anterior.version}` : null,
            estadoPosterior: `v${fila.version}`,
            actorId: personaId,
            procedencia,
            momento,
          });
        }
        return { estadoHttp: 201, cuerpo: { data: await this.loMio(tx, personaId) }, sujetoId: personaId, recurso: { tipo: 'Asesorado', id: personaId } };
      },
    });
  }

  // ─── Lecturas ──────────────────────────────────────────────────────────

  /** El PDP de sus áreas, y que una sea Nutrición o Entrenamiento. Si no, el 404 de lo inexistente. */
  private async exigirQueLaAcompane(tx: Tx, operacion: string, yo: string, adviseeId: string, ctx: ContextoDeSolicitud): Promise<string> {
    if (!esUuid(adviseeId)) throw this.ejecutor.noRevelable({ operacion, actorId: yo, recurso: null }, ctx);
    const personaId = adviseeId.toLowerCase();
    const permitidos = await this.pdp.decidirAlgunAlcanceEnTransaccion(tx, { operacion, actorDeLaDecision: yo, profesionalId: yo, titularId: personaId, recurso: { tipo: 'Asesorado', id: personaId } }, ctx);
    if (!permitidos.some((p) => AREAS.includes(p.alcance))) throw new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'SIN_AREA_DEL_CHEQUEO');
    return personaId;
  }

  private async estado(tx: Tx, profesionalId: string, asesoradoId: string): Promise<ChequeoDeLaPersonaResponse['data']> {
    const fila = await tx.chequeoSemanal.findUnique({ where: { profesionalId_asesoradoId: { profesionalId, asesoradoId } }, include: { respuestas: ULTIMAS_RESPUESTAS } });
    if (!fila) return { status: 'OFF', weekday: null, nextDate: null, weeks: [] };
    const hoy = fechaLocalEn(await momentoDeLaBase(tx));
    const weekday = fila.dia as DiaDelChequeo;
    const vigentes = vigentesPorFecha(fila.respuestas);
    const porFecha = new Map(vigentes.map((r) => [dia(r.fecha), r] as const));
    const encendido = fila.estado === 'ENCENDIDO';
    const ultima = vigentes[0] ? dia(vigentes[0].fecha) : null;
    return {
      status: encendido ? 'ON' : 'OFF',
      weekday,
      nextDate: encendido ? proximaFechaDelChequeo(weekday, hoy, ultima) : null,
      weeks: semanasDelChequeo(encendido ? { weekday, since: dia(fila.desde) } : null, [...porFecha.keys()], hoy).map((date) => {
        const r = porFecha.get(date);
        return { date, answer: r ? respuestaApi(r) : null };
      }),
    };
  }

  /** Los chequeos encendidos de los profesionales que hoy la acompañan en Nutrición o en Entrenamiento, con el PDP permitido. */
  private async chequeosDeLaPersona(tx: Tx, personaId: string): Promise<ChequeoDeLaPersonaHoy[]> {
    const filas = await tx.chequeoSemanal.findMany({ where: { asesoradoId: personaId, estado: 'ENCENDIDO' }, include: { respuestas: ULTIMAS_RESPUESTAS }, orderBy: { momentoDeRegistro: 'asc' } });
    if (filas.length === 0) return [];
    const nombres = new Map((await profesionalesDeLaPersona(tx, personaId)).map((p) => [p.profesionalId, p.nombre] as const));
    const suyos: ChequeoDeLaPersonaHoy[] = [];
    for (const f of filas) {
      const nombre = nombres.get(f.profesionalId);
      if (nombre === undefined) continue;
      const hechos = await this.pdp.leerHechos(tx, f.profesionalId, personaId);
      if (!hechos.some((h) => AREAS.includes(h.operacion.alcance) && evaluarAutorizacion(h).permitida)) continue;
      const vigentes = vigentesPorFecha(f.respuestas);
      const ultima = vigentes[0] ?? null;
      suyos.push({
        encendido: { id: f.id, weekday: f.dia as DiaDelChequeo, since: dia(f.desde), ultima: ultima ? dia(ultima.fecha) : null, envio: ultima?.envioId ?? null },
        profesional: { identityId: f.profesionalId, displayName: nombre },
        vigentes,
      });
    }
    return suyos;
  }

  private async loMio(tx: Tx, personaId: string): Promise<MiChequeoResponse['data']> {
    const chequeos = await this.chequeosDeLaPersona(tx, personaId);
    const hoy = chequeoDeHoy(chequeos.map((c) => c.encendido), fechaLocalEn(await momentoDeLaBase(tx)));
    const deHoy = hoy ? chequeos.filter((c) => hoy.destinos.some((d) => d.id === c.encendido.id)) : [];
    const respondida = hoy?.respondido ? deHoy.flatMap((c) => c.vigentes).find((r) => dia(r.fecha) === hoy.date) : undefined;
    // Todo lo que contó, también a quien ya no la acompaña: es suyo. Cada envío, una sola vez.
    const filas = await tx.respuestaDeChequeoSemanal.findMany({ where: { chequeo: { asesoradoId: personaId } }, orderBy: [{ fecha: 'desc' }, { version: 'desc' }], take: 120 });
    const porChequeo = new Map<string, RespuestaDeChequeoSemanal[]>();
    for (const r of filas) porChequeo.set(r.chequeoId, [...(porChequeo.get(r.chequeoId) ?? []), r]);
    const envios = new Map<string, RespuestaDeChequeoSemanal>();
    for (const r of [...porChequeo.values()].flatMap(vigentesPorFecha)) {
      const otra = envios.get(r.envioId);
      if (!otra || r.fecha < otra.fecha) envios.set(r.envioId, r);
    }
    const anteriores = [...envios.values()].filter((r) => r.envioId !== respondida?.envioId).sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
    return {
      current: hoy ? { date: hoy.date, professionals: deHoy.map((c) => c.profesional), answer: respondida ? respuestaApi(respondida) : null } : null,
      history: anteriores.slice(0, SEMANAS_DEL_CHEQUEO).map((r) => ({ date: dia(r.fecha), answer: respuestaApi(r) })),
    };
  }
}

/** Ordena las escrituras de los chequeos de una persona: dos envíos a la vez no dejan dos respuestas de la misma fecha. */
async function tomarLosChequeos(tx: Tx, personaId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`chequeo-semanal|${personaId}`}, 0))`;
}
