/**
 * GR-14 · Lo indicado y lo registrado, día por día (WP-GRAFICOS fase 2, rama C; DL-174).
 *
 * - Por día y por métrica (calorías, proteínas, carbohidratos y grasas), una mancuerna: un rombo hueco para lo indicado
 *   en el plan y un círculo para lo registrado, con la marca de lo que BE sabe del día. Se unen y se escribe la
 *   diferencia («+18 g») **solo en los días con cantidades en todos sus registros y sin comidas del plan sin registro**
 *   (GR-T45): restarle lo indicado a un subtotal diría que faltó algo que solo falta registrar.
 * - **Hay indicado del día solo si el plan no deja elegir** (DL-158): con varias opciones en una comida, no hay rombo y se
 *   dice por qué. BE no elige entre alternativas, no las suma ni las promedia.
 * - Debajo, una tira por comida del plan (API-NUT-17, en tramos de 92 días): con la opción del plan, con una comida
 *   diferente o sin registro. Un día sin registros no es «todas las comidas sin registro»: es un hueco y no se dibuja.
 * - Sin rojo, sin el signo de porcentaje y sin palabras que califiquen: la diferencia es una resta con su signo.
 * - **Por semana** (GR-VC01; de entrada con más de seis semanas): cada panel con la media de la semana (v1) de lo
 *   registrado, la misma de GR-12 y GR-13, y lo indicado de cada día como rombos tenues detrás; la lectura de la semana
 *   dice lo indicado de esos días (de cuánto a cuánto, en cuántos días), sin promediarlo. **La diferencia va solo en «Día
 *   por día»** (GR-VC04): es de cada día, y restar dos medias de días distintos no es una diferencia de nada.
 * - **Sin indicado del día en todo el período**, una sola línea lo dice a la vista; el párrafo entero va a «Cómo leerlo».
 *
 * Es puro: lo prueba `apps/web/test/graficos-nutricion-y-cuerpo.test.mjs`.
 */
import {
  CAPAS_DE_LA_COMPARACION,
  motivoCortoSinIndicadoDelDia,
  motivoDelDiaSinIndicado,
  valorDeLaMetrica,
  numero,
  sinIndicadoParaDibujar,
  type ContrasteDescriptivo,
  type IndicadoDelDiaApi,
  type PuntoAnalitico,
  type ResultadoDeProyeccionNutricional,
} from '@be/domain';
import type { CeldaDeLaTabla, FilasDeLaTabla } from '../tabla-equivalente';
import { motivoDelUltimoDia } from './motivo-del-ultimo-dia';
import { huecosEnTexto, type ElementoDeLaLeyenda, type EstadoDeLaComida, type FilaDeLaTira, type GraficoArmado, type MarcaDelPanel, type PanelDeTira, type PanelDeValores, type UnionDelPanel } from '../nutricion-y-cuerpo/lienzo';
import { COPY_NUTRICION_EN_GRAFICOS as C, contar } from './copy';
import { calidadDelDia, marcaDelDia, puntosPorFecha, saberDelDia, valorDelDia, type MetricaDelGrafico } from './dias-de-nutricion';
import { aclaracionesDeLaSuma, fichaDeLaLeyenda, leyendaDeLosDias, leyendaDelObjetivoYLasTemporadas, notasDeLaVistaParcial, temporadasEnTexto } from './energia-por-dia';
import { coberturaDeLosDias, mediasDeLasSemanas, porSemanaDelGrafico, semanasDelPanel } from './por-semana';
import { seVenLasTemporadas, temporadasDeNutricion } from './temporadas';

type DiaDelContraste = ContrasteDescriptivo['days'][number];

/** Una métrica de GR-14: calorías y los tres macronutrientes, cada uno en su unidad. */
export interface MetricaDeLaComparacion {
  readonly metrica: MetricaDelGrafico;
  readonly serie: string;
  readonly nombre: string;
  readonly unidad: 'kcal' | 'g';
  readonly decimales: number;
}

