/** La opción que dice la dirección, si es una de las que hay. Lo demás se ignora. */
export const esDe = <V extends string>(opciones: readonly { readonly valor: V }[], dice: string | null): V | null => opciones.find((o) => o.valor === dice)?.valor ?? null;
