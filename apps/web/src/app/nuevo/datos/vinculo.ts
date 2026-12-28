'use client';

/**
 * Pausar, reanudar o terminar el acompañamiento en un área (API-REL-07, 08 y 09). Después de un corte se reintenta con la misma clave: BE
 * no lo hace dos veces. Si el vínculo cambió mientras tanto (lo pausó la otra parte, o ya terminó), no se insiste: hay que volver a mirarlo.
 */
import type { MotivoDeFinalizacion, MotivoDePausa, Vinculo } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { esDeLaApi, noAclara, QUEDO, useGuardar, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { enviosSinRepetir } from './una-vez';
import type { SesionPerdida } from './usar-estante';

export type CambioDelVinculo =
  | { readonly que: 'pausar'; readonly motivo: MotivoDePausa }
  | { readonly que: 'reanudar' }
  | { readonly que: 'terminar'; readonly motivo: Exclude<MotivoDeFinalizacion, 'CIERRE_DE_CUENTA'> };

const envios = enviosSinRepetir<Resultado<unknown>>(nuevaClaveDeIdempotencia, { esIncierto, noAclara });
alSalirDeLaSesion(envios.olvidar);

const CAMBIO = 'Cambió mientras lo mirabas. Ya se volvió a leer: fijate cómo está antes de decidir.';

export function useCambiarElVinculo(token: string, sesionPerdida: SesionPerdida) {
  const { guardando, guardar } = useGuardar();
  const cambiar = useCallback(
    ({ relationshipId: id, version }: Pick<Vinculo, 'relationshipId' | 'version'>, c: CambioDelVinculo) =>
      guardar(async (): Promise<Quedo | NoSePudo | null> => {
        const cual = [id, version, c.que, 'motivo' in c ? c.motivo : ''].join('|');
        const { r, enDuda } = await envios.mandar(cual, (clave) =>
          c.que === 'pausar' ? api.pausarVinculo(token, id, version, c.motivo, clave) : c.que === 'terminar' ? api.finalizarVinculo(token, id, version, c.motivo, clave) : api.reanudarVinculo(token, id, version, clave),
        );
        if (sesionPerdida(r)) return null;
        if (r.ok) return QUEDO;
        if (enDuda) return { noSePudo: 'Se cortó la conexión y no sabemos si quedó. Se está volviendo a leer: si todavía no cambió, reintentá.', enDuda };
        return { noSePudo: esDeLaApi(r, 'VERSION_CONFLICT', 'INVALID_STATE_TRANSITION', 'ACTION_FORBIDDEN') ? CAMBIO : mensajeDeFallo(r) };
      }),
    [token, sesionPerdida, guardar],
  );
  return { guardando, cambiar };
}
