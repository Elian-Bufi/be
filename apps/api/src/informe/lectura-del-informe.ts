import {
  accesoDelGrafico,
  conLetras,
  direccionDeLaConstancia,
  direccionDelCambio,
  entrenamientoIndicadoYRegistrado,
  esUnLogro,
  figuraDeLaPersona,
  graficoVisible,
  mejoresSeriesPorSesion,
  progresoDeFuerza,
  RECAP_POR_DEFECTO,
  RESULTADO_HACIA_API,
  type AreaDelInforme,
  type EvidenciaLeida,
  type HallazgoLeido,
  type InformeDeRevision,
  type InformeParaLasSalidas,
  type ProgresoLeido,
} from '@be/domain';
import type { Prisma, ResultadoDeRevision } from '@prisma/client';
import { ejecucionesDelPeriodo, versionesActivadas } from '../analisis/fuentes';
import { instantaneasDeEntrenamiento } from '../analisis/lectura-proyecciones';
import type { EjecucionesDeEntrenamientoService } from '../entrenamiento/ejecuciones.service';
import { nombreVisibleDe } from '../nutricion/lectura-nutricion';
import { perfilDelAsesoradoPara } from '../vinculo/lectura';
import { fechaLocalEn } from '../nutricion/zona';
import { instantaneaParaLaPersona } from './instantanea-para-la-persona';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { FotosDeChequeoParaElInforme, ChequeoParaElInforme, UsoDeLasFotos } from './fotos-de-chequeo';
import { esUuid, type AccesoDeHoy, type InformeEnLaRevision, type InformeVigente } from './informe-en-la-revision';

type Tx = Prisma.TransactionClient;

/** La revisión que se lee, con lo que hace falta para armar las salidas. */
export interface RevisionDelInforme {
  readonly id: string;
  readonly area: AreaDelInforme;
  readonly personaId: string;
  readonly autorId: string;
  readonly periodoInicio: string;
  readonly periodoFin: string;
  readonly zona: string;
  readonly resultado: ResultadoDeRevision;
  readonly fundamento: string;
  readonly proximaAccion: { readonly description: string; readonly nextReviewAt?: string | null };
}

/** Quién lee: el profesional, con lo que hoy puede ver; o la persona misma (lo suyo, sin las fotos que retiró). */
export type LectorDelInforme = { readonly tipo: 'PROFESIONAL'; readonly acceso: AccesoDeHoy } | { readonly tipo: 'PERSONA' };

const sumarDias = (fecha: string, dias: number): string => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};
const diasEntre = (a: string, b: string): number => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000) + 1;
const fechaDe = (d: Date): string => d.toISOString().slice(0, 10);

/**
 * DL-236 · el informe registrado, listo para dibujar en la app, la presentación, el PDF y el recap (API-INF-06 y 07), con las
 * reglas de RN-INF-04 a 06:
 * - **se redibuja con el acceso de ese momento:** lo que el profesional ya no puede ver queda «no disponible», nunca
 *   reemplazado por otro dato. La persona ve lo suyo;
 * - **las notas propias nunca salen:** esta lectura no toca la tabla de las notas propias (`nota_propia`);
 * - **una foto que la persona retiró** queda «foto retirada» (`WITHDRAWN`), sin ruta.
 * Nada se guarda al leer: lo que se calcula (las medidas de las tomas y el progreso del recap) sale de lo de hoy del período
 * guardado, como los gráficos adjuntos (DL-220).
 */
