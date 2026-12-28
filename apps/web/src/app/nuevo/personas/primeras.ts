/**
 * A quién le falta la primera sesión, sin React (`test/nuevo-primeras-sesiones.test.mjs`). Se mira a quienes comparten Entrenamiento:
 * - quien empezó hace poco y no la tiene registrada, está **por hacer**;
 * - quien la tiene, **hecha**, con su día;
 * - quien ya venía de antes, aparte: también le sirve al volver de un parate, pero no es algo que falte.
 */
import type { EvaluacionDeEntrenamiento } from '@be/domain';
import type { PersonaDelDirectorio } from '../../pro/directorio';
import { CONTEXTO } from './ficha/entrenamiento/primera/guardado';

/** Hasta cuándo se la considera recién llegada a Entrenamiento. */
const DIAS_DE_RECIEN = 90;
const UN_DIA = 86_400_000;

export interface UnaDeEntrenamiento {
  readonly id: string;
  readonly nombre: string;
  /** Desde cuándo comparte Entrenamiento. */
  readonly desde: string;
}

/** Quienes comparten Entrenamiento, las más nuevas primero: las que recién empiezan y las que ya venían. */
export function deEntrenamiento(personas: readonly Pick<PersonaDelDirectorio, 'identityId' | 'nombre' | 'vinculos'>[], ahora: number): { readonly recientes: readonly UnaDeEntrenamiento[]; readonly deAntes: readonly UnaDeEntrenamiento[] } {
  const todas = personas
    .flatMap((p): UnaDeEntrenamiento[] => {
      const v = p.vinculos.find((x) => x.alcance === 'ENTRENAMIENTO' && x.conAcceso);
      return v ? [{ id: p.identityId, nombre: p.nombre, desde: v.desde }] : [];
    })
    .sort((a, b) => b.desde.localeCompare(a.desde));
  const reciente = (p: UnaDeEntrenamiento) => ahora - Date.parse(p.desde) <= DIAS_DE_RECIEN * UN_DIA;
  return { recientes: todas.filter(reciente), deAntes: todas.filter((p) => !reciente(p)) };
}

const DE_LA_PRIMERA: ReadonlySet<string> = new Set(Object.values(CONTEXTO));

/** Cuándo la hizo: la última registrada. `null`, ninguna. */
export const cuandoLaHizo = (evaluaciones: readonly Pick<EvaluacionDeEntrenamiento, 'occurredAt' | 'context'>[]): string | null =>
  evaluaciones.reduce<string | null>((ultima, e) => (e.context && DE_LA_PRIMERA.has(e.context) && (ultima === null || e.occurredAt > ultima) ? e.occurredAt : ultima), null);
