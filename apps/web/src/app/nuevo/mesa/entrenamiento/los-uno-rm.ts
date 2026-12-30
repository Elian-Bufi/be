/** El 1RM vigente de una persona en varios ejercicios (API-RMX-01). */
import type { UnoRMVigente } from '@be/domain';
import { api, type Resultado } from '../../../../lib/api';
import { vigenteDeLosDatos } from '../../../pro/advisees/training/uno-rm-del-ejercicio';

/** Cuántos ejercicios contesta BE por pedido. */
const DE_A = 60;

/** `null`: no se pudieron leer. `'NADA'`: ya no hay a quién contestarle (`seFue`). */
export async function leerLosUnoRM(token: string, personaId: string, ejercicios: readonly string[], seFue: (r: Resultado<unknown>) => boolean): Promise<ReadonlyMap<string, UnoRMVigente> | null | 'NADA'> {
  const hay = new Map<string, UnoRMVigente>();
  for (let n = 0; n < ejercicios.length; n += DE_A) {
    const r = await api.unoRMDeLaPersona(token, personaId, ejercicios.slice(n, n + DE_A));
    if (seFue(r)) return 'NADA';
    if (!r.ok) return null;
    for (const x of r.datos.data) {
      const v = vigenteDeLosDatos(x);
      if (v) hay.set(x.exerciseId, v);
    }
  }
  return hay;
}