export const METRICAS_DE_LA_COMPARACION: readonly MetricaDeLaComparacion[] = [
  { metrica: 'ENERGY', serie: 'nutricion.energia', nombre: 'Calorías', unidad: 'kcal', decimales: 0 },
  { metrica: 'PROTEIN', serie: 'nutricion.proteinas', nombre: 'Proteínas', unidad: 'g', decimales: 1 },
  { metrica: 'CARBOHYDRATE', serie: 'nutricion.carbohidratos', nombre: 'Carbohidratos', unidad: 'g', decimales: 1 },
  { metrica: 'FAT', serie: 'nutricion.grasas', nombre: 'Grasas', unidad: 'g', decimales: 1 },
];

/** La diferencia de lo registrado menos lo indicado, con su signo: «+18 g», «−12,5 g», «0 g». */
export function diferenciaConSigno(registrado: number, indicado: number, unidad: string, decimales: number): string {
  const d = Number((registrado - indicado).toFixed(decimales));
  const signo = d > 0 ? '+' : d < 0 ? '−' : '';
  return `${signo}${numero(Math.abs(d), decimales)} ${unidad}`;
}

/** El estado de cada comida del plan en un día con registros y comidas conocidas; `null` si no se dibuja. */
export function comidasDelDia(d: DiaDelContraste): readonly { readonly nombre: string; readonly clave: string; readonly estado: EstadoDeLaComida }[] | null {
  if (d.dataState !== 'HAS_DATA' || d.meals.length === 0) return null;
  return d.meals.map((m): { readonly nombre: string; readonly clave: string; readonly estado: EstadoDeLaComida } => ({
    clave: m.mealId,
    nombre: m.label,
    estado: m.state === 'REGISTERED' ? 'CON_OPCION' : m.differentMealExecutionIds.length > 0 ? 'COMIDA_DIFERENTE' : 'SIN_REGISTRO',
  }));
}

/** La tira por comida: una fila por nombre de comida, en el orden en que aparecen, y una celda por día con registros. */
export function tiraDeLasComidas(dias: readonly DiaDelContraste[], desde: string, hasta: string): PanelDeTira {
  const filas = new Map<string, { nombre: string; celdas: { fecha: string; estado: EstadoDeLaComida }[] }>();
  for (const d of [...dias].sort((a, b) => a.date.localeCompare(b.date))) {
    if (d.date < desde || d.date > hasta) continue;
    for (const c of comidasDelDia(d) ?? []) {
      const fila = filas.get(c.nombre) ?? { nombre: c.nombre, celdas: [] };
      fila.celdas.push({ fecha: d.date, estado: c.estado });
      filas.set(c.nombre, fila);
    }
  }
  return { tipo: 'TIRA', id: 'comidas', nombre: C.indicadoYRegistrado.tira, filas: [...filas.entries()].map(([clave, f]): FilaDeLaTira => ({ clave, nombre: f.nombre, celdas: f.celdas })) };
}

/** Lo que dice la columna de las comidas de un día. */
export function comidasEnPalabras(d: DiaDelContraste | undefined): string | null {
  if (!d) return null;
  if (d.dataState !== 'HAS_DATA') return C.indicadoYRegistrado.sinRegistros;
  if (d.meals.length === 0) return d.planId ? C.indicadoYRegistrado.comidasSinDiaTipo : C.indicadoYRegistrado.comidasSinPlan;
  return (comidasDelDia(d) ?? []).map((c) => C.indicadoYRegistrado.comidaEnLaCelda(c.nombre, C.indicadoYRegistrado.estadoDeLaComida[c.estado])).join(' · ');
}

