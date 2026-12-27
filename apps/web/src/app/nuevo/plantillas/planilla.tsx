'use client';

/**
 * La planilla de una sesión: cada ejercicio con sus series en filas y cada número debajo de su columna, como en el BE de
 * siempre. Las series iguales que van seguidas ocupan una sola fila; lo que no se indicó es una raya. Con poco lugar, el
 * nombre va en un renglón propio, arriba de sus números.
 */
import { numero } from '@be/domain';
import { Fragment, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import type { LosEjercicios, SesionPerdida } from '../datos/plantillas';
import { Corre } from '../piezas/corre';
import { FotoDelEjercicio } from '../piezas/foto';
import { useMedida } from '../piezas/usar-medida';
import { LoQueSeHace } from './lamina';
import { columnasDe, enAproximaciones, filasDeSeries, type EjercicioLeido, type SesionLeida } from './lectura';

/** Desde cuántos rem entran el nombre y sus números en el mismo renglón. */
const CON_EL_NOMBRE_AL_LADO = 34;

export function Planilla({ sesion, ejercicios, token, sesionPerdida, deCadaUno }: { /** Algo más debajo del nombre de cada ejercicio. */ deCadaUno?: (e: EjercicioLeido) => ReactNode; sesion: SesionLeida; ejercicios: LosEjercicios; token: string; sesionPerdida: SesionPerdida }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const angosta = ancho > 0 && ancho < CON_EL_NOMBRE_AL_LADO * rem;
  const columnas = columnasDe(sesion);
  const numeros = columnas.length + 1;
  const deUno = (e: EjercicioLeido, enBloque: boolean) => {
    const filas = filasDeSeries(e);
    const nombre = (
      <th scope="rowgroup" {...(angosta ? { colSpan: numeros } : { rowSpan: Math.max(1, filas.length) })} className="be-planilla__ejercicio">
        <div>
          <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(e.exerciseId)} />
          <span>
            {e.nombre}
            {e.disponible ? null : (
              <small className="be-planilla__no-esta">
                <Icono nombre="aviso" tamano={15} /> Ya no está en el catálogo
              </small>
            )}
            {e.porArmar > 0 ? <small>{enAproximaciones(e.porArmar)}</small> : null}
            {e.aparte.map((a) => (
              <small key={a}>{a}</small>
            ))}
            {e.nota ? <small>{e.nota}</small> : null}
            {deCadaUno?.(e)}
          </span>
        </div>
      </th>
    );
    return (
      <tbody key={e.clave} data-en-bloque={enBloque ? '' : undefined}>
        {angosta ? <tr>{nombre}</tr> : null}
        {filas.length === 0 ? (
          <tr>
            {angosta ? null : nombre}
            <td colSpan={numeros} className="be-planilla__suelto">
              <LoQueSeHace ejercicio={e} />
            </td>
          </tr>
        ) : (
          filas.map((f, i) => (
            <tr key={i} data-aproximacion={f.aproximacion ? '' : undefined}>
              {i === 0 && !angosta ? nombre : null}
              <td>
                {numero(f.cuantas)}
                {f.aproximacion ? <small> de aproximación</small> : null}
              </td>
              {columnas.map((c) => (
                <td key={c.clave}>
                  {f[c.clave] ?? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="visualmente-oculto">sin indicar</span>
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    );
  };
  return (
    <div ref={ref}>
      <Corre nombre={`Las series de ${sesion.nombre}`}>
        <table className="be-planilla" data-angosta={angosta ? '' : undefined}>
          <caption className="visualmente-oculto">Las series de {sesion.nombre}</caption>
          <thead>
            <tr>
              {angosta ? null : <th scope="col">Ejercicio</th>}
              <th scope="col">Series</th>
              {columnas.map((c) => {
                const { titulo, enLargo } = angosta && c.corto ? { titulo: c.corto, enLargo: c.titulo.toLowerCase() } : c;
                return (
                  <th key={c.clave} scope="col">
                    {titulo}
                    {enLargo ? <span className="visualmente-oculto">: {enLargo}</span> : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          {sesion.partes.map((p, i) => (
            <Fragment key={i}>
              {p.bloque ? (
                <tbody className="be-planilla__bloque">
                  <tr>
                    <th scope="rowgroup" colSpan={angosta ? numeros : numeros + 1}>
                      <span>
                        {p.bloque.nombre}
                        {p.bloque.detalle ? <small> · {p.bloque.detalle}</small> : null}
                      </span>
                    </th>
                  </tr>
                </tbody>
              ) : null}
              {p.ejercicios.map((e) => deUno(e, p.bloque !== null))}
            </Fragment>
          ))}
        </table>
      </Corre>
    </div>
  );
}
