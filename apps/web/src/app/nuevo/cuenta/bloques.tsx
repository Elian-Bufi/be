'use client';

/** De qué está hecha la página de tu cuenta: bloques separados por una línea y, adentro, renglones con su dato y lo que se puede hacer. */
import { useId, type ReactNode } from 'react';
import type { EnElEstante } from '../datos/estante';
import { textoDelPorQue, type PorQueNo } from '../datos/usar-estante';

/** Un tema de la cuenta. Con `accion`, lo que se hace va al lado del título: el bloque entero es eso. */
export function Bloque({ titulo, bajada = null, accion = null, children = null }: { titulo: string; bajada?: ReactNode; accion?: ReactNode; children?: ReactNode }) {
  const id = useId();
  return (
    <section className="be-cuenta2__bloque" aria-labelledby={id}>
      <div className="be-cuenta2__titulo">
        <div>
          <h2 id={id}>{titulo}</h2>
          {bajada ? <p className="be-nota">{bajada}</p> : null}
        </div>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function Renglones({ children }: { children: ReactNode }) {
  return <ul className="be-cuenta2__renglones">{children}</ul>;
}

/** Un dato con su nota debajo y, a la derecha, lo que se puede hacer con él. */
export function Renglon({ dato, nota = null, children = null }: { dato: ReactNode; nota?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <p>
        {dato}
        {nota ? <small>{nota}</small> : null}
      </p>
      {children}
    </li>
  );
}

/** El lugar de un texto que todavía no llegó: del mismo alto, para que nada salte. */
export function Viene({ largo = 9 }: { largo?: number }) {
  return (
    <>
      <span className="be-cuenta2__viene be-espera" style={{ inlineSize: `${largo}rem` }} aria-hidden="true" />
      <span className="visualmente-oculto">Cargando</span>
    </>
  );
}

/**
 * Lo que depende de una lectura: mientras llega, su lugar; si no se pudo, lo dice con la forma de volver a probar; si llegó, lo que
 * corresponda. Una falla no se confunde con «no hay».
 */
export function SegunLoLeido<V>({ lectura, que, releer, filas = 1, children }: { lectura: EnElEstante<V, PorQueNo>; que: string; releer: () => void; filas?: number; children: (valor: V) => ReactNode }) {
  if (lectura.tipo === 'lista') return <>{children(lectura.valor)}</>;
  if (lectura.tipo === 'cargando') {
    return (
      <>
        {Array.from({ length: filas }, (_, i) => (
          <Renglon key={i} dato={<Viene largo={i % 2 ? 8 : 11} />} nota={<Viene largo={6} />} />
        ))}
      </>
    );
  }
  return (
    <Renglon dato={<span role="alert">{textoDelPorQue(lectura.motivo, que)}</span>}>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => releer()}>
        Reintentar
      </button>
    </Renglon>
  );
}