export interface EntradaDeLaComparacion {
  /** Una lectura por métrica, por día, en el orden de `METRICAS_DE_LA_COMPARACION`. */
  readonly resultados: readonly ResultadoDeProyeccionNutricional[];
  /** Los días de API-NUT-17 (en tramos); `null` si no se pudieron leer: la tira no está y se dice. */
  readonly contraste: readonly DiaDelContraste[] | null;
  readonly desde: string;
  readonly hasta: string;
  /** Se leyó en tramos de 92 días: la pantalla lo dice. */
  readonly enTramos: boolean;
  /** Hoy: no entra en la media de su semana (sigue en curso). Sin esto, el día siguiente al último del gráfico. */
  readonly hoy?: string;
  /** Alguna lectura respondió con `partialView`: hay registros de comida de otro profesional que no se ven ni suman. */
  readonly parcial?: boolean;
}

/** Lo de un día de una métrica: lo registrado (si hay), lo indicado y, si corresponde, la diferencia. */
export function celdaDeLaComparacion(m: MetricaDeLaComparacion, p: PuntoAnalitico | undefined, indicado: IndicadoDelDiaApi | undefined): CeldaDeLaTabla | null {
  const conIndicado = indicado?.state === 'DETERMINED' ? indicado : null;
  if (!p && !conIndicado) return null;
  const partes: string[] = [];
  // M11: un día con todo (lo común) va sin aclaración en la celda; la aclaración larga está una vez en el pie.
  if (p && p.value !== null) partes.push(C.indicadoYRegistrado.registrado(saberDelDia(p) === 'CON_TODO' ? valorDelDia(p.value, m.metrica) : `${valorDelDia(p.value, m.metrica)} (${calidadDelDia(p, false)})`));
  else if (p) partes.push(calidadDelDia(p, false));
  else partes.push(C.indicadoYRegistrado.sinRegistro);
  if (conIndicado) partes.push(C.indicadoYRegistrado.indicado(valorDelDia(conIndicado.value, m.metrica)));
  else if (indicado && indicado.state === 'UNDETERMINED') partes.push(motivoCortoSinIndicadoDelDia(indicado));
  if (p && p.value !== null && conIndicado) {
    const saber = saberDelDia(p);
    if (saber === 'CON_TODO') partes.push(C.indicadoYRegistrado.diferencia(diferenciaConSigno(p.value, conIndicado.value, m.unidad, m.decimales)));
    else partes.push(saber === 'CON_ALGO_QUE_FALTA' ? C.indicadoYRegistrado.subtotalSinDiferencia : C.indicadoYRegistrado.sinSaberSinDiferencia);
  }
  return { texto: partes.join(' · '), marca: p ? marcaDelDia(p) : 'ROMBO', tarde: false, registrada: p !== undefined };
}

// ─── «Ver la tabla» en columnas (pasada final M11) ──────────────────────────────────────────────────────────

const T = C.indicadoYRegistrado.tablaEnColumnas;

/** Una celda de una cifra, con su marca corta: «627», «303 (subtotal)», «sin registro». */
const celdaCorta = (texto: string, marca: CeldaDeLaTabla['marca'], registrada: boolean): CeldaDeLaTabla => ({ texto, marca, tarde: false, registrada });

/**
 * Las tres celdas de una métrica en un día, en columnas: lo registrado (con «(subtotal)» o «(sin saber si faltan)» si
 * hace falta), lo indicado y la diferencia. La diferencia va solo donde la escribe el gráfico (un día con todo y con
 * indicado); si no, «—», que el pie explica. Un día sin registro ni indicado de la métrica no tiene celdas.
 */
export function celdasEnColumnas(m: MetricaDeLaComparacion, p: PuntoAnalitico | undefined, indicado: IndicadoDelDiaApi | undefined): readonly (CeldaDeLaTabla | null)[] {
  const conIndicado = indicado?.state === 'DETERMINED' ? indicado : null;
  if (!p && !conIndicado) return [null, null, null];
  const cifra = (v: number): string => numero(v, m.decimales);
  const saber = p && p.value !== null ? saberDelDia(p) : null;
  const marcaCorta = saber === 'CON_ALGO_QUE_FALTA' ? ` (${T.marcaSubtotal})` : saber === 'SIN_SABER_SI_FALTAN_COMIDAS' ? ` (${T.marcaSinSaber})` : '';
  const registrado = !p ? celdaCorta(T.sinRegistro, null, false) : p.value === null ? celdaCorta(T.sinValor, null, true) : celdaCorta(`${cifra(p.value)}${marcaCorta}`, marcaDelDia(p), true);
  const delPlan = conIndicado ? celdaCorta(cifra(conIndicado.value), 'ROMBO', false) : celdaCorta(T.vacio, null, false);
  const resta = p && p.value !== null && conIndicado && saber === 'CON_TODO' ? diferenciaConSigno(p.value, conIndicado.value, '', m.decimales).trim() : T.vacio;
  return [registrado, delPlan, celdaCorta(resta, null, false)];
}

