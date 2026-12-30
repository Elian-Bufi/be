/**
 * Lo que pide un ejercicio, serie por serie, sin React: repeticiones o tiempo, kilos, esfuerzo y descanso. Cada celda se escribe como
 * se dice («8-12», «40 s», «62,5», «1:30»); lo que no se entiende queda como NaN, que es como el editor anterior lo marca: no se guarda
 * y se dice dónde está. Vacía quiere decir que eso no se indica.
 *
 * Una serie puede traer lo suyo o tomarlo del ejercicio (DL-122). Acá siempre se ve lo que vale, y escribir en una serie la deja con lo
 * suyo, sin mover a las demás.
 */
import {
  CARDIO_SIN_INDICAR,
  conElCardio,
  ejercicioPlegadoDelEditor,
  esCriterioRir,
  esDeCardioPorLaClasificacion,
  esfuerzoEnCampo,
  esPorTiempo,
  leerDescanso,
  leerNumero,
  leerRpeEscrito,
  leerTiempoDeLaSerie,
  numero,
  objetivosEfectivos,
  REPETICIONES_DE_APROXIMACION,
  tiempoDeLaSerie,
  type EjercicioEncontrado,
  type NotacionDelEsfuerzo,
  type PrescripcionLeida,
} from '@be/domain';
import { leerRepeticiones } from '../../../pro/advisees/training/planilla-de-series';
import { prescripcionesDeLosMarcados } from '../../../pro/advisees/training/varios-a-la-vez';
import type { PrescripcionE } from './borrador';

export type SerieE = PrescripcionE['sets'][number];
export type CampoDeLaSerie = 'repeticiones' | 'carga' | 'esfuerzo' | 'descanso';
export type UnidadDeCarga = 'kg' | 'lb';

/** El tope de series de un ejercicio, el del contrato. */
export const TOPE_DE_SERIES = 20;
const DESCANSO_MAXIMO = 3600;
const RIR_MAXIMO = 10;

export const esCalentamiento = (s: SerieE): boolean => s.setKind === 'WARM_UP';
const roto = (n: number | null | undefined): boolean => typeof n === 'number' && Number.isNaN(n);

export const relojDe = (segundos: number): string => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
function repeticionesEnCampo(r: SerieE['repetitions']): string {
  if (!r) return '';
  if ('seconds' in r) return roto(r.seconds) ? '' : tiempoDeLaSerie(r.seconds);
  if ('value' in r) return roto(r.value) ? '' : String(r.value);
  return roto(r.min) || roto(r.max) ? '' : `${r.min}-${r.max}`;
}
const repeticionesRotas = (r: SerieE['repetitions']): boolean => !!r && ('seconds' in r ? roto(r.seconds) : 'value' in r ? roto(r.value) : roto(r.min) || roto(r.max));

/** Una celda como se ve: su texto y si lo escrito no se entiende. */
export interface CeldaDeLaSerie {
  readonly texto: string;
  readonly noSeLee: boolean;
}
export interface FilaDeLaSerie {
  readonly calentamiento: boolean;
  /** El número entre las de su clase: el calentamiento se cuenta aparte. */
  readonly numero: number;
  readonly celdas: Readonly<Record<CampoDeLaSerie, CeldaDeLaSerie>>;
}

