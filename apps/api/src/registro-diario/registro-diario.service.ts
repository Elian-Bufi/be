import { Injectable } from '@nestjs/common';
import {
  CAPACIDAD_NOTA_DEL_DIA,
  CodigoDeError,
  DIAS_DEL_REGISTRO_DIARIO,
  DIAS_MAXIMOS_DEL_REGISTRO_DIARIO,
  diaCargable,
  diaVacio,
  desdeCuandoLosRecibe,
  GuardarDiaDelRegistroRequestSchema,
  mismosValores,
  normalizarNotaDelDia,
  sumarDias,
  type DiaDelRegistro,
  type DiaDelRegistroParaElProfesional,
  type MiRegistroDiarioResponse,
  type RegistroDiarioDeLaPersonaResponse,
  type RenglonDeLaAutorizacion,
  type ValoresDelDia,
} from '@be/domain';
import { Prisma, type RegistroDiario as FilaDelRegistro } from '@prisma/client';
import { PdpService } from '../autorizacion/pdp.service';
import { exigirA3Vigente } from '../consentimiento/a3-del-titular';
import { autorizacionVigente, profesionalesApi, profesionalesDeLaPersona, tomarLaAutorizacion } from '../formularios/habitos-de-la-persona';
import { inicioDe } from '../historia-anterior/autorizaciones';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { fechaLocalEn, ZONA_POR_DEFECTO } from '../nutricion/zona';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDelRegistroDiario, esUuid } from './ejecutor';

type Tx = Prisma.TransactionClient;

/** La persona carga y lee lo suyo; el profesional lee lo que ella le comparte con sus hábitos. */
const CASO_DE_USO = 'DL-209';
const RECURSO = 'RegistroDiario';
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const fechaDe = (d: Date): string => d.toISOString().slice(0, 10);
const comoFecha = (f: string): Date => new Date(`${f}T00:00:00.000Z`);
const token = (n: number): string => `v${n}`;

/** Una fecha civil que existe («2026-02-31» no se corre al mes siguiente). */
const fechaValida = (f: unknown): f is string => typeof f === 'string' && FECHA.test(f) && !Number.isNaN(comoFecha(f).getTime()) && fechaDe(comoFecha(f)) === f;

/** El 404 de lo inexistente, idéntico, cuando la persona no le comparte sus hábitos a este profesional: el motivo, solo en la auditoría. */
const noLoComparte = (): ErrorDeApi => new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'REGISTRO_DIARIO_NO_COMPARTIDO');

const decimal = (x: number | null): Prisma.Decimal | null => (x === null ? null : new Prisma.Decimal(x.toFixed(2)));
const numero = (x: Prisma.Decimal | null): number | null => (x === null ? null : Number(x));

function valoresDe(f: FilaDelRegistro): ValoresDelDia {
  return { steps: f.pasos, weightKg: numero(f.pesoKg), sleepHours: numero(f.horasDeSueno) };
}

/**
 * Un día como lo ve la persona. DL-225: con la nota solo si su cliente declara `CAPACIDAD_NOTA_DEL_DIA`; la APK anterior
 * valida el día con un objeto estricto que no la conoce, y recibe la forma de siempre.
 */
function diaApi(f: FilaDelRegistro, ctx: ContextoDeSolicitud): DiaDelRegistro {
  const nota = ctx.capacidades.has(CAPACIDAD_NOTA_DEL_DIA) ? { note: f.nota } : {};
  return { date: fechaDe(f.fecha), version: token(f.version), ...valoresDe(f), ...nota, provenance: 'SELF_REPORTED', recordedAt: f.momentoDeRegistro.toISOString() };
}

/** Un día como lo ve el profesional, con la nota del día (DL-225) siempre: la lee el website, que se despliega con la API. */
function diaParaElProfesional(f: FilaDelRegistro): DiaDelRegistroParaElProfesional {
  return { date: fechaDe(f.fecha), ...valoresDe(f), note: f.nota, provenance: 'SELF_REPORTED', recordedAt: f.momentoDeRegistro.toISOString() };
}

