/**
 * Lo que se hace con los días, las comidas y las opciones de un plan, sin React (`test/nuevo-mesa-comidas-estructura.test.mjs`).
 *
 * Cada acción recibe la estructura y devuelve otra: la que recibe no cambia, y lo que no se tocó es el mismo objeto. De eso viven
 * deshacer (`historia.ts`) y que la opción elegida de cada comida siga a la suya (`elegidas.ts`).
 * - **Copiar** es de `editar-la-estructura.ts`, el del editor anterior: la copia no lleva identificadores, los pone BE al guardar.
 *   Repetir uno hace que BE rechace el guardado entero.
 * - **Mover** sí los lleva: es la misma comida o la misma opción en otro lugar.
 * - **La opción con la que nace una comida** deja su lugar a la primera que llega, como en el editor anterior.
 * - **Lo que no entra** se dice acá, con los topes del contrato (`topes-del-plan.ts`): si no, lo rechaza BE al guardar.
 */
import type { EstructuraDePlanEntrada } from '@be/domain';
import { copiaDeLaComida, copiaDeLaOpcion, copiaDelDiaTipo, COPY_DE_LOS_EDITORES, duplicarEn, LARGO_DEL_NOMBRE, mover } from '../../../pro/advisees/editar-la-estructura';
import { copiaDesdeOtraComida, COPY_DE_OTRA_COMIDA } from '../../../pro/advisees/nutrition/opcion-de-otra-comida';
import { nombreDeLaComida, nombreDelDiaTipo } from '../../../pro/advisees/nutrition/rangos';
import { OPCION_INICIAL, opcionesQueSiguen } from '../../../pro/advisees/nutrition/receta-en-el-plan';
import { TOPES_DE_NUTRICION as TOPES } from '../../../pro/advisees/topes-del-plan';

export type Estructura = EstructuraDePlanEntrada['dayTypes'];
export type Dia = Estructura[number];
export type Comida = Dia['meals'][number];
export type Opcion = Comida['options'][number];

/** Dónde está cada cosa, contando desde cero: el día, la comida y la opción. */
export interface LugarDeLaComida {
  readonly i: number;
  readonly j: number;
}
export interface LugarDeLaOpcion extends LugarDeLaComida {
  readonly k: number;
}

/** Lo que quedó y dónde quedó lo que se tocó, o por qué no se puede. */
export type Hecho<L> = { readonly estructura: Estructura; readonly lugar: L } | { readonly noSePuede: string };
export const sePudo = <L>(h: Hecho<L>): h is { readonly estructura: Estructura; readonly lugar: L } => 'estructura' in h;

export { nombreDeLaComida, nombreDelDiaTipo as nombreDelDia };
/** «Opción 2» cuando no tiene nombre. */
export const nombreDeLaOpcion = (o: Pick<Opcion, 'label'>, k: number): string => o.label.trim() || `Opción ${k + 1}`;

export const LARGOS = LARGO_DEL_NOMBRE;

// ─── Cambiar una parte sin tocar las demás ───────────────────────────────────────────────────

const en = <T>(lista: readonly T[], n: number, f: (x: T) => T): T[] => lista.map((x, m) => (m === n ? f(x) : x));
const conElDia = (e: Estructura, i: number, f: (d: Dia) => Dia): Estructura => en(e, i, f);
const conLasComidas = (e: Estructura, i: number, f: (comidas: Comida[]) => Comida[]): Estructura => conElDia(e, i, (d) => ({ ...d, meals: f([...d.meals]) }));
const conLasOpciones = (e: Estructura, { i, j }: LugarDeLaComida, f: (opciones: Opcion[]) => Opcion[]): Estructura => conLasComidas(e, i, (comidas) => en(comidas, j, (m) => ({ ...m, options: f([...m.options]) })));
const sinLa = <T>(lista: readonly T[], n: number): T[] => lista.filter((_, m) => m !== n);

/** Cambia lo que haya en una opción: con esto trabaja lo de adentro del plato. */
export const conLaOpcion = (e: Estructura, { i, j, k }: LugarDeLaOpcion, f: (o: Opcion) => Opcion): Estructura => conLasOpciones(e, { i, j }, (opciones) => en(opciones, k, f));

export const laComida = (e: Estructura, { i, j }: LugarDeLaComida): Comida | null => e[i]?.meals[j] ?? null;
export const laOpcion = (e: Estructura, { i, j, k }: LugarDeLaOpcion): Opcion | null => e[i]?.meals[j]?.options[k] ?? null;

