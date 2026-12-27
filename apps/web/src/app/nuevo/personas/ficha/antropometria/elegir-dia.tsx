'use client';

/**
 * Elegir un día en un calendario propio: el del navegador abre el del sistema operativo encima de la pantalla.
 * - **Con el teclado:** las flechas se mueven de a un día o de a una semana; Inicio y Fin, a las puntas de la semana; RePág y AvPág, un
 *   mes. Es una sola parada del tabulador.
 * - Los días que todavía no llegaron no se pueden elegir. Los que tienen algo (`conAlgo`) llevan un punto, y quien no lo ve lo oye.
 * - La semana empieza el lunes.
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { diaConSuSemana } from '../../../../../lib/formato';
import { correrElDia, correrElMes, elMes } from './mesa';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function ElegirDia({ etiqueta, valor, hasta, conAlgo, queTienen, alElegir }: { etiqueta: string; valor: string; /** El último que se puede elegir. */ hasta: string; conAlgo: ReadonlySet<string>; /** «hay una toma». */ queTienen: string; alElegir: (dia: string) => void }) {
  const [mirado, setMirado] = useState(valor);
  const [mover, setMover] = useState(false);
  const cuadro = useRef<HTMLDivElement>(null);
  const { titulo, semanas } = elMes(mirado);
  useLayoutEffect(() => {
    if (mover) cuadro.current?.querySelector<HTMLElement>(`[data-dia='${mirado}']`)?.focus();
  }, [mirado, mover]);
  const mirar = (dia: string, conElFoco: boolean) => {
    setMover(conElFoco);
    setMirado(dia > hasta ? hasta : dia);
  };
  const alTeclear = (e: KeyboardEvent) => {
    const enLaSemana = (new Date(`${mirado}T12:00:00Z`).getUTCDay() + 6) % 7;
    const va = {
      ArrowLeft: () => correrElDia(mirado, -1),
      ArrowRight: () => correrElDia(mirado, 1),
      ArrowUp: () => correrElDia(mirado, -7),
      ArrowDown: () => correrElDia(mirado, 7),
      Home: () => correrElDia(mirado, -enLaSemana),
      End: () => correrElDia(mirado, 6 - enLaSemana),
      PageUp: () => correrElMes(mirado, -1),
      PageDown: () => correrElMes(mirado, 1),
    }[e.key];
    if (!va) return;
    e.preventDefault();
    mirar(va(), true);
  };
  const alMesQueViene = correrElMes(`${mirado.slice(0, 7)}-01`, 1) > hasta;
  return (
    <div className="be-tomanueva-dia" role="group" aria-label={etiqueta}>
      <div className="be-tomanueva-dia__mes">
        <button type="button" className="be-redondo" aria-label="El mes anterior" onClick={() => mirar(correrElMes(mirado, -1), false)}>
          <Icono nombre="izquierda" tamano={18} />
        </button>
        <strong aria-live="polite">{titulo}</strong>
        <button type="button" className="be-redondo" aria-label="El mes que sigue" aria-disabled={alMesQueViene || undefined} onClick={() => (alMesQueViene ? undefined : mirar(correrElMes(mirado, 1), false))}>
          <Icono nombre="derecha" tamano={18} />
        </button>
      </div>
      <div ref={cuadro} role="grid" aria-label={titulo} className="be-tomanueva-dia__dias" onKeyDown={alTeclear}>
        <div role="row">
          {DIAS.map((d) => (
            <span key={d} role="columnheader" aria-label={d}>
              {d.slice(0, 2)}
            </span>
          ))}
        </div>
        {semanas.map((s) => (
          <div key={s.find((d) => d !== null)} role="row">
            {s.map((d, i) =>
              d === null ? (
                <span key={i} role="gridcell" />
              ) : (
                <span key={i} role="gridcell" aria-selected={d === valor}>
                  <button type="button" data-dia={d} data-con-algo={conAlgo.has(d) ? '' : undefined} tabIndex={d === mirado ? 0 : -1} aria-pressed={d === valor} disabled={d > hasta} onClick={() => alElegir(d)} onFocus={() => setMirado(d)}>
                    <span aria-hidden="true">{Number(d.slice(8))}</span>
                    <span className="visualmente-oculto">
                      {diaConSuSemana(d)}
                      {d === hasta ? ', hoy' : ''}
                      {conAlgo.has(d) ? `, ${queTienen}` : ''}
                    </span>
                  </button>
                </span>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
