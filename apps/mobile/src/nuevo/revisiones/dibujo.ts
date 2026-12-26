/**
 * Un gráfico de la revisión, sin dibujo: dónde va cada cosa. Los valores son los que miró el profesional el día que registró
 * el informe (DL-240 y DL-253), así que la app, la presentación y el PDF muestran lo mismo. Las reglas también son las del
 * informe de la web (`instantanea-reglas.ts`), llevadas a un teléfono:
 *
 * - **Una serie por vez**, grande: tres paneles apilados no se leen en una pantalla de mano. Las otras están a un toque.
 * - **El eje es el período entero**, sin cortes, con cada día del mismo ancho.
 * - **Un día sin registro es un círculo hueco** debajo de la base, y la línea se corta: nunca un cero. En una serie por
 *   sesión, un día sin sesión no es un día que falte: la línea une las sesiones.
 * - **Lo indicado va detrás**: el objetivo, una línea; un rango, una franja.
 * - **Las cantidades del día arrancan en cero**; las de Entrenamiento y las medidas se ajustan a los datos, con un margen.
 * - **Los números no van encima de los puntos.** La persona toca un día y lo lee arriba del gráfico, con lo que tenía
 *   indicado ese día.
 */
import { numero, puntosDeLaSerie, serieDisponible, type GraficoDeLaInstantanea, type SenalLeida } from '@be/domain';

export type SerieGuardada = GraficoDeLaInstantanea['series'][number];

export interface Periodo {
  readonly start: string;
  readonly end: string;
}

const DIA_MS = 86_400_000;
const enDias = (f: string): number => Date.parse(`${f}T00:00:00Z`) / DIA_MS;
const fechaDe = (d: number): string => new Date(d * DIA_MS).toISOString().slice(0, 10);

/** Cuántos días tiene un período, con los dos extremos adentro. */
export const diasDelPeriodo = (p: Periodo): number => Math.max(1, Math.round(enDias(p.end) - enDias(p.start)) + 1);

/** Las fechas de un período, de la primera a la última. */
export const fechasDelPeriodo = (p: Periodo): string[] => Array.from({ length: diasDelPeriodo(p) }, (_, k) => fechaDe(enDias(p.start) + k));

// ─── Lo que trae una serie ─────────────────────────────────────────────────────────────────

export interface LecturaDeLaSerie {
  /** En orden. `null` es un día sin registro. */
  readonly dias: readonly { readonly fecha: string; readonly valor: number | null }[];
  /** Si una línea une los puntos: dos tomas del cuerpo no se unen. */
  readonly unir: boolean;
  /** Va un valor por día: un día que no trae corta la línea. Si no, va uno por sesión o por toma. */
  readonly porDia: boolean;
}

/** Los valores de una serie. En una de todos los días, el que no viene (hasta el día de los datos) es un día sin registro. */
export function leerLaSerie(serie: SerieGuardada, periodo: Periodo, datosAl: string): LecturaDeLaSerie {
  const catalogo = serieDisponible(serie.metricId);
  const area = catalogo?.definicion.area;
  const porDia = (catalogo?.ejeX ?? 'FECHA') === 'FECHA' && (area === 'NUTRICION' || area === 'REGISTRO_DIARIO');
  const traidos = puntosDeLaSerie(serie.values, periodo);
  const unir = catalogo?.unirPuntos ?? true;
  if (!porDia) return { dias: traidos.map(([fecha, valor]) => ({ fecha, valor })), unir, porDia };
  const porFecha = new Map(traidos);
  const hasta = datosAl < periodo.end ? datosAl : periodo.end;
  return { dias: fechasDelPeriodo(periodo).filter((f) => f <= hasta).map((fecha) => ({ fecha, valor: porFecha.get(fecha) ?? null })), unir, porDia };
}

/** Lo que tenía indicado la persona un día, como lo escribe el informe: «Objetivo · 1.950 kcal». */
export const indicadoEl = (serie: SerieGuardada, fecha: string): string | null => serie.indicated?.steps.find((t) => t.start <= fecha && fecha <= t.end)?.label ?? null;

