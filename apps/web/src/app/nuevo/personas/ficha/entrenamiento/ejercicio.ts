/**
 * Un ejercicio abierto, sin React ni red (`test/nuevo-entrenamiento-ejercicio.test.mjs`): cada vez que lo hizo, su serie más pesada, cómo
 * terminó la última vez, lo que se puede mirar en el año y qué pasó cuando repitió una carga.
 * - **La serie más pesada** es la de más carga y, a igual carga, la de más repeticiones (DL-236) o, si se hace por tiempo, la más larga.
 * - **Cómo terminó** es la última serie efectiva de la última sesión, al lado de lo que se le pedía a esa misma serie.
 * - **Se compara solo lo que se puede:** si hizo este en lugar de otro, lo indicado era del otro; si lo indicado no se pudo leer, no hay
 *   nada que comparar. Kilos y libras no se mezclan.
 */
import {
  COPY_FUERZA,
  COPY_NOTACION_DEL_ESFUERZO,
  compararEjecucion,
  enumerarZonas,
  esElMismoEjercicio,
  esfuerzoEnCampo,
  esPorTiempo,
  estimacionALaVista,
  identidadDeVersiones,
  numero,
  rpeDeUnRir,
  soloRepeticiones,
  sumarDias,
  textoDelEsfuerzo,
  tiempoDeLaSerie,
  valorDeEpleyALaVista,
  type BandaDeLaEstimacion,
  type NotacionDelEsfuerzo,
  type PlanConObjetivos,
  type Prescripcion,
  type PuntoDeFuerza,
} from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { estimacionDelPunto } from '../../../../pro/advisees/fuerza/fuerza';
import { laSerie } from '../general/dia';
import type { Franja, PuntoDeUnaSerie, PuntoDeUnDia } from '../general/entrenamiento';
import { ejerciciosDelDia, type EjercicioDelDia } from './dia';
import { enLaLista, objetivosDe } from './las-sesiones';
import { conSuDia, medidaDe, type Medida, type SerieHecha, type SesionHecha, type Unidad } from './lectura';
import type { LoHecho } from './usar-lo-hecho';

/** Lo que se le pedía a una serie. */
export interface LoPedido {
  readonly repeticiones: Franja | null;
  readonly segundos: number | null;
  readonly rir: number | null;
}
export interface SerieDeLaVez extends SerieHecha {
  /** `null`: no estaba indicada, o no se puede comparar. */
  readonly pedido: LoPedido | null;
}
export interface ParteDeLaVez {
  readonly del: EjercicioDelDia;
  readonly series: readonly SerieDeLaVez[];
}
/** Una sesión en que lo hizo. Si estaba dos veces en la misma sesión, son dos partes. */
export interface Vez {
  readonly sesion: SesionHecha;
  readonly partes: readonly ParteDeLaVez[];
}
const seriesDeLaVez = (v: Vez): SerieDeLaVez[] => v.partes.flatMap((p) => p.series);

export const lasSesionesCon = (sesiones: readonly SesionHecha[], clave: string): SesionHecha[] => sesiones.filter((s) => s.hecha && s.ejercicios.some((e) => e.clave === clave && e.registrado));

