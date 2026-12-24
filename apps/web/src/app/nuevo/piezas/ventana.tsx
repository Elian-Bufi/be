'use client';

/**
 * Una ventana de la versión nueva: encima de la página, con el foco adentro mientras está abierta. Es un `<dialog>` del
 * navegador en modo modal, sin nada de su apariencia.
 * - Se cierra con su botón, con Escape o tocando afuera; nunca mientras se envía algo.
 * - Con algo escrito sin guardar (`sinGuardar`), Escape y tocar afuera primero preguntan, en la misma ventana. «Seguir
 *   editando» devuelve el foco adonde se estaba (`components/tocar-afuera.ts`).
 * - Al abrirse, el foco va al título: la ventana se lee desde el comienzo y ninguna acción queda a un Enter de distancia. En
 *   una que es para buscar, va al campo (`enfocar`).
 */
import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { COPY_CUADRO_ENFOCADO } from '../../../components/cuadro-enfocado';
import { Icono } from '../../../components/icono';
import { useSeguirEditando, useTocarAfuera } from '../../../components/tocar-afuera';

export function Ventana({
  titulo,
  bajada = null,
  ancho = 'media',
  enviando = false,
  sinGuardar = false,
  pie = null,
  enfocar,
  alCerrar,
  children,
}: {
  titulo: ReactNode;
  /** Un renglón debajo del título. */
  bajada?: ReactNode;
  ancho?: 'chica' | 'media' | 'grande';
  /** Con un envío en curso no se cierra. */
  enviando?: boolean;
  /** Hay algo escrito que se perdería al cerrar. */
  sinGuardar?: boolean;
  /** Las acciones, abajo a la derecha. */
  pie?: ReactNode;
  /** A dónde va el foco al abrirse, si no es al título. */
  enfocar?: RefObject<HTMLElement | null>;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const cuadro = useRef<HTMLDialogElement>(null);
  const cabeza = useRef<HTMLHeadingElement>(null);
  const seguir = useRef<HTMLButtonElement>(null);
  const [preguntando, setPreguntando] = useState(false);
  const seguirEditando = useSeguirEditando(cuadro, () => cabeza.current, preguntando);

  // Se abre al aparecer y se cierra al irse: el navegador devuelve el foco a lo que la abrió.
  useLayoutEffect(() => {
    const d = cuadro.current;
    if (d && !d.open) d.showModal();
    (enfocar?.current ?? cabeza.current)?.focus();
    return () => {
      if (d?.open) d.close();
    };
  }, [enfocar]);
  useLayoutEffect(() => {
    if (preguntando) seguir.current?.focus();
  }, [preguntando]);

  const pedirCerrar = () => {
    if (enviando) return;
    if (sinGuardar && !preguntando) return setPreguntando(true);
    setPreguntando(false);
    alCerrar();
  };
  const afuera = useTocarAfuera(pedirCerrar, !enviando);

  return (
    <dialog
      ref={cuadro}
      className={`be-ventana be-ventana--${ancho}`}
      aria-labelledby={`${id}-titulo`}
      onCancel={(e) => {
        e.preventDefault();
        pedirCerrar();
      }}
      onFocus={seguirEditando.alEnfocar}
      {...afuera}
    >
      <header className="be-ventana__cabeza">
        <div>
          <h2 ref={cabeza} id={`${id}-titulo`} tabIndex={-1}>
            {titulo}
          </h2>
          {bajada ? <p className="be-nota">{bajada}</p> : null}
        </div>
        <button type="button" className="be-redondo" onClick={pedirCerrar} disabled={enviando} aria-label="Cerrar" data-pide-cerrar>
          <Icono nombre="cerrar" />
        </button>
      </header>
      <div className="be-ventana__cuerpo">{children}</div>
      {preguntando ? (
        <div className="be-ventana__pie be-ventana__pregunta" role="alertdialog" aria-labelledby={`${id}-pregunta`} data-pregunta-al-cerrar>
          <p id={`${id}-pregunta`}>
            <strong>{COPY_CUADRO_ENFOCADO.preguntaAlCerrar}</strong> {COPY_CUADRO_ENFOCADO.explicacionAlCerrar}
          </p>
          <button ref={seguir} type="button" className="be-boton be-boton--secundario" onClick={() => seguirEditando.seguir(() => setPreguntando(false))}>
            {COPY_CUADRO_ENFOCADO.seguirEditando}
          </button>
          <button type="button" className="be-boton be-boton--quieto" onClick={pedirCerrar}>
            {COPY_CUADRO_ENFOCADO.cerrarSinGuardar}
          </button>
        </div>
      ) : pie ? (
        <div className="be-ventana__pie">{pie}</div>
      ) : null}
    </dialog>
  );
}
