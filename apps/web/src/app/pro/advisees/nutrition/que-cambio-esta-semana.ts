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
 *   Sus notas sí se muestran. Los días se dicen enteros: «de 6 días cerrados (hoy sigue en curso)».
 * - **Una sola cifra para la misma semana (GR-VC13):** lo registrado de cada semana es la media semanal de los gráficos
 *   de Nutrición (`mediaDelTramo` de GR-12), la misma que dice el renglón del Objetivo: los días sin faltantes (cantidades en
 *   todos sus registros y ninguna comida del plan sin registro), si son 4 o más. Un subtotal no entra y se cuenta aparte;
 *   con menos de 4 días sin faltantes no hay cifra, y se dice cuántos hay. Antes era la mediana de los días sin faltantes, aunque
 *   fueran 2: daba otro número que el Objetivo para la misma semana.
 * - **Lado a lado y sin restar:** lo indicado en el plan al lado de lo registrado, y una semana al lado de la otra. Sin
 *   diferencia, sin porcentaje y sin calificar a la persona. Que dos valores se acerquen no dice que uno cause el otro.
 * - **Lo indicado:** el del día (API-PRJ-01) si el plan no deja elegir; si no, el rango indicado del día de cada macro
 *   (API-PLN-02, «Todo el día» del editor). Sin ninguno de los dos, la columna no va y una línea debajo dice por qué.
 * - **Sin datos no es cero:** lo que no tiene registro es `null` y se dice.
 * - **Lo dudoso:** la regla del dominio (`lo-dudoso.ts`), dentro de la misma media. Los límites de Nutrición los fija
 *   Dirección; mientras no estén, ningún día es dudoso y no se dice nada.
 * - Este archivo importa '@be/domain' y la media de los gráficos (`por-semana.ts`), sin React: la prueba lo carga con Node.
 */
import {
  fechaCivil,
  motivoCortoSinIndicadoDelDia,
  motivoDelDiaSinIndicado,
  numero,
  sumarDias,
  valorDeLaMetrica,
  type ContrasteDescriptivo,
  type CuerpoDelContextoResponse,
  type IndicadoDelDiaApi,
  type Ingesta,
  type Limites,
  type MacroDelRango,
  type RangosDelPlan,
  type ResultadoDeProyeccionNutricional,
} from '@be/domain';
import { cifraDelTramo, mediaDelTramo, METODO_DE_LOS_ULTIMOS_7_DIAS, type CifraDelTramo, type MediaDelTramo } from '../graficos/nutricion/por-semana';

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

// ─── Lo registrado y lo indicado, por nutriente ─────────────────────────────────────────────────────────────────────

/** Lo que mira el tablero, en este orden. La fibra queda para «Analizar». */
export const METRICAS_DEL_TABLERO = ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'] as const;
export type MetricaDelTablero = (typeof METRICAS_DEL_TABLERO)[number];

export const NOMBRE_DE_LA_METRICA: Readonly<Record<MetricaDelTablero, string>> = { ENERGY: 'Energía', PROTEIN: 'Proteínas', CARBOHYDRATE: 'Carbohidratos', FAT: 'Grasas' };

/** Lo indicado en el plan en los días de una semana (API-PRJ-01, `prescribed.planned.days`; API-PLN-02 para el rango). */
export type IndicadoDeLaSemana =
  /** El valor de los días con indicado: uno solo (`desde === hasta`) o, con días tipo distintos, de cuánto a cuánto. */
  | { readonly tipo: 'valor'; readonly desde: number; readonly hasta: number; readonly dias: number; readonly deDias: number }
  /**
   * Ningún día tiene una cifra indicada (el plan deja elegir entre opciones), pero el plan indica un rango del día para
   * el macro, en gramos: de cuánto a cuánto (un extremo en `null` es «sin límite»). Con días tipo de rangos distintos, de
   * su mínimo a su máximo; `enTodos` en `false` si algún día tipo no tiene rango.
   */
  | { readonly tipo: 'rango'; readonly min: number | null; readonly max: number | null; readonly segunElDiaTipo: boolean; readonly enTodos: boolean }
  /** Ningún día tiene indicado: el motivo del más frecuente, o `null` sin plan en esos días. */
  | { readonly tipo: 'sin-indicado'; readonly motivo: Extract<IndicadoDelDiaApi, { state: 'UNDETERMINED' }> | null };

