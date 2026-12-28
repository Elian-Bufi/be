'use client';

/**
 * Lo que se registra de una persona y no se puede borrar: una evaluación, un objetivo, una serie observada. Si la respuesta se pierde y se
 * cambia algo antes de reintentar, primero se confirma lo que había quedado en duda, con su misma clave (`una-vez.ts`): si no, quedarían
 * las dos en su historia. Lo que se cambió sigue escrito, y se dice cuál de las dos quedó.
 *
 * La duda es de la persona y vive en la pestaña: cerrar la ventana y escribir lo mismo tampoco lo registra otra vez.
 */
import { COPY } from '@be/domain';
import { useCallback, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { mensajeDeFallo } from '../../../lib/intento';
import { mandarOAclarar } from './guardar';
import { altasSinRepetir } from './una-vez';

/** `que`: lo que escribió, sin la hora en que lo manda. Dos con lo mismo son la misma. */
interface Escrita<C> {
  readonly que: string;
  readonly cuerpo: C;
}
type Altas<C> = ReturnType<typeof altasSinRepetir<Escrita<C>>>;

export function altasDeCadaPersona<C>() {
  const todas = new Map<string, Altas<C>>();
  alSalirDeLaSesion(() => todas.clear());
  return (id: string): Altas<C> => {
    const suyas = todas.get(id) ?? altasSinRepetir<Escrita<C>>(nuevaClaveDeIdempotencia, (a, b) => a.que === b.que);
    todas.set(id, suyas);
    return suyas;
  };
}

export interface LoQueSalio<C, T> {
  readonly r: Resultado<T>;
  /** Lo que se mandó de verdad: puede ser lo de antes del corte. */
  readonly cuerpo: C;
  /** Se mandó lo que había quedado en duda, y no lo que ahora está escrito. */
  readonly conLoDeAntes: boolean;
  /** No se sabe si quedó: reintentar manda lo mismo. */
  readonly enDuda: boolean;
  /** Por qué no se pudo. Con la duda, eso es lo que hay que decir: que el servicio no esté no explica qué pasó con lo de antes. */
  readonly noSePudo: string;
}

const esLaMisma = (a: Escrita<unknown>, b: Escrita<unknown>): boolean => a.que === b.que;

/** `clave`: de quién es o, si hace falta separar, de quién y de qué. */
export function useAlta<C>(altas: (clave: string) => Altas<C>, clave: string) {
  const [ventana] = useState(() => ({}));
  return useCallback(
    async <T>(que: string, cuerpo: C, mandar: (cuerpo: C, clave: string) => Promise<Resultado<T>>): Promise<LoQueSalio<C, T>> => {
      const suyas = altas(clave);
      const { r, mando, enDuda } = await mandarOAclarar(suyas, { que, cuerpo }, ventana, esLaMisma, (lo, suClave) => mandar(lo.cuerpo, suClave));
      return { r, cuerpo: mando.cuerpo, conLoDeAntes: mando.que !== que, enDuda, noSePudo: enDuda ? COPY.resultadoIncierto : r.ok ? '' : mensajeDeFallo(r) };
    },
    [altas, clave, ventana],
  );
}
