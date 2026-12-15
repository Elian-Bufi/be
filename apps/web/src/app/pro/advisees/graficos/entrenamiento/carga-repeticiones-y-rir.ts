/**
 * GR-03 · Carga, repeticiones y RIR de la misma serie, en tres paneles alineados (WP-GRAFICOS fase 2, rama B; DL-174;
 * B10-08 §23). Lo puro: los tres carriles, cada uno con su unidad y su escala, y lo indicado como franja de fondo en los
 * tres (DL-244: también el RIR, como en las salidas del informe; antes iba hueco, punto por punto).
 *
 * - Sin doble eje: un panel por magnitud, con el mismo eje de fechas y la regla del cursor común.
 * - La serie del mismo número entre sesiones, sin promediar (la progresión por serie de API-PRJ-01).
 * - El eje del RIR va de 0 al máximo registrado, con 5 como mínimo: el contrato admite de 0 a 20, con decimales.
 * - Un RIR sin escribir no es 0: no es un punto, y la tabla dice «sin dato». Lo tildado sin escribir (carga rápida) son
 *   los valores del plan: va hueco y gris, nunca lleno (`marcaDelPunto`).
 * - El RIR indicado sale del comparador (GR-T14): la prescripción de la versión que rigió cada sesión. Se dibuja como
 *   franja de fondo (angosta si es un valor solo); los puntos de lo indicado quedan para la lectura y la tabla, y no se
 *   dibujan huecos si el panel tiene franja (una marca hueca ya dice «sin registro»).
 * - Con la pasada visual: cada carril es de un punto por sesión (`porSesion`), así la marca se ve sobre la línea.
 *
 * Es puro: lo prueba `apps/web/test/graficos-entrenamiento.test.mjs`.
 */
import {
  DETALLE_DE_CARGA_RAPIDA,
  DETALLE_DE_SERIE,
  esPuntoDeCargaRapida,
  numero,
  serieDisponible,
  type FilaDeSerie,
  type Medida,
  type ObservacionDeEvolucion,
  type PuntoAnalitico,
  type SerieAnalitica,
  type VigenciaDePlan,
} from '@be/domain';
import { carrilDeSerie } from '../adaptadores';
import type { CarrilDePuntos, EscalaDelCarril, PuntoDelCarril } from '../carriles';
import { seHizoElEjercicio } from './comparador';
import { COPY_CARGA_REPETICIONES_Y_RIR as C } from './copy';
import { conLaUbicacion, franjasDeLaUltima, franjasDeLoIndicado } from './franja-de-lo-indicado';

/**
 * C16 (pedido de entrenador, 2/12): qué serie de cada sesión se mira. Un número es esa serie en todas las sesiones (la 1 es
 * «Primera serie»); `ULTIMA`, la última hecha en cada sesión, aunque cambie de número: es la que muestra la fatiga acumulada;
 * `TODAS`, cada sesión con sus series en orden, una al lado de la otra y nunca promediadas.
 */
export type SerieQueSeMira = 'ULTIMA' | 'TODAS' | number;

export const ESCALA_DE_LA_CARGA: EscalaDelCarril = { enteros: false };
export const ESCALA_DE_LAS_REPETICIONES: EscalaDelCarril = { enteros: true, desdeCero: true };
/** El RIR, de 0 al máximo registrado, con 5 como mínimo (GR-03). */
export const ESCALA_DEL_RIR: EscalaDelCarril = { enteros: true, desdeCero: true, minimoDelMaximo: 5 };

const SIN_DATO = 'sin dato';

/** El detalle con que un punto de «Última serie» dice qué número de serie fue en su sesión. */
const DETALLE_DEL_NUMERO = 'Número de la serie en la sesión';

/**
 * Lo que se dice además del valor: qué serie fue (en «Última serie»), la carga rápida, la corrección y, con dos sesiones el
 * mismo día, cuál es.
 */