/** Cada vez que lo hizo, de la más nueva a la más vieja. `indicado`: lo de cada versión del plan; vacío, todavía no se leyó. */
export function lasVeces(lo: Pick<LoHecho, 'ejecuciones' | 'sesiones' | 'notacion'>, clave: string, indicado: ReadonlyMap<string, PlanConObjetivos | null>): Vez[] {
  const versiones = identidadDeVersiones(lo.ejecuciones);
  return enLaLista({ ejecuciones: lo.ejecuciones, sesiones: lasSesionesCon(lo.sesiones, clave) }, indicado, lo.notacion).map(({ sesion, fila }): Vez => {
    const x = lo.ejecuciones.find((e) => e.executionId === sesion.id)!;
    const plan = indicado.get(sesion.planId);
    const comparaciones = compararEjecucion(x, versiones, plan ? objetivosDe(plan) : undefined);
    return {
      sesion,
      partes: ejerciciosDelDia(x, sesion, fila, versiones)
        .filter((e) => e.hecho.clave === clave && e.hecho.registrado)
        .map((del): ParteDeLaVez => {
          const c = comparaciones.find((y) => y.prescriptionId === del.hecho.prescriptionId);
          const filas = c && esElMismoEjercicio(c.identidad) ? c.filas : [];
          const pedidos = new Map(filas.flatMap((f) => (f.planificada.tipo === 'planificada' ? [[f.numero, loPedido(f.planificada.repeticiones, f.planificada.objetivo?.rir ?? null)] as const] : [])));
          return { del, series: del.hecho.series.map((s) => ({ ...s, pedido: pedidos.get(s.numero) ?? null })) };
        }),
    };
  });
}
function loPedido(repeticiones: Prescripcion['sets'][number]['repetitions'], rir: number | null): LoPedido {
  const r = soloRepeticiones(repeticiones);
  return { repeticiones: r === null ? null : 'value' in r ? { min: r.value, max: r.value } : { min: r.min, max: r.max }, segundos: esPorTiempo(repeticiones) ? repeticiones.seconds : null, rir };
}

// ─── Los números de arriba ────────────────────────────────────────────────────────────────────

const cuantoEs = (s: SerieHecha, medida: Medida): number | null => (medida === 's' ? s.segundos : medida === 'rep' ? s.repeticiones : s.carga?.unit === medida ? s.carga.value : null);
/** Con qué se sigue: su carga; si no lleva, el tiempo o las repeticiones. */
export const conQueSeMide = (veces: readonly Vez[]): Medida | null => medidaDe(veces.flatMap((v) => v.partes.map((p) => p.del.hecho)));

export interface UnaSerieConSuDia {
  readonly serie: SerieDeLaVez;
  readonly fecha: string;
}
/** La de más carga; a igual carga, la de más repeticiones o la más larga; si también empatan, la más nueva. Sin carga, la más larga o la de más repeticiones. */
export function laMejor(veces: readonly Vez[], medida: Medida): UnaSerieConSuDia | null {
  let mejor: UnaSerieConSuDia | null = null;
  for (const v of veces)
    for (const serie of seriesDeLaVez(v)) {
      const cuanto = cuantoEs(serie, medida);
      if (cuanto === null) continue;
      const deMas: number = mejor === null ? 1 : cuanto - cuantoEs(mejor.serie, medida)! || (serie.repeticiones ?? 0) - (mejor.serie.repeticiones ?? 0) || (serie.segundos ?? 0) - (mejor.serie.segundos ?? 0);
      if (deMas > 0) mejor = { serie, fecha: v.sesion.fecha };
    }
  return mejor;
}
/** La última serie efectiva de la última sesión en que anotó series. */
export function comoTermino(veces: readonly Vez[]): UnaSerieConSuDia | null {
  const vez = veces.find((v) => seriesDeLaVez(v).length > 0);
  return vez ? { serie: seriesDeLaVez(vez).at(-1)!, fecha: vez.sesion.fecha } : null;
}
export const comoSerie = (s: SerieHecha): string => laSerie({ carga: s.carga?.value ?? null, unidad: s.carga?.unit ?? null, reps: s.repeticiones, segundos: s.segundos });
const laFranja = (f: Franja): string => (f.min === f.max ? numero(f.min) : `${numero(f.min)} a ${numero(f.max)}`);
/** «8 a 10 repeticiones, RIR 2», «40 s». `null`: no hay nada indicado que decir. */
export function enPalabrasLoPedido(p: LoPedido | null, notacion: NotacionDelEsfuerzo): string | null {
  if (!p) return null;
  const cuanto = p.segundos !== null ? tiempoDeLaSerie(p.segundos) : p.repeticiones ? `${laFranja(p.repeticiones)} ${p.repeticiones.max === 1 ? 'repetición' : 'repeticiones'}` : null;
  return [cuanto, textoDelEsfuerzo(p.rir, notacion)].filter(Boolean).join(', ') || null;
}
/** Lo último que escribió de él, si lo anota en una frase. */
export function loUltimoQueEscribio(veces: readonly Vez[]): { readonly texto: string; readonly fecha: string } | null {
  for (const v of veces) for (const p of v.partes) if (p.del.hecho.enUnaFrase) return { texto: p.del.hecho.enUnaFrase, fecha: v.sesion.fecha };
  return null;
}

