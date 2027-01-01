/**
 * Cómo se lee una plantilla de comidas en la versión nueva, sin React (`test/nuevo-comidas.test.mjs`).
 *
 * Una plantilla y el plan de una persona llegan con formas distintas. Acá pasan a la misma —días, comidas y las opciones de
 * cada una, con lo que aporta cada opción— y de esa salen la tapa, el día que se arma eligiendo y la comparación.
 * - **La cuenta es la de BE** (`rangos.ts`, la misma del editor del plan): una comida va de la opción que menos aporta a la
 *   que más, y el día suma lo menos y lo más de cada comida. Dos opciones de una misma comida nunca se suman.
 * - **Lo que falta no es cero.** Una plantilla guardada sin cantidades no tiene calorías que mostrar: se dice eso, y se
 *   muestra lo que sí tiene.
 * - **El promedio es el de todos los días posibles,** una opción de cada comida. Sale de promediar cada comida: no hace falta
 *   armar las combinaciones, que pueden ser millones.
 */
import {
  composicionDeLosMacros,
  enumerarZonas,
  indicadoDelItem,
  medidaElegidaEnPalabras,
  mediaExacta,
  numero,
  nutrienteParaMostrar,
  sumaExacta,
  type ComposicionParaCalcular,
  type EstimacionDeLasOpcionesResponse,
  type GrupoDeAlimento,
  type MedidaCasera,
  type PlantillaNutricional,
  type VersionDePlan,
} from '@be/domain';
import { nombreDeLaComida, nombreDelDiaTipo, NUTRIENTES_DEL_RANGO, rangoDelDia, rangoDeLaComida, rangoEnTexto, totalDeLaOpcion, type Composiciones, type NutrienteDelRango, type PorQueFalta, type QueFalta, type Rango, type RangoPorNutriente, type TotalDeLaOpcion } from '../../../pro/advisees/nutrition/rangos';

export { NUTRIENTES_DEL_RANGO as NUTRIENTES, type NutrienteDelRango as Nutriente } from '../../../pro/advisees/nutrition/rangos';
type Nutriente = NutrienteDelRango;

// ─── Lo leído ─────────────────────────────────────────────────────────────────────────────────

/** Un valor por nutriente: el exacto, en decimal con punto; `null` si algo lo impide. */
export type Exactos = Readonly<Record<Nutriente, string | null>>;

export interface AlimentoLeido {
  readonly clave: string;
  readonly nombre: string;
  /** «80 g», «1 taza (240 ml)»; `null` si no se indicó. */
  readonly cantidad: string | null;
  /** «cocido», «tal como se adquiere». */
  readonly preparacion: string | null;
  readonly nota: string | null;
  /** Su grupo, para reconocerlo por el dibujo; `null` si no se sabe. */
  readonly grupo: GrupoDeAlimento | null;
  /** Lo que conviene saber de él antes de usarla: ya no está en tu catálogo, o se retiró. */
  readonly aviso: 'ya-no-esta' | 'retirado' | null;
}

export interface OpcionLeida {
  /** Única en todo lo leído: `d0-c1-o2`. */
  readonly clave: string;
  readonly nombre: string;
  readonly alimentos: readonly AlimentoLeido[];
  /** Los dos grupos de alimentos que más aportan: con sus dibujos se la reconoce de un vistazo. */
  readonly grupos: readonly (GrupoDeAlimento | null)[];
  readonly total: TotalDeLaOpcion;
  /** La receta de la que nació, si nació de una: de ahí sale su foto. */
  readonly receta: RecetaLeida | null;
}
/** La receta que cita una opción, con el nombre que tenía en la versión citada. */
export interface RecetaLeida {
  readonly recipeId: string;
  readonly origin: 'OWN' | 'BE_RECIPE_BOOK';
  readonly nombre: string;
}

export interface ComidaLeida {
  readonly clave: string;
  readonly nombre: string;
  /** Se indica en porciones de intercambio, y no como opciones de plato. */
  readonly deIntercambio: boolean;
  readonly opciones: readonly OpcionLeida[];
  readonly rango: RangoPorNutriente;
  /** El promedio de sus opciones. */
  readonly promedio: Exactos;
}

