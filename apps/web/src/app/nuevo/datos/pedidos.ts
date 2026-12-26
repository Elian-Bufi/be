'use client';

/**
 * Lo que se le pide a una persona desde su ficha: ver sus hábitos (API-HBT-06), ver su plan de otra área (API-RES-05) y un formulario
 * (API-FRM-03).
 * - **Un pedido le llega como novedad a su app:** repetirlo por un corte la molestaría dos veces. La clave de cada uno vive acá y no en
 *   la ventana: cerrarla y volver a pedir lo mismo no manda otro (`lib/clave-de-intento.ts`).
 * - Lo que respondió nunca se dice acá: si lo compartió, se ve; si no, sigue como estaba.
 */
import { type Alcance, type AreaConPlan } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClaveDeIntento } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { conLaDuda, esDeLaApi, insistir, QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import type { DeQuien } from './contexto';

const intentos = { habitos: new ClaveDeIntento(nuevaClaveDeIdempotencia), plan: new ClaveDeIntento(nuevaClaveDeIdempotencia) };
alSalirDeLaSesion(() => {
  for (const i of Object.values(intentos)) i.descartar();
});

/** Manda con la clave de ese intento y la guarda solo si no se sabe si quedó. */
async function conSuClave<T>(intento: ClaveDeIntento, que: readonly unknown[], mandar: (clave: string) => Promise<Resultado<T>>): Promise<Resultado<T>> {
  const clave = intento.actual(JSON.stringify(que));
  const r = await insistir(() => mandar(clave));
  intento.registrar(esIncierto(r));
  return r;
}

/** Hace unos días ya se le pidió, desde otra pestaña u otro equipo: hay que volver a leer. */
export type YaSeHabiaPedido = { readonly yaSeHabiaPedido: true };

/** `null`: se perdió la sesión. */
export function usePedirSusHabitos({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const pedir = useCallback(
    (area: Alcance) =>
      guardar(async (): Promise<Quedo | YaSeHabiaPedido | NoSePudo | null> => {
        const r = await conSuClave(intentos.habitos, [id, area], (clave) => api.pedirAccesoAHabitos(token, id, { scope: area }, clave));
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        return esDeLaApi(r, 'HABITS_ALREADY_SHARED', 'HABITS_ACCESS_REQUEST_TOO_SOON') ? { yaSeHabiaPedido: true } : conLaDuda(r, mensajeDeFallo(r));
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, pedir };
}

/** Pedirle que comparta su plan de otra área. `scope` es la de quien pide: de ahí sale el «para qué» que lee la persona. */
export function usePedirSuPlan({ token, id, sesionPerdida }: DeQuien) {
  const { guardando, guardar } = useGuardar();
  const pedir = useCallback(
    (desde: Alcance, area: AreaConPlan) =>
      guardar(async (): Promise<Quedo | YaSeHabiaPedido | NoSePudo | null> => {
        const r = await conSuClave(intentos.plan, [id, desde, area], (clave) => api.pedirVerElPlan(token, id, { scope: desde, area }, clave));
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        return esDeLaApi(r, 'PLAN_ALREADY_SHARED', 'PLAN_ACCESS_REQUEST_TOO_SOON') ? { yaSeHabiaPedido: true } : conLaDuda(r, mensajeDeFallo(r));
      }),
    [token, id, sesionPerdida, guardar],
  );
  return { guardando, pedir };
}