// ─── El año, en un dibujo ─────────────────────────────────────────────────────────────────────

export type QueSeMira = 'carga' | 'tiempo' | 'repeticiones' | 'esfuerzo' | 'fuerza';
export interface Lugar {
  readonly dia: string;
  readonly dice: string;
}
export interface LoQueSeVe {
  readonly dibujo: { readonly forma: 'linea'; readonly puntos: readonly PuntoDeUnDia[]; readonly unidad: Unidad | null } | { readonly forma: 'series'; readonly puntos: readonly PuntoDeUnaSerie[] };
  /** Lo que hay en cada día, del más viejo al más nuevo. */
  readonly lugares: readonly Lugar[];
  /** Lo mismo que se ve, en una oración. */
  readonly dice: string;
}

/** Lo que tiene algo para dibujar, en el orden en que se ofrece. */
export function loQueSePuedeMirar(veces: readonly Vez[], medida: Medida | null, conFuerza: boolean): QueSeMira[] {
  const series = veces.flatMap(seriesDeLaVez);
  return [
    ...(medida === 'kg' || medida === 'lb' ? (['carga'] as const) : []),
    // Con carga también: sostener el mismo disco el doble de tiempo es un cambio.
    ...(medida !== null && series.some((s) => s.segundos !== null) ? (['tiempo'] as const) : []),
    ...(series.some((s) => s.repeticiones !== null) ? (['repeticiones'] as const) : []),
    ...(series.some((s) => s.rir !== null) ? (['esfuerzo'] as const) : []),
    ...(conFuerza ? (['fuerza'] as const) : []),
  ];
}
const LLAMADO = { carga: 'Carga', tiempo: 'Tiempo', repeticiones: 'Repeticiones', fuerza: 'Fuerza estimada' } as const;
export const comoSeLlama = (que: QueSeMira, notacion: NotacionDelEsfuerzo): string => (que === 'esfuerzo' ? COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion] : LLAMADO[que]);

const mayuscula = (t: string): string => `${t.charAt(0).toLocaleUpperCase('es')}${t.slice(1)}`;
/** Las del mismo día, juntas: en el dibujo están una arriba de la otra. */
function porDia(lugares: readonly Lugar[], hoy: string): Lugar[] {
  const dias = new Map<string, string[]>();
  for (const l of lugares) dias.set(l.dia, [...(dias.get(l.dia) ?? []), l.dice]);
  return [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([dia, dice]) => ({ dia, dice: `${mayuscula(conSuDia(dia, hoy))}: ${dice.join('; ')}.` }));
}

/** Un valor por sesión: su serie más pesada, o la más larga. */
export function laCargaDelAnio(veces: readonly Vez[], medida: Medida, notacion: NotacionDelEsfuerzo, hoy: string): LoQueSeVe {
  const una = [...veces].reverse().flatMap((v) => laMejor([v], medida) ?? []);
  const [primera, ultima] = [una[0], una.at(-1)];
  const cuanto = ({ serie, fecha }: UnaSerieConSuDia): string => `${medida === 's' ? tiempoDeLaSerie(serie.segundos!) : `${numero(cuantoEs(serie, medida)!)}\u00a0${medida}`} el ${diaDelAnioEnCurso(fecha, hoy)}`;
  return {
    dibujo: { forma: 'linea', puntos: una.map(({ serie, fecha }) => ({ dia: fecha, valor: cuantoEs(serie, medida)! })), unidad: medida === 'kg' || medida === 'lb' ? medida : null },
    lugares: porDia(
      una.map(({ serie, fecha }) => ({ dia: fecha, dice: [comoSerie(serie), textoDelEsfuerzo(serie.rir, notacion)].filter(Boolean).join(', ') })),
      hoy,
    ),
    dice: primera && ultima ? `${medida === 's' ? 'La más larga' : 'La más pesada'} de cada sesión: ${primera === ultima ? cuanto(ultima) : `${cuanto(primera)}, ${cuanto(ultima)}`}.` : '',
  };
}

