/** Cuándo se vuelve a leer lo que se mira (`usar-al-volver.ts`). En milisegundos. */

/** Entre una lectura y la otra. */
export const UN_RATO = 15_000;
/** Sin tocar nada: quien mira estaba en otra cosa, con la ficha a la vista. */
export const UNA_PAUSA = 20_000;

export const hayQueReleer = (ahora: number, leido: number): boolean => ahora - leido >= UN_RATO;
export const seRetoma = (ahora: number, activo: number): boolean => ahora - activo >= UNA_PAUSA;