export interface DiaLeido {
  readonly clave: string;
  readonly nombre: string;
  readonly comidas: readonly ComidaLeida[];
  readonly rango: RangoPorNutriente;
  readonly promedio: Exactos;
  /** Cuántos días distintos se pueden armar eligiendo una opción de cada comida. */
  readonly combinaciones: number;
}

export interface ComidasLeidas {
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly dias: readonly DiaLeido[];
}

/** Lo que el catálogo dice de un alimento, para la cuenta y para reconocerlo. */
export interface AlimentoDelCatalogo {
  readonly composition: ComposicionParaCalcular;
  readonly foodGroup?: GrupoDeAlimento | null | undefined;
  readonly retired: boolean;
  /** Cuánto pesa una taza, una unidad…, si se cargó. */
  readonly householdMeasures?: readonly MedidaCasera[] | undefined;
}
/** `undefined`: todavía no llegó. `null`: la API respondió y ese no vino. */
export type AlimentosDelCatalogo = (catalogItemId: string) => AlimentoDelCatalogo | null | undefined;

// ─── Leer ─────────────────────────────────────────────────────────────────────────────────────

export interface Ingrediente {
  /** La de su composición en `composiciones`. */
  readonly clave: string;
  readonly nombre: string;
  readonly cantidad: { readonly value: number; readonly unit: 'g' | 'ml' | 'unit' } | null;
  readonly grupo: GrupoDeAlimento | null;
}

const porNutriente = <T>(f: (n: Nutriente) => T): Readonly<Record<Nutriente, T>> => Object.fromEntries(NUTRIENTES_DEL_RANGO.map((n) => [n, f(n)])) as Record<Nutriente, T>;

/**
 * Los dos grupos que más calorías ponen. Sin cantidades no se sabe cuánto pone cada uno: van los dos primeros. Un alimento
 * sin grupo cuenta como uno más, con el dibujo genérico.
 */
export function gruposDe(ingredientes: readonly Ingrediente[], composiciones: Composiciones): (GrupoDeAlimento | null)[] {
  const aporta = new Map<GrupoDeAlimento | null, number>();
  for (const it of ingredientes) {
    const kcal = Number(totalDeLaOpcion([{ catalogItemId: it.clave, quantity: it.cantidad, nombre: it.nombre }], composiciones).energyKcal.exacto ?? 0);
    aporta.set(it.grupo, (aporta.get(it.grupo) ?? 0) + kcal);
  }
  return [...aporta].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([grupo]) => grupo);
}

const totalDe = (ingredientes: readonly Ingrediente[], composiciones: Composiciones): TotalDeLaOpcion =>
  totalDeLaOpcion(
    ingredientes.map((it) => ({ catalogItemId: it.clave, quantity: it.cantidad, nombre: it.nombre })),
    composiciones,
  );

/** Lo que da una comida con sus opciones ya leídas. */
export function leerComida(clave: string, nombre: string, deIntercambio: boolean, opciones: readonly OpcionLeida[]): ComidaLeida {
  const promedio = porNutriente((n) => {
    const valores = opciones.map((o) => o.total[n].exacto);
    return valores.length === 0 || valores.some((v) => v === null) ? null : mediaExacta(valores as string[]);
  });
  return { clave, nombre, deIntercambio, opciones, rango: rangoDeLaComida(opciones, nombre), promedio };
}

/** Lo que da un día con sus comidas ya leídas. */
export function leerDia(clave: string, nombre: string, comidas: readonly ComidaLeida[]): DiaLeido {
  const conOpciones = comidas.filter((c) => c.opciones.length > 0);
  return {
    clave,
    nombre,
    comidas,
    rango: rangoDelDia(
      comidas.map((c) => c.rango),
      nombre,
    ),
    promedio: porNutriente((n) => sumaDe(comidas.map((c) => c.promedio[n]))),
    combinaciones: conOpciones.length === 0 ? 0 : conOpciones.reduce((k, c) => k * c.opciones.length, 1),
  };
}

/** La suma, o `null` si falta alguno (o si no hay nada que sumar). */
const sumaDe = (valores: readonly (string | null)[]): string | null => (valores.length === 0 || valores.some((v) => v === null) ? null : sumaExacta(valores as string[]));

