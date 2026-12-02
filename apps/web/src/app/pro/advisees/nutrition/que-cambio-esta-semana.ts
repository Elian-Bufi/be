/**
 * «Qué cambió esta semana» en el Resumen de Nutrición (auditoría de profundidad, propuesta del tablero de Nutrición), con
 * el molde del tablero por ejercicio de Entrenamiento: los últimos 7 días frente a los 7 anteriores, lado a lado. Acá
 * está solo la aritmética, sin React ni red, para probarla con sus bordes (`apps/web/test/que-cambio-esta-semana.test.mjs`).
 * Lo dibuja `tablero-de-nutricion.tsx`.
 *
 * Reglas que valen para todo el archivo:
 * - **El día es el civil de la persona** (`localDate` del registro, `date` del punto y del contraste, que la API calcula
 *   en su zona). Nunca se corta el instante en UTC: una cena de las 23:30 en Argentina ya es del día siguiente en UTC.
 * - **Hoy no entra en las cuentas:** sigue en curso (todavía se puede registrar), como en «Registros, últimos 7 días».
 *   Sus notas sí se muestran.
 * - **La mediana, solo de días con registros completos** (la calidad `COMPLETE` de API-PRJ-01: cada registro con sus
 *   cantidades y ninguna comida del plan sin registro). Un día con subtotal no entra y se cuenta aparte; nunca se lo
 *   completa. Con un extremo, la media se corre y la mediana no (Dirección, 18/11).
 * - **Lado a lado y sin restar:** lo indicado en el plan al lado de lo registrado, y una semana al lado de la otra. Sin
 *   diferencia, sin porcentaje y sin calificar a la persona. Que dos valores se acerquen no dice que uno cause el otro.
 * - **Sin datos no es cero:** lo que no tiene registro es `null` y se dice.
 * - **Lo dudoso:** la regla del dominio (`lo-dudoso.ts`). Los límites de Nutrición los fija Dirección; mientras no estén,
 *   ningún día es dudoso y no se dice nada.
 * - Este archivo solo importa '@be/domain': la prueba lo carga tal cual con Node.
 */
import {
  esDiaDeNutricionDudoso,
  fechaCivil,
  motivoCortoSinIndicadoDelDia,
  numero,
  sumarDias,
  valorDeLaMetrica,
  type ContrasteDescriptivo,
  type CuerpoDelContextoResponse,
  type IndicadoDelDiaApi,
  type Ingesta,
  type ResultadoDeProyeccionNutricional,
} from '@be/domain';

/** Un tramo de días civiles, los dos extremos incluidos. */
export interface Tramo {
  readonly desde: string;
  readonly hasta: string;
}

const enTramo = (fecha: string, t: Tramo): boolean => fecha >= t.desde && fecha <= t.hasta;

/** Los días que lee el tablero: de hoy menos 13 a hoy. */
export const DIAS_DEL_TABLERO = 14;

export interface SemanasDelTablero {
  readonly hoy: string;
  /** Los últimos 7 días: de hoy menos 6 a hoy (hoy no entra en las cuentas). */
  readonly esta: Tramo;
  /** Los 7 anteriores: de hoy menos 13 a hoy menos 7. */
  readonly anterior: Tramo;
}

/** Las dos semanas del tablero, las mismas que «Los últimos 7 días» del Resumen y la anterior. */
export function semanasDelTablero(hoy: string): SemanasDelTablero {
  return { hoy, esta: { desde: sumarDias(hoy, -6), hasta: hoy }, anterior: { desde: sumarDias(hoy, -13), hasta: sumarDias(hoy, -7) } };
}

/** La mediana: con un día de cumpleaños en la semana, la media se corre y la mediana no. */
export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

// ─── Lo registrado y lo indicado, por nutriente ─────────────────────────────────────────────────────────────────────

/** Lo que mira el tablero, en este orden. La fibra queda para «Analizar». */
export const METRICAS_DEL_TABLERO = ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'] as const;
export type MetricaDelTablero = (typeof METRICAS_DEL_TABLERO)[number];

export const NOMBRE_DE_LA_METRICA: Readonly<Record<MetricaDelTablero, string>> = { ENERGY: 'Energía', PROTEIN: 'Proteínas', CARBOHYDRATE: 'Carbohidratos', FAT: 'Grasas' };

