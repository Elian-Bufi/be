/**
 * Qué trabaja cada día: una fila por grupo muscular y una casilla por sesión, más fuerte cuantas más series lleva ese día.
 * Los días van numerados, como las sesiones de la plantilla: BE no sabe en qué día de la semana se hace cada una.
 *
 * Al lado va el cuerpo, que muestra la semana entera. Pasando por la columna de un día, el cuerpo muestra solo ese
 * (`alMirarUnDia`). Es un dibujo: para el lector de pantalla no existe, y quien lo usa pone lo mismo en palabras.
 */
import { numero } from '@be/domain';
import { Fragment, type CSSProperties } from 'react';
import { nivelDelDia, type FilaDeLaMatriz } from '../plantillas/lectura';

export function MatrizDeLaSemana({ filas, dia = null, alMirarUnDia }: { filas: readonly FilaDeLaMatriz[]; dia?: number | null; alMirarUnDia?: (dia: number | null) => void }) {
  const dias = filas[0]?.porDia.length ?? 0;
  const mirar = (i: number) => (alMirarUnDia ? { onPointerEnter: () => alMirarUnDia(i) } : {});
  return (
    <span className="be-matriz" style={{ '--dias': Math.max(1, dias) } as CSSProperties} aria-hidden="true" onPointerLeave={alMirarUnDia ? () => alMirarUnDia(null) : undefined}>
      <span className="be-matriz__dia">día</span>
      {Array.from({ length: dias }, (_, i) => (
        <span key={i} className="be-matriz__dia" data-mirado={dia === i ? '' : undefined} {...mirar(i)}>
          {numero(i + 1)}
        </span>
      ))}
      {filas.map((f) => (
        <Fragment key={f.clave}>
          <span className="be-matriz__nombre" data-sin={(dia === null ? f.total : f.porDia[dia]) > 0 ? undefined : ''}>
            {f.nombre}
          </span>
          {f.porDia.map((n, i) => (
            <i key={i} data-nivel={nivelDelDia(n)} data-otro={dia !== null && dia !== i ? '' : undefined} {...mirar(i)} />
          ))}
        </Fragment>
      ))}
    </span>
  );
}

/** «menos ▢▢▢▢ más series»: la leyenda de los cuatro colores. */
export function EscalaDeSeries() {
  return (
    <span className="be-escala">
      <span>menos</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <span>más series</span>
    </span>
  );
}

/** Donde se cuentan las series con barras: qué es una entera y qué es media. */
export function EscalaDeBarras() {
  return (
    <span className="be-escala be-escala--barras">
      <i aria-hidden="true" />
      <span>una serie, si es el principal</span>
      <i aria-hidden="true" />
      <span>media, si acompaña</span>
    </span>
  );
}

/** En una sesión sola el color dice el papel de cada músculo, y no cuántas series lleva. */
export function EscalaDePapeles() {
  return (
    <span className="be-escala be-escala--papeles">
      <i aria-hidden="true" />
      <span>principales</span>
      <i aria-hidden="true" />
      <span>acompañan</span>
    </span>
  );
}
