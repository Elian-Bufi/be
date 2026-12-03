/**
 * «Mi evolución» → Progreso: varias medidas sobre el mismo tiempo (propuesta de Antropometría del 2026-12-02, aprobada en
 * su dirección; A3). Cuatro gráficos chicos apilados, con el mismo eje desde la primera toma del período que ya se lee:
 * el peso de la toma, la cintura, una suma de pliegues y un % de grasa. Y, en Indicadores, las líneas de la composición
 * de Kerr en el tiempo, cada una con su escala (A4). Es lógica pura, sin React: la prueba
 * `scripts/medidas-en-el-mismo-tiempo.test.mjs`.
 *
 * Reglas:
 * - **El mismo eje para todos.** Cada toma del período (`tomasDelPeriodo`) tiene su lugar por su fecha, el mismo en las
 *   cuatro filas: se comparan de un vistazo sin superponerse. Cada fila tiene su propia escala vertical
 *   (`dominioDelEjeVertical`, que no fuerza el cero).
 * - **Solo tomas comparables.** De cada medida, el grupo de comparabilidad de su observación más reciente
 *   (`grupoVigente`); una toma con otro protocolo, método o unidad, o sin la medida, es un hueco (`valoresPorToma`).
 * - **La línea une solo tomas seguidas con valor** y se corta donde falta la medida: nada se interpola ni se arrastra.
 * - **Cada fila escribe su primer valor** al lado del primer punto, y dice el último y la diferencia desde el primero,
 *   con su signo: una resta, sin color ni palabra que califique. Un % se resta en puntos («−2,9 puntos»).
 * - El período es el que ya se lee (los últimos 90 días, o el anterior con mediciones): leer más es una decisión abierta
 *   de Dirección, y no se toca acá.
 */
import {
  cantidad,
  dominioDelEjeVertical,
  grupoVigente,
  NOMBRE_DE_METRICA,
  nombreDeMetodo,
  nombreDeMetrica,
  numero,
  tomasDelPeriodo,
  valoresPorToma,
  type EvolucionResponse,
  type Observacion,
  type TomaDelPeriodo,
} from '@be/domain';
import { fechaCorta } from './formato';
import { serieDe } from './serie-de-la-medida';

type Datos = EvolucionResponse['data'];

/**
 * Las cuatro filas de Progreso, en orden. Cada una es una lista de candidatas: va la que tenga la observación más reciente
 * en el período (a igual fecha, la primera de la lista). Las sumas y los % de grasa salen del catálogo de BE.
 */
const CODIGOS = Object.keys(NOMBRE_DE_METRICA);
export const FILAS_DEL_MISMO_TIEMPO: readonly (readonly string[])[] = [
  ['peso'],
  ['perimetro-cintura'],
  CODIGOS.filter((c) => c.startsWith('suma-') && c.includes('pliegues')),
  CODIGOS.filter((c) => c.startsWith('grasa-')),
];

/** Las masas de Kerr que se siguen en el tiempo en Indicadores, cada una en su línea con su escala. */
export const MASAS_EN_EL_TIEMPO: readonly { readonly metrica: string; readonly nombre: string }[] = [
  { metrica: 'masa-adiposa-kerr', nombre: 'Adiposa' },
  { metrica: 'masa-muscular-kerr', nombre: 'Muscular' },
];

export interface FilaDelMismoTiempo {
  readonly metrica: string;
  readonly nombre: string;
  /** El método, si la medida es un resultado de una fórmula («Durnin y Womersley»); `null` si es una medición. */
  readonly metodo: string | null;
  readonly unidad: string;
  /** `true` si es una medición (con cinta, plicómetro o balanza): se escribe con un decimal (AV2-25). */
  readonly medida: boolean;
  /** Un valor por toma del período, en el orden de las tomas: `null` es un hueco (sin la medida o de otro grupo). */
  readonly valores: readonly (number | null)[];
  readonly primera: { readonly indice: number; readonly valor: number; readonly fecha: string };
  readonly ultima: { readonly indice: number; readonly valor: number; readonly fecha: string };
  /** La resta entre la última y la primera, del mismo grupo; `null` con una sola toma con la medida. */
  readonly desdeLaPrimera: number | null;
  /** Los pares de tomas que une la línea: seguidas y las dos con valor. */
  readonly tramos: readonly (readonly [number, number])[];
}

export interface MedidasEnElMismoTiempo {
  readonly tomas: readonly TomaDelPeriodo[];
  /** El lugar de cada toma en el eje, de 0 (la primera) a 1 (la última), por su fecha. Con una sola, 0,5. */
  readonly posiciones: readonly number[];
  readonly filas: readonly FilaDelMismoTiempo[];
}

