/**
 * En una computadora, las pestañas de una zona («Hoy · Plan · Registros») van en la cabecera, al lado del título: quedan a
 * la vista aunque la pantalla se desplace y no gastan un renglón del contenido. La pantalla las publica y la cabecera las
 * dibuja, como el pedido (`pedido-en-la-cabecera.ts`): ninguna de las dos conoce a la otra. El día que se mira va con ellas.
 *
 * Avisa solo si cambia lo que se ve. Elegir una va por una referencia, así un clic nunca usa una función vieja.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/** El día que se mira, con lo que hace falta para dibujar sus dos flechas (`dia-que-se-mira.tsx`). */
export interface DiaPublicado {
  readonly texto: string;
  readonly hayAnterior: boolean;
  readonly haySiguiente: boolean;
}

export interface PestanasPublicadas {
  readonly etiqueta: string;
  readonly opciones: readonly { readonly valor: string; readonly texto: string }[];
  readonly valor: string;
  readonly dia?: DiaPublicado;
}

interface Publicadas {
  readonly pestanas: PestanasPublicadas;
  readonly elegir: { readonly current: (valor: string) => void };
  /** Un día para atrás (-1) o para adelante (1). */
  readonly mover?: { readonly current: (dias: -1 | 1) => void };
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

const QUIETO = () => undefined;

/** Para la pantalla: sus pestañas, o `null` si las dibuja ella (en el teléfono). Antes de pintar, para que no parpadeen. */
export function usePestanasEnLaCabecera(pestanas: PestanasPublicadas | null, elegir: (valor: string) => void, mover: (dias: -1 | 1) => void = QUIETO): void {
  const ref = useRef(elegir);
  ref.current = elegir;
  const refDeMover = useRef(mover);
  refDeMover.current = mover;
  useLayoutEffect(() => {
    if (pestanas) enLaCabecera.poner({ pestanas, elegir: ref, mover: refDeMover });
    else enLaCabecera.retirar(ref);
  });
  useEffect(() => () => enLaCabecera.retirar(ref), []);
}

/** Para la cabecera. */
export const usePestanasVigentes = (): Publicadas | null => useSyncExternalStore(enLaCabecera.suscribir, enLaCabecera.leer, enLaCabecera.leer);
