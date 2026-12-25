/**
 * La porción: cuánto comió la persona de una opción del plan, dicho en porciones («½», «1», «1 ½»). Son cuentas solas,
 * sin pantalla (`porcion.test.ts`).
 *
 * Las reglas son las de DL-121, y el botón las dice antes de tocarlo:
 * - **«Comí 1 porción»** confirma las porciones del plan (`PLAN_PORTIONS`): lo previsto pasa a consumido porque la persona
 *   dijo cuánto.
 * - **Otra porción** se informa ingrediente por ingrediente (`REPORTED`), con la cantidad del plan multiplicada. BE no
 *   guarda «media porción»: guarda los gramos, que es lo que después se suma y se puede corregir.
 * - **«No sé cuánto»** registra la opción sin cantidades (`UNCONFIRMED`): no suma hasta que la persona lo complete.
 * - **Si a un ingrediente el plan no le da cantidad,** la porción no se puede partir: media «taza a gusto» no es un dato.
 *   Queda la porción del plan y «No sé cuánto».
 */
import type { ConsumoEntrada, Nutrientes } from '@be/domain';

export const PASO_DE_LA_PORCION = 0.25;
export const PORCION_MINIMA = 0.25;
export const PORCION_MAXIMA = 3;
export const UNA_PORCION = 1;

/** Lo que hace falta de un ingrediente: quién es y cuánto dice el plan. */
export interface IngredienteConCantidad {
  readonly itemId: string;
  readonly quantity: { readonly value: number; readonly unit: 'g' | 'ml' | 'unit' } | null;
}

/** Si la opción se puede contar en porciones: tiene ingredientes y el plan les da cantidad a todos. */
export const seCuentaEnPorciones = (items: readonly IngredienteConCantidad[]): boolean => items.length > 0 && items.every((i) => i.quantity !== null);

/** Un paso más o menos, sin salir de los topes. */
export function moverLaPorcion(porcion: number, pasos: number): number {
  const corrida = Math.round((porcion + pasos * PASO_DE_LA_PORCION) / PASO_DE_LA_PORCION) * PASO_DE_LA_PORCION;
  return Math.min(PORCION_MAXIMA, Math.max(PORCION_MINIMA, corrida));
}

const FRACCION: Readonly<Record<string, { readonly signo: string; readonly sola: string; readonly conEntero: string }>> = {
  '0.25': { signo: '¼', sola: 'un cuarto de porción', conEntero: 'un cuarto' },
  '0.5': { signo: '½', sola: 'media porción', conEntero: 'media' },
  '0.75': { signo: '¾', sola: 'tres cuartos de porción', conEntero: 'tres cuartos' },
};
const ENTERO = ['', 'una', 'dos', 'tres'] as const;

const partesDe = (porcion: number) => {
  const entero = Math.floor(porcion + 1e-9);
  return { entero, fraccion: FRACCION[String(Math.round((porcion - entero) * 100) / 100)] ?? null };
};

/** «1 porción», «½ porción», «1 ½ porciones». El número va aparte del nombre para poder dibujarlo más grande. */
export function porcionEscrita(porcion: number): { readonly numero: string; readonly nombre: 'porción' | 'porciones' } {
  const { entero, fraccion } = partesDe(porcion);
  const numero = [entero > 0 ? String(entero) : null, fraccion?.signo ?? null].filter(Boolean).join(' ');
  return { numero, nombre: porcion > 1 ? 'porciones' : 'porción' };
}

export const textoDeLaPorcion = (porcion: number): string => {
  const { numero, nombre } = porcionEscrita(porcion);
  return `${numero} ${nombre}`;
};

/** Como lo dice el lector de pantalla: «media porción», «una porción y media», «dos porciones y un cuarto». */
export function porcionParaLeer(porcion: number): string {
  const { entero, fraccion } = partesDe(porcion);
  if (entero === 0) return fraccion?.sola ?? 'ninguna porción';
  const enteras = `${ENTERO[entero] ?? entero} ${entero === 1 ? 'porción' : 'porciones'}`;
  return fraccion ? `${enteras} y ${fraccion.conEntero}` : enteras;
}

/** A dos decimales, que es más de lo que marca una balanza de cocina. */
const redondear = (v: number): number => Math.round((v + Number.EPSILON) * 100) / 100;

/** La cantidad de un ingrediente en esa porción. Nunca cero: el contrato pide una cantidad positiva. */
export const cantidadEnLaPorcion = (valor: number, porcion: number): number => Math.max(0.01, redondear(valor * porcion));

/** Lo que viaja a la API por esa porción. `null` en `porcion` es «No sé cuánto». */
export function consumoDeLaPorcion(porcion: number | null, items: readonly IngredienteConCantidad[]): ConsumoEntrada {
  if (porcion === null) return { status: 'UNCONFIRMED' };
  if (porcion === UNA_PORCION || !seCuentaEnPorciones(items)) return { status: 'PLAN_PORTIONS' };
  return {
    status: 'REPORTED',
    items: items.map((i) => ({ itemId: i.itemId, quantity: i.quantity ? { value: cantidadEnLaPorcion(i.quantity.value, porcion), unit: i.quantity.unit } : null, notEaten: false })),
  };
}

const NUTRIENTES = ['energyKcal', 'proteinG', 'carbohydrateG', 'fatG', 'fiberG'] as const satisfies readonly (keyof Nutrientes)[];

/** Lo que aporta esa porción: lo del plan multiplicado. Un dato que falta sigue faltando. */
export function nutrientesDeLaPorcion(plan: Nutrientes, porcion: number): Nutrientes {
  if (porcion === UNA_PORCION) return plan;
  const una = (n: (typeof NUTRIENTES)[number]): Nutrientes[typeof n] => {
    const v = plan[n];
    // Se guarda en decimal con punto y sin exponente, como lo trae la API.
    return v.value === null ? v : { ...v, value: String(Number((Number(v.value) * porcion).toFixed(4))) };
  };
  return { energyKcal: una('energyKcal'), proteinG: una('proteinG'), carbohydrateG: una('carbohydrateG'), fatG: una('fatG'), fiberG: una('fiberG') };
}

/**
 * La porción de un registro ya guardado, si se puede decir así: 1 con las porciones del plan, y el múltiplo si todos los
 * ingredientes informados son el mismo múltiplo de lo que decía el plan. Con cualquier otra cosa, `null`: se informó por
 * ingrediente y se dice eso.
 */
export function porcionDelRegistro(
  consumo: { readonly status: 'UNCONFIRMED' | 'PLAN_PORTIONS' | 'REPORTED'; readonly items: readonly { readonly itemId: string; readonly quantity: { readonly value: number } | null; readonly notEaten: boolean }[] } | null,
  items: readonly IngredienteConCantidad[],
): number | null {
  if (!consumo || consumo.status === 'UNCONFIRMED') return null;
  if (consumo.status === 'PLAN_PORTIONS') return UNA_PORCION;
  if (!seCuentaEnPorciones(items) || consumo.items.length !== items.length) return null;
  const informado = new Map(consumo.items.map((i) => [i.itemId, i] as const));
  for (let p = PORCION_MINIMA; p <= PORCION_MAXIMA + 1e-9; p += PASO_DE_LA_PORCION) {
    const coincide = items.every((i) => {
      const dicho = informado.get(i.itemId);
      return !!dicho && !dicho.notEaten && dicho.quantity !== null && i.quantity !== null && Math.abs(dicho.quantity.value - cantidadEnLaPorcion(i.quantity.value, p)) < 0.005;
    });
    if (coincide) return p;
  }
  return null;
}
