import { Injectable } from '@nestjs/common';
import {
  conLetras,
  CorregirInformeRequestSchema,
  DescartarBorradorDeInformeRequestSchema,
  evidenciaExaminada,
  GuardarBorradorDeInformeRequestSchema,
  informeParaGuardar,
  problemasDelInforme,
  RECAP_POR_DEFECTO,
  serieDisponible,
  type AreaDelInforme,
  type BorradorDeInforme,
  type BorradorDeInformeResponse,
  type DecisionDelBorrador,
  type DisponibilidadDelInformeResponse,
  type EvidenciaExaminada,
  type InstantaneaDeLosGraficos,
  instantaneaDelInforme,
  type InformeDeRevision,
  type InformeParaLasSalidasResponse,
} from '@be/domain';
import { Prisma, type BorradorDeInformeDeRevision } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PdpService } from '../autorizacion/pdp.service';
import { exigirA3Vigente } from '../consentimiento/a3-del-titular';
import { EjecucionesDeEntrenamientoService } from '../entrenamiento/ejecuciones.service';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDelInforme } from './ejecutor';
import { FotosDeChequeoParaElInforme, type UsoDeLasFotos } from './fotos-de-chequeo';
import { ALCANCE_DEL_AREA, esUuid, InformeEnLaRevision } from './informe-en-la-revision';
import { InterruptorDelInforme } from './interruptor';
import { informeParaLasSalidas, type LectorDelInforme, type RevisionDelInforme } from './lectura-del-informe';

type Tx = Prisma.TransactionClient;

/** El caso de uso de cada área: la revisión de Nutrición (UC-P13) y la de Entrenamiento (UC-P18). */
const CASO_DE_USO: Readonly<Record<AreaDelInforme, string>> = { NUTRITION: 'UC-P13', TRAINING: 'UC-P18' };
const RECURSO_DEL_BORRADOR = 'BorradorDeInformeDeRevision';
const RECURSO_DE_LA_VERSION = 'VersionDeInformeDeRevision';

/** El área en la ruta del borrador: `nutrition` o `training`. Otra cosa no existe. */
function areaDeLaRuta(valor: string): AreaDelInforme {
  if (valor === 'nutrition') return 'NUTRITION';
  if (valor === 'training') return 'TRAINING';
  throw errores.recursoNoEncontrado();
}


interface ContenidoDelBorrador {
  readonly period: { readonly start: string; readonly end: string } | null;
  readonly report: InformeDeRevision;
  readonly decision: DecisionDelBorrador | null;
}