export async function informeParaLasSalidas(
  tx: Tx,
  d: {
    readonly revision: RevisionDelInforme;
    readonly vigente: InformeVigente;
    readonly anterior: number | null;
    readonly motivo: string | null;
    readonly lector: LectorDelInforme;
    /**
     * DL-235 en el informe: la operación y el contexto de la lectura, para la decisión y la auditoría de cada foto. `null`
     * (el recap, revisión del PR 397): la lectura no pide las fotos, ni rutas ni auditoría: el recap no las lleva.
     */
    readonly uso: Omit<UsoDeLasFotos, 'pedidas'> | null;
  },
  servicios: { readonly ejecuciones: EjecucionesDeEntrenamientoService; readonly fotos: FotosDeChequeoParaElInforme; readonly enLaRevision: InformeEnLaRevision },
): Promise<InformeParaLasSalidas> {
  const r = d.revision;
  const informe = d.vigente.contenido;
  const recap = informe.recap ?? RECAP_POR_DEFECTO;
  const hoy = fechaLocalEn(await momentoDeLaBase(tx), r.zona);
  let chequeos: readonly ChequeoParaElInforme[] | null = null;
  // Revisión del PR 397: se piden solo las fotos de los hallazgos (el chequeo y la pose), y solo si la salida las muestra.
  const pedidas = informe.findings.flatMap((h) => {
    const e = h.evidence;
    return e?.kind === 'PHOTOS' ? [e.checkAId, e.checkBId].map((checkId) => ({ checkId, pose: e.pose })) : [];
  });
  const uso = d.uso ? { ...d.uso, pedidas } : null;
  const leerChequeos = async () =>
    (chequeos ??= !uso ? [] : d.lector.tipo === 'PERSONA' ? await servicios.fotos.paraLaPersona(tx, r.personaId, uso) : await servicios.fotos.paraElProfesional(tx, r.personaId, r.autorId, uso));
  const puedeAntropometria = d.lector.tipo === 'PERSONA' || d.lector.acceso.alcances.has('ANTROPOMETRIA');

  const findings: HallazgoLeido[] = [];
  // DL-245: las tomas de las figuras que se pueden ver, para saber con qué figura se dibuja la silueta.
  const tomasDeLasFiguras: string[] = [];
  for (const [n, h] of conLetras(informe.findings).entries()) {
    const e = h.evidence;
    if (!e) continue; // Registrar exige la evidencia: un hallazgo sin ella no llega acá.
    let evidence: EvidenciaLeida;
    if (e.kind === 'CHARTS') {
      evidence = {
        kind: 'CHARTS',
        period: { start: e.period.start, end: e.period.end },
        charts: e.charts.map((graph) => ({
          graph,
          availability: d.lector.tipo === 'PERSONA' || graficoVisible(accesoDelGrafico(graph), d.lector.acceso.alcances, d.lector.acceso.habitos) ? 'AVAILABLE' : 'UNAVAILABLE',
        })),
      };
    } else if (e.kind === 'FIGURE') {
      const tomas = puedeAntropometria ? await leerTomas(tx, [e.currentTakeId, e.comparedTakeId], r, d.lector.tipo === 'PERSONA') : new Map<string, TomaLeida>();
      const actual = tomas.get(e.currentTakeId) ?? null;
      const comparada = tomas.get(e.comparedTakeId) ?? null;
      if (actual && comparada) tomasDeLasFiguras.push(e.currentTakeId, e.comparedTakeId);
      evidence = {
        kind: 'FIGURE',
        currentTake: { takeId: e.currentTakeId, date: actual?.fecha ?? null, availability: actual ? 'AVAILABLE' : 'UNAVAILABLE' },
        comparedTake: { takeId: e.comparedTakeId, date: comparada?.fecha ?? null, availability: comparada ? 'AVAILABLE' : 'UNAVAILABLE' },
        measures: e.measures.map((key) => ({ key, current: actual?.medidas.get(key) ?? null, compared: comparada?.medidas.get(key) ?? null })),
      };
    } else {
      const lista = await leerChequeos();
      const foto = (checkId: string) => {
        const c = lista.find((x) => x.checkId === checkId);
        const pose = c?.poses.find((x) => x.pose === e.pose);
        if (!c || !pose) return { checkId, date: c?.fecha ?? null, state: 'UNAVAILABLE' as const, imagePath: null };
        return pose.estado === 'RETIRADA' ? { checkId, date: c.fecha, state: 'WITHDRAWN' as const, imagePath: null } : { checkId, date: c.fecha, state: 'AVAILABLE' as const, imagePath: pose.ruta };
      };
      evidence = { kind: 'PHOTOS', pose: e.pose, mode: e.mode, checkA: foto(e.checkAId), checkB: foto(e.checkBId) };
    }
    findings.push({
      number: n + 1,
      title: h.title,
      explanation: h.explanation,
      evidence,
      signals: h.signals.map((s) => (s.kind === 'RANGE' ? { kind: 'RANGE', letter: s.letter, start: s.start, end: s.end, label: s.label ?? null } : { kind: 'POINT', letter: s.letter, at: s.at, siteKey: s.siteKey ?? null, label: s.label ?? null })),
    });
  }

  const autor = await tx.perfilProfesional.findUnique({ where: { identidadId: r.autorId }, select: { matriculaNumero: true, matriculaJurisdiccion: true } });
  return {
    reviewId: r.id,
    area: r.area,
    adviseeId: r.personaId,
    version: { number: d.vigente.numero, recordedAt: d.vigente.momento.toISOString(), reason: d.motivo, previousNumber: d.anterior },
    period: { start: r.periodoInicio, end: r.periodoFin, timeZone: r.zona },
    author: { name: await nombreVisibleDe(tx, r.autorId), license: autor?.matriculaNumero ? `${autor.matriculaNumero}${autor.matriculaJurisdiccion ? ` · ${autor.matriculaJurisdiccion}` : ''}` : null },
    decision: {
      result: RESULTADO_HACIA_API[r.resultado],
      rationale: r.fundamento,
      nextAction: { description: r.proximaAccion.description, nextReviewAt: r.proximaAccion.nextReviewAt ?? null },
    },
    findings,
    recap,
    progress: await progresoDelRecap(tx, { revision: r, informe, hoy, lector: d.lector, ejecuciones: servicios.ejecuciones }),
    dataAsOf: hoy,
    // DL-240 y DL-253: los gráficos que miró el profesional, también para la persona (API-INF-07): son sus propios registros. Así
    // su app muestra los mismos valores y las mismas letras que la presentación y el PDF. Las series que son solo del
    // profesional (el máximo estimado de DL-171) no salen por acá.
    chartData: d.lector.tipo === 'PERSONA' ? instantaneaParaLaPersona(d.vigente.instantanea ?? null) : (d.vigente.instantanea ?? null),
    // DL-245: con qué figura se dibuja la silueta, solo si el informe tiene una figura que se puede ver (y solo al profesional).
    ...(d.lector.tipo === 'PROFESIONAL' && tomasDeLasFiguras.length > 0 ? { figure: await figuraDeLasTomas(tx, r, tomasDeLasFiguras) } : {}),
  };
}

