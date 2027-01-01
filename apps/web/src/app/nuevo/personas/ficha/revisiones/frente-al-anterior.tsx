/** Un período al lado del anterior, dato por dato. Ninguno se presenta como mejor: se dicen los dos, y el objetivo si se pidió. */
import { SIN_MEDIA, type FrenteAFrente } from './series';
import { conMayuscula, delAl, elDiaCorto, sinPisarse, type Tramo } from './tiempo';

export function FrenteAlAnterior({ filas, ahora, antes: anterior, hoy }: { filas: readonly FrenteAFrente[] | null; ahora: Tramo; antes: Tramo | null; hoy: string }) {
  if (!filas) return null;
  const antes = sinPisarse(anterior, ahora);
  const enLasDos = anterior && antes && antes.hasta !== anterior.hasta ? (anterior.hasta === ahora.desde ? `El ${elDiaCorto(ahora.desde, hoy)} está en las dos revisiones: acá cuenta en esta.` : 'Los días que están en las dos revisiones cuentan en esta.') : null;
  const sinMedia = filas.some((f) => f.falta === SIN_MEDIA && (f.ahora === null || (antes !== null && f.antes === null)));
  const conObjetivo = filas.some((f) => f.objetivo !== undefined);
  return (
    <>
      <table className="be-rev-frente">
        <caption className="visualmente-oculto">{antes ? 'El período de esta revisión y el de la anterior' : 'El período de esta revisión'}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">
              <i className="be-rev-frente__marca" aria-hidden="true" />
              {conMayuscula(delAl(ahora.desde, ahora.hasta, hoy))}
            </th>
            {antes ? (
              <th scope="col">
                <i className="be-rev-frente__marca be-rev-frente__marca--anterior" aria-hidden="true" />
                La anterior, {delAl(antes.desde, antes.hasta, hoy)}
              </th>
            ) : null}
            {conObjetivo ? <th scope="col">Objetivo</th> : null}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.nombre}>
              <th scope="row">{f.nombre}</th>
              <td data-falta={f.ahora === null ? '' : undefined}>{f.ahora ?? f.falta}</td>
              {antes ? <td data-falta={f.antes === null ? '' : undefined}>{f.antes ?? f.falta}</td> : null}
              {conObjetivo ? <td>{f.objetivo}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {enLasDos ? <p className="be-nota be-rev-frente__nota">{enLasDos}</p> : null}
      {sinMedia ? <p className="be-nota be-rev-frente__nota">Una media sale de cuatro días con todo registrado o más.</p> : null}
    </>
  );
}