/** Lo indicado en el plan en los días de una semana (API-PRJ-01, `prescribed.planned.days`). */
export type IndicadoDeLaSemana =
  /** El valor de los días con indicado: uno solo (`desde === hasta`) o, con días tipo distintos, de cuánto a cuánto. */
  | { readonly tipo: 'valor'; readonly desde: number; readonly hasta: number; readonly dias: number; readonly deDias: number }
  /** Ningún día tiene indicado: el motivo del más frecuente, o `null` sin plan en esos días. */
  | { readonly tipo: 'sin-indicado'; readonly motivo: Extract<IndicadoDelDiaApi, { state: 'UNDETERMINED' }> | null };

export interface SemanaDelNutriente {
  /** La mediana diaria de los días con registros completos; `null` sin ninguno. */
  readonly mediana: number | null;
  readonly diasCompletos: number;
  /** Días con un subtotal de lo registrado (falta una cantidad o una comida del plan): no entran en la mediana. */
  readonly diasConSubtotal: number;
  /** Días con registros, pero sin ningún valor conocido de este nutriente. */
  readonly diasSinValor: number;
  /** Días fuera de lo creíble (`esDiaDeNutricionDudoso`): sin límites declarados, siempre 0. */
  readonly dudosos: number;
  readonly indicado: IndicadoDeLaSemana;
}

export interface FilaDeNutriente {
  readonly metrica: MetricaDelTablero;
  readonly nombre: string;
  readonly esta: SemanaDelNutriente;
  readonly anterior: SemanaDelNutriente;
}

/** Los días de la semana que cuentan: los del tramo, sin hoy. */
const cuentaElDia = (fecha: string, t: Tramo, hoy: string): boolean => enTramo(fecha, t) && fecha !== hoy;

function indicadoDeLaSemana(dias: readonly IndicadoDelDiaApi[], t: Tramo, hoy: string): IndicadoDeLaSemana {
  const deLaSemana = dias.filter((d) => cuentaElDia(d.date, t, hoy));
  const valores = deLaSemana.flatMap((d) => (d.state === 'DETERMINED' ? [d.value] : []));
  if (valores.length > 0) return { tipo: 'valor', desde: Math.min(...valores), hasta: Math.max(...valores), dias: valores.length, deDias: deLaSemana.length };
  // Sin plan en ningún día de la semana: no hay motivo que dar, no hay plan.
  const sinDeterminar = deLaSemana.filter((d): d is Extract<IndicadoDelDiaApi, { state: 'UNDETERMINED' }> => d.state === 'UNDETERMINED' && d.reason !== 'NO_ACTIVE_PLAN');
  if (sinDeterminar.length === 0) return { tipo: 'sin-indicado', motivo: null };
  const cuantas = new Map<string, number>();
  for (const d of sinDeterminar) cuantas.set(d.reason, (cuantas.get(d.reason) ?? 0) + 1);
  const masFrecuente = [...cuantas].sort((a, b) => b[1] - a[1])[0]![0];
  return { tipo: 'sin-indicado', motivo: sinDeterminar.find((d) => d.reason === masFrecuente)! };
}

function semanaDelNutriente(r: ResultadoDeProyeccionNutricional | null, metrica: MetricaDelTablero, t: Tramo, hoy: string): SemanaDelNutriente {
  const puntos = (r?.recorded.points ?? []).filter((p) => p.dateEnd === null && cuentaElDia(p.date, t, hoy) && !p.partialBucket);
  const completos: number[] = [];
  let diasConSubtotal = 0;
  let diasSinValor = 0;
  let dudosos = 0;
  for (const p of puntos) {
    if (p.value === null) diasSinValor += 1;
    else if (metrica === 'ENERGY' && esDiaDeNutricionDudoso(p.value)) dudosos += 1;
    else if (p.quality === 'COMPLETE') completos.push(p.value);
    else diasConSubtotal += 1;
  }
  return { mediana: mediana(completos), diasCompletos: completos.length, diasConSubtotal, diasSinValor, dudosos, indicado: indicadoDeLaSemana(r?.prescribed.planned.days ?? [], t, hoy) };
}

