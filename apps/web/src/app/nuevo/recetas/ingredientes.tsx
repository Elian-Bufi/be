'use client';

/**
 * Elegir recetas por lo que llevan: de cada alimento que aparece en alguna, «Con» (tiene que llevarlo) o «Sin» (no puede llevarlo).
 * - **Solo están los alimentos que de verdad lleva alguna receta,** con en cuántas: no se elige uno que no deja ninguna.
 * - **Se aplica en el acto:** abajo dice cuántas quedan, y la lista de atrás ya cambió. No hay nada que guardar ni que perder al cerrar.
 * - Lo elegido va primero, para soltarlo sin buscarlo.
 */
import { numero } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { Buscar } from '../piezas/buscar';
import { Ventana } from '../piezas/ventana';
import { comoVa, enRecetas, ingredientesCon, type ComoVa, type Filtros, type Ingrediente } from './lectura';

const COMO: readonly { readonly valor: ComoVa; readonly texto: string; readonly dice: string }[] = [
  { valor: 'con', texto: 'Con', dice: 'Tiene que llevarlo' },
  { valor: 'sin', texto: 'Sin', dice: 'No puede llevarlo' },
];

export function PorIngrediente({
  ingredientes,
  elegidos,
  quedan,
  alCambiar,
  alLimpiar,
  alCerrar,
}: {
  /** Los alimentos que llevan las recetas que se leyeron, por orden alfabético. */
  ingredientes: readonly Ingrediente[];
  elegidos: Pick<Filtros, 'con' | 'sin'>;
  /** Cuántas recetas quedan con todo lo elegido. `null`: todavía se están leyendo. */
  quedan: number | null;
  alCambiar: (catalogItemId: string, como: ComoVa | null) => void;
  alLimpiar: () => void;
  alCerrar: () => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const hayElegidos = elegidos.con.length + elegidos.sin.length > 0;
  const seVen = useMemo(() => {
    const encontrados = ingredientesCon(ingredientes, texto);
    // Sin nada escrito, lo elegido va primero.
    return texto.trim() ? encontrados : [...encontrados.filter((i) => comoVa(elegidos, i.catalogItemId) !== null), ...encontrados.filter((i) => comoVa(elegidos, i.catalogItemId) === null)];
  }, [ingredientes, texto, elegidos]);

  return (
    <Ventana
      titulo="Por ingrediente"
      bajada="Quedan las recetas que llevan todo lo que marques «Con» y nada de lo que marques «Sin»."
      enfocar={campo}
      alCerrar={alCerrar}
      pie={
        <>
          <p className="be-ventana__estado" role="status">
            {quedan === null ? '' : quedan === 1 ? 'Queda 1 receta' : `Quedan ${enRecetas(quedan).toLowerCase()}`}
          </p>
          {hayElegidos ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={alLimpiar}>
              Soltar todos
            </button>
          ) : null}
          <button type="button" className="be-boton" onClick={alCerrar}>
            Listo
          </button>
        </>
      }
    >
      <Buscar etiqueta="Buscar un ingrediente" ayuda="Pollo, lentejas, huevo…" texto={texto} alEscribir={setTexto} referencia={campo} />
      {seVen.length > 0 ? (
        <ul className="be-por-ingrediente">
          {seVen.map((i) => {
            const va = comoVa(elegidos, i.catalogItemId);
            return (
              <li key={i.catalogItemId} data-elegido={va ? '' : undefined}>
                <span>
                  {i.name}
                  <small>
                    {' '}
                    en {numero(i.enCuantas)}
                    <span className="visualmente-oculto"> {i.enCuantas === 1 ? 'receta' : 'recetas'}</span>
                  </small>
                </span>
                <span className="be-por-ingrediente__como" role="group" aria-label={i.name}>
                  {COMO.map((c) => (
                    <button key={c.valor} type="button" className="be-pastilla" aria-pressed={va === c.valor} onClick={() => alCambiar(i.catalogItemId, va === c.valor ? null : c.valor)}>
                      {c.texto}
                      <span className="visualmente-oculto">: {c.dice.toLowerCase()}</span>
                    </button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="be-vacio">{ingredientes.length === 0 ? 'Todavía no hay recetas leídas.' : 'Ninguna receta lleva algo que se llame así. Probá con otra palabra.'}</p>
      )}
    </Ventana>
  );
}
