'use client';

/**
 * Lo que Tu semana lee además de lo que ya lee Personas: lo que mandaste y espera una respuesta (los pedidos de vínculo, API-REL-02, y
 * las invitaciones, API-INV-02).
 * - **Van las dos juntas y con una sola falla:** no cambian lo que hay para hacer, y si no se pueden leer se dice en su lugar.
 * - Se lee cada vez que se entra, con lo de la vez anterior a la vista, y después de mandar o de anular una (`invitaciones.ts`).
 */
import { todasLasPaginas } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { lasQueMandaste, type LoQueMandaste } from '../semana/lectura';
import type { Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODO = 'todo';
const mandado = estanteDeLaApi<LoQueMandaste>(1);
alSalirDeLaSesion(() => mandado.olvidar());

async function leerLoQueMandaste(token: string, identidadId: string, sesionPerdida: SesionPerdida): Promise<Terminada<LoQueMandaste, PorQueNo> | null> {
  const [solicitudes, invitaciones] = await Promise.all([
    todasLasPaginas(({ cursor }) => api.consultarSolicitudes(token, { state: 'PENDIENTE', ...(cursor ? { cursor } : {}) })),
    todasLasPaginas((filtro) => api.consultarInvitaciones(token, { state: 'PENDING', ...filtro })),
  ]);
  if (sesionPerdida(solicitudes) || sesionPerdida(invitaciones)) return null;
  if (!solicitudes.ok) return { tipo: 'falla', motivo: porQueNo(solicitudes) };
  if (!invitaciones.ok) return { tipo: 'falla', motivo: porQueNo(invitaciones) };
  return {
    tipo: 'lista',
    valor: { solicitudes: lasQueMandaste(solicitudes.datos.data, identidadId), invitaciones: invitaciones.datos.data, completo: solicitudes.datos.completa && invitaciones.datos.completa },
  };
}

export function useLoQueMandaste(token: string, identidadId: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(() => leerLoQueMandaste(token, identidadId, sesionPerdida), [token, identidadId, sesionPerdida]);
  return useDelEstante<LoQueMandaste, PorQueNo>(mandado, TODO, leer, 'de-nuevo');
}

/**
 * Se mandó o se anuló algo: se lee como está ahora y queda a la vista. Una lectura que venía de antes no lo pisa. Si no se pudo, lo que
 * había queda dicho como de antes.
 */
export function useReleerLoQueMandaste(token: string, identidadId: string, sesionPerdida: SesionPerdida): () => Promise<void> {
  return useCallback(async () => {
    const leer = () => leerLoQueMandaste(token, identidadId, sesionPerdida);
    const dejar = mandado.paraDejar();
    const r = await leer();
    if (r?.tipo === 'lista') dejar(TODO, r.valor);
    else if (r) mandado.pedir(TODO, leer, 'de-nuevo');
  }, [token, identidadId, sesionPerdida]);
}