/** Serie por serie, contra lo que se le pedía a cada una. */
export function porSerieEnElAnio(veces: readonly Vez[], que: 'repeticiones' | 'esfuerzo', notacion: NotacionDelEsfuerzo, hoy: string): LoQueSeVe {
  const enSuEscala = (rir: number): number => (notacion === 'RPE' ? (rpeDeUnRir(rir) ?? rir) : rir);
  const valorDe = (s: SerieDeLaVez): number | null => (que === 'repeticiones' ? s.repeticiones : s.rir === null ? null : enSuEscala(s.rir));
  const franjaDe = (p: LoPedido | null): Franja | null => {
    if (que === 'repeticiones') return p?.repeticiones ?? null;
    return p && p.rir !== null ? { min: enSuEscala(p.rir), max: enSuEscala(p.rir) } : null;
  };
  const etiqueta = COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion];
  const deCada = [...veces]
    .reverse()
    .map((v) => ({ dia: v.sesion.fecha, series: seriesDeLaVez(v).filter((s) => valorDe(s) !== null) }))
    .filter((d) => d.series.length > 0);
  const puntos = deCada.flatMap(({ dia, series }) => series.map((s): PuntoDeUnaSerie => ({ dia, valor: valorDe(s)!, numero: s.numero, indicado: franjaDe(s.pedido) })));
  return {
    dibujo: { forma: 'series', puntos },
    lugares: porDia(
      deCada.map(({ dia, series }) => {
        const hechas = enumerarZonas(series.map((s) => (que === 'repeticiones' ? numero(s.repeticiones!) : esfuerzoEnCampo(s.rir!, notacion))));
        const pedidas = new Set(series.map((s) => ((f) => (f ? laFranja(f) : null))(franjaDe(s.pedido))));
        const [una] = pedidas;
        const cuanto = que === 'esfuerzo' ? `${etiqueta} ${hechas}` : `${hechas} ${hechas === '1' ? 'repetición' : 'repeticiones'}`;
        return { dia, dice: pedidas.size === 1 && una ? `${cuanto} (indicado: ${una})` : cuanto };
      }),
      hoy,
    ),
    dice: `Cada círculo es una serie.${puntos.some((p) => p.indicado) ? ' La franja es lo indicado; hueco, la serie quedó afuera.' : ''}`,
  };
}

/** El método se dice en «Cómo se calculó». */
export const queEstimacion = (banda: BandaDeLaEstimacion): string => (banda === 'ORIENTATIVA' ? COPY_FUERZA.estimacionOrientativa : COPY_FUERZA.estimacion);
/** Las estimaciones, una por sesión o por serie observada. */
export function laFuerzaDelAnio(estimaciones: readonly PuntoDeFuerza[], notacion: NotacionDelEsfuerzo, hoy: string): LoQueSeVe {
  const enOrden = [...estimaciones].sort((a, b) => a.date.localeCompare(b.date)).map((p) => ({ p, e: estimacionDelPunto(p, '') }));
  return {
    dibujo: { forma: 'linea', puntos: enOrden.map(({ p, e }) => ({ dia: p.date, valor: valorDeEpleyALaVista(e) })), unidad: enOrden[0]?.e.unidad ?? null },
    lugares: porDia(
      enOrden.map(({ p, e }) => ({ dia: p.date, dice: `${estimacionALaVista(e)}, ${queEstimacion(e.banda)} con ${numero(e.carga)}\u00a0${e.unidad} × ${numero(e.repeticiones)}, ${textoDelEsfuerzo(e.rir, notacion)}${p.source === 'OBSERVED' ? ', de una serie observada' : ''}` })),
      hoy,
    ),
    dice: 'Sale de una serie de cada sesión: es una estimación, no una carga que haya levantado.',
  };
}