/**
 * Una plantilla tuya. La composición de cada alimento es la que hoy tiene en el catálogo: la plantilla guarda qué va, no qué
 * trae. Una opción que cita una receta llega con los alimentos de su porción (DL-258); si la receta no vino, se lee igual, sin
 * nombrarla.
 */
export function leerPlantillaDeComidas(p: Pick<PlantillaNutricional, 'name' | 'description' | 'structure' | 'items' | 'recipes'>, delCatalogo: AlimentosDelCatalogo): ComidasLeidas {
  const composiciones: Composiciones = new Map(
    alimentosDe(p).map((id) => {
      const a = delCatalogo(id);
      return [id, a === undefined ? 'leyendo' : a === null ? 'sin-composicion' : a.composition] as const;
    }),
  );
  const dias = p.structure.dayTypes.map((d, i) => {
    const comidas = d.meals.map((m, j) => {
      const opciones = m.options.map((o, k): OpcionLeida => {
        const clave = `d${i}-c${j}-o${k}`;
        const receta = recetaLeida(o.recipeVersionId ? p.recipes?.[o.recipeVersionId] : null);
        const ingredientes = o.items.map((it): Ingrediente => ({ clave: it.catalogItemId, nombre: p.items[it.catalogItemId]?.name ?? 'Alimento que ya no está', cantidad: it.quantity, grupo: delCatalogo(it.catalogItemId)?.foodGroup ?? null }));
        return {
          clave,
          nombre: nombreDeLaOpcion(o.label, k, receta),
          alimentos: o.items.map((it, l) => ({
            clave: `${clave}-${l}`,
            nombre: ingredientes[l].nombre,
            ...loIndicado(it),
            nota: it.note?.trim() || null,
            grupo: ingredientes[l].grupo,
            aviso: !p.items[it.catalogItemId]?.available ? 'ya-no-esta' : delCatalogo(it.catalogItemId)?.retired ? 'retirado' : null,
          })),
          grupos: gruposDe(ingredientes, composiciones),
          total: totalDe(ingredientes, composiciones),
          receta,
        };
      });
      return leerComida(`d${i}-c${j}`, nombreDeLaComida(m, j), m.prescriptionMode === 'EXCHANGE_PORTIONS', opciones);
    });
    return leerDia(`d${i}`, nombreDelDiaTipo(d, i), comidas);
  });
  return { nombre: p.name, descripcion: p.description?.trim() || null, dias };
}

/**
 * El plan vigente de una persona, para ponerlo al lado de una plantilla. La composición es la que quedó guardada al
 * activarlo (API-PLN-01), no la de hoy: es lo que esa persona tiene indicado.
 */
export function leerPlanDeComidas(plan: Pick<VersionDePlan, 'dayTypes'>, estimacion: Pick<EstimacionDeLasOpcionesResponse['data'], 'dayTypes'>): ComidasLeidas {
  const estimados = new Map(estimacion.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((it) => [it.itemId, it] as const)))));
  const composiciones: Composiciones = new Map([...estimados].map(([id, it]) => [id, it.composition ?? 'sin-composicion'] as const));
  const dias = plan.dayTypes.map((d, i) => {
    const comidas = d.meals.map((m, j) => {
      const opciones = m.options.map((o, k): OpcionLeida => {
        const clave = `d${i}-c${j}-o${k}`;
        const receta = recetaLeida(o.recipe);
        const ingredientes = o.items.map((it): Ingrediente => ({ clave: it.itemId, nombre: it.name, cantidad: it.quantity, grupo: estimados.get(it.itemId)?.foodGroup ?? null }));
        return {
          clave,
          nombre: nombreDeLaOpcion(o.label, k, receta),
          alimentos: o.items.map((it, l) => ({ clave: `${clave}-${l}`, nombre: it.name, ...loIndicado(it), nota: it.note?.trim() || null, grupo: ingredientes[l].grupo, aviso: estimados.get(it.itemId)?.retired ? 'retirado' : null })),
          grupos: gruposDe(ingredientes, composiciones),
          total: totalDe(ingredientes, composiciones),
          receta,
        };
      });
      return leerComida(`d${i}-c${j}`, nombreDeLaComida(m, j), m.prescriptionMode === 'EXCHANGE_PORTIONS', opciones);
    });
    return leerDia(`d${i}`, nombreDelDiaTipo(d, i), comidas);
  });
  return { nombre: '', descripcion: null, dias };
}