/** El lugar de cada toma en el eje común, por su instante: dos tomas cercanas en el tiempo quedan cerca. */
export function posicionesDeLasTomas(tomas: readonly Pick<TomaDelPeriodo, 'instante'>[]): number[] {
  if (tomas.length === 0) return [];
  const desde = tomas[0]!.instante;
  const hasta = tomas[tomas.length - 1]!.instante;
  if (hasta <= desde) return tomas.map(() => 0.5);
  return tomas.map((t) => (t.instante - desde) / (hasta - desde));
}

/** Los pares de índices seguidos que tienen valor los dos: lo único que une la línea. */
export function tramosConValor(valores: readonly (number | null)[]): [number, number][] {
  const tramos: [number, number][] = [];
  for (let i = 1; i < valores.length; i++) if (valores[i - 1] !== null && valores[i] !== null) tramos.push([i - 1, i]);
  return tramos;
}

/** La fila de una medida sobre las tomas del período, con el grupo de su observación más reciente; `null` si no tiene. */
export function filaDeLaMedida(datos: Datos, metrica: string, tomas: readonly TomaDelPeriodo[], nombre = nombreDeMetrica(metrica)): FilaDelMismoTiempo | null {
  const serie = serieDe(datos, metrica);
  if (!serie) return null;
  const delPeriodo = serie.observaciones.filter((o) => o.fecha >= datos.period.start && o.fecha <= datos.period.end);
  const ultimaDelPeriodo = delPeriodo[delPeriodo.length - 1];
  if (!ultimaDelPeriodo) return null;
  const grupo = grupoVigente(serie, ultimaDelPeriodo.punto.comparabilityGroup);
  if (grupo === null) return null;
  const observaciones = valoresPorToma(datos, metrica, grupo, tomas);
  const valores = observaciones.map((o) => (o ? o.punto.value : null));
  const conValor = observaciones.flatMap((o, indice) => (o ? [{ indice, o }] : []));
  const primera = conValor[0];
  const ultima = conValor[conValor.length - 1];
  if (!primera || !ultima) return null;
  const metodoId = ultima.o.grupo?.methodVersionId ?? null;
  return {
    metrica,
    nombre,
    metodo: metodoId ? nombreDeMetodo(metodoId) : null,
    unidad: ultima.o.grupo?.unit ?? ultima.o.punto.unit,
    medida: ultima.o.punto.dataClass !== 'DERIVED',
    valores,
    primera: { indice: primera.indice, valor: primera.o.punto.value, fecha: primera.o.fecha },
    ultima: { indice: ultima.indice, valor: ultima.o.punto.value, fecha: ultima.o.fecha },
    desdeLaPrimera: conValor.length > 1 ? Number((ultima.o.punto.value - primera.o.punto.value).toPrecision(12)) : null,
    tramos: tramosConValor(valores),
  };
}

/** De una lista de candidatas, la que tiene la observación más reciente del período (a igual instante, la primera). */
function laMasReciente(datos: Datos, candidatas: readonly string[]): string | null {
  let elegida: { metrica: string; instante: number } | null = null;
  for (const metrica of candidatas) {
    const serie = serieDe(datos, metrica);
    const delPeriodo = (serie?.observaciones ?? []).filter((o: Observacion) => o.fecha >= datos.period.start && o.fecha <= datos.period.end);
    const ultima = delPeriodo[delPeriodo.length - 1];
    if (ultima && (!elegida || ultima.instante > elegida.instante)) elegida = { metrica, instante: ultima.instante };
  }
  return elegida?.metrica ?? null;
}

/** Las filas de Progreso que tienen datos en el período, sobre las tomas del período. */
export function medidasEnElMismoTiempo(datos: Datos): MedidasEnElMismoTiempo {
  const tomas = tomasDelPeriodo(datos);
  const filas = FILAS_DEL_MISMO_TIEMPO.flatMap((candidatas) => {
    const metrica = laMasReciente(datos, candidatas);
    const fila = metrica ? filaDeLaMedida(datos, metrica, tomas) : null;
    return fila ? [fila] : [];
  });
  return { tomas, posiciones: posicionesDeLasTomas(tomas), filas };
}

/** Las masas de Kerr en el tiempo, sobre las mismas tomas: solo las que tienen datos en el período. */
export function masasEnElTiempo(datos: Datos): MedidasEnElMismoTiempo {
  const tomas = tomasDelPeriodo(datos);
  const filas = MASAS_EN_EL_TIEMPO.flatMap(({ metrica, nombre }) => {
    const fila = filaDeLaMedida(datos, metrica, tomas, nombre);
    return fila ? [fila] : [];
  });
  return { tomas, posiciones: posicionesDeLasTomas(tomas), filas };
}

// ─── Los textos ──────────────────────────────────────────────────────────────────────────────────────────────────

const normalizado = (s: string): string => s.toLocaleLowerCase('es-AR').replace(/\s+/g, ' ').trim();