// ─── Las marcas del profesional ────────────────────────────────────────────────────────────

export interface MarcaDelProfesional {
  readonly letra: string;
  readonly desde: string;
  readonly hasta: string;
  readonly texto: string | null;
}

/** Las señales con fecha que caen adentro del período. Las de una sesión o una toma no tienen un lugar en el eje. */
export function marcasDelPeriodo(senales: readonly SenalLeida[], p: Periodo): MarcaDelProfesional[] {
  return senales.flatMap((s): MarcaDelProfesional[] => {
    const desde = s.kind === 'RANGE' ? s.start : s.at.kind === 'DAY' ? s.at.date : null;
    const hasta = s.kind === 'RANGE' ? s.end : desde;
    if (desde === null || hasta === null || hasta < p.start || desde > p.end) return [];
    return [{ letra: s.letter, desde: desde < p.start ? p.start : desde, hasta: hasta > p.end ? p.end : hasta, texto: s.label ?? null }];
  });
}

export interface LoQueHuboEnUnTramo {
  readonly cuantos: number;
  readonly sinRegistro: number;
  readonly minimo: number;
  readonly maximo: number;
}

/** Entre qué valores estuvo un tramo marcado, y cuántos días no tienen registro. `null` si no hay ningún valor. */
export function loQueHubo(l: LecturaDeLaSerie, desde: string, hasta: string): LoQueHuboEnUnTramo | null {
  const dentro = l.dias.filter((d) => d.fecha >= desde && d.fecha <= hasta);
  const valores = dentro.flatMap((d) => (d.valor === null ? [] : [d.valor]));
  if (valores.length === 0) return null;
  return { cuantos: valores.length, sinRegistro: dentro.length - valores.length, minimo: Math.min(...valores), maximo: Math.max(...valores) };
}

// ─── La escala ─────────────────────────────────────────────────────────────────────────────

/**
 * Los valores redondos de la escala: el paso es 1, 2, 2,5 o 5 por una potencia de diez, y el primero y el último encierran
 * los datos. Es la misma cuenta que la del informe de la web.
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

/** De las escalas redondas con un tramo menos, los pedidos o uno más, la que deja menos lugar vacío alrededor de los datos. */
function escalaAjustada(minimo: number, maximo: number, cuantas: number, o: { readonly enteros: boolean; readonly desdeCero: boolean }): number[] {
  const alto = (v: readonly number[]): number => v[v.length - 1]! - v[0]!;
  return [cuantas, cuantas + 1, cuantas - 1]
    .filter((n) => n > 0)
    .map((n) => valoresRedondos(minimo, maximo, n, o))
    .filter((v, i) => i === 0 || v.length <= cuantas + 2)
    .reduce((mejor, v) => (alto(v) < alto(mejor) - 1e-9 ? v : mejor));
}

const desdeCero = (metricId: string): boolean => metricId.startsWith('nutricion.') || /sesiones|pasos|sueno/.test(metricId);
const enteros = (metricId: string): boolean => /repeticiones|\.rir|sesiones|pasos/.test(metricId);
/** Lo menos que abarca la escala de una carga: un cambio de 1,25 kg es un disco chico, y tiene que verse así. */
const RANGO_DE_LA_CARGA: Readonly<Record<string, number>> = { kg: 8, lb: 18 };
const rangoMinimo = (metricId: string, unidad: string): number => serieDisponible(metricId, unidad)?.rangoMinimoDelEje?.[unidad] ?? (metricId === 'entrenamiento.carga' ? (RANGO_DE_LA_CARGA[unidad] ?? 0) : 0);

/** Un número de la escala, corto: «1.200», «12,5». */
export const valorDelEje = (v: number): string => numero(v, Math.abs(v) >= 100 ? 0 : 1);

// ─── Dónde va cada cosa ────────────────────────────────────────────────────────────────────

const SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const conMes = (f: string): string => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;
const soloElDia = (f: string): string => String(Number(f.slice(8, 10)));

