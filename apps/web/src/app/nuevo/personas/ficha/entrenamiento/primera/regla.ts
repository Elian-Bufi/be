/**
 * La cuenta de la primera sesión: qué carga probar después de cada serie, cuándo alcanza y con qué arranca. Sin React
 * (`test/nuevo-primera-sesion.test.mjs`).
 *
 * - **Con quien recién empieza no se estima nada:** arranca con lo más pesado que hizo cómodo. Al decir cuántas repeticiones quedaban
 *   lo común es errarle por unas tres (Steele y otros, 2017; 141 personas), y más sin experiencia.
 * - **Con quien ya entrena** se busca una serie que deje 2 en reserva o menos y de ahí sale su 1RM (`calibrar`, la cuenta de BE), y de
 *   él la carga para 8 repeticiones con 2 en reserva.
 * - Lo que hay para corregir manda sobre la cuenta: hasta que salga, no sube.
 */
import { calibrar, cargaParaRepeticiones, numero, TOPE_DE_LA_ESTIMACION, TOPE_DEL_NUCLEO } from '@be/domain';
import { LO_QUE_SE_VE, type Camino, type Ejercicio } from './movimientos';

/** Cuántas más podía: 3 es «3 o más». En segundos: 3 podía seguir, 1 llegó justo, 0 perdió la línea. */
export type Quedaban = 0 | 1 | 2 | 3;
/** `cuanto`: repeticiones o segundos. `kg` es 0 con su propio peso. */
export interface Serie {
  readonly kg: number;
  readonly cuanto: number;
  readonly quedaban: Quedaban;
}
export interface Movimiento {
  readonly ejercicio: Ejercicio;
  readonly series: readonly Serie[];
  readonly visto: readonly string[];
  readonly nota: string;
  readonly salteado: boolean;
  /** Con qué arranca, si lo cambió el profesional. */
  readonly elegida: number | null;
}
export const movimientoNuevo = (ejercicio: Ejercicio, salteado = false): Movimiento => ({ ejercicio, series: [], visto: [], nota: '', salteado, elegida: null });

const redondo = (v: number): number => Math.round(v * 100) / 100;
/** De a cuánto se mueve una carga en el gimnasio: mancuernas de 1 hasta 10 y de 2 después; máquinas de 2,5 hasta 40 y de 5 después; barra, de 2,5. */
export function escalon({ mide, implemento }: Pick<Ejercicio, 'mide' | 'implemento'>, v: number): number {
  if (mide === 'seg') return 5;
  if (mide === 'reps') return 1;
  return implemento === 'MANCUERNA' ? (v <= 10 ? 1 : 2) : implemento === 'MAQUINA' && v >= 40 ? 5 : 2.5;
}
/** Un escalón más o menos, al que sigue en la grilla. */
export function mover(e: Pick<Ejercicio, 'mide' | 'implemento'>, v: number, para: 1 | -1): number {
  const p = escalon(e, para < 0 ? v - 0.01 : v + 0.01);
  return Math.max(p, redondo(para > 0 ? Math.floor(v / p + 1e-9) * p + p : Math.ceil(v / p - 1e-9) * p - p));
}
const alEscalon = (v: number, p: number): number => redondo(Math.round(v / p + 1e-9) * p);

const DE_ENTRADA: Readonly<Record<Camino, Readonly<Record<Ejercicio['implemento'], number>>>> = {
  empieza: { BARRA: 20, MANCUERNA: 4, MAQUINA: 15, OTRO: 5 },
  entrena: { BARRA: 40, MANCUERNA: 10, MAQUINA: 30, OTRO: 10 },
};
/** Con cuánto se prueba primero: algo que le sobre, para ver cómo lo hace. */
export function deEntrada(camino: Camino, { nombre, patron, mide, implemento }: Ejercicio): number {
  if (mide !== 'kg') return mide === 'seg' ? 20 : 10;
  if (/goblet/i.test(nombre)) return camino === 'entrena' ? 12 : 6;
  if (/prensa/i.test(nombre)) return camino === 'entrena' ? 60 : 30;
  if (camino === 'entrena' && implemento === 'BARRA') return patron === 'cadera' ? 60 : /hombros/i.test(nombre) ? 20 : 40;
  return DE_ENTRADA[camino][implemento];
}
/** Cuánto sube cuando sobran 3 o más: menos con quien recién empieza. */
const SUBE: Readonly<Record<Camino, number>> = { empieza: 1.2, entrena: 1.3 };
function subir(camino: Camino, e: Ejercicio, kg: number): number {
  const quiere = kg * SUBE[camino];
  const p = escalon(e, quiere);
  return Math.max(alEscalon(quiere, p), redondo(kg + (e.implemento === 'MANCUERNA' ? 2 : p)));
}

