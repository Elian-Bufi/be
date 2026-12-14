/**
 * DL-240 · la instantánea de los gráficos del informe, sin React: cómo se dibuja un gráfico guardado (las series ya
 * calculadas el día que se registró el informe) en las salidas. Un carril por serie, alineados sobre el mismo eje de
 * fechas del período del hallazgo; las señales, sobre todos los carriles.
 *
 * DL-244 (pedido de Elián del 14/12: «los gráficos es lo que más pensado debe estar»):
 * - **Lo indicado detrás de lo registrado**: la línea del objetivo en Nutrición y la franja del rango en Entrenamiento,
 *   rotuladas («Objetivo · 1.950 kcal», «Indicado 8 a 10 rep · v3»), en la escala del carril.
 * - **El eje es el período, entero y sin cortes**: hasta 21 días, cada día con su número (y con el día de la semana hasta
 *   14); más largo, una marca por semana. La primera y la última fecha quedan adentro del dibujo.
 * - **Valores redondos** en la escala (0 · 1.000 · 2.000 · 3.000) y una grilla suave; nunca «2.313» como tope.
 * - **El día sin registro** es un círculo hueco sobre la base, y la línea se corta: nunca un cero ni un vacío mudo. En una
 *   serie por sesión, un día sin sesión no es un día sin registro: la línea une una sesión con la siguiente.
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
  /** La letra de los valores y los rótulos, y la de los ejes. */
  readonly letra: number;
  readonly letraChica: number;
  readonly radio: number;
  readonly grosor: number;
}

export const MEDIDAS_DE_LA_INSTANTANEA: Readonly<Record<VarianteDeLaInstantanea, Medidas>> = {
  // La caja de la evidencia de la diapositiva: 1120 de ancho, menos su borde y su relleno.
  presentacion: { ancho: 1052, altoDeLosCarriles: 330, altoMinimoDelCarril: 92, margenIzquierdo: 76, margenDerecho: 30, altoDelEje: 62, altoDelRotulo: 40, letra: 20, letraChica: 17, radio: 6.5, grosor: 3 },
  // La hoja A4, entre sus márgenes.
  pdf: { ancho: 688, altoDeLosCarriles: 190, altoMinimoDelCarril: 64, margenIzquierdo: 44, margenDerecho: 16, altoDelEje: 34, altoDelRotulo: 22, letra: 10.5, letraChica: 9, radio: 3.5, grosor: 1.75 },
  // La tarjeta del recap, en la lámina de 1080: la letra se lee en el teléfono, y la tarjeta comparte la lámina con el texto.
  recap: { ancho: 840, altoDeLosCarriles: 250, altoMinimoDelCarril: 90, margenIzquierdo: 100, margenDerecho: 34, altoDelEje: 88, altoDelRotulo: 52, letra: 30, letraChica: 26, radio: 10, grosor: 5 },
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

/** Las series que empiezan en cero: cantidades (calorías, gramos, repeticiones, RIR, pasos). La carga y las medidas, no. */
const desdeCero = (metricId: string): boolean => metricId.startsWith('nutricion.') || /repeticiones|\.rir|sesiones|pasos|sueno/.test(metricId);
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
  readonly arriba: number;
  readonly abajo: number;
  /** Los tramos de la línea: dos puntos se unen si no hay un día sin registro entre ellos. */
  readonly tramos: readonly (readonly { readonly x: number; readonly y: number }[])[];
  readonly puntos: readonly PuntoDibujado[];
  /** Los días sin registro, como marcas huecas sobre la base del carril. */
  readonly huecos: readonly { readonly x: number; readonly fecha: string }[];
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
  /** Arriba del primer carril y la base del último: lo que cubren las señales. */
  readonly arriba: number;
  readonly abajo: number;
  readonly carriles: readonly CarrilDibujado[];
  readonly marcasDelEje: readonly MarcaDelEje[];
}

/** Si algún carril tiene días sin registro (para la leyenda). */
export const conDiasSinRegistro = (geo: GraficoDibujado): boolean => geo.carriles.some((c) => c.huecos.length > 0);

/**
 * La geometría del gráfico guardado, en las medidas de su salida. `cuantos`: los gráficos alineados del hallazgo, que se
 * reparten el alto; `senales`: dónde se escribe el valor de cada punto; `datosAl`: el día de los datos de la instantánea
 * (después de ese día, un día sin dato todavía no es un día sin registro).
 */
