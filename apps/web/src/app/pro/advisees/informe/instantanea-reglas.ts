/**
 * DL-240 · la instantánea de los gráficos del informe, sin React: cómo se dibuja un gráfico guardado (las series ya
 * calculadas el día que se registró el informe) en las salidas. Un carril por serie, alineados sobre el mismo eje de
 * fechas del período del hallazgo; las señales, sobre todos los carriles.
 *
 * DL-244 (pedido de Elián del 14/12: «los gráficos es lo que más pensado debe estar»):
 * - **Lo indicado detrás de lo registrado**, en la escala del panel: la línea del objetivo en Nutrición, con su rótulo al
 *   final («Objetivo · 1.950 kcal»); la franja del rango en Entrenamiento, también angosta para un valor solo (RIR 2), con su
 *   rótulo en la leyenda («Indicado 8 a 10 rep · v3»).
 * - **El eje es el período, entero y sin cortes**: hasta 21 días, cada día con su número (y con el día de la semana hasta
 *   14); más largo, una marca por semana. La primera y la última fecha quedan adentro del dibujo.
 * - **Valores redondos** en la escala y una grilla suave; nunca «2.313» como tope. Nutrición desde el cero (0 · 1.000 ·
 *   2.000 · 3.000); Entrenamiento ajustado a los datos y a lo indicado, con un margen.
 * - **Paneles con un alto de verdad**: cada uno con su nombre arriba, con aire, sin tocar la base del de arriba.
 * - **El día sin registro** es un círculo hueco en una tira propia debajo de la base, y la línea se corta: nunca un cero ni
 *   un vacío mudo. En una serie por sesión, un día sin sesión no es un día sin registro: la línea une las sesiones.
 * - **«Esta revisión»** resaltada cuando el gráfico muestra semanas de antes («Mostrar desde»); lo de antes, más tenue.
 * - **El valor escrito** en los puntos que importan: los de una señal y el último, sin que se pisen.
 * - Las medidas son las de cada salida (la presentación a 1920 × 1080, el PDF en A4, el recap a 1080 de ancho): la letra
 *   va en el tamaño en que se lee, sin agrandar el dibujo con `zoom`.
 */
import { puntosDeLaSerie, serieDisponible, type GraficoDeLaInstantanea, type InstantaneaDeLosGraficos } from '@be/domain';

export type VarianteDeLaInstantanea = 'presentacion' | 'pdf' | 'recap';

export interface Medidas {
  /** El ancho del dibujo, el mismo que ocupa en la salida: así la letra se lee en el tamaño que dice. */
  readonly ancho: number;
  /** El alto de los carriles de un gráfico solo; con varios gráficos alineados, se reparte. */
  readonly altoDeLosCarriles: number;
  readonly altoMinimoDelCarril: number;
  readonly margenIzquierdo: number;
  readonly margenDerecho: number;
  /** El alto del eje de fechas, debajo del último carril. */
  readonly altoDelEje: number;
  /** El espacio arriba de cada carril para su nombre. */
  readonly altoDelRotulo: number;
  /** El aire entre la base de un panel y el nombre del siguiente. */
  readonly separacion: number;
  /** La tira de los días sin registro, debajo de la base del panel (no sobre el cero). */
  readonly altoDeLaTira: number;
  /** La letra de los valores y los rótulos, y la de los ejes. */
  readonly letra: number;
  readonly letraChica: number;
  readonly radio: number;
  readonly grosor: number;
}

export const MEDIDAS_DE_LA_INSTANTANEA: Readonly<Record<VarianteDeLaInstantanea, Medidas>> = {
  // La caja de la evidencia de la diapositiva: 1120 de ancho, menos su borde y su relleno. Con varios paneles, cada uno
  // tiene un alto de verdad y la caja crece hasta el pie.
  presentacion: { ancho: 1052, altoDeLosCarriles: 330, altoMinimoDelCarril: 112, margenIzquierdo: 76, margenDerecho: 30, altoDelEje: 62, altoDelRotulo: 34, separacion: 20, altoDeLaTira: 26, letra: 20, letraChica: 17, radio: 6.5, grosor: 3 },
  // La hoja A4, entre sus márgenes: hay lugar hacia abajo.
  pdf: { ancho: 688, altoDeLosCarriles: 190, altoMinimoDelCarril: 112, margenIzquierdo: 44, margenDerecho: 16, altoDelEje: 34, altoDelRotulo: 20, separacion: 12, altoDeLaTira: 14, letra: 10.5, letraChica: 9, radio: 3.5, grosor: 1.75 },
  // La tarjeta del recap, en la lámina de 1080: la letra se lee en el teléfono, y la tarjeta comparte la lámina con el texto.
  recap: { ancho: 840, altoDeLosCarriles: 250, altoMinimoDelCarril: 150, margenIzquierdo: 100, margenDerecho: 34, altoDelEje: 88, altoDelRotulo: 52, separacion: 26, altoDeLaTira: 38, letra: 30, letraChica: 26, radio: 10, grosor: 5 },
};
export const MEDIDAS_POR_OMISION: Medidas = MEDIDAS_DE_LA_INSTANTANEA.presentacion;

