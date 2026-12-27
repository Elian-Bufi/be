/**
 * Las personas de ejemplo de quien recién empieza (DL-211): las inventa el dominio, con la forma de lo que da la API, y se arman por el
 * mismo camino que las de verdad. Nada de esto sale de la pantalla.
 */
import { carteraDeEjemplo, vinculosDeEjemplo } from '@be/domain';
import { armarElDirectorio } from '../../pro/directorio';
import { juntar, type Persona } from './lectura';

const QUIEN_MIRA = { identityId: 'ejemplo-quien-mira', displayName: 'Vos' };

export function personasDeEjemplo(hoy: string, zona: string): Persona[] {
  const directorio = armarElDirectorio(vinculosDeEjemplo(QUIEN_MIRA, hoy).data, QUIEN_MIRA.identityId, (a) => a.displayName ?? '');
  return juntar(directorio, { hoy, zona, cartera: carteraDeEjemplo(hoy).data.items, cola: [], completo: true });
}
