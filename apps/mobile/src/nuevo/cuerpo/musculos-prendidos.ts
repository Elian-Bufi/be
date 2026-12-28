/**
 * Si el cuerpo que se mueve prende los músculos que trabajan. Es una preferencia de este aparato, como los colores de la app: se
 * elige una vez y vale para todos los ejercicios. Vienen prendidos. Apagados, el lector de pantalla los sigue nombrando.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const CLAVE = 'be-musculos-prendidos';
let prendidos = true;
let seLeyo = false;
let seEligio = false;
const avisar = new Set<() => void>();

function escuchar(f: () => void): () => void {
  avisar.add(f);
  if (!seLeyo) {
    seLeyo = true;
    AsyncStorage.getItem(CLAVE)
      .then((guardado) => {
        // Lo que se tocó mientras se leía manda sobre lo guardado.
        if (guardado === 'no' && !seEligio) cambiar(false);
      })
      .catch(() => undefined);
  }
  return () => void avisar.delete(f);
}
function cambiar(si: boolean): void {
  prendidos = si;
  for (const f of avisar) f();
}

export const useMusculosPrendidos = (): boolean => useSyncExternalStore(escuchar, () => prendidos);

/** Si el aparato no deja guardar, vale mientras la app esté abierta. */
export function prenderLosMusculos(si: boolean): void {
  seEligio = true;
  cambiar(si);
  AsyncStorage.setItem(CLAVE, si ? 'si' : 'no').catch(() => undefined);
}