function conLoQueSeSabe(texto: string, p: PuntoAnalitico): string {
  const delDia = p.detail.find((d) => d.label === DETALLE_DE_SERIE.SESION_DEL_DIA)?.value ?? null;
  const cual = p.detail.find((d) => d.label === DETALLE_DEL_NUMERO)?.value ?? null;
  return [texto, ...(cual ? [C.deLaSerie(cual)] : []), ...(esPuntoDeCargaRapida(p) ? [C.cargaRapida] : []), ...(p.corrected ? [C.corregida] : []), ...(delDia ? [C.delDia(delDia)] : [])].join(' · ');
}

/** «80 kg», con lo que se sabe del punto. */
export const lecturaDeLaCarga =
  (unidad: string) =>
  (p: PuntoAnalitico): string =>
    conLoQueSeSabe(p.value === null ? SIN_DATO : `${numero(p.value)} ${unidad}`, p);

/** «8 repeticiones», con lo que se sabe del punto. */
export const lecturaDeLasRepeticiones = (p: PuntoAnalitico): string => conLoQueSeSabe(p.value === null ? SIN_DATO : C.repeticionesEnPalabras(numero(p.value), p.value === 1), p);

/** «RIR 1», con lo que se sabe del punto. */
export const lecturaDelRir = (p: PuntoAnalitico): string => conLoQueSeSabe(p.value === null ? SIN_DATO : C.rirEnPalabras(numero(p.value)), p);

export interface SeriesDeLaSerie {
  readonly carga: SerieAnalitica | null;
  readonly repeticiones: SerieAnalitica | null;
  readonly rir: SerieAnalitica | null;
}

const conValor = (s: SerieAnalitica | null): number => (s ? s.points.filter((p) => p.value !== null).length : 0);

/**
 * La tira de un panel de GR-03, una marca por sesión (con la pasada visual: «Cada sesión» en la leyenda): lo que ya dice
 * el carril y, además, una raya baja en cada sesión sin el dato: un punto sin valor (un RIR sin escribir no es 0) o, en
 * el panel del RIR, una sesión con el RIR indicado y sin registrar. Una sesión con el dato sigue entera.
 */
export function coberturaPorSesion(c: Pick<CarrilDePuntos, 'cobertura' | 'puntos'>, sinDato: readonly string[] = []): CarrilDePuntos['cobertura'] {
  const estados = new Map(c.cobertura.map((d) => [d.fecha, d.estado] as const));
  for (const fecha of [...c.puntos.filter((p) => p.valor === null).map((p) => p.fecha), ...sinDato]) if (!estados.has(fecha)) estados.set(fecha, 'sin');
  return [...estados.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([fecha, estado]) => ({ fecha, estado }));
}

/**
 * Lo indicado solo de las sesiones en las que se hizo el ejercicio (`ejecucionesConElEjercicio`): una sesión «no
 * realizada», o con el ejercicio del plan sin registrar, no tiene un RIR indicado que leer contra nada (revisión del 15/11).
 * La clave de un punto de lo indicado es la de la base: `indicado:<ejecución>:<prescripción>:<serie>`.
 */
export function indicadoDeLasSesionesHechas(indicado: readonly PuntoDelCarril[], hechas: ReadonlySet<string>): PuntoDelCarril[] {
  return indicado.filter((p) => hechas.has(p.clave.split(':')[1] ?? ''));
}

/**
 * Los tres carriles de GR-03, en este orden: la carga (en la unidad de la serie), las repeticiones y el RIR, con el RIR
 * indicado hueco en su panel. `cargadoTarde`: las fechas con la sesión cargada en un día posterior.
 *
 * `sesiones` (revisión del 15/11): las fechas de las sesiones en las que se hizo el ejercicio. Las tres tiras marcan las
 * mismas sesiones, cada una con su raya baja donde a su panel le falta el dato: antes solo la del RIR marcaba la sesión
 * sin series escritas, y en la carga y las repeticiones la línea se cortaba sin que la tira dijera por qué.
 */