const recetaLeida = (r: { readonly recipeId: string; readonly origin: RecetaLeida['origin']; readonly name: string } | null | undefined): RecetaLeida | null => (r ? { recipeId: r.recipeId, origin: r.origin, nombre: r.name } : null);

/** Sin un nombre tuyo («Opción 2» lo pone BE), el de su receta: dice qué se come. */
function nombreDeLaOpcion(label: string, k: number, receta: RecetaLeida | null): string {
  const tuyo = label.trim();
  return receta && (!tuyo || /^opción \d+$/i.test(tuyo)) ? receta.nombre : tuyo || `Opción ${k + 1}`;
}

type Indicado = Parameters<typeof indicadoDelItem>[0] & { readonly householdMeasure?: Parameters<typeof medidaElegidaEnPalabras>[0] | null | undefined };
/** La medida casera, si se escribió con una: es como lo va a servir. Los gramos van al lado, entre paréntesis. */
function loIndicado(it: Indicado): Pick<AlimentoLeido, 'cantidad' | 'preparacion'> {
  const [cantidad, ...preparacion] = indicadoDelItem(it).split(' · ');
  return {
    cantidad: !it.quantity ? null : it.householdMeasure ? medidaElegidaEnPalabras(it.householdMeasure, it.quantity.unit === 'ml' ? 'ml' : 'g') : cantidad,
    preparacion: preparacion.join(' · ') || null,
  };
}

/** Los alimentos de una plantilla, cada uno una vez: con ellos se pide su composición. */
export const alimentosDe = (p: Pick<PlantillaNutricional, 'structure'>): string[] => [...new Set(p.structure.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((it) => it.catalogItemId)))))];

/** Las recetas que citan esos días, cada una una vez: con ellas se piden sus fotos. */
export const recetasDeLosDias = (dias: readonly DiaLeido[]): RecetaLeida[] => [
  ...new Map(dias.flatMap((d) => d.comidas.flatMap((c) => c.opciones.flatMap((o) => (o.receta ? [[o.receta.recipeId, o.receta] as const] : []))))).values(),
];

/** El día con el que se presenta: el primero que tiene comidas. */
export const diaDeLaTapa = (c: ComidasLeidas): DiaLeido | null => c.dias.find((d) => d.comidas.length > 0) ?? c.dias[0] ?? null;

// ─── Qué se puede contar ──────────────────────────────────────────────────────────────────────

/**
 * Por qué un día no tiene total. Sin ninguna cantidad es lo esperable de una plantilla guardada así (cada persona tiene las
 * suyas) y no es una falla; con alguna, se nombra qué falta. Una receta va siempre con su porción: que sume no dice que las
 * demás opciones deberían.
 */
export type PorQueNoSuma = { readonly tipo: 'leyendo' } | { readonly tipo: 'sin-cantidades' } | { readonly tipo: 'falta'; readonly rango: Extract<Rango, { tipo: 'sin-dato' }> };
export function porQueNoSuma(dia: DiaLeido, n: Nutriente = 'energyKcal'): PorQueNoSuma | null {
  const rango = dia.rango[n];
  if (rango.tipo === 'rango') return null;
  if (rango.faltan.some((f) => f.motivo === 'LEYENDO')) return { tipo: 'leyendo' };
  const alimentos = dia.comidas.flatMap((c) => c.opciones.flatMap((o) => o.total[n].faltan.map((f) => f.motivo)));
  const conAlgunTotal = dia.comidas.some((c) => c.opciones.some((o) => o.receta === null && o.total[n].exacto !== null));
  if (!conAlgunTotal && alimentos.length > 0 && alimentos.every((m) => m === 'SIN_CANTIDAD')) return { tipo: 'sin-cantidades' };
  return { tipo: 'falta', rango };
}

/** Lo que impide sumar una opción sin que a un alimento le falte un dato: no lleva cantidades, está vacía o todavía se lee. */
const NO_ES_UN_DATO: ReadonlySet<string> = new Set(['SIN_CANTIDAD', 'SIN_ALIMENTOS', 'LEYENDO']);
/** Si una opción se queda sin número porque el catálogo no trae el dato de alguno de sus alimentos. */
export const leFaltaUnDato = (o: Pick<OpcionLeida, 'total'>, n: Nutriente): boolean => o.total[n].exacto === null && o.total[n].faltan.some((f) => !NO_ES_UN_DATO.has(f.motivo));

