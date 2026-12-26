'use client';

/** Todo lo que se puede calcular con lo que hay hasta ahora en la mesa; y de lo que todavía no, qué falta medir. */
import { Parte } from '../../../piezas/parte';
import { Ventana } from '../../../piezas/ventana';
import { enUnRenglon, todoLoQueSale, type Ecuaciones } from './cuentas';
import { porQueNoSale } from './elegir-ecuaciones';

export function TodoLoQueVaSaliendo({ valores, siguen, ecuaciones, sexoSabido, alCerrar }: { valores: Readonly<Record<string, number>>; siguen: readonly string[]; ecuaciones: Pick<Ecuaciones, 'sexo' | 'conversion'>; sexoSabido: boolean; alCerrar: () => void }) {
  const { grupos, noSalen } = todoLoQueSale({ id: '', dia: '', en: '', protocolo: '', valores }, ecuaciones);
  return (
    <Ventana titulo="Todo lo que sale" bajada={`Con lo que hay hasta ahora, y con las ecuaciones de ${ecuaciones.sexo === 'MUJER' ? 'mujeres' : 'hombres'}${sexoSabido ? '' : ': todavía no se eligió cuáles van con esta persona'}.`} ancho="cajon" alCerrar={alCerrar}>
      {grupos.length === 0 ? <p>Todavía no sale nada. Con el peso y la talla sale el primero.</p> : null}
      {grupos.map((g) => (
        <Parte key={g.titulo} titulo={g.titulo}>
          <ul className="be-tomanueva-todo">
            {g.salen.map((s) => (
              <li key={s.clave}>
                <span>
                  {s.nombre}
                  <small>
                    {s.detalle}
                    {siguen.includes(s.clave) ? `${s.detalle ? ' · ' : ''}se sigue en el tiempo` : ''}
                  </small>
                </span>
                <strong>{s.valor}</strong>
              </li>
            ))}
          </ul>
        </Parte>
      ))}
      {noSalen.length > 0 ? (
        <Parte titulo="Todavía no salen">
          <ul className="be-tomanueva-todo">
            {noSalen.map((n) => (
              <li key={n.clave} data-falta="">
                <span>
                  {enUnRenglon(n)}
                  <small>{porQueNoSale(n.porQue)}</small>
                </span>
              </li>
            ))}
          </ul>
        </Parte>
      ) : null}
    </Ventana>
  );
}
