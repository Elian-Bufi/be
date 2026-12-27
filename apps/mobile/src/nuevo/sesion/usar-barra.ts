/**
 * Lo que pesa la barra que usa la persona: se elige una vez, en la técnica de un ejercicio con barra, y queda. Es del lugar
 * donde entrena, no un dato suyo: se guarda con las comodidades de la app, y si no se puede leer, es la de 20.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { BARRA_DE_SIEMPRE, BARRAS, type PesoDeLaBarra } from './barra';

const CLAVE = 'be.barra';
let barra: PesoDeLaBarra = BARRA_DE_SIEMPRE;
let leida = false;
const avisar = new Set<() => void>();
const poner = (nueva: PesoDeLaBarra) => {
  barra = nueva;
  for (const f of avisar) f();
};

function escuchar(f: () => void): () => void {
  avisar.add(f);
  if (!leida) {
    leida = true;
    AsyncStorage.getItem(CLAVE)
      .then((texto) => {
        const guardada = BARRAS.find((b) => String(b) === texto);
        if (guardada) poner(guardada);
      })
      .catch(() => undefined);
  }
  return () => void avisar.delete(f);
}

export const useBarra = (): PesoDeLaBarra => useSyncExternalStore(escuchar, () => barra);

export function elegirLaBarra(nueva: PesoDeLaBarra): void {
  poner(nueva);
  AsyncStorage.setItem(CLAVE, String(nueva)).catch(() => undefined);
}
