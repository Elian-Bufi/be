'use client';

/**
 * «Ver la tabla» (WP-GRAFICOS fase 2, DL-174): la tabla equivalente de un gráfico, con su título, encabezados con
 * alcance y los tramos sin registros dichos como texto. Es la misma información que el dibujo (`tablaEquivalente`).
 *
 * Pasada visual (15/11; DISENO-VISUAL §1, principio 8): una fila por renglón, con cifras de ancho fijo y ningún valor
 * partido en dos renglones (cada celda va sin cortes; si la tabla no entra, se desplaza ella, no el número).
 *
 * Pasada final M11: las columnas pueden ir agrupadas («Calorías (kcal)» sobre «Registrado · Indicado · Diferencia»),
 * con dos renglones de encabezado y `scope="colgroup"`; lo que aclaran las marcas cortas va una vez, en el pie.
 */
import { Fragment, useId, useState } from 'react';
import { COPY_DE_LOS_GRAFICOS } from './copy';
import { fechaCorta, textoDeLaMarca } from './eje-de-fechas';
import { gruposDeColumnas, type FilasDeLaTabla } from './tabla-equivalente';

export function TablaEquivalente({ titulo, tabla, abiertaDeEntrada = false, hoy = null }: { titulo: string; tabla: FilasDeLaTabla; abiertaDeEntrada?: boolean; hoy?: string | null }) {
  const [abierta, setAbierta] = useState(abiertaDeEntrada);
  const id = useId();
  const grupos = gruposDeColumnas(tabla.columnas);
  const agrupada = grupos.some((g) => g.grupo !== null);
  return (
    <div className="grafico-base__tabla">
      <button type="button" className="boton boton--discreto" aria-expanded={abierta} aria-controls={id} onClick={() => setAbierta((a) => !a)}>
        {abierta ? COPY_DE_LOS_GRAFICOS.ocultarLaTabla : COPY_DE_LOS_GRAFICOS.verLaTabla}
      </button>
      <div id={id} hidden={!abierta}>
        {abierta ? (
          <>
            <div className="grafico-base__tabla-desplazable">
              <table data-agrupada={agrupada ? 'si' : undefined}>
                <caption>{titulo}</caption>
                {agrupada ? (
                  <>
                    <colgroup />
                    {grupos.map((g, i) => (
                      <colgroup key={`c-${i}`} span={g.columnas.length} />
                    ))}
                  </>
                ) : null}
                <thead>
                  {agrupada ? (
                    <>
                      <tr>
                        <th scope="col" rowSpan={2}>
                          {COPY_DE_LOS_GRAFICOS.fecha}
                        </th>
                        {grupos.map((g, i) =>
                          g.grupo === null ? (
                            <th key={`g-${i}`} scope="col" rowSpan={2}>
                              {g.columnas[0]!.unidad ? `${g.columnas[0]!.nombre} (${g.columnas[0]!.unidad})` : g.columnas[0]!.nombre}
                            </th>
                          ) : (
                            <th key={`g-${i}`} scope="colgroup" colSpan={g.columnas.length} className="grafico-base__grupo">
                              {g.grupo}
                            </th>
                          ),
                        )}
                      </tr>
                      <tr>
                        {grupos.map((g, i) => (
                          <Fragment key={`s-${i}`}>
                            {g.grupo === null
                              ? null
                              : g.columnas.map((c, k) => (
                                  <th key={c.id} scope="col" className={`grafico-base__en-grupo${k === 0 ? ' grafico-base__abre-grupo' : ''}`}>
                                    {c.nombre}
                                  </th>
                                ))}
                          </Fragment>
                        ))}
                      </tr>
                    </>
                  ) : (
                    <tr>
                      <th scope="col">{COPY_DE_LOS_GRAFICOS.fecha}</th>
                      {tabla.columnas.map((c) => (
                        <th key={c.id} scope="col">
                          {c.nombre} ({c.unidad})
                        </th>
                      ))}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {tabla.filas.map((f) => (
                    <tr key={f.fecha}>
                      <th scope="row">{hoy ? fechaCorta(f.fecha, hoy) : textoDeLaMarca(f.fecha)}</th>
                      {f.celdas.map((c, i) => {
                        const columna = tabla.columnas[i]!;
                        const enGrupo = agrupada && columna.grupo !== undefined;
                        const abre = enGrupo && tabla.columnas[i - 1]?.grupo !== columna.grupo;
                        return (
                          <td key={columna.id} data-marca={c?.marca ?? undefined} className={enGrupo ? `grafico-base__en-grupo${abre ? ' grafico-base__abre-grupo' : ''}` : undefined}>
                            {c ? c.texto : COPY_DE_LOS_GRAFICOS.sinDato}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {tabla.sinRegistros.length > 0 ? (
              <ul className="grafico-base__sin-registros">
                {tabla.sinRegistros.map((t) => (
                  <li key={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</li>
                ))}
              </ul>
            ) : null}
            {tabla.pie && tabla.pie.length > 0 ? (
              <div className="grafico-base__pie-de-la-tabla">
                {tabla.pie.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