/**
 * DL-245 · la figura del cuerpo para la silueta del informe: el sexo que la persona declaró para los cálculos, si el autor lo
 * puede ver (DL-208: con un vínculo activo); **solo si no contestó**, el de las ecuaciones con que se guardaron los cálculos
 * de esas tomas (los vigentes: sin sucesora y sin entradas anuladas). «Prefiero no decirlo» se respeta: `null`, y la figura
 * la elige el profesional, como sin ninguno de los dos. Nunca se registra.
 */
async function figuraDeLasTomas(tx: Tx, r: RevisionDelInforme, tomas: readonly string[]): Promise<'HOMBRE' | 'MUJER' | null> {
  const { sex } = await perfilDelAsesoradoPara(tx, r.autorId, r.personaId);
  // Lo que contestó, aun «Prefiero no decirlo», decide sin mirar las ecuaciones.
  if (sex !== null) return figuraDeLaPersona(sex, []);
  const corridas = await tx.ejecucionDeCalculo.findMany({
    where: { evaluacionId: { in: [...new Set(tomas)] }, reemplazadaPor: { is: null }, entradas: { none: { medicion: { anulacion: { isNot: null } } } } },
    select: { metodoVersion: { select: { especificacion: { select: { clave: true } } } } },
  });
  return figuraDeLaPersona(sex, corridas.map((c) => c.metodoVersion.especificacion.clave));
}

