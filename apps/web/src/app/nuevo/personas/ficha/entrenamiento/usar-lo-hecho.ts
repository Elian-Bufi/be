'use client';

/**
 * Lo que hizo la persona que se mira, leído una sola vez para toda la pestaña: lo usan el cuerpo, los registros, el día y el ejercicio.
 * Se lee un año; si Registros pide desde antes, desde ahí.
 */
import { notacionDeLasVersiones, numerosDeVersionDePlan, type NotacionDelEsfuerzo } from '@be/domain';
import { useMemo } from 'react';
import { unAnioAntes, useLasSesiones, type LasSesiones } from '../../../datos/entrenamiento';
import type { EnElEstante } from '../../../datos/estante';
import type { PorQueNo } from '../../../datos/usar-estante';
import { useFicha } from '../usar-ficha';
import { comoCambioCadaUno, diasDelRecorrido, loQueHizo, losEjercicios, porDia, type ComoCambio, type Recorrido, type SesionHecha } from './lectura';

export interface LoHecho extends LasSesiones {
  /** De la más nueva a la más vieja. */
  readonly sesiones: readonly SesionHecha[];
  readonly porDia: ReadonlyMap<string, readonly SesionHecha[]>;
  readonly ejercicios: readonly { readonly clave: string; readonly exerciseId: string | null; readonly nombre: string }[];
  /** Cada ejercicio que hizo, con su carga en cada sesión. */
  readonly cambios: readonly ComoCambio[];
  /** El año que se mira, de a una semana: desde su primera sesión. */
  readonly recorrido: Recorrido;
  /** Con qué se dice el esfuerzo en su plan: RIR o RPE. Lo guardado es siempre el RIR. */
  readonly notacion: NotacionDelEsfuerzo;
  /** El número de cada versión de su plan, por el orden en que se activaron. */
  readonly numeroDe: ReadonlyMap<string, number>;
}
export interface ElPedido {
  readonly lectura: EnElEstante<LoHecho, PorQueNo>;
  readonly releer: (deNuevo?: unknown) => void;
}

export function useLoHecho(desdeAntes: string | null, haceFalta: boolean): ElPedido {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const elAnio = unAnioAntes(hoy);
  const desde = desdeAntes && desdeAntes < elAnio ? desdeAntes : elAnio;
  const { lectura, releer } = useLasSesiones({ token, id, sesionPerdida }, desde, hoy, haceFalta);
  return useMemo(() => {
    if (lectura.tipo !== 'lista') return { lectura, releer };
    const sesiones = loQueHizo(lectura.valor.ejecuciones);
    const versiones = lectura.valor.versiones ?? [];
    const valor: LoHecho = {
      ...lectura.valor,
      sesiones,
      porDia: porDia(sesiones),
      ejercicios: losEjercicios(sesiones),
      cambios: comoCambioCadaUno(sesiones),
      recorrido: diasDelRecorrido(sesiones, lectura.valor.desde, lectura.valor.hasta),
      notacion: notacionDeLasVersiones(versiones),
      numeroDe: numerosDeVersionDePlan(versiones),
    };
    return { lectura: { ...lectura, valor }, releer };
  }, [lectura, releer]);
}