// ─── Lo que no entra ─────────────────────────────────────────────────────────────────────────

export const noEntraOtroDia = (e: Estructura): string | null => (e.length >= TOPES.diasTipo ? `Un plan lleva hasta ${TOPES.diasTipo} días distintos.` : null);
export const noEntraOtraComida = (d: Pick<Dia, 'meals'> | undefined): string | null => (d && d.meals.length >= TOPES.comidas ? `Un día lleva hasta ${TOPES.comidas} comidas.` : null);
export const noEntraOtraOpcion = (m: Pick<Comida, 'options'> | null): string | null => (m && opcionesQueSiguen(m.options) >= TOPES.opciones ? COPY_DE_OTRA_COMIDA.tope(TOPES.opciones) : null);
export const { yaEsElPrimero, yaEsElUltimo } = COPY_DE_LOS_EDITORES;

// ─── Los días ────────────────────────────────────────────────────────────────────────────────

/** Otro día, copiando este: queda al lado. */
export function copiarElDia(e: Estructura, i: number): Hecho<number> {
  const tope = noEntraOtroDia(e);
  if (tope) return { noSePuede: tope };
  return { estructura: duplicarEn([...e], i, copiaDelDiaTipo(e[i]!, i)), lugar: i + 1 };
}

/** La comida con la que se empieza: su nombre y una opción vacía, que deja su lugar a la primera que se sume. */
export const comidaVacia = (nombre: string): Comida => ({ label: nombre, prescriptionMode: 'DISH_OPTIONS', options: [{ label: OPCION_INICIAL, items: [] }] });

/** Otro día con las mismas comidas que este, vacías. */
export function sumarUnDiaVacio(e: Estructura, i: number): Hecho<number> {
  const tope = noEntraOtroDia(e);
  if (tope) return { noSePuede: tope };
  const nuevo: Dia = { label: `Día ${e.length + 1}`, meals: (e[i]?.meals ?? []).map((m, j) => comidaVacia(nombreDeLaComida(m, j))) };
  return { estructura: duplicarEn([...e], i, nuevo), lugar: i + 1 };
}

export const nombrarElDia = (e: Estructura, i: number, nombre: string): Estructura => conElDia(e, i, (d) => ({ ...d, label: nombre.trim() }));

export function moverElDia(e: Estructura, i: number, hacia: number): Hecho<number> {
  if (hacia < 0) return { noSePuede: yaEsElPrimero };
  if (hacia >= e.length) return { noSePuede: yaEsElUltimo };
  return { estructura: mover([...e], i, hacia), lugar: hacia };
}

/** El único no se quita: un plan tiene al menos un día. */
export const noSeQuitaElDia = (e: Estructura): string | null => (e.length <= 1 ? 'Es el único día del plan.' : null);
export function quitarElDia(e: Estructura, i: number): Hecho<number> {
  const porQue = noSeQuitaElDia(e);
  if (porQue) return { noSePuede: porQue };
  return { estructura: sinLa(e, i), lugar: Math.max(0, i - 1) };
}

// ─── Las comidas ─────────────────────────────────────────────────────────────────────────────

/** Al final del día. */
export function sumarUnaComida(e: Estructura, i: number, nombre: string): Hecho<LugarDeLaComida> {
  const tope = noEntraOtraComida(e[i]);
  if (tope) return { noSePuede: tope };
  return { estructura: conLasComidas(e, i, (comidas) => [...comidas, comidaVacia(nombre.trim())]), lugar: { i, j: e[i]!.meals.length } };
}

export const nombrarLaComida = (e: Estructura, { i, j }: LugarDeLaComida, nombre: string): Estructura => conLasComidas(e, i, (comidas) => en(comidas, j, (m) => ({ ...m, label: nombre.trim() })));

export function duplicarLaComida(e: Estructura, { i, j }: LugarDeLaComida): Hecho<LugarDeLaComida> {
  const tope = noEntraOtraComida(e[i]);
  if (tope) return { noSePuede: tope };
  return { estructura: conLasComidas(e, i, (comidas) => duplicarEn(comidas, j, copiaDeLaComida(comidas[j]!, j))), lugar: { i, j: j + 1 } };
}