interface TomaLeida {
  readonly fecha: string;
  readonly medidas: ReadonlyMap<string, { readonly value: number; readonly unit: string }>;
}

/**
 * Las tomas pedidas que se pueden ver: registradas, de esa persona y (para el profesional) del autor del informe, cada una con
 * el valor vigente de sus medidas: la última corrección o el original, sin las anuladas.
 */
async function leerTomas(tx: Tx, ids: readonly string[], r: RevisionDelInforme, deLaPersona: boolean): Promise<Map<string, TomaLeida>> {
  const validos = ids.filter(esUuid);
  if (validos.length === 0) return new Map();
  const tomas = await tx.evaluacionAntropometrica.findMany({
    where: { id: { in: validos }, asesoradoId: r.personaId, momentoDeRegistroDeEvaluacion: { not: null }, ...(deLaPersona ? {} : { profesionalId: r.autorId }) },
    include: { mediciones: { include: { correcciones: { orderBy: { momentoDeRegistro: 'desc' } }, anulacion: true } } },
  });
  return new Map(
    tomas.map((t) => [
      t.id,
      {
        fecha: fechaLocalEn(t.momentoDeOcurrencia, r.zona),
        medidas: new Map(
          t.mediciones
            .filter((m) => !m.anulacion)
            .map((m) => {
              const c = m.correcciones[0];
              return [m.metrica, { value: Number(c ? c.valor : m.valor), unit: c ? c.unidadDeOrigen : m.unidadDeOrigen }] as const;
            }),
        ),
      },
    ]),
  );
}

/**
 * Las pantallas de progreso que marcó el profesional (RD-05), calculadas con lo de hoy y con su dirección: lo que no va a
 * favor del objetivo no se ofrece como logro (`achievement: false`). Sin marcar, `null`.
 */
