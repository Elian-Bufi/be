/**
 * DL-245 · las medidas de la figura en las salidas del informe (pedido de Elián del 2026-12-14: la tarjeta de la figura
 * quedaba con la mitad vacía), sin React, para probarlas solas. Cada medida que eligió el profesional, en su orden, con el
 * valor de la toma comparada, el de la toma y el cambio con su unidad:
 * - **sin cambio** cuando la resta da cero, en lugar de «0 cm»; los demás, con su signo de verdad («−0,2 mm»);
 * - **no comparables** si las dos tomas la midieron con unidades distintas (no se restan); «—» si una no la tiene: lo que
 *   falta no es cero;
 * - el nombre distingue las que se llaman igual («Pantorrilla · pliegue»), como en el armado;
 * - la letra de la señal que el profesional puso sobre esa medida, si la hay, para leerla junto al texto.
 */
import type { EvidenciaLeida, HallazgoLeido } from '@be/domain';
import { medidasDeLaFigura, nombreDeLaMedida } from './armado-reglas';
import { diferencia, SIN_CAMBIO, valorConUnidad } from './salidas-reglas';

type Figura = Extract<EvidenciaLeida, { kind: 'FIGURE' }>;

/** Una fila de la lista: la medida, los dos valores y el cambio, ya en palabras. */
export interface MedidaEnLaSalida {
  readonly clave: string;
  readonly nombre: string;
  /** El de la toma comparada (la de antes). */
  readonly antes: string;
  /** El de la toma del hallazgo. */
  readonly ahora: string;
  readonly cambio: string;
  /** Si el cambio es una resta que dio cero. */
  readonly sinCambio: boolean;
  /** Las letras de las señales puestas sobre esta medida, en una de las dos tomas. */
  readonly letras: readonly string[];
}

/** Las filas de la figura de un hallazgo, en el orden en que el profesional eligió las medidas. */
export function medidasEnLaSalida(e: Figura, senales: HallazgoLeido['signals'] = []): MedidaEnLaSalida[] {
  const nombres = medidasDeLaFigura(e.measures.map((m) => m.key));
  const tomas = new Set([e.currentTake.takeId, e.comparedTake.takeId]);
  return e.measures.map((m) => {
    const d = diferencia(m.current, m.compared);
    return {
      clave: m.key,
      nombre: nombreDeLaMedida(m.key, nombres),
      antes: valorConUnidad(m.compared),
      ahora: valorConUnidad(m.current),
      cambio: d ?? (m.current && m.compared ? 'no comparables' : '—'),
      sinCambio: d === SIN_CAMBIO,
      letras: senales.flatMap((s) => (s.kind === 'POINT' && s.siteKey === m.key && s.at.kind === 'TAKE' && tomas.has(s.at.takeId) ? [s.letter] : [])),
    };
  });
}
