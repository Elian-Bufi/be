'use client';

/**
 * El salón de un gimnasio (API-MAQ-09 y 10, DL-273): se lee al abrirlo y se guarda solo (`maquinas/salon/guardado.ts`). Cuándo se lee, se
 * guarda y se olvida está en `salones-abiertos.ts`.
 */
import type { Salon } from '@be/domain';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { alSalirDeLaSesion, siQuedaAlgoSinGuardar } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { ComoVa, Guardado } from '../maquinas/salon/guardado';
import { salonesAbiertos } from './salones-abiertos';
import { useSigueAca, type SesionPerdida } from './usar-estante';

const salones = salonesAbiertos(api);
alSalirDeLaSesion(salones.olvidar);
siQuedaAlgoSinGuardar('salon', salones.quedoSinGuardar);

export type LecturaDelSalon = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly texto: string } | { readonly tipo: 'lista'; readonly guardado: Guardado };

/** `alActualizarse`: otra persona lo cambió, acá no había nada sin guardar, y el que se ve pasa a ser el suyo. */
export function useElSalon(token: string, gymId: string, sesionPerdida: SesionPerdida, alActualizarse: (plan: Salon) => void) {
  const [lectura, setLectura] = useState<LecturaDelSalon>({ tipo: 'cargando' });
  const sigue = useSigueAca();
  const avisar = useRef(alActualizarse);
  avisar.current = alActualizarse;
  useEffect(() => salones.conectar(token, sesionPerdida), [token, sesionPerdida]);

  const leer = useCallback(async () => {
    setLectura({ tipo: 'cargando' });
    const r = await salones.abrir(gymId);
    if (!sigue() || r.tipo === 'sin-sesion') return;
    setLectura(r.tipo === 'lista' ? r : { tipo: 'falla', texto: r.texto });
  }, [gymId, sigue]);
  useEffect(() => void leer(), [leer]);

  const guardado = lectura.tipo === 'lista' ? lectura.guardado : null;
  useEffect(() => (guardado ? salones.atender(gymId, guardado, (plan) => avisar.current(plan), { documento: document, ventana: window }) : undefined), [guardado, gymId]);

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
