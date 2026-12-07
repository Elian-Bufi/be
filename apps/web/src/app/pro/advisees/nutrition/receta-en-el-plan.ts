/**
 * ED-32 (WP-EDITORES-PROFESIONAL; V3 N-03) · La receta nueva, creada desde una comida del plan, entra como opción de esa
 * comida, sin React.
 *
 * Son dos escrituras sin transacción conjunta: la receta se guarda en Mis recetas (API-REC-01) y después la opción se
 * suma al borrador (y viaja con el autoguardado). Si la segunda no se puede, la primera ya quedó: el cuadro lo dice y
 * ofrece «Agregarla a Merienda» con la versión que devolvió la API, sin crear otra receta.
 *
 * - La comida se busca por su identidad (`mealId`) si la tiene; si es nueva, por su lugar y su nombre, aunque mientras
 *   tanto el autoguardado le haya dado identidad. Si ya no está, no se agrega en otra.
 * - Una comida recién creada nace con «Opción 1» vacía (ED-33): la receta ocupa ese lugar en vez de dejar una opción sin
 *   ítems, que después impediría activar (OPTION_ITEM_REQUIRED). Vale para la receta nueva y para la elegida.
 * - Agregar dos veces la misma versión a la misma comida no la duplica: el reintento encuentra la que ya está.
 * - La opción guarda `recipeVersionId`: editar la receta después crea otra versión y no cambia la del plan (TEST-EDP-030).
 * - DL-228: entra sin ítems (la API arma una porción al guardar) y después sus ítems se editan como los de cualquier
 *   opción, solo para esta persona. Abajo, lo que el editor dice de eso (`adaptadaEnPantalla`, «Volver a la receta»).
 */
import { opcionAdaptada, type EstructuraDePlanEntrada, type ItemFrenteALaPorcion } from '@be/domain';

type Estructura = EstructuraDePlanEntrada['dayTypes'];

/** Dónde se pidió la receta: la posición, y la identidad y el nombre de la comida para encontrarla aunque se mueva. */
export interface LugarDeLaReceta {
  readonly i: number;
  readonly j: number;
  readonly mealId: string | null;
  /** El nombre tal como está escrito: con él se reconoce una comida nueva, que todavía no tiene identidad. */
  readonly label: string;
  /** Cómo se la nombra («Comida 3» si no tiene nombre). */
  readonly nombre: string;
}

/** El contrato admite hasta doce opciones por comida. */
const MAXIMO_DE_OPCIONES = 12;

export type ResultadoDeAgregar =
  | { readonly tipo: 'agregada'; readonly estructura: Estructura; readonly i: number; readonly j: number; readonly k: number }
  | { readonly tipo: 'ya-estaba'; readonly i: number; readonly j: number; readonly k: number }
  | { readonly tipo: 'no-se-pudo'; readonly motivo: 'YA_NO_ESTA' | 'TOPE' };

/** Dónde está hoy la comida del lugar, o `null`. */
export function dondeEstaLaComida(e: Estructura, lugar: LugarDeLaReceta): { readonly i: number; readonly j: number } | null {
  if (lugar.mealId) {
    for (let i = 0; i < e.length; i++) {
      const j = e[i]!.meals.findIndex((m) => m.mealId === lugar.mealId);
      if (j >= 0) return { i, j };
    }
    return null;
  }
  // Una comida nueva no tiene identidad cuando se abre el cuadro, pero el autoguardado se la puede dar mientras tanto.
  const m = e[lugar.i]?.meals[lugar.j];
  return m && m.label === lugar.label ? { i: lugar.i, j: lugar.j } : null;
}

type Opcion = Estructura[number]['meals'][number]['options'][number];

/** El rótulo con el que nace la opción de una comida nueva (ED-33). */
export const OPCION_INICIAL = 'Opción 1';

/** La opción con la que nace una comida y que nadie tocó todavía: sin ítems, sin receta y con su rótulo. */
export function esLaOpcionSinTocar(o: Opcion): boolean {
  return o.items.length === 0 && !o.recipeVersionId && o.label === OPCION_INICIAL;
}