/** Los nombres van entre comillas: muchos alimentos llevan una coma adentro. */
const LO_QUE_FALTA: Readonly<Record<PorQueFalta, (quienes: string, varios: boolean) => string>> = {
  SIN_CANTIDAD: (q, v) => `${q} ${v ? 'van' : 'va'} sin cantidad.`,
  SIN_COMPOSICION: (q, v) => `No se pudo leer qué ${v ? 'traen' : 'trae'} ${q}.`,
  SIN_DATO_DEL_NUTRIENTE: (q) => `La fuente no trae ese dato de ${q}.`,
  EN_UNIDADES: (q, v) => `${q} ${v ? 'van' : 'va'} en unidades, y no se sabe cuánto pesa cada una.`,
  OTRA_UNIDAD: (q, v) => `${q} ${v ? 'van' : 'va'} en una unidad distinta de la de su composición: una en gramos y la otra en mililitros.`,
  LEYENDO: (q, v) => `Leyendo qué ${v ? 'traen' : 'trae'} ${q}.`,
  RECETA_SIN_GUARDAR: (q) => `${q}: la receta se calcula cuando se guarda el plan.`,
  SIN_ALIMENTOS: (q, v) => `${q} no ${v ? 'llevan' : 'lleva'} alimentos.`,
  SIN_OPCIONES: (q, v) => `${q} no ${v ? 'tienen' : 'tiene'} opciones.`,
  SIN_COMIDAS: () => 'No tiene comidas.',
};
/**
 * Qué impide sumar un día: una frase por motivo, con cada alimento una sola vez aunque esté en varios platos (el plato que lo
 * lleva ya dice «sin dato»). Hasta tres, y cuántos más.
 */
export function queFaltaParaSumar(faltan: readonly QueFalta[]): string {
  const porMotivo = new Map<PorQueFalta, Set<string>>();
  for (const f of faltan) {
    const quien = f.nombre || f.donde;
    porMotivo.set(f.motivo, (porMotivo.get(f.motivo) ?? new Set()).add(quien ? `«${quien}»` : 'Una opción'));
  }
  return [...porMotivo]
    .map(([motivo, quienes]) => {
      const lista = [...quienes];
      const mas = lista.length > 4 ? lista.length - 3 : 0;
      return LO_QUE_FALTA[motivo](enumerarZonas(mas > 0 ? [...lista.slice(0, 3), `${numero(mas)} más`] : lista), lista.length > 1);
    })
    .join(' ');
}

// ─── Los días posibles, para dibujarlos ───────────────────────────────────────────────────────

/** Cuántas líneas alcanzan para ver la forma del conjunto. */
export const LINEAS_DEL_HAZ = 120;

/** Cada valor sumado a los de antes, empezando en cero: cómo se va llenando el día. */
export const acumular = (valores: readonly number[]): number[] => valores.reduce<number[]>((l, v) => [...l, l[l.length - 1] + v], [0]);

/**
 * Los días posibles de un nutriente, cada uno como se va sumando comida a comida. Si son muchos, una muestra repartida
 * siempre igual, que incluye el que menos da y el que más: los bordes del dibujo son los del rango. Vacío si falta algún
 * total: un hueco no se dibuja.
 */
export function diasPosibles(dia: DiaLeido, n: Nutriente, tope: number = LINEAS_DEL_HAZ): readonly (readonly number[])[] {
  const porComida = dia.comidas.map((c) => c.opciones.map((o) => (o.total[n].exacto === null ? null : Number(o.total[n].exacto))));
  if (porComida.length === 0 || porComida.some((o) => o.length === 0 || o.includes(null))) return [];
  const valores = porComida as number[][];
  if (dia.combinaciones <= tope) {
    return valores.reduce<number[][]>((dias, opciones) => dias.flatMap((d) => opciones.map((v) => [...d, v])), [[]]).map(acumular);
  }
  // Un paso por comida que nunca se repite con el de otra (la sucesión R de la razón áurea en varias dimensiones): cubre
  // parejo todas las mezclas sin azar, y el mismo día se dibuja siempre igual.
  let razon = 1.5;
  for (let i = 0; i < 40; i += 1) razon = (1 + razon) ** (1 / (valores.length + 1));
  const deLaMuestra = Array.from({ length: tope - 2 }, (_, k) => valores.map((opciones, j) => opciones[Math.floor(((0.5 + k * razon ** -(j + 1)) % 1) * opciones.length)]));
  return [valores.map((o) => Math.min(...o)), valores.map((o) => Math.max(...o)), ...deLaMuestra].map(acumular);
}