export interface SemanaDelNutriente {
  /** La media semanal de GR-12 (`mediaDelTramo`), con cada día cerrado contado por su motivo: la misma del Objetivo. */
  readonly media: MediaDelTramo;
  readonly indicado: IndicadoDeLaSemana;
}

/** Los rangos indicados de cada versión del plan que rigió en el tablero (API-PLN-02), por su id. */
export type RangosDeLasVersiones = ReadonlyMap<string, RangosDelPlan>;

const MACRO_DEL_RANGO: Readonly<Partial<Record<MetricaDelTablero, MacroDelRango>>> = { PROTEIN: 'protein', CARBOHYDRATE: 'carbohydrate', FAT: 'fat' };

/** El rango indicado del día de un macro en las versiones del plan de esos días, o `null` si ninguna lo indica. */
function rangoIndicado(versiones: ReadonlySet<string>, metrica: MetricaDelTablero, rangos: RangosDeLasVersiones): Extract<IndicadoDeLaSemana, { tipo: 'rango' }> | null {
  const macro = MACRO_DEL_RANGO[metrica];
  if (!macro) return null;
  const limites: Limites[] = [];
  let sinRango = false;
  for (const v of versiones) {
    for (const d of rangos.get(v)?.dayTypes ?? []) {
      const l = d.day?.[macro]?.grams;
      if (l && (l.min !== null || l.max !== null)) limites.push(l);
      else sinRango = true;
    }
  }
  if (limites.length === 0) return null;
  const mins = limites.map((l) => l.min);
  const maxs = limites.map((l) => l.max);
  return {
    tipo: 'rango',
    min: mins.some((x) => x === null) ? null : Math.min(...(mins as number[])),
    max: maxs.some((x) => x === null) ? null : Math.max(...(maxs as number[])),
    segunElDiaTipo: new Set(limites.map((l) => `${l.min}:${l.max}`)).size > 1,
    enTodos: !sinRango,
  };
}

/** Las versiones del plan de los días sin una cifra indicada: de esas se leen los rangos indicados (API-PLN-02). */
export function versionesSinIndicado(metricas: ReadonlyMap<MetricaDelTablero, ResultadoDeProyeccionNutricional | null>, s: SemanasDelTablero): string[] {
  const ids = new Set<string>();
  for (const r of metricas.values())
    for (const d of r?.prescribed.planned.days ?? [])
      if (d.state === 'UNDETERMINED' && d.planVersionId && d.reason !== 'NO_ACTIVE_PLAN' && (cuentaElDia(d.date, s.esta, s.hoy) || cuentaElDia(d.date, s.anterior, s.hoy))) ids.add(d.planVersionId);
  return [...ids].sort();
}

export interface FilaDeNutriente {
  readonly metrica: MetricaDelTablero;
  readonly nombre: string;
  readonly esta: SemanaDelNutriente;
  readonly anterior: SemanaDelNutriente;
}

/** Los días de la semana que cuentan: los del tramo, sin hoy. */
const cuentaElDia = (fecha: string, t: Tramo, hoy: string): boolean => enTramo(fecha, t) && fecha !== hoy;

