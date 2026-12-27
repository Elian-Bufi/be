/**
 * Con qué opción de cada comida se dibuja el día. No es parte del plan: no se guarda ni la ve la persona. Va por posición
 * (`día-comida`), y lo que no está es la primera.
 *
 * Cuando algo se mueve, se copia o se quita, la elegida sigue siendo la misma opción, esté donde esté. Se la reconoce porque lo que
 * no se tocó es el mismo objeto (`estructura.ts`) o, si en el medio se guardó, por el identificador que le puso BE.
 */
import type { Estructura, LugarDeLaComida, LugarDeLaOpcion, Opcion } from './estructura';

export type Elegidas = Readonly<Record<string, number>>;

const clave = ({ i, j }: LugarDeLaComida): string => `${i}-${j}`;

/** La posición de la elegida de una comida; la primera, si no se eligió otra. */
export const laElegida = (elegidas: Elegidas, lugar: LugarDeLaComida): number => elegidas[clave(lugar)] ?? 0;
export const elegir = (elegidas: Elegidas, { k, ...comida }: LugarDeLaOpcion): Elegidas => ({ ...elegidas, [clave(comida)]: k });

export function seguirLasElegidas(antes: Estructura, ahora: Estructura, elegidas: Elegidas): Elegidas {
  if (antes === ahora) return elegidas;
  const lasDeAntes = Object.entries(elegidas).flatMap(([lugar, k]) => {
    const [i, j] = lugar.split('-').map(Number);
    return antes[i!]?.meals[j!]?.options[k] ?? [];
  });
  const esUnaDe = (o: Opcion, varias: readonly Opcion[]): boolean => varias.some((x) => x === o || (x.optionId !== undefined && x.optionId === o.optionId));
  const nuevas: Record<string, number> = {};
  ahora.forEach((d, i) =>
    d.meals.forEach((m, j) => {
      const enSuLugar = elegidas[clave({ i, j })];
      const suya = antes[i]?.meals[j];
      const laSuya = enSuLugar === undefined ? undefined : suya?.options[enSuLugar];
      // Primero la que ya era de esa comida: que llegue otra elegida de al lado no la cambia.
      const k = [laSuya ? m.options.findIndex((o) => esUnaDe(o, [laSuya])) : -1, m.options.findIndex((o) => esUnaDe(o, lasDeAntes))].find((x) => x >= 0);
      if (k !== undefined) nuevas[clave({ i, j })] = k;
      // La que cambió por dentro (el nombre, sus alimentos) y todavía no se guardó es otro objeto en el mismo lugar.
      else if (enSuLugar !== undefined && suya?.options.length === m.options.length) nuevas[clave({ i, j })] = enSuLugar;
    }),
  );
  return nuevas;
}
