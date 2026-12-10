import { Injectable } from '@nestjs/common';
import {
  ALCANCES,
  AVISO_DEL_INFORME_PARA_LA_APP_ANTERIOR,
  accesoDelGrafico,
  desdeCuandoLosRecibe,
  evidenciaExaminada,
  graficosDelInformeComoAdjuntos,
  graficoVisible,
  informeComoTexto,
  informeParaGuardar,
  problemasDelInforme,
  serieDisponible,
  type Alcance,
  type AreaDelInforme,
  type EvidenciaExaminada,
  type InstantaneaDeLosGraficos,
  instantaneaDelInforme,
  type GraficoAdjunto,
  type InformeDeRevision,
  type ProblemaDelInforme,
  type ReferenciaAlInforme,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import { PdpService } from '../autorizacion/pdp.service';
import { autorizacionVigente } from '../formularios/habitos-de-la-persona';
import { errores } from '../http/errores';
import { FotosDeChequeoParaElInforme, type ChequeoParaElInforme } from './fotos-de-chequeo';
import { InterruptorDelInforme } from './interruptor';

type Tx = Prisma.TransactionClient;

export const ALCANCE_DEL_AREA: Readonly<Record<AreaDelInforme, Alcance>> = { NUTRITION: 'NUTRICION', TRAINING: 'ENTRENAMIENTO' };

/** Lo que el informe deja listo para registrar la revisión: el informe limpio, la interpretación y la evidencia que se deriva. */
export interface InformeParaRegistrar {
  readonly informe: InformeDeRevision;
  readonly interpretacion: string;
  readonly evidencia: readonly EvidenciaExaminada[];
  /** DL-240: la instantánea de los gráficos del informe (solo los suyos), o `null`. */
  readonly instantanea: InstantaneaDeLosGraficos | null;
}

/** La versión vigente del informe de una revisión. */
export interface InformeVigente {
  readonly id: string;
  readonly numero: number;
  readonly momento: Date;
  readonly contenido: InformeDeRevision;
  /** RF-INF-14: la evidencia examinada de esta versión (API-NUT-19-EVIDENCIA y API-TRN-23-EVIDENCIA la devuelven). */
  readonly evidenciaExaminada: readonly EvidenciaExaminada[];
  /** DL-240: la instantánea de los gráficos de esta versión, si se guardó. */
  readonly instantanea?: InstantaneaDeLosGraficos | null;
}

/** Lo que el profesional puede ver hoy de esa persona: los alcances que el PDP permite y si recibe sus hábitos. */
export interface AccesoDeHoy {
  readonly alcances: ReadonlySet<Alcance>;
  readonly habitos: boolean;
}

/**
 * DL-236 · el informe de revisión dentro de la revisión de cada área (API-NUT-18/19 y API-TRN-22/23, y las de la persona).
 * Vive aparte de las áreas para que Nutrición y Entrenamiento lo usen igual, sin depender del módulo de la familia INF.
 */
@Injectable()
export class InformeEnLaRevision {
  constructor(
    private readonly pdp: PdpService,
    private readonly interruptor: InterruptorDelInforme,
    private readonly fotos: FotosDeChequeoParaElInforme,
  ) {}

  /** CA-07: con el interruptor apagado, un pedido con `report` responde lo de hoy: el 400 del campo desconocido. */
  sinElCampoSiEstaApagado(profesionalId: string, pedido: { readonly report?: unknown }): void {
    if (pedido.report !== undefined && !this.interruptor.prendidoPara(profesionalId)) throw errores.campoDesconocido([{ code: 'UNKNOWN_FIELD', path: 'report' }]);
  }

  /**
   * Al registrar una revisión con `report` (RF-INF-13 y RF-INF-14). Sin `report`, `null`: la revisión de siempre.
   * - Con el interruptor apagado para ese profesional, `report` es el campo desconocido de hoy (400 UNKNOWN_FIELD): la
   *   revisión queda idéntica (CA-07).
   * - Reemplaza la bandeja de gráficos adjuntos y la interpretación suelta: con informe, `attachedCharts` no va y la
   *   interpretación va vacía (la escribe BE con los hallazgos).
   * - Completo (RF-INF-10) y con lo que el profesional puede ver hoy (RN-INF-04).
   */
  async alRegistrar(tx: Tx, p: { readonly profesionalId: string; readonly personaId: string; readonly area: AreaDelInforme; readonly pedido: { readonly report?: InformeDeRevision | undefined; readonly interpretation: string; readonly attachedCharts?: readonly GraficoAdjunto[] | undefined; readonly reportChartData?: InstantaneaDeLosGraficos | undefined } }): Promise<InformeParaRegistrar | null> {
    const informe = p.pedido.report;
    if (!informe) return null;
    if (!this.interruptor.prendidoPara(p.profesionalId)) throw errores.campoDesconocido([{ code: 'UNKNOWN_FIELD', path: 'report' }]);
    const problemas: ProblemaDelInforme[] = [];
    if ((p.pedido.attachedCharts ?? []).length > 0) problemas.push({ code: 'REPORT_REPLACES_ATTACHED_CHARTS', path: 'attachedCharts' });
    if (p.pedido.interpretation.trim() !== '') problemas.push({ code: 'REPORT_INTERPRETATION_NOT_ALLOWED', path: 'interpretation' });
    problemas.push(...problemasDelInforme(informe, 'REGISTRO', { area: p.area, serieConocida: (id) => serieDisponible(id) !== null }));
    if (problemas.length > 0) throw errores.validacionFallida(problemas);
    const deAcceso = await this.problemasDeAcceso(tx, { profesionalId: p.profesionalId, personaId: p.personaId, informe, prefijo: 'report' });
    if (deAcceso.length > 0) throw errores.validacionFallida(deAcceso);
    const limpio = informeParaGuardar(informe);
    return { informe: limpio, interpretacion: informeComoTexto(limpio), evidencia: evidenciaExaminada(limpio), instantanea: instantaneaDelInforme(limpio, p.pedido.reportChartData) };
  }

  /** La versión 1 del informe, con la revisión recién creada; el borrador de esa persona y esa área se descarta. */
  async guardarLaPrimeraVersion(tx: Tx, p: { readonly area: AreaDelInforme; readonly revisionId: string; readonly profesionalId: string; readonly personaId: string; readonly preparado: InformeParaRegistrar; readonly procedencia: unknown; readonly momento: Date }): Promise<void> {
    await tx.versionDeInformeDeRevision.create({
      data: {
        ...(p.area === 'NUTRITION' ? { revisionNutricionalId: p.revisionId } : { revisionDeEntrenamientoId: p.revisionId }),
        numero: 1,
        contenido: p.preparado.informe as unknown as Prisma.InputJsonValue,
        evidenciaExaminada: p.preparado.evidencia as unknown as Prisma.InputJsonValue,
        instantaneaDeGraficos: p.preparado.instantanea ? (p.preparado.instantanea as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
        autorId: p.profesionalId,
        procedencia: p.procedencia as Prisma.InputJsonValue,
        momentoDeRegistro: p.momento,
      },
    });
    await this.descartarElBorrador(tx, p);
  }

  /** Registrar una revisión del área, con informe o sin él, descarta el borrador del informe de esa persona y esa área. */
  async descartarElBorrador(tx: Tx, p: { readonly area: AreaDelInforme; readonly profesionalId: string; readonly personaId: string }): Promise<void> {
    await tx.borradorDeInformeDeRevision.deleteMany({ where: { profesionalId: p.profesionalId, asesoradoId: p.personaId, alcance: ALCANCE_DEL_AREA[p.area] } });
  }

  /** La versión vigente del informe de cada revisión que lo tiene. */
  async vigentes(tx: Tx, area: AreaDelInforme, revisionIds: readonly string[]): Promise<Map<string, InformeVigente>> {
    if (revisionIds.length === 0) return new Map();
    const filas = await tx.versionDeInformeDeRevision.findMany({
      where: area === 'NUTRITION' ? { revisionNutricionalId: { in: [...revisionIds] } } : { revisionDeEntrenamientoId: { in: [...revisionIds] } },
      orderBy: [{ numero: 'desc' }],
    });
    const salida = new Map<string, InformeVigente>();
    for (const f of filas) {
      const revisionId = (f.revisionNutricionalId ?? f.revisionDeEntrenamientoId) as string;
      if (!salida.has(revisionId)) salida.set(revisionId, { id: f.id, numero: f.numero, momento: f.momentoDeRegistro, contenido: f.contenido as unknown as InformeDeRevision, evidenciaExaminada: f.evidenciaExaminada as unknown as EvidenciaExaminada[], instantanea: f.instantaneaDeGraficos as unknown as InstantaneaDeLosGraficos | null });
    }
    return salida;
  }

  /**
   * RF-INF-14 en API-NUT-19-EVIDENCIA y API-TRN-23-EVIDENCIA: la evidencia examinada de la versión vigente del informe, con su
   * número. Sin informe, nada (la lectura queda como hoy).
   */
  async evidenciaDelInforme(tx: Tx, area: AreaDelInforme, revisionId: string): Promise<{ report?: { version: number; examined: EvidenciaExaminada[] } }> {
    const vigente = (await this.vigentes(tx, area, [revisionId])).get(revisionId);
    return vigente ? { report: { version: vigente.numero, examined: [...vigente.evidenciaExaminada] } } : {};
  }

  /**
   * La revisión con su informe, como la lee cada cliente:
   * - con el informe (el website y la APK que declara `review-report-1`): `report` dice dónde leerlo (API-INF-06 y 07) y la
   *   interpretación son los hallazgos de la versión vigente;
   * - la APK anterior (CA-08, RNF-INF-03): sin `report`, con los gráficos de los hallazgos como gráficos adjuntos, sin las
   *   señales, y el aviso para actualizar al final de la interpretación.
   * Sin informe, la revisión de siempre.
   */
  conElInforme<R extends { interpretation: string; attachedCharts?: GraficoAdjunto[] | undefined }>(revision: R, vigente: InformeVigente | undefined, conInforme: boolean): R & { report?: ReferenciaAlInforme } {
    if (!vigente) return revision;
    const interpretacion = informeComoTexto(vigente.contenido);
    if (conInforme) return { ...revision, interpretation: interpretacion, report: { version: vigente.numero, recordedAt: vigente.momento.toISOString(), findings: vigente.contenido.findings.length } };
    const graficos = graficosDelInformeComoAdjuntos(vigente.contenido);
    const { attachedCharts: _a, ...resto } = revision;
    return { ...(resto as R), interpretation: `${interpretacion}\n\n${AVISO_DEL_INFORME_PARA_LA_APP_ANTERIOR}`, ...(graficos.length > 0 ? { attachedCharts: graficos } : {}) };
  }

  /** Lo que el profesional puede ver hoy de la persona (sin registrar decisiones: es la regla de lo mostrado, RF-023). */
  async accesoDeHoy(tx: Tx, profesionalId: string, personaId: string): Promise<AccesoDeHoy> {
    const alcances = new Set<Alcance>();
    const componentes: string[] = [];
    for (const a of ALCANCES) {
      const d = await this.pdp.evaluarSinRegistrar(tx, profesionalId, personaId, a);
      if (d.permitida) {
        alcances.add(a);
        componentes.push(d.alcanceDeVinculoId);
      }
    }
    const vigente = componentes.length > 0 ? await autorizacionVigente(tx, personaId) : null;
    const habitos = componentes.length > 0 && desdeCuandoLosRecibe(profesionalId, componentes, vigente?.renglones ?? null) !== null;
    return { alcances, habitos };
  }

  /**
   * RN-INF-04 al registrar y al corregir: solo entra lo que el profesional puede ver hoy. Cada gráfico con los alcances de sus
   * series (y los hábitos, si dibuja el registro diario); la figura, con tomas propias registradas de esa persona y
   * Antropometría; las fotos, con chequeos que la persona le compartió (RF-INF-08); una sesión señalada, de esa persona, de un plan de ese
   * profesional (como `ejecucionesDelPeriodo`: la de otro no se revela ni por el código de error) y en el período; el progreso físico del recap, con Antropometría.
   */
  async problemasDeAcceso(tx: Tx, p: { readonly profesionalId: string; readonly personaId: string; readonly informe: InformeDeRevision; readonly prefijo: string }): Promise<ProblemaDelInforme[]> {
    const problemas: ProblemaDelInforme[] = [];
    const acceso = await this.accesoDeHoy(tx, p.profesionalId, p.personaId);
    let chequeos: readonly ChequeoParaElInforme[] | null = null;
    for (const [n, h] of p.informe.findings.entries()) {
      const ruta = `${p.prefijo}.findings[${n}]`;
      const e = h.evidence;
      if (e?.kind === 'CHARTS') {
        e.charts.forEach((g, k) => {
          if (!graficoVisible(accesoDelGrafico(g), acceso.alcances, acceso.habitos)) problemas.push({ code: 'REPORT_EVIDENCE_NOT_ACCESSIBLE', path: `${ruta}.evidence.charts[${k}]` });
        });
        for (const [k, s] of h.signals.entries()) {
          if (s.kind !== 'POINT' || s.at.kind !== 'SESSION') continue;
          const x = await tx.ejecucionDeEntrenamiento.findFirst({ where: { id: esUuid(s.at.sessionId) ? s.at.sessionId : '00000000-0000-0000-0000-000000000000', asesoradoId: p.personaId, versionDePlan: { plan: { profesionalId: p.profesionalId } } }, select: { fechaLocal: true } });
          const fecha = x?.fechaLocal.toISOString().slice(0, 10) ?? null;
          if (!fecha) problemas.push({ code: 'REPORT_SIGNAL_SESSION_UNKNOWN', path: `${ruta}.signals[${k}].at.sessionId` });
          else if (fecha < e.period.start || fecha > e.period.end) problemas.push({ code: 'REPORT_SIGNAL_OUTSIDE_PERIOD', path: `${ruta}.signals[${k}].at.sessionId` });
        }
      } else if (e?.kind === 'FIGURE') {
        if (!acceso.alcances.has('ANTROPOMETRIA')) {
          problemas.push({ code: 'REPORT_EVIDENCE_NOT_ACCESSIBLE', path: `${ruta}.evidence` });
          continue;
        }
        for (const campo of ['currentTakeId', 'comparedTakeId'] as const) {
          if (!(await this.tomaPropia(tx, e[campo], p.profesionalId, p.personaId))) problemas.push({ code: 'REPORT_TAKE_NOT_AVAILABLE', path: `${ruta}.evidence.${campo}` });
        }
      } else if (e?.kind === 'PHOTOS') {
        chequeos ??= await this.fotos.paraElProfesional(tx, p.personaId, p.profesionalId);
        for (const campo of ['checkAId', 'checkBId'] as const) {
          const c = chequeos.find((x) => x.checkId === e[campo]);
          if (c?.poses.find((x) => x.pose === e.pose)?.estado !== 'COMPARTIDA') problemas.push({ code: 'REPORT_PHOTO_NOT_SHARED', path: `${ruta}.evidence.${campo}` });
        }
      }
    }
    const progreso = p.informe.recap?.progress;
    if (progreso?.physical && !acceso.alcances.has('ANTROPOMETRIA')) problemas.push({ code: 'REPORT_EVIDENCE_NOT_ACCESSIBLE', path: `${p.prefijo}.recap.progress.physical` });
    if ((progreso?.strength || progreso?.consistency?.unit === 'SESSIONS') && !acceso.alcances.has('ENTRENAMIENTO')) problemas.push({ code: 'REPORT_EVIDENCE_NOT_ACCESSIBLE', path: `${p.prefijo}.recap.progress` });
    return problemas;
  }

  /** Una toma registrada de esa persona, hecha por ese profesional (el caso 1 de Analizar: lo propio). */
  async tomaPropia(tx: Tx, takeId: string, profesionalId: string, personaId: string): Promise<boolean> {
    if (!esUuid(takeId)) return false;
    return (await tx.evaluacionAntropometrica.count({ where: { id: takeId, asesoradoId: personaId, profesionalId, momentoDeRegistroDeEvaluacion: { not: null } } })) > 0;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (s: string): boolean => UUID.test(s);