function indicadoDeLaSemana(dias: readonly IndicadoDelDiaApi[], t: Tramo, hoy: string, metrica: MetricaDelTablero, rangos: RangosDeLasVersiones): IndicadoDeLaSemana {
  const deLaSemana = dias.filter((d) => cuentaElDia(d.date, t, hoy));
  const valores = deLaSemana.flatMap((d) => (d.state === 'DETERMINED' ? [d.value] : []));
  if (valores.length > 0) return { tipo: 'valor', desde: Math.min(...valores), hasta: Math.max(...valores), dias: valores.length, deDias: deLaSemana.length };
  // Sin plan en ningún día de la semana: no hay motivo que dar, no hay plan.
  const sinDeterminar = deLaSemana.filter((d): d is Extract<IndicadoDelDiaApi, { state: 'UNDETERMINED' }> => d.state === 'UNDETERMINED' && d.reason !== 'NO_ACTIVE_PLAN');
  if (sinDeterminar.length === 0) return { tipo: 'sin-indicado', motivo: null };
  // Sin una cifra del día (el plan deja elegir): el rango indicado del día, si el plan lo tiene.
  const rango = rangoIndicado(new Set(sinDeterminar.flatMap((d) => (d.planVersionId ? [d.planVersionId] : []))), metrica, rangos);
  if (rango) return rango;
  const cuantas = new Map<string, number>();
  for (const d of sinDeterminar) cuantas.set(d.reason, (cuantas.get(d.reason) ?? 0) + 1);
  const masFrecuente = [...cuantas].sort((a, b) => b[1] - a[1])[0]![0];
  return { tipo: 'sin-indicado', motivo: sinDeterminar.find((d) => d.reason === masFrecuente)! };
}

function semanaDelNutriente(r: ResultadoDeProyeccionNutricional | null, metrica: MetricaDelTablero, t: Tramo, hoy: string, rangos: RangosDeLasVersiones): SemanaDelNutriente {
  return { media: mediaDelTramo(r?.recorded.points ?? [], metrica, t.desde, t.hasta, hoy), indicado: indicadoDeLaSemana(r?.prescribed.planned.days ?? [], t, hoy, metrica, rangos) };
}

/** Las filas de los nutrientes leídos, en el orden de `METRICAS_DEL_TABLERO`. Una métrica sin resultado es «sin registros». */
export function filasDeNutrientes(metricas: ReadonlyMap<MetricaDelTablero, ResultadoDeProyeccionNutricional | null>, s: SemanasDelTablero, rangos: RangosDeLasVersiones = new Map()): FilaDeNutriente[] {
  return METRICAS_DEL_TABLERO.filter((m) => metricas.has(m)).map((m) => {
    const r = metricas.get(m) ?? null;
    return { metrica: m, nombre: NOMBRE_DE_LA_METRICA[m], esta: semanaDelNutriente(r, m, s.esta, s.hoy, rangos), anterior: semanaDelNutriente(r, m, s.anterior, s.hoy, rangos) };
  });
}

const enDias = (n: number): string => (n === 1 ? '1 día' : `${numero(n)} días`);

/**
 * Lo registrado de una semana: la cifra y de qué días sale, con las palabras del renglón del Objetivo (`cifraDelTramo`).
 * «1.728 kcal» · «media de 5 días sin faltantes» · «de 7 días; quedan afuera 2 con comidas del plan sin registro».
 */
export function textoDeLaSemana(s: SemanaDelNutriente, m: MetricaDelTablero): CifraDelTramo {
  return cifraDelTramo(s.media, m);
}

/** Un límite en gramos o kcal, sin la unidad: «1.800», «120». */
const sinUnidad = (v: number, m: MetricaDelTablero): string => valorDeLaMetrica(v, m).replace(/ (kcal|g)$/, '');

