/**
 * Lo que hace `useCambiosSinGuardar` con el aviso de la pestaña, sin React, para probarlo sin renderizar (el jest del
 * repo corre en node, sin teléfono ni navegador).
 *
 * Escucha solo mientras la pantalla declara algo escrito sin guardar: con `que` en `null` no escucha nada. Es lo que
 * recomienda MDN para `beforeunload`, porque un oyente puesto de más puede dejar sin caché de ida y vuelta a la página.
 * Lo que devuelve es el efecto de React: cómo dejar de escuchar (al guardar, al cambiar lo declarado o al desmontar) o
 * `undefined` si no hay nada que limpiar.
 */
import type { RegistroDeCambios } from './registro-de-cambios';

export function avisarMientrasHayCambios(
  que: string | null,
  registro: Pick<RegistroDeCambios, 'pendiente'> | null,
  escuchar: (hayAlgo: () => boolean) => () => void,
): (() => void) | undefined {
  if (!registro || que === null) return undefined;
  // El registro se consulta recién al cerrar: es la suma de lo que declaran todas las pantallas, no solo esta.
  return escuchar(() => registro.pendiente() !== null);
}