/** Las filas de los nutrientes leídos, en el orden de `METRICAS_DEL_TABLERO`. Una métrica sin resultado es «sin registros». */
export function filasDeNutrientes(metricas: ReadonlyMap<MetricaDelTablero, ResultadoDeProyeccionNutricional | null>, s: SemanasDelTablero): FilaDeNutriente[] {
  return METRICAS_DEL_TABLERO.filter((m) => metricas.has(m)).map((m) => {
    const r = metricas.get(m) ?? null;
    return { metrica: m, nombre: NOMBRE_DE_LA_METRICA[m], esta: semanaDelNutriente(r, m, s.esta, s.hoy), anterior: semanaDelNutriente(r, m, s.anterior, s.hoy) };
  });
}

const enDias = (n: number): string => (n === 1 ? '1 día' : `${numero(n)} días`);

/** Lo registrado de una semana, en dos renglones: el número y de dónde sale («mediana de 5 días completos · 1 con subtotal, no entra»). */
export function textoDeLaSemana(s: SemanaDelNutriente, m: MetricaDelTablero): { readonly dato: string; readonly detalle: string } {
  const conRegistros = s.diasCompletos + s.diasConSubtotal + s.diasSinValor + s.dudosos;
  if (conRegistros === 0) return { dato: '—', detalle: 'sin registros' };
  const partes = [
    s.diasCompletos === 0 ? 'ningún día completo' : `mediana de ${s.diasCompletos === 1 ? '1 día completo' : `${numero(s.diasCompletos)} días completos`}`,
    ...(s.diasConSubtotal > 0 ? [`${enDias(s.diasConSubtotal)} con subtotal, no ${s.diasConSubtotal === 1 ? 'entra' : 'entran'}`] : []),
    ...(s.diasSinValor > 0 ? [`${enDias(s.diasSinValor)} sin el dato`] : []),
  ];
  return { dato: s.mediana === null ? '—' : valorDeLaMetrica(s.mediana, m), detalle: partes.join(' · ') };
}

/** Lo indicado de una semana: «2.000 kcal por día», «1.800 a 2.200 kcal según el día», o por qué no hay. */
export function textoDelIndicado(i: IndicadoDeLaSemana, m: MetricaDelTablero): { readonly dato: string; readonly detalle: string | null } {
  if (i.tipo === 'sin-indicado') return { dato: '—', detalle: i.motivo ? motivoCortoSinIndicadoDelDia(i.motivo) : 'sin plan en esos días' };
  const dato = i.desde === i.hasta ? `${valorDeLaMetrica(i.desde, m)} por día` : `${valorDeLaMetrica(i.desde, m).replace(/ (kcal|g)$/, '')} a ${valorDeLaMetrica(i.hasta, m)} según el día`;
  return { dato, detalle: i.dias < i.deDias ? `en ${i.dias} de ${enDias(i.deDias)}` : null };
}

/** Si lo indicado cambió de una semana a la otra (otra versión del plan): entonces se dice el de la anterior en su celda. */
export function cambioElIndicado(f: FilaDeNutriente): boolean {
  const a = f.esta.indicado;
  const b = f.anterior.indicado;
  if (a.tipo !== b.tipo) return b.tipo === 'valor';
  return a.tipo === 'valor' && b.tipo === 'valor' && (a.desde !== b.desde || a.hasta !== b.hasta);
}

// ─── Los gramos de proteína por kilo ────────────────────────────────────────────────────────────────────────────────

/** Un peso medido en una toma, en kg, con su día civil. */
export interface PesoDeLaToma {
  readonly kg: number;
  readonly fecha: string;
}

/**
 * Los pesos de la última toma y de la anterior que lee «Última toma» (API-CTX-02), sin pedir nada más. Solo con el área de
 * Antropometría propia (lo que la persona comparte como resumen se ve donde lo comparte, no en una cuenta: 08 §12.2,
 * DL-176) y solo el peso medido en kg (GR-T43): uno informado por la persona o en otra unidad no se usa.
 */