// ─── A igual carga ────────────────────────────────────────────────────────────────────────────

export interface LoQueHizoConElla {
  readonly fecha: string;
  /** «10, 9, 8»; por tiempo, «40 s, 35 s» */
  readonly cadaSerie: string;
  /** «RIR 2, 1, 1»; `null`, no lo anotó. */
  readonly esfuerzo: string | null;
}
export interface ConUnaCarga {
  readonly clave: string;
  /** «60 kg» */
  readonly carga: string;
  readonly sesiones: number;
  readonly primera: LoQueHizoConElla;
  readonly ultima: LoQueHizoConElla;
}
const SIN_ANOTAR = 'sin anotar';
/** «RIR 2», si fue el mismo en todas; si no, uno por serie. */
function losEsfuerzos(series: readonly SerieHecha[], notacion: NotacionDelEsfuerzo): string | null {
  if (series.every((s) => s.rir === null)) return null;
  const cada = series.map((s) => (s.rir === null ? SIN_ANOTAR : esfuerzoEnCampo(s.rir, notacion)));
  return `${COPY_NOTACION_DEL_ESFUERZO.etiqueta[notacion]} ${new Set(cada).size === 1 ? cada[0] : cada.join(', ')}`;
}
/** Las cargas que usó en más de una sesión: qué hizo la primera vez y qué la última. Primero, la que usó hace menos. */
export function conCadaCarga(veces: readonly Vez[], notacion: NotacionDelEsfuerzo): ConUnaCarga[] {
  const cargas = new Map<string, { readonly carga: { readonly value: number; readonly unit: Unidad }; readonly en: { readonly fecha: string; readonly series: SerieHecha[] }[] }>();
  for (const v of [...veces].reverse())
    for (const s of seriesDeLaVez(v)) {
      if (!s.carga) continue;
      const clave = `${s.carga.value}|${s.carga.unit}`;
      const hay = cargas.get(clave) ?? { carga: s.carga, en: [] };
      cargas.set(clave, hay);
      const esta = hay.en.at(-1);
      if (esta?.fecha === v.sesion.fecha) esta.series.push(s);
      else hay.en.push({ fecha: v.sesion.fecha, series: [s] });
    }
  const que = ({ fecha, series }: { readonly fecha: string; readonly series: readonly SerieHecha[] }): LoQueHizoConElla => ({
    fecha,
    cadaSerie: series.map((s) => (s.repeticiones !== null ? numero(s.repeticiones) : s.segundos !== null ? tiempoDeLaSerie(s.segundos) : SIN_ANOTAR)).join(', '),
    esfuerzo: losEsfuerzos(series, notacion),
  });
  return [...cargas]
    .filter(([, { en }]) => en.length > 1)
    .sort(([, a], [, b]) => b.en.at(-1)!.fecha.localeCompare(a.en.at(-1)!.fecha) || b.carga.value - a.carga.value)
    .map(([clave, { carga, en }]) => ({ clave, carga: `${numero(carga.value)}\u00a0${carga.unit}`, sesiones: en.length, primera: que(en[0]!), ultima: que(en.at(-1)!) }));
}

// ─── Para la revisión ─────────────────────────────────────────────────────────────────────────

/** Los últimos 92 días, lo más largo que abarca una revisión. `null`: en esos días no anotó ninguna serie de este ejercicio. */
export function elTramoParaLaRevision(veces: readonly Vez[], hoy: string): { readonly start: string; readonly end: string } | null {
  const start = sumarDias(hoy, -91);
  return veces.some((v) => v.sesion.fecha >= start && v.sesion.fecha <= hoy && seriesDeLaVez(v).length > 0) ? { start, end: hoy } : null;
}
