'use client';

/**
 * RR-20 (WP-RESUMEN-Y-REVISIONES): «Comparar con la anterior» en el Historial del plan de cada área. Una pieza común:
 * - **Las dos versiones se leen por su id** con el lector de cada área (la instantánea de cada una, en solo lectura), y
 *   se comparan con la misma función que «Antes de activar» (`compararNutricion` o `compararEntrenamiento`): un solo
 *   criterio para decir qué cambió.
 * - **Todas las diferencias,** sin el tope de cinco renglones de «Antes de activar» (que no cambia: es otro cuadro, con
 *   otro apuro).
 * - **«Cambió el objetivo»** si las dos versiones citan versiones distintas del objetivo, y **«Cambió el plan»** con sus
 *   contadores: se dice qué cambió, sin juzgar si fue un cambio grande o chico.
 * - Una lectura que falla se dice y se reintenta; una versión que ya no se puede leer, también.
 */
import type { Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { motivoDeFalla, textoDeFalla } from '../../../lib/fallas';
import { textoDeLosContadores, type CambiosFrenteALaVigente } from './comparar-versiones';

export const COPY_COMPARAR_CON_LA_ANTERIOR = {
  comparar: 'Comparar con la anterior',
  titulo: (actual: number, anterior: number): string => `La versión ${actual} frente a la ${anterior}`,
  cambioElObjetivo: (actual: number): string => `Cambió el objetivo: la versión ${actual} cita otra versión del objetivo.`,
  mismoObjetivo: 'El objetivo es el mismo en las dos.',
  cambioElPlan: 'Cambió el plan:',
  planSinCambios: 'El plan no cambió.',
  noJuzga: 'Se dice qué cambió, sin juzgar el cambio.',
  sinAcceso: 'Una de las dos versiones no está disponible con tu acceso actual.',
} as const;

const T = COPY_COMPARAR_CON_LA_ANTERIOR;

type Lectura<V> = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly r: Resultado<unknown> } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'lista'; readonly anterior: V; readonly actual: V };

export function ComparacionConLaAnterior<V>({
  numeros,
  leer,
  comparar,
  objetivoDe,
  sesionPerdida,
}: {
  numeros: { readonly actual: number; readonly anterior: number };
  /** Las dos versiones por su id: primero la anterior y después la actual. */
  leer: () => Promise<readonly [Resultado<{ data: V }>, Resultado<{ data: V }>]>;
  /** La comparación de «Antes de activar», de la anterior a la actual. */
  comparar: (anterior: V, actual: V) => CambiosFrenteALaVigente;
  /** La versión del objetivo que cita cada versión del plan. */
  objetivoDe: (v: V) => string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const [lectura, setLectura] = useState<Lectura<V>>({ tipo: 'cargando' });
  const leerAhora = useRef(leer);
  leerAhora.current = leer;
  const cargar = useCallback(async () => {
    setLectura({ tipo: 'cargando' });
    const [a, b] = await leerAhora.current();
    if (sesionPerdida(a) || sesionPerdida(b)) return;
    const falla = !a.ok ? a : !b.ok ? b : null;
    if (falla) {
      const sinAcceso = !falla.ok && falla.tipo === 'API' && (falla.codigo === 'RESOURCE_NOT_FOUND' || falla.status === 403);
      return setLectura(sinAcceso ? { tipo: 'sin-acceso' } : { tipo: 'falla', r: falla });
    }
    if (a.ok && b.ok) setLectura({ tipo: 'lista', anterior: a.datos.data, actual: b.datos.data });
  }, [sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (lectura.tipo === 'cargando') return <Cargando />;
  if (lectura.tipo === 'sin-acceso') return <p className="nota">{T.sinAcceso}</p>;
  if (lectura.tipo === 'falla') return <ErrorConReintento mensaje={textoDeFalla(motivoDeFalla(lectura.r), 'las dos versiones del plan')} onReintentar={() => void cargar()} />;
  const cambios = comparar(lectura.anterior, lectura.actual);
  const otroObjetivo = objetivoDe(lectura.anterior) !== objetivoDe(lectura.actual);
  return (
    <div className="comparacion-de-versiones" data-comparacion={`${numeros.anterior}-${numeros.actual}`}>
      <p data-cambio-el-objetivo={otroObjetivo ? '' : undefined}>{otroObjetivo ? T.cambioElObjetivo(numeros.actual) : T.mismoObjetivo}</p>
      {cambios.lista.length === 0 ? (
        <p>{T.planSinCambios}</p>
      ) : (
        <>
          <p className="antes-de-activar__contadores" data-contadores>
            {T.cambioElPlan} <strong>{textoDeLosContadores(cambios)}</strong>
          </p>
          {/* Todas, sin tope: acá se mira con calma lo que cambió entre dos versiones que ya rigieron. */}
          <ul className="antes-de-activar__lista comparacion-de-versiones__lista">
            {cambios.lista.map((t, n) => (
              <li key={n}>{t}</li>
            ))}
          </ul>
        </>
      )}
      <p className="nota">{T.noJuzga}</p>
    </div>
  );
}
