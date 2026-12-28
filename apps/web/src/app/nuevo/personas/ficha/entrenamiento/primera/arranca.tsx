'use client';

/** Con qué arranca cada ejercicio: lo que probó, la carga elegida y hasta dónde puede moverse en dos semanas. Todo se puede cambiar. */
import { cuentaDelUnoRM, leerNumero, numero } from '@be/domain';
import { useState, type CSSProperties } from 'react';
import type { LosEjercicios } from '../../../../datos/plantillas';
import { Campo } from '../../../../piezas/campo';
import { Foto } from '../trabajo-comun';
import { Cuanto } from './cuanto';
import { suMetodo } from './guardado';
import { arranque, cadaUna, CARGA_MAXIMA, conCadaUna, conSuUnidad, laSerieEnPalabras, mover, type Arranque, type Movimiento } from './regla';
import { conSeries, elegir, type Sesion } from './sesion';

export function ConQueArranca({ sesion, fichas, quieto, alCambiar, alVerLasSeries }: { sesion: Sesion; fichas: LosEjercicios; quieto: boolean; alCambiar: (s: Sesion) => void; alVerLasSeries: (cual: number) => void }) {
  if (conSeries(sesion).length === 0) return <p className="be-vacio">Todavía no hay ninguna serie. Con la primera, acá aparece con qué arranca.</p>;
  return (
    <>
      <ul className="be-primera__arranques">
        {sesion.movimientos.map((m, i) => {
          const a = arranque(sesion.camino, m);
          return a ? <Uno key={m.ejercicio.exerciseId} m={m} a={a} fichas={fichas} quieto={quieto} alElegir={(v) => alCambiar(elegir(sesion, i, v))} alVerLasSeries={() => alVerLasSeries(i)} /> : null;
        })}
      </ul>
      <p className="be-nota">
        El rango es para las primeras dos semanas: es lo que pesan tres repeticiones de error al decir cuántas quedaban, y un escalón como poco.
        {sesion.camino === 'entrena' ? ' Al registrarla, cada 1RM estimado queda como el del ejercicio, y de ahí salen las cargas en % RM.' : ''}
      </p>
      <Campo etiqueta="Tus anotaciones de la sesión" opcional renglones={3} valor={sesion.nota} maximo={4000} deshabilitado={quieto} alCambiar={(nota) => alCambiar({ ...sesion, nota })} />
    </>
  );
}

function Uno({ m, a, fichas, quieto, alElegir, alVerLasSeries }: { m: Movimiento; a: Arranque; fichas: LosEjercicios; quieto: boolean; alElegir: (v: number | null) => void; alVerLasSeries: () => void }) {
  const e = m.ejercicio;
  /** Lo que se está escribiendo; al salir queda, si es un número. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const [noVa, setNoVa] = useState<string | null>(null);
  const tope = e.mide === 'kg' ? CARGA_MAXIMA : e.mide === 'seg' ? 600 : 50;
  const poner = (v: number) => {
    setEscrito(null);
    setNoVa(null);
    alElegir(v === a.daba ? null : v);
  };
  const dejar = () => {
    if (escrito === null) return;
    const v = leerNumero(escrito);
    if (v !== null && v > 0 && v <= tope && (e.mide === 'kg' || Number.isInteger(v))) return poner(v);
    setEscrito(null);
    setNoVa(`«${escrito}» no va: es un número${e.mide === 'kg' ? '' : ' entero'} hasta ${conSuUnidad(e, tope)}. Quedó la de antes.`);
  };
  return (
    <li>
      <Foto exerciseId={e.exerciseId} fichas={fichas} />
      <div className="be-primera__que">
        <h3>{e.nombre}</h3>
        <p className="be-nota">{suMetodo(m, a)}</p>
        {a.unoRM ? <p className="be-nota">{`La cuenta: ${cuentaDelUnoRM({ carga: { value: a.serie.kg, unit: 'kg' }, repeticiones: a.serie.cuanto, rir: a.serie.quedaban })}`}</p> : null}
      </div>
      <Cuanto de={e.nombre} etiqueta={`Arranca con${cadaUna(e) ? ',' : ''}${cadaUna(e)}`} unidad={e.mide === 'kg' ? 'kg' : e.mide === 'seg' ? 's' : 'reps'} valor={escrito ?? numero(a.con, 2)} quieto={quieto} alEscribir={setEscrito} alSalir={dejar} alMover={(para) => poner(mover(e, a.con, para))} />
      <Recta m={m} a={a} />
      <p className="be-primera__rango">
        {noVa ? <span role="alert">{noVa} </span> : null}
        {a.corregir.length > 0 ? (
          <>
            Sin subir hasta corregir: <strong>{a.corregir.map((t) => t.charAt(0).toLowerCase() + t.slice(1)).join(', ')}</strong>.
          </>
        ) : (
          <>
            {a.desde === a.hasta ? 'Sin moverla: ' : 'Puede ir de '}
            <strong>{conSuUnidad(e, a.desde)}</strong> a <strong>{conCadaUna(e, a.hasta)}</strong>.
          </>
        )}
      </p>
      <span className="be-primera__acciones">
        {a.con !== a.daba ? (
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" disabled={quieto} onClick={() => poner(a.daba)} aria-label={`Volver a ${conCadaUna(e, a.daba)} en ${e.nombre}`}>
            {`Volver a ${conSuUnidad(e, a.daba)}`}
          </button>
        ) : null}
        <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={alVerLasSeries} aria-label={`Ver las series de ${e.nombre}`}>
          Ver las series
        </button>
      </span>
    </li>
  );
}

/** Las cargas que probó, sobre una recta, con el rango y la que se eligió. */
function Recta({ m, a }: { m: Movimiento; a: Arranque }) {
  const e = m.ejercicio;
  const valores = m.series.map((s) => (e.mide === 'kg' ? s.kg : s.cuanto));
  const [lo, hi] = [Math.min(...valores, a.desde, a.con), Math.max(...valores, a.hasta, a.con)];
  /** En qué lugar de la recta cae, de 0 a 100. */
  const en = (v: number): number => (hi === lo ? 50 : 4 + (92 * (v - lo)) / (hi - lo));
  return (
    <div className="be-primera__recta" role="img" aria-label={`Probó ${m.series.map((s) => laSerieEnPalabras(e, s)).join('; ')}.`}>
      <span data-rango="" style={{ '--desde': en(a.desde), '--hasta': en(a.hasta) } as CSSProperties} />
      {m.series.map((s, i) => (
        <i key={i} style={{ '--en': en(valores[i]!) } as CSSProperties} data-costo={s.quedaban < (e.mide === 'seg' ? 1 : 2) ? '' : undefined} />
      ))}
      <b style={{ '--en': en(a.con) } as CSSProperties} />
    </div>
  );
}
