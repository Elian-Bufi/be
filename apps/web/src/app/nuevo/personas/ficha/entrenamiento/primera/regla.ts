/**
 * La cuenta de la primera sesión: qué carga probar después de cada serie, cuándo alcanza y con qué arranca. Sin React
 * (`test/nuevo-primera-sesion.test.mjs`).
 *
 * - **Con quien recién empieza no se estima nada:** arranca con lo más pesado que hizo cómodo. Al decir cuántas repeticiones quedaban
 *   lo común es errarle por unas tres (Steele y otros, 2017; 141 personas), y más sin experiencia.
 * - **Con quien ya entrena** se busca una serie que deje 2 en reserva o menos y de ahí sale su 1RM (`calibrar`, la cuenta de BE), y de
 *   él la carga para 8 repeticiones con 2 en reserva.
 * - **Nunca se propone una carga que no sepamos que puede:** «3 o más» se toma como 3, y con eso la que sigue le tiene que dar para cinco
 *   repeticiones por lo menos. Tampoco una que ya le costó.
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
const paraAbajo = (v: number, p: number): number => redondo(Math.floor(v / p + 1e-9) * p);
/** La más liviana que hay: la barra pesa 20. */
const laMasLiviana = (e: Pick<Ejercicio, 'mide' | 'implemento'>): number => (e.mide === 'kg' && e.implemento === 'BARRA' ? 20 : escalon(e, 0));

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
/** Cuánto sube, como mucho, cuando sobran 3 o más: menos con quien recién empieza. */
const SUBE: Readonly<Record<Camino, number>> = { empieza: 1.2, entrena: 1.3 };
/** Lo más que se anota en una serie. */
export const CARGA_MAXIMA = 500;
const posibles = (s: Serie): number => s.cuanto + s.quedaban;
/** Cuánto más o menos carga da para otra cantidad de repeticiones posibles (Epley). */
const otraCarga = (kg: number, da: number, para: number): number => (kg * (1 + da / 30)) / (1 + para / 30);
/**
 * La que sigue: hasta un 20 o un 30 % más, sin pasar la que le da para cinco repeticiones aunque le quedaran justo las que dijo. Un escalón
 * como poco; con mancuernas de 4 en adelante, dos kilos, que es lo que hay entre una y otra en casi todos lados.
 */
function subir(camino: Camino, e: Ejercicio, s: Serie): number {
  const quiere = Math.min(s.kg * SUBE[camino], otraCarga(s.kg, posibles(s), Math.min(5, s.cuanto)));
  const unoMas = e.implemento === 'MANCUERNA' && s.kg >= 4 ? s.kg + 2 : mover(e, s.kg, 1);
  return Math.min(CARGA_MAXIMA, Math.max(paraAbajo(quiere, escalon(e, quiere)), redondo(unoMas)));
}

export type Estimado = { readonly valor: number; readonly posibles: number; readonly orientativo: boolean };
/** El 1RM de una serie, o por qué no se estima. Nunca con quien recién empieza, ni fuera de los kilos, ni en el tronco. */
export function estimar(camino: Camino, e: Ejercicio, s: Serie): Estimado | 'no-corresponde' | 'sobraban' | 'muchas' {
  if (camino !== 'entrena' || e.mide !== 'kg' || e.patron === 'tronco') return 'no-corresponde';
  const r = calibrar({ carga: { value: s.kg, unit: 'kg' }, repeticiones: s.cuanto, rir: s.quedaban });
  if (!r.ok) return r.motivo === 'RIR_MAYOR_QUE_2' ? 'sobraban' : r.motivo === 'REPETICIONES_FUERA' ? 'muchas' : 'no-corresponde';
  if (posibles(s) > TOPE_DE_LA_ESTIMACION) return 'muchas';
  return { valor: r.valor.value, posibles: posibles(s), orientativo: e.implemento !== 'BARRA' || posibles(s) > TOPE_DEL_NUCLEO };
}
const seEstima = (r: ReturnType<typeof estimar>): r is Estimado => typeof r === 'object';

export const REPETICIONES_DEL_ARRANQUE = 8;
export const RESERVA_DEL_ARRANQUE = 2;
const LAS_DEL_ARRANQUE = REPETICIONES_DEL_ARRANQUE + RESERVA_DEL_ARRANQUE;

