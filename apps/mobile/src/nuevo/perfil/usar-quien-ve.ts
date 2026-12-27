/** La lectura de `lecturas.ts` con su memoria: la usan Perfil, «Quién ve qué» y la pantalla de cada profesional. */
import type { Resultado } from '@be/domain';
import { useCallback } from 'react';
import { api } from '../../api';
import { useLecturaRecordada, type LecturaRecordada } from '../../lecturas';
import { CLAVE_DE_LA_FOTO, leerQuienVe, type FotoDePerfil } from './lecturas';

export function useQuienVe(token: string, sesionPerdida: (r: Resultado<unknown>) => boolean): LecturaRecordada<FotoDePerfil> {
  return useLecturaRecordada(token, CLAVE_DE_LA_FOTO, useCallback(() => leerQuienVe(api, token), [token]), sesionPerdida);
}