/** Las letras del kit en la escala y en el eje, y el lugar que necesita cada cosa. */
export const MEDIDAS_DEL_GRAFICO = { letra: 12, renglon: 16, letraDeLaMarca: 22, tira: 20, radio: 3.4, derecha: 8 } as const;
const anchoDelTexto = (texto: string, letra: number): number => texto.length * letra * 0.58;

export interface GraficoCompuesto {
  readonly izquierda: number;
  readonly derecha: number;
  readonly arriba: number;
  readonly abajo: number;
  readonly porDia: number;
  /** Si la escala arranca en cero porque es una cantidad del día. */
  readonly conCero: boolean;
  /** Con muchos puntos, chicos para que no se toquen; con pocos, a la vista. */
  readonly radio: number;
  readonly puntos: readonly { readonly fecha: string; readonly valor: number; readonly x: number; readonly y: number }[];
  /** Cada tramo sin cortes: dos puntos se unen si entre ellos no falta un día. */
  readonly lineas: readonly (readonly { readonly x: number; readonly y: number }[])[];
  readonly huecos: readonly { readonly fecha: string; readonly x: number }[];
  readonly yDeLosHuecos: number;
  readonly escala: readonly { readonly texto: string; readonly y: number }[];
  readonly indicado: { readonly tipo: 'TARGET' | 'RANGE'; readonly tramos: readonly { readonly x0: number; readonly x1: number; readonly yAlto: number; readonly yBajo: number }[] } | null;
  readonly marcas: readonly (MarcaDelProfesional & { readonly x0: number; readonly x1: number; readonly xDeLaLetra: number })[];
  readonly yDeLasLetras: number;
  readonly eje: readonly { readonly fecha: string; readonly x: number; readonly texto: string; readonly semana: string | null }[];
  readonly yDelEje: number;
  /** Dónde empieza el período de la revisión, si el gráfico muestra también semanas de antes. */
  readonly revisionDesde: number | null;
  readonly xDe: (fecha: string) => number;
}

/** Corre las letras que quedarían encimadas, sin sacarlas del gráfico ni cambiarles el orden. */
export function separarLasLetras(xs: readonly number[], minimo: number, izquierda: number, derecha: number): number[] {
  const orden = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
  const puestas = orden.map((o) => Math.min(Math.max(o.x, izquierda), derecha));
  for (let k = 1; k < puestas.length; k++) puestas[k] = Math.max(puestas[k]!, puestas[k - 1]! + minimo);
  // Si la última se pasó del borde, vuelven para atrás las que haga falta.
  for (let k = puestas.length - 1; k >= 0; k--) {
    const tope = k === puestas.length - 1 ? derecha : puestas[k + 1]! - minimo;
    puestas[k] = Math.min(puestas[k]!, tope);
  }
  const final = new Array<number>(xs.length);
  orden.forEach((o, k) => (final[o.i] = puestas[k]!));
  return final;
}

/**
 * Las fechas de abajo: hasta 14 días, todos los que entren, con su día de la semana; más largo, los lunes, y si no entran,
 * uno cada dos o cada cuatro. El mes va en la primera y donde cambia.
 */
function fechasDelEje(p: Periodo, xDe: (f: string) => number, porDia: number, letra: number, desde: number, hasta: number): GraficoCompuesto['eje'] {
  const fechas = fechasDelPeriodo(p);
  const corto = fechas.length <= 14;
  const lugar = anchoDelTexto('29 dic', letra) + 12;
  let elegidas: string[];
  if (corto) {
    const cada = Math.max(1, Math.ceil((anchoDelTexto('mié', letra) + 6) / porDia));
    elegidas = fechas.filter((_, k) => (fechas.length - 1 - k) % cada === 0);
  } else {
    const lunes = fechas.filter((f) => new Date(`${f}T00:00:00Z`).getUTCDay() === 1);
    const cada = [1, 2, 4, 8, 13, 26].find((n) => n * 7 * porDia >= lugar) ?? 52;
    elegidas = lunes.filter((_, k) => k % cada === 0);
    if (elegidas.length === 0) elegidas = [fechas[0]!];
  }
  return elegidas.map((fecha, k) => {
    const anterior = elegidas[k - 1];
    const cambia = !anterior || anterior.slice(5, 7) !== fecha.slice(5, 7);
    const texto = !corto || (cambia && elegidas.length > 1 && xDe(elegidas[1]!) - xDe(elegidas[0]!) >= lugar) ? conMes(fecha) : soloElDia(fecha);
    const medio = anchoDelTexto(texto, letra) / 2;
    return { fecha, texto, semana: corto ? SEMANA[new Date(`${fecha}T00:00:00Z`).getUTCDay()]! : null, x: Math.min(Math.max(xDe(fecha), desde + medio), hasta - medio) };
  });
}

