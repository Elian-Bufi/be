/**
 * Un día de su plan contra su objetivo: lo que suma lo elegido, cuántos días posibles quedan cerca y cuál es el que más se acerca. Sin
 * React ni red (`test/nuevo-ficha-nutricion.test.mjs`).
 * - **Una opción de cada comida:** dos de la misma nunca se suman (`plantillas/comidas/lectura.ts`).
 * - **Se cuentan todos los días posibles,** aunque sean millones: se llevan las sumas distintas y cuántos días dan cada una, no los días.
 * - **«Cerca» es una distancia, no una nota:** nada dice si está bien.
 */
import { MACROS, nutrientesDe, type ComidaLeida, type DiaLeido, type Elegidas, type Exactos, type Nutriente, type OpcionLeida, type QueSeMira } from '../../../plantillas/comidas/lectura';

/** Lo que indica su objetivo por día. `null`, ese no lo indica: no se compara. */
export type PorDia = Readonly<Record<Nutriente, number | null>>;

/** Hasta cuánto es «cerca», para arriba o para abajo. */
export const CERCA: Readonly<Record<Nutriente, number>> = { energyKcal: 100, proteinG: 10, carbohydrateG: 10, fatG: 10 };

/** Se cuenta en décimos: con enteros, el redondeo de cada comida se iría sumando. */
const DECIMOS = 10;
const conOpciones = (dia: DiaLeido): ComidaLeida[] => dia.comidas.filter((c) => c.opciones.length > 0);
const cuanto = (o: OpcionLeida, n: Nutriente): number | null => (o.total[n].exacto === null ? null : Number(o.total[n].exacto));

/** Cuántos días posibles dan cada total, en décimos. `null` si a alguna opción le falta el dato. */
function sumasPosibles(dia: DiaLeido, n: Nutriente): Map<number, number> | null {
  let sumas = new Map([[0, 1]]);
  for (const c of conOpciones(dia)) {
    const siguen = new Map<number, number>();
    for (const o of c.opciones) {
      const v = cuanto(o, n);
      if (v === null) return null;
      const pone = Math.round(v * DECIMOS);
      for (const [suma, dias] of sumas) siguen.set(suma + pone, (siguen.get(suma + pone) ?? 0) + dias);
    }
    sumas = siguen;
  }
  return sumas;
}

/** Cuántos de los días posibles quedan cerca de ese valor. `null`, no se puede sumar. */
export function cuantosCerca(dia: DiaLeido, n: Nutriente, objetivo: number): number | null {
  if (conOpciones(dia).length === 0) return null;
  const sumas = sumasPosibles(dia, n);
  if (!sumas) return null;
  let dias = 0;
  for (const [suma, cuantos] of sumas) if (Math.abs(suma / DECIMOS - objetivo) < CERCA[n]) dias += cuantos;
  return dias;
}

const distancia = (total: Readonly<Record<Nutriente, number>>, cuales: readonly Nutriente[], objetivo: PorDia): number => cuales.reduce((d, n) => {
    const va = objetivo[n] ?? 0;
    return d + (va > 0 ? Math.abs(total[n] - va) / va : 0);
  }, 0);
const sumar = (opciones: readonly OpcionLeida[], cuales: readonly Nutriente[]): Record<Nutriente, number> => {
  const total: Record<Nutriente, number> = { energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 };
  for (const o of opciones) for (const n of cuales) total[n] += cuanto(o, n) ?? 0;
  return total;
};
const comoElegidas = (comidas: readonly ComidaLeida[], opciones: readonly OpcionLeida[]): Elegidas => Object.fromEntries(comidas.map((c, i) => [c.clave, opciones[i]!.clave]));

/** De un solo nutriente, el día exacto: se camina por las sumas, y de cada una se recuerda una manera de llegar. */
function elMasCercanoDeUno(comidas: readonly ComidaLeida[], n: Nutriente, objetivo: number): OpcionLeida[] {
  interface Paso {
    readonly o: OpcionLeida;
    readonly antes: Paso | null;
  }
  let caminos = new Map<number, Paso | null>([[0, null]]);
  for (const c of comidas) {
    const siguen = new Map<number, Paso>();
    for (const [suma, antes] of caminos) {
      for (const o of c.opciones) {
        const total = suma + Math.round((cuanto(o, n) ?? 0) * DECIMOS);
        if (!siguen.has(total)) siguen.set(total, { o, antes });
      }
    }
    caminos = siguen;
  }
  let mejor: [number, Paso | null] | null = null;
  for (const [suma, paso] of caminos) {
    const lejos = Math.abs(suma / DECIMOS - objetivo);
    if (mejor === null || lejos < mejor[0]) mejor = [lejos, paso];
  }
  const elegidas: OpcionLeida[] = [];
  for (let p = mejor?.[1] ?? null; p; p = p.antes) elegidas.unshift(p.o);
  return elegidas;
}