export function filasDe(p: PrescripcionE, notacion: NotacionDelEsfuerzo): readonly FilaDeLaSerie[] {
  const valen = objetivosEfectivos(p);
  const unidad = unidadDe(p);
  const cuantas = { calentamiento: 0, trabajo: 0 };
  return p.sets.map((s, n) => {
    const calentamiento = esCalentamiento(s);
    const { suggestedLoad: carga, rir, restSeconds: descanso } = valen[n]!;
    const celda = (vale: number | null | undefined, como: (x: number) => string): CeldaDeLaSerie => ({ texto: typeof vale === 'number' && !roto(vale) ? como(vale) : '', noSeLee: roto(vale) });
    return {
      calentamiento,
      numero: (cuantas[calentamiento ? 'calentamiento' : 'trabajo'] += 1),
      celdas: {
        repeticiones: { texto: repeticionesEnCampo(s.repetitions), noSeLee: repeticionesRotas(s.repetitions) },
        // Sin el punto de los miles: escrito de vuelta no se entendería.
        // Una serie en otra unidad lo dice: sola, «135» en la columna de kilos se leería como kilos.
        carga: celda(carga?.value, (x) => `${numero(x).replace(/\./g, '')}${carga!.unit === unidad ? '' : ` ${carga!.unit}`}`),
        esfuerzo: celda(rir, (x) => esfuerzoEnCampo(x, notacion)),
        descanso: celda(descanso, relojDe),
      },
    };
  });
}

const enRango = (n: number | null, maximo: number): number => (n !== null && n >= 0 && n <= maximo ? n : Number.NaN);
/** «90», «1:30», «90 s» o «2 min». */
export const descansoEscrito = (t: string): number => enRango(leerDescanso(t) ?? leerTiempoDeLaSerie(t), DESCANSO_MAXIMO);

/** El esfuerzo de una serie. Al ponerlo, cada una queda con el suyo; sin ninguno, el ejercicio deja de pedirlo. */
function conElEsfuerzo(p: PrescripcionE, n: number, rir: number | null): PrescripcionE {
  const deCada = objetivosEfectivos(p).map((o, m) => (m === n ? rir : o.rir));
  if (deCada.every((r) => r === null)) {
    return {
      ...p,
      intensity: null,
      sets: p.sets.map((s) => {
        const sin = { ...s };
        delete sin.rir;
        return sin;
      }),
    };
  }
  // El contrato pide un objetivo común aunque ninguna serie lo tome: va el de la primera que lo dice.
  const loDice = (r: number | null): r is number => r !== null && !roto(r);
  const comun = deCada.find((r, m) => loDice(r) && !esCalentamiento(p.sets[m]!)) ?? deCada.find(loDice) ?? 0;
  return { ...p, intensity: { criterion: 'RIR', target: { value: comun } }, sets: p.sets.map((s, m) => ({ ...s, rir: deCada[m]! })) };
}

/** Con el ejercicio en % del 1RM, el esfuerzo no se escribe por serie. */
export const vaEnPorcentaje = (p: PrescripcionE): boolean => p.intensity !== null && !esCriterioRir(p.intensity);

export function conLoEscrito(p: PrescripcionE, n: number, campo: CampoDeLaSerie, texto: string, como: { readonly notacion: NotacionDelEsfuerzo; readonly unidad: UnidadDeCarga }): { readonly p: PrescripcionE; readonly seLee: boolean } {
  const t = texto.trim();
  const conLaSerie = (cambio: Partial<SerieE>): PrescripcionE => ({ ...p, sets: p.sets.map((s, m) => (m === n ? { ...s, ...cambio } : s)) });
  switch (campo) {
    case 'repeticiones': {
      const repetitions = leerRepeticiones(t.replace(/[–—]|\s+a\s+/g, '-'));
      return { p: conLaSerie({ repetitions }), seLee: !repeticionesRotas(repetitions) };
    }
    case 'carga': {
      // La unidad escrita manda sobre la de la columna: «135 lb» son libras aunque el ejercicio vaya en kilos.
      const escrita = /\s*(kg|lb)$/i.exec(t);
      const value = t === '' ? null : enRango(leerNumero(escrita ? t.slice(0, escrita.index) : t), Number.MAX_SAFE_INTEGER);
      const unit = (escrita?.[1]!.toLowerCase() as UnidadDeCarga | undefined) ?? como.unidad;
      const suya = value === null ? null : { value, unit };
      if (!p.suggestedLoad) return { p: conLaSerie({ suggestedLoad: suya }), seLee: !roto(value) };
      // Los kilos comunes no se ven en ningún lado: pasan a cada serie, y las cuentas salen de lo que dice la tabla.
      const { suggestedLoad: _comun, ...sinLaComun } = p;
      const deCada = objetivosEfectivos(p);
      return { p: { ...sinLaComun, sets: p.sets.map((s, m) => ({ ...s, suggestedLoad: m === n ? suya : deCada[m]!.suggestedLoad })) }, seLee: !roto(value) };
    }
    case 'esfuerzo': {
      const rir = t === '' ? null : enRango(como.notacion === 'RPE' ? leerRpeEscrito(t) : leerNumero(t), RIR_MAXIMO);
      return { p: conElEsfuerzo(p, n, rir), seLee: !roto(rir) };
    }
    case 'descanso': {
      const restSeconds = t === '' ? null : descansoEscrito(t);
      return { p: conLaSerie({ restSeconds }), seLee: !roto(restSeconds) };
    }
  }
}

