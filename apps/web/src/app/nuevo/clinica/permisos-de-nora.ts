/**
 * Lo que Nora eligió mostrarle a su equipo médico, tal como está ahora: lo que se prende o se apaga en «Con BE» vale para todas las
 * pantallas y las mesas. Vive en la memoria de esta página: al recargar vuelve a lo que estaba, y **nunca se guarda en el navegador**.
 *
 * Una pantalla muestra lo que Nora anotó en BE solo si pasa por `losQueCruzan(usePermisosDeNora(), …)`.
 */
import type { DatoQueCruza, PermisoDeCruce } from '@be/domain/dist/clinica';
import { useSyncExternalStore } from 'react';
import { HOY } from './caso';
import { PERMISOS_DE_NORA } from './caso-seguimiento';

let permisos: readonly PermisoDeCruce[] = PERMISOS_DE_NORA;
const escuchan = new Set<() => void>();
const escuchar = (f: () => void) => {
  escuchan.add(f);
  return () => void escuchan.delete(f);
};
const cambiar = (van: readonly PermisoDeCruce[]): void => {
  permisos = van;
  escuchan.forEach((f) => f());
};

export const permisosDeNora = (): readonly PermisoDeCruce[] => permisos;
/** La lista vigente. La pantalla que la usa se vuelve a dibujar cuando cambia. */
export const usePermisosDeNora = (): readonly PermisoDeCruce[] => useSyncExternalStore(escuchar, permisosDeNora, permisosDeNora);
/** El día que lo apagó, si está apagado y alguna vez lo compartió. */
export const loApago = (van: readonly PermisoDeCruce[], dato: DatoQueCruza): string | null => (loComparte(van, dato) ? null : (van.findLast((p) => p.dato === dato)?.retirado ?? null));
export const loComparte = (van: readonly PermisoDeCruce[], dato: DatoQueCruza): boolean => van.some((p) => p.dato === dato && p.retirado === null);

/** Prende o apaga uno, hoy. Si lo apagó hoy y se arrepintió, vuelve el que estaba, con su fecha. */
export function tocarElPermiso(dato: DatoQueCruza): void {
  const con = (retirado: string | null, nuevo: string | null) => permisos.map((p) => (p.dato === dato && p.retirado === retirado ? { ...p, retirado: nuevo } : p));
  if (loComparte(permisos, dato)) cambiar(con(null, HOY));
  else if (permisos.some((p) => p.dato === dato && p.retirado === HOY)) cambiar(con(HOY, null));
  else cambiar([...permisos, { dato, desde: HOY, hasta: null, retirado: null }]);
}
export const volverALosDeSiempre = (): void => cambiar(PERMISOS_DE_NORA);
