'use client';

/**
 * Crítica de Dirección del 2026-12-04: Elián cargó el celular de una persona desde la app, activó un plan nuevo en la web
 * y «Avisale por WhatsApp» le abrió el selector de contactos en vez del número. El perfil (`adviseeProfile` de API-DSH-03)
 * se leía una sola vez, al entrar al área, y al volver a la pestaña solo si había pasado un rato: con la pestaña de la web
 * siempre a la vista (lo cargó en el teléfono), nunca se volvía a leer.
 *
 * Esta relectura trae solo el perfil, cuando hace falta: antes de armar un enlace de WhatsApp (al aparecer «Avisale por
 * WhatsApp», al pasarle el mouse o llegarle con el teclado) y al volver a la pestaña. Sin pedidos de más:
 * - una sola a la vez: si ya hay una en camino, la segunda no sale;
 * - si el perfil se leyó hace menos de `PERFIL_FRESCO_MS` (con esta relectura o con la lectura entera del marco o de la
 *   ficha, que avisan con `anotar`), no sale;
 * - pide API-DSH-03 con el período más corto (hoy): del resumen no se usa nada.
 * Una falla de red no borra el teléfono que ya se tenía; el «no disponible» explícito, sí.
 */
import type { PerfilDelAsesorado } from '@be/domain';
import { useCallback, useEffect, useRef } from 'react';
import { api, type Resultado } from '../../../lib/api';
import { hoyEn, periodoEnInstantes } from './seguimiento/estado';

/** Dentro de este tiempo, el perfil leído vale: pasar el mouse dos veces por el botón no lo pide dos veces. */
export const PERFIL_FRESCO_MS = 5_000;

export interface RelecturaDelPerfil {
  /** Vuelve a leer el perfil, si no se leyó recién y no hay otra lectura en camino. */
  readonly releer: () => void;
  /** La lectura entera (la del marco o la de la ficha) acaba de traer el perfil: cuenta como fresco. */
  readonly anotar: () => void;
}

export function useRelecturaDelPerfil({
  token,
  id,
  sesionPerdida,
  alLeer,
}: {
  token: string | null;
  id: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Lo que llegó: el perfil (o `null` si la persona no cargó nada), o `null` con el «no disponible». */
  alLeer: (perfil: PerfilDelAsesorado | null) => void;
}): RelecturaDelPerfil {
  const ultima = useRef(0);
  const enCamino = useRef(false);
  const vigente = useRef(true);
  // `alLeer` puede cambiar en cada dibujo: se lee de una referencia para que `releer` no cambie por eso.
  const alLeerRef = useRef(alLeer);
  alLeerRef.current = alLeer;
  useEffect(() => {
    vigente.current = true;
    return () => {
      vigente.current = false;
    };
  }, []);
  // Otra persona u otra sesión: lo leído de la anterior no cuenta como fresco, y lo que llegue de ella se descarta.
  const deQuien = useRef(id);
  deQuien.current = id;
  useEffect(() => {
    ultima.current = 0;
  }, [token, id]);

  const releer = useCallback(() => {
    if (!token || !id || enCamino.current || Date.now() - ultima.current < PERFIL_FRESCO_MS) return;
    enCamino.current = true;
    const hoy = hoyEn();
    void api
      .consultarDashboard(token, id, periodoEnInstantes({ preset: null, desde: hoy, hasta: hoy }))
      .then((r) => {
        enCamino.current = false;
        if (!vigente.current || deQuien.current !== id || sesionPerdida(r)) return;
        if (r.ok) {
          ultima.current = Date.now();
          alLeerRef.current(r.datos.data.adviseeProfile ?? null);
        } else if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') alLeerRef.current(null);
      })
      .catch(() => {
        enCamino.current = false;
      });
  }, [token, id, sesionPerdida]);
  const anotar = useCallback(() => {
    ultima.current = Date.now();
  }, []);
  return { releer, anotar };
}
