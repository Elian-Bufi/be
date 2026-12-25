/**
 * Lo que la sesión pone en el marco de la app mientras está a la vista:
 * - **en el pie**, en lugar de los cinco destinos, el avance de toda la sesión (un tramo por serie) y el botón de lo que toca
 *   ahora, siempre en el mismo lugar;
 * - **en la cabecera**, el tiempo con su pausa y «Terminar».
 *
 * La sesión publica los datos y la barra y la cabecera los dibujan: ninguna de las dos conoce a la sesión. Avisa solo si
 * cambia lo que se ve (el tiempo va por minuto): la sesión se dibuja una vez por segundo y el marco no la sigue. Las acciones
 * van por una referencia, así un toque nunca usa una vieja.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { NombreDeIconoNuevo } from '../icono';
import type { EstadoDelArco } from './escena';

export interface PieDeLaSesion {
  readonly tramos: readonly EstadoDelArco[];
  /** Lo que dice el lector de pantalla de los tramos: «5 de 14 series registradas». */
  readonly cuenta: string;
  readonly boton: { readonly texto: string; readonly etiqueta?: string; readonly icono?: NombreDeIconoNuevo };
  /** Junto al botón, por qué todavía no se puede. */
  readonly nota: string | null;
  readonly ocupado: boolean;
  readonly deshabilitado: boolean;
}

export interface MandoDeLaSesion {
  /** «12 min»; `null` si la sesión no lleva reloj (otro día). */
  readonly tiempo: string | null;
  /** Lo que dice el lector del tiempo: «Tiempo de la sesión: 12 min». */
  readonly paraLeer: string;
  readonly pausada: boolean;
  readonly conTerminar: boolean;
}

export interface DatosDelMarco {
  readonly pie: PieDeLaSesion | null;
  readonly mando: MandoDeLaSesion | null;
}

export interface AccionesDelMarco {
  readonly principal: () => void;
  readonly pausa: () => void;
  readonly terminar: () => void;
}

export interface LoPublicado {
  readonly datos: DatosDelMarco;
  readonly acciones: { readonly current: AccionesDelMarco };
}

/** El almacén, sin React: el de la app es uno; las pruebas arman el suyo. */
export function crearMarcoDeLaSesion() {
  let vigente: LoPublicado | null = null;
  let huella = '';
  const oyentes = new Set<() => void>();
  const poner = (nuevo: LoPublicado | null): void => {
    const nueva = nuevo ? JSON.stringify(nuevo.datos) : '';
    if (nueva === huella && vigente?.acciones === nuevo?.acciones) return;
    vigente = nuevo;
    huella = nueva;
    for (const o of [...oyentes]) o();
  };
  return {
    poner,
    /** Al irse una sesión, retira lo suyo y nada más: si ya entró otra, lo de la otra queda. */
    retirar: (acciones: LoPublicado['acciones']): void => {
      if (vigente?.acciones === acciones) poner(null);
    },
    leer: (): LoPublicado | null => vigente,
    suscribir: (oyente: () => void) => {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
  };
}

const marco = crearMarcoDeLaSesion();

/** Para la sesión: lo que va en el marco. Antes de pintar, para que los destinos no parpadeen al entrar. */
export function usePonerEnElMarco(datos: DatosDelMarco, acciones: AccionesDelMarco): void {
  const ref = useRef(acciones);
  ref.current = acciones;
  useLayoutEffect(() => {
    marco.poner({ datos, acciones: ref });
  });
  useEffect(() => () => marco.retirar(ref), []);
}

/** Para la barra y la cabecera. */
export const useMarcoDeLaSesion = (): LoPublicado | null => useSyncExternalStore(marco.suscribir, marco.leer, marco.leer);
