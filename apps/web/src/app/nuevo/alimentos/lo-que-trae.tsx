'use client';

/**
 * Lo que trae una cantidad de un alimento: sus calorías y de qué está hecha. La barra entera es esa cantidad; cada parte, los
 * gramos de un macronutriente, y al final lo que queda, que es agua, minerales y lo que no se midió.
 * - **Lo que no se sabe va punteado y con una raya:** un valor que todavía no se escribió, o cuánto pesa lo que se mide en
 *   mililitros.
 * - **La fibra va sin marca, porque no es una parte de la barra:** en algunas tablas ya está contada en los carbohidratos y en
 *   otras no.
 */
import { conVariables } from '../piezas/variables';
import { aguaYOtros, conSuUnidad, enNumeros, MACROS, NUTRIENTE, paraRevisar, type Valores } from './lectura';

export function LoQueTrae({ valores, cantidad, unidad }: { valores: Valores; cantidad: number; /** `null`: no se sabe en qué se mide. */ unidad: 'g' | 'ml' | null }) {
  const agua = aguaYOtros(valores, cantidad, unidad);
  const queda = Math.max(0, cantidad - MACROS.reduce((s, n) => s + (valores[n] ?? 0), 0));
  return (
    <div className="be-trae">
      <p className="be-trae__kcal">
        <strong>{enNumeros(valores.kcal, 'kcal')}</strong> kcal
      </p>
      <span className="be-trae__barra" aria-hidden="true">
        {MACROS.map((n) => (valores[n] ? <i key={n} data-tono={n} style={conVariables({ '--parte': valores[n] })} /> : null))}
        {queda > 0 ? <i data-queda={agua === null ? 'no-se-sabe' : 'agua'} style={conVariables({ '--parte': queda })} /> : null}
      </span>
      <dl className="be-trae__partes">
        {MACROS.map((n) => (
          <div key={n}>
            <dt className="be-con-marca" data-tono={n}>
              {NUTRIENTE[n].nombre}
            </dt>
            <dd>{conSuUnidad(valores[n], n)}</dd>
          </div>
        ))}
        <div>
          <dt className="be-con-marca" data-tono="agua">
            Agua y otros
          </dt>
          <dd>{conSuUnidad(agua, 'grasas')}</dd>
        </div>
        <div>
          <dt>{NUTRIENTE.fibra.nombre}</dt>
          <dd>{conSuUnidad(valores.fibra, 'fibra')}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Al costado de un formulario: cómo va quedando cada 100, y lo que conviene mirar otra vez. */
export function ComoQueda({ valores, unidad, alPasarAKcal }: { valores: Valores; unidad: 'g' | 'ml' | null; /** Las calorías se escribieron en kilojoules. */ alPasarAKcal: (() => void) | null }) {
  return (
    <aside className="be-como-queda" aria-label="Cómo queda">
      <h3>Cada 100{unidad ? ` ${unidad}` : ''}</h3>
      <LoQueTrae valores={valores} cantidad={100} unidad={unidad} />
      <div role="status">
        {paraRevisar(valores, unidad).map(({ que, dice }) => (
          <div key={que} className="be-para-revisar">
            <p>{dice}</p>
            {que === 'kilojoules' && alPasarAKcal ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alPasarAKcal}>
                Pasarlas a kcal
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </aside>
  );
}