export type Estimado = { readonly valor: number; readonly posibles: number; readonly orientativo: boolean };
/** El 1RM de una serie, o por qué no se estima. Nunca con quien recién empieza, ni fuera de los kilos, ni en el tronco. */
export function estimar(camino: Camino, e: Ejercicio, s: Serie): Estimado | 'no-corresponde' | 'sobraban' | 'muchas' {
  if (camino !== 'entrena' || e.mide !== 'kg' || e.patron === 'tronco') return 'no-corresponde';
  const posibles = s.cuanto + s.quedaban;
  const r = calibrar({ carga: { value: s.kg, unit: 'kg' }, repeticiones: s.cuanto, rir: s.quedaban });
  if (!r.ok) return r.motivo === 'RIR_MAYOR_QUE_2' ? 'sobraban' : r.motivo === 'REPETICIONES_FUERA' ? 'muchas' : 'no-corresponde';
  if (posibles > TOPE_DE_LA_ESTIMACION) return 'muchas';
  return { valor: r.valor.value, posibles, orientativo: e.implemento !== 'BARRA' || posibles > TOPE_DEL_NUCLEO };
}
const seEstima = (r: ReturnType<typeof estimar>): r is Estimado => typeof r === 'object';

const valorDe = (e: Ejercicio, s: Serie): number => (e.mide === 'kg' ? s.kg : s.cuanto);
const comoda = (e: Ejercicio, s: Serie): boolean => (e.mide === 'seg' ? s.quedaban > 0 : s.quedaban >= 2);
/** La serie de la que sale con qué arranca: la de más carga que se estima; si no, la más pesada que hizo cómoda. `null`: todas le costaron. */
export function laQueManda(camino: Camino, { ejercicio: e, series }: Pick<Movimiento, 'ejercicio' | 'series'>): number | null {
  let mejor: number | null = null;
  series.forEach((s, i) => {
    if (seEstima(estimar(camino, e, s)) && (mejor === null || s.kg > series[mejor]!.kg)) mejor = i;
  });
  if (mejor !== null) return mejor;
  series.forEach((s, i) => {
    if (comoda(e, s) && (mejor === null || valorDe(e, s) >= valorDe(e, series[mejor]!))) mejor = i;
  });
  return mejor;
}

const UNIDAD = { kg: 'kg', seg: 's', reps: 'repeticiones' } as const;
export const conSuUnidad = (e: Pick<Ejercicio, 'mide'>, v: number): string => `${numero(v, 2)}\u00a0${UNIDAD[e.mide]}`;
/** «cada una», con las de a dos. */
export const cadaUna = (e: Pick<Ejercicio, 'mide' | 'implemento' | 'nombre'>): string => (e.mide === 'kg' && e.implemento === 'MANCUERNA' && !/goblet|un brazo/i.test(e.nombre) ? ' cada una' : '');
const COMO_LLEGO: Readonly<Record<Quedaban, string>> = { 3: 'podía seguir', 2: 'podía seguir', 1: 'llegó justo', 0: 'perdió la línea' };
const LE_QUEDABAN: Readonly<Record<Quedaban, string>> = { 0: 'no le quedaba ninguna', 1: 'le quedaba 1', 2: 'le quedaban 2', 3: 'le quedaban 3 o más' };
export const comoFue = (e: Pick<Ejercicio, 'mide'>, q: Quedaban): string => (e.mide === 'seg' ? COMO_LLEGO[q] : LE_QUEDABAN[q]);
/** «12 kg × 10, le quedaban 2». */
export const laSerieEnPalabras = (e: Pick<Ejercicio, 'mide'>, s: Serie): string => `${e.mide === 'kg' ? `${numero(s.kg, 2)} kg × ${s.cuanto}` : conSuUnidad(e, s.cuanto)}, ${comoFue(e, s.quedaban)}`;

