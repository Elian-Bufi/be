'use client';

/**
 * El gráfico del período de una revisión registrada (simulacro del 4/12): «con qué información se decidió», a un toque.
 * Nutrición muestra lo indicado y lo registrado día por día (GR-14); Entrenamiento, las sesiones registradas por semana.
 *
 * Se monta a pedido: el gráfico lee lo suyo recién al tocar «Ver el gráfico del período», así abrir Revisiones no suma
 * consultas por cada revisión de la lista (el límite por cuenta de la API protegida).
 */
import { useId, useState, type ReactNode } from 'react';

export const COPY_GRAFICO_DEL_PERIODO = {
  ver: 'Ver el gráfico del período',
  ocultar: 'Ocultar el gráfico del período',
} as const;

export function GraficoDelPeriodo({ children }: { children: () => ReactNode }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="grafico-del-periodo" data-grafico-del-periodo={abierto ? 'abierto' : 'cerrado'}>
      <button type="button" className="boton boton--discreto boton--compacto" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((a) => !a)}>
        {abierto ? COPY_GRAFICO_DEL_PERIODO.ocultar : COPY_GRAFICO_DEL_PERIODO.ver}
      </button>
      <div id={id} hidden={!abierto} className="grafico-del-periodo__contenido">
        {abierto ? children() : null}
      </div>
    </div>
  );
}
