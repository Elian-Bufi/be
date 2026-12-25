/**
 * En una computadora, las pestañas de una zona («Hoy · Plan · Registros») van en la cabecera, al lado del título: quedan a
 * la vista aunque la pantalla se desplace y no gastan un renglón del contenido. La pantalla las publica y la cabecera las
 * dibuja, como el pedido (`pedido-en-la-cabecera.ts`): ninguna de las dos conoce a la otra.
 *
 * Avisa solo si cambia lo que se ve. Elegir una va por una referencia, así un clic nunca usa una función vieja.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

export interface PestanasPublicadas {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: string; readonly texto: string }[];
  readonly valor: string;
}

interface Publicadas {
  readonly pestanas: PestanasPublicadas;
  readonly elegir: { readonly current: (valor: string) => void };
}

/** El almacén, sin React: el de la app es uno; las pruebas arman el suyo. */
export function crearPestanasEnLaCabecera() {
  let vigente: Publicadas | null = null;
  let huella = '';
  const oyentes = new Set<() => void>();
  const poner = (nuevas: Publicadas | null): void => {
    const nueva = nuevas ? JSON.stringify(nuevas.pestanas) : '';
    if (nueva === huella && vigente?.elegir === nuevas?.elegir) return;
    vigente = nuevas;
    huella = nueva;
    for (const o of [...oyentes]) o();
  };
  return {
    poner,
    /** Al irse una pantalla retira las suyas y nada más: si ya entró otra, las de la otra quedan. */
    retirar: (elegir: Publicadas['elegir']): void => {
      if (vigente?.elegir === elegir) poner(null);
    },
    leer: (): Publicadas | null => vigente,
    suscribir: (oyente: () => void) => {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
  };
}

const enLaCabecera = crearPestanasEnLaCabecera();

/** Para la pantalla: sus pestañas, o `null` si las dibuja ella (en el teléfono). Antes de pintar, para que no parpadeen. */
export function usePestanasEnLaCabecera(pestanas: PestanasPublicadas | null, elegir: (valor: string) => void): void {
  const ref = useRef(elegir);
  ref.current = elegir;
  useLayoutEffect(() => {
    if (pestanas) enLaCabecera.poner({ pestanas, elegir: ref });
    else enLaCabecera.retirar(ref);
  });
  useEffect(() => () => enLaCabecera.retirar(ref), []);
}

/** Para la cabecera. */
export const usePestanasVigentes = (): Publicadas | null => useSyncExternalStore(enLaCabecera.suscribir, enLaCabecera.leer, enLaCabecera.leer);