async function progresoDelRecap(tx: Tx, p: { readonly revision: RevisionDelInforme; readonly informe: InformeDeRevision; readonly hoy: string; readonly lector: LectorDelInforme; readonly ejecuciones: EjecucionesDeEntrenamientoService }): Promise<ProgresoLeido> {
  const r = p.revision;
  const marcado = (p.informe.recap ?? RECAP_POR_DEFECTO).progress;
  const puede = (alcance: 'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA') => p.lector.tipo === 'PERSONA' || p.lector.acceso.alcances.has(alcance);
  const fin = r.periodoFin < p.hoy ? r.periodoFin : p.hoy;
  const salida: { -readonly [K in keyof ProgresoLeido]: ProgresoLeido[K] } = { physical: null, strength: null, consistency: null };

  // Progreso físico: la última toma del período frente a la anterior o a la primera, las dos DENTRO del período. Sin dos
  // tomas en el período, la pantalla no se ofrece («no disponible», sin medidas): nunca una toma de antes o de después.
  if (marcado.physical) {
    const f = marcado.physical;
    if (!puede('ANTROPOMETRIA')) salida.physical = { availability: 'UNAVAILABLE', against: f.against, currentTake: null, comparedTake: null, measures: [] };
    else {
      const todas = await tx.evaluacionAntropometrica.findMany({
        where: { asesoradoId: r.personaId, profesionalId: r.autorId, momentoDeRegistroDeEvaluacion: { not: null } },
        select: { id: true, momentoDeOcurrencia: true },
        orderBy: [{ momentoDeOcurrencia: 'asc' }, { id: 'asc' }],
      });
      const enElPeriodo = todas.filter((t) => {
        const fecha = fechaLocalEn(t.momentoDeOcurrencia, r.zona);
        return fecha >= r.periodoInicio && fecha <= r.periodoFin;
      });
      const actual = enElPeriodo.length >= 2 ? enElPeriodo[enElPeriodo.length - 1]! : null;
      const comparada = actual ? (f.against === 'FIRST' ? enElPeriodo[0]! : enElPeriodo[enElPeriodo.length - 2]!) : null;
      const tomas = await leerTomas(tx, [actual?.id, comparada?.id].filter((x): x is string => !!x), r, p.lector.tipo === 'PERSONA');
      const a = actual ? (tomas.get(actual.id) ?? null) : null;
      const c = comparada ? (tomas.get(comparada.id) ?? null) : null;
      salida.physical = !actual ? { availability: 'UNAVAILABLE', against: f.against, currentTake: null, comparedTake: null, measures: [] } : {
        availability: 'AVAILABLE',
        against: f.against,
        currentTake: actual ? { takeId: actual.id, date: a?.fecha ?? null, availability: a ? 'AVAILABLE' : 'UNAVAILABLE' } : null,
        comparedTake: comparada ? { takeId: comparada.id, date: c?.fecha ?? null, availability: c ? 'AVAILABLE' : 'UNAVAILABLE' } : null,
        measures: f.measures.map((m) => {
          const ahora = a?.medidas.get(m.key) ?? null;
          const antes = c?.medidas.get(m.key) ?? null;
          const misma = ahora !== null && antes !== null && ahora.unit === antes.unit;
          const direction = misma ? direccionDelCambio(antes.value, ahora.value, m.desired) : 'UNKNOWN';
          return { key: m.key, desired: m.desired, current: ahora, compared: antes, difference: misma ? Math.round((ahora.value - antes.value) * 100) / 100 : null, direction, achievement: esUnLogro(direction) };
        }),
      };
    }
  }

  // Fuerza: la mejor serie de la primera y de la última sesión del período con cada ejercicio (solo en Entrenamiento).
  if (marcado.strength) {
    const s = marcado.strength;
    if (r.area !== 'TRAINING' || !puede('ENTRENAMIENTO')) salida.strength = { availability: 'UNAVAILABLE', metric: s.metric, exercises: [] };
    else {
      const ejecuciones = await ejecucionesDelPeriodo(tx, p.ejecuciones, r.autorId, r.personaId, r.periodoInicio, fin);
      const nombres = await nombresDeEjercicios(tx, s.exercises);
      salida.strength = {
        availability: 'AVAILABLE',
        metric: s.metric,
        exercises: s.exercises.map((exerciseId) => {
          const x = progresoDeFuerza(mejoresSeriesPorSesion(ejecuciones, exerciseId), s.metric);
          return { exerciseId, name: nombres.get(exerciseId.toLowerCase()) ?? null, first: x.first, last: x.last, difference: x.difference, direction: x.direction, achievement: esUnLogro(x.direction) };
        }),
      };
    }
  }

  // Constancia: los días con registro o las sesiones de la agenda registradas, con su base; frente al período anterior.
  if (marcado.consistency) {
    const unidad = marcado.consistency.unit;
    const alcance = r.area === 'NUTRITION' ? 'NUTRICION' : 'ENTRENAMIENTO';
    if (!puede(alcance) || (unidad === 'SESSIONS' && r.area !== 'TRAINING') || fin < r.periodoInicio) {
      salida.consistency = { availability: fin < r.periodoInicio ? 'AVAILABLE' : 'UNAVAILABLE', unit: unidad, count: 0, base: 0, previous: null, direction: 'UNKNOWN', achievement: false };
    } else {
      const largo = diasEntre(r.periodoInicio, fin);
      const antesInicio = sumarDias(r.periodoInicio, -largo);
      const antesFin = sumarDias(r.periodoInicio, -1);
      const [ahora, antes] = await constancia(tx, { revision: r, unidad, ejecuciones: p.ejecuciones, tramos: [[r.periodoInicio, fin], [antesInicio, antesFin]] });
      const previous = antes && antes.base > 0 ? antes : null;
      const direction = direccionDeLaConstancia(ahora!, previous);
      salida.consistency = { availability: 'AVAILABLE', unit: unidad, count: ahora!.count, base: ahora!.base, previous, direction, achievement: esUnLogro(direction) };
    }
  }
  return salida;
}

