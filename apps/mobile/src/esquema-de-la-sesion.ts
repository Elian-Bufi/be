/**
 * Rediseño de Entrenamiento (maqueta aprobada por Dirección el 2026-12-03) · cómo se escribe lo planificado de un ejercicio
 * en poco lugar:
 * - **El esquema de una miniatura** («4×5»): debajo de cada imagen del carrusel de Hoy y de la grilla de Inicio. Cuenta
 *   las series efectivas (el calentamiento no suma, DL-178) y las repeticiones; si cambian entre series, el rango
 *   («3×8–12»). Un ejercicio de cardio dice su duración («20 min»). Sin repeticiones indicadas, solo las series.
 * - **Las series del Plan en renglones**: si todas las series efectivas piden lo mismo, un renglón («4 × 3 · 125 kg · RIR
 *   2»); si cambian, un renglón por grupo de series seguidas iguales («S1–2: 8 × 60 kg · RIR 2»). El calentamiento va en
 *   su propio renglón. El descanso, si es el mismo en todas, va aparte; si cambia, en cada renglón.
 * Nada se inventa: lo que no está indicado no se escribe (un dato que falta no es un cero).
 *
 * Es puro: lo prueba `esquema-de-la-sesion.test.ts`.
 */
import {
  cardioDe,
  COPY_ENTRENAMIENTO_POR_SERIE,
  esDeCalentamiento,
  numero,
  textoDeCarga,
  textoDeRir,
  textoDeSegundos,
  type NotacionDelEsfuerzo,
  type ObjetivoDeSerie,
  type ParametroDelCardio,
  type TipoDeSerie,
  esPorTiempo,
  soloRepeticiones,
  tiempoDeLaSerie,
  type LoQueSeHace,
  type SoloRepeticiones,
} from '@be/domain';

type Repeticiones = LoQueSeHace | null;

/** Lo mínimo de una serie: la de «Hoy» (API-TRN-14) trae `repetitions`; la de API-SER-02, `target`. */
interface SerieDelEsquema {
  readonly repetitions?: Repeticiones;
  readonly target?: { readonly repetitions: Repeticiones };
  readonly setKind?: TipoDeSerie | null;
}

/** Lo mínimo de una prescripción para su esquema. */
export interface PrescripcionDelEsquema {
  readonly sets: readonly SerieDelEsquema[];
  readonly professionalParameters?: readonly ParametroDelCardio[] | null;
  readonly suggestedLoad?: unknown;
}

export interface EsquemaDeLaMiniatura {
  /** Lo que se ve debajo de la imagen: «4×5», «3×8–12», «20 min» o «3 series». */
  readonly texto: string;
  /** Lo que dice TalkBack: «4 series de 5 repeticiones». */
  readonly paraLeer: string;
}

const repeticionesDe = (s: SerieDelEsquema): Repeticiones => (s.target ? s.target.repetitions : (s.repetitions ?? null));
const series = (n: number): string => `${numero(n, 0)} ${n === 1 ? 'serie' : 'series'}`;
const repeticiones = (n: number): string => `${numero(n, 0)} ${n === 1 ? 'repetición' : 'repeticiones'}`;

/** «40 segundos», «1 minuto y 30 segundos»: un tiempo, para el lector de pantalla. */
export function tiempoParaLeer(segundos: number): string {
  const [m, s] = [Math.floor(segundos / 60), segundos % 60];
  return [m > 0 ? `${m} ${m === 1 ? 'minuto' : 'minutos'}` : null, s > 0 || m === 0 ? `${s} ${s === 1 ? 'segundo' : 'segundos'}` : null].filter((x) => x !== null).join(' y ');
}