export interface LoQueSigue {
  /** La carga (o los segundos, o las repeticiones) que viene puesta para anotar. */
  readonly proba: number;
  readonly dice: string;
  readonly porQue: string;
  /** Con lo hecho ya se sabe con qué arranca. */
  readonly alcanza: boolean;
}
/** Después de esta cantidad, lo que falta lo dicen sus registros. */
const SERIES_QUE_ALCANZAN = 6;
export function loQueSigue(camino: Camino, m: Pick<Movimiento, 'ejercicio' | 'series'>): LoQueSigue {
  const { ejercicio: e, series } = m;
  const s = series.at(-1);
  const X = (v: number) => conSuUnidad(e, v);
  if (!s) {
    const proba = deEntrada(camino, e);
    return { proba, dice: `Empezá liviano: ${e.implemento === 'BARRA' && e.mide === 'kg' && proba === 20 ? 'la barra sola' : X(proba)}.`, porQue: camino === 'entrena' ? 'Una que le sobre, para ver cómo lo hace.' : 'Diez repeticiones alcanzan para ver cómo lo hace.', alcanza: false };
  }
  if (e.mide === 'seg') {
    if (s.quedaban === 3 && series.length < 4) return { proba: s.cuanto + 10, dice: `Seguí con ${X(s.cuanto + 10)}.`, porQue: 'Podía seguir: sumá 10 segundos.', alcanza: false };
    return { proba: s.cuanto, dice: s.quedaban ? 'Con esta alcanza.' : 'Hasta acá.', porQue: s.quedaban === 1 ? 'Llegó justo: arranca con 5 segundos menos.' : s.quedaban ? 'Podía seguir: con esto hay de dónde subir.' : 'Perdió la línea: arranca con menos.', alcanza: true };
  }
  if (e.mide === 'reps') {
    if (s.quedaban === 3 && s.cuanto < 20) return { proba: s.cuanto + 3, dice: `Probá con ${X(s.cuanto + 3)}.`, porQue: 'Le quedaban 3 o más: sumá tres.', alcanza: false };
    return { proba: s.cuanto, dice: 'Con esta alcanza.', porQue: 'Con su propio peso no hay carga que estimar: arranca por repeticiones.', alcanza: true };
  }
  const sube = subir(camino, e, s.kg);
  if (camino === 'entrena') {
    const r = estimar(camino, e, s);
    if (seEstima(r)) return { proba: s.kg, dice: `Esta ya sirve: su 1RM estimado es ≈ ${numero(r.valor, 1)} kg.`, porQue: r.orientativo ? `Orientativo: ${e.implemento === 'BARRA' ? 'son más de 10 repeticiones posibles' : 'fuera de la barra, la técnica pesa más en la cuenta'}.` : 'No hace falta ir más lejos.', alcanza: true };
    if (r === 'muchas') return { proba: sube, dice: `Subí a ${X(sube)} y pedile entre 5 y 8.`, porQue: 'Con más de 12 repeticiones posibles no se estima.', alcanza: false };
    if (r === 'sobraban') return { proba: sube, dice: `Subí a ${X(sube)}.`, porQue: 'Le quedaban 3 o más, y así no se estima.', alcanza: false };
  }
  const manda = laQueManda(camino, m);
  if (s.quedaban === 3) {
    if (series.length >= SERIES_QUE_ALCANZAN) return { proba: s.kg, dice: `Con seis series alcanza: arranca con ${X(s.kg)}.`, porQue: 'Lo que falte lo van a decir sus registros.', alcanza: true };
    return { proba: sube, dice: `Subí a ${X(sube)}.`, porQue: 'Le quedaban 3 o más: todavía le sobra.', alcanza: false };
  }
  if (s.quedaban === 2) return { proba: s.kg, dice: 'Esta ya sirve.', porQue: 'La hizo cómoda, con dos en reserva.', alcanza: true };
  if (manda !== null) return { proba: s.kg, dice: `Arranca con ${X(series[manda]!.kg)}.`, porQue: 'Esta ya le costó.', alcanza: true };
  const p = escalon(e, s.kg);
  const baja = redondo(s.kg - Math.max(p, alEscalon(s.kg * 0.15, p)));
  return baja >= p ? { proba: baja, dice: `Bajá a ${X(baja)}.`, porQue: 'Le costó de entrada.', alcanza: false } : { proba: s.kg, dice: 'Es la más liviana que hay.', porQue: 'Probá una variante más simple.', alcanza: true };
}

