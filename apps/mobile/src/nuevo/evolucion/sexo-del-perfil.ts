/** DL-208: la figura sigue el sexo del perfil. `undefined` mientras se lee; `null` si no lo dijo o no se pudo leer. */
import type { Resultado, SexoParaLosCalculos } from '@be/domain';
import { useCallback } from 'react';
import { api } from '../../api';
import { useLecturaRecordada } from '../../lecturas';

export function useSexoDelPerfil(token: string, sesionPerdida: (r: Resultado<unknown>) => boolean): { readonly sexoDelPerfil: SexoParaLosCalculos | null | undefined } {
  const { r } = useLecturaRecordada(token, 'perfil-propio', useCallback(() => api.consultarPerfilPropio(token), [token]), sesionPerdida);
  return { sexoDelPerfil: r === null ? undefined : r.ok ? (r.datos.data.sex ?? null) : null };
}