export function carrilesDeCargaRepeticionesYRir(
  s: SeriesDeLaSerie,
  o: { readonly serie: SerieQueSeMira; readonly indicado: readonly PuntoDelCarril[]; readonly cargadoTarde: ReadonlySet<string>; readonly sesiones?: readonly string[] },
): CarrilDePuntos[] {
  const carriles: CarrilDePuntos[] = [];
  const sesiones = o.sesiones ?? [];
  const porSesion = (c: CarrilDePuntos, sinDato: readonly string[] = sesiones): CarrilDePuntos => ({ ...c, porSesion: true, cobertura: coberturaPorSesion(c, sinDato) });
  const carga = s.carga ? serieDisponible('entrenamiento.carga', s.carga.unit) : null;
  if (s.carga && carga) {
    carriles.push(
      porSesion(carrilDeSerie(s.carga, carga, {
        id: 'carga',
        nombre: C.carga(o.serie),
        indice: 0,
        metodo: null,
        escala: ESCALA_DE_LA_CARGA,
        descripcion: C.descripcion(conValor(s.carga), o.serie),
        lectura: lecturaDeLaCarga(s.carga.unit),
        cargadoTarde: o.cargadoTarde,
      })),
    );
  }
  const repeticiones = serieDisponible('entrenamiento.repeticiones');
  if (s.repeticiones && repeticiones) {
    carriles.push(
      porSesion(carrilDeSerie(s.repeticiones, repeticiones, {
        id: 'repeticiones',
        nombre: C.repeticiones(o.serie),
        indice: 1,
        metodo: null,
        escala: ESCALA_DE_LAS_REPETICIONES,
        descripcion: C.descripcion(conValor(s.repeticiones), o.serie),
        lectura: lecturaDeLasRepeticiones,
        cargadoTarde: o.cargadoTarde,
      })),
    );
  }
  const rir = serieDisponible('entrenamiento.rir');
  if (s.rir && rir) {
    carriles.push(
      porSesion(carrilDeSerie(s.rir, rir, {
        id: 'rir',
        nombre: C.rir(o.serie),
        indice: 2,
        metodo: null,
        escala: ESCALA_DEL_RIR,
        descripcion: C.descripcion(conValor(s.rir), o.serie),
        lectura: lecturaDelRir,
        cargadoTarde: o.cargadoTarde,
        indicado: o.indicado,
      }), [...sesiones, ...o.indicado.map((p) => p.fecha)]),
    );
  }
  return carriles;
}

/**
 * WP-GRAFICOS-POR-FASE (GPF-05): la franja de lo indicado de fondo en el panel de las repeticiones y, si la unidad es la
 * de lo sugerido, en el de la carga; y en cada punto registrado, dónde queda respecto de lo indicado en su sesión
 * («dentro de lo indicado (8 a 10)», «2 por encima…»), sin calificar. El RIR también (DL-244).
 */
export function conLoIndicadoDeFondo(
  carriles: readonly CarrilDePuntos[],
  observaciones: readonly ObservacionDeEvolucion[],
  o: { readonly serie: number; readonly unidad: 'kg' | 'lb' | null; readonly vigencias: readonly VigenciaDePlan[]; readonly desde: string; readonly hasta: string },
): CarrilDePuntos[] {
  return carriles.map((c) => {
    const medida = medidaConFranja(c.id, o.unidad);
    if (!medida) return c;
    const franjas = franjasDeLoIndicado(observaciones, { serie: o.serie, medida, vigencias: o.vigencias, desde: o.desde, hasta: o.hasta });
    return franjas.length === 0 ? c : { ...c, franjas, puntos: conLaUbicacion(c.puntos, observaciones, o.serie, medida) };
  });
}

/** Los paneles de GR-03 con la franja de fondo: las repeticiones, el RIR y, en la unidad de lo sugerido, la carga. */
const medidaConFranja = (id: string, unidad: 'kg' | 'lb' | null): Medida | null =>
  id === 'repeticiones' ? { variable: 'repeticiones' } : id === 'rir' ? { variable: 'rir' } : id === 'carga' && unidad ? { variable: 'carga', unidad } : null;

/**
 * DL-244 · con «Última serie», la misma franja de fondo, con lo indicado a la última serie de cada sesión (`numeros`, de
 * `seriesDeLaUltima`). La lectura de cada punto no cambia: ya dice qué serie fue.
 */