/** Lo indicado de una semana: «2.000 kcal por día», «1.800 a 2.200 kcal según el día», «120 a 140 g por día», o por qué no hay. */
export function textoDelIndicado(i: IndicadoDeLaSemana, m: MetricaDelTablero): { readonly dato: string; readonly detalle: string | null } {
  if (i.tipo === 'sin-indicado') return { dato: '—', detalle: i.motivo ? motivoCortoSinIndicadoDelDia(i.motivo) : 'sin plan en esos días' };
  if (i.tipo === 'rango') {
    // Los gramos del rango, como los escribió el profesional en «Todo el día» («120 a 140 g», sin un «,0» de más).
    const g = (v: number): string => `${numero(v, 1)} g`;
    const dato = i.min !== null && i.max !== null ? (i.min === i.max ? `${g(i.min)} por día` : `${numero(i.min, 1)} a ${g(i.max)} por día`) : i.min !== null ? `desde ${g(i.min)} por día` : `hasta ${g(i.max as number)} por día`;
    const detalle = [C_RANGO.rango, ...(i.segunElDiaTipo ? [C_RANGO.segunElDiaTipo] : []), ...(!i.enTodos ? [C_RANGO.noEnTodos] : [])].join(', ');
    return { dato, detalle };
  }
  const dato = i.desde === i.hasta ? `${valorDeLaMetrica(i.desde, m)} por día` : `${sinUnidad(i.desde, m)} a ${valorDeLaMetrica(i.hasta, m)} según el día`;
  return { dato, detalle: i.dias < i.deDias ? `en ${i.dias} de ${enDias(i.deDias)}` : null };
}

const C_RANGO = { rango: 'rango indicado del día', segunElDiaTipo: 'según el día tipo', noEnTodos: 'no en todos los días tipo' } as const;

/** Si lo indicado cambió de una semana a la otra (otra versión del plan): entonces se dice el de la anterior en su celda. */
export function cambioElIndicado(f: FilaDeNutriente): boolean {
  const a = f.esta.indicado;
  const b = f.anterior.indicado;
  if (a.tipo !== b.tipo) return b.tipo !== 'sin-indicado';
  if (a.tipo === 'valor' && b.tipo === 'valor') return a.desde !== b.desde || a.hasta !== b.hasta;
  if (a.tipo === 'rango' && b.tipo === 'rango') return a.min !== b.min || a.max !== b.max;
  return false;
}

/** Si alguna fila tiene algo indicado (una cifra o un rango): si ninguna, la columna «Indicado en el plan» no va. */
export const hayIndicadoEnLaTabla = (filas: readonly FilaDeNutriente[]): boolean => filas.some((f) => f.esta.indicado.tipo !== 'sin-indicado' || f.anterior.indicado.tipo !== 'sin-indicado');

/**
 * Sin la columna, la línea debajo de la tabla que dice por qué, en palabras de profesional: el motivo más frecuente de
 * los últimos 7 días (o de los anteriores), y si se sabe que el plan no tiene un rango indicado del día.
 */