/** Lo menos, lo más y el promedio de un día, sumados comida a comida. `null` si falta algún total. */
export interface CaminoDelDia {
  readonly menos: readonly number[];
  readonly mas: readonly number[];
  readonly promedio: readonly number[];
}
export function caminoDelDia(dia: DiaLeido, n: Nutriente): CaminoDelDia | null {
  if (dia.comidas.length === 0) return null;
  const rangos = dia.comidas.map((c) => c.rango[n]);
  if (rangos.some((r) => r.tipo === 'sin-dato')) return null;
  const de = (f: (r: Extract<Rango, { tipo: 'rango' }>) => string) => acumular(rangos.map((r) => Number(f(r as Extract<Rango, { tipo: 'rango' }>))));
  return { menos: de((r) => r.min), mas: de((r) => r.max), promedio: acumular(dia.comidas.map((c) => Number(c.promedio[n]))) };
}

// ─── Lo que se elige ──────────────────────────────────────────────────────────────────────────

/** Qué opción se eligió en cada comida, por la clave de la comida. Lo que no está, la primera. */
export type Elegidas = Readonly<Record<string, string>>;
export const opcionElegida = (c: ComidaLeida, elegidas: Elegidas): OpcionLeida | null => c.opciones.find((o) => o.clave === elegidas[c.clave]) ?? c.opciones[0] ?? null;

/** Lo que suma el día con lo elegido, por nutriente, y cómo se va sumando. */
export function loElegido(dia: DiaLeido, elegidas: Elegidas): { readonly total: Exactos; readonly camino: Readonly<Record<Nutriente, readonly number[] | null>> } {
  const opciones = dia.comidas.map((c) => opcionElegida(c, elegidas));
  const valores = (n: Nutriente): (string | null)[] => opciones.map((o) => o?.total[n].exacto ?? null);
  return {
    total: porNutriente((n) => sumaDe(valores(n))),
    camino: porNutriente((n) => {
      const v = valores(n);
      return v.length === 0 || v.some((x) => x === null) ? null : acumular(v.map(Number));
    }),
  };
}

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

/** Los tres macronutrientes, en el orden en que se leen en BE, con su nombre entero, el corto de un dibujo y la letra de un renglón apretado. */
export const MACROS = [
  { nutriente: 'proteinG', clave: 'proteinas', nombre: 'Proteínas', corto: 'prot.', letra: 'P' },
  { nutriente: 'carbohydrateG', clave: 'carbohidratos', nombre: 'Carbohidratos', corto: 'carb.', letra: 'C' },
  { nutriente: 'fatG', clave: 'grasas', nombre: 'Grasas', corto: 'gras.', letra: 'G' },
] as const satisfies readonly { readonly nutriente: Nutriente; readonly clave: string; readonly nombre: string; readonly corto: string; readonly letra: string }[];
export type Macro = (typeof MACROS)[number];

/** De qué color va cada cosa: las calorías en el del área, cada macronutriente en el suyo y, de dos, `a` y `b`. */
export type Tono = 'kcal' | Macro['clave'] | 'a' | 'b';
export const TONO: Readonly<Record<Nutriente, Tono>> = { energyKcal: 'kcal', proteinG: 'proteinas', carbohydrateG: 'carbohidratos', fatG: 'grasas' };