export function conLoIndicadoDeLaUltima(
  carriles: readonly CarrilDePuntos[],
  observaciones: readonly ObservacionDeEvolucion[],
  numeros: ReadonlyMap<string, number>,
  o: { readonly unidad: 'kg' | 'lb' | null; readonly vigencias: readonly VigenciaDePlan[]; readonly desde: string; readonly hasta: string },
): CarrilDePuntos[] {
  return carriles.map((c) => {
    const medida = medidaConFranja(c.id, o.unidad);
    if (!medida) return c;
    const franjas = franjasDeLaUltima(observaciones, numeros, { medida, vigencias: o.vigencias, desde: o.desde, hasta: o.hasta });
    return franjas.length === 0 ? c : { ...c, franjas };
  });
}

// ─── C16: la última serie de cada sesión y todas las series del día ─────────────────────────────────────

/** Las series que la persona registró en una sesión (las efectivas, sin el calentamiento), en orden. */
const registradas = (o: Pick<ObservacionDeEvolucion, 'comparacion'>): FilaDeSerie[] =>
  o.comparacion.filas.filter((f) => f.registrada.tipo === 'registrada').sort((a, b) => a.numero - b.numero);

/** Los números de serie con algo registrado en el período, de menor a mayor: las series puntuales que se pueden elegir. */
export function numerosRegistrados(observaciones: readonly ObservacionDeEvolucion[]): number[] {
  return [...new Set(observaciones.filter(seHizoElEjercicio).flatMap((o) => registradas(o).map((f) => f.numero)))].sort((a, b) => a - b);
}

/** La clave de una sesión con el ejercicio, la misma que usa lo indicado (`indicado:<ejecución>:<prescripción>:<serie>`). */
const claveDeLaSesion = (o: Pick<ObservacionDeEvolucion, 'comparacion'>): string => `${o.comparacion.executionId}:${o.comparacion.prescriptionId}`;

export interface SeriesDeLaUltima {
  readonly series: SeriesDeLaSerie;
  /** El número de la última serie de cada sesión, por `claveDeLaSesion`: con él se toma lo indicado de esa serie. */
  readonly numeros: ReadonlyMap<string, number>;
}

/**
 * «Última serie»: de cada sesión en que se hizo el ejercicio, la última serie registrada (la de número mayor), aunque cambie
 * de número entre sesiones. Sale del comparador, que ya trae todas las series (API-TRN-21): no se pide nada nuevo. Un punto
 * por sesión, sin promediar; un valor sin escribir no es 0 (va «sin dato») y lo tildado sin escribir va como carga rápida.
 * La carga, solo en la unidad del gráfico.
 */
export function seriesDeLaUltima(observaciones: readonly ObservacionDeEvolucion[], unidad: 'kg' | 'lb' | null): SeriesDeLaUltima {
  const numeros = new Map<string, number>();
  const carga: PuntoAnalitico[] = [];
  const repeticiones: PuntoAnalitico[] = [];
  const rir: PuntoAnalitico[] = [];
  for (const o of observaciones.filter(seHizoElEjercicio)) {
    const todas = registradas(o);
    const ultima = todas[todas.length - 1];
    if (!ultima || ultima.registrada.tipo !== 'registrada') continue;
    const s = ultima.registrada.serie;
    numeros.set(claveDeLaSesion(o), ultima.numero);
    const detalle = [
      { label: DETALLE_DEL_NUMERO, value: String(ultima.numero) },
      ...(s.recordedAs === 'AS_PLANNED' ? [{ label: DETALLE_DE_CARGA_RAPIDA.label, value: DETALLE_DE_CARGA_RAPIDA.value }] : []),
      ...(o.delDia.total > 1 ? [{ label: DETALLE_DE_SERIE.SESION_DEL_DIA, value: String(o.delDia.orden) }] : []),
    ];
    const punto = (que: string, value: number | null): PuntoAnalitico => ({
      pointId: `ultima:${que}:${claveDeLaSesion(o)}`,
      date: o.comparacion.fecha,
      dateEnd: null,
      at: o.comparacion.ocurrio,
      value,
      quality: 'COMPLETE',
      n: 1,
      segment: 'ultima',
      corrected: ultima.corregida,
      partialBucket: false,
      dataClass: null,
      method: null,
      planVersionIds: [],
      coverage: null,
      missing: [],
      detail: detalle,
      sources: [],
      sourcesTruncated: false,
    });
    carga.push(punto('carga', s.load && unidad !== null && s.load.unit === unidad ? s.load.value : null));
    repeticiones.push(punto('repeticiones', s.completedRepetitions));
    rir.push(punto('rir', s.rir));
  }
  const serie = (metricId: string, unit: string, points: PuntoAnalitico[]): SerieAnalitica => ({
    metricId,
    label: metricId,
    unit,
    scale: 'RATIO',
    grain: 'ORIGINAL',
    aggregation: 'NONE',
    points,
    gaps: [],
    segments: [{ segment: 'ultima', label: C.ultimaSerie, breakReason: null }],
    notes: [],
  });
  return {
    series: { carga: unidad === null ? null : serie('entrenamiento.carga', unidad, carga), repeticiones: serie('entrenamiento.repeticiones', 'repeticiones', repeticiones), rir: serie('entrenamiento.rir', 'RIR', rir) },
    numeros,
  };
}

