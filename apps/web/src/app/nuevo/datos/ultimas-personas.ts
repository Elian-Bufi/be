/**
 * Las últimas fichas que se abrieron, para volver a una desde el buscador. Viven en la memoria de la pestaña: a quién se acompaña no se
 * guarda en el navegador (DL-148, D-5). Al salir de la sesión, o al recargar, se olvidan.
 */
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';

const CUANTAS = 5;
let ultimas: readonly string[] = [];
alSalirDeLaSesion(() => {
  ultimas = [];
});

export const anotarQueSeAbrio = (identityId: string): void => {
  ultimas = [identityId, ...ultimas.filter((x) => x !== identityId)].slice(0, CUANTAS);
};
export const lasUltimasQueSeAbrieron = (): readonly string[] => ultimas;
