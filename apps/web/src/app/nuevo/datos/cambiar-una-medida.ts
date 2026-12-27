'use client';

/**
 * Corregir o anular una medida de una toma ya registrada (API-ANT-05 y API-ANT-12). Ninguna de las dos borra nada: el valor que se tomó
 * queda en su historia, y BE vuelve a hacer los cálculos que la usaban.
 * - **Dos veces no.** Si la respuesta no llega se insiste con la misma clave; y mientras no se sepa, el mismo pedido la conserva aunque
 *   se cierre la ventana. El pedido lleva cuántas correcciones había: volver a corregirla después es otro.
 */
import type { Medicion } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClavesPorPedido } from '../../../lib/clave-de-intento';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { motivoDelRechazo } from '../../pro/advisees/anthropometry/rechazos-de-antropometria';
import { conLaDuda, esDeLaApi, insistir, QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import type { SesionPerdida } from './usar-estante';

let claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
alSalirDeLaSesion(() => {
  claves = new ClavesPorPedido(nuevaClaveDeIdempotencia);
});

/** Cambió del otro lado: lo que se ve en la ventana es viejo. */
const CAMBIO = 'Esta medida cambió mientras la tenías abierta. Se volvió a leer: fijate cómo quedó antes de seguir.';

export function useCambiarUnaMedida(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const mandar = useCallback(
    (pedido: readonly unknown[], hacer: (clave: string) => Promise<Resultado<unknown>>): Promise<Quedo | NoSePudo | null> =>
      guardar(async () => {
        const este = JSON.stringify(pedido);
        const clave = claves.actual(este);
        const r = await insistir(() => hacer(clave));
        claves.registrar(este, { ok: r.ok, incierto: esIncierto(r) });
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        return conLaDuda(r, motivoDelRechazo(r)?.texto ?? (esDeLaApi(r, 'RESOURCE_CONFLICT', 'VERSION_CONFLICT') ? CAMBIO : mensajeDeFallo(r)));
      }),
    [guardar, sesionPerdida],
  );
  const corregir = useCallback(
    (m: Medicion, valor: number, motivo: string) =>
      mandar(['corregir', m.measurementId, m.corrections.length, valor, motivo], (clave) =>
        api.corregirMedicion(token, m.evaluationId, { targetId: m.measurementId, reason: motivo, magnitude: { value: valor, unit: m.magnitude.unit } }, clave),
      ),
    [mandar, token],
  );
  const anular = useCallback((m: Medicion, motivo: string) => mandar(['anular', m.measurementId, motivo], (clave) => api.anularMedicion(token, m.measurementId, { reason: motivo }, clave)), [mandar, token]);
  return { guardando, corregir, anular };
}