/** El esquema de la miniatura de un ejercicio (respuesta de Dirección del 2026-12-03: solo «4×5», sin el nombre). */
export function esquemaDeLaMiniatura(p: PrescripcionDelEsquema): EsquemaDeLaMiniatura {
  const cardio = cardioDe(p);
  if (cardio) {
    if (cardio.duracionMinutos === null) return { texto: TEXTOS_DEL_ESQUEMA.cardio, paraLeer: TEXTOS_DEL_ESQUEMA.cardioSinDuracion };
    const minutos = numero(cardio.duracionMinutos, 1);
    return { texto: `${minutos} min`, paraLeer: `${minutos} ${cardio.duracionMinutos === 1 ? 'minuto' : 'minutos'}` };
  }
  const efectivas = p.sets.filter((s) => !esDeCalentamiento({ setKind: s.setKind ?? undefined }));
  const n = efectivas.length;
  if (n === 0) return { texto: TEXTOS_DEL_ESQUEMA.sinSeries, paraLeer: TEXTOS_DEL_ESQUEMA.sinSeriesParaLeer };
  // DL-263: una plancha dice su tiempo («3×40 s»), o entre cuáles va («3×30 s–1 min»).
  const tiempos = efectivas.flatMap((s) => {
    const r = repeticionesDe(s);
    return esPorTiempo(r) ? [r.seconds] : [];
  });
  if (tiempos.length === n) {
    const [corto, largo] = [Math.min(...tiempos), Math.max(...tiempos)];
    if (corto === largo) return { texto: `${numero(n, 0)}×${tiempoDeLaSerie(corto)}`, paraLeer: `${series(n)} de ${tiempoParaLeer(corto)}` };
    return { texto: `${numero(n, 0)}×${tiempoDeLaSerie(corto)}–${tiempoDeLaSerie(largo)}`, paraLeer: `${series(n)} de ${tiempoParaLeer(corto)} a ${tiempoParaLeer(largo)}` };
  }
  const conocidas = efectivas.map((s) => soloRepeticiones(repeticionesDe(s))).filter((r): r is SoloRepeticiones => r !== null);
  // Mezcladas con otras por tiempo, no hay un número que valga para todas.
  if (tiempos.length > 0) return { texto: series(n), paraLeer: series(n) };
  if (conocidas.length === 0) return { texto: series(n), paraLeer: series(n) };
  const minimo = Math.min(...conocidas.map((r) => ('value' in r ? r.value : r.min)));
  const maximo = Math.max(...conocidas.map((r) => ('value' in r ? r.value : r.max)));
  if (minimo === maximo) return { texto: `${numero(n, 0)}×${numero(minimo, 0)}`, paraLeer: `${series(n)} de ${repeticiones(minimo)}` };
  return { texto: `${numero(n, 0)}×${numero(minimo, 0)}–${numero(maximo, 0)}`, paraLeer: `${series(n)} de ${numero(minimo, 0)} a ${repeticiones(maximo)}` };
}

// ─── Las series del Plan, en renglones ──────────────────────────────────────────────────────────

/** Lo mínimo de una serie con su objetivo (API-SER-02). */
export interface SerieConObjetivoDelPlan {
  readonly setIndex: number;
  readonly setKind?: TipoDeSerie;
  readonly target: ObjetivoDeSerie;
}

export interface SeriesEnRenglones {
  /** «4 × 3 · 125 kg · RIR 2», o un renglón por grupo: «S1–2: 8 × 60 kg · RIR 2». */
  readonly renglones: readonly string[];
  /** «Descanso recomendado 2 min» si es el mismo en todas las series; si cambia, va en cada renglón. */
  readonly descanso: string | null;
}

const textoDeLasRepeticiones = (r: Repeticiones): string | null => (r === null ? null : esPorTiempo(r) ? tiempoDeLaSerie(r.seconds) : 'value' in r ? numero(r.value, 0) : `${numero(r.min, 0)}–${numero(r.max, 0)}`);
const claveDe = (s: SerieConObjetivoDelPlan, notacion: NotacionDelEsfuerzo): string =>
  [esDeCalentamiento(s) ? 'C' : 'E', textoDeLasRepeticiones(s.target.repetitions), textoDeCarga(s.target.suggestedLoad), textoDeRir(s.target.rir, notacion), s.target.restSeconds].join('|');
