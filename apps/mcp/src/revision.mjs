/**
 * La revisión en borrador (DL-267): los datos numerados que se le muestran al asistente y el control de lo que escribe.
 *
 * Cada dato lleva un código («E2»), una frase y, si BE tiene uno, el gráfico que lo muestra. Un hallazgo tiene que decir en
 * qué datos se apoya, y un número que no está en esos datos no pasa: así el profesional puede ir de cada frase a su dato.
 * Lo que un programa no puede comprobar (si la frase dice bien lo que el dato muestra) lo mira el profesional.
 *
 * Los datos salen de lo que ya filtró `filtro.mjs`, más el promedio de lo que comió, redondeado: ni kilos ni fechas.
 */
import { SEMANAS } from './filtro.mjs';
import { decimales, enteros } from './palabras.mjs';

export const AREAS_DE_REVISION = Object.freeze({
  entrenamiento: { nombre: 'Entrenamiento', codigo: 'training', leerBorrador: 'borradorDeEntrenamiento', dejar: 'dejarRevisionDeEntrenamiento' },
  nutricion: { nombre: 'Nutrición', codigo: 'nutrition', leerBorrador: 'borradorDeNutricion', dejar: 'dejarRevisionDeNutricion' },
});
export const MAXIMO_DE_HALLAZGOS = 6;
export const LARGO_DEL_TITULO = 90;
export const LARGO_DE_LA_EXPLICACION = 1200;
const GRAFICOS_POR_HALLAZGO = 3;
const EJERCICIOS_CON_DATO = 8;
const VECES_PARA_CONTARLO = 3;
const DIAS_PARA_PROMEDIAR = 3;
export const DIAS_DE_LAS_MEDIDAS = 90;
const DIAS_DEL_PERIODO = SEMANAS * 7;

const veces = (n, uno, varios) => `${enteros.format(n)} ${n === 1 ? uno : varios}`;
const cuanto = (v) => `${decimales.format(Math.abs(v))} %`;
/** Menos de un 1 % es la diferencia de medir dos veces (la tolerancia de «mantener» de DL-236). */
const cambioEnPalabras = (v) => (v === 0 ? 'quedó igual' : Math.abs(v) < 1 ? `casi no cambió (${v > 0 ? 'subió' : 'bajó'} ${cuanto(v)})` : `${v > 0 ? 'subió' : 'bajó'} ${cuanto(v)}`);
/** «igual 7 veces, después 5 % más 2 veces»: una sola vez distinta no parece una tendencia. */
function cargaVezPorVez(cambios) {
  const tramos = [];
  for (const v of cambios) {
    if (tramos.at(-1)?.[0] === v) tramos.at(-1)[1]++;
    else tramos.push([v, 1]);
  }
  const como = (v) => (v === null ? 'sin dato' : v === 0 ? 'igual' : `${cuanto(v)} ${v > 0 ? 'más' : 'menos'}`);
  return tramos.length === 1 ? `${como(tramos[0][0])} todas las veces` : tramos.map(([v, n]) => `${como(v)} ${veces(n, 'vez', 'veces')}`).join(', después ');
}
const unaPorUna = (l) => l.map((v) => (v === null ? 'sin dato' : decimales.format(v))).join(', ');
const pedido = (r) => (r.seconds ? `${r.seconds} segundos` : r.min !== undefined && r.min !== r.max ? `${r.min} a ${r.max} repeticiones` : `${r.value ?? r.min} repeticiones`);
/** La última serie de cada vez, como la muestra el gráfico de BE: el profesional comprueba la frase mirándolo. */
function unEjercicio({ nombre, ultimas_series: l, indicado }) {
  const hay = (campo) => l.some((s) => s[campo] !== null);
  const de = (campo) => l.map((s) => s[campo]);
  const pide = [indicado?.repeticiones && pedido(indicado.repeticiones), indicado && indicado.rir !== null && `RIR ${decimales.format(indicado.rir)}`].filter(Boolean);
  return [
    `${nombre}, la última serie de cada una de las ${l.length} veces, de la semana ${l[0].semana} a la ${l.at(-1).semana}.`,
    hay('carga') && `Carga frente a la primera vez: ${cargaVezPorVez(de('carga'))}.`,
    hay('repeticiones') && `Repeticiones: ${unaPorUna(de('repeticiones'))}.`,
    hay('segundos') && `Segundos: ${unaPorUna(de('segundos'))}.`,
    hay('rir') && `RIR: ${unaPorUna(de('rir'))}.`,
    pide.length > 0 && `El plan pedía ${pide.join(' y ')} la última vez.`,
  ].filter(Boolean).join(' ');
}
const enLista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const sugerido = (chartId, ejercicio = null) => ({ kind: 'SUGGESTED', chartId, exercise: ejercicio ? { kind: 'FIXED', exerciseKey: `e:${ejercicio}`, unit: null, setIndex: null } : null, bodyMetric: null });
const armado = (title, ...metricas) => ({ kind: 'CUSTOM', title, series: metricas.map((metricId) => ({ metricId, exerciseKey: null, setIndex: null, unit: null })), mode: 'PANELS' });
const numerados = (letra, datos) => datos.filter(Boolean).map((d, n) => ({ codigo: `${letra}${n + 1}`, grafico: null, dias: DIAS_DEL_PERIODO, ...d }));