const valorDe = (e: Ejercicio, s: Serie): number => (e.mide === 'kg' ? s.kg : s.cuanto);
/** Con esta carga podría hacer una serie de 8 dejando 2; en segundos, llegó sin perder la línea. */
const comoda = (e: Ejercicio, s: Serie): boolean => (e.mide === 'seg' ? s.quedaban > 0 : s.quedaban >= 2 && (e.mide === 'reps' || posibles(s) >= LAS_DEL_ARRANQUE));
const leCosto = (s: Serie): boolean => s.quedaban < 2;
/** La serie de la que sale con qué arranca: la que da el 1RM más alto; si no se estima, la más pesada que hizo cómoda. `null`: ninguna. */
export function laQueManda(camino: Camino, { ejercicio: e, series }: Pick<Movimiento, 'ejercicio' | 'series'>): number | null {
  let mejor: number | null = null;
  let mas = 0;
  series.forEach((s, i) => {
    const r = estimar(camino, e, s);
    if (seEstima(r) && r.valor > mas) [mejor, mas] = [i, r.valor];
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
/** «10 kg cada una». */
export const conCadaUna = (e: Pick<Ejercicio, 'mide' | 'implemento' | 'nombre'>, v: number): string => `${conSuUnidad(e, v)}${cadaUna(e)}`;
const COMO_LLEGO: Readonly<Record<Quedaban, string>> = { 3: 'podía seguir', 2: 'podía seguir', 1: 'llegó justo', 0: 'perdió la línea' };
const LE_QUEDABAN: Readonly<Record<Quedaban, string>> = { 0: 'no le quedaba ninguna', 1: 'le quedaba 1', 2: 'le quedaban 2', 3: 'le quedaban 3 o más' };
export const comoFue = (e: Pick<Ejercicio, 'mide'>, q: Quedaban): string => (e.mide === 'seg' ? COMO_LLEGO[q] : LE_QUEDABAN[q]);
/** «12 kg × 10, le quedaban 2». */
export const laSerieEnPalabras = (e: Pick<Ejercicio, 'mide'>, s: Serie): string => `${e.mide === 'kg' ? `${numero(s.kg, 2)} kg × ${s.cuanto}` : conSuUnidad(e, s.cuanto)}, ${comoFue(e, s.quedaban)}`;

export interface LoQueSigue {
  /** La carga (o los segundos, o las repeticiones) que viene puesta para anotar. */
  readonly proba: number;
  /** Las repeticiones que se le piden con esa carga. `null`: no va por carga. */
  readonly pide: number | null;
  readonly dice: string;
  readonly porQue: string;
  /** Con lo hecho ya se sabe con qué arranca. */
  readonly alcanza: boolean;
}
/** Después de esta cantidad, lo que falta lo dicen sus registros. */
const SERIES_QUE_ALCANZAN = 6;
const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
/** La que sigue sin llegar a una que ya le costó. `null`: entre las dos no hay otra. */
function sinLaQueLeCosto(e: Ejercicio, series: readonly Serie[], desde: number, quiere: number): number | null {
  const techo = Math.min(...series.filter((s) => leCosto(s) && valorDe(e, s) > desde).map((s) => valorDe(e, s)));
  const va = quiere < techo ? quiere : mover(e, techo, -1);
  return va > desde ? va : null;
}

export function loQueSigue(camino: Camino, m: Movimiento): LoQueSigue {
  const { ejercicio: e, series } = m;
  const s = series.at(-1);
  const X = (v: number) => conCadaUna(e, v);
  if (!s) {
    const proba = deEntrada(camino, e);
    return { proba, pide: e.mide === 'kg' ? (camino === 'entrena' ? 8 : 10) : null, dice: `Empezá liviano: ${e.implemento === 'BARRA' && e.mide === 'kg' && proba === 20 ? 'la barra sola' : X(proba)}.`, porQue: camino === 'entrena' ? 'Una que le sobre, para ver cómo lo hace.' : e.mide === 'seg' ? 'Veinte segundos alcanzan para ver cómo lo hace.' : 'Diez repeticiones alcanzan para ver cómo lo hace.', alcanza: false };
  }
  const v = valorDe(e, s);
  const pide = e.mide === 'kg' ? s.cuanto : null;
  const hasta = (dice: string, porQue: string): LoQueSigue => ({ proba: v, pide, dice, porQue, alcanza: true });
  const conQue = () => `Arranca con ${X(arranque(camino, m)?.con ?? v)}.`;
  const corregir = paraCorregir(m);
  if (corregir.length > 0 && !leCosto(s)) return hasta('Hasta acá por hoy.', `Sin subir hasta corregir: ${corregir.map(enMinuscula).join(', ')}.`);
  const yaVan = series.length >= SERIES_QUE_ALCANZAN;
  if (e.mide !== 'kg') {
    const va = s.quedaban === 3 && !yaVan && (e.mide === 'seg' || v < 20) ? sinLaQueLeCosto(e, series, v, v + (e.mide === 'seg' ? 10 : 3)) : null;
    if (va !== null) return { proba: va, pide, dice: e.mide === 'seg' ? `Seguí con ${X(va)}.` : `Probá con ${X(va)}.`, porQue: e.mide === 'seg' ? 'Podía seguir.' : 'Le quedaban 3 o más.', alcanza: false };
    if (e.mide === 'reps') return hasta('Con esta alcanza.', 'Con su propio peso no hay carga que estimar: arranca por repeticiones.');
    return hasta(s.quedaban ? 'Con esta alcanza.' : 'Hasta acá.', s.quedaban === 1 ? 'Llegó justo: arranca con menos.' : s.quedaban ? 'Podía seguir: con esto hay de dónde subir.' : 'Perdió la línea: arranca con menos.');
  }
  const r = estimar(camino, e, s);
  if (seEstima(r)) {
    const cual = laQueManda(camino, m)!;
    const suyo = estimar(camino, e, series[cual]!);
    if (cual !== series.length - 1 && seEstima(suyo)) return hasta(`Vale la de ${X(series[cual]!.kg)}: su 1RM estimado es ≈ ${numero(suyo.valor, 1)} kg.`, 'De esta última sale menos.');
    return hasta(`Esta ya sirve: su 1RM estimado es ≈ ${numero(r.valor, 1)} kg${cadaUna(e)}.`, r.orientativo ? `Orientativo: ${e.implemento === 'BARRA' ? 'son más de 10 repeticiones posibles' : 'fuera de la barra, la técnica pesa más en la cuenta'}.` : 'No hace falta ir más lejos.');
  }
  if (r === 'muchas' || s.quedaban === 3) {
    if (yaVan) return hasta(`Con seis series alcanza. ${conQue()}`, 'Lo que falte lo van a decir sus registros.');
    if (r === 'no-corresponde' && posibles(s) < LAS_DEL_ARRANQUE) return { proba: v, pide: REPETICIONES_DEL_ARRANQUE, dice: `Con esa misma, pedile ${REPETICIONES_DEL_ARRANQUE}.`, porQue: 'Con tan pocas no se sabe si es para una serie entera.', alcanza: false };
    const va = sinLaQueLeCosto(e, series, v, subir(camino, e, s));
    if (va === null) return hasta(conQue(), v >= CARGA_MAXIMA ? 'Es lo más que se anota.' : 'La que sigue ya le costó.');
    const pedile = r === 'muchas' ? 5 : camino === 'entrena' ? Math.min(s.cuanto, 8) : s.cuanto;
    return {
      proba: va,
      pide: pedile,
      dice: `Subí a ${X(va)}${pedile === s.cuanto ? '' : ` y pedile ${pedile}`}.`,
      porQue: r === 'muchas' ? 'Con más de 12 repeticiones posibles no se estima.' : r === 'sobraban' ? 'Le quedaban 3 o más, y así no se estima. Que pare cuando le queden una o dos.' : 'Le quedaban 3 o más: todavía le sobra.',
      alcanza: false,
    };
  }
  if (comoda(e, s)) return hasta('Esta ya sirve.', 'La hizo cómoda, con dos en reserva.');
  if (laQueManda(camino, m) !== null) return hasta(conQue(), 'Esta ya le costó.');
  if (yaVan) return hasta(conQue(), 'Lo que falte lo van a decir sus registros.');
  if (!leCosto(s)) return { proba: v, pide: REPETICIONES_DEL_ARRANQUE, dice: `Con esa misma, pedile ${REPETICIONES_DEL_ARRANQUE}.`, porQue: 'Con tan pocas no se sabe si es para una serie entera.', alcanza: false };
  if (v <= laMasLiviana(e)) return hasta('Es la más liviana que hay.', 'Probá una variante más simple.');
  const baja = Math.max(laMasLiviana(e), Math.min(mover(e, v, -1), paraAbajo(v * 0.85, escalon(e, v))));
  return { proba: baja, pide, dice: `Bajá a ${X(baja)}.`, porQue: 'Le costó de entrada.', alcanza: false };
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
  /** Con ninguna le daba para una serie de 8 cómoda. */
  readonly leCosto: boolean;
  readonly unoRM: Estimado | null;
  readonly corregir: readonly string[];
  /** La cuenta daba más, pero hay algo para corregir: queda la que ya hizo. */
  readonly frenada: boolean;
}
/** Lo que hay para corregir, de lo que se vio. */
export const paraCorregir = ({ ejercicio, visto }: Pick<Movimiento, 'ejercicio' | 'visto'>): readonly string[] => LO_QUE_SE_VE[ejercicio.patron].flatMap((v) => (v.corregir && visto.includes(v.dice) ? [v.dice] : []));

/** La carga para tantas repeticiones con tantas en reserva, desde lo que se vio. Los redondeos hacia abajo no le sacan kilos que ya hizo. */
export function cargaPara(e: Ejercicio, unoRM: Estimado, vista: Serie, repeticiones: number, reserva: number): number | null {
  const r = cargaParaRepeticiones(unoRM.valor, 'kg', repeticiones, reserva, escalon(e, unoRM.valor * 0.75));
  if (!r.hay) return null;
  return vista.cuanto + vista.quedaban >= repeticiones + reserva ? Math.max(r.carga, vista.kg) : r.carga;
}

/** Hasta dónde se puede ir por una serie que le costó: esa misma, si le quedaba una; si no, una menos. */
const elTecho = (e: Ejercicio, s: Serie): number => (s.quedaban === 1 || e.mide === 'reps' ? valorDe(e, s) : mover(e, valorDe(e, s), -1));

/** Con qué arranca, de dónde sale y cuánto se puede mover en dos semanas. `null`: todavía no hizo ninguna serie. */
export function arranque(camino: Camino, m: Movimiento): Arranque | null {
  const { ejercicio: e, series } = m;
  if (m.salteado || series.length === 0) return null;
  const manda = laQueManda(camino, m);
  const serie = manda === null ? series.reduce((a, b) => (valorDe(e, b) < valorDe(e, a) ? b : a)) : series[manda]!;
  const r = manda === null ? null : estimar(camino, e, serie);
  const unoRM = r && seEstima(r) ? r : null;
  const sale = ((): number => {
    if (unoRM) return cargaPara(e, unoRM, serie, REPETICIONES_DEL_ARRANQUE, RESERVA_DEL_ARRANQUE) ?? serie.kg;
    if (e.mide === 'seg') return Math.max(5, serie.cuanto - (serie.quedaban === 1 ? 5 : serie.quedaban ? 0 : 10));
    if (e.mide === 'reps') return comoda(e, serie) ? serie.cuanto : Math.max(1, serie.cuanto - 2 + serie.quedaban);
    if (manda !== null) return serie.kg;
    // Ninguna le daba para 8 con 2 en reserva: un escalón menos, o más si hizo muy pocas.
    return Math.min(serie.kg, Math.max(laMasLiviana(e), Math.min(mover(e, serie.kg, -1), paraAbajo(otraCarga(serie.kg, posibles(serie), LAS_DEL_ARRANQUE), escalon(e, serie.kg)))));
  })();
  const corregir = paraCorregir(m);
  const daba = corregir.length > 0 ? Math.min(sale, valorDe(e, serie)) : sale;
  const con = m.elegida ?? daba;
  const p = escalon(e, con);
  // Tres repeticiones de error sobre diez posibles son 3 de 40 partes de la carga; un escalón, como poco.
  let [desde, hasta] = e.mide === 'kg' ? [Math.min(Math.ceil((con * 37) / 40 / p - 1e-9) * p, con - p), Math.max(Math.floor((con * 43) / 40 / p + 1e-9) * p, con + p)] : e.mide === 'seg' ? [Math.max(5, con - 5), con + 10] : [Math.max(1, con - 3), con + 3];
  if (desde <= 0) desde = con;
  // Si con más ya le costó, el techo es esa.
  if (!unoRM) for (const s of series) if (leCosto(s) && valorDe(e, s) >= con) hasta = Math.min(hasta, elTecho(e, s));
  if (corregir.length > 0) hasta = con;
  return { con, daba, desde: redondo(Math.min(desde, con)), hasta: redondo(Math.max(hasta, con)), serie, leCosto: manda === null, unoRM, corregir, frenada: daba < sale };
}