/**
 * En el recap (el teléfono), un gráfico de varios carriles muestra uno, grande, como ya muestra un solo gráfico del
 * hallazgo: el que lleva lo indicado (la franja o el objetivo), o el primero. Tres carriles en la tarjeta de la lámina no
 * se leen. El título queda en el ejercicio («Hip thrust con barra»): el carril dice qué se midió.
 */
export function graficoDelRecap(g: GraficoDeLaInstantanea): GraficoDeLaInstantanea {
  if (g.series.length <= 1) return g;
  const elegida = g.series.find((s) => s.indicated) ?? g.series[0]!;
  const corte = g.title.indexOf(' · ');
  return { ...g, title: corte > 0 ? g.title.slice(0, corte) : g.title, series: [elegida] };
}

/** Una señal sobre el gráfico: un tramo de días o un día. */
export interface SenalSobreLaInstantanea {
  readonly tipo: 'TRAMO' | 'PUNTO';
  readonly desde: string;
  readonly hasta: string;
}

const DIA_MS = 86_400_000;
const dia = (f: string): number => Date.parse(`${f}T00:00:00Z`) / DIA_MS;
const fechaDelDia = (d: number): string => new Date(d * DIA_MS).toISOString().slice(0, 10);

/** El ancho aproximado de un texto (Inter): alcanza para que no se pisen ni se corten. */
export const anchoDelTexto = (texto: string, letra: number): number => texto.length * letra * 0.56;

/**
 * Los valores redondos de la escala, unos `cuantas` tramos (de 2 a 5 marcas): el paso es 1, 2, 2,5 o 5 por una potencia
 * de 10, y el primero y el último encierran los datos. Con `enteros`, el paso no baja de 1. Un solo valor (todos iguales) se
 * abre un poco a los dos lados, para que la línea no quede pegada al borde.
 */
export function valoresRedondos(minimo: number, maximo: number, cuantas: number, o: { readonly enteros: boolean; readonly desdeCero: boolean }): number[] {
  let lo = minimo;
  let hi = maximo;
  if (!(hi > lo)) {
    const d = hi === 0 ? 1 : Math.abs(hi) * 0.1;
    lo = o.desdeCero && lo >= 0 ? Math.max(0, lo - d) : lo - d;
    hi += d;
  }
  const crudo = (hi - lo) / Math.max(1, cuantas);
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  let paso = [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p >= crudo - 1e-9) ?? 10 * potencia;
  if (o.enteros) paso = Math.max(1, Math.ceil(paso));
  const desde = Math.floor(lo / paso + 1e-9) * paso;
  const hasta = Math.ceil(hi / paso - 1e-9) * paso;
  const valores: number[] = [];
  for (let v = desde; v <= hasta + paso / 1000; v += paso) valores.push(Math.round(v * 1000) / 1000);
  return valores;
}

/**
 * Las series que empiezan en cero: las cantidades del día (calorías, gramos, pasos, sueño, sesiones). Las de Entrenamiento
 * y las medidas se ajustan a los datos y a lo indicado, con un margen: de 4 a 10 repeticiones se lee una franja de 6 a 8.
 */
const desdeCero = (metricId: string): boolean => metricId.startsWith('nutricion.') || /sesiones|pasos|sueno/.test(metricId);
const enteros = (metricId: string): boolean => /repeticiones|\.rir|sesiones|pasos/.test(metricId);