/**
 * Lo registrado y su base en cada tramo, en los planes del autor del informe:
 * - `DAYS`: los días con algún registro (en Nutrición, una comida no anulada; en Entrenamiento, una sesión realizada) de los
 *   días del tramo;
 * - `SESSIONS`: las sesiones de la agenda del tramo (las fechas previstas de cada versión activada, DL-137) que se
 *   registraron como realizadas.
 */
async function constancia(tx: Tx, p: { readonly revision: RevisionDelInforme; readonly unidad: 'SESSIONS' | 'DAYS'; readonly ejecuciones: EjecucionesDeEntrenamientoService; readonly tramos: readonly (readonly [string, string])[] }): Promise<{ count: number; base: number }[]> {
  const r = p.revision;
  const desde = p.tramos.map((t) => t[0]).sort()[0]!;
  const hasta = p.tramos.map((t) => t[1]).sort().reverse()[0]!;
  if (p.unidad === 'DAYS' && r.area === 'NUTRITION') {
    const filas = await tx.ingestaNutricional.findMany({
      where: { asesoradoId: r.personaId, versionDePlan: { plan: { profesionalId: r.autorId } }, fechaLocal: { gte: new Date(`${desde}T00:00:00.000Z`), lte: new Date(`${hasta}T00:00:00.000Z`) }, anulacion: { is: null } },
      select: { fechaLocal: true },
    });
    const dias = new Set(filas.map((f) => fechaDe(f.fechaLocal)));
    return p.tramos.map(([a, b]) => ({ count: [...dias].filter((x) => x >= a && x <= b).length, base: diasEntre(a, b) }));
  }
  const ejecuciones = await ejecucionesDelPeriodo(tx, p.ejecuciones, r.autorId, r.personaId, desde, hasta);
  if (p.unidad === 'DAYS') {
    const realizadas = entrenamientoIndicadoYRegistrado({ desde, hasta, ejecuciones, versiones: [], vigencias: [], zonasDe: () => [], ejercicioDeLaVersion: () => null }).sessions;
    const dias = new Set(realizadas.filter((s) => s.sessionCondition !== 'NOT_COMPLETED').map((s) => s.date));
    return p.tramos.map(([a, b]) => ({ count: [...dias].filter((x) => x >= a && x <= b).length, base: diasEntre(a, b) }));
  }
  const versiones = await versionesActivadas(tx, 'ENTRENAMIENTO', r.autorId, r.personaId);
  const tocan = versiones.filter((v) => v.desde <= hasta && (v.hasta === null || v.hasta > desde));
  const instantaneas = await instantaneasDeEntrenamiento(tx, tocan);
  const { plannedDates } = entrenamientoIndicadoYRegistrado({
    desde,
    hasta,
    ejecuciones,
    versiones: tocan.map((v) => ({ id: v.id, desde: v.desde, hasta: v.hasta, instantanea: instantaneas.get(v.id) ?? null })),
    vigencias: [],
    zonasDe: () => [],
    ejercicioDeLaVersion: () => null,
  });
  return p.tramos.map(([a, b]) => {
    const previstas = plannedDates.filter((x) => x.date >= a && x.date <= b);
    return { count: previstas.filter((x) => x.resolvedBy && x.resolvedBy.sessionCondition !== 'NOT_COMPLETED').length, base: previstas.length };
  });
}

/** El nombre vigente de cada ejercicio (la versión terminal de su cadena). */
async function nombresDeEjercicios(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  const validos = ids.filter(esUuid).map((x) => x.toLowerCase());
  if (validos.length === 0) return new Map();
  const filas = await tx.versionDeEjercicio.findMany({ where: { ejercicioId: { in: validos }, sucesora: { is: null } }, select: { ejercicioId: true, nombre: true } });
  return new Map(filas.map((f) => [f.ejercicioId.toLowerCase(), f.nombre]));
}
