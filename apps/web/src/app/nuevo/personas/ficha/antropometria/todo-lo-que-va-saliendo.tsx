'use client';

/** Todo lo que se puede calcular con lo que hay hasta ahora en la mesa; y de lo que todavía no, qué falta medir. */
import type { ReactNode } from 'react';
import { Parte } from '../../../piezas/parte';
import { Ventana } from '../../../piezas/ventana';
import { enUnRenglon, todoLoQueSale, type Ecuaciones, type Sexo } from './cuentas';
import { porQueNoSale } from './elegir-ecuaciones';

/** Para quién son las ecuaciones que cambian según el sexo, cuando todavía no se sabe: una pregunta con sus dos respuestas. */
export const ParaQuien = ({ dice, alElegir }: { dice: ReactNode; alElegir: (s: Sexo) => void }) => (
  <div className="be-aparte" role="group" aria-label="Para quién son las ecuaciones">
    <p>{dice}</p>
    {(['MUJER', 'HOMBRE'] as const).map((s) => (
      <button key={s} type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alElegir(s)}>
        {s === 'MUJER' ? 'Usar las de mujeres' : 'Usar las de hombres'}
      </button>
    ))}
  </div>
);

export function TodoLoQueVaSaliendo({ valores, siguen, ecuaciones, sexoSabido, alElegirElSexo, alCerrar }: { valores: Readonly<Record<string, number>>; siguen: readonly string[]; ecuaciones: Pick<Ecuaciones, 'sexo' | 'conversion'>; sexoSabido: boolean; alElegirElSexo: (s: Sexo) => void; alCerrar: () => void }) {
  const { grupos, noSalen } = todoLoQueSale({ id: '', dia: '', en: '', protocolo: '', valores }, ecuaciones);
  return (
    <Ventana titulo="Todo lo que sale" bajada={`Con lo que hay hasta ahora${sexoSabido ? `, y con las ecuaciones de ${ecuaciones.sexo === 'MUJER' ? 'mujeres' : 'hombres'}` : ''}.`} ancho="cajon" alCerrar={alCerrar}>
      {sexoSabido ? null : <ParaQuien dice="Varias ecuaciones cambian según sea mujer u hombre, y todavía no se eligió para esta persona." alElegir={alElegirElSexo} />}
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
                    {siguen.includes(s.clave) ? `${s.detalle ? ' · ' : ''}viene marcado para seguirlo` : ''}
                  </small>
                </span>
                {s.resultado.programa.porSexo && !sexoSabido ? <small>falta elegir para quién</small> : <strong>{s.valor}</strong>}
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
