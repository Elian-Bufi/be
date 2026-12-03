'use client';

/**
 * RR-03 (WP-RESUMEN-Y-REVISIONES) y C06 (pedido de Elián del 2/12): en el Resumen de Nutrición, los registros de comida de
 * los últimos 7 días como un vistazo de la semana. «Hay mucha información que damos en texto; al gráfico se lo entiende a
 * simple vista, el texto hay que leerlo».
 * - Una fila por comida del plan, en el orden del plan, y una columna por día, con su día y su fecha. En cada cruce, un
 *   círculo lleno si esa comida se registró ese día y uno vacío si no; marcas finas para lo registrado sin cantidades, una
 *   comida diferente y un día sin plan vigente (las reglas, en `vistazo-de-la-semana.ts`). Hoy va marcado «en curso».
 * - Es una tabla de verdad: cada celda dice en palabras su comida, su día y lo que hay («Almuerzo, martes 1: registrado»).
 * - Debajo, la leyenda en una línea, una sola línea de resumen y «Ver en la Vista general» (C07), que abre la ficha con los mismos días
 *   (`p=7`: de hoy menos 6 a hoy, en la zona de BE).
 * - Sale de la lectura del contexto de revisión que el Resumen ya hace (API-NUT-17 sin período: los últimos 7 días). Si
 *   falla, lo dice y el aviso de arriba la vuelve a pedir: nunca «Sin registros». Sin porcentajes (GUIA-UX-UI).
 */
import type { ContextoDeRevisionResponse } from '@be/domain';
import { Enlace } from '../../../../components/enlace';
import type { Lectura } from '../lecturas-parciales';
import { useNutricion } from './nutricion';
import { vistazoDeLaSemana, type MarcaDelVistazo, type VistazoDeLaSemana } from './vistazo-de-la-semana';
import './resumen-de-nutricion.css';

export const DIAS_DE_LA_SEMANA_DEL_RESUMEN = 7;

/** La marca de una celda, fina, en el color del texto que la rodea (la clase le da el tono). */
export function MarcaDeLaComida({ marca }: { marca: MarcaDelVistazo }) {
  if (marca === 'NO_INDICADA') return null;
  return (
    <svg className="marca-de-la-comida" data-marca={marca} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      {marca === 'REGISTRADA' ? <circle cx="6" cy="6" r="4.75" fill="currentColor" /> : null}
      {marca === 'SIN_CANTIDADES' ? (
        <>
          <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M6 1.6a4.4 4.4 0 0 0 0 8.8z" fill="currentColor" />
        </>
      ) : null}
      {marca === 'COMIDA_DIFERENTE' ? (
        <>
          <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <line x1="2.9" y1="9.1" x2="9.1" y2="2.9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </>
      ) : null}
      {marca === 'SIN_REGISTRO' ? <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" /> : null}
      {marca === 'SIN_PLAN' || marca === 'SIN_DIA_TIPO' ? <circle cx="6" cy="6" r="1.4" fill="currentColor" /> : null}
    </svg>
  );
}

/** La semana dibujada: la tabla, la leyenda en una línea y la línea de resumen con el camino a la ficha. */
function Vistazo({ v, enLaFicha }: { v: VistazoDeLaSemana; enLaFicha: string }) {
  return (
    <div className="vistazo-de-la-semana" data-vistazo-de-la-semana>
      {v.filas.length > 0 ? (
        <div className="vistazo-de-la-semana__marco">
          <table className="vistazo-de-la-semana__tabla">
            <caption className="visualmente-oculto">Cada comida del plan en cada uno de los últimos 7 días</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="visualmente-oculto">Comida</span>
                </th>
                {v.dias.map((d) => (
                  <th key={d.fecha} scope="col" data-hoy={d.hoy ? '' : undefined}>
                    <span aria-hidden="true" className="vistazo-de-la-semana__dia">
                      {d.hoy ? <span className="vistazo-de-la-semana__en-curso">en curso</span> : null}
                      <span>{d.corto}</span>
                      <span className="cifra">{d.numero}</span>
                    </span>
                    <span className="visualmente-oculto">{d.hoy ? `${d.largo}, hoy, en curso` : d.largo}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.filas.map((f) => (
                <tr key={f.clave}>
                  <th scope="row">
                    <span className="vistazo-de-la-semana__comida">{f.comida}</span>
                  </th>
                  {f.celdas.map((c, i) => {
                    const d = v.dias[i]!;
                    return (
                      <td key={c.fecha} data-marca={c.marca} data-hoy={d.hoy ? '' : undefined}>
                        <MarcaDeLaComida marca={c.marca} />
                        <span className="visualmente-oculto">{`${f.comida}, ${d.largo}${d.hoy ? ' (hoy, en curso)' : ''}: ${c.estado}`}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {v.leyenda.length > 0 ? (
        <ul className="vistazo-de-la-semana__leyenda" aria-label="Qué dice cada marca">
          {v.leyenda.map((l) => (
            <li key={l.marca} data-marca={l.marca}>
              <MarcaDeLaComida marca={l.marca} />
              {l.texto}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="vistazo-de-la-semana__resumen">
        {v.resumen}{' '}
        <Enlace className="boton boton--discreto boton--con-flecha" href={enLaFicha}>
          Ver en la Vista general<span className="visualmente-oculto"> de la ficha, con los últimos 7 días</span>
        </Enlace>
      </p>
    </div>
  );
}

export function RegistrosDeLaSemana({ contexto }: { contexto: Lectura<ContextoDeRevisionResponse['data']> }) {
  const { asesoradoId } = useNutricion();
  const estado = contexto === null ? 'cargando' : contexto.ok ? 'lista' : 'falla';
  const enLaFicha = `/pro/advisees?id=${encodeURIComponent(asesoradoId)}&p=${DIAS_DE_LA_SEMANA_DEL_RESUMEN}`;
  return (
    <div data-registros-de-la-semana={estado} data-recorrido="registros-de-la-semana">
      <dt>Registros, últimos 7 días</dt>
      <dd aria-busy={estado === 'cargando' ? true : undefined}>
        {contexto === null ? <span className="tenue">…</span> : null}
        {contexto && !contexto.ok ? <span className="tenue">No se pudo leer: no quiere decir que no haya. El aviso de arriba lo vuelve a pedir.</span> : null}
        {contexto?.ok ? <Vistazo v={vistazoDeLaSemana(contexto.datos)} enLaFicha={enLaFicha} /> : null}
      </dd>
    </div>
  );
}