export const cabeOtraSerie = (p: PrescripcionE): boolean => p.sets.length < TOPE_DE_SERIES;
/** Otra como la última: es lo que casi siempre se quiere. Sin su nota, que es de esa serie. */
export function sumarSerie(p: PrescripcionE): PrescripcionE {
  const ultima = p.sets.at(-1);
  const nueva: SerieE = ultima && !esCalentamiento(ultima) ? structuredClone(ultima) : { repetitions: null };
  delete nueva.note;
  return { ...p, sets: [...p.sets, nueva] };
}
/** El calentamiento va antes que las demás, y nace sin kilos ni esfuerzo: los de trabajo no son los suyos. */
export function sumarCalentamiento(p: PrescripcionE): PrescripcionE {
  const suyas = p.sets.filter(esCalentamiento);
  // Como la última que ya tenía; la primera empieza en 10, salvo que el ejercicio vaya por tiempo.
  const trabajo = p.sets.find((s) => !esCalentamiento(s))?.repetitions;
  const repetitions = suyas.at(-1)?.repetitions ?? (trabajo && esPorTiempo(trabajo) ? null : { value: REPETICIONES_DE_APROXIMACION });
  const nueva: SerieE = { repetitions, setKind: 'WARM_UP', suggestedLoad: null, ...(esCriterioRir(p.intensity) ? { rir: null } : {}) };
  const antes = suyas.length;
  return { ...p, sets: [...p.sets.slice(0, antes), nueva, ...p.sets.slice(antes)] };
}
export const conLaNota = (p: PrescripcionE, n: number, nota: string): PrescripcionE => ({ ...p, sets: p.sets.map((s, m) => (m === n ? { ...s, note: nota || null } : s)) });
export const quitarSerie = (p: PrescripcionE, n: number): PrescripcionE => ({ ...p, sets: p.sets.filter((_, m) => m !== n) });

/** Todas las de trabajo, como la primera. Cada una conserva su nota. */
export function comoLaPrimera(p: PrescripcionE): PrescripcionE {
  const primera = p.sets.find((s) => !esCalentamiento(s));
  if (!primera) return p;
  return {
    ...p,
    sets: p.sets.map((s) => {
      if (esCalentamiento(s) || s === primera) return s;
      const copia = structuredClone(primera);
      delete copia.note;
      return s.note === undefined ? copia : { ...copia, note: s.note };
    }),
  };
}
export function sonTodasIguales(p: PrescripcionE): boolean {
  const deTrabajo = filasDe(p, 'RIR').filter((f) => !f.calentamiento);
  return deTrabajo.every((f) => JSON.stringify(f.celdas) === JSON.stringify(deTrabajo[0]!.celdas));
}