/** `entreno`: lo de `entrenamientoDe`. `previsto`: lo que decía la agenda, o `null` si no se pudo leer. */
export function datosDeEntrenamiento(entreno, previsto, hoy) {
  const hechas = entreno.sesiones_hechas_por_semana;
  const pasadas = (previsto?.plannedDates ?? []).filter((p) => p.date < hoy);
  const como = (c) => pasadas.filter((p) => (p.resolvedBy ? (p.resolvedBy.sessionCondition === 'NOT_COMPLETED' ? 'no pudo' : 'hecha') : 'sin registro') === c).length;
  return numerados('E', [
    { texto: `Sesiones hechas por semana, de la semana 1 a la ${SEMANAS}: ${hechas.join(', ')}. En total, ${hechas.reduce((a, b) => a + b, 0)}.` },
    pasadas.length > 0 && {
      texto: `La agenda del plan preveía ${veces(pasadas.length, 'sesión', 'sesiones')} hasta ayer: ${como('hecha')} con la sesión hecha, ${como('no pudo')} que avisó que no hacía y ${como('sin registro')} sin registro.`,
    },
    previsto && previsto.plannedDates.length === 0 && { texto: 'El plan no tiene días fijados en estas semanas: no se puede decir cuántas sesiones faltaron.' },
    ...entreno.ejercicios
      .filter((e) => e.veces >= VECES_PARA_CONTARLO)
      .slice(0, EJERCICIOS_CON_DATO)
      .map((e) => ({ texto: unEjercicio(e), grafico: sugerido('entrenamiento.carga-repeticiones-y-rir', e.id) })),
    entreno.cambios_de_ejercicio && { texto: `Hizo un ejercicio en lugar de otro: ${enLista(entreno.cambios_de_ejercicio.map((c) => `${c.que} (${veces(c.veces, 'vez', 'veces')})`))}.` },
  ]);
}

const redondo = (v, paso) => Math.round(v / paso) * paso;
const NUTRIENTES = [
  ['kcal', 50, (v) => `${enteros.format(v)} kcal`],
  ['proteinas', 5, (v) => `proteínas ${enteros.format(v)} g`],
  ['carbohidratos', 5, (v) => `carbohidratos ${enteros.format(v)} g`],
  ['grasas', 5, (v) => `grasas ${enteros.format(v)} g`],
];
/** Los días de cada nutriente con su semana, sin el de hoy, que no terminó. */
const diasCon = (proyeccion, inicio, hoy) =>
  (proyeccion?.recorded.points ?? [])
    .filter((p) => p.value !== null && p.date < hoy)
    .map((p) => ({ valor: p.value, completo: p.quality === 'COMPLETE', semana: Math.floor((Date.parse(p.date) - Date.parse(inicio)) / 86_400_000 / 7) + 1 }));
const promedioDe = (dias, paso) => (dias.length >= DIAS_PARA_PROMEDIAR ? redondo(dias.reduce((a, d) => a + d.valor, 0) / dias.length, paso) : null);
/** «2.050 kcal, proteínas 110 g…»: las calorías siempre con sus tres macros, y lo que no se sabe, dicho. */
const comidoEnPalabras = (valores) => NUTRIENTES.map(([k, , decir]) => (valores[k] === null || valores[k] === undefined ? `${k === 'kcal' ? 'calorías' : k === 'proteinas' ? 'proteínas' : k} sin dato` : decir(valores[k]))).join(', ');

