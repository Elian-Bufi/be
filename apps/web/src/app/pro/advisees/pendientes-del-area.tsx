'use client';

/**
 * RR-04 (WP-RESUMEN-Y-REVISIONES): los pendientes del área en su Resumen, con la regla de la ficha (`pendientesDelArea`,
 * packages/domain) y su texto (`textoDeObservacion`): la última revisión sin aplicar, la revisión acordada dentro de los
 * próximos días o vencida, y el borrador del plan.
 * - Sale de lo que el marco del área ya leyó (API-DSH-03, `useResumenDelMarco`): no hay una lectura nueva.
 * - Si eso todavía no llegó, no se pudo leer o el área no está disponible, el bloque no aparece: nunca dice «nada
 *   pendiente» sin saberlo. Sin pendientes, tampoco aparece.
 * - Sin colores de alarma: es una lista de hechos con su acción.
 */
import { fechaCivil, pendientesDelArea, textoDeObservacion, type FormatoDeLaSintesis, type ObservacionDelResumen } from '@be/domain';
import { useMemo } from 'react';
import { diaDelAnioEnCurso } from '../../../lib/formato';
import { useResumenDelMarco } from './marco-del-area';
import { hoyEn } from './seguimiento/estado';

const ZONA = 'America/Argentina/Buenos_Aires';

export interface AccionesDeLosPendientes {
  readonly verRevision: (reviewId: string) => void;
  readonly prepararRevision: () => void;
  readonly abrirPlan: () => void;
}

const TEXTO_DE_LA_ACCION: Readonly<Partial<Record<ObservacionDelResumen['regla'], string>>> = {
  REVISION_SIN_APLICAR: 'Ver la revisión',
  PROXIMA_REVISION: 'Preparar la revisión',
  BORRADOR_SIN_ACTIVAR: 'Abrir el borrador',
};

export function PendientesDelArea({ area, acciones }: { area: 'NUTRICION' | 'ENTRENAMIENTO'; acciones: AccionesDeLosPendientes }) {
  const resumen = useResumenDelMarco();
  const hoy = hoyEn();
  const formato: FormatoDeLaSintesis = useMemo(() => ({ fecha: (f) => diaDelAnioEnCurso(f, hoy), dia: (i) => diaDelAnioEnCurso(fechaCivil(i, ZONA), hoy) }), [hoy]);
  if (resumen === null || resumen === 'nada') return null;
  const dominio = area === 'NUTRICION' ? resumen.nutrition : resumen.training;
  if (!dominio.available) return null;
  const pendientes = pendientesDelArea(area, dominio.summary, hoy);
  if (pendientes.length === 0) return null;
  const hacer = (o: ObservacionDelResumen) => {
    const accion = o.accion;
    if (o.regla === 'REVISION_SIN_APLICAR' && accion?.tipo === 'REVISIONES' && 'reviewId' in accion && typeof accion.reviewId === 'string') return acciones.verRevision(accion.reviewId);
    if (o.regla === 'PROXIMA_REVISION') return acciones.prepararRevision();
    return acciones.abrirPlan();
  };
  return (
    <section className="seccion pendientes-del-area" aria-labelledby={`titulo-pendientes-${area}`} data-pendientes-del-area={area} data-recorrido="pendientes-del-area">
      <h2 id={`titulo-pendientes-${area}`}>Pendientes</h2>
      <ul className="lista-compacta pendientes-del-area__lista">
        {pendientes.map((o) => (
          <li key={o.regla} data-pendiente={o.regla}>
            <span>{textoDeObservacion(o, formato)}</span>{' '}
            <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={() => hacer(o)}>
              {TEXTO_DE_LA_ACCION[o.regla] ?? 'Ver'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