/** Si un día guardado no tiene nada: ni los tres datos ni la nota (DL-225). */
const filaVacia = (f: FilaDelRegistro): boolean => diaVacio({ ...valoresDe(f), note: f.nota });

/** El cerrojo de un día de una persona: ordena dos escrituras del mismo día (la segunda lee la versión que dejó la primera). */
async function tomarElDia(tx: Tx, personaId: string, fecha: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`registro-diario|${personaId}|${fecha}`}, 0))`;
}

function vigenteDelDia(tx: Tx, personaId: string, fecha: string): Promise<FilaDelRegistro | null> {
  return tx.registroDiario.findFirst({ where: { asesoradoId: personaId, fecha: comoFecha(fecha) }, orderBy: { version: 'desc' } });
}

/** Lo vigente de cada día del período (la versión más alta de cada fecha), del más nuevo al más viejo. */
async function vigentesDelPeriodo(tx: Tx, personaId: string, desde: string, hasta: string): Promise<FilaDelRegistro[]> {
  const filas = await tx.registroDiario.findMany({
    where: { asesoradoId: personaId, fecha: { gte: comoFecha(desde), lte: comoFecha(hasta) } },
    orderBy: [{ fecha: 'desc' }, { version: 'desc' }],
  });
  const vistas = new Set<string>();
  return filas.filter((f) => {
    const clave = fechaDe(f.fecha);
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}

/**
 * El primer día civil (en `ZONA_POR_DEFECTO`) que el profesional ve del registro diario: el de `sharedSince`, o el del
 * comienzo del vínculo que hoy lo deja ver si es posterior (el componente más antiguo de los que el PDP permite y la
 * autorización lo nombra incluido). Un componente se crea al aceptarse, así que su comienzo es el de `inicioDe`.
 */
async function primerDiaQueVe(tx: Tx, profesionalId: string, permitidos: readonly string[], renglones: readonly RenglonDeLaAutorizacion[], sharedSince: string): Promise<string> {
  const ids = new Set(permitidos);
  const nombrados = [...new Set(renglones.filter((r) => r.profesionalId === profesionalId && r.incluido && ids.has(r.alcanceDeVinculoId)).map((r) => r.alcanceDeVinculoId))];
  const componentes = await tx.alcanceDeVinculo.findMany({ where: { id: { in: nombrados } }, select: { momentoDeOcurrencia: true, momentoDeRegistro: true } });
  const delCompartir = fechaLocalEn(new Date(sharedSince), ZONA_POR_DEFECTO);
  const inicios = componentes.map((c) => inicioDe(c).getTime());
  if (inicios.length === 0) return delCompartir;
  const delVinculo = fechaLocalEn(new Date(Math.min(...inicios)), ZONA_POR_DEFECTO);
  return delVinculo > delCompartir ? delVinculo : delCompartir;
}

/**
 * DL-209 · API-DIA-01 a 03: el registro diario de la persona (pasos, peso y horas de sueño). Lo que garantiza, con la base
 * detrás (migración 20261202120000):
 * - **es de la persona**: solo ella lo lee entero (con la versión de cada día) y lo escribe, con su A3 vigente (08:406).
 *   Cada escritura es una versión nueva del día, con Idempotency-Key, la versión que se vio y la auditoría;
 * - **corregir no pisa**: la versión anterior queda; guardar lo mismo que está no agrega nada; el futuro, nunca, y hacia
 *   atrás hasta `DIAS_HACIA_ATRAS_DEL_REGISTRO_DIARIO` días (la base exige que la fecha no sea posterior al día local de
 *   la hora de la base, que es la que se escribe);
 * - **el profesional** lo ve solo si la persona le comparte sus hábitos (la misma autorización y la misma regla que
 *   API-HBT-05, sin un consentimiento nuevo) y el PDP lo permite hoy. Si no, el mismo 404 que lo inexistente. Retirar la
 *   autorización corta en el momento: el cerrojo compartido la ordena con la lectura. Ve lo vigente de cada día, sin las
 *   correcciones.
 * - **la nota del día para sus profesionales** (DL-225, migración 20261204120000) viaja con el día y sigue las mismas
 *   reglas: cada cambio es una versión nueva, la anterior queda, y la ve quien ve los otros datos. Un guardado sin `note`
 *   no la toca. No genera novedades, avisos push ni correos.
 */
@Injectable()
export class RegistroDiarioService {
  constructor(
    private readonly ejecutor: EjecutorDelRegistroDiario,
    private readonly pdp: PdpService,
  ) {}

  // ─── API-DIA-01 · mis últimos días ──────────────────────────────────────────────────────────
  mio(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<MiRegistroDiarioResponse> {
    return this.ejecutor.leer({
      operacion: 'API-DIA-01',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        const personaId = actor.identidadId;
        await exigirA3Vigente(tx, personaId);
        const hoy = fechaLocalEn(await momentoDeLaBase(tx));
        const [filas, vigente, profesionales] = await Promise.all([
          vigentesDelPeriodo(tx, personaId, sumarDias(hoy, -(DIAS_DEL_REGISTRO_DIARIO - 1)), hoy),
          autorizacionVigente(tx, personaId),
          profesionalesDeLaPersona(tx, personaId),
        ]);
        const reciben = profesionalesApi(profesionales, vigente).filter((p) => p.sharing === 'RECEIVES' && p.link === 'ACTIVE').length;
        const status = !vigente ? 'NOT_GIVEN' : vigente.fila.estado === 'ACTIVA' ? 'ACTIVE' : 'WITHDRAWN';
        return { data: { today: hoy, days: filas.map((f) => diaApi(f, ctx)), sharing: { status, receivingProfessionals: reciben } } };
      },
    });
  }

  // ─── API-DIA-02 · guardar o corregir un día ─────────────────────────────────────────────────
  guardar(actor: ActorAutenticado, fecha: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    if (!fechaValida(fecha)) throw errores.solicitudInvalida([{ code: 'INVALID_DATE', path: 'date' }]);
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-DIA-02',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: GuardarDiaDelRegistroRequestSchema,
      cuerpo,
      huellaExtra: { date: fecha },
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        // Una escritura propia que no pasa por el PDP: el A3, con el acto tomado (DL-115). Después, el día.
        await exigirA3Vigente(tx, personaId, { bloquear: true });
        await tomarElDia(tx, personaId, fecha);
        const momento = await momentoDeLaBase(tx);
        if (!diaCargable(fecha, fechaLocalEn(momento))) throw errores.solicitudInvalida([{ code: 'DATE_OUT_OF_RANGE', path: 'date' }]);
        const vigente = await vigenteDelDia(tx, personaId, fecha);
        // Lo que se vio tiene que ser lo vigente: si entró otra versión (otro teléfono), no se pisa en silencio.
        if ((vigente ? token(vigente.version) : null) !== pedido.expectedVersion) throw errores.conflictoDeVersion();
        const valores: ValoresDelDia = { steps: pedido.steps, weightKg: pedido.weightKg, sleepHours: pedido.sleepHours };
        // DL-225: la nota ausente no se toca (pasa la vigente a la versión nueva: una APK que no la conoce no la borra);
        // null, vacía o en blanco la borra; un texto la reemplaza, limpio.
        const nota = pedido.note === undefined ? (vigente?.nota ?? null) : normalizarNotaDelDia(pedido.note);
        if (vigente && mismosValores(valoresDe(vigente), valores) && vigente.nota === nota) {
          return { estadoHttp: 200, cuerpo: { data: diaApi(vigente, ctx) }, sujetoId: personaId, recurso: { tipo: RECURSO, id: vigente.id } };
        }
        if (!vigente && diaVacio({ ...valores, note: nota })) throw errores.solicitudInvalida([{ code: 'DAILY_LOG_EMPTY', path: '' }]);
        const fila = await tx.registroDiario.create({
          data: {
            asesoradoId: personaId,
            fecha: comoFecha(fecha),
            version: (vigente?.version ?? 0) + 1,
            pasos: valores.steps,
            pesoKg: decimal(valores.weightKg),
            horasDeSueno: decimal(valores.sleepHours),
            nota,
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
            momentoDeOcurrencia: momento,
          },
        });
        return { estadoHttp: 200, cuerpo: { data: diaApi(fila, ctx) }, sujetoId: personaId, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-DIA-03 · lo que ve el profesional ──────────────────────────────────────────────────
  deLaPersona(actor: ActorAutenticado, adviseeId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<RegistroDiarioDeLaPersonaResponse> {
    const { periodStart, periodEnd, ...resto } = query;
    sinParametrosDeQuery(resto);
    if (typeof periodStart !== 'string' || typeof periodEnd !== 'string') throw errores.solicitudInvalida([{ code: 'PERIOD_REQUIRED', path: 'periodStart' }]);
    for (const [path, f] of [['periodStart', periodStart], ['periodEnd', periodEnd]] as const) {
      if (!fechaValida(f)) throw errores.solicitudInvalida([{ code: 'INVALID_DATE', path }]);
    }
    const dias = (comoFecha(periodEnd).getTime() - comoFecha(periodStart).getTime()) / 86_400_000;
    if (dias < 0 || dias >= DIAS_MAXIMOS_DEL_REGISTRO_DIARIO) throw errores.solicitudInvalida([{ code: 'PERIOD_INVALID', path: 'periodEnd' }]);
    return this.ejecutor.leer({
      operacion: 'API-DIA-03',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: RECURSO, id: adviseeId },
      lectura: async (tx) => {
        if (!esUuid(adviseeId)) throw this.ejecutor.noRevelable({ operacion: 'API-DIA-03', actorId: actor.identidadId, recurso: null }, ctx);
        const personaId = adviseeId.toLowerCase();
        // El PDP primero, para el par: vínculo aceptado (ni en pausa ni terminado), B2, cuentas y el A3 de la persona. Sin
        // ningún alcance permitido, el 404 con la decisión registrada. Cada lectura queda en el registro de accesos.
        const permitidos = await this.pdp.decidirAlgunAlcanceEnTransaccion(
          tx,
          { operacion: 'API-DIA-03', actorDeLaDecision: actor.identidadId, profesionalId: actor.identidadId, titularId: personaId, recurso: { tipo: RECURSO, id: personaId } },
          ctx,
        );
        // La autorización de los hábitos, con su cerrojo compartido: un retiro que empezó antes ya está confirmado.
        await tomarLaAutorizacion(tx, personaId, 'leer');
        const vigente = await autorizacionVigente(tx, personaId);
        const desde = desdeCuandoLosRecibe(actor.identidadId, permitidos.map((p) => p.alcanceDeVinculoId), vigente?.renglones ?? null);
        if (desde === null) throw noLoComparte();
        // DL-209 (revisión de #358): ve el registro desde que la persona le comparte sus hábitos, no un año para atrás
        // (DL-165 D-9: lo actual). Si el vínculo que hoy lo deja ver empezó después (un componente sumado que heredó el
        // «desde» de otro ya terminado), corta en la más tardía de las dos. Lo anterior lo decide Dirección.
        const visibleDesde = await primerDiaQueVe(tx, actor.identidadId, permitidos.map((p) => p.alcanceDeVinculoId), vigente?.renglones ?? [], desde);
        const inicio = periodStart < visibleDesde ? visibleDesde : periodStart;
        const filas = inicio > periodEnd ? [] : await vigentesDelPeriodo(tx, personaId, inicio, periodEnd);
        const conDatos = filas.filter((f) => !filaVacia(f)).reverse();
        return {
          data: { sharedSince: desde, visibleFrom: visibleDesde, period: { start: periodStart, end: periodEnd, timeZone: ZONA_POR_DEFECTO }, days: conDatos.map(diaParaElProfesional) },
        };
      },
    });
  }
}