/** Las calorías, los tres macronutrientes juntos o uno solo. */
export type QueSeMira = 'kcal' | 'macros' | Macro['clave'];
export const QUE_SE_MIRA: readonly { readonly valor: QueSeMira; readonly texto: string }[] = [{ valor: 'kcal', texto: 'Calorías' }, { valor: 'macros', texto: 'Macros' }, ...MACROS.map((m) => ({ valor: m.clave, texto: m.nombre }))];
export const queSeMira = (pedido: string | null): QueSeMira => QUE_SE_MIRA.find((q) => q.valor === pedido)?.valor ?? 'kcal';
export const nutrientesDe = (q: QueSeMira): readonly Nutriente[] => (q === 'kcal' ? ['energyKcal'] : MACROS.filter((m) => q === 'macros' || m.clave === q).map((m) => m.nutriente));

/** Un espacio que no se parte: el número y su unidad van juntos. */
const JUNTO = '\u00a0';
export const UNIDAD_DEL_NUTRIENTE: Readonly<Record<Nutriente, 'kcal' | 'g'>> = { energyKcal: 'kcal', proteinG: 'g', carbohydrateG: 'g', fatG: 'g' };

/**
 * «1.728» o «96»: en la pantalla de una plantilla van enteros, también los gramos. Es un estimado de un día entero, y medio
 * gramo no dice nada; el decimal está en el plan de la persona.
 */
export function enEnteros(exacto: string | null): string | null {
  return exacto === null ? null : (nutrienteParaMostrar({ value: exacto }, 'energyKcal') ?? null);
}
/** «1.728 kcal», «96 g»; una raya si no hay dato. */
export const conSuUnidad = (exacto: string | null, n: Nutriente): string => {
  const texto = enEnteros(exacto);
  return texto === null ? RAYA : `${texto}${JUNTO}${UNIDAD_DEL_NUTRIENTE[n]}`;
};
export const RAYA = '—';

/** «1.711 a 1.744», «500» si siempre da lo mismo; `null` si no se puede sumar. Sin la unidad. */
export function rangoCortito(r: Rango): string | null {
  return r.tipo === 'sin-dato' ? null : rangoEnTexto(enEnteros(r.min) ?? RAYA, enEnteros(r.max) ?? RAYA).replaceAll(' ', JUNTO);
}

const DE_PASO: ReadonlySet<string> = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'y']);
/** «des.», «cena», «med. mañ.», «pre ent.»: el nombre de una comida donde no entra entero. Una palabra de hasta cuatro letras va completa. */
export function enCorto(nombre: string): string {
  const palabras = nombre.trim().toLowerCase().split(/\s+/);
  const dicen = palabras.filter((p) => !DE_PASO.has(p));
  const [primera, ...resto] = dicen.length > 0 ? dicen : palabras;
  return [primera, ...resto.slice(-1)].map((p) => (p.length <= 4 ? p : `${p.slice(0, 3)}.`)).join(' ');
}

/** «54 combinaciones», «una sola combinación», «más de 100.000 combinaciones». */
export function enCombinaciones(n: number): string {
  if (n === 1) return 'una sola combinación';
  return n > 100_000 ? `más de ${numero(100_000)}${JUNTO}combinaciones` : `${numero(n)}${JUNTO}combinaciones`;
}
export const enComidas = (n: number): string => `${numero(n)}${JUNTO}${n === 1 ? 'comida' : 'comidas'}`;
export const enOpciones = (n: number): string => `${numero(n)}${JUNTO}${n === 1 ? 'opción' : 'opciones'}`;

/** «4 comidas»; con más de un día, «2 días distintos, de 4 comidas cada uno»: sumadas parecerían las de un solo día. */
export function comidasPorDia(dias: readonly { readonly meals: readonly unknown[] }[]): string {
  const cuantas = dias.map((d) => d.meals.length).filter((n) => n > 0);
  if (cuantas.length <= 1) return enComidas(cuantas[0] ?? 0);
  const [menos, mas] = [Math.min(...cuantas), Math.max(...cuantas)];
  return `${numero(cuantas.length)}${JUNTO}días distintos, ${menos === mas ? `de${JUNTO}${enComidas(mas)} cada uno` : `de${JUNTO}${numero(menos)} a${JUNTO}${enComidas(mas)}`}`;
}