/** Si el nombre ya dice la unidad, como palabra entera («RIR registrado…» y «RIR»; no «Repeticiones…» y «rep»). */
const dichaEnElNombre = (nombre: string, unidad: string): boolean => new RegExp(`(^|[^\\p{L}])${unidad.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(nombre);

export interface PuntoDibujado {
  readonly x: number;
  readonly y: number;
  readonly fecha: string;
  readonly valor: number;
}

export interface TextoDibujado {
  readonly x: number;
  readonly y: number;
  readonly texto: string;
  readonly ancla: 'start' | 'middle' | 'end';
}

export interface LoIndicadoDibujado {
  readonly tipo: 'TARGET' | 'RANGE';
  readonly tramos: readonly {
    readonly x0: number;
    readonly x1: number;
    readonly yAlto: number;
    readonly yBajo: number;
    /** El rótulo, si entra (si no, lo dice la leyenda). */
    readonly rotulo: TextoDibujado | null;
  }[];
}

export interface CarrilDibujado {
  readonly etiqueta: string;
  readonly unidad: string;
  /** Arriba y abajo del área de trazado del panel (su rótulo va arriba de `arriba`, en su propia franja). */
  readonly arriba: number;
  readonly abajo: number;
  /** Los tramos de la línea: dos puntos se unen si no hay un día sin registro entre ellos. */
  readonly tramos: readonly (readonly { readonly x: number; readonly y: number }[])[];
  readonly puntos: readonly PuntoDibujado[];
  /** Los días sin registro, como marcas huecas en una tira propia debajo de la base (no sobre el cero). */
  readonly huecos: readonly { readonly x: number; readonly fecha: string }[];
  /** La altura de esa tira, o null si el panel no tiene días sin registro. */
  readonly yDeLaTira: number | null;
  /** Los valores redondos de la escala, con su altura. */
  readonly escala: readonly { readonly y: number; readonly texto: string }[];
  readonly indicado: LoIndicadoDibujado | null;
  /** Los valores escritos (los de una señal y el último). */
  readonly valores: readonly TextoDibujado[];
  readonly minimo: number;
  readonly maximo: number;
  readonly yDe: (v: number) => number;
}

export interface MarcaDelEje {
  readonly x: number;
  readonly fecha: string;
  readonly texto: string;
  /** El día de la semana, en los períodos cortos («sáb»). */
  readonly semana: string | null;
}

export interface GraficoDibujado {
  readonly alto: number;
  readonly xDe: (fecha: string) => number;
  readonly porDia: number;
  readonly izquierda: number;
  readonly derecha: number;
  /** Arriba del primer panel y abajo del último (con su tira): lo que cubren las señales. */
  readonly arriba: number;
  readonly abajo: number;
  readonly carriles: readonly CarrilDibujado[];
  readonly marcasDelEje: readonly MarcaDelEje[];
  /** Los rótulos de las franjas de lo indicado, sin repetir: van en la leyenda, con la muestra de la franja. */
  readonly rotulosDeLoIndicado: readonly string[];
  /**
   * DL-244 · «Mostrar desde»: si el gráfico muestra semanas de antes de la revisión, dónde empieza «Esta revisión» (lo de
   * antes va más tenue) y su rótulo, si entra arriba del primer panel (si no, lo dice la leyenda).
   */
  readonly revision: { readonly x: number; readonly desde: string; readonly rotulo: TextoDibujado | null } | null;
  /**
   * Dónde va la letra de cada señal, en el orden de `senales`: la de un tramo, en su esquina de arriba; la de un día, sobre el
   * borde de arriba, o adentro si ahí pisaría el nombre del primer panel. Ningún número escrito ni «Esta revisión» la tapa.
   */
  readonly letras: readonly { readonly x: number; readonly y: number }[];
}

/** Si algún carril tiene días sin registro (para la leyenda). */
export const conDiasSinRegistro = (geo: GraficoDibujado): boolean => geo.carriles.some((c) => c.huecos.length > 0);

/**
 * Lo que trae cada serie del gráfico guardado, día por día o sesión por sesión: `null` es un día sin registro. En una serie
 * de un registro de todos los días (Nutrición, el registro diario), un día que no trae, hasta el día de los datos, es un
 * día sin registro (como la tira de cobertura de GR-12); también en las instantáneas de antes de DL-244. En una por sesión,
 * un día sin sesión no falta.
 */
function lasSeriesDelGrafico(g: GraficoDeLaInstantanea, datosAl?: string) {
  const inicio = dia(g.period.start);
  return g.series.map((s) => {
    const catalogo = serieDisponible(s.metricId);
    const unir = catalogo?.unirPuntos ?? true;
    // En una serie por día, un día que la serie no trae corta la línea; en una por sesión, no.
    const cortaSinDia = (catalogo?.ejeX ?? 'FECHA') === 'FECHA';
    const diaria = cortaSinDia && (catalogo?.definicion.area === 'NUTRICION' || catalogo?.definicion.area === 'REGISTRO_DIARIO');
    const traidos = puntosDeLaSerie(s.values, g.period);
    const deLaSerie: (readonly [string, number | null])[] = diaria
      ? (() => {
          const porFecha = new Map(traidos);
          const hasta = datosAl && datosAl < g.period.end ? datosAl : g.period.end;
          return Array.from({ length: Math.max(0, dia(hasta) - inicio + 1) }, (_, k) => fechaDelDia(inicio + k)).map((f) => [f, porFecha.get(f) ?? null] as const);
        })()
      : traidos;
    return { unir, cortaSinDia, deLaSerie };
  });
}

/**
 * DL-244 (revisión del PR 421): si el gráfico guardado tiene algún día sin registro, sin dibujarlo. Así la nota «Los días
 * sin registro no cuentan como cero» sale solo donde hay un círculo hueco que explicar.
 */
export const graficoConDiasSinRegistro = (g: GraficoDeLaInstantanea, datosAl?: string): boolean =>
  lasSeriesDelGrafico(g, datosAl).some((s) => s.deLaSerie.some(([, v]) => v === null));

/**
 * Los puntos que llevan su número: el último, los de un día marcado y, en cada tramo marcado, el más alto y el más bajo (el
 * último, si se repite: lejos de la letra); un tramo de uno o dos puntos, todos.
 */
export function valoresAEscribir<P extends { readonly fecha: string; readonly valor: number }>(
  puntos: readonly P[],
  senales: readonly SenalSobreLaInstantanea[],
): P[] {
  const elegidos = new Set<P>();
  const ultimo = puntos[puntos.length - 1];
  if (ultimo) elegidos.add(ultimo);
  for (const s of senales) {
    const dentro = puntos.filter((p) => p.fecha >= s.desde && p.fecha <= s.hasta);
    if (!dentro.length) continue;
    if (s.tipo === 'PUNTO' || dentro.length <= 2) {
      for (const p of dentro) elegidos.add(p);
      continue;
    }
    const alto = dentro.reduce((a, p) => (p.valor >= a.valor ? p : a));
    const bajo = dentro.reduce((a, p) => (p.valor < a.valor ? p : a));
    elegidos.add(alto);
    if (bajo.valor !== alto.valor) elegidos.add(bajo);
  }
  return puntos.filter((p) => elegidos.has(p));
}

/**
 * La geometría del gráfico guardado, en las medidas de su salida. `cuantos`: los gráficos alineados del hallazgo, que se
 * reparten el alto; `senales`: dónde se escribe el valor de cada punto; `datosAl`: el día de los datos de la instantánea
 * (después de ese día, un día sin dato todavía no es un día sin registro); `revision`: el período de la revisión, que se
 * resalta si el gráfico muestra también semanas de antes.
 */
export function geometriaDeLaInstantanea(
  g: GraficoDeLaInstantanea,
  m: Medidas = MEDIDAS_POR_OMISION,
  o: {
    readonly senales?: readonly SenalSobreLaInstantanea[];
    readonly cuantos?: number;
    readonly datosAl?: string;
    readonly revision?: { readonly start: string; readonly end: string } | null;
  } = {},
): GraficoDibujado {
  const inicio = dia(g.period.start);
  const dias = Math.max(1, dia(g.period.end) - inicio + 1);
  const izquierda = m.margenIzquierdo;
  const derecha = m.ancho - m.margenDerecho;
  const porDia = (derecha - izquierda) / dias;
  const xDe = (f: string) => izquierda + (dia(f) - inicio + 0.5) * porDia;
  const n = g.series.length;
  // Un panel solo usa todo el alto; varios, cada uno por lo menos su alto mínimo: la caja crece, el panel no se aprieta.
  const presupuesto = m.altoDeLosCarriles / Math.max(1, o.cuantos ?? 1) + m.altoDelRotulo;
  const altoDelCarril = Math.max(m.altoMinimoDelCarril, presupuesto / n - m.altoDelRotulo);
  const senales = o.senales ?? [];
  // Arriba del punto más alto, lo justo para su valor escrito: la escala ya deja un margen sobre los datos.
  const aire = m.radio + 4;

  // Primera pasada: lo que trae cada serie (un panel con días sin registro lleva su tira).
  const datos = lasSeriesDelGrafico(g, o.datosAl);

  // Las letras de las señales, antes que los números escritos: un número no tapa una letra.
  const radioDeLaLetra = m.letra * 0.62;
  const arribaDeTodo = m.altoDelRotulo - 4;
  const primeraSerie = g.series[0];
  const nombreDelPrimero = primeraSerie ? `${primeraSerie.label}${primeraSerie.unit && !dichaEnElNombre(primeraSerie.label, primeraSerie.unit) ? ` · ${primeraSerie.unit}` : ''}` : '';
  const finDelNombre = izquierda + anchoDelTexto(nombreDelPrimero, m.letra) * 1.04 + 8;
  const letras = senales.map((s) => {
    if (s.tipo === 'TRAMO') return { x: xDe(s.desde) - porDia / 2 + m.letra * 0.9, y: arribaDeTodo + m.letra * 0.9 };
    const x = xDe(s.desde);
    return { x, y: x - radioDeLaLetra < finDelNombre ? arribaDeTodo + m.letra * 0.9 : arribaDeTodo };
  });
  const verticales = [
    ...senales.filter((s) => s.tipo === 'PUNTO').map((s) => xDe(s.desde)),
    // Los bordes de un tramo: un número va adentro del recuadro o afuera, nunca encima del borde.
    ...senales.filter((s) => s.tipo === 'TRAMO').flatMap((s) => [xDe(s.desde) - porDia / 2, xDe(s.hasta) + porDia / 2]),
    ...(o.revision && o.revision.start > g.period.start && o.revision.start <= g.period.end ? [xDe(o.revision.start) - porDia / 2] : []),
  ];
  const cajasDeLasLetras = letras.map((l) => ({ x0: l.x - radioDeLaLetra - 2, x1: l.x + radioDeLaLetra + 2, y0: l.y - radioDeLaLetra - 2, y1: l.y + radioDeLaLetra + 2 }));

  const rotulosDeLoIndicado: string[] = [];
  let siguiente = 0;
  const carriles = g.series.map((s, k): CarrilDibujado => {
    const { unir, cortaSinDia, deLaSerie } = datos[k]!;
    // El rótulo del panel, en su franja y con aire: nunca pegado a la base del panel de arriba.
    const arriba = siguiente + m.altoDelRotulo;
    const abajo = arriba + altoDelCarril;
    const conTira = deLaSerie.some(([, v]) => v === null);
    const yDeLaTira = conTira ? abajo + m.altoDeLaTira / 2 + 2 : null;
    siguiente = abajo + (conTira ? m.altoDeLaTira : 0) + m.separacion;

    // La escala: en Nutrición (cantidades del día) desde el cero; en las demás, ajustada a los datos y a lo indicado, con
    // un margen (de 4 a 10 repeticiones, no de 0 a 10: así una franja de 6 a 8 se lee). Nunca negativa si los datos no lo son.
    const valores = deLaSerie.flatMap(([, v]) => (v === null ? [] : [v]));
    const pasos = s.indicated?.steps ?? [];
    const conCero = desdeCero(s.metricId);
    let bajo = Math.min(...valores, ...pasos.map((p) => p.low));
    let alto = Math.max(...valores, ...pasos.map((p) => p.high));
    const escalaVacia = !Number.isFinite(bajo) || !Number.isFinite(alto);
    if (!escalaVacia) {
      const positivos = bajo >= 0;
      if (conCero) bajo = Math.min(0, bajo);
      else {
        const rango = alto - bajo;
        const margen = rango > 0 ? rango * 0.25 : Math.max(Math.abs(alto) * 0.1, enteros(s.metricId) ? 1 : 0.5);
        bajo -= margen;
        alto += margen;
        if (positivos && bajo < 0) bajo = 0;
      }
    }
    // Las marcas de la escala, tantas como entren con aire entre ellas: en un panel bajo, dos (el piso y el techo).
    const tramosDeLaEscala = Math.min(4, Math.max(1, Math.floor((altoDelCarril - aire) / (m.letraChica * 2.6))));
    const redondos = escalaVacia ? [0, 1] : valoresRedondos(bajo, alto, tramosDeLaEscala, { enteros: enteros(s.metricId), desdeCero: conCero });
    const minimo = redondos[0]!;
    const maximo = redondos[redondos.length - 1]!;
    const yDe = (v: number) => abajo - ((v - minimo) / (maximo - minimo || 1)) * (altoDelCarril - aire);

    const tramos: { x: number; y: number }[][] = [];
    const puntos: PuntoDibujado[] = [];
    const huecos: { x: number; fecha: string }[] = [];
    let actual: { x: number; y: number }[] = [];
    let anterior: number | null = null;
    for (const [f, v] of deLaSerie) {
      if (v === null) {
        huecos.push({ x: xDe(f), fecha: f });
        if (actual.length) tramos.push(actual);
        actual = [];
        anterior = null;
        continue;
      }
      if (anterior !== null && dia(f) - anterior > 1 && cortaSinDia && actual.length) {
        tramos.push(actual);
        actual = [];
      }
      const p = { x: xDe(f), y: yDe(v) };
      actual.push(p);
      puntos.push({ ...p, fecha: f, valor: v });
      anterior = dia(f);
    }
    if (actual.length) tramos.push(actual);

    const ocupados: { x0: number; x1: number; y0: number; y1: number }[] = k === 0 ? [...cajasDeLasLetras] : [];
    const caja = (t: TextoDibujado, letra: number) => {
      const w = anchoDelTexto(t.texto, letra);
      const x0 = t.ancla === 'start' ? t.x : t.ancla === 'end' ? t.x - w : t.x - w / 2;
      return { x0, x1: x0 + w, y0: t.y - letra, y1: t.y + 3 };
    };
    const libre = (t: TextoDibujado, letra: number) => {
      const c = caja(t, letra);
      const conAire = { x0: c.x0 - 3, x1: c.x1 + 3, y0: c.y0, y1: c.y1 };
      if (ocupados.some((b) => conAire.x0 < b.x1 && conAire.x1 > b.x0 && conAire.y0 < b.y1 && conAire.y1 > b.y0)) return false;
      ocupados.push(conAire);
      return true;
    };
    // Un rótulo no pisa los datos: ni un punto ni la línea que los une (en el ancho del rótulo), y queda en su panel.
    const pisaLosDatos = (t: TextoDibujado, letra: number): boolean => {
      const c = caja(t, letra);
      const r = m.radio + 2;
      if (puntos.some((p) => p.x >= c.x0 - r && p.x <= c.x1 + r && p.y >= c.y0 - r && p.y <= c.y1 + r)) return true;
      // Ni la línea de un día marcado, ni el borde de un tramo, ni el de «Esta revisión»: cruzan el panel de arriba abajo.
      if (verticales.some((x) => x > c.x0 - 3 && x < c.x1 + 3)) return true;
      return (unir ? tramos : []).some((tr) =>
        tr.some((p, j) => {
          const q = tr[j + 1];
          if (!q || q.x < c.x0 || p.x > c.x1) return false;
          const en = (x: number) => p.y + ((x - p.x) / (q.x - p.x || 1)) * (q.y - p.y);
          const ya = en(Math.max(p.x, c.x0));
          const yb = en(Math.min(q.x, c.x1));
          return Math.max(ya, yb) >= c.y0 - 2 && Math.min(ya, yb) <= c.y1 + 2;
        }),
      );
    };
    const enElPanel = (t: TextoDibujado, letra: number) => {
      const c = caja(t, letra);
      return t.y - letra >= arriba - 2 && t.y <= abajo + 2 && c.x0 >= izquierda - 4 && c.x1 <= derecha + m.margenDerecho - 2;
    };
    const primeroQueEntra = (candidatos: readonly TextoDibujado[], letra: number): TextoDibujado | null =>
      candidatos.find((t) => enElPanel(t, letra) && !pisaLosDatos(t, letra) && libre(t, letra)) ?? null;

    // Lo indicado, con un mismo criterio: el objetivo de Nutrición es una línea con su valor al final; un rango de
    // Entrenamiento es una franja, y un valor solo (RIR 2) también, angosta. El rótulo de la franja va en la leyenda, con
    // su muestra: adentro tapaba los datos y afuera, los números de la escala.
    const angosta = m.radio * 2 + 4;
    const indicado: LoIndicadoDibujado | null = s.indicated
      ? {
          tipo: s.indicated.kind,
          tramos: s.indicated.steps.map((t, j, todos) => {
            const x0 = Math.max(izquierda, xDe(t.start) - porDia / 2);
            const x1 = Math.min(derecha, xDe(t.end) + porDia / 2);
            let yAlto = yDe(t.high);
            let yBajo = yDe(t.low);
            let rotulo: TextoDibujado | null = null;
            if (s.indicated!.kind === 'TARGET') {
              const texto = t.label;
              const ancho = anchoDelTexto(texto, m.letraChica);
              const arribaDe = (y: number) => y - 8;
              const abajoDe = (y: number) => y + m.letraChica + 6;
              // El último escalón lleva el rótulo al final; los otros, solo si entra sobre su tramo.
              const ultimo = j === todos.length - 1;
              const alFinal: TextoDibujado[] = [
                { x: x1 - 4, y: arribaDe(yAlto), texto, ancla: 'end' },
                { x: x1 - 4, y: abajoDe(yAlto), texto, ancla: 'end' },
              ];
              const alPrincipio: TextoDibujado[] = [
                { x: x0 + 4, y: arribaDe(yAlto), texto, ancla: 'start' },
                { x: x0 + 4, y: abajoDe(yAlto), texto, ancla: 'start' },
              ];
              if (ultimo) rotulo = primeroQueEntra([...alFinal, ...(ancho < x1 - x0 - 8 ? alPrincipio : [])], m.letraChica);
              else if (ancho < x1 - x0 - 8) rotulo = primeroQueEntra(alPrincipio, m.letraChica);
            } else {
              if (yBajo - yAlto < angosta) {
                const medio = (yAlto + yBajo) / 2;
                yAlto = medio - angosta / 2;
                yBajo = medio + angosta / 2;
              }
              yAlto = Math.max(arriba, yAlto);
              yBajo = Math.min(abajo, yBajo);
              if (!rotulosDeLoIndicado.includes(t.label)) rotulosDeLoIndicado.push(t.label);
            }
            return { x0, x1, yAlto, yBajo, rotulo };
          }),
        }
      : null;

    // Los valores escritos, pocos (DL-244): el último, el de cada día marcado y, en cada tramo, solo el más alto y el más
    // bajo; un número en cada punto tapa la línea. Cada uno va arriba del punto, abajo o a un costado: donde no pise la
    // línea ni otro número; si no entra en ninguno, no se escribe.
    const aEscribir = valoresAEscribir(puntos, senales);
    const escritos: TextoDibujado[] = [];
    for (const p of [...aEscribir].reverse()) {
      const texto = valorDelEje(p.valor);
      const medio = anchoDelTexto(texto, m.letra) / 2;
      const candidatos: TextoDibujado[] = [
        { x: p.x, y: p.y - m.radio - 6, texto, ancla: 'middle' },
        { x: p.x, y: p.y + m.radio + m.letra + 4, texto, ancla: 'middle' },
        { x: p.x + m.radio + 5 + medio, y: p.y - m.radio - 2, texto, ancla: 'middle' },
        { x: p.x - m.radio - 5 - medio, y: p.y - m.radio - 2, texto, ancla: 'middle' },
        { x: p.x + m.radio + 5 + medio, y: p.y + m.radio + m.letra, texto, ancla: 'middle' },
        { x: p.x - m.radio - 5 - medio, y: p.y + m.radio + m.letra, texto, ancla: 'middle' },
      ];
      const t = primeroQueEntra(candidatos, m.letra);
      if (t) escritos.push(t);
    }

    return {
      etiqueta: s.label,
      // La unidad, si el nombre no la dice ya («RIR registrado…» no lleva «· RIR»).
      unidad: s.unit && !dichaEnElNombre(s.label, s.unit) ? s.unit : '',
      arriba,
      abajo,
      tramos: unir ? tramos : [],
      puntos,
      huecos,
      yDeLaTira,
      escala: redondos.map((v) => ({ y: yDe(v), texto: valorDelEje(v) })),
      indicado,
      valores: escritos,
      minimo,
      maximo,
      yDe,
    };
  });

  const ultimo = carriles[carriles.length - 1];
  const abajoDelTodo = ultimo ? (ultimo.yDeLaTira !== null ? ultimo.abajo + m.altoDeLaTira : ultimo.abajo) : m.altoDelRotulo;
  const marcas = marcasDelEje(g.period.start, dias, xDe, porDia, m);
  const altoDelEje = marcas.some((x) => x.semana) ? m.altoDelEje : m.letraChica + 18;

  // «Esta revisión»: el borde izquierdo de su primer día, con el rótulo arriba del primer panel, a la derecha del nombre del
  // panel (o al final, si ahí no entra). Sin semanas de antes, nada: todo el gráfico es la revisión.
  const r = o.revision;
  let revision: GraficoDibujado['revision'] = null;
  if (r && r.start > g.period.start && r.start <= g.period.end) {
    const x = xDe(r.start) - porDia / 2;
    const primero = carriles[0];
    const y = (primero?.arriba ?? m.altoDelRotulo) - m.letra * 0.55;
    const texto = 'Esta revisión';
    const ancho = anchoDelTexto(texto, m.letraChica);
    const delPanel = primero ? izquierda + anchoDelTexto(`${primero.etiqueta}${primero.unidad ? ` · ${primero.unidad}` : ''}`, m.letra) * 1.04 + 16 : izquierda;
    const candidatos: TextoDibujado[] = [
      ...(x + 8 >= delPanel && x + 8 + ancho <= derecha ? [{ x: x + 8, y, texto, ancla: 'start' as const }] : []),
      ...(derecha - ancho >= delPanel && derecha - ancho >= x ? [{ x: derecha, y, texto, ancla: 'end' as const }] : []),
    ];
    const pisaUnaLetra = (t: TextoDibujado) => {
      const x0 = t.ancla === 'start' ? t.x : t.x - ancho;
      return cajasDeLasLetras.some((b) => x0 < b.x1 && x0 + ancho > b.x0 && t.y - m.letraChica < b.y1 && t.y + 3 > b.y0);
    };
    const rotulo = candidatos.find((t) => !pisaUnaLetra(t)) ?? null;
    revision = { x, desde: r.start, rotulo };
  }

  return {
    alto: abajoDelTodo + altoDelEje,
    xDe,
    porDia,
    izquierda,
    derecha,
    arriba: (carriles[0]?.arriba ?? m.altoDelRotulo) - 4,
    abajo: abajoDelTodo,
    carriles,
    marcasDelEje: marcas,
    rotulosDeLoIndicado,
    revision,
    letras,
  };
}

const SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/**
 * Las fechas del eje: hasta 21 días, todos (el mes, en el primero y donde cambia, o en todos si entra; el día de la semana
 * hasta 14); más largo, los lunes (o uno cada dos semanas, si no entran). Cada texto queda adentro del dibujo.
 */
function marcasDelEje(inicio: string, dias: number, xDe: (f: string) => number, porDia: number, m: Medidas): MarcaDelEje[] {
  const primero = dia(inicio);
  const todos = Array.from({ length: dias }, (_, k) => fechaDelDia(primero + k));
  const conMes = (f: string, siempre: boolean, anterior: string | null) => (siempre || anterior === null || f.slice(5, 7) !== anterior.slice(5, 7) ? fechaDelEje(f) : String(Number(f.slice(8, 10))));
  let elegidas: { fecha: string; texto: string }[];
  if (dias <= 21) {
    const entraElMes = anchoDelTexto('29 dic', m.letraChica) + 10 <= porDia;
    elegidas = todos.map((f, k) => ({ fecha: f, texto: conMes(f, entraElMes, k === 0 ? null : todos[k - 1]!) }));
  } else {
    const lunes = todos.filter((f) => new Date(`${f}T00:00:00Z`).getUTCDay() === 1);
    const cada = anchoDelTexto('29 dic', m.letraChica) + 16 <= porDia * 7 ? 1 : 2;
    const quedan = lunes.filter((_, k) => k % cada === 0);
    elegidas = quedan.map((f) => ({ fecha: f, texto: fechaDelEje(f) }));
  }
  return elegidas.map(({ fecha, texto }) => {
    const medio = anchoDelTexto(texto, m.letraChica) / 2;
    const x = Math.min(Math.max(xDe(fecha), medio + 2), m.ancho - medio - 2);
    return { x, fecha, texto, semana: dias <= 14 ? SEMANA[new Date(`${fecha}T00:00:00Z`).getUTCDay()]! : null };
  });
}

/** El gráfico de un hallazgo en la instantánea, por su clave; `null` si no se guardó (se dibuja en vivo). */
export const graficoDeLaInstantanea = (instantanea: InstantaneaDeLosGraficos | null | undefined, clave: string): GraficoDeLaInstantanea | null => instantanea?.charts.find((c) => c.key === clave) ?? null;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «27 nov». */
export const fechaDelEje = (f: string): string => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
/** Un valor del eje o de un punto, corto: «1.200», «12,5». */
export const valorDelEje = (v: number): string => v.toLocaleString('es-AR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 });