const diaValido = (f: string): boolean => {
  const d = new Date(`${f}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
};

/**
 * DL-236 (WP-INFORME-REVISION) · la familia INF: el interruptor, el borrador, la corrección y la lectura del informe de
 * revisión para las salidas. Registrar va con la revisión (API-NUT-18 y API-TRN-22, `InformeEnLaRevision`).
 *
 * - **El interruptor** (RF-INF-19): apagado para un profesional, sus operaciones del borrador y la corrección responden el
 *   404 de lo inexistente; lo ya registrado se sigue leyendo (API-INF-06 y 07).
 * - **El borrador** (RF-INF-13) es uno por profesional, persona y área, trabajo en curso: se reescribe con la versión que
 *   se vio (409 si otro guardado ganó) y se descarta al registrar. Lo decide el PDP del área, como la revisión.
 * - **El informe registrado es de solo agregar:** corregir suma una versión que remite a la anterior, con su motivo. La
 *   decisión de la revisión no cambia (está registrada y pudo aplicarse).
 */
@Injectable()
export class InformeDeRevisionService {
  constructor(
    private readonly ejecutor: EjecutorDelInforme,
    private readonly pdp: PdpService,
    private readonly interruptor: InterruptorDelInforme,
    private readonly fotos: FotosDeChequeoParaElInforme,
    private readonly enLaRevision: InformeEnLaRevision,
    private readonly ejecuciones: EjecucionesDeEntrenamientoService,
    private readonly prisma: PrismaService,
  ) {}

  // ─── API-INF-01 ─────────────────────────────────────────────────────────────────────────────
  disponibilidad(actor: ActorAutenticado): DisponibilidadDelInformeResponse {
    return { data: { enabled: this.interruptor.prendidoPara(actor.identidadId) } };
  }

  // ─── API-INF-02 ─────────────────────────────────────────────────────────────────────────────
  borrador(actor: ActorAutenticado, adviseeId: string, areaEnLaRuta: string, ctx: ContextoDeSolicitud): Promise<BorradorDeInformeResponse> {
    this.exigirPrendido(actor);
    const area = areaDeLaRuta(areaEnLaRuta);
    return this.ejecutor.leer({
      operacion: 'API-INF-02',
      casoDeUso: CASO_DE_USO[area],
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      lectura: async (tx) => {
        const personaId = await this.decidir(tx, 'API-INF-02', actor, adviseeId, area, ctx);
        const fila = await tx.borradorDeInformeDeRevision.findUnique({ where: { profesionalId_asesoradoId_alcance: { profesionalId: actor.identidadId, asesoradoId: personaId, alcance: ALCANCE_DEL_AREA[area] } } });
        return { data: fila ? borradorApi(fila, area) : null };
      },
    });
  }

  // ─── API-INF-03 ─────────────────────────────────────────────────────────────────────────────
  guardar(actor: ActorAutenticado, adviseeId: string, areaEnLaRuta: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    this.exigirPrendido(actor);
    const area = areaDeLaRuta(areaEnLaRuta);
    return this.ejecutor.escribir({
      operacion: 'API-INF-03',
      casoDeUso: CASO_DE_USO[area],
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      esquema: GuardarBorradorDeInformeRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const personaId = await this.decidir(tx, 'API-INF-03', actor, adviseeId, area, ctx);
        // Lo que no tiene sentido guardar así; lo que falta se acepta (es trabajo en curso).
        const problemas = problemasDelInforme(pedido.report, 'BORRADOR', { area, serieConocida: (id) => serieDisponible(id) !== null });
        if (pedido.period && (!diaValido(pedido.period.start) || !diaValido(pedido.period.end) || pedido.period.start > pedido.period.end)) problemas.push({ code: 'REPORT_PERIOD_INVALID', path: 'period' });
        if (problemas.length > 0) throw errores.validacionFallida(problemas);
        const clave = { profesionalId: actor.identidadId, asesoradoId: personaId, alcance: ALCANCE_DEL_AREA[area] };
        // El guardado se ordena con el anterior por la fila: dos pestañas a la vez no pisan una a la otra (la segunda, 409).
        await tx.$queryRaw`SELECT 1 FROM "borrador_de_informe_de_revision" WHERE "profesional_id" = ${clave.profesionalId}::uuid AND "asesorado_id" = ${clave.asesoradoId}::uuid AND "alcance" = ${clave.alcance}::"Alcance" FOR UPDATE`;
        const actual = await tx.borradorDeInformeDeRevision.findUnique({ where: { profesionalId_asesoradoId_alcance: clave } });
        if ((actual?.version ?? 0) !== pedido.expectedVersion) throw errores.conflictoDeVersion();
        const contenido: ContenidoDelBorrador = { period: pedido.period, report: informeParaGuardar(pedido.report), decision: pedido.decision };
        const momento = await momentoDeLaBase(tx);
        const fila = actual
          ? await tx.borradorDeInformeDeRevision.update({ where: { id: actual.id }, data: { contenido: contenido as unknown as Prisma.InputJsonValue, version: actual.version + 1, momentoDeActualizacion: momento } })
          : await tx.borradorDeInformeDeRevision
              .create({ data: { ...clave, contenido: contenido as unknown as Prisma.InputJsonValue, version: 1, momentoDeRegistro: momento, momentoDeActualizacion: momento } })
              .catch((e: unknown) => {
                // Dos primeros guardados a la vez: el segundo vio «sin borrador» y ya no es cierto.
                if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw errores.conflictoDeVersion();
                throw e;
              });
        return { estadoHttp: 200, cuerpo: { data: borradorApi(fila, area) }, sujetoId: personaId, recurso: { tipo: RECURSO_DEL_BORRADOR, id: fila.id } };
      },
    });
  }

  // ─── API-INF-04 ─────────────────────────────────────────────────────────────────────────────
  descartar(actor: ActorAutenticado, adviseeId: string, areaEnLaRuta: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    this.exigirPrendido(actor);
    const area = areaDeLaRuta(areaEnLaRuta);
    return this.ejecutor.escribir({
      operacion: 'API-INF-04',
      casoDeUso: CASO_DE_USO[area],
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      esquema: DescartarBorradorDeInformeRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const personaId = await this.decidir(tx, 'API-INF-04', actor, adviseeId, area, ctx);
        const clave = { profesionalId: actor.identidadId, asesoradoId: personaId, alcance: ALCANCE_DEL_AREA[area] };
        await tx.$queryRaw`SELECT 1 FROM "borrador_de_informe_de_revision" WHERE "profesional_id" = ${clave.profesionalId}::uuid AND "asesorado_id" = ${clave.asesoradoId}::uuid AND "alcance" = ${clave.alcance}::"Alcance" FOR UPDATE`;
        const actual = await tx.borradorDeInformeDeRevision.findUnique({ where: { profesionalId_asesoradoId_alcance: clave } });
        if (!actual || actual.version !== pedido.expectedVersion) throw errores.conflictoDeVersion();
        await tx.borradorDeInformeDeRevision.delete({ where: { id: actual.id } });
        return { estadoHttp: 200, cuerpo: { data: null }, sujetoId: personaId, recurso: { tipo: RECURSO_DEL_BORRADOR, id: actual.id } };
      },
    });
  }

  // ─── API-INF-05 ─────────────────────────────────────────────────────────────────────────────
  async corregir(actor: ActorAutenticado, reviewId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    this.exigirPrendido(actor);
    const recurso = { tipo: 'Revision', id: reviewId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-INF-05',
      casoDeUso: await this.casoDeUsoDeLaRevision(reviewId),
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: CorregirInformeRequestSchema,
      cuerpo,
      huellaExtra: { reviewId },
      efecto: async (tx, pedido, procedencia) => {
        const r = await this.revisionDelProfesional(tx, 'API-INF-05', actor, reviewId, ctx);
        // Corregir una a la vez por revisión: la fila de la revisión las ordena.
        await (r.area === 'NUTRITION'
          ? tx.$queryRaw`SELECT 1 FROM "revision_nutricional" WHERE "id" = ${r.id}::uuid FOR UPDATE`
          : tx.$queryRaw`SELECT 1 FROM "revision_de_entrenamiento" WHERE "id" = ${r.id}::uuid FOR UPDATE`);
        const vigente = (await this.enLaRevision.vigentes(tx, r.area, [r.id])).get(r.id);
        if (!vigente) throw errores.recursoNoEncontrado();
        if (vigente.numero !== pedido.expectedVersion) throw errores.conflictoDeVersion();
        const problemas = problemasDelInforme(pedido.report, 'REGISTRO', { area: r.area, serieConocida: (id) => serieDisponible(id) !== null });
        if (problemas.length > 0) throw errores.validacionFallida(problemas);
        const deAcceso = await this.enLaRevision.problemasDeAcceso(tx, { profesionalId: actor.identidadId, personaId: r.personaId, informe: pedido.report, prefijo: 'report' });
        if (deAcceso.length > 0) throw errores.validacionFallida(deAcceso);
        const informe = informeParaGuardar(pedido.report);
        const examinada = evidenciaExaminada(informe);
        // DL-240: la instantánea de la versión nueva; sin ella, la de la anterior para los mismos gráficos.
        const instantanea = instantaneaDelInforme(informe, pedido.chartData ?? vigente.instantanea ?? null);
        const momento = await momentoDeLaBase(tx);
        const nueva = await tx.versionDeInformeDeRevision.create({
          data: {
            ...(r.area === 'NUTRITION' ? { revisionNutricionalId: r.id } : { revisionDeEntrenamientoId: r.id }),
            numero: vigente.numero + 1,
            predecesoraId: vigente.id,
            contenido: informe as unknown as Prisma.InputJsonValue,
            evidenciaExaminada: examinada as unknown as Prisma.InputJsonValue,
            instantaneaDeGraficos: instantanea ? (instantanea as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
            motivo: pedido.reason.trim(),
            autorId: actor.identidadId,
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
            momentoDeRegistro: momento,
          },
        });
        const acceso = await this.enLaRevision.accesoDeHoy(tx, actor.identidadId, r.personaId);
        const data = await informeParaLasSalidas(
          tx,
          { revision: r, vigente: { id: nueva.id, numero: nueva.numero, momento: nueva.momentoDeRegistro, contenido: informe, evidenciaExaminada: examinada, instantanea }, anterior: vigente.numero, motivo: nueva.motivo, lector: { tipo: 'PROFESIONAL', acceso }, uso: { operacion: 'API-INF-05', ctx } },
          this.servicios(),
        );
        return { estadoHttp: 201, cuerpo: { data }, sujetoId: r.personaId, recurso: { tipo: RECURSO_DE_LA_VERSION, id: nueva.id } };
      },
    });
  }

  // ─── API-INF-06 ─────────────────────────────────────────────────────────────────────────────
  /**
   * El profesional lee el informe registrado de una revisión suya. No depende del interruptor (DL-236): el interruptor frena
   * lo nuevo (el borrador, registrar con informe y corregir), nunca lo ya registrado, así el informe no queda colgado.
   */
  async delProfesional(actor: ActorAutenticado, reviewId: string, ctx: ContextoDeSolicitud, sinFotos = false): Promise<InformeParaLasSalidasResponse> {
    return this.ejecutor.leer({
      operacion: 'API-INF-06',
      casoDeUso: await this.casoDeUsoDeLaRevision(reviewId),
      actor,
      ctx,
      recursoIntentado: { tipo: 'Revision', id: reviewId },
      lectura: async (tx) => {
        const r = await this.revisionDelProfesional(tx, 'API-INF-06', actor, reviewId, ctx);
        const acceso = await this.enLaRevision.accesoDeHoy(tx, actor.identidadId, r.personaId);
        // Revisión del PR 397: el recap no lleva fotos (DL-237, regla 3): su lectura (`photos=none`) no las pide.
        return { data: await this.armar(tx, r, { tipo: 'PROFESIONAL', acceso }, sinFotos ? null : { operacion: 'API-INF-06', ctx }) };
      },
    });
  }

  // ─── API-INF-07 ─────────────────────────────────────────────────────────────────────────────
  /** La persona lee el informe de una revisión suya (REV-A: completas, sin notas ocultas), con el A3 vigente, como API-NUT-19-PROPIA. */
  async deLaPersona(actor: ActorAutenticado, reviewId: string, ctx: ContextoDeSolicitud): Promise<InformeParaLasSalidasResponse> {
    return this.ejecutor.leer({
      operacion: 'API-INF-07',
      casoDeUso: await this.casoDeUsoDeLaRevision(reviewId),
      actor,
      ctx,
      recursoIntentado: { tipo: 'Revision', id: reviewId },
      lectura: async (tx) => {
        const r = await this.revision(tx, reviewId);
        if (!r || r.personaId !== actor.identidadId) throw errores.recursoNoEncontrado();
        await exigirA3Vigente(tx, actor.identidadId);
        return { data: await this.armar(tx, r, { tipo: 'PERSONA' }, { operacion: 'API-INF-07', ctx }) };
      },
    });
  }

  private async armar(tx: Tx, r: RevisionDelInforme, lector: LectorDelInforme, uso: Omit<UsoDeLasFotos, 'pedidas'> | null) {
    const versiones = await tx.versionDeInformeDeRevision.findMany({
      where: r.area === 'NUTRITION' ? { revisionNutricionalId: r.id } : { revisionDeEntrenamientoId: r.id },
      orderBy: { numero: 'desc' },
      take: 2,
    });
    const v = versiones[0];
    if (!v) throw errores.recursoNoEncontrado();
    return informeParaLasSalidas(
      tx,
      { revision: r, vigente: { id: v.id, numero: v.numero, momento: v.momentoDeRegistro, contenido: v.contenido as unknown as InformeDeRevision, evidenciaExaminada: v.evidenciaExaminada as unknown as EvidenciaExaminada[], instantanea: v.instantaneaDeGraficos as unknown as InstantaneaDeLosGraficos | null }, anterior: versiones[1]?.numero ?? null, motivo: v.motivo, lector, uso },
      this.servicios(),
    );
  }

  private servicios() {
    return { ejecuciones: this.ejecuciones, fotos: this.fotos, enLaRevision: this.enLaRevision };
  }

  /** La revisión de cualquiera de las dos áreas, por su identificador. */
  private async revision(tx: Tx, reviewId: string): Promise<RevisionDelInforme | null> {
    if (!esUuid(reviewId)) return null;
    const n = await tx.revisionNutricional.findUnique({ where: { id: reviewId }, include: { proceso: true } });
    const fila = n ?? (await tx.revisionDeEntrenamiento.findUnique({ where: { id: reviewId }, include: { proceso: true } }));
    if (!fila) return null;
    return {
      id: fila.id,
      area: n ? 'NUTRITION' : 'TRAINING',
      personaId: fila.proceso.asesoradoId,
      autorId: fila.proceso.profesionalId,
      periodoInicio: fila.periodoInicio.toISOString().slice(0, 10),
      periodoFin: fila.periodoFin.toISOString().slice(0, 10),
      zona: fila.zonaHoraria,
      resultado: fila.resultado,
      fundamento: fila.fundamento,
      proximaAccion: fila.proximaAccion as unknown as RevisionDelInforme['proximaAccion'],
    };
  }

  /** La revisión del profesional del seguimiento, con el PDP de su área; si no, el mismo 404 que lo inexistente (DL-057). */
  private async revisionDelProfesional(tx: Tx, operacion: string, actor: ActorAutenticado, reviewId: string, ctx: ContextoDeSolicitud): Promise<RevisionDelInforme> {
    const recurso = { tipo: 'Revision', id: reviewId };
    const r = await this.revision(tx, reviewId);
    if (!r) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso }, ctx);
    await this.decidir(tx, operacion, actor, r.personaId, r.area, ctx, recurso);
    if (r.autorId !== actor.identidadId) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso, sujetoId: r.personaId, alcance: ALCANCE_DEL_AREA[r.area] }, ctx);
    return r;
  }

  private async decidir(tx: Tx, operacion: string, actor: ActorAutenticado, adviseeId: string, area: AreaDelInforme, ctx: ContextoDeSolicitud, recurso: { tipo: string; id: string } | null = null): Promise<string> {
    const d = await this.pdp.decidirEnTransaccion(
      tx,
      { operacion, actorDeLaDecision: actor.identidadId, profesionalId: actor.identidadId, titularId: adviseeId, alcance: ALCANCE_DEL_AREA[area], recurso: recurso ?? { tipo: 'Asesorado', id: adviseeId } },
      ctx,
    );
    return d.hechos.titular?.identidadId as string;
  }

  /**
   * El caso de uso de la revisión según su área: UC-P18 si es de Entrenamiento, UC-P13 si no (Nutrición, o si no existe:
   * entonces la operación responde el 404 de siempre y el caso de uso no se registra en ningún lado que revele algo).
   */
  private async casoDeUsoDeLaRevision(reviewId: string): Promise<string> {
    if (!esUuid(reviewId)) return CASO_DE_USO.NUTRITION;
    return (await this.prisma.revisionDeEntrenamiento.count({ where: { id: reviewId } })) > 0 ? CASO_DE_USO.TRAINING : CASO_DE_USO.NUTRITION;
  }

  /** RF-INF-19: apagado para este profesional, la operación no existe. */
  private exigirPrendido(actor: ActorAutenticado): void {
    if (!this.interruptor.prendidoPara(actor.identidadId)) throw errores.recursoNoEncontrado();
  }
}

function borradorApi(fila: BorradorDeInformeDeRevision, area: AreaDelInforme): BorradorDeInforme {
  const c = fila.contenido as unknown as ContenidoDelBorrador;
  const recap = c.report.recap ?? RECAP_POR_DEFECTO;
  return {
    adviseeId: fila.asesoradoId,
    area,
    version: fila.version,
    savedAt: fila.momentoDeActualizacion.toISOString(),
    period: c.period,
    report: {
      findings: conLetras(c.report.findings).map((h) => ({
        title: h.title,
        explanation: h.explanation,
        evidence: h.evidence,
        signals: h.signals.map((s) => (s.kind === 'RANGE' ? { kind: 'RANGE' as const, letter: s.letter, start: s.start, end: s.end, label: s.label ?? null } : { kind: 'POINT' as const, letter: s.letter, at: s.at, siteKey: s.siteKey ?? null, label: s.label ?? null })),
      })),
      recap,
    },
    decision: c.decision,
  };
}
