'use client';

/** Mirar una clave de un estante (`estante.ts`) desde una pantalla: la pide si no está y se redibuja cuando llega. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { Resultado } from '../../../lib/api';
import { motivoDeFalla, textoDeFalla, type MotivoDeFalla } from '../../../lib/fallas';
import { crearEstante, type ComoPedir, type EnElEstante, type Estante, type Terminada } from './estante';

/** Por qué no se pudo leer. Sin el área no es una falla (esa parte no es para esta cuenta) y lo que no está no va a aparecer reintentando. */
export type PorQueNo = MotivoDeFalla | 'SIN_AREA' | 'NO_ESTA';
export type SesionPerdida = (r: Resultado<unknown>) => boolean;

export const porQueNo = (r: Resultado<unknown>): PorQueNo => (r.ok || r.tipo !== 'API' ? motivoDeFalla(r) : r.codigo === 'ACTION_FORBIDDEN' ? 'SIN_AREA' : r.status === 404 ? 'NO_ESTA' : motivoDeFalla(r));
/** «No pudimos cargar tus plantillas: …», «No encontramos esa plantilla.» */
export const textoDelPorQue = (motivo: PorQueNo, que: string): string => (motivo === 'SIN_AREA' ? 'Esta parte es de un área que tu cuenta no tiene.' : motivo === 'NO_ESTA' ? `No encontramos ${que}.` : textoDeFalla(motivo, que));

/** Un estante con lo que da la API. Si al volver a leer dice que no está, o que no es para esta cuenta, lo que se tenía no vale. */
export const estanteDeLaApi = <V>(aLaVez: number): Estante<V, PorQueNo> => crearEstante<V, PorQueNo>(aLaVez, (motivo) => motivo === 'SIN_AREA' || motivo === 'NO_ESTA');

/** Si la pantalla que pidió algo sigue ahí cuando llega la respuesta: si no, lo que venía después ya no corresponde. */
export function useSigueAca(): () => boolean {
  const sigue = useRef(false);
  useEffect(() => {
    sigue.current = true;
    return () => {
      sigue.current = false;
    };
  }, []);
  return useCallback(() => sigue.current, []);
}

const CARGANDO = { tipo: 'cargando' } as const;

/**
 * Con `clave` en `null` (todavía no hace falta), no pide nada. `leer` tiene que ser estable (`useCallback`): si cambia, se
 * vuelve a fijar si hay que pedirla. `como` dice qué hacer al llegar a la pantalla con lo que ya se había leído: usarlo,
 * volver a leerlo con eso a la vista o volver a leerlo sin mostrarlo. `releer` reintenta una falla; con `true`, vuelve a
 * pedir aunque ya esté.
 */
export function useDelEstante<V, F>(
  estante: Estante<V, F>,
  clave: string | null,
  leer: () => Promise<Terminada<V, F> | null>,
  como: ComoPedir = 'si-falta',
): { readonly lectura: EnElEstante<V, F>; readonly releer: (deNuevo?: unknown) => void } {
  const lectura = useSyncExternalStore(
    estante.suscribir,
    () => (clave ? estante.ver(clave) : undefined),
    () => undefined,
  );
  const releer = useCallback(
    (deNuevo: unknown = false) => {
      if (clave) estante.pedir(clave, leer, deNuevo !== true ? 'si-falta' : como === 'si-falta' ? 'de-nuevo' : como);
    },
    [estante, clave, leer, como],
  );
  // Antes de que se pinte: con «de-cero», lo anterior no llega a verse.
  useLayoutEffect(() => {
    if (clave) estante.pedir(clave, leer, como);
  }, [estante, clave, leer, como]);
  return useMemo(() => ({ lectura: lectura ?? CARGANDO, releer }), [lectura, releer]);
}