export function moverLaComida(e: Estructura, { i, j }: LugarDeLaComida, hacia: number): Hecho<LugarDeLaComida> {
  if (hacia < 0) return { noSePuede: yaEsElPrimero };
  if (hacia >= (e[i]?.meals.length ?? 0)) return { noSePuede: yaEsElUltimo };
  return { estructura: conLasComidas(e, i, (comidas) => mover(comidas, j, hacia)), lugar: { i, j: hacia } };
}

export const quitarLaComida = (e: Estructura, { i, j }: LugarDeLaComida): Estructura => conLasComidas(e, i, (comidas) => sinLa(comidas, j));

// ─── Las opciones ────────────────────────────────────────────────────────────────────────────

/** Una opción vacía con su nombre, para cargarla. Si la comida solo tiene la inicial sin tocar, ocupa su lugar. */
export function sumarUnaOpcion(e: Estructura, lugar: LugarDeLaComida, nombre: string): Hecho<LugarDeLaOpcion> {
  return entrar(e, lugar, Number.POSITIVE_INFINITY, { label: nombre.trim(), items: [] });
}

export const nombrarLaOpcion = (e: Estructura, lugar: LugarDeLaOpcion, nombre: string): Estructura => conLaOpcion(e, lugar, (o) => ({ ...o, label: nombre.trim() }));

export function duplicarLaOpcion(e: Estructura, { i, j, k }: LugarDeLaOpcion): Hecho<LugarDeLaOpcion> {
  const comida = laComida(e, { i, j });
  const tope = noEntraOtraOpcion(comida);
  if (tope) return { noSePuede: tope };
  return { estructura: conLasOpciones(e, { i, j }, (opciones) => duplicarEn(opciones, k, copiaDeLaOpcion(opciones[k]!, k))), lugar: { i, j, k: k + 1 } };
}

export const quitarLaOpcion = (e: Estructura, { i, j, k }: LugarDeLaOpcion): Estructura => conLasOpciones(e, { i, j }, (opciones) => sinLa(opciones, k));

/** Una receta entra sin sus alimentos: BE arma la porción al guardar. */
export const sumarUnaReceta = (e: Estructura, lugar: LugarDeLaComida, receta: { readonly recipeVersionId: string; readonly name: string }): Hecho<LugarDeLaOpcion> =>
  entrar(e, lugar, Number.POSITIVE_INFINITY, { label: receta.name, items: [], recipeVersionId: receta.recipeVersionId });

/** Cuántas opciones le entran todavía. */
export const cuantasEntran = (m: Pick<Comida, 'options'> | null): number => (m ? Math.max(0, TOPES.opciones - opcionesQueSiguen(m.options)) : 0);

/** Platos ya armados, de otra comida o de una habitual: al final, en su orden. Dice dónde quedó el primero. */
export function sumarPlatos(e: Estructura, lugar: LugarDeLaComida, platos: readonly Opcion[]): Hecho<LugarDeLaOpcion> {
  let quedo: Hecho<LugarDeLaOpcion> = { noSePuede: 'No hay ningún plato para sumar.' };
  let primero: LugarDeLaOpcion | null = null;
  for (const p of platos) {
    quedo = entrar(sePudo(quedo) ? quedo.estructura : e, lugar, Number.POSITIVE_INFINITY, p);
    if (!sePudo(quedo)) return quedo;
    primero ??= quedo.lugar;
  }
  return sePudo(quedo) && primero ? { estructura: quedo.estructura, lugar: primero } : quedo;
}

/** Otro plato en el lugar de una opción. No hereda su identificador: es otro plato, no una versión de ese. */
export const cambiarPorOtra = (e: Estructura, lugar: LugarDeLaOpcion, otra: Opcion): Hecho<LugarDeLaOpcion> =>
  laOpcion(e, lugar) ? { estructura: conLaOpcion(e, lugar, () => otra), lugar } : { noSePuede: 'Esa opción ya no está.' };

/** Pone una opción en una comida, en el lugar `k` o al final. */
function entrar(e: Estructura, { i, j }: LugarDeLaComida, k: number, nueva: Opcion): Hecho<LugarDeLaOpcion> {
  const comida = laComida(e, { i, j });
  const tope = noEntraOtraOpcion(comida);
  if (!comida || tope) return { noSePuede: tope ?? 'Esa comida ya no está.' };
  const siguen = opcionesQueSiguen(comida.options);
  const lugar = Math.max(0, Math.min(k, siguen));
  return { estructura: conLasOpciones(e, { i, j }, (opciones) => [...opciones.slice(0, siguen).slice(0, lugar), nueva, ...opciones.slice(0, siguen).slice(lugar)]), lugar: { i, j, k: lugar } };
}