/** C16 en «Analizar»: el nombre de una métrica con la última serie («Carga · Sentadilla · serie 1 (kg)» → «· última serie»). */
export const nombreConLaUltima = (nombre: string): string => nombre.replace(/ · serie \d+/, ' · última serie');

/**
 * C16 en «Analizar»: la serie que se dibuja con la última de cada sesión, a partir de la leída de API-PRJ-01 (`leida`, la
 * del número con que se resolvió la pregunta): conserva su nombre y su unidad, y cada punto se queda con el origen del punto
 * leído de la misma sesión (la misma hora), así «De dónde sale» sigue llevando al registro.
 */
export function conLosPuntosDeLaUltima(leida: SerieAnalitica, ultima: SerieAnalitica): SerieAnalitica {
  const instante = (p: PuntoAnalitico): number => (p.at ? Date.parse(p.at) : Number.NaN);
  const points = ultima.points.map((p): PuntoAnalitico => {
    // La misma sesión: el mismo instante; si no se sabe, la única del mismo día (con dos sesiones ese día, ninguna).
    const delDia = leida.points.filter((q) => q.date === p.date);
    const mismo = leida.points.find((q) => instante(q) === instante(p)) ?? (delDia.length === 1 ? delDia[0] : undefined);
    return mismo ? { ...p, sources: mismo.sources, sourcesTruncated: mismo.sourcesTruncated, planVersionIds: mismo.planVersionIds } : p;
  });
  return { ...ultima, label: leida.label, unit: leida.unit, points };
}

/** Lo indicado para «Última serie»: de cada sesión, el RIR que indicaba su versión para el número de su última serie. */
export function indicadoDeLaUltima(delNumero: (n: number) => readonly PuntoDelCarril[], numeros: ReadonlyMap<string, number>): PuntoDelCarril[] {
  return [...new Set(numeros.values())].flatMap((n) => delNumero(n).filter((p) => numeros.get(p.clave.split(':').slice(1, 3).join(':')) === n));
}

/** Una serie registrada en palabras: «S1 50 kg × 7 · RIR 2». Lo que no se escribió dice «sin dato»: no es un cero. */
export function textoDeLaSerieEnLaSesion(f: FilaDeSerie, unidad: 'kg' | 'lb' | null): string | null {
  if (f.registrada.tipo !== 'registrada') return null;
  const s = f.registrada.serie;
  const carga = s.load ? `${numero(s.load.value)} ${s.load.unit}` : unidad === null ? null : C.sinDatoCorto;
  const repeticiones = s.completedRepetitions === null ? C.sinDatoCorto : numero(s.completedRepetitions);
  const rir = s.rir === null ? C.sinDatoCorto : numero(s.rir);
  return `S${f.numero} ${carga === null ? `× ${repeticiones}` : `${carga} × ${repeticiones}`} · RIR ${rir}${s.recordedAs === 'AS_PLANNED' ? ` (${C.cargaRapidaCorta})` : ''}`;
}