/**
 * Por qué un día no tiene indicado, una vez por día: si todas las métricas sin indicado dicen lo mismo (lo común: no
 * regía un plan, hay comidas con varias opciones), el motivo solo; si no, cada métrica con el suyo. `null` si el día
 * tiene indicado en todas las métricas o no tiene ninguno que decir.
 */
export function sinIndicadoDelDiaEnUnaCelda(motivos: readonly { readonly metrica: string; readonly motivo: string }[]): string | null {
  if (motivos.length === 0) return null;
  const distintos = new Set(motivos.map((x) => x.motivo));
  if (distintos.size === 1) return motivos[0]!.motivo;
  return motivos.map((x) => T.motivoDeLaMetrica(x.metrica, x.motivo)).join('; ');
}

/** Lo de una métrica que necesita la tabla en columnas: sus puntos y su indicado de cada día. */
export interface MetricaParaLaTabla {
  readonly m: MetricaDeLaComparacion;
  readonly puntos: ReadonlyMap<string, PuntoAnalitico>;
  readonly indicados: ReadonlyMap<string, IndicadoDelDiaApi>;
}

/**
 * «Ver la tabla» de GR-14 en columnas limpias (pasada final M11), como la de «Analizar»: Fecha · Calorías (kcal):
 * Registrado, Indicado, Diferencia · lo mismo de cada macronutriente · Sin indicado del día (si algún día no tiene) ·
 * Comidas del plan. Una cifra por celda; lo que dicen las marcas cortas va una vez en el pie, y solo lo que se usa.
 * La lectura de la fecha y «Lo último» siguen con `tabla` (una frase por carril).
 */