/**
 * NUP-12: cuántas opciones de la comida siguen cuando se le suma algo (una receta, una copia de otra comida o una comida
 * habitual): todas, salvo la opción inicial sin tocar de una comida recién creada, que deja su lugar a lo que se suma. Es
 * también el lugar (desde 0) de la primera que se suma: con él se numera «Copiar a Almuerzo como opción 1» y se cuentan
 * los lugares libres hasta doce.
 */
export const opcionesQueSiguen = (opciones: readonly Opcion[]): number => (opciones.length === 1 && esLaOpcionSinTocar(opciones[0]!) ? 0 : opciones.length);

/**
 * Las opciones con la receta sumada, y en qué lugar quedó. Si la comida solo tiene su opción inicial sin tocar, la receta
 * la reemplaza; si no, va al final. No toca `opciones`.
 */
export function opcionesConLaReceta(opciones: readonly Opcion[], receta: { readonly recipeVersionId: string; readonly name: string }): { readonly opciones: Opcion[]; readonly k: number } {
  const nueva: Opcion = { label: receta.name, items: [], recipeVersionId: receta.recipeVersionId };
  const k = opcionesQueSiguen(opciones);
  return { opciones: [...opciones.slice(0, k), nueva], k };
}

/** Suma la receta como opción de la comida del lugar; no toca `e`, devuelve la estructura nueva. */
export function agregarLaReceta(e: Estructura, lugar: LugarDeLaReceta, receta: { readonly recipeVersionId: string; readonly name: string }): ResultadoDeAgregar {
  const donde = dondeEstaLaComida(e, lugar);
  if (!donde) return { tipo: 'no-se-pudo', motivo: 'YA_NO_ESTA' };
  const comida = e[donde.i]!.meals[donde.j]!;
  const ya = comida.options.findIndex((o) => o.recipeVersionId === receta.recipeVersionId);
  if (ya >= 0) return { tipo: 'ya-estaba', ...donde, k: ya };
  if (comida.options.length >= MAXIMO_DE_OPCIONES) return { tipo: 'no-se-pudo', motivo: 'TOPE' };
  const nueva = structuredClone(e) as Estructura;
  const { opciones, k } = opcionesConLaReceta(comida.options, receta);
  nueva[donde.i]!.meals[donde.j]!.options = opciones;
  return { tipo: 'agregada', estructura: nueva, ...donde, k };
}

export const COPY_RECETA_NUEVA = {
  recetaNueva: 'Receta nueva',
  queEs: 'Se crea en Mis recetas y, si querés, entra como opción de esta comida sin salir del plan.',
  titulo: (comida: string) => `Receta nueva para ${comida}`,
  agregada: (receta: string, k: number, comida: string) => `«${receta}» quedó en Mis recetas (versión 1) y es la opción ${k + 1} de ${comida}.`,
  soloGuardada: (receta: string) => `«${receta}» quedó en Mis recetas (versión 1). No se agregó al plan.`,
  quedoGuardada: (receta: string, version: number) => `«${receta}» quedó guardada en Mis recetas (versión ${version}).`,
  noSeAgrego: (comida: string, motivo: 'YA_NO_ESTA' | 'TOPE') =>
    motivo === 'TOPE' ? `No se pudo agregar a ${comida}: ya tiene 12 opciones, el máximo. Quitá una y volvé a intentar.` : `No se pudo agregar a ${comida}: esa comida ya no está en la versión en preparación.`,
  agregarla: (comida: string) => `Agregarla a ${comida}`,
  cerrar: 'Cerrar sin agregarla',
  /** NUA-06: la imagen elegida al crearla tampoco se pudo cargar; se reintenta en el paso que sigue. */
  imagenSinCargar: 'La imagen elegida tampoco se pudo cargar: al agregarla, vas a poder reintentarla.',
} as const;

// ─── DL-228 · la opción de receta, adaptada para la persona ───────────────────────────────────────────────────────────

/** La opción como quedó guardada, con lo que dice la API de su receta (solo en las lecturas del profesional). */
export interface OpcionGuardada {
  readonly recipe?: { readonly recipeVersionId: string; readonly adapted: boolean } | undefined;
  readonly items: readonly ItemFrenteALaPorcion[];
}