export function componerElGrafico({
  serie,
  periodo,
  datosAl,
  revision,
  marcas,
  ancho,
  alto,
  escalaDeLetra = 1,
}: {
  readonly serie: SerieGuardada;
  readonly periodo: Periodo;
  readonly datosAl: string;
  readonly revision: Periodo;
  readonly marcas: readonly MarcaDelProfesional[];
  readonly ancho: number;
  readonly alto: number;
  readonly escalaDeLetra?: number;
}): GraficoCompuesto {
  const lectura = leerLaSerie(serie, periodo, datosAl);
  const letra = MEDIDAS_DEL_GRAFICO.letra * escalaDeLetra;
  const renglon = MEDIDAS_DEL_GRAFICO.renglon * escalaDeLetra;
  const corto = diasDelPeriodo(periodo) <= 14;

  const arriba = (marcas.length > 0 ? MEDIDAS_DEL_GRAFICO.letraDeLaMarca * escalaDeLetra + 8 : 0) + 8;
  const conHuecos = lectura.dias.some((d) => d.valor === null);
  const abajo = Math.max(arriba + 40, alto - renglon * (corto ? 2 : 1) - 6 - (conHuecos ? MEDIDAS_DEL_GRAFICO.tira : 0));

  // La escala encierra lo registrado y lo indicado.
  const valores = lectura.dias.flatMap((d) => (d.valor === null ? [] : [d.valor]));
  const pasos = serie.indicated?.steps ?? [];
  const conCero = desdeCero(serie.metricId);
  let bajo = Math.min(...valores, ...pasos.map((t) => t.low));
  let techo = Math.max(...valores, ...pasos.map((t) => t.high));
  const vacia = !Number.isFinite(bajo) || !Number.isFinite(techo);
  if (!vacia) {
    if (conCero) bajo = Math.min(0, bajo);
    else {
      const positivos = bajo >= 0;
      const rango = techo - bajo;
      const margen = rango > 0 ? rango * 0.25 : Math.max(Math.abs(techo) * 0.1, enteros(serie.metricId) ? 1 : 0.5);
      const falta = Math.max(0, rangoMinimo(serie.metricId, serie.unit) - (rango + 2 * margen)) / 2;
      bajo -= margen + falta;
      techo += margen + falta;
      if (positivos && bajo < 0) bajo = 0;
    }
  }
  const tramosDeLaEscala = Math.min(4, Math.max(1, Math.floor((abajo - arriba) / (renglon * 2.4))));
  const redondos = vacia ? [0, 1] : escalaAjustada(bajo, techo, tramosDeLaEscala, { enteros: enteros(serie.metricId), desdeCero: conCero });
  const minimo = redondos[0]!;
  const maximo = redondos[redondos.length - 1]!;
  const yDe = (v: number): number => abajo - ((v - minimo) / (maximo - minimo || 1)) * (abajo - arriba);
  const textos = vacia ? [] : redondos.map((v) => ({ texto: valorDelEje(v), y: yDe(v) }));

  const izquierda = Math.ceil(Math.max(0, ...textos.map((t) => anchoDelTexto(t.texto, letra)))) + 10;
  const derecha = ancho - MEDIDAS_DEL_GRAFICO.derecha;
  const inicio = enDias(periodo.start);
  const porDia = (derecha - izquierda) / diasDelPeriodo(periodo);
  const xDe = (f: string): number => izquierda + (enDias(f) - inicio + 0.5) * porDia;
  const bordes = (desde: string, hasta: string) => ({ x0: Math.max(izquierda, xDe(desde) - porDia / 2), x1: Math.min(derecha, xDe(hasta) + porDia / 2) });

  const puntos: { fecha: string; valor: number; x: number; y: number }[] = [];
  const huecos: { fecha: string; x: number }[] = [];
  const lineas: { x: number; y: number }[][] = [];
  let abierta: { x: number; y: number }[] = [];
  const cerrar = () => {
    if (abierta.length > 0) lineas.push(abierta);
    abierta = [];
  };
  for (const { fecha, valor } of lectura.dias) {
    if (valor === null) {
      huecos.push({ fecha, x: xDe(fecha) });
      cerrar();
      continue;
    }
    const p = { x: xDe(fecha), y: yDe(valor) };
    puntos.push({ fecha, valor, ...p });
    abierta.push(p);
  }
  cerrar();

  const angosta = MEDIDAS_DEL_GRAFICO.radio * 2 + 6;
  const indicado = serie.indicated
    ? {
        tipo: serie.indicated.kind,
        tramos: pasos
          .filter((t) => t.end >= periodo.start && t.start <= periodo.end)
          .map((t) => {
            let yAlto = yDe(t.high);
            let yBajo = yDe(t.low);
            // Un rango de un solo valor (RIR 2) también es una franja: angosta, para que se vea.
            if (serie.indicated!.kind === 'RANGE' && yBajo - yAlto < angosta) {
              const medio = (yAlto + yBajo) / 2;
              yAlto = Math.max(arriba, medio - angosta / 2);
              yBajo = Math.min(abajo, medio + angosta / 2);
            }
            return { ...bordes(t.start, t.end), yAlto, yBajo };
          }),
      }
    : null;

  const lados = marcas.map((m) => bordes(m.desde, m.hasta));
  const lugarDeLaLetra = (MEDIDAS_DEL_GRAFICO.letraDeLaMarca * escalaDeLetra) / 2;
  const letras = separarLasLetras(lados.map((l) => (l.x0 + l.x1) / 2), lugarDeLaLetra * 2 + 4, izquierda + lugarDeLaLetra, ancho - lugarDeLaLetra);

  return {
    izquierda,
    derecha,
    arriba,
    abajo,
    porDia,
    conCero,
    radio: Math.min(4.2, Math.max(1.6, puntos.length > 1 ? ((puntos[puntos.length - 1]!.x - puntos[0]!.x) / (puntos.length - 1)) * 0.28 : 4.2)),
    puntos,
    lineas: lectura.unir ? lineas : [],
    huecos,
    yDeLosHuecos: abajo + MEDIDAS_DEL_GRAFICO.tira / 2 + 2,
    escala: textos,
    indicado,
    marcas: marcas.map((m, i) => ({ ...m, ...lados[i]!, xDeLaLetra: letras[i]! })),
    yDeLasLetras: lugarDeLaLetra + 1,
    eje: fechasDelEje(periodo, xDe, porDia, letra, izquierda - 4, ancho),
    yDelEje: alto - renglon * (corto ? 2 : 1),
    revisionDesde: revision.start > periodo.start && revision.start <= periodo.end ? xDe(revision.start) - porDia / 2 : null,
    xDe,
  };
}

/** El día que se lee al tocar: el más cercano de los que hay en la serie, tengan registro o no. */
export function diaMasCercano(g: GraficoCompuesto, x: number): string | null {
  let mejor: { fecha: string; x: number } | null = null;
  for (const d of [...g.puntos, ...g.huecos]) if (mejor === null || Math.abs(d.x - x) < Math.abs(mejor.x - x)) mejor = d;
  return mejor?.fecha ?? null;
}

/** El día con el que abre un gráfico: el último con un valor adentro de lo que se mira. */
export function diaParaEmpezar(l: LecturaDeLaSerie): string | null {
  for (let k = l.dias.length - 1; k >= 0; k--) if (l.dias[k]!.valor !== null) return l.dias[k]!.fecha;
  return l.dias[l.dias.length - 1]?.fecha ?? null;
}
