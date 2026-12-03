'use client';

/**
 * «Evolución» de Antropometría, «Todas las medidas» (propuesta de Antropometría del 2026-12-02): una fila por medida y una
 * columna por toma del período que ya se lee, más «Contra la anterior» y «Contra la primera». Al elegir una fila se abre
 * su gráfico debajo (`grafico`, el de «Por medida»); la del peso suma la balanza frente a la toma, si la persona comparte
 * sus hábitos (`extra`).
 *
 * Accesibilidad: el nombre de cada fila es un botón con `aria-expanded` y su lectura completa; Enter (o un clic en la
 * fila) abre el gráfico y el foco va a su resumen. Las restas van con su signo y su unidad, sin colores de juicio, sin
 * flechas y sin «se mantiene» (eso necesita el error de medición, que es una decisión abierta de Dirección).
 */
import { numero, type DiferenciaDesdeOtraToma, type EvolucionResponse } from '@be/domain';
import { Fragment, useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { diferenciaEnPuntos } from '../../anthropometry/diferencia-en-puntos';
import { lecturaDeLaFila, todasLasMedidas, type FilaDeTodasLasMedidas } from './todas-las-medidas';

type Datos = EvolucionResponse['data'];

/** La celda de una resta: el número con su signo y su unidad; si se compara con una toma que no es la de la columna, su fecha. */
function CeldaDeLaResta({ d, comun, fecha }: { d: DiferenciaDesdeOtraToma | null; comun: string | null; fecha: (f: string) => string }) {
  if (!d) return <td className="todas-las-medidas__resta nota">—</td>;
  return (
    <td className="todas-las-medidas__resta">
      {diferenciaEnPuntos(d)}
      {d.desde !== comun ? <span className="nota todas-las-medidas__desde">contra el {fecha(d.desde)}</span> : null}
    </td>
  );
}

export function TodasLasMedidas({
  datos,
  hoy,
  abierta,
  onAbrir,
  grafico,
  extra,
}: {
  datos: Datos;
  hoy: string;
  /** La medida con el gráfico abierto (`metrica=` en la dirección), o `null`. */
  abierta: string | null;
  onAbrir: (metrica: string | null) => void;
  grafico: (metrica: string) => ReactNode;
  /** Lo que se suma debajo del gráfico de una medida (el peso de la balanza, para el peso). */
  extra?: (metrica: string) => ReactNode;
}) {
  const t = useMemo(() => todasLasMedidas(datos), [datos]);
  const id = useId();
  const resumen = useRef<HTMLParagraphElement | null>(null);
  const pedidoConTeclado = useRef(false);
  const fecha = (f: string) => diaDelAnioEnCurso(f, hoy);
  const formato = { numero: (v: number) => numero(v), fecha, diferencia: diferenciaEnPuntos };
  const columnas = t.tomas.length + 3;
  const anterior = t.tomas[t.tomas.length - 2]?.fecha ?? null;
  const primera = t.tomas[0]?.fecha ?? null;
  const conOtroGrupo = [...t.medidas, ...t.resultados].some((f) => f.conOtroGrupo);

  // Al abrir con el teclado, el foco va al resumen del gráfico: lo primero que hay que oír.
  useEffect(() => {
    if (abierta && pedidoConTeclado.current) {
      resumen.current?.focus();
      pedidoConTeclado.current = false;
    }
  }, [abierta]);

  if (t.medidas.length + t.resultados.length === 0) return <p className="nota">No hay medidas en este período.</p>;

  const fila = (f: FilaDeTodasLasMedidas) => {
    const abiertaEsta = abierta === f.metrica;
    const idDelGrafico = `${id}-${f.metrica}`;
    const conValor = f.celdas.filter((c) => c.tipo === 'valor');
    const primeraConValor = f.celdas.findIndex((c) => c.tipo === 'valor');
    const ultimaConValor = f.celdas.length - 1 - [...f.celdas].reverse().findIndex((c) => c.tipo === 'valor');
    const desdeHasta = conValor.length > 1 ? `de ${numero((f.celdas[primeraConValor] as { valor: number }).valor)} a ${numero((f.celdas[ultimaConValor] as { valor: number }).valor)} ${f.unidad} en ${conValor.length} tomas` : `${conValor.length} toma`;
    return (
      <Fragment key={f.metrica}>
        <tr className={`todas-las-medidas__fila${abiertaEsta ? ' todas-las-medidas__fila--abierta' : ''}`} data-medida={f.metrica} onClick={(e) => {
            // Un clic en cualquier lugar de la fila la abre; el del botón ya lo hace su propio manejador.
            if (!(e.target as HTMLElement).closest('button')) onAbrir(abiertaEsta ? null : f.metrica);
          }}>
          <th scope="row">
            <button
              type="button"
              className="todas-las-medidas__boton"
              aria-expanded={abiertaEsta}
              aria-controls={idDelGrafico}
              aria-label={lecturaDeLaFila(f, t.tomas, formato)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') pedidoConTeclado.current = true;
              }}
              onClick={() => onAbrir(abiertaEsta ? null : f.metrica)}
            >
              {f.nombre}
            </button>
            <span className="nota todas-las-medidas__unidad">
              {f.unidad}
              {f.metodo ? ` · ${f.metodo}` : ''}
            </span>
          </th>
          {f.celdas.map((c, i) => (
            <td key={t.tomas[i]!.evaluacionId} className="todas-las-medidas__valor" data-celda={c.tipo}>
              {c.tipo === 'valor' ? numero(c.valor) : c.tipo === 'otro-grupo' ? <span className="nota" title="Con otro protocolo, método o unidad: no se resta">{`${numero(c.valor)}*`}</span> : <span className="nota" title="Sin medir en esta toma">—</span>}
            </td>
          ))}
          <CeldaDeLaResta d={f.contraLaAnterior} comun={anterior} fecha={fecha} />
          <CeldaDeLaResta d={f.contraLaPrimera} comun={primera} fecha={fecha} />
        </tr>
        {abiertaEsta ? (
          <tr className="todas-las-medidas__detalle">
            <td colSpan={columnas}>
              <div id={idDelGrafico}>
                <p ref={resumen} tabIndex={-1} className="todas-las-medidas__resumen">
                  <strong>
                    {f.nombre}: {desdeHasta}.
                  </strong>{' '}
                  <span className="nota">Cada punto es una toma; las de otro protocolo o método van en su propio eje.</span>
                </p>
                {grafico(f.metrica)}
                {extra ? extra(f.metrica) : null}
              </div>
            </td>
          </tr>
        ) : null}
      </Fragment>
    );
  };

  return (
    <div className="todas-las-medidas" data-todas-las-medidas>
      <div className="desplazable-x">
        <table className="tabla todas-las-medidas__tabla">
          <caption className="visualmente-oculto">Todas las medidas en cada toma del período, contra la anterior y contra la primera</caption>
          <thead>
            <tr>
              <th scope="col">Medida</th>
              {t.tomas.map((toma) => (
                <th key={toma.evaluacionId} scope="col" className="todas-las-medidas__toma">
                  {fecha(toma.fecha)}
                </th>
              ))}
              <th scope="col" className="todas-las-medidas__resta">
                Contra la anterior
              </th>
              <th scope="col" className="todas-las-medidas__resta">
                Contra la primera
              </th>
            </tr>
          </thead>
          {(
            [
              ['medidas', 'Mediciones', t.medidas],
              ['resultados', 'Resultados de las fórmulas', t.resultados],
            ] as const
          )
            .filter(([, , filas]) => filas.length > 0)
            .map(([clave, titulo, filas]) => (
              <tbody key={clave} data-grupo={clave}>
                <tr>
                  <th scope="rowgroup" colSpan={columnas} className="todas-las-medidas__grupo">
                    {titulo}
                  </th>
                </tr>
                {filas.map(fila)}
              </tbody>
            ))}
        </table>
      </div>
      <p className="nota">Elegí una fila para ver su gráfico. Cada resta es entre tomas del mismo protocolo, método y unidad, con su signo; un % se resta en puntos. Una celda vacía es una toma sin esa medida, no un cero.</p>
      {conOtroGrupo ? <p className="nota">* Con otro protocolo, método o unidad: se ve, pero no entra en las restas.</p> : null}
      <p className="nota">BE no tiene cargado el error de medición de quien mide: la tabla no dice si un cambio lo supera.</p>
    </div>
  );
}
