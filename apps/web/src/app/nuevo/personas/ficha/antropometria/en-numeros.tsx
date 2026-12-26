'use client';

/**
 * Todas las tomas en una tabla: una columna por toma, con su fecha para abrirla, y al final cuánto cambió desde la primera.
 * - Están todas. Si no entran, la tabla se corre de costado y empieza por las últimas; el nombre y el cambio quedan a la vista.
 * - Una celda sin valor dice por qué: no se midió, o se anuló. Una corregida lleva su marca, y lo que se tomó de otra manera va aparte: se
 *   lee y no se resta.
 */
import { useLayoutEffect, useRef } from 'react';
import { Corre } from '../../../piezas/corre';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { cambio, elEje, elValor, enLaToma, laRestaDicha, SIN_DATO, type Medida, type Toma } from './lectura';
import { Chispa, ElCambio, LaClaveDelCambio } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

/** Hasta cuántas tomas va también la línea chica: con más, la tabla se corre y quedaría tapada por el nombre. */
const ENTRA_LA_LINEA = 8;

export function EnNumeros({ leido, medidas, mira }: { leido: LoLeido; medidas: readonly Medida[]; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const { tomas } = leido;
  const eje = elEje(tomas);
  const tabla = useRef<HTMLTableElement>(null);
  // Empieza por lo último: lo primero ya lo resume la columna del cambio.
  useLayoutEffect(() => {
    const caja = tabla.current?.parentElement;
    if (caja) caja.scrollLeft = caja.scrollWidth;
  }, []);
  // Con una sola toma no hay desde cuándo: la columna diría lo mismo en cada fila.
  const seCompara = tomas.length > 1;
  const conLinea = seCompara && tomas.length <= ENTRA_LA_LINEA;
  const hay = { corregidas: medidas.some((m) => m.puntos.some((p) => p.corregido)), deOtraManera: medidas.some((m) => m.deOtraManera.length > 0), reportadas: medidas.some((m) => m.puntos.some((p) => p.reportado)) };
  return (
    <>
      <Corre nombre="La tabla de sus tomas">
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
                <th key={t.id} scope="col">
                  <button type="button" className="be-antropo-fecha" aria-haspopup="dialog" onClick={() => mira.abrir(t.id, (f) => ({ ...f, medida: null }))}>
                    <span className="visualmente-oculto">Abrir la toma del </span>
                    {elDiaCivil(t.dia, hoy)}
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
                          <span className="visualmente-oculto"> que el {elDiaCivil(c.de.dia, hoy)}</span>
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
        {seCompara ? (
          <>
            {' '}
            Desde la primera: <LaClaveDelCambio />
          </>
        ) : null}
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
              <span>{elDiaCivil(t.dia, hoy)}</span>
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
