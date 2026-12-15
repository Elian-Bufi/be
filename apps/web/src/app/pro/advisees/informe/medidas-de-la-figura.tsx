'use client';

/**
 * DL-245 · las medidas de la figura al lado de la silueta, en la presentación (pedido de Elián del 2026-12-14: la tarjeta
 * de la figura quedaba con la mitad vacía). Cada medida que eligió el profesional, en su orden: su nombre, el cambio con su
 * unidad («−0,2 mm», «sin cambio») y los dos valores, de la toma comparada a la del hallazgo. La silueta muestra solo un
 * tren y una familia por vez; acá están todas. Las reglas, sin React, en `medidas-de-la-figura-reglas.ts`.
 */
import type { EvidenciaLeida, HallazgoLeido } from '@be/domain';
import { medidasEnLaSalida } from './medidas-de-la-figura-reglas';
import { fechaCorta } from './salidas-reglas';
import './medidas-de-la-figura.css';

export function MedidasDeLaFigura({ evidencia: e, senales }: { evidencia: Extract<EvidenciaLeida, { kind: 'FIGURE' }>; senales: HallazgoLeido['signals'] }) {
  const filas = medidasEnLaSalida(e, senales);
  const desde = e.comparedTake.date ? fechaCorta(e.comparedTake.date) : 'la toma anterior';
  const hasta = e.currentTake.date ? fechaCorta(e.currentTake.date) : 'esta toma';
  return (
    <div className="medidas-de-la-figura" data-medidas-de-la-figura>
      <p className="medidas-de-la-figura__tomas">
        Del <span className="cifra">{desde}</span> al <span className="cifra">{hasta}</span>
      </p>
      <ul className="medidas-de-la-figura__lista">
        {filas.map((f) => (
          <li key={f.clave} className="medidas-de-la-figura__medida" data-sin-cambio={f.sinCambio ? 'si' : undefined}>
            <span className="medidas-de-la-figura__nombre">
              {f.letras.map((l) => (
                <span key={l} className="medidas-de-la-figura__letra" aria-label={`Señal ${l}:`}>
                  {l}
                </span>
              ))}
              {f.nombre}
            </span>
            <b className="medidas-de-la-figura__cambio cifra">{f.cambio}</b>
            <span className="medidas-de-la-figura__valores cifra">
              <span className="visualmente-oculto">{`el ${desde}, `}</span>
              {f.antes}
              <span aria-hidden="true"> → </span>
              <span className="visualmente-oculto">{`; el ${hasta}, `}</span>
              {f.ahora}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