export function pesosDeLasTomas(cuerpo: CuerpoDelContextoResponse['data'] | null, zona: string): PesoDeLaToma[] {
  if (!cuerpo || cuerpo.access !== 'OWN_AREA') return [];
  const peso = cuerpo.metrics.find((m) => m.metricCode === 'peso');
  if (!peso) return [];
  const pesos: PesoDeLaToma[] = [];
  for (const [valor, toma] of [
    [peso.previous, cuerpo.previous],
    [peso.latest, cuerpo.latest],
  ] as const) {
    if (valor && toma && valor.dataClass === 'MEASURED' && valor.unit === 'kg' && Number.isFinite(valor.value) && valor.value > 0) pesos.push({ kg: valor.value, fecha: fechaCivil(toma.occurredAt, zona) });
  }
  return pesos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** El peso de una semana: el de la última toma en su último día o antes. Una semana pasada no usa un peso posterior (GR-13). */
export function pesoDeLaSemana(pesos: readonly PesoDeLaToma[], t: Tramo): PesoDeLaToma | null {
  let elegido: PesoDeLaToma | null = null;
  for (const p of pesos) if (p.fecha <= t.hasta) elegido = p;
  return elegido;
}

export interface ProteinaPorKilo {
  readonly valor: number | null;
  readonly peso: PesoDeLaToma | null;
}

/** La mediana de proteína de cada semana dividida por el peso de esa semana; sin peso o sin mediana, `null`. */
export function proteinaPorKilo(fila: FilaDeNutriente | undefined, pesos: readonly PesoDeLaToma[], s: SemanasDelTablero): { readonly esta: ProteinaPorKilo; readonly anterior: ProteinaPorKilo } | null {
  if (!fila || fila.metrica !== 'PROTEIN' || pesos.length === 0) return null;
  const de = (semana: SemanaDelNutriente, t: Tramo): ProteinaPorKilo => {
    const peso = pesoDeLaSemana(pesos, t);
    return { valor: peso && semana.mediana !== null ? semana.mediana / peso.kg : null, peso };
  };
  return { esta: de(fila.esta, s.esta), anterior: de(fila.anterior, s.anterior) };
}

/** «1,6 g/kg» y «con 78 kg del 10/11»; sin valor, por qué. `diaYMes` lo pone la pantalla (la fecha corta de BE). */
export function textoDeLaProteinaPorKilo(p: ProteinaPorKilo, diaYMes: (fecha: string) => string): { readonly dato: string; readonly detalle: string } {
  if (!p.peso) return { dato: '—', detalle: 'sin una toma de peso hasta esa semana' };
  const conPeso = `con ${numero(p.peso.kg, 1)} kg del ${diaYMes(p.peso.fecha)}`;
  return { dato: p.valor === null ? '—' : `${numero(p.valor, 1)} g/kg`, detalle: conPeso };
}

// ─── Las comidas del plan ───────────────────────────────────────────────────────────────────────────────────────────

export interface CuentaDeLaComida {
  /** Los días en que el plan indicaba esa comida (y se pueden conocer). */
  readonly dias: number;
  readonly conOpcion: number;
  /** Con una comida diferente registrada en su lugar (DL-121): «otra cosa». */
  readonly diferente: number;
  readonly sinRegistro: number;
}

export interface ComidaDelTablero {
  readonly nombre: string;
  readonly esta: CuentaDeLaComida;
  readonly anterior: CuentaDeLaComida;
}

export interface ComidasDelTablero {
  readonly comidas: readonly ComidaDelTablero[];
  /** Días en que no se pueden conocer las comidas del plan (sin plan, o varios días tipo sin un registro que diga cuál). */
  readonly sinConocer: { readonly esta: number; readonly anterior: number };
}

const VACIA: CuentaDeLaComida = { dias: 0, conOpcion: 0, diferente: 0, sinRegistro: 0 };

/**
 * Cada comida del plan, por su nombre (con dos versiones del plan, el «Almuerzo» de las dos es el mismo renglón), con
 * cuántos días se registró una opción del plan, una comida diferente o nada. Sale del contraste de API-NUT-17, el mismo de
 * «Registros» y de «Registros, últimos 7 días» (`comidasDelPlanDelDia`): las tres pantallas cuentan igual. En el orden del
 * plan; las comidas que solo indicaba una semana tienen la otra vacía.
 */
export function comidasDelTablero(diasDelContraste: ContrasteDescriptivo['days'], s: SemanasDelTablero): ComidasDelTablero {
  const orden: string[] = [];
  const cuentas = new Map<string, { esta: CuentaDeLaComida; anterior: CuentaDeLaComida }>();
  const sinConocer = { esta: 0, anterior: 0 };
  for (const d of [...diasDelContraste].sort((a, b) => a.date.localeCompare(b.date))) {
    const semana = cuentaElDia(d.date, s.esta, s.hoy) ? 'esta' : cuentaElDia(d.date, s.anterior, s.hoy) ? 'anterior' : null;
    if (!semana) continue;
    // Sin comidas que conocer: sin plan (no hay nada que contar) o varios días tipo sin un registro que diga cuál.
    if (d.meals.length === 0) {
      if (d.planId) sinConocer[semana] += 1;
      continue;
    }
    for (const m of d.meals) {
      const nombre = m.label.trim() || 'Comida sin nombre';
      if (!cuentas.has(nombre)) {
        orden.push(nombre);
        cuentas.set(nombre, { esta: VACIA, anterior: VACIA });
      }
      const c = cuentas.get(nombre)!;
      const antes = c[semana];
      c[semana] = {
        dias: antes.dias + 1,
        conOpcion: antes.conOpcion + (m.state === 'REGISTERED' ? 1 : 0),
        diferente: antes.diferente + (m.state !== 'REGISTERED' && m.differentMealExecutionIds.length > 0 ? 1 : 0),
        sinRegistro: antes.sinRegistro + (m.state !== 'REGISTERED' && m.differentMealExecutionIds.length === 0 ? 1 : 0),
      };
    }
  }
  return { comidas: orden.map((nombre) => ({ nombre, ...cuentas.get(nombre)! })), sinConocer };
}

/** «5 con una opción del plan · 1 diferente · 1 sin registro»; sin días indicados, «no indicada». */
export function textoDeLaComida(c: CuentaDeLaComida): { readonly dato: string; readonly detalle: string | null } {
  if (c.dias === 0) return { dato: 'no indicada', detalle: null };
  const partes = [
    ...(c.conOpcion > 0 ? [`${numero(c.conOpcion)} con una opción del plan`] : []),
    ...(c.diferente > 0 ? [`${numero(c.diferente)} ${c.diferente === 1 ? 'comida diferente' : 'comidas diferentes'}`] : []),
    ...(c.sinRegistro > 0 ? [`${numero(c.sinRegistro)} sin registro`] : []),
  ];
  return { dato: partes.join(' · '), detalle: `de ${enDias(c.dias)}` };
}

// ─── Lo que contó la persona ────────────────────────────────────────────────────────────────────────────────────────

/** Cuántas notas muestra el Resumen; las demás están en Registros. */
export const NOTAS_DEL_TABLERO = 4;

export interface NotaDeLaComida {
  readonly clave: string;
  /** El día civil del registro (nunca el del instante en UTC). */
  readonly fecha: string;
  /** La comida del plan en la que se registró, si se sabe. */
  readonly comida: string | null;
  /** `nota`: la observación que escribió con una opción del plan; `diferente`: lo que contó de una comida diferente. */
  readonly tipo: 'nota' | 'diferente';
  readonly texto: string;
}

/**
 * Lo que la persona escribió al registrar en los últimos 14 días, de lo más nuevo a lo más viejo: la observación de una
 * opción del plan y la descripción de una comida diferente. BE no interpreta lo que dicen: se muestran tal cual.
 */
export function loQueConto(ingestas: readonly Ingesta[], diasDelContraste: ContrasteDescriptivo['days'], periodo: Tramo, cuantas: number = NOTAS_DEL_TABLERO): { readonly notas: readonly NotaDeLaComida[]; readonly mas: number } {
  const comidaDe = (x: Ingesta): string | null => {
    const dia = diasDelContraste.find((d) => d.date === x.localDate);
    const m = dia?.meals.find((c) => (x.origin === 'PRESCRIBED' ? c.mealId === x.mealId : c.differentMealExecutionIds.includes(x.executionId)));
    return m ? m.label.trim() || null : null;
  };
  const todas = ingestas
    .filter((x) => enTramo(x.localDate, periodo))
    .flatMap((x): (NotaDeLaComida & { readonly en: string })[] => {
      const texto = (x.origin === 'PRESCRIBED' ? x.observation : (x.description ?? x.observation))?.trim();
      if (!texto) return [];
      return [{ clave: x.executionId, fecha: x.localDate, comida: comidaDe(x), tipo: x.origin === 'PRESCRIBED' ? 'nota' : 'diferente', texto, en: x.occurredAt }];
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.en.localeCompare(a.en));
  return { notas: todas.slice(0, cuantas).map(({ en: _en, ...n }) => n), mas: Math.max(0, todas.length - cuantas) };
}

/** Si hay algo registrado en el período: sin nada, el tablero lo dice en una frase y no dibuja tablas vacías. */
export function hayRegistros(diasDelContraste: ContrasteDescriptivo['days'], ingestas: readonly Ingesta[], periodo: Tramo): boolean {
  return ingestas.some((x) => enTramo(x.localDate, periodo)) || diasDelContraste.some((d) => enTramo(d.date, periodo) && d.dataState === 'HAS_DATA');
}

/** Los textos del tablero, en un solo lugar: los revisan las guardias de Nutrición. */
export const COPY_QUE_CAMBIO_EN_NUTRICION = {
  titulo: 'Qué cambió esta semana',
  queEs: 'Lo registrado en los últimos 7 días frente a los 7 anteriores, con lo indicado en el plan al lado. Hoy sigue en curso: no entra en las cuentas.',
  comoSeLee: 'Cómo se lee el tablero',
  metodo:
    'Cada número es la mediana diaria de los días con registros completos: cada registro con sus cantidades y ninguna comida del plan sin registro. Un día con subtotal no entra y se cuenta aparte.',
  ladoALado: 'Lo indicado y lo registrado van lado a lado, sin restarse. Que se acerquen o se alejen no dice que una cosa cause la otra.',
  porKilo: 'Los gramos de proteína por kilo usan el peso medido de la última toma hasta esa semana, nunca uno posterior.',
  nutriente: 'Nutriente',
  indicado: 'Indicado en el plan',
  estaSemana: 'Últimos 7 días',
  anterior: 'Los 7 anteriores',
  proteinaPorKilo: 'Proteínas por kilo',
  indicadoEntonces: (texto: string) => `indicado entonces: ${texto}`,
  tablaDeNutrientes: 'Lo registrado por día, en mediana, frente a lo indicado en el plan',
  comidas: 'Cada comida del plan',
  comidasQueEs: 'Cuántos días se registró una opción del plan, una comida diferente o nada, en cada comida que indicaba el plan.',
  comida: 'Comida',
  tablaDeComidas: 'Cada comida del plan: con una opción del plan, con una comida diferente o sin registro',
  sinComidas: 'Sin comidas del plan para contar: en estos 14 días no regía un plan con sus comidas.',
  sinConocer: (n: number) => (n === 1 ? '1 día sin saber qué comidas indicaba el plan: tiene más de un día tipo y ningún registro de ese día dice cuál.' : `${n} días sin saber qué comidas indicaba el plan: tiene más de un día tipo y ningún registro de esos días dice cuál.`),
  loQueConto: 'Lo que contó',
  loQueContoQueEs: 'Lo que escribió la persona al registrar, tal cual: sus notas y lo que contó de una comida diferente.',
  sinNotas: 'No dejó notas en estos 14 días. Las escribe en la app al registrar una comida.',
  comidaDiferente: 'comida diferente',
  masNotas: (n: number) => (n === 1 ? 'Hay 1 más en «Registros».' : `Hay ${n} más en «Registros».`),
  verRegistros: 'Ver registros',
  sinRegistros: 'Sin registros de comida en los últimos 14 días. La persona registra desde la app; lo registrado aparece acá y en «Registros».',
  leyendo: 'Leyendo lo registrado de los últimos 14 días…',
  noSeLeyo: 'No pudimos leer lo registrado de los últimos 14 días: no quiere decir que no haya.',
  noSeLeyoElContexto: 'No pudimos leer los registros de los últimos 14 días: el aviso de arriba los vuelve a pedir.',
  reintentar: 'Reintentar',
} as const;