export interface Arranque {
  readonly con: number;
  /** Lo que daba la cuenta, si el profesional puso otra. */
  readonly daba: number;
  /** Las primeras dos semanas puede ir de acá… */
  readonly desde: number;
  /** …hasta acá. Igual a `con`: no sube. */
  readonly hasta: number;
  readonly serie: Serie;
  /** Ninguna le salió cómoda. */
  readonly leCosto: boolean;
  readonly unoRM: Estimado | null;
  readonly corregir: readonly string[];
}
export const REPETICIONES_DEL_ARRANQUE = 8;
export const RESERVA_DEL_ARRANQUE = 2;
/** Lo que hay para corregir, de lo que se vio. */
export const paraCorregir = ({ ejercicio, visto }: Pick<Movimiento, 'ejercicio' | 'visto'>): readonly string[] => LO_QUE_SE_VE[ejercicio.patron].flatMap((v) => (v.corregir && visto.includes(v.dice) ? [v.dice] : []));

/** La carga para tantas repeticiones con tantas en reserva, desde lo que se vio. Los redondeos hacia abajo no le sacan kilos que ya hizo. */
export function cargaPara(e: Ejercicio, unoRM: Estimado, vista: Serie, repeticiones: number, reserva: number): number | null {
  const r = cargaParaRepeticiones(unoRM.valor, 'kg', repeticiones, reserva, escalon(e, unoRM.valor * 0.75));
  if (!r.hay) return null;
  return vista.cuanto + vista.quedaban >= repeticiones + reserva ? Math.max(r.carga, vista.kg) : r.carga;
}

/** Con qué arranca, de dónde sale y cuánto se puede mover en dos semanas. `null`: todavía no hizo ninguna serie. */
export function arranque(camino: Camino, m: Movimiento): Arranque | null {
  const { ejercicio: e, series } = m;
  if (m.salteado || series.length === 0) return null;
  const manda = laQueManda(camino, m);
  const serie = series[manda ?? 0]!;
  const r = manda === null ? null : estimar(camino, e, serie);
  const unoRM = r && seEstima(r) ? r : null;
  const daba = ((): number => {
    if (unoRM) return cargaPara(e, unoRM, serie, REPETICIONES_DEL_ARRANQUE, RESERVA_DEL_ARRANQUE) ?? serie.kg;
    if (e.mide === 'seg') return Math.max(5, serie.cuanto - (serie.quedaban === 1 ? 5 : serie.quedaban ? 0 : 10));
    if (e.mide === 'reps') return comoda(e, serie) ? serie.cuanto : Math.max(1, serie.cuanto - 2 + serie.quedaban);
    return manda === null ? mover(e, serie.kg, -1) : serie.kg;
  })();
  const con = m.elegida ?? daba;
  const p = escalon(e, con);
  // Tres repeticiones de error sobre diez posibles son 3 de 40 partes de la carga; un escalón, como poco.
  let [desde, hasta] = e.mide === 'kg' ? [Math.min(Math.ceil((con * 37) / 40 / p - 1e-9) * p, con - p), Math.max(Math.floor((con * 43) / 40 / p + 1e-9) * p, con + p)] : e.mide === 'seg' ? [Math.max(5, con - 5), con + 10] : [Math.max(1, con - 3), con + 3];
  if (desde <= 0) desde = con;
  const corregir = paraCorregir(m);
  // Si ya probó una más pesada y le costó, el techo es esa.
  if (e.mide === 'kg' && !unoRM) for (const s of series) if (s.kg > con && !comoda(e, s)) hasta = Math.min(hasta, s.kg);
  if (corregir.length > 0) hasta = con;
  return { con, daba, desde: redondo(desde), hasta: redondo(hasta), serie, leCosto: manda === null, unoRM, corregir };
}