export function porQueNoHayIndicado(filas: readonly FilaDeNutriente[], rangosLeidos: boolean): string {
  const motivo = filas.flatMap((f) => [f.esta.indicado, f.anterior.indicado]).find((i): i is Extract<IndicadoDeLaSemana, { tipo: 'sin-indicado' }> => i.tipo === 'sin-indicado' && i.motivo !== null)?.motivo ?? null;
  const S = COPY_QUE_CAMBIO_EN_NUTRICION.sinIndicado;
  if (!motivo) return S.sinPlan;
  if (motivo.reason === 'SEVERAL_OPTIONS') return `${S.variasOpciones}${rangosLeidos ? ` ${S.sinRango}` : ''} ${S.verPlan}`;
  return `${S.otroMotivo(motivoDelDiaSinIndicado(motivo))} ${S.verPlan}`;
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

/** La media de proteína de cada semana dividida por el peso de esa semana; sin peso o sin media, `null`. */
export function proteinaPorKilo(fila: FilaDeNutriente | undefined, pesos: readonly PesoDeLaToma[], s: SemanasDelTablero): { readonly esta: ProteinaPorKilo; readonly anterior: ProteinaPorKilo } | null {
  if (!fila || fila.metrica !== 'PROTEIN' || pesos.length === 0) return null;
  const de = (semana: SemanaDelNutriente, t: Tramo): ProteinaPorKilo => {
    const peso = pesoDeLaSemana(pesos, t);
    return { valor: peso && semana.media.valor !== null ? semana.media.valor / peso.kg : null, peso };
  };
  return { esta: de(fila.esta, s.esta), anterior: de(fila.anterior, s.anterior) };
}

/** «1,6 g/kg» y «con 78 kg del 10/11»; sin media de proteínas, «Sin media», como su fila. `diaYMes` lo pone la pantalla. */
export function textoDeLaProteinaPorKilo(p: ProteinaPorKilo, diaYMes: (fecha: string) => string): { readonly dato: string; readonly detalle: string } {
  if (!p.peso) return { dato: '—', detalle: 'sin una toma de peso hasta esa semana' };
  const conPeso = `con ${numero(p.peso.kg, 1)} kg del ${diaYMes(p.peso.fecha)}`;
  return { dato: p.valor === null ? 'Sin media' : `${numero(p.valor, 1)} g/kg`, detalle: conPeso };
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

/**
 * «5 con una opción del plan · 1 diferente · 1 sin registro» y de cuántos días; sin días indicados, «no indicada». Con
 * `conHoy` (la semana de hoy), los días son los cerrados y se dice: «de 6 días cerrados (hoy sigue en curso)», con las
 * mismas palabras que la cifra de los nutrientes.
 */
export function textoDeLaComida(c: CuentaDeLaComida, conHoy = false): { readonly dato: string; readonly detalle: string | null } {
  if (c.dias === 0) return { dato: 'no indicada', detalle: null };
  const partes = [
    ...(c.conOpcion > 0 ? [`${numero(c.conOpcion)} con una opción del plan`] : []),
    ...(c.diferente > 0 ? [`${numero(c.diferente)} ${c.diferente === 1 ? 'comida diferente' : 'comidas diferentes'}`] : []),
    ...(c.sinRegistro > 0 ? [`${numero(c.sinRegistro)} sin registro`] : []),
  ];
  return { dato: partes.join(' · '), detalle: conHoy ? `de ${c.dias === 1 ? '1 día cerrado' : `${numero(c.dias)} días cerrados`} (hoy sigue en curso)` : `de ${enDias(c.dias)}` };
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
  queEs: 'Lo registrado en los últimos 7 días frente a los 7 anteriores, con lo indicado en el plan al lado cuando el plan lo indica por día. Hoy sigue en curso: no entra en las cuentas.',
  comoSeLee: 'Cómo se lee el tablero',
  /** El mismo texto que el renglón «Registrado, últimos 7 días» del Objetivo: la misma media. */
  metodo: METODO_DE_LOS_ULTIMOS_7_DIAS,
  ladoALado: 'Lo indicado y lo registrado van lado a lado, sin restarse. Que se acerquen o se alejen no dice que una cosa cause la otra.',
  sinIndicado: {
    variasOpciones: 'Sin «Indicado en el plan» al lado: las comidas del plan tienen varias opciones, y lo que suma el día depende de la que se elija en cada una; BE no elige entre ellas ni las suma.',
    sinRango: 'El plan tampoco tiene un rango indicado del día.',
    otroMotivo: (motivo: string) => `Sin «Indicado en el plan» al lado: en estos días el plan no tiene una cifra del día (${motivo}).`,
    sinPlan: 'Sin «Indicado en el plan» al lado: en estos 14 días no regía un plan.',
    verPlan: 'Lo de cada opción está en «Plan».',
  },
  porKilo: 'Los gramos de proteína por kilo usan el peso medido de la última toma hasta esa semana, nunca uno posterior.',
  nutriente: 'Nutriente',
  indicado: 'Indicado en el plan',
  estaSemana: 'Últimos 7 días',
  anterior: 'Los 7 anteriores',
  proteinaPorKilo: 'Proteínas por kilo',
  indicadoEntonces: (texto: string) => `indicado entonces: ${texto}`,
  tablaDeNutrientes: 'Lo registrado por día, en media de los días sin faltantes, frente a lo indicado en el plan',
  tablaDeNutrientesSinIndicado: 'Lo registrado por día, en media de los días sin faltantes, en los últimos 7 días y los 7 anteriores',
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
