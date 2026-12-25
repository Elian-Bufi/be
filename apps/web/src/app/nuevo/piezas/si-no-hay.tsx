'use client';

/** Lo que va en el lugar de una lista sin ninguno: por qué no hay, y qué se puede hacer desde acá (`encontrados.ts`). */
import type { ReactNode } from 'react';
import { porQueNoHay, queSeParecen, type LoQueHay } from './encontrados';

export function SiNoHay({ hay, enCuantos, siEstaVacia, siNoSeLeyo, alVerTodos }: { hay: LoQueHay; enCuantos: (n: number) => string; /** Una parte que no tiene ninguno de por sí: sin favoritos, sin propios. */ siEstaVacia: ReactNode; /** Una que no se pudo leer. */ siNoSeLeyo: ReactNode; alVerTodos: () => void }) {
  const cuantos = (n: number): string => `${enCuantos(n)}${hay.sonParecidos ? queSeParecen(n) : ''}`;
  switch (porQueNoHay(hay)) {
    case null:
      return null;
    case 'esta-vacia':
      return siEstaVacia;
    case 'no-se-leyo':
      return siNoSeLeyo;
    case 'faltan-leer':
      return <p className="be-vacio">Puede haber entre los que faltan leer.</p>;
    case 'los-filtros':
      return <p className="be-vacio">Ninguno cumple con todo. Sin los filtros hay {cuantos(hay.sinFiltros)}.</p>;
    case 'esta-en-todos':
      return (
        <div className="be-vacio">
          <p>En «Todos» hay {cuantos(hay.enTodos ?? 0)}.</p>
          <button type="button" className="be-boton be-boton--secundario" onClick={alVerTodos}>
            Ver en «Todos»
          </button>
        </div>
      );
    case 'otra-palabra':
      return <p className="be-vacio">Probá con otra palabra.{hay.leido === 'todo' ? '' : ' Puede ser uno de los que faltan leer.'}</p>;
  }
}