export function tablaEnColumnas(e: {
  readonly fechas: readonly string[];
  readonly metricas: readonly MetricaParaLaTabla[];
  /** Lo que dice la columna de las comidas de un día; `null` si no se leyeron las comidas (no hay columna). */
  readonly comidas: ((fecha: string) => string | null) | null;
  readonly cuantasComidas: number;
  readonly sinRegistros: readonly string[];
}): FilasDeLaTabla {
  const motivosDelDia = new Map(
    e.fechas.map((fecha) => [
      fecha,
      sinIndicadoDelDiaEnUnaCelda(
        e.metricas.flatMap(({ m, indicados }) => {
          const d = indicados.get(fecha);
          return d && d.state === 'UNDETERMINED' ? [{ metrica: m.nombre, motivo: motivoDelDiaSinIndicado(d) }] : [];
        }),
      ),
    ]),
  );
  const conColumnaSinIndicado = [...motivosDelDia.values()].some((x) => x !== null);
  const porFecha = e.fechas.map((fecha) => ({ fecha, porMetrica: e.metricas.map(({ m, puntos, indicados }) => celdasEnColumnas(m, puntos.get(fecha), indicados.get(fecha))) }));
  const filas = porFecha.map(({ fecha, porMetrica }) => {
    const comidas = e.comidas ? e.comidas(fecha) : null;
    return {
      fecha,
      celdas: [
        ...porMetrica.flat(),
        ...(conColumnaSinIndicado ? [celdaCorta(motivosDelDia.get(fecha) ?? T.vacio, null, false)] : []),
        ...(e.comidas ? [comidas === null ? null : celdaCorta(comidas, null, true)] : []),
      ],
    };
  });
  const deLasMetricas = porFecha.flatMap((f) => f.porMetrica);
  const registrados = deLasMetricas.map((c) => c[0]?.texto ?? '');
  const hay = (columna: 0 | 1 | 2, texto: string) => deLasMetricas.some((c) => c[columna]?.texto === texto);
  return {
    columnas: [
      ...e.metricas.flatMap(({ m }) => {
        const grupo = T.grupo(m.nombre, m.unidad);
        return [
          { id: `${m.serie}:registrado`, nombre: T.registrado, unidad: m.unidad, grupo },
          { id: `${m.serie}:indicado`, nombre: T.indicado, unidad: m.unidad, grupo },
          { id: `${m.serie}:diferencia`, nombre: T.diferencia, unidad: m.unidad, grupo },
        ];
      }),
      // Sin unidad: dice un motivo, no una cantidad.
      ...(conColumnaSinIndicado ? [{ id: 'sin-indicado', nombre: T.sinIndicado, unidad: '' }] : []),
      ...(e.comidas ? [{ id: 'comidas', nombre: C.indicadoYRegistrado.columnaComidas, unidad: contar(e.cuantasComidas, 'comida', 'comidas') }] : []),
    ],
    filas,
    sinRegistros: e.sinRegistros,
    pie: [
      ...(registrados.some((t) => /^[\d.,]+$/.test(t)) ? [T.pie.cifraSola] : []),
      ...(registrados.some((t) => t.endsWith(`(${T.marcaSubtotal})`)) ? [T.pie.subtotal] : []),
      ...(registrados.some((t) => t.endsWith(`(${T.marcaSinSaber})`)) ? [T.pie.sinSaber] : []),
      ...(registrados.includes(T.sinValor) ? [T.pie.sinValor] : []),
      ...(hay(1, T.vacio) ? [T.pie.sinIndicado] : []),
      ...(hay(2, T.vacio) ? [T.pie.sinDiferencia] : []),
    ],
  };
}

