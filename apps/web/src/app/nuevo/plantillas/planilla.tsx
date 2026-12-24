/**
 * La planilla de una sesión: cada ejercicio con sus series en filas y cada número debajo de su columna, como en el BE de
 * siempre. Las series iguales que van seguidas ocupan una sola fila; lo que no se indicó es una raya.
 */
import { numero } from '@be/domain';
import { Fragment } from 'react';
import { Icono } from '../../../components/icono';
import type { LosEjercicios, SesionPerdida } from '../datos/plantillas';
import { Corre } from '../piezas/corre';
import { FotoDelEjercicio } from '../piezas/foto';
import { LoQueSeHace } from './lamina';
import { columnasDe, filasDeSeries, type EjercicioLeido, type SesionLeida } from './lectura';

export function Planilla({ sesion, ejercicios, token, sesionPerdida }: { sesion: SesionLeida; ejercicios: LosEjercicios; token: string; sesionPerdida: SesionPerdida }) {
  const columnas = columnasDe(sesion);
  const ancho = columnas.length + 1;
  const deUno = (e: EjercicioLeido, enBloque: boolean) => {
    const filas = filasDeSeries(e);
    const nombre = (
      <th scope="rowgroup" rowSpan={Math.max(1, filas.length)} className="be-planilla__ejercicio">
        <div>
          <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(e.exerciseId)} />
          <span>
            {e.nombre}
            {e.disponible ? null : (
              <small className="be-planilla__no-esta">
                <Icono nombre="aviso" tamano={15} /> Ya no está en el catálogo
              </small>
            )}
            {e.aparte.map((a) => (
              <small key={a}>{a}</small>
            ))}
            {e.nota ? <small>{e.nota}</small> : null}
          </span>
        </div>
      </th>
    );
    return (
      <tbody key={e.clave} data-en-bloque={enBloque ? '' : undefined}>
        {filas.length === 0 ? (
          <tr>
            {nombre}
            <td colSpan={ancho} className="be-planilla__suelto">
              <LoQueSeHace ejercicio={e} />
            </td>
          </tr>
        ) : (
          filas.map((f, i) => (
            <tr key={i} data-aproximacion={f.aproximacion ? '' : undefined}>
              {i === 0 ? nombre : null}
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
    <Corre nombre={`Las series de ${sesion.nombre}`}>
      <table className="be-planilla">
        <caption className="visualmente-oculto">Las series de {sesion.nombre}</caption>
        <thead>
          <tr>
            <th scope="col">Ejercicio</th>
            <th scope="col">Series</th>
            {columnas.map((c) => (
              <th key={c.clave} scope="col">
                {c.titulo}
                {c.enLargo ? <span className="visualmente-oculto">: {c.enLargo}</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        {sesion.partes.map((p, i) => (
          <Fragment key={i}>
            {p.bloque ? (
              <tbody className="be-planilla__bloque">
                <tr>
                  <th scope="rowgroup" colSpan={ancho + 1}>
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
  );
}
