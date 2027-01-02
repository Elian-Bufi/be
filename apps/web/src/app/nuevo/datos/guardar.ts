'use client';

/** Lo que comparten los cambios que se guardan en BE: uno por vez, qué se devuelve si quedó y qué se hace si no se sabe. */
import { useCallback, useRef, useState } from 'react';
import type { Resultado } from '../../../lib/api';
import { esIncierto } from '../../../lib/intento';
import type { NoSePudo } from './habituales';
import { insistirSi, mandarElAlta, mandarEsaAlta, type Alta, type altasSinRepetir } from './una-vez';

export const esDeLaApi = (r: Resultado<unknown>, ...codigos: readonly string[]): boolean => !r.ok && r.tipo === 'API' && codigos.includes(r.codigo);

/** Un cambio por vez: mientras se guarda, su botón espera. */
export function useGuardar() {
  const [guardando, setGuardando] = useState(false);
  const guardar = useCallback(async <R>(hacer: () => Promise<R>): Promise<R> => {
    setGuardando(true);
    try {
      return await hacer();
    } finally {
      setGuardando(false);
    }
  }, []);
  const ocupado = useRef(false);
  /**
   * El freno es inmediato: un segundo toque en el mismo instante no hace nada y devuelve `null`, que es «no hay nada que decir». `guardando`
   * llega recién con el dibujo siguiente: sirve para mostrarlo, y no alcanza para frenar.
   */
  const deAUno = useCallback(
    async <R>(hacer: () => Promise<R>): Promise<R | null> => {
      if (ocupado.current) return null;
      ocupado.current = true;
      try {
        return await guardar(hacer);
      } finally {
        ocupado.current = false;
      }
    },
    [guardar],
  );
  return { guardando, guardar, deAUno };
}

/**
 * Manda un cambio y, si la respuesta no llegó, lo vuelve a mandar igual una sola vez. La clave se calcula antes, afuera de
 * `mandar`: con la misma, BE no lo hace dos veces.
 */
export const insistir = <T>(mandar: () => Promise<Resultado<T>>): Promise<Resultado<T>> => insistirSi(mandar, esIncierto);

/** Una respuesta que, después de un corte, no dice si lo anterior quedó: el servicio falló o pide esperar. */
export const noAclara = (r: Resultado<unknown>): boolean => !r.ok && r.tipo === 'API' && (r.status >= 500 || r.status === 429);

/** Manda un alta con su clave y, si no se sabe si quedó, la conserva para el reintento. */
export const insistirElAlta = <L, T>(altas: ReturnType<typeof altasSinRepetir<L>>, alta: Alta<L>, mandar: (lo: L, clave: string) => Promise<Resultado<T>>) =>
  mandarEsaAlta<L, Resultado<T>>(altas, alta, { mandar: (a) => mandar(a.lo, a.clave), esIncierto, noAclara });

/**
 * Manda lo que se escribió o, si algo de esa ventana quedó en duda, primero aquello. Si BE contesta que aquello no se aceptó, sale lo de
 * ahora: el motivo que se muestra es siempre de lo que está a la vista.
 */
export const mandarOAclarar = <L, T>(
  altas: ReturnType<typeof altasSinRepetir<L>>,
  lo: L,
  ventana: object,
  esElMismo: (a: L, b: L) => boolean,
  mandar: (lo: L, clave: string) => Promise<Resultado<T>>,
  yaSeVe: (enDuda: L) => boolean = () => false,
) => mandarElAlta<L, Resultado<T>>(altas, lo, ventana, { mandar: (a) => mandar(a.lo, a.clave), yaSeVe, esElMismo, salio: (r) => r.ok, esIncierto, noAclara });

/**
 * Lo que no se pudo, en una ventana: el texto y, aparte, si quedó la duda. Cerrar el texto o volver a probar no la borra; la borra una
 * respuesta que la aclara.
 */
export function useLoQueNoSePudo() {
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const anotar = useCallback((r: NoSePudo) => {
    setFalla(r.noSePudo);
    setEnDuda(r.enDuda ?? false);
  }, []);
  /** Algo de acá, que ni se mandó: no toca la duda. */
  const decir = useCallback((texto: string) => setFalla(texto), []);
  const ocultar = useCallback(() => setFalla(null), []);
  /** Quedó: ya no hay nada que decir ni que dudar. */
  const aclarar = useCallback(() => {
    setFalla(null);
    setEnDuda(false);
  }, []);
  return { falla, enDuda, anotar, decir, ocultar, aclarar };
}

/** Para lo que se crea: se puede decir porque el reintento manda lo mismo (`una-vez.ts`). */
export const SIN_SABER_SI_QUEDO = 'No pudimos confirmar si quedó. Reintentá: si ya estaba, no se crea otro.';
/** Por qué no se pudo. Si la respuesta nunca llegó, además queda la duda: puede haber quedado. */
export const conLaDuda = (r: Resultado<unknown>, noSePudo: string): NoSePudo => ({ noSePudo, enDuda: esIncierto(r) });

export type Quedo = { readonly quedo: true };
export const QUEDO: Quedo = { quedo: true };
