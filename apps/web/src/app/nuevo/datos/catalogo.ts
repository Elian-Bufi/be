'use client';

/**
 * El catálogo de ejercicios entero, con su clasificación (DL-197). Lo lee una sola vez el mismo que usa la versión anterior
 * (`catalogo-en-la-sesion.ts`): ir de una a la otra no lo vuelve a pedir, y uno que se carga allá aparece acá.
 */
import { enOrdenAlfabetico, type EjercicioEncontrado, type PatronDeMovimiento } from '@be/domain';
import { useCallback, useMemo } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { catalogoDeLaSesion, invalidarElCatalogo } from '../../pro/advisees/training/catalogo-en-la-sesion';
import type { Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface ElCatalogo {
  /** Por orden alfabético. */
  readonly ejercicios: readonly EjercicioEncontrado[];
  /** Falso si la lectura se cortó a mitad: hay más de los que se ven. */
  readonly completo: boolean;
}

const TODOS = 'todos';
const catalogo = estanteDeLaApi<ElCatalogo>(1);
alSalirDeLaSesion(() => catalogo.olvidar());

async function leerElCatalogo(token: string, sesionPerdida: SesionPerdida): Promise<Terminada<ElCatalogo, PorQueNo> | null> {
  let motivo: PorQueNo = 'OTRO';
  const r = await catalogoDeLaSesion<EjercicioEncontrado>(
    token,
    async (cursor) => {
      const p = await api.paginaDelCatalogoDeEjercicios(token, cursor);
      if (sesionPerdida(p)) return { ok: false, motivo: '', sesionPerdida: true };
      if (!p.ok) {
        motivo = porQueNo(p);
        return { ok: false, motivo };
      }
      return { ok: true, data: p.datos.data, hasMore: p.datos.page.hasMore, nextCursor: p.datos.page.nextCursor ?? null };
    },
    enOrdenAlfabetico,
  );
  if (r.tipo === 'sesion-perdida') return null;
  return r.tipo === 'lista' ? { tipo: 'lista', valor: { ejercicios: r.ejercicios, completo: r.completo } } : { tipo: 'falla', motivo };
}

/** Con `haceFalta` en falso (todavía no se va a ver), no pide nada. */
export function useElCatalogo(token: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(() => leerElCatalogo(token, sesionPerdida), [token, sesionPerdida]);
  // Cada vez que hace falta se vuelve a mirar: mientras está vigente no cuesta un pedido, y después trae lo nuevo.
  return useDelEstante<ElCatalogo, PorQueNo>(catalogo, haceFalta ? TODOS : null, leer, 'de-nuevo');
}

/**
 * Se sumó uno: el catálogo se vuelve a leer ya, aunque lo guardado siga vigente, y queda a la vista antes de abrirlo. `null` si no
 * se pudo: el nuevo está en BE, pero todavía no hay cómo mostrarlo.
 */
export async function volverALeerElCatalogo(token: string, sesionPerdida: SesionPerdida): Promise<ElCatalogo | null> {
  invalidarElCatalogo();
  const dejar = catalogo.paraDejar();
  const r = await leerElCatalogo(token, sesionPerdida);
  if (r?.tipo !== 'lista') return null;
  dejar(TODOS, r.valor);
  return r.valor;
}

/**
 * Los que una búsqueda trajo y acá no estaban: uno que se sumó hace un rato, o de una parte del catálogo que no se llegó a leer. Se
 * suman a lo que hay: si BE lo encontró, la pantalla no puede decir que no está.
 */
export function sumarAlCatalogo(filas: readonly EjercicioEncontrado[]): void {
  catalogo.retocar(TODOS, (hay) => {
    const estan = new Set(hay.ejercicios.map((e) => e.exerciseId));
    const nuevos = filas.filter((e) => !estan.has(e.exerciseId));
    // Con el texto de una búsqueda vino por qué nombre coincidió: eso es de esa búsqueda, no del ejercicio.
    return nuevos.length === 0 ? hay : { ...hay, ejercicios: enOrdenAlfabetico([...hay.ejercicios, ...nuevos.map((e) => ({ ...e, matchedAlternativeName: null }))]) };
  });
}

export interface LosMovimientos {
  /**
   * Qué movimiento es cada ejercicio (empuje, tracción…); `null` si todavía no se clasificó. El conjunto entero es `null`
   * mientras se lee o si no llegó completo: una cuenta con la mitad del catálogo no sirve.
   */
  readonly deCada: ReadonlyMap<string, PatronDeMovimiento | null> | null;
  /** Por qué no se pueden contar, si no se pudieron leer. */
  readonly motivo: PorQueNo | null;
  readonly releer: () => void;
}

export function useLosMovimientos(token: string, sesionPerdida: SesionPerdida, haceFalta: boolean): LosMovimientos {
  const { lectura, releer } = useElCatalogo(token, sesionPerdida, haceFalta);
  const todos = lectura.tipo === 'lista' && lectura.valor.completo ? lectura.valor.ejercicios : null;
  const deCada = useMemo(() => (todos ? new Map(todos.map((e) => [e.exerciseId, e.classification?.movementPattern ?? null])) : null), [todos]);
  const motivo = lectura.tipo === 'falla' ? lectura.motivo : lectura.tipo === 'lista' && !lectura.valor.completo ? 'OTRO' : null;
  return { deCada, motivo, releer: () => releer(true) };
}
