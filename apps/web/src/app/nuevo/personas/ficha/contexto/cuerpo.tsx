'use client';

/**
 * Su última toma al lado de la anterior, para tenerla a mano desde cualquier pestaña. El cambio va con su signo y su porcentaje dice de
 * qué; si las dos no se pueden comparar, por qué. Ningún color dice si es bueno o malo.
 */
import { COPY_CONTEXTO, motivosDelCuerpoEnPalabras, nombreDeMetrica, numero, partesDelCambio } from '@be/domain';
import { Enlace } from '../../../../../components/enlace';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { useSuCuerpo } from '../../../datos/contexto';
import { elDiaDe } from '../../lectura';
import { hrefDeFicha } from '../rutas';
import { useFicha } from '../usar-ficha';
import { MientrasLlega } from './piezas';

/** De la edad y la talla no se dice el cambio en porcentaje: no significa nada. */
const SIN_PORCENTAJE = /^(edad|age|talla|estatura|height)/i;
const cifra = (x: number): string => numero(x, 2);

export function Cuerpo() {
  const ficha = useFicha();
  const { id, areas, hoy, zona } = ficha;
  const { delProfesional } = useNombres();
  const { lectura, releer } = useSuCuerpo(ficha);
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return <p className="be-vacio">No comparte sus medidas con vos. Lo decide en su app, en «Quién ve qué».</p>;
  return (
    <MientrasLlega lectura={lectura} que="sus medidas" releer={releer}>
      {({ access, latest, previous, metrics }) => {
        if (!latest) return <p className="be-vacio">{COPY_CONTEXTO.sinTomas}</p>;
        const dia = (iso: string) => elDiaDe(iso, hoy, zona);
        return (
          <section>
            <div className="be-contexto__arriba">
              <p className="be-nota">
                {access === 'SHARED_SUMMARY' ? COPY_CONTEXTO.cuerpoCompartido(delProfesional(latest.author)) : `La tomó ${delProfesional(latest.author)} · ${latest.protocols.join(', ')}`}
                {previous ? '' : `. ${COPY_CONTEXTO.unaSolaToma}`}
              </p>
              {areas.includes('antropometria') ? (
                <Enlace href={hrefDeFicha(id, 'antropometria')} className="be-boton be-boton--secundario be-boton--compacto">
                  Ver Antropometría
                </Enlace>
              ) : null}
            </div>
            <table className="be-contexto__medidas">
              <caption className="visualmente-oculto">Su última toma y la anterior, medida por medida</caption>
              <thead>
                <tr>
                  <th scope="col">Medida</th>
                  <th scope="col">{dia(latest.occurredAt)}</th>
                  {previous ? <th scope="col">Desde el {dia(previous.occurredAt)}</th> : null}
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => {
                  const cambio = m.change ? partesDelCambio(m.change, cifra) : null;
                  return (
                    <tr key={m.metricCode}>
                      <th scope="row">{nombreDeMetrica(m.metricCode)}</th>
                      <td>{m.latest ? `${cifra(m.latest.value)} ${m.latest.unit}` : '—'}</td>
                      {previous ? (
                        <td>
                          {cambio ? (m.change?.value === 0 ? 'Igual' : cambio.diferencia) : m.notComparableBecause.length > 0 ? COPY_CONTEXTO.noSeCompara(motivosDelCuerpoEnPalabras(m.notComparableBecause)) : m.previous ? `Antes, ${cifra(m.previous.value)} ${m.previous.unit}` : 'No se había medido'}
                          {cambio?.porcentaje && m.change?.value !== 0 && !SIN_PORCENTAJE.test(m.metricCode) ? <small>{cambio.porcentaje}</small> : null}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        );
      }}
    </MientrasLlega>
  );
}