/** De varios a la vez: desde un punto de partida, se cambia una comida por vez mientras acerque. */
function acercar(comidas: readonly ComidaLeida[], desde: readonly OpcionLeida[], cuales: readonly Nutriente[], objetivo: PorDia): { readonly opciones: OpcionLeida[]; readonly lejos: number } {
  const opciones = [...desde];
  let lejos = distancia(sumar(opciones, cuales), cuales, objetivo);
  for (let cambio = true; cambio; ) {
    cambio = false;
    for (const [i, c] of comidas.entries()) {
      for (const o of c.opciones) {
        const con = distancia(sumar(opciones.with(i, o), cuales), cuales, objetivo);
        if (con < lejos - 1e-9) {
          opciones[i] = o;
          lejos = con;
          cambio = true;
        }
      }
    }
  }
  return { opciones, lejos };
}

/** El día posible que más se acerca a su objetivo en lo que se mira. `null`, no se puede sumar o no hay qué elegir. */
export function elMasCercano(dia: DiaLeido, mira: QueSeMira, objetivo: PorDia): Elegidas | null {
  const comidas = conOpciones(dia);
  const cuales = nutrientesDe(mira).filter((n) => objetivo[n] !== null);
  if (cuales.length === 0 || comidas.length === 0 || comidas.some((c) => c.opciones.some((o) => cuales.some((n) => cuanto(o, n) === null)))) return null;
  if (cuales.length === 1) return comoElegidas(comidas, elMasCercanoDeUno(comidas, cuales[0]!, objetivo[cuales[0]!] ?? 0));
  // Los tres macros: se parte de la primera opción y del mejor día de cada uno, y queda el que más se acercó.
  const partidas = [comidas.map((c) => c.opciones[0]!), ...cuales.map((n) => elMasCercanoDeUno(comidas, n, objetivo[n] ?? 0))];
  const mejores = partidas.map((p) => acercar(comidas, p, cuales, objetivo)).sort((a, b) => a.lejos - b.lejos);
  return comoElegidas(comidas, mejores[0]!.opciones);
}

/** Entre cuánto y cuánto puede dar un día del plan, con todos sus días. `null` si de alguno no se puede saber. */
export function entreCuanto(dias: readonly DiaLeido[], n: Nutriente): { readonly min: string; readonly max: string } | null {
  let todo: { readonly min: string; readonly max: string } | null = null;
  for (const { combinaciones, rango } of dias) {
    const suyo = rango[n];
    if (combinaciones === 0 || suyo.tipo !== 'rango') return null;
    todo = { min: todo && Number(todo.min) <= Number(suyo.min) ? todo.min : suyo.min, max: todo && Number(todo.max) >= Number(suyo.max) ? todo.max : suyo.max };
  }
  return todo;
}

/**
 * En cada comida, la opción que más veces registró. Donde no registró ninguna queda la primera, y se dice en cuáles. `null` si no registró
 * ninguna de las de este día: no hay nada que diga qué elige.
 */
export function loQueMasElige(dia: DiaLeido, veces: (comida: string, opcion: string) => number): { readonly elegidas: Elegidas; readonly sinRegistrar: readonly string[] } | null {
  const comidas = conOpciones(dia).map((c) => {
    const mejor = c.opciones.reduce((a, b) => (veces(c.nombre, b.nombre) > veces(c.nombre, a.nombre) ? b : a));
    return { c, mejor, registro: veces(c.nombre, mejor.nombre) > 0 };
  });
  if (!comidas.some((x) => x.registro)) return null;
  return {
    elegidas: Object.fromEntries(comidas.map(({ c, mejor }) => [c.clave, mejor.clave])),
    sinRegistrar: comidas.filter(({ c, registro }) => !registro && c.opciones.length > 1).map(({ c }) => c.nombre),
  };
}
export const sonLasMismas = (dia: DiaLeido, a: Elegidas, b: Elegidas): boolean => dia.comidas.every((c) => (a[c.clave] ?? c.opciones[0]?.clave) === (b[c.clave] ?? c.opciones[0]?.clave));

export interface FrenteAlObjetivo {
  readonly n: Nutriente;
  readonly nombre: string;
  readonly tono: string;
  readonly suma: number | null;
  readonly objetivo: number | null;
}
/** Las calorías y los tres macros de lo elegido, siempre juntos y cada uno con lo que indica su objetivo. */
export const frenteAlObjetivo = (total: Exactos, objetivo: PorDia | null): FrenteAlObjetivo[] =>
  [{ n: 'energyKcal' as const, nombre: 'Calorías', tono: 'kcal' }, ...MACROS.map((m) => ({ n: m.nutriente, nombre: m.nombre, tono: m.clave }))].map((x) => ({ ...x, suma: total[x.n] === null ? null : Number(total[x.n]), objetivo: objetivo?.[x.n] ?? null }));