/** Una serie registrada en «Todas las series»: sus tres valores tal como se escribieron (sin dato es `null`, no 0). */
export interface SerieDeLaSesion {
  readonly numero: number;
  readonly carga: number | null;
  readonly repeticiones: number | null;
  readonly rir: number | null;
  /** Tildada sin escribir: son los valores del plan, va hueca y gris. */
  readonly cargaRapida: boolean;
}

/** Una sesión con todas sus series, en orden: la columna de «Todas las series». */
export interface SesionConSusSeries {
  readonly clave: string;
  readonly fecha: string;
  /** Con dos sesiones el mismo día, cuál es («2»); si no, `null`. */
  readonly delDia: string | null;
  readonly series: readonly SerieDeLaSesion[];
  /** Lo mismo en palabras, para el lector de pantalla: «S1 50 kg × 7 · RIR 2 · S2 …». */
  readonly texto: string;
}

/**
 * C16 · «Todas las series»: cada sesión en que se hizo el ejercicio, con sus series registradas en orden (las efectivas, sin
 * el calentamiento), cada una con su número. Nada se promedia ni se elige: lo que la persona escribió, serie por serie. La
 * carga, solo en la unidad del gráfico; las sesiones sin ninguna serie escrita no ocupan una columna.
 */
export function sesionesConTodasLasSeries(observaciones: readonly ObservacionDeEvolucion[], unidad: 'kg' | 'lb' | null): SesionConSusSeries[] {
  return observaciones.filter(seHizoElEjercicio).flatMap((o) => {
    const filas = registradas(o);
    const series = filas.flatMap((f): SerieDeLaSesion[] => {
      if (f.registrada.tipo !== 'registrada') return [];
      const s = f.registrada.serie;
      return [{ numero: f.numero, carga: s.load && unidad !== null && s.load.unit === unidad ? s.load.value : null, repeticiones: s.completedRepetitions, rir: s.rir, cargaRapida: s.recordedAs === 'AS_PLANNED' }];
    });
    if (series.length === 0) return [];
    const texto = filas.flatMap((f) => textoDeLaSerieEnLaSesion(f, unidad) ?? []).join(' · ');
    return [{ clave: claveDeLaSesion(o), fecha: o.comparacion.fecha, delDia: o.delDia.total > 1 ? String(o.delDia.orden) : null, series, texto }];
  });
}

/** Los tramos de la línea de una sesión en un panel: une series seguidas con valor; una sin dato corta (no es 0). */
export function tramosDeLaSesion(series: readonly SerieDeLaSesion[], que: 'carga' | 'repeticiones' | 'rir'): number[][] {
  const tramos: number[][] = [];
  let actual: number[] = [];
  series.forEach((s, i) => {
    if (s[que] === null) {
      if (actual.length > 1) tramos.push(actual);
      actual = [];
      return;
    }
    actual.push(i);
  });
  if (actual.length > 1) tramos.push(actual);
  return tramos;
}

/**
 * La lectura del día elegido con todas sus series, en orden y sin promediar: «S1 50 kg × 7 · RIR 2 · S2 52,5 kg × 6 · RIR 1».
 * Con dos sesiones el mismo día, una línea por sesión. Así se lee cómo subió o bajó la carga dentro de la misma sesión.
 */
export function seriesDelDia(observaciones: readonly ObservacionDeEvolucion[], fecha: string, unidad: 'kg' | 'lb' | null): string[] {
  const delDia = observaciones.filter((o) => seHizoElEjercicio(o) && o.comparacion.fecha === fecha);
  return delDia.flatMap((o) => {
    const textos = registradas(o).flatMap((f) => textoDeLaSerieEnLaSesion(f, unidad) ?? []);
    if (textos.length === 0) return [];
    return [`${delDia.length > 1 ? `${C.delDia(String(o.delDia.orden))}: ` : ''}${textos.join(' · ')}`];
  });
}
