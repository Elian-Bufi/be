/** Cuánto se quiere saber de cada dibujo. Se elige una vez, queda en este aparato y vale para todos. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { HONDURAS, type Hondura } from './lectura';

const CLAVE = 'be-aprender-hondura';
let vigente: Hondura = 'ves';
let seLeyo = false;
let seEligio = false;
const avisar = new Set<() => void>();

function cambiar(h: Hondura): void {
  vigente = h;
  for (const f of avisar) f();
}
function escuchar(f: () => void): () => void {
  avisar.add(f);
  if (!seLeyo) {
    seLeyo = true;
    AsyncStorage.getItem(CLAVE)
      .then((guardada) => {
        const h = HONDURAS.find((x) => x === guardada);
        // Lo que se tocó mientras se leía manda sobre lo guardado.
        if (h && !seEligio) cambiar(h);
      })
      .catch(() => undefined);
  }
  return () => void avisar.delete(f);
}
export const useHondura = (): Hondura => useSyncExternalStore(escuchar, () => vigente);
export function elegirHondura(h: Hondura): void {
  seEligio = true;
  cambiar(h);
  AsyncStorage.setItem(CLAVE, h).catch(() => undefined);
}
