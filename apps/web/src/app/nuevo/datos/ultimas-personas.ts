/**
 * Las últimas fichas que se abrieron, para volver a una desde el buscador o desde la barra. Viven en la memoria de la pestaña: a quién se acompaña no se
 * guarda en el navegador (DL-148, D-5). Al salir de la sesión, o al recargar, se olvidan.
 */
import { useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';

const CUANTAS = 5;
const NINGUNA: readonly string[] = [];
let ultimas = NINGUNA;
const quienesMiran = new Set<() => void>();
function quedan(cuales: readonly string[]): void {
  ultimas = cuales;
  for (const avisar of quienesMiran) avisar();
}
alSalirDeLaSesion(() => quedan(NINGUNA));

export const anotarQueSeAbrio = (identityId: string): void => {
  if (ultimas[0] !== identityId) quedan([identityId, ...ultimas.filter((x) => x !== identityId)].slice(0, CUANTAS));
};
export const lasUltimasQueSeAbrieron = (): readonly string[] => ultimas;

const mirar = (avisar: () => void) => {
  quienesMiran.add(avisar);
  return () => void quienesMiran.delete(avisar);
};
export const useLasUltimasQueSeAbrieron = (): readonly string[] => useSyncExternalStore(mirar, lasUltimasQueSeAbrieron, () => NINGUNA);
