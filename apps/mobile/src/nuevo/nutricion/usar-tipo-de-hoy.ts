/**
 * El tipo de día de hoy, recordado en este aparato (`tipo-de-hoy.ts`). La elección sigue siendo la de siempre, que comparten
 * Inicio, «Hoy» y «Plan» (`hoy-nutricional:dia`): acá se guarda y se repite. Lo guardado es la fecha y el código del tipo de
 * día del plan; si ese código no está en el plan de quien entró, no se usa.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { leerElTipoGuardado, pasoDelTipo, type HoyConTipos, type LoRecordado, type TipoRecordado } from './tipo-de-hoy';

const CLAVE = 'be.tipo-de-dia';
let recordado: LoRecordado = { leido: false, guardado: null, cambiando: false };
const atentos = new Set<() => void>();
const poner = (nuevo: Partial<LoRecordado>): void => {
  recordado = { ...recordado, ...nuevo };
  for (const f of atentos) f();
};
const suscribir = (f: () => void) => {
  atentos.add(f);
  return () => void atentos.delete(f);
};
const actual = (): LoRecordado => recordado;
const guardar = (guardado: TipoRecordado | null): void => {
  poner({ leido: true, guardado, cambiando: false });
  // Si el aparato no puede guardar, vale mientras la app esté abierta.
  void (guardado ? AsyncStorage.setItem(CLAVE, JSON.stringify(guardado)) : AsyncStorage.removeItem(CLAVE)).catch(() => undefined);
};
// Lo que se elige mientras se lee manda sobre lo leído.
void AsyncStorage.getItem(CLAVE)
  .then((texto) => recordado.leido || poner({ leido: true, guardado: leerElTipoGuardado(texto) }))
  .catch(() => recordado.leido || poner({ leido: true }));

/** `datos`: los de hoy, o `null` si se mira otro día. `elegirlo`: la elección que ya comparten las pantallas. */
export function useTipoDeHoy(datos: HoyConTipos | null, elegirlo: (tipo: string | undefined) => void): { readonly elegir: (tipo: string | undefined) => void; readonly resolviendo: boolean } {
  const lo = useSyncExternalStore(suscribir, actual, actual);
  const paso = pasoDelTipo(datos, lo);
  const fecha = datos?.date ?? null;
  const tipo = paso.que === 'elegir' ? paso.tipo : null;
  const { que } = paso;
  const elegir = useCallback(
    (nuevo: string | undefined) => {
      if (nuevo === undefined) poner({ cambiando: true });
      else if (fecha) guardar({ fecha, tipo: nuevo });
      elegirlo(nuevo);
    },
    [fecha, elegirlo],
  );
  useEffect(() => {
    if (tipo !== null) elegir(tipo);
    else if (que === 'olvidar') {
      guardar(null);
      elegirlo(undefined);
    }
  }, [que, tipo, elegir, elegirlo]);
  return { elegir, resolviendo: que !== 'nada' };
}
