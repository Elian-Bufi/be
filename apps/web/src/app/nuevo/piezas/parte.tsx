/** Las partes de algo abierto en un cajón: su título, lo que se puede hacer con esa parte y, adentro, sus datos con su nombre. */
import type { ReactNode } from 'react';

export function Parte({
  titulo,
  bajada = null,
  accion = null,
  children,
}: {
  titulo: string;
  bajada?: ReactNode;
  /** Abre una ventana. `deQue` completa lo que dice el botón para quien no ve la pantalla: «Cambiar sus músculos». */
  accion?: { readonly texto: string; readonly deQue: string; readonly alTocar: () => void } | null;
  children: ReactNode;
}) {
  return (
    <section className="be-parte">
      <div className="be-parte__cabeza">
        <h3>{titulo}</h3>
        {accion ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={accion.alTocar}>
            {accion.texto}
            <span className="visualmente-oculto"> {accion.deQue}</span>
          </button>
        ) : null}
      </div>
      {bajada ? <p className="be-nota">{bajada}</p> : null}
      {children}
    </section>
  );
}

/** Un dato adentro de un `dl.be-datos`. Uno que falta lo dice, con `falta` si hay algo mejor que «Sin indicar». */
export function Dato({ nombre, valor, falta = 'Sin indicar' }: { nombre: string; valor: string | null; falta?: string }) {
  return (
    <div>
      <dt>{nombre}</dt>
      <dd data-falta={valor ? undefined : ''}>{valor ?? falta}</dd>
    </div>
  );
}