/**
 * Crítica de Dirección del 2026-12-03: el nombre de la fila, una sola vez, y el detalle de la fórmula en una segunda
 * línea chica que no repita lo que ya dice el título. Antes salía «Suma de 6 pliegues (ISAK) · Suma de 6 pliegues
 * (ISAK)» y «Grasa corporal (Durnin y Womersley, Siri) · Durnin y Womersley, hombres · Siri».
 * - Si el método dice lo mismo que el nombre (o el nombre ya lo contiene), no hay detalle.
 * - Si el nombre lleva entre paréntesis lo que el método dice entero, el paréntesis se va del título: el detalle lo dice.
 */
export function rotuloDeLaFila(fila: Pick<FilaDelMismoTiempo, 'nombre' | 'metodo'>): { readonly nombre: string; readonly detalle: string | null } {
  if (!fila.metodo) return { nombre: fila.nombre, detalle: null };
  const metodo = normalizado(fila.metodo);
  if (normalizado(fila.nombre).includes(metodo)) return { nombre: fila.nombre, detalle: null };
  const parentesis = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(fila.nombre);
  if (parentesis && parentesis[1]!.trim() !== '') {
    const partes = parentesis[2]!.split(/,|·/).map(normalizado).filter((p) => p !== '');
    if (partes.length > 0 && partes.every((p) => metodo.includes(p))) return { nombre: parentesis[1]!.trim(), detalle: fila.metodo };
  }
  return { nombre: fila.nombre, detalle: fila.metodo };
}

const conSigno = (n: number): string => `${n < 0 ? '−' : n > 0 ? '+' : ''}${numero(Math.abs(n))}`;

/** La diferencia con su signo y su unidad: «−3,1 cm»; un % en puntos: «−2,9 puntos», «+1 punto». */
export function diferenciaConUnidad(delta: number, unidad: string): string {
  if (unidad === '%') return `${conSigno(delta)} ${Math.abs(delta) === 1 ? 'punto' : 'puntos'}`;
  return `${conSigno(delta)}${unidad ? ` ${unidad}` : ''}`.trim();
}

/** «−2,6 kg desde el 14 mar», o por qué no hay: «Una sola toma con esta medida». */
export function textoDesdeLaPrimera(fila: FilaDelMismoTiempo): string {
  if (fila.desdeLaPrimera === null) return 'Una sola toma con esta medida';
  return `${diferenciaConUnidad(fila.desdeLaPrimera, fila.unidad)} desde el ${fechaCorta(fila.primera.fecha)}`;
}

/** Las fechas de las tomas del período en las que la medida no está (o es de otro grupo): donde se corta la línea. */
export function tomasSinLaMedida(fila: FilaDelMismoTiempo, tomas: readonly TomaDelPeriodo[]): string[] {
  return fila.valores.flatMap((v, i) => (v === null && tomas[i] ? [fechaCorta(tomas[i]!.fecha)] : []));
}

