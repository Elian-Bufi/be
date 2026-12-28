'use client';

/** Por dónde va la plata del mes: cada línea son $ 20.000 que salen de las cuotas y llegan a alguien. */
import { useState } from 'react';
import { useMedida } from '../../../nuevo/piezas/usar-medida';
import { dePila, pesos, repartoDelMes } from './cuentas';
import { EQUIPO, PERSONAS, PRECIO } from './muestra';

const CADA_LINEA = 20000;
const PASO = 5;
/** Alto de cada línea, en rem. */
const LINEA = 0.23;
const DE_ENTRADA: Readonly<Record<string, number>> = Object.fromEntries(EQUIPO.map((p) => [p.id, p.parte]));

export function Cobros() {
  const [partes, setPartes] = useState(DE_ENTRADA);
  const [elegida, setElegida] = useState('tv');
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const mes = repartoDelMes(PERSONAS, partes, PRECIO);
  const quien = EQUIPO.find((p) => p.id === elegida) ?? EQUIPO[0];
  const parte = partes[quien.id] ?? 0;
  const mover = (d: number) => setPartes((antes) => ({ ...antes, [quien.id]: Math.max(0, Math.min(100, (antes[quien.id] ?? 0) + d)) }));

  const destinos = [
    ...EQUIPO.filter((p) => mes.de[p.id] !== undefined).map((p) => ({ id: p.id, nombre: p.nombre, valor: mes.de[p.id] ?? 0, tono: p.area === 'N' ? 'nutricion' : 'entrenamiento', elige: true })),
    { id: 'gimnasio', nombre: 'Queda en el gimnasio', valor: mes.gimnasio, tono: 'gimnasio', elige: false },
    { id: 'falta', nombre: 'Falta cobrar', valor: mes.falta, tono: 'falta', elige: false },
  ].map((d) => ({ ...d, lineas: Math.round(d.valor / CADA_LINEA) }));
  const filas = destinos.map((d) => ({ ...d, alto: Math.max(3.25, d.lineas * LINEA + 1) }));
  const alto = filas.reduce((s, d) => s + d.alto, 0);
  const w = ancho / rem;
  let sale = (alto - filas.reduce((s, d) => s + d.lineas, 0) * LINEA) / 2;
  let arriba = 0;
  const haces = filas.map((d) => {
    const llega = arriba + d.alto / 2 - (d.lineas * LINEA) / 2;
    const trazos = Array.from({ length: d.lineas }, (_, j) => {
      const [y0, y1] = [(sale + j * LINEA).toFixed(3), (llega + j * LINEA).toFixed(3)];
      return `M0 ${y0}C${(w / 2).toFixed(2)} ${y0} ${(w / 2).toFixed(2)} ${y1} ${w.toFixed(2)} ${y1}`;
    }).join('');
    sale += d.lineas * LINEA;
    arriba += d.alto;
    return { id: d.id, tono: d.tono, trazos };
  });

  return (
    <section className="be-inst__banda" aria-labelledby="cobros-titulo">
      <div className="be-inst__dos">
        <div className="be-inst__texto">
          <h2 id="cobros-titulo">Entró la cuota. <em>¿Qué le toca a cada uno?</em></h2>
          <p className="be-inst__bajada">Vas a acordar una parte con cada profesional y BE va a hacer la cuenta con lo que ya entró. Va a anotar los pagos: no va a cobrar ni a mover plata.</p>
          <div className="be-inst-parte">
            <p>
              De la cuota de su área, <b>{quien.nombre}</b> se lleva
            </p>
            <div className="be-inst-paso" role="group" aria-label={`La parte de ${quien.nombre}`}>
              <button type="button" aria-label="Cinco menos" aria-disabled={parte <= 0} onClick={() => mover(-PASO)}>−</button>
              <output aria-live="off">{parte} de 100</output>
              <button type="button" aria-label="Cinco más" aria-disabled={parte >= 100} onClick={() => mover(PASO)}>+</button>
            </div>
          </div>
          <p className="be-inst__dice" aria-live="polite">
            En el mes entraron {pesos(mes.entro)}. Con {parte} de 100, a {dePila(quien.nombre)} le tocan <b>{pesos(mes.de[quien.id] ?? 0)}</b> y en el gimnasio quedan <b>{pesos(mes.gimnasio)}</b>, antes de los gastos.
          </p>
        </div>
        <div>
          <div className="be-inst-caudal">
            <div ref={caja} style={{ height: `${alto}rem` }}>
              {w > 1 ? (
                <svg viewBox={`0 0 ${w.toFixed(2)} ${alto.toFixed(2)}`} aria-hidden="true">
                  {haces.map((h) => (
                    <path key={h.id} d={h.trazos} data-tono={h.tono} data-elegida={h.id === quien.id || undefined} />
                  ))}
                </svg>
              ) : null}
            </div>
            <ul>
              {filas.map((d) => (
                <li key={d.id} style={{ height: `${d.alto}rem` }}>
                  {d.elige ? (
                    <button type="button" aria-pressed={d.id === quien.id} onClick={() => setElegida(d.id)}>
                      <b>{pesos(d.valor)}</b>
                      {d.nombre}
                    </button>
                  ) : (
                    <p>
                      <b>{pesos(d.valor)}</b>
                      {d.nombre}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <p className="be-inst__nota">Pagos de muestra. Cada línea, {pesos(CADA_LINEA)}. Tocá a alguien del equipo para cambiar su parte.</p>
        </div>
      </div>
    </section>
  );
}
