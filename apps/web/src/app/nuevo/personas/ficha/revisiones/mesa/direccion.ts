/**
 * Lo que dice la dirección con la mesa abierta: qué área se revisa y qué se mira mientras tanto. Lo que se escribe no va nunca: está en el
 * borrador. Sin React ni red (`test/nuevo-revisiones-mesa.test.mjs`).
 */
import { AREAS_CON_REVISION, hrefDeLoQueSeMira, leerLaDireccion, type AreaConRevision, type Mirando } from '../lectura';
import { CUANTO, QUE_COMIDAS, queAreas, type Cuanto, type QueAreas, type QueComidas } from './bandas';

export interface MirandoLaMesa {
  /** Lo que se veía abajo: al cerrarla queda como estaba. */
  readonly pagina: Mirando;
  /** Qué área se revisa; `null`, la mesa está cerrada. */
  readonly preparar: AreaConRevision | null;
  /** `null`: la que se revisa. */
  readonly ve: QueAreas | null;
  readonly comidas: QueComidas;
  /** `null`: lo que haga falta para ver el período entero. */
  readonly cuanto: Cuanto | null;
  /** El día que se abre abajo; `null`, el último con registros. */
  readonly dia: string | null;
  /** La revisión que se abre al cerrarla: la que se acaba de registrar. */
  readonly revision: string | null;
}
const uno = <V extends string>(de: readonly V[], valor: string | null): V | null => de.find((v) => v === valor) ?? null;
export const leerLaMesa = (p: { readonly get: (nombre: string) => string | null }): MirandoLaMesa => ({
  pagina: leerLaDireccion(p),
  preparar: uno(AREAS_CON_REVISION, p.get('preparar')),
  ve: uno(queAreas, p.get('ve')),
  comidas: uno(QUE_COMIDAS.map((c) => c.valor), p.get('comidas')) ?? 'kcal',
  cuanto: uno(CUANTO, p.get('cuanto')),
  dia: /^\d{4}-\d{2}-\d{2}$/.test(p.get('dia') ?? '') ? p.get('dia') : null,
  revision: null,
});
export function hrefDeLaMesaDeRevision({ pagina, preparar, ve, comidas, cuanto, dia, revision }: MirandoLaMesa): string {
  // La mesa mira siempre lo último, aunque en la página se estuviera mirando otro año.
  const href = hrefDeLoQueSeMira(preparar ? { ...pagina, tramo: 0 } : pagina, preparar ? null : revision);
  if (!preparar) return href;
  const q = new URLSearchParams({ preparar, ...(ve && ve !== preparar ? { ve } : {}), ...(comidas !== 'kcal' ? { comidas } : {}), ...(cuanto ? { cuanto } : {}), ...(dia ? { dia } : {}) });
  return `${href}&${q}`;
}
