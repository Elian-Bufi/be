/**
 * La lista de compras en el teléfono: para cuántos días y personas, lo tildado y lo que sumó la persona. No va a la API.
 *
 * Sale de su plan, así que se guarda como los borradores de los formularios: cifrada (`almacen-cifrado.ts`), una por cuenta,
 * y se borra al cerrar la sesión (App.tsx). En el navegador la clave de cifrado no sobrevive a recargar la página: ahí la
 * lista vuelve a armarse.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { crearAlmacenCifrado } from './almacen-cifrado';
import { almacenSeguro } from './almacen-seguro';
import { aesDeExpo } from './entrenamiento-en-curso';

const claveDe = (identidadId: string): string => `be.compras.${identidadId}`;
const almacen = crearAlmacenCifrado({
  plano: {
    leer: (clave) => AsyncStorage.getItem(clave),
    guardar: (clave, valor) => AsyncStorage.setItem(clave, valor),
    borrar: (clave) => AsyncStorage.removeItem(clave),
  },
  claves: almacenSeguro,
  aes: aesDeExpo,
});

/** De a una: dos toques seguidos no se pisan, y lo borrado al salir no vuelve con una escritura atrasada. */
let cola: Promise<unknown> = Promise.resolve();
const enCola = <T>(f: () => Promise<T>, siFalla: T): Promise<T> => {
  const una = cola.then(f).catch(() => siFalla);
  cola = una;
  return una;
};

export const comprasEnElTelefono = {
  /** Lo guardado, o `null` si no hay nada o no se puede leer: la lista se arma de cero. */
  leer: (identidadId: string): Promise<string | null> =>
    enCola(async () => {
      const r = await almacen.leer(claveDe(identidadId));
      return r.tipo === 'texto' ? r.texto : null;
    }, null),
  /** Si quedó guardada. Si no se pudo, la lista sigue a la vista igual. */
  guardar: (identidadId: string, texto: string): Promise<boolean> => enCola(async () => (await almacen.guardar(claveDe(identidadId), texto), true), false),
  borrarDeLaCuenta: (identidadId: string): Promise<void> => enCola(() => AsyncStorage.removeItem(claveDe(identidadId)), undefined),
};