/** `nutri`: lo de `nutricionDe`. `porDia`: la proyección de cada nutriente, o `null` la que no se pudo leer. */
export function datosDeNutricion(nutri, porDia, inicio, hoy) {
  const dias = Object.fromEntries(NUTRIENTES.map(([k]) => [k, diasCon(porDia[k], inicio, hoy)]));
  const promedios = (cuales) => Object.fromEntries(NUTRIENTES.map(([k, paso]) => [k, promedioDe(dias[k].filter(cuales), paso)]));
  const mitad = SEMANAS / 2;
  const [todo, antes, ahora] = [promedios(() => true), promedios((d) => d.semana <= mitad), promedios((d) => d.semana > mitad)];
  const incompletos = dias.kcal.filter((d) => !d.completo).length;
  const objetivo = nutri.objetivo_por_dia;
  const porDiaEnBe = sugerido('nutricion.indicado-y-registrado-por-dia');
  const comidas = Object.entries(nutri.comidas);
  return numerados('N', [
    { texto: `Registró algo en ${nutri.dias_con_algun_registro} de los ${nutri.dias_del_periodo} días.`, grafico: armado('Registros de comida', 'nutricion.registros') },
    todo.kcal !== null && {
      texto: `Promedio de los ${dias.kcal.length} días con cantidades: ${comidoEnPalabras(todo)}.${incompletos > 0 ? ` En ${incompletos} de esos días hay comidas sin cantidad: el total de esos días queda corto.` : ''}`,
      grafico: porDiaEnBe,
    },
    antes.kcal !== null && ahora.kcal !== null && { texto: `Semanas 1 a ${mitad}: ${comidoEnPalabras(antes)}. Semanas ${mitad + 1} a ${SEMANAS}: ${comidoEnPalabras(ahora)}.`, grafico: porDiaEnBe },
    objetivo && { texto: `Objetivo vigente por día: ${comidoEnPalabras(objetivo)}.${nutri.objetivo_desde_la_semana ? ` Rige desde la semana ${nutri.objetivo_desde_la_semana}: lo anterior no se compara con este.` : ''}`, grafico: porDiaEnBe },
    comidas.length > 0 && {
      texto: `Por comida, cuántas veces registró una opción del plan y cuántas otra cosa: ${comidas.map(([n, c]) => `${n}, ${veces(c.con_una_opcion_del_plan, 'vez', 'veces')} y ${veces(c.con_otra_cosa, 'vez', 'veces')}`).join('; ')}.${
        nutri.otras_comidas_fuera_del_plan > 0 ? ` Aparte, ${veces(nutri.otras_comidas_fuera_del_plan, 'comida', 'comidas')} fuera del plan.` : ''
      }`,
    },
    nutri.cantidades_distintas_a_las_indicadas.length > 0 && {
      texto: `Cantidades distintas a las indicadas (desde un 10 %): ${nutri.cantidades_distintas_a_las_indicadas.map((c) => `${c.alimento}, ${c.de_mas} de más y ${c.de_menos} de menos`).join('; ')}.`,
    },
  ]);
}

const GRAFICO_DE_LA_MEDIDA = {
  peso: armado('Peso', 'antropometria.peso'),
  cintura: armado('Cintura', 'antropometria.perimetro-cintura'),
  'suma de seis pliegues': armado('Suma de seis pliegues', 'antropometria.suma-6-pliegues-isak'),
};
export const datosDeMedidas = (medidas) =>
  numerados(
    'M',
    Object.entries(medidas).map(([nombre, m]) => ({
      texto: `${nombre[0].toUpperCase()}${nombre.slice(1)}: ${cambioEnPalabras(m.cambio_en_porcentaje)} en ${veces(m.en_semanas, 'semana', 'semanas')}.`,
      grafico: GRAFICO_DE_LA_MEDIDA[nombre] ?? null,
      dias: DIAS_DE_LAS_MEDIDAS,
    })),
  );

// ─── Lo que escribió el asistente ────────────────────────────────────────────

const EN_LETRAS = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const NUMERO = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/;
const valorDe = (t) => Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replaceAll('.', '').replace(',', '.') : t.replace(',', '.'));
/** Lo que se cuenta con el número, si va pegado a él: el 1 de «semana 1» no respalda un «1 vez». */
const UNIDADES = [[/^\s*%/, '%'], [/^\s*kcal(?!\p{L})/iu, 'kcal'], [/^\s*(g|gramos?)(?!\p{L})/iu, 'g'], [/^\s*(vez|veces)(?!\p{L})/iu, 'veces']];
/** Los números de un texto, también los escritos en letras hasta doce, con su unidad si es una de esas. */
export function numerosDe(texto) {
  return [...texto.matchAll(new RegExp(`${NUMERO.source}|(?<!\\p{L})(?:${Object.keys(EN_LETRAS).join('|')})(?!\\p{L})`, 'giu'))].map(({ 0: t, index }) => {
    const sigue = texto.slice(index + t.length);
    return { t, v: EN_LETRAS[t.toLowerCase()] ?? valorDe(t), unidad: UNIDADES.find(([patron]) => patron.test(sigue))?.[1] ?? null };
  });
}
const PALABRAS_QUE_NO_VAN = [
  [/debido a|a causa de|gracias a|por culpa|provoc|ocasion|(?<!\p{L})caus[aóo]/iu, 'dice que una cosa causó otra: contá las dos por separado'],
  [/mitad|(?<!\p{L})(doble|triple|tercio|tercera parte|cuarta parte|duplic|triplic)/iu, 'saca una cuenta: usá el número como está en el dato'],
  [/diagn[oó]stic|patolog|trastorno/iu, 'suena a diagnóstico'],
  [/adherencia|cumplimiento|incumpl/iu, 'habla de cumplimiento: decí qué se registró y qué no'],
];