/** GR-14 armado: un panel por métrica, la tira por comida, la tabla y su texto. */
export function graficoDeLaComparacion(e: EntradaDeLaComparacion): GraficoArmado {
  const { desde, hasta } = e;
  const hoy = e.hoy ?? new Date(Date.parse(`${hasta}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const porMetrica = METRICAS_DE_LA_COMPARACION.map((m, i) => {
    const r = e.resultados[i]!;
    const puntos = puntosPorFecha(r.recorded.points, desde, hasta);
    const indicados = new Map(r.prescribed.planned.days.filter((d) => d.date >= desde && d.date <= hasta).map((d) => [d.date, d] as const));
    return { m, r, puntos, indicados };
  });
  const paneles: PanelDeValores[] = porMetrica.map(({ m, r, puntos, indicados }): PanelDeValores => {
    const registrado = [...puntos.values()].flatMap((p): MarcaDelPanel[] => {
      const marca = marcaDelDia(p);
      return marca === null || p.value === null ? [] : [{ clave: p.pointId, serie: 'registrado', fecha: p.date, en: null, valor: p.value, marca, forma: 'CIRCULO', color: 0, tarde: false, tramo: null }];
    });
    const indicado = [...indicados.values()].flatMap((d): MarcaDelPanel[] =>
      d.state === 'DETERMINED' ? [{ clave: `indicado:${d.date}`, serie: 'indicado', fecha: d.date, en: null, valor: d.value, marca: 'ROMBO', forma: 'CIRCULO', color: null, tarde: false, tramo: null }] : [],
    );
    const uniones = [...puntos.values()].flatMap((p): UnionDelPanel[] => {
      const d = indicados.get(p.date);
      if (p.value === null || !d || d.state !== 'DETERMINED' || saberDelDia(p) !== 'CON_TODO') return [];
      return [{ clave: `diferencia:${p.date}`, fecha: p.date, en: null, desde: d.value, hasta: p.value, rotulo: diferenciaConSigno(p.value, d.value, m.unidad, m.decimales), forma: 'DIFERENCIA' }];
    });
    return {
      tipo: 'VALORES',
      id: m.serie,
      nombre: m.nombre,
      unidad: m.unidad,
      metodo: null,
      escala: { enteros: m.unidad === 'kcal', desdeCero: true },
      marcas: [...indicado, ...registrado],
      uniones,
      escalones: [],
      semanas: semanasDelPanel(mediasDeLasSemanas(r.recorded.points, m.metrica, desde, hasta, hoy), m.serie),
      cobertura: coberturaDeLosDias(r.recorded.points, desde, hasta, hoy),
    };
  });
  const tira = e.contraste ? tiraDeLasComidas(e.contraste, desde, hasta) : null;
  const contrastePorFecha = new Map((e.contraste ?? []).map((d) => [d.date, d] as const));
  const fechas = [
    ...new Set([
      ...porMetrica.flatMap(({ puntos, indicados }) => [...puntos.keys(), ...[...indicados.values()].filter((d) => d.state === 'DETERMINED').map((d) => d.date)]),
      ...[...contrastePorFecha.values()].filter((d) => d.dataState === 'HAS_DATA' && d.date >= desde && d.date <= hasta).map((d) => d.date),
    ]),
  ].sort();
  const filas = fechas.map((fecha) => {
    const comidas = comidasEnPalabras(contrastePorFecha.get(fecha));
    return {
      fecha,
      celdas: [
        ...porMetrica.map(({ m, puntos, indicados }) => celdaDeLaComparacion(m, puntos.get(fecha), indicados.get(fecha))),
        ...(e.contraste ? [comidas === null ? null : ({ texto: comidas, marca: null, tarde: false, registrada: true } satisfies CeldaDeLaTabla)] : []),
      ],
    };
  });
  const primera = e.resultados[0];
  // M11: la misma información, en columnas limpias: cada métrica, un grupo de tres; el motivo sin indicado, una vez por día.
  const tablaParaVer = tablaEnColumnas({
    fechas,
    metricas: porMetrica.map(({ m, puntos, indicados }) => ({ m, puntos, indicados })),
    comidas: e.contraste ? (fecha) => comidasEnPalabras(contrastePorFecha.get(fecha)) : null,
    cuantasComidas: tira?.filas.length ?? 0,
    sinRegistros: primera ? huecosEnTexto(primera.recorded.gaps, desde, hasta) : [],
  });
  const temporadas = primera ? temporadasDeNutricion(primera.planVersions, primera.prescribed.objectiveSteps, desde, hasta) : [];
  const marcas = paneles.flatMap((p) => p.marcas.filter((x) => x.color !== null));
  const conIndicado = paneles.some((p) => p.marcas.some((x) => x.color === null));
  const conUniones = paneles.some((p) => p.uniones.length > 0);
  const diasIndicados = primera ? primera.prescribed.planned.days.filter((d) => d.date >= desde && d.date <= hasta) : [];
  const sinIndicado = sinIndicadoParaDibujar(diasIndicados);
  const estados = new Set((tira?.filas ?? []).flatMap((f) => f.celdas.map((c) => c.estado)));
  const leyendaDeLaTira: ElementoDeLaLeyenda[] = (['CON_OPCION', 'COMIDA_DIFERENTE', 'SIN_REGISTRO'] as const)
    .filter((s) => estados.has(s))
    .map((s): ElementoDeLaLeyenda => fichaDeLaLeyenda(`comida-${s}`, s === 'CON_OPCION' ? C.leyenda.conOpcion : s === 'COMIDA_DIFERENTE' ? C.leyenda.comidaDiferente : C.leyenda.sinRegistro, { tipo: 'COMIDA', estado: s }));
  const temporadasYTira = [...leyendaDeLaTira, ...leyendaDelObjetivoYLasTemporadas(false, seVenLasTemporadas(temporadas, desde))];
  // Lo indicado de los días de una semana, para su lectura: sin promediar (es otro cálculo), de cuánto a cuánto y en cuántos días.
  const indicadoDeLaSemana = (panel: number, tramo: { readonly desde: string; readonly hasta: string }): string | null => {
    const fila = porMetrica[panel];
    if (!fila || sinIndicado) return null;
    const valores = [...fila.indicados.values()].filter((d) => d.state === 'DETERMINED' && d.date >= tramo.desde && d.date <= tramo.hasta).map((d) => (d.state === 'DETERMINED' ? d.value : 0));
    if (valores.length === 0) return C.indicadoYRegistrado.sinIndicadoEnLaSemana;
    const texto = (v: number) => valorDeLaMetrica(v, fila.m.metrica);
    return C.indicadoYRegistrado.indicadoDeLaSemana(valores.length, texto(Math.min(...valores)), texto(Math.max(...valores)));
  };
  const diasConDiferencia = new Set(paneles.flatMap((p) => p.uniones.map((u) => u.fecha))).size;
  return {
    paneles: tira && tira.filas.length > 0 ? [...paneles, tira] : paneles,
    temporadas,
    tabla: {
      columnas: [
        ...METRICAS_DE_LA_COMPARACION.map((m) => ({ id: m.serie, nombre: m.nombre, unidad: m.unidad })),
        ...(e.contraste ? [{ id: 'comidas', nombre: C.indicadoYRegistrado.columnaComidas, unidad: contar(tira?.filas.length ?? 0, 'comida', 'comidas') }] : []),
      ],
      filas,
      sinRegistros: primera ? huecosEnTexto(primera.recorded.gaps, desde, hasta) : [],
    },
    tablaParaVer,
    descripcion: `${C.indicadoYRegistrado.titulo}: ${contar(fechas.length, 'día', 'días')} con algo registrado o indicado; en ${contar(diasConDiferencia, 'día', 'días')} la diferencia va escrita.`,
    leyenda: [
      ...leyendaDeLosDias(marcas, 0),
      ...(conIndicado ? [fichaDeLaLeyenda('indicado', C.leyenda.indicado, { tipo: 'MARCA', marca: 'ROMBO', forma: 'CIRCULO', color: null })] : []),
      ...(conUniones ? [fichaDeLaLeyenda('diferencia', C.leyenda.diferencia, { tipo: 'UNION', forma: 'DIFERENCIA' })] : []),
      ...temporadasYTira,
    ],
    notas: [
      // Sin indicado del día en todo el período: una sola línea a la vista (DISENO-VISUAL §2 «C»); el párrafo, en «Cómo leerlo».
      ...(sinIndicado ? [C.indicadoYRegistrado.sinIndicadoCorto(motivoDelUltimoDia(diasIndicados))] : []),
      ...(e.contraste === null ? [C.indicadoYRegistrado.sinTira] : []),
      ...notasDeLaVistaParcial(e.parcial),
    ],
    aclaraciones: [
      ...(sinIndicado ? [sinIndicado] : [C.indicadoYRegistrado.comoSeLeeLaDiferencia]),
      CAPAS_DE_LA_COMPARACION.regla,
      C.indicadoYRegistrado.diaSinAclaracion,
      C.indicadoYRegistrado.comidaDiferenteSinCantidades,
      ...aclaracionesDeLaSuma(),
      ...(e.enTramos ? ['Las comidas de cada día se leyeron en tramos de 92 días.'] : []),
      ...temporadasEnTexto(temporadas),
    ],
    metodo: C.metodoDeLaSuma,
    porSemana: porSemanaDelGrafico({
      paneles,
      sumar: indicadoDeLaSemana,
      leyendaExtra: [...(conIndicado ? [fichaDeLaLeyenda('indicado', C.porSemana.leyenda.indicado, { tipo: 'MARCA', marca: 'ROMBO', forma: 'CIRCULO', color: null })] : []), ...temporadasYTira],
      aclaraciones: [C.indicadoYRegistrado.laDiferenciaVaDiaPorDia],
    }),
    comoTabla: false,
  };
}

