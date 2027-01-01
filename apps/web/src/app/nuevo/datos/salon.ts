'use client';

/**
 * El salón de un gimnasio (API-MAQ-09 y 10, DL-273): se lee al abrirlo y se guarda solo (`maquinas/salon/guardado.ts`). Lo que no se pudo
 * guardar sigue en la memoria de la pestaña mientras dura la sesión; en el navegador no queda nada.
 */
import type { Salon, SalonGuardado } from '@be/domain';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { guardadoDelSalon, type AlGuardar, type AlLeer, type ComoVa, type Guardado } from '../maquinas/salon/guardado';
import { esDeLaApi } from './guardar';
import { porQueNo, useSigueAca, type PorQueNo, type SesionPerdida } from './usar-estante';

/** Con qué se habla con BE. Al cerrar la sesión se corta: lo que esperaba la pausa no sale con una sesión que ya no está. */
const linea: { token: string; sesionPerdida: SesionPerdida } = { token: '', sesionPerdida: () => false };
const abiertos = new Map<string, Guardado>();
alSalirDeLaSesion(() => {
  abiertos.clear();
  linea.token = '';
});

async function leerElSalon(gymId: string): Promise<AlLeer & { readonly motivo?: PorQueNo }> {
  if (!linea.token) return { tipo: 'sin-sesion' };
  const r = await api.consultarSalon(linea.token, gymId);
  if (linea.sesionPerdida(r)) return { tipo: 'sin-sesion' };
  return r.ok ? { tipo: 'lista', valor: r.datos.data } : { tipo: 'no', motivo: porQueNo(r) };
}

async function guardarElSalon(gymId: string, version: string, plan: Salon): Promise<AlGuardar> {
  if (!linea.token) return { tipo: 'sin-sesion' };
  const r = await api.guardarSalon(linea.token, gymId, { expectedVersion: version, plan });
  if (linea.sesionPerdida(r)) return { tipo: 'sin-sesion' };
  if (r.ok) return { tipo: 'quedo', ...r.datos.data };
  if (esDeLaApi(r, 'VERSION_CONFLICT')) return { tipo: 'otra-version' };
  if (esIncierto(r)) return { tipo: 'incierto' };
  if (esDeLaApi(r, 'MACHINE_REFERENCE_INVALID')) return { tipo: 'no', firme: true, texto: 'Un equipo está unido a una máquina que ya no es de este gimnasio. Separala y se guarda.' };
  return { tipo: 'no', firme: r.tipo === 'API' && r.status >= 400 && r.status < 500 && r.status !== 429, texto: `No se pudo guardar. ${mensajeDeFallo(r)}` };
}

function abrirElSalon(gymId: string, valor: SalonGuardado): Guardado {
  const guardado = guardadoDelSalon(valor, {
    mandar: (version, plan) => guardarElSalon(gymId, version, plan),
    leer: () => leerElSalon(gymId),
    esperar: (hacer, ms) => {
      const t = setTimeout(hacer, ms);
      return () => clearTimeout(t);
    },
  });
  abiertos.set(gymId, guardado);
  return guardado;
}

export type LecturaDelSalon = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly motivo: PorQueNo } | { readonly tipo: 'lista'; readonly guardado: Guardado };

/** `alActualizarse`: otra persona lo cambió, acá no había nada sin guardar, y el que se ve pasa a ser el suyo. */
export function useElSalon(token: string, gymId: string | null, sesionPerdida: SesionPerdida, alActualizarse: (plan: Salon) => void) {
  const [lectura, setLectura] = useState<LecturaDelSalon>({ tipo: 'cargando' });
  const sigue = useSigueAca();
  const avisar = useRef(alActualizarse);
  avisar.current = alActualizarse;
  useEffect(() => void Object.assign(linea, { token, sesionPerdida }), [token, sesionPerdida]);

  const leer = useCallback(async () => {
    if (!gymId) return;
    const abierto = abiertos.get(gymId);
    // Con algo propio sin guardar no se vuelve a leer: se sigue desde ahí.
    if (abierto && abierto.ver().estado !== 'guardado') return setLectura({ tipo: 'lista', guardado: abierto });
    setLectura({ tipo: 'cargando' });
    const r = await leerElSalon(gymId);
    if (!sigue() || r.tipo === 'sin-sesion') return;
    setLectura(r.tipo === 'lista' ? { tipo: 'lista', guardado: abrirElSalon(gymId, r.valor) } : { tipo: 'falla', motivo: r.motivo ?? 'OTRO' });
  }, [gymId, sigue]);
  useEffect(() => void leer(), [leer]);

  const guardado = lectura.tipo === 'lista' ? lectura.guardado : null;
  useEffect(() => {
    if (!guardado || !gymId) return;
    const alVolver = async () => {
      if (document.visibilityState !== 'visible' || guardado.ver().estado !== 'guardado' || !guardado.ver().plan) return;
      const r = await leerElSalon(gymId);
      if (r.tipo === 'lista' && r.valor.plan && guardado.traer(r.valor)) avisar.current(r.valor.plan);
    };
    const alConectarse = () => void (guardado.ver().estado === 'falla' ? guardado.guardarYa() : undefined);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alConectarse);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alConectarse);
      // Al irse, lo que esperaba la pausa sale ya.
      if (guardado.ver().estado === 'pendiente') void guardado.guardarYa();
    };
  }, [guardado, gymId]);

  return { lectura, releer: leer };
}

const NADA = () => () => {};
export function useComoVa(guardado: Guardado | null): ComoVa | null {
  return useSyncExternalStore(
    guardado?.oir ?? NADA,
    () => guardado?.ver() ?? null,
    () => null,
  );
}
