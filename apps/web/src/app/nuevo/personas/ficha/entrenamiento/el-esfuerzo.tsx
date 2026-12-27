'use client';

/**
 * Qué tan cerca del límite: cada serie con su esfuerzo es un punto, en su semana y en su fila de RIR (o de RPE, si su plan lo dice así). Las
 * filas marcadas son las que pide el plan. Es una tabla: el lector de pantalla lee cuántas hay en cada lugar.
 */
import { numero, type NotacionDelEsfuerzo } from '@be/domain';
import { useMemo, useState } from 'react';
import { diaCivil, diaYMesCivil } from '../../../../../lib/formato';
import { Desplegable } from '../../../piezas/desplegable';
import type { MovimientoDeCadaUno } from '../../../plantillas/comparacion';
import { esfuerzoIndicado, filaDelEsfuerzo, filasDelEsfuerzo, movimientoDe, type ElTrabajo } from './trabajo';

const TODOS = 'todos';

export function ElEsfuerzo({ trabajo: { semanas, series, rirIndicado }, movimientos, miradas, notacion }: { trabajo: ElTrabajo; movimientos: MovimientoDeCadaUno | null; miradas: ReadonlySet<number>; notacion: NotacionDelEsfuerzo }) {
  const [de, setDe] = useState<string>(TODOS);
  const filas = filasDelEsfuerzo(notacion);
  const conEsfuerzo = useMemo(() => series.filter((s) => s.rir !== null), [series]);
  const ejercicios = useMemo(() => {
    const cuantas = new Map<string, { nombre: string; n: number }>();
    for (const s of conEsfuerzo) cuantas.set(s.clave, { nombre: s.nombre, n: (cuantas.get(s.clave)?.n ?? 0) + 1 });
    return [...cuantas].sort((a, b) => b[1].n - a[1].n);
  }, [conEsfuerzo]);
  const cual = ejercicios.some(([clave]) => clave === de) ? de : TODOS;
  const suyas = conEsfuerzo.filter((s) => cual === TODOS || s.clave === cual);
  const sinAnotar = series.filter((s) => s.rir === null && (cual === TODOS || s.clave === cual)).length;
  const indicado = esfuerzoIndicado(rirIndicado.filter((x) => miradas.has(x.semana)), cual === TODOS ? null : cual, filas.length);
  if (series.length === 0) return null;
  return (
    <section className="be-trabajo__esfuerzo" aria-labelledby="trabajo-esfuerzo">
      <header className="be-trabajo__cabeza">
        <h2 id="trabajo-esfuerzo">Qué tan cerca del límite</h2>
        {ejercicios.length > 1 ? (
          <Desplegable
            etiqueta="De qué ejercicio"
            valor={cual}
            opciones={[{ valor: TODOS, texto: 'Todos los ejercicios' }, ...ejercicios.map(([clave, e]) => ({ valor: clave, texto: e.nombre, cuantos: { dice: numero(e.n), seOye: e.n === 1 ? 'una serie' : `${numero(e.n)} series` } }))]}
            alElegir={setDe}
          />
        ) : null}
      </header>
      {suyas.length === 0 ? (
        <p className="be-nota">No anotó el esfuerzo de sus series en estas semanas.</p>
      ) : (
        <>
          <p className="be-nota">
            Cada punto es una serie{movimientos ? ', con el color de su movimiento' : ''}.{indicado ? ' Lo marcado es lo que pide el plan.' : ''}
            {sinAnotar > 0 ? ` De ${sinAnotar === 1 ? 'una serie' : `${numero(sinAnotar)} series`} no anotó el esfuerzo.` : ''}
          </p>
          <table>
            <caption className="visualmente-oculto">Series de cada semana, según su {notacion}</caption>
            <thead>
              <tr>
                <td />
                {semanas.map((s) => (
                  <th key={s.desde} scope="col">
                    <span className="visualmente-oculto">Semana del {diaCivil(s.desde)}</span>
                    <time dateTime={s.desde} aria-hidden="true">
                      {diaYMesCivil(s.desde)}
                    </time>
                  </th>
                ))}
                <th scope="col">
                  <span className="visualmente-oculto">En total</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ rir, texto }) => {
                const deLaFila = suyas.filter((s) => filaDelEsfuerzo(s.rir!, filas.length) === rir);
                const marcada = indicado !== null && rir >= indicado.de && rir <= indicado.a;
                return (
                  <tr key={rir} data-indicada={marcada ? '' : undefined}>
                    <th scope="row">
                      {texto}
                      {marcada ? <span className="visualmente-oculto">, lo indicado</span> : null}
                    </th>
                    {semanas.map((s, i) => {
                      const aca = deLaFila.filter((x) => x.semana === i);
                      return (
                        <td key={s.desde} data-otra={miradas.has(i) ? undefined : ''}>
                          {aca.length > 0 ? <span className="visualmente-oculto">{numero(aca.length)}</span> : null}
                          <span aria-hidden="true">
                            {aca.map((x, k) => (
                              <i key={k} data-movimiento={movimientoDe(x.exerciseId, movimientos)} />
                            ))}
                          </span>
                        </td>
                      );
                    })}
                    <td>{deLaFila.length > 0 ? numero(deLaFila.length) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
