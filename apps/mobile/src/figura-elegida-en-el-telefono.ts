/**
 * La figura con que se dibuja el cuerpo de quien contestó «Prefiero no decirlo» (OK de Elián del 2026-12-29): BE no la deduce
 * de sus mediciones. La elige la persona, si quiere, al mirar sus medidas. Es solo el dibujo: no va a la API, no cambia ninguna
 * cuenta y sus profesionales no la ven.
 *
 * Se guarda cifrada, como la lista de compras, y se borra al cerrar la sesión (App.tsx). En el navegador la clave de cifrado no
 * sobrevive a recargar la página: ahí se vuelve a preguntar.
 */
import type { SexoDeLaLamina } from '@be/domain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { crearAlmacenCifrado } from './almacen-cifrado';
import { almacenSeguro } from './almacen-seguro';
import { aesDeExpo } from './entrenamiento-en-curso';

const CLAVE = 'be.figura-elegida';
const almacen = crearAlmacenCifrado({
  plano: {
    leer: (clave) => AsyncStorage.getItem(clave),
    guardar: (clave, valor) => AsyncStorage.setItem(clave, valor),
    borrar: (clave) => AsyncStorage.removeItem(clave),
  },
  claves: almacenSeguro,
  aes: aesDeExpo,
});

/** `undefined` mientras se lee; `null` si no eligió ninguna. */
let elegida: SexoDeLaLamina | null | undefined;
let pedida = false;
const atentos = new Set<() => void>();
const poner = (nueva: SexoDeLaLamina | null): void => {
  elegida = nueva;
  for (const f of atentos) f();
};
const suscribir = (f: () => void) => {
  atentos.add(f);
  if (!pedida) {
    pedida = true;
    void almacen
      .leer(CLAVE)
      .then((r) => (r.tipo === 'texto' && (r.texto === 'MUJER' || r.texto === 'HOMBRE') ? r.texto : null))
      .catch(() => null)
      // Lo que se elige mientras se lee manda sobre lo leído.
      .then((leida) => elegida === undefined && poner(leida));
  }
  return () => void atentos.delete(f);
};
const actual = () => elegida;

/** De a una: lo borrado al salir no vuelve con una escritura atrasada. */
let cola: Promise<unknown> = Promise.resolve();
const enCola = (f: () => Promise<unknown>): void => {
  cola = cola.then(f).catch(() => undefined);
};

export function elegirLaFigura(sexo: SexoDeLaLamina | null): void {
  poner(sexo);
  enCola(() => (sexo ? almacen.guardar(CLAVE, sexo) : AsyncStorage.removeItem(CLAVE)));
}

export const useFiguraElegida = (): SexoDeLaLamina | null | undefined => useSyncExternalStore(suscribir, actual, actual);
