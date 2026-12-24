'use client';

/** Mirar una clave de un estante (`estante.ts`) desde una pantalla: la pide si no está y se redibuja cuando llega. */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Resultado } from '../../../lib/api';
import { motivoDeFalla, textoDeFalla, type MotivoDeFalla } from '../../../lib/fallas';
import type { EnElEstante, Estante, Terminada } from './estante';

/** Por qué no se pudo leer. Sin el área no es una falla (esa parte no es para esta cuenta) y lo que no está no va a aparecer reintentando. */
export type PorQueNo = MotivoDeFalla | 'SIN_AREA' | 'NO_ESTA';
export type SesionPerdida = (r: Resultado<unknown>) => boolean;

export const porQueNo = (r: Resultado<unknown>): PorQueNo => (r.ok || r.tipo !== 'API' ? motivoDeFalla(r) : r.codigo === 'ACTION_FORBIDDEN' ? 'SIN_AREA' : r.status === 404 ? 'NO_ESTA' : motivoDeFalla(r));
/** «No pudimos cargar tus plantillas: …», «No encontramos esa plantilla.» */
export const textoDelPorQue = (motivo: PorQueNo, que: string): string => (motivo === 'SIN_AREA' ? 'Esta parte es de un área que tu cuenta no tiene.' : motivo === 'NO_ESTA' ? `No encontramos ${que}.` : textoDeFalla(motivo, que));

const CARGANDO = { tipo: 'cargando' } as const;

/**
 * Con `clave` en `null` (todavía no hace falta), no pide nada. `leer` tiene que ser estable (`useCallback`): si cambia, se
 * vuelve a fijar si hay que pedirla. `releer` reintenta una falla; con `true`, vuelve a pedir aunque ya esté.
 */
export function useDelEstante<V, F>(estante: Estante<V, F>, clave: string | null, leer: () => Promise<Terminada<V, F> | null>): { readonly lectura: EnElEstante<V, F>; readonly releer: (deNuevo?: unknown) => void } {
  const lectura = useSyncExternalStore(
    estante.suscribir,
    () => (clave ? estante.ver(clave) : undefined),
    () => undefined,
  );
  const releer = useCallback(
    (deNuevo: unknown = false) => {
      if (clave) estante.pedir(clave, leer, deNuevo === true);
    },
    [estante, clave, leer],
  );
  useEffect(() => releer(), [releer]);
  return useMemo(() => ({ lectura: lectura ?? CARGANDO, releer }), [lectura, releer]);
}
