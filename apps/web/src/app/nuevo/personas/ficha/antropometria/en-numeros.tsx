'use client';

/**
 * Todas las tomas en una tabla: una columna por toma, con su fecha para abrirla, y al final cuánto cambió desde la primera.
 * - Están todas. Si no entran, la tabla se corre de costado y empieza por las últimas; el nombre y el cambio quedan a la vista.
 * - Una celda sin valor dice por qué: no se midió, o se anuló. Una corregida lleva su marca, y lo que se tomó de otra manera va aparte: se
 *   lee y no se resta.
 */
import { useLayoutEffect, useRef } from 'react';
import { Corre } from '../../../piezas/corre';
import { useFicha } from '../usar-ficha';
import { cambio, cuandoFue, elEje, elValor, enLaToma, laRestaDicha, SIN_DATO, type Medida, type Toma } from './lectura';
import { Chispa, ElCambio } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

/** Hasta cuántas tomas va también la línea chica: con más, la tabla se corre y quedaría tapada por el nombre. */
const ENTRA_LA_LINEA = 8;

export function EnNumeros({ leido, medidas, mira }: { leido: LoLeido; medidas: readonly Medida[]; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const { tomas } = leido;
  const eje = elEje(tomas);
  const tabla = useRef<HTMLTableElement>(null);
  // Empieza por lo último: lo primero ya lo resume la columna del cambio. Y cada toma ocupa un ancho del que entra una cantidad justa: así
  // no queda ninguna cortada al medio, que se leería como otro número.
  const cuantas = tomas.length;
  useLayoutEffect(() => {
    const suya = tabla.current;
    const caja = suya?.parentElement;
    if (!suya || !caja) return;
    /** Cuánto falta para el final: medir de nuevo no mueve a quien ya se corrió. */
    let faltaba = 0;
    /** Hasta que alguien la corre, la tabla elige dónde empezar. `puesto` es adónde la dejó, para no tomarlo por un gesto de la persona. */
    let corrida = false;
    let puesto = -1;
    const acomodar = () => {
      suya.style.removeProperty('--una-toma');
      const ancho = (th: Element | null | undefined): number => th?.getBoundingClientRect().width ?? 0;
      const delCambio = suya.querySelector('thead .be-antropo-tabla__cambio');
      const pegado = delCambio !== null && getComputedStyle(delCambio).position === 'sticky';
      let entran = Infinity;
      if (caja.scrollWidth > caja.clientWidth + 1) {
        const libre = caja.clientWidth - ancho(suya.querySelector('thead th')) - (pegado ? ancho(delCambio) : 0);
        const laMasAncha = Math.max(...[...suya.querySelectorAll('thead [data-toma]'), ...(pegado ? [] : [delCambio])].map(ancho));
        entran = Math.max(1, Math.floor(libre / laMasAncha));
        suya.style.setProperty('--una-toma', `${libre / entran}px`);
      }
      // Si entra una sola columna y el cambio no queda fijo al costado, se empieza por el valor de la última toma: el cambio solo, sin su
      // número, no dice nada.
      if (!corrida) faltaba = entran === 1 && delCambio !== null && !pegado ? ancho(delCambio) : 0;
      caja.scrollLeft = caja.scrollWidth - caja.clientWidth - faltaba;
      puesto = caja.scrollLeft;
    };
    const alCorrer = () => {
      if (Math.abs(caja.scrollLeft - puesto) < 1) return;
      corrida = true;
      faltaba = caja.scrollWidth - caja.clientWidth - caja.scrollLeft;
    };
    acomodar();
    const observador = new ResizeObserver(acomodar);
    observador.observe(caja);
    caja.addEventListener('scroll', alCorrer, { passive: true });
    // Con la letra de BE los anchos son otros.
    let sigue = true;
    void document.fonts.ready.then(() => (sigue ? acomodar() : undefined));
    return () => {
      sigue = false;
      observador.disconnect();
      caja.removeEventListener('scroll', alCorrer);
    };
  }, [cuantas]);
  // Con una sola toma no hay desde cuándo: la columna diría lo mismo en cada fila.
  const seCompara = tomas.length > 1;
  const conLinea = seCompara && tomas.length <= ENTRA_LA_LINEA;
  const hay = { corregidas: medidas.some((m) => m.puntos.some((p) => p.corregido)), deOtraManera: medidas.some((m) => m.deOtraManera.length > 0), reportadas: medidas.some((m) => m.puntos.some((p) => p.reportado)) };
  return (
    <>
      <Corre nombre="La tabla de sus tomas" pista="Hay más tomas: corré la tabla de costado.">
        <table ref={tabla} className="be-antropo-tabla" data-una={seCompara ? undefined : ''}>
          <caption className="visualmente-oculto">Cada medida en cada toma.{seCompara ? ' En la última columna, cuánto cambió desde la primera.' : ''}</caption>
          <thead>
            <tr>
              <th scope="col">Medida</th>
              {conLinea ? (
                <th scope="col" className="be-antropo-tabla__chispa">
                  <span className="visualmente-oculto">En el tiempo</span>
                </th>
              ) : null}
              {tomas.map((t) => (
                <th key={t.id} scope="col" data-toma="">
                  <button type="button" className="be-antropo-fecha" aria-haspopup="dialog" onClick={() => mira.abrir(t.id, (f) => ({ ...f, medida: null }))}>
                    <span className="visualmente-oculto">Abrir la toma del </span>
                    {cuandoFue(t, hoy)}
                  </button>
                </th>
              ))}
              {seCompara ? (
                <th scope="col" className="be-antropo-tabla__cambio">
                  Desde la primera
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {medidas.map((m) => {
              const c = cambio(m);
              return (
                <tr key={m.clave}>
                  <th scope="row">
                    <button type="button" aria-haspopup="dialog" onClick={() => mira.abrir(m.puntos[m.puntos.length - 1]!.toma, (f) => ({ ...f, medida: m.clave }))}>
                      {m.nombre} <small>{m.unidad || 'índice'}</small>
                      {m.metodo ? <small className="be-antropo-tabla__metodo">{m.metodo}</small> : null}
                    </button>
                  </th>
                  {conLinea ? (
                    <td className="be-antropo-tabla__chispa">
                      <Chispa medida={m} tomas={tomas} eje={eje} />
                    </td>
                  ) : null}
                  {tomas.map((t) => (
                    <Celda key={t.id} medida={m} toma={t} />
                  ))}
                  {seCompara ? (
                    <td className="be-antropo-tabla__cambio">
                      {c ? (
                        <>
                          <ElCambio medida={m} cambio={c} />
                          <span className="visualmente-oculto"> que el {cuandoFue(c.de, hoy)}</span>
                        </>
                      ) : (
                        <small>una sola toma</small>
                      )}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Corre>
      <p className="be-nota be-antropo__clave">
        Tocá una fecha para abrir esa toma.
        {hay.corregidas ? (
          <>
            {' '}
            <i className="be-antropo-tabla__corregida" /> se corrigió después de tomarla.
          </>
        ) : null}
        {hay.reportadas ? ' En cursiva, lo que dijo la persona y no se midió.' : null}
        {hay.deOtraManera ? ' «De otra manera»: con otro protocolo, otro método u otra unidad; no se compara con las demás.' : null}
      </p>
    </>
  );
}

function Celda({ medida: m, toma }: { medida: Medida; toma: Toma }) {
  const hay = enLaToma(m, toma.id);
  if (hay.tipo === 'falta') {
    return (
      <td data-falta="">
        <small>{SIN_DATO[hay.porQue].corto}</small>
      </td>
    );
  }
  const { punto: p } = hay;
  return (
    <td data-dicho={p.reportado ? '' : undefined}>
      {hay.tipo === 'de-otra-manera' ? (
        <>
          {elValor(m, p.valor)}
          <small>de otra manera{hay.punto.unidad !== m.unidad ? `, en ${hay.punto.unidad || 'otra unidad'}` : ''}</small>
        </>
      ) : (
        elValor(m, p.valor)
      )}
      {p.corregido ? (
        <>
          <i className="be-antropo-tabla__corregida" />
          <span className="visualmente-oculto"> (corregida)</span>
        </>
      ) : null}
    </td>
  );
}

/** Lo mismo, de una sola medida: toma por toma, con lo que cambió desde la anterior. De la más nueva a la más vieja. */
export function SusValores({ medida: m, tomas, actual, alAbrir }: { medida: Medida; tomas: readonly Toma[]; actual: string; alAbrir: (tomaId: string) => void }) {
  const { hoy } = useFicha();
  return (
    <ol className="be-toma-valores">
      {[...tomas].reverse().map((t) => {
        const hay = enLaToma(m, t.id);
        const i = m.puntos.findIndex((p) => p.toma === t.id);
        const antes = i > 0 ? m.puntos[i - 1]! : null;
        return (
          <li key={t.id}>
            <button type="button" aria-current={t.id === actual ? 'true' : undefined} onClick={() => alAbrir(t.id)}>
              <span>{cuandoFue(t, hoy)}</span>
              <span data-falta={hay.tipo === 'falta' ? '' : undefined}>
                {hay.tipo === 'falta' ? SIN_DATO[hay.porQue].corto : elValor(m, hay.punto.valor)}
                {hay.tipo === 'de-otra-manera' && hay.punto.unidad !== m.unidad ? ` ${hay.punto.unidad}` : ''}
                {hay.tipo === 'valor' && hay.punto.corregido ? <small> corregida</small> : null}
              </span>
              <small>{hay.tipo === 'de-otra-manera' ? 'de otra manera' : hay.tipo === 'valor' ? antes ? <DesdeLaAnterior medida={m} antes={antes.valor} ahora={hay.punto.valor} /> : 'la primera' : ''}</small>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function DesdeLaAnterior({ medida, antes, ahora }: { medida: Medida; antes: number; ahora: number }) {
  const delta = Number((ahora - antes).toPrecision(12)) || 0;
  return <>{laRestaDicha(medida, delta)}</>;
}