/** Cuántos días distintos tiene y cuántas combinaciones da cada uno: «El mismo día siempre» / «54 combinaciones», «2 días distintos» / «de 36 a 54 combinaciones por día». */
export function renglonesDeComidas(c: ComidasLeidas): readonly string[] {
  const dias = c.dias.filter((d) => d.comidas.length > 0);
  if (dias.length === 0) return ['Sin comidas todavía'];
  const cuantas = dias.map((d) => d.combinaciones);
  const [menos, mas] = [Math.min(...cuantas), Math.max(...cuantas)];
  if (dias.length === 1) return ['El mismo día siempre', ...(mas > 0 ? [enCombinaciones(mas)] : [])];
  const rango = menos === mas ? enCombinaciones(mas) : mas > 100_000 ? enCombinaciones(mas) : `de${JUNTO}${numero(menos)} a${JUNTO}${enCombinaciones(mas)}`;
  return [`${numero(dias.length)}${JUNTO}días distintos`, ...(mas > 0 ? [`${rango} por día`] : [])];
}
export const renglonDeComidas = (c: ComidasLeidas): string => renglonesDeComidas(c).join(' · ');

/** El reparto de las calorías de los tres macros, para la barra de una tapa. `null` si falta alguno. */
export function repartoDelDia(promedio: Exactos): readonly { readonly clave: Macro['clave']; readonly parte: number }[] | null {
  const de = (n: Nutriente): number | null => (promedio[n] === null ? null : Number(promedio[n]));
  const r = composicionDeLosMacros({ proteinas: de('proteinG'), carbohidratos: de('carbohydrateG'), grasas: de('fatG') });
  return r && MACROS.map((m) => ({ clave: m.clave, parte: r.partes[m.clave] }));
}

/** Lo que dice el dibujo de un día, en palabras: para el lector de pantalla y para quien prefiere leerlo. */
export function diaEnPalabras(dia: DiaLeido): string {
  const comidas = dia.comidas.map((c) => `${c.nombre.toLowerCase()}, ${enOpciones(c.opciones.length)}`).join('; ');
  const kcal = rangoCortito(dia.rango.energyKcal);
  if (kcal === null) return `${dia.nombre}: ${comidas}.`;
  const macros = MACROS.map((m) => `${conSuUnidad(dia.promedio[m.nutriente], m.nutriente)} de ${m.nombre.toLowerCase()}`).join(', ');
  return `${dia.nombre}: ${kcal} kcal según lo que elija; en promedio, ${macros}. Tiene ${comidas}.`;
}

const losMacros = (t: Exactos): string => {
  const [p, c, g] = MACROS.map((m) => `${conSuUnidad(t[m.nutriente], m.nutriente)} de ${m.nombre.toLowerCase()}`);
  return `${p}, ${c} y ${g}`;
};
/** «1.742 kcal, 75 g de proteínas, 258 g de carbohidratos y 50 g de grasas». */
export const totalDicho = (t: Exactos): string => `${conSuUnidad(t.energyKcal, 'energyKcal')}, ${losMacros(t)}`;

/**
 * Lo primero que se lee de un día, con lo que importa aparte para destacarlo: «Elija lo que elija, el día da entre / 1.711 y
 * 1.744 kcal / .». Los tres macronutrientes juntos van en promedio: tres rangos a la vez no se leen.
 */
export function loQueDaElDia(dia: DiaLeido, q: QueSeMira): { readonly antes: string; readonly cuanto: string; readonly despues: string } {
  if (q === 'macros') {
    const [p, c, g] = MACROS.map((m) => enEnteros(dia.promedio[m.nutriente]) ?? RAYA);
    return { antes: 'En promedio,', cuanto: `${p}${JUNTO}g de proteínas, ${c} de carbohidratos y ${g} de grasas`, despues: '.' };
  }
  const [n] = nutrientesDe(q);
  const r = dia.rango[n];
  const que = `${UNIDAD_DEL_NUTRIENTE[n]}${q === 'kcal' ? '' : ` de ${MACROS.find((m) => m.nutriente === n)!.nombre.toLowerCase()}`}`;
  const [min, max] = r.tipo === 'rango' ? [enEnteros(r.min), enEnteros(r.max)] : [null, null];
  if (min === null || min === max) return { antes: 'Elija lo que elija, el día da', cuanto: `${min ?? RAYA}${JUNTO}${que}`, despues: '.' };
  return { antes: 'Elija lo que elija, el día da entre', cuanto: `${min} y${JUNTO}${max}${JUNTO}${que}`, despues: '.' };
}
