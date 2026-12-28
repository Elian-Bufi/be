'use client';

/** Cuántas semanas: se escribe o se suma y se resta de a una. */
import { Icono } from '../../../../../components/icono';
import { Campo } from '../../../piezas/campo';
import { leerSemanas } from '../semanas';

export function Semanas({ etiqueta, valor, alCambiar, maximo, error }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; maximo: number; error: string | null }) {
  const n = leerSemanas(valor, maximo);
  const paso = (de: 1 | -1) => alCambiar(String(Math.min(maximo, Math.max(1, (n ?? (de > 0 ? 0 : 2)) + de))));
  return (
    <div className="be-mesaent-semanas">
      <Campo etiqueta={etiqueta} valor={valor} alCambiar={alCambiar} maximo={3} soloCifras error={error} />
      <button type="button" className="be-redondo" aria-label="Una semana menos" disabled={n === 1} onClick={() => paso(-1)}>
        <Icono nombre="guion" tamano={18} />
      </button>
      <button type="button" className="be-redondo" aria-label="Una semana más" disabled={n === maximo} onClick={() => paso(1)}>
        <Icono nombre="mas" tamano={18} />
      </button>
    </div>
  );
}