/** Una lista para leer: «a», «a y b», «a, b y c». */
const enLista = (partes: readonly string[]): string => (partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`);

/**
 * Lo que lee TalkBack de una fila, primero lo esencial: «Cintura, 78,4 cm el 28 nov. Desde el 14 mar, −3,1 cm. 6 de 7
 * tomas con la medida; sin ella el 23 may.». El primer valor va escrito: es el que se ve al lado del primer punto.
 */
export function lecturaDeLaFila(fila: FilaDelMismoTiempo, tomas: readonly TomaDelPeriodo[]): string {
  const rotulo = rotuloDeLaFila(fila);
  const nombre = rotulo.detalle ? `${rotulo.nombre}, ${rotulo.detalle}` : rotulo.nombre;
  const valor = `${nombre}, ${cantidad(fila.ultima.valor, fila.unidad)} el ${fechaCorta(fila.ultima.fecha)}.`;
  const desde = fila.desdeLaPrimera === null ? 'Una sola toma con esta medida.' : `Desde el ${fechaCorta(fila.primera.fecha)}, cuando era ${cantidad(fila.primera.valor, fila.unidad)}: ${diferenciaConUnidad(fila.desdeLaPrimera, fila.unidad)}.`;
  const con = fila.valores.filter((v) => v !== null).length;
  const sin = tomasSinLaMedida(fila, tomas);
  const cuantas = `${numero(con)} de ${numero(tomas.length)} ${tomas.length === 1 ? 'toma' : 'tomas'} con la medida${sin.length > 0 ? `; sin ella el ${enLista(sin)}` : ''}.`;
  return [valor, desde, cuantas].join(' ');
}

/** «7 tomas desde el 14 mar. La última, el 28 nov.» */
export function fraseDeLasTomas(tomas: readonly TomaDelPeriodo[]): string | null {
  const primera = tomas[0];
  const ultima = tomas[tomas.length - 1];
  if (!primera || !ultima) return null;
  if (tomas.length === 1) return `Una toma, el ${fechaCorta(primera.fecha)}.`;
  return `${numero(tomas.length)} tomas desde el ${fechaCorta(primera.fecha)}. La última, el ${fechaCorta(ultima.fecha)}.`;
}

// ─── El recuadro con selector (maqueta del 2026-12-03) ──────────────────────────────────────────────────────────

/**
 * El nombre de cada fila en el selector del recuadro de Progreso: «Peso · Cintura · Pliegues · % grasa». Reemplaza las
 * cuatro tarjetas largas de «Varias medidas en el mismo tiempo»: un solo recuadro, y el selector cambia el gráfico.
 */
export function nombreEnElSelector(metrica: string): string {
  if (metrica === 'peso') return 'Peso';
  if (metrica === 'perimetro-cintura') return 'Cintura';
  if (metrica.startsWith('suma-')) return 'Pliegues';
  if (metrica.startsWith('grasa-')) return '% grasa';
  return nombreDeMetrica(metrica);
}

/** Un % siempre con su base: el % de grasa es «de la masa corporal». Sin %, nada. */
export const baseDelPorcentaje = (unidad: string): string | null => (unidad === '%' ? 'de la masa corporal' : null);

/**
 * Qué tomas llevan su fecha debajo del gráfico: la primera, la última y las del medio que no se pisen con la anterior
 * escrita ni con la última. `xs` son los lugares de las tomas, en dp; `minimo`, lo que ocupa una fecha con su aire.
 */
export function fechasQueEntran(xs: readonly number[], minimo: number): number[] {
  if (xs.length === 0) return [];
  const ultima = xs.length - 1;
  const elegidas = [0];
  for (let i = 1; i < ultima; i++) {
    if (xs[i]! - xs[elegidas[elegidas.length - 1]!]! >= minimo && xs[ultima]! - xs[i]! >= minimo) elegidas.push(i);
  }
  if (ultima > 0 && xs[ultima]! - xs[elegidas[elegidas.length - 1]!]! >= minimo) elegidas.push(ultima);
  else if (ultima > 0) elegidas[elegidas.length - 1] = ultima;
  return elegidas;
}

/** «El 25 ago no tuvo la medida: la línea se corta.»; `null` si todas las tomas la tienen. */
export function notaDeLosHuecos(fila: FilaDelMismoTiempo, tomas: readonly TomaDelPeriodo[]): string | null {
  const sin = tomasSinLaMedida(fila, tomas);
  if (sin.length === 0) return null;
  return sin.length === 1 ? `El ${sin[0]} no tuvo esta medida: la línea se corta.` : `El ${enLista(sin)} no tuvieron esta medida: la línea se corta.`;
}

// ─── La geometría de un gráfico chico ───────────────────────────────────────────────────────────────────────────

export interface TiraDibujada {
  /** Cada toma con valor, en su lugar. */
  readonly puntos: readonly { readonly indice: number; readonly x: number; readonly y: number }[];
  /** Las líneas: solo entre tomas seguidas con valor. */
  readonly lineas: readonly { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }[];
  readonly dominio: { readonly desde: number; readonly hasta: number };
}

/**
 * Dónde va cada punto de una fila en una caja de `ancho` × `alto`, con `margen` a los costados (para el rótulo del
 * primer valor y el punto grande del último). La escala vertical es de la fila: no fuerza el cero.
 */
export function dibujarLaFila(fila: Pick<FilaDelMismoTiempo, 'valores' | 'tramos'>, posiciones: readonly number[], caja: { readonly ancho: number; readonly alto: number; readonly izquierda: number; readonly derecha: number; readonly arriba: number; readonly abajo: number }): TiraDibujada {
  const conValor = fila.valores.filter((v): v is number => v !== null);
  const dominio = conValor.length === 0 ? { desde: 0, hasta: 1 } : dominioDelEjeVertical(Math.min(...conValor), Math.max(...conValor));
  const util = { x: Math.max(1, caja.ancho - caja.izquierda - caja.derecha), y: Math.max(1, caja.alto - caja.arriba - caja.abajo) };
  const x = (i: number) => caja.izquierda + (posiciones[i] ?? 0.5) * util.x;
  const y = (v: number) => caja.arriba + util.y - ((v - dominio.desde) / Math.max(Number.EPSILON, dominio.hasta - dominio.desde)) * util.y;
  const puntos = fila.valores.flatMap((v, indice) => (v === null ? [] : [{ indice, x: x(indice), y: y(v) }]));
  const lineas = fila.tramos.map(([a, b]) => ({ x1: x(a), y1: y(fila.valores[a]!), x2: x(b), y2: y(fila.valores[b]!) }));
  return { puntos, lineas, dominio };
}
