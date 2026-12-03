'use client';

/**
 * DL-218 (pedido de Dirección del 2026-12-03) · los roles de la cuenta, una sola lectura para todo el website: la cuenta
 * (API-ACC-05, con lo que la API informa que puede abrir) y el pedido para ser profesional (API-SPR-02). Los usan el menú
 * «Cuenta» (el cambio de entorno), la barra de la persona, la compuerta de `/pro`, la Cuenta y el Inicio.
 *
 * - **Una lectura por sesión,** compartida: varias pantallas que la piden a la vez esperan la misma.
 * - **Se relee sola:** al volver a la pestaña (no más de una vez cada 20 s), al tocar «Ver si ya se resolvió» y, mientras
 *   hay un pedido esperando, cada dos minutos. Elián tuvo que refrescar a mano para ver el Espacio profesional después de
 *   que Administración aprobó su pedido.
 * - **Una relectura que falla no borra lo que se sabía:** sigue lo último que se leyó.
 * - Mostrar un entorno no autoriza nada: cada operación la decide la API.
 */
import {
  CAPACIDAD_DEL_ESPACIO_PROFESIONAL,
  RELEER_AL_VOLVER_DESPUES_DE_MS,
  RELEER_LOS_ROLES_CADA_MS,
  type MeResponse,
  type MiPedidoParaSerProfesionalResponse,
} from '@be/domain';
import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';
import { useSesion } from './sesion';

export interface Roles {
  readonly cuenta: MeResponse['data'];
  readonly pedido: MiPedidoParaSerProfesionalResponse['data'] | null;
  readonly capacidades: readonly string[];
  readonly esProfesional: boolean;
}

export type LecturaDeRoles = { readonly tipo: 'cargando' } | { readonly tipo: 'error' } | { readonly tipo: 'listo'; readonly roles: Roles };

interface Guardado {
  readonly token: string;
  readonly lectura: LecturaDeRoles;
  readonly leidoEn: number;
}

let guardado: Guardado | null = null;
/** Lo que devuelve una lectura: lo que queda guardado y si esta vez la API respondió (una relectura silenciosa que falla conserva lo anterior). */
export interface Relectura {
  readonly lectura: LecturaDeRoles;
  readonly leyo: boolean;
}

let enCurso: { readonly token: string; readonly promesa: Promise<Relectura> } | null = null;
const oyentes = new Set<() => void>();

function poner(nuevo: Guardado): void {
  guardado = nuevo;
  for (const o of oyentes) o();
}

function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

/**
 * Lee los roles de la sesión. Con `silencioso`, una falla no borra lo que se sabía. Dos pedidos a la vez para la misma
 * sesión esperan la misma lectura.
 */
export function releerRoles(token: string, { silencioso = false }: { readonly silencioso?: boolean } = {}): Promise<Relectura> {
  if (enCurso?.token === token) return enCurso.promesa;
  if (!silencioso || guardado?.token !== token) poner({ token, lectura: guardado?.token === token && guardado.lectura.tipo === 'listo' ? guardado.lectura : { tipo: 'cargando' }, leidoEn: guardado?.leidoEn ?? 0 });
  const promesa = (async (): Promise<Relectura> => {
    const [cuenta, pedido] = await Promise.all([api.consultarCuenta(token), api.miPedidoParaSerProfesional(token)]);
    if (!cuenta.ok) {
      const anterior = guardado?.token === token ? guardado.lectura : null;
      const lectura: LecturaDeRoles = silencioso && anterior?.tipo === 'listo' ? anterior : { tipo: 'error' };
      poner({ token, lectura, leidoEn: Date.now() });
      return { lectura, leyo: false };
    }
    const capacidades = cuenta.datos.data.actorCapabilities;
    const lectura: LecturaDeRoles = {
      tipo: 'listo',
      roles: {
        cuenta: cuenta.datos.data,
        // Sin el pedido (una falla de esa lectura), la cuenta igual sirve: el menú y la compuerta solo miran la capacidad.
        pedido: pedido.ok ? pedido.datos.data : guardado?.token === token && guardado.lectura.tipo === 'listo' ? guardado.lectura.roles.pedido : null,
        capacidades,
        esProfesional: capacidades.includes(CAPACIDAD_DEL_ESPACIO_PROFESIONAL),
      },
    };
    poner({ token, lectura, leidoEn: Date.now() });
    return { lectura, leyo: pedido.ok };
  })().finally(() => {
    if (enCurso?.promesa === promesa) enCurso = null;
  });
  enCurso = { token, promesa };
  return promesa;
}

/** Si hay un pedido para ser profesional esperando (y la cuenta todavía no es profesional). */
export function hayPedidoEsperando(lectura: LecturaDeRoles): boolean {
  return lectura.tipo === 'listo' && !lectura.roles.esProfesional && lectura.roles.pedido?.request?.state === 'PENDING';
}

/** Para las pruebas: olvida lo leído. */
export function olvidarRoles(): void {
  guardado = null;
  enCurso = null;
}

/**
 * Los roles de la sesión de esta pestaña. Lee la primera vez; relee al volver a la pestaña y, mientras hay un pedido
 * esperando, cada {@link RELEER_LOS_ROLES_CADA_MS}. `releer` es para «Ver si ya se resolvió».
 */
export function useRoles(): { readonly lectura: LecturaDeRoles; readonly releer: () => Promise<Relectura> } {
  const { sesion } = useSesion();
  const token = sesion?.token ?? null;
  const actual = useSyncExternalStore(
    suscribir,
    () => guardado,
    () => null,
  );
  const lectura: LecturaDeRoles = token && actual?.token === token ? actual.lectura : { tipo: 'cargando' };

  useEffect(() => {
    if (token && guardado?.token !== token) void releerRoles(token);
  }, [token]);

  // Al volver a la pestaña (otra ventana, otra pestaña, el teléfono que se desbloquea), no más de una vez cada 20 s.
  useEffect(() => {
    if (!token) return;
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return;
      if (guardado?.token === token && Date.now() - guardado.leidoEn < RELEER_AL_VOLVER_DESPUES_DE_MS) return;
      void releerRoles(token, { silencioso: true });
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [token]);

  // Mientras el pedido espera, cada dos minutos: cuando Administración lo resuelve, el menú y la barra cambian solos.
  const esperando = hayPedidoEsperando(lectura);
  useEffect(() => {
    if (!token || !esperando) return;
    // Varias pantallas con su reloj: lee la primera que llega; las demás encuentran la lectura reciente.
    const reloj = window.setInterval(() => {
      if (guardado?.token === token && Date.now() - guardado.leidoEn < RELEER_LOS_ROLES_CADA_MS / 2) return;
      void releerRoles(token, { silencioso: true });
    }, RELEER_LOS_ROLES_CADA_MS);
    return () => window.clearInterval(reloj);
  }, [token, esperando]);

  return { lectura, releer: () => (token ? releerRoles(token, { silencioso: true }) : Promise.resolve({ lectura, leyo: false })) };
}