export const unidadDe = (p: PrescripcionE): UnidadDeCarga => p.suggestedLoad?.unit ?? p.sets.find((s) => s.suggestedLoad)?.suggestedLoad?.unit ?? 'kg';
/** Los mismos kilos en todas las de trabajo; las aproximaciones quedan con los suyos. Si son los de cada mancuerna, también se dice: las que estaban en total pasan a la mitad. */
export function conEsosKilos(p: PrescripcionE, carga: { readonly value: number; readonly unit: UnidadDeCarga }, deCadaUna = false): PrescripcionE {
  const deCada = objetivosEfectivos(p);
  const { suggestedLoad: _comun, ...sinLaComun } = p;
  const eraElTotal = deCadaUna && p.loadBasis === 'TOTAL_EXTERNAL';
  const laSuya = (c: (typeof deCada)[number]['suggestedLoad']) => (c && eraElTotal ? { ...c, value: c.value / 2 } : c);
  return { ...sinLaComun, ...(deCadaUna ? { loadBasis: 'PER_IMPLEMENT' as const } : {}), sets: p.sets.map((s, n) => ({ ...s, suggestedLoad: esCalentamiento(s) ? laSuya(deCada[n]!.suggestedLoad) : carga })) };
}
export const tieneCargas = (p: PrescripcionE): boolean => !!p.suggestedLoad || p.sets.some((s) => s.suggestedLoad);
/** Los números quedan como están: pasar kilos a libras los cambiaría sin que nadie lo pida. */
export const enLaUnidad = (p: PrescripcionE, unit: UnidadDeCarga): PrescripcionE => ({
  ...p,
  ...(p.suggestedLoad ? { suggestedLoad: { ...p.suggestedLoad, unit } } : {}),
  sets: p.sets.map((s) => (s.suggestedLoad ? { ...s, suggestedLoad: { ...s.suggestedLoad, unit } } : s)),
});

/** «3 × 8–10 rep. por lado», «3 × 40 s por lado». Sin repeticiones ni tiempo no hay qué aclarar. */
const conSuLado = (r: string): string => (r.includes(' rep.') ? r.replace(' rep.', ' rep. por lado') : r.replace(/^\d+ × [^·+]*[^·+\s]/, (s) => `${s} por lado`));
/** El renglón del ejercicio. Si los kilos cambian entre series, van escritos: «carga por serie» no dice cuáles. */
export function renglonDe(p: PrescripcionE, notacion: NotacionDelEsfuerzo): string {
  const plegado = ejercicioPlegadoDelEditor(p, 0, notacion).resumen;
  const resumen = p.repetitionBasis === 'PER_SIDE' ? conSuLado(plegado) : plegado;
  const cargas = objetivosEfectivos(p).flatMap((o, n) => (esCalentamiento(p.sets[n]!) ? [] : [o.suggestedLoad]));
  const mezcla = new Set(cargas.flatMap((c) => (c ? [c.unit] : []))).size > 1;
  const valores = cargas.map((c) => (c ? `${roto(c.value) ? '?' : numero(c.value)}${mezcla ? ` ${c.unit}` : ''}` : '—'));
  return new Set(valores).size > 1 ? `${resumen} · ${valores.join(' / ')}${mezcla ? '' : ` ${cargas.find((c) => c)?.unit ?? unidadDe(p)}`}` : resumen;
}

/** Los que se eligieron del catálogo, listos para la sesión. Con una línea escrita, cada uno nace con esas series; el cardio va por duración. */
export const ejerciciosNuevos = (elegidos: readonly EjercicioEncontrado[], leida: PrescripcionLeida | null, nuevoId: () => string): readonly PrescripcionE[] =>
  elegidos.map((e) => {
    if (esDeCardioPorLaClasificacion(e)) return conElCardio<PrescripcionE>({ prescriptionId: nuevoId(), exerciseVersionId: e.versionId, sets: [], intensity: null }, CARDIO_SIN_INDICAR);
    return { ...prescripcionesDeLosMarcados([e], leida)[0]!, prescriptionId: nuevoId() };
  });