export function geometriaDeLaInstantanea(
  g: GraficoDeLaInstantanea,
  m: Medidas = MEDIDAS_POR_OMISION,
  o: { readonly senales?: readonly SenalSobreLaInstantanea[]; readonly cuantos?: number; readonly datosAl?: string } = {},
): GraficoDibujado {
  const inicio = dia(g.period.start);
  const dias = Math.max(1, dia(g.period.end) - inicio + 1);
  const izquierda = m.margenIzquierdo;
  const derecha = m.ancho - m.margenDerecho;
  const porDia = (derecha - izquierda) / dias;
  const xDe = (f: string) => izquierda + (dia(f) - inicio + 0.5) * porDia;
  const n = g.series.length;
  const presupuesto = m.altoDeLosCarriles / Math.max(1, o.cuantos ?? 1) + m.altoDelRotulo;
  const altoDelCarril = Math.max(m.altoMinimoDelCarril, presupuesto / n - m.altoDelRotulo);
  const senales = o.senales ?? [];
  const enUnaSenal = (f: string) => senales.some((s) => f >= s.desde && f <= s.hasta);

  const carriles = g.series.map((s, k): CarrilDibujado => {
    const arriba = k * (altoDelCarril + m.altoDelRotulo) + m.altoDelRotulo;
    const abajo = arriba + altoDelCarril;
    const catalogo = serieDisponible(s.metricId);
    const unir = catalogo?.unirPuntos ?? true;
    // En una serie por día, un día que la serie no trae corta la línea; en una por sesión, no (un día sin sesión no falta).
    const cortaSinDia = (catalogo?.ejeX ?? 'FECHA') === 'FECHA';
    // En la de un registro de todos los días (Nutrición, el registro diario), un día que no trae, hasta el día de los datos,
    // es un día sin registro (como la tira de cobertura de GR-12); también en las instantáneas de antes de DL-244.
    const diaria = cortaSinDia && (catalogo?.definicion.area === 'NUTRICION' || catalogo?.definicion.area === 'REGISTRO_DIARIO');
    const traidos = puntosDeLaSerie(s.values, g.period);
    const deLaSerie: (readonly [string, number | null])[] = diaria
      ? (() => {
          const porFecha = new Map(traidos);
          const hasta = o.datosAl && o.datosAl < g.period.end ? o.datosAl : g.period.end;
          return Array.from({ length: Math.max(0, dia(hasta) - inicio + 1) }, (_, k) => fechaDelDia(inicio + k)).map((f) => [f, porFecha.get(f) ?? null] as const);
        })()
      : traidos;
    const valores = deLaSerie.flatMap(([, v]) => (v === null ? [] : [v]));
    const pasos = s.indicated?.steps ?? [];
    const conCero = desdeCero(s.metricId);
    const bajo = Math.min(...valores, ...pasos.map((p) => p.low), ...(conCero ? [0] : []));
    let alto = Math.max(...valores, ...pasos.map((p) => p.high));
    if (/\.rir/.test(s.metricId)) alto = Math.max(alto, 5);
    const escalaVacia = !Number.isFinite(bajo) || !Number.isFinite(alto);
    // Un poco de aire arriba, para el valor escrito del punto más alto.
    const aire = m.letra * 1.4;
    // Las marcas de la escala, tantas como entren con aire entre ellas: en un carril bajo, dos (el piso y el techo).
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

    const ocupados: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const libre = (t: TextoDibujado, letra: number) => {
      const w = anchoDelTexto(t.texto, letra);
      const x0 = t.ancla === 'start' ? t.x : t.ancla === 'end' ? t.x - w : t.x - w / 2;
      const caja = { x0: x0 - 3, x1: x0 + w + 3, y0: t.y - letra, y1: t.y + 3 };
      if (ocupados.some((c) => caja.x0 < c.x1 && caja.x1 > c.x0 && caja.y0 < c.y1 && caja.y1 > c.y0)) return false;
      ocupados.push(caja);
      return true;
    };

    // Un rótulo no pisa los datos: ni un punto ni la línea que los une (en el ancho del rótulo), y queda en su carril.
    const caja = (t: TextoDibujado, letra: number) => {
      const w = anchoDelTexto(t.texto, letra);
      const x0 = t.ancla === 'start' ? t.x : t.ancla === 'end' ? t.x - w : t.x - w / 2;
      return { x0, x1: x0 + w, y0: t.y - letra, y1: t.y + 3 };
    };
    const pisaLosDatos = (t: TextoDibujado, letra: number): boolean => {
      const c = caja(t, letra);
      const r = m.radio + 2;
      if (puntos.some((p) => p.x >= c.x0 - r && p.x <= c.x1 + r && p.y >= c.y0 - r && p.y <= c.y1 + r)) return true;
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
    const enElCarril = (t: TextoDibujado, letra: number) => t.y - letra >= arriba - 2 && t.y <= abajo + 2;
    const primeroQueEntra = (candidatos: readonly TextoDibujado[], letra: number): TextoDibujado | null =>
      candidatos.find((t) => enElCarril(t, letra) && !pisaLosDatos(t, letra) && libre(t, letra)) ?? null;

    // Lo indicado: la línea del objetivo (con su valor al final) o la franja (con su rango adentro, arriba a la izquierda).
    // Si ahí pisa los datos, el rótulo prueba arriba, abajo y al otro extremo; si no entra en ningún lado, lo dice la leyenda.
    const indicado: LoIndicadoDibujado | null = s.indicated
      ? {
          tipo: s.indicated.kind,
          tramos: s.indicated.steps.map((t, j, todos) => {
            const x0 = xDe(t.start) - porDia / 2;
            const x1 = xDe(t.end) + porDia / 2;
            const yAlto = yDe(t.high);
            const yBajo = yDe(t.low);
            const ancho = anchoDelTexto(t.label, m.letraChica);
            const texto = t.label;
            const arribaDe = (y: number) => y - 8;
            const abajoDe = (y: number) => y + m.letraChica + 6;
            let rotulo: TextoDibujado | null = null;
            if (s.indicated!.kind === 'TARGET') {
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
            } else if (ancho < x1 - x0 - 8) {
              const adentro = yBajo - yAlto >= m.letraChica + 8;
              const dentro = yAlto + m.letraChica + 3;
              rotulo = primeroQueEntra(
                [
                  ...(adentro ? [{ x: x0 + 8, y: dentro, texto, ancla: 'start' as const }] : []),
                  { x: x0 + 4, y: yAlto - 6, texto, ancla: 'start' },
                  { x: x0 + 4, y: abajoDe(yBajo), texto, ancla: 'start' },
                  ...(adentro ? [{ x: x1 - 8, y: dentro, texto, ancla: 'end' as const }] : []),
                  { x: x1 - 4, y: yAlto - 6, texto, ancla: 'end' },
                  { x: x1 - 4, y: abajoDe(yBajo), texto, ancla: 'end' },
                ],
                m.letraChica,
              );
            }
            return { x0, x1, yAlto, yBajo, rotulo };
          }),
        }
      : null;

    // Los valores escritos: los puntos de una señal y el último, arriba del punto (o abajo, si arriba no entra).
    const aEscribir = puntos.filter((p, j) => j === puntos.length - 1 || enUnaSenal(p.fecha));
    const escritos: TextoDibujado[] = [];
    for (const p of [...aEscribir].reverse()) {
      const texto = valorDelEje(p.valor);
      const arribaDelPunto: TextoDibujado = { x: p.x, y: p.y - m.radio - 6, texto, ancla: 'middle' };
      const abajoDelPunto: TextoDibujado = { x: p.x, y: p.y + m.radio + m.letra + 2, texto, ancla: 'middle' };
      const t = libre(arribaDelPunto, m.letra) ? arribaDelPunto : abajoDelPunto.y < abajo - 2 && libre(abajoDelPunto, m.letra) ? abajoDelPunto : null;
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
      escala: redondos.map((v) => ({ y: yDe(v), texto: valorDelEje(v) })),
      indicado,
      valores: escritos,
      minimo,
      maximo,
      yDe,
    };
  });

  const ultimoAbajo = carriles.length ? carriles[carriles.length - 1]!.abajo : m.altoDelRotulo;
  return {
    alto: ultimoAbajo + m.altoDelEje,
    xDe,
    porDia,
    izquierda,
    derecha,
    arriba: m.altoDelRotulo - 4,
    abajo: ultimoAbajo,
    carriles,
    marcasDelEje: marcasDelEje(g.period.start, dias, xDe, porDia, m),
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