const textoDelDescanso = (segundos: number | null): string | null => (segundos === null ? null : `${COPY_ENTRENAMIENTO_POR_SERIE.descansoRecomendado} ${textoDeSegundos(segundos)}`);

/**
 * Lo planificado de un ejercicio en renglones. `porLado` agrega «por lado» a las repeticiones (DL-122: BE no las
 * duplica). Sin series, ningún renglón.
 */
export function seriesEnRenglones(sets: readonly SerieConObjetivoDelPlan[], notacion: NotacionDelEsfuerzo = 'RIR', porLado = false): SeriesEnRenglones {
  // Los grupos de series seguidas que piden lo mismo (y son del mismo tipo).
  const grupos: { readonly desde: number; readonly hasta: number; readonly calentamiento: boolean; readonly cantidad: number; readonly serie: SerieConObjetivoDelPlan }[] = [];
  let efectivas = 0;
  let anterior: string | null = null;
  for (const s of sets) {
    const calentamiento = esDeCalentamiento(s);
    if (!calentamiento) efectivas++;
    const clave = claveDe(s, notacion);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && clave === anterior) grupos[grupos.length - 1] = { ...ultimo, hasta: efectivas, cantidad: ultimo.cantidad + 1 };
    else grupos.push({ desde: efectivas, hasta: efectivas, calentamiento, cantidad: 1, serie: s });
    anterior = clave;
  }
  const descansos = new Set(sets.map((s) => s.target.restSeconds));
  const descansoComun = descansos.size === 1 ? textoDelDescanso(sets[0]?.target.restSeconds ?? null) : null;
  const lado = porLado ? ` ${TEXTOS_DEL_ESQUEMA.porLado}` : '';
  const efectivasEnGrupos = grupos.filter((g) => !g.calentamiento);
  const unSoloGrupo = efectivasEnGrupos.length === 1;

  const renglones = grupos.map((g) => {
    const reps = textoDeLasRepeticiones(g.serie.target.repetitions);
    const porTiempo = esPorTiempo(g.serie.target.repetitions);
    const carga = textoDeCarga(g.serie.target.suggestedLoad);
    const rir = textoDeRir(g.serie.target.rir, notacion);
    const descanso = descansoComun === null ? textoDelDescanso(g.serie.target.restSeconds) : null;
    if (g.calentamiento || unSoloGrupo) {
      // «4 × 3 · 125 kg · RIR 2»: las series, las repeticiones, la carga y el esfuerzo. Sin repeticiones, «4 series».
      const cabeza = reps === null ? series(g.cantidad) : `${numero(g.cantidad, 0)} × ${reps}${lado}`;
      const texto = [cabeza, carga, rir, descanso].filter((t): t is string => t !== null).join(' · ');
      return g.calentamiento ? `${TEXTOS_DEL_ESQUEMA.calentamiento}: ${texto}` : texto;
    }
    // «S1–2: 8 × 60 kg · RIR 2»: el número de las series efectivas, las repeticiones por la carga.
    const rotulo = g.desde === g.hasta ? `S${numero(g.desde, 0)}` : `S${numero(g.desde, 0)}–${numero(g.hasta, 0)}`;
    const repsYCarga = reps !== null && carga !== null ? `${reps}${lado} × ${carga}` : reps !== null ? `${reps}${porTiempo ? '' : ' rep.'}${lado}` : carga;
    const partes = [repsYCarga, rir, descanso].filter((t): t is string => t !== null);
    return `${rotulo}: ${partes.length > 0 ? partes.join(' · ') : COPY_ENTRENAMIENTO_POR_SERIE.sinObjetivo}`;
  });
  return { renglones, descanso: descansoComun };
}

export const TEXTOS_DEL_ESQUEMA = {
  cardio: 'Cardio',
  cardioSinDuracion: 'Cardio, duración sin indicar',
  sinSeries: 'Sin series',
  sinSeriesParaLeer: 'Sin series planificadas',
  calentamiento: 'Calentamiento',
  porLado: 'por lado',
} as const;