/**
 * Cada hallazgo contra los datos que cita. Devuelve `problemas` (en palabras) o los hallazgos como los guarda BE. Los
 * gráficos salen de los datos citados: el asistente no elige ninguno por su cuenta.
 */
export function revisarHallazgos(hallazgos, datos, hoy) {
  const porCodigo = new Map(datos.map((d) => [d.codigo, d]));
  const problemas = [];
  const listos = hallazgos.map((h, n) => {
    const mal = (que) => problemas.push(`Hallazgo ${n + 1}: ${que}.`);
    const desconocidos = h.datos.filter((c) => !porCodigo.has(c));
    if (desconocidos.length > 0) mal(`cita ${desconocidos.join(', ')}, que no está en los datos de esta revisión`);
    const suyos = [...new Set(h.datos)].flatMap((c) => porCodigo.get(c) ?? []);
    const texto = `${h.titulo}\n${h.explicacion}`;
    const delDato = suyos.flatMap((d) => numerosDe(d.texto));
    // «En los dos ejercicios» cuando cita dos datos: es cuántos junta, no un número de la persona.
    const esta = (x) => delDato.some((y) => y.v === x.v && (x.unidad === null || y.unidad === x.unidad)) || (x.unidad === null && suyos.length > 1 && x.v === suyos.length);
    const sueltos = [...new Set(numerosDe(texto).filter((x) => !esta(x)).map((x) => (x.unidad ? `${x.t} ${x.unidad === 'veces' && x.v === 1 ? 'vez' : x.unidad}` : x.t)))];
    if (sueltos.length > 0) mal(`dice ${sueltos.map((t) => `«${t}»`).join(', ')}, que no está en los datos que cita. Citá el dato que lo tiene o sacá el número`);
    for (const [patron, que] of PALABRAS_QUE_NO_VAN) {
      const dicho = texto.match(patron);
      if (dicho) mal(`«${dicho[0]}» ${que}`);
    }
    const graficos = [...new Map(suyos.filter((d) => d.grafico).map((d) => [JSON.stringify(d.grafico), d.grafico])).values()];
    if (graficos.length === 0 && desconocidos.length === 0) mal('no tiene ningún gráfico, y BE pide uno para registrar: sumale un dato que lo tenga o juntalo con otro hallazgo');
    if (graficos.length > GRAFICOS_POR_HALLAZGO) mal(`junta ${graficos.length} gráficos y entran ${GRAFICOS_POR_HALLAZGO}: partilo en dos o citá menos datos`);
    return { hallazgo: h, suyos, graficos };
  });
  if (problemas.length > 0) return { problemas, findings: [] };
  const desde = (dias) => new Date(Date.parse(`${hoy}T12:00:00Z`) - (dias - 1) * 86_400_000).toISOString().slice(0, 10);
  return {
    problemas,
    findings: listos.map(({ hallazgo, suyos, graficos }) => ({
      title: hallazgo.titulo,
      explanation: hallazgo.explicacion,
      evidence: { kind: 'CHARTS', charts: graficos, period: { start: desde(Math.max(...suyos.filter((d) => d.grafico).map((d) => d.dias))), end: hoy } },
      signals: [],
    })),
  };
}

/** El cuerpo del guardado: sin decisión, que es del profesional, y con el recap como viene de entrada en BE. */
export const cuerpoDelBorrador = (findings, hoy, expectedVersion) => ({
  expectedVersion,
  period: { start: new Date(Date.parse(`${hoy}T12:00:00Z`) - (DIAS_DEL_PERIODO - 1) * 86_400_000).toISOString().slice(0, 10), end: hoy },
  report: { findings },
  decision: null,
});