/**
 * Lleva una opción a otro lugar, de su comida o de otra, con sus identificadores. `hacia.k` es el lugar que va a tener contando las
 * que ya están: soltarla «antes de la tercera» es el 2, esté o no en la misma comida.
 */
export function moverLaOpcion(e: Estructura, desde: LugarDeLaOpcion, hacia: LugarDeLaOpcion): Hecho<LugarDeLaOpcion> {
  const opcion = laOpcion(e, desde);
  if (!opcion) return { noSePuede: 'Esa opción ya no está.' };
  if (desde.i === hacia.i && desde.j === hacia.j) {
    const cuantas = e[desde.i]!.meals[desde.j]!.options.length;
    // Sin contarla a ella, las de más abajo suben un lugar.
    const k = Math.max(0, Math.min(hacia.k > desde.k ? hacia.k - 1 : hacia.k, cuantas - 1));
    return { estructura: k === desde.k ? e : conLasOpciones(e, desde, (opciones) => mover(opciones, desde.k, k)), lugar: { i: desde.i, j: desde.j, k } };
  }
  const puesta = entrar(e, hacia, hacia.k, opcion);
  return sePudo(puesta) ? { estructura: quitarLaOpcion(puesta.estructura, desde), lugar: puesta.lugar } : puesta;
}

/** Una copia en otra comida: lleva todo menos los identificadores. En la misma comida es un duplicado, y lo dice su nombre. */
export function copiarLaOpcion(e: Estructura, desde: LugarDeLaOpcion, hacia: LugarDeLaOpcion): Hecho<LugarDeLaOpcion> {
  const opcion = laOpcion(e, desde);
  if (!opcion) return { noSePuede: 'Esa opción ya no está.' };
  const enLaMisma = desde.i === hacia.i && desde.j === hacia.j;
  return entrar(e, hacia, hacia.k, enLaMisma ? copiaDeLaOpcion(opcion, desde.k) : copiaDesdeOtraComida(opcion, desde.k));
}

/** Un paso con el teclado: arriba o abajo en su comida, o a la comida de al lado. `null`: por ese lado no hay adónde ir. */
export function unPaso(e: Estructura, { i, j, k }: LugarDeLaOpcion, tecla: 'arriba' | 'abajo' | 'izquierda' | 'derecha'): LugarDeLaOpcion | null {
  const comidas = e[i]?.meals ?? [];
  if (tecla === 'arriba') return k > 0 ? { i, j, k: k - 1 } : null;
  if (tecla === 'abajo') return k < (comidas[j]?.options.length ?? 0) - 1 ? { i, j, k: k + 2 } : null;
  const alLado = tecla === 'izquierda' ? j - 1 : j + 1;
  return comidas[alLado] ? { i, j: alLado, k: Math.min(k, opcionesQueSiguen(comidas[alLado].options)) } : null;
}

// ─── Con qué se empieza ──────────────────────────────────────────────────────────────────────

/** Las comidas con las que se empieza en blanco. */
export const COMIDAS_DE_SIEMPRE = ['Desayuno', 'Almuerzo', 'Merienda', 'Cena'] as const;
export const enBlanco = (): Estructura => [{ label: 'Todos los días', meals: COMIDAS_DE_SIEMPRE.map(comidaVacia) }];

/** Los nombres que se ofrecen para una comida nueva: los que el día todavía no tiene. */
const NOMBRES_DE_COMIDAS = ['Desayuno', 'Media mañana', 'Almuerzo', 'Merienda', 'Colación', 'Antes de entrenar', 'Después de entrenar', 'Cena'] as const;
export const nombresParaSumar = (d: Pick<Dia, 'meals'> | undefined): readonly string[] => NOMBRES_DE_COMIDAS.filter((n) => !d?.meals.some((m) => m.label.trim().toLowerCase() === n.toLowerCase()));

/** La estructura de otra versión, para empezar una nueva con ella: sin un solo identificador, que son de aquella. */
export const sinIdentificadores = (e: Estructura): Estructura =>
  e.map(({ dayTypeId: _dia, ...d }) => ({
    ...d,
    meals: d.meals.map(({ mealId: _comida, ...m }) => ({ ...m, options: m.options.map(({ optionId: _opcion, ...o }) => ({ ...o, items: o.items.map(({ itemId: _item, ...it }) => it) })) })),
  }));
