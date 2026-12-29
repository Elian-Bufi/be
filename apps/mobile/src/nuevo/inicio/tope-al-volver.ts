/**
 * El tope de 12 horas de una sesión (DL-230) cuando el aparato ya no la tiene: en un navegador, lo del entrenamiento se va al
 * volver a entrar, y el aviso no salía nunca. Queda guardado solo el identificador de la última que corrió, y el servidor
 * dice si es de esta persona y si se cerró por el tope. Es lógica pura (`tope-al-volver.test.ts`).
 */
import { esCierrePorTope, type Resultado, type SesionEnCurso, type TiemposDeSesion } from '@be/domain';

export interface LecturasDelTope {
  readonly enCurso: () => Promise<Resultado<{ data: { inProgress: SesionEnCurso | null } }>>;
  readonly tiempos: (draftId: string) => Promise<Resultado<{ data: TiemposDeSesion }>>;
}

/**
 * Una que quedó abierta y que el servidor ya no cuenta como «en curso» pasó las 12 horas: es lo único que la saca de ahí sin
 * un cierre. No se mira ningún reloj de este aparato. También la que ya trae el cierre por el tope.
 */
export const seCerroPorElTope = (tiempos: Pick<TiemposDeSesion, 'state' | 'events'>): boolean => tiempos.state === 'IN_PROGRESS' || tiempos.state === 'PAUSED' || tiempos.events.some((e) => esCierrePorTope(e.event));

/** `avisar`: se cerró por el tope. `olvidar`: terminó de otra manera, o es de otra persona. `esperar`: sigue, o no se sabe. */
export async function queHacerConLaRecordada(draftId: string, api: LecturasDelTope): Promise<'avisar' | 'olvidar' | 'esperar'> {
  // En este orden: si la persona la cierra entre una lectura y la otra, la segunda ya lo dice y no se toma por el tope.
  const c = await api.enCurso();
  if (!c.ok || c.datos.data.inProgress?.draftId === draftId) return 'esperar';
  const t = await api.tiempos(draftId);
  if (!t.ok) return t.tipo === 'API' && t.status === 404 ? 'olvidar' : 'esperar';
  return seCerroPorElTope(t.datos.data) ? 'avisar' : 'olvidar';
}