/**
 * Si la opción de receta que está en pantalla está adaptada para la persona (sus ítems ya no son la porción de su versión).
 * Lo dice la API al guardar; mientras tanto, el editor hace la misma cuenta (`opcionAdaptada`) contra lo guardado:
 * - sin ítems, todavía no: los arma la API al guardar (una receta recién agregada, «Volver a la receta» o «Usar la
 *   versión N»);
 * - si lo guardado cita la misma versión y era la porción, se compara con esa porción, tecla a tecla;
 * - si lo guardado ya estaba adaptado, sigue adaptada hasta que vuelva el guardado.
 * Sin lo guardado de esa misma versión (una copia, por ejemplo), no se afirma nada: lo dice el guardado.
 */
export function adaptadaEnPantalla(o: Pick<Opcion, 'recipeVersionId' | 'items'>, guardada: OpcionGuardada | null): boolean {
  if (!o.recipeVersionId || o.items.length === 0) return false;
  if (!guardada?.recipe || guardada.recipe.recipeVersionId !== o.recipeVersionId) return false;
  return guardada.recipe.adapted || opcionAdaptada(o.items, guardada.items);
}

/** «Volver a la receta»: la opción sin sus ítems; la API vuelve a armar la porción de su versión al guardar. */
export function opcionDeVueltaALaReceta<O extends Pick<Opcion, 'recipeVersionId' | 'items'>>(o: O): O {
  return o.recipeVersionId ? { ...o, items: [] } : o;
}

/**
 * ED-61 con DL-228: lo que esta pantalla mandó, con la porción que armó la API en cada opción de receta que viajó sin ítems
 * (una recién agregada, «Volver a la receta» o «Usar la versión N»), tomada de lo guardado en su mismo lugar. Así, si la
 * respuesta de ese guardado se perdió, lo guardado se reconoce como lo mandado y no aparece un conflicto falso. Una opción
 * que viajó con sus ítems queda como se mandó.
 */
export function conLaPorcionArmada(mandada: Estructura, guardada: Estructura): Estructura {
  return mandada.map((d, i) => ({
    ...d,
    meals: d.meals.map((m, j) => ({
      ...m,
      options: m.options.map((o, k) => {
        const g = guardada[i]?.meals[j]?.options[k];
        return o.recipeVersionId && o.items.length === 0 && g?.recipeVersionId === o.recipeVersionId ? { ...o, items: g.items.map(({ itemId: _item, ...it }) => it) } : o;
      }),
    })),
  }));
}

/** De dónde es la receta de una opción: Mis recetas o el Recetario de BE (DL-191). `null` si todavía no se sabe. */
export type OrigenDeLaReceta = 'OWN' | 'BE_RECIPE_BOOK' | null;

export const COPY_RECETA_EN_EL_PLAN = {
  /** «De la receta «Budín de avena» (v2) · Mis recetas». */
  deLaReceta: (nombre: string, version: number, origen: OrigenDeLaReceta) =>
    `De la receta «${nombre}» (v${version})${origen === 'BE_RECIPE_BOOK' ? ' · Recetario de BE' : origen === 'OWN' ? ' · Mis recetas' : ''}`,
  adaptada: 'Adaptada para esta persona',
  sinAdaptar: 'Lleva una porción de la receta. Cambiá cantidades o alimentos para esta persona: la receta no cambia.',
  conAdaptacion: 'Los cambios son solo de este plan: la receta sigue igual.',
  volverALaReceta: 'Volver a la receta',
  queHaceVolver: (version: number) => `Vuelve a una porción de la versión ${version}, sin tus cambios.`,
  vuelta: (nombre: string) => `La opción vuelve a una porción de «${nombre}». Sus alimentos se arman al guardar.`,
  /** «Usar la versión N» sobre una opción adaptada: lo dice antes, sin un cuadro de confirmación. */
  usarLaNuevaDescarta: (version: number) => `Está adaptada para esta persona: usar la versión ${version} deja de lado esos cambios y vuelve a una porción de la nueva.`,
  /** RP-24: la foto es de la receta, no de la opción. */
  laFotoEsDeLaReceta: 'La foto es de la receta, no de esta opción: cargarla o cambiarla acá la cambia en Mis recetas.',
} as const;
