'use client';

/**
 * Una ventana de la versión nueva: encima de la página, con el foco adentro mientras está abierta. Es un `<dialog>` del
 * navegador en modo modal, sin nada de su apariencia.
 * - Se cierra con su botón, con «Cancelar», con Escape, tocando afuera o con «atrás»; nunca mientras se envía algo.
 * - Con algo escrito sin guardar (`sinGuardar`), cualquiera de esas salidas primero pregunta, en la misma ventana. Con la pregunta
 *   a la vista se pierde solo con «Cerrar sin guardar»: insistir con Escape, con «atrás» o afuera vale por «Seguir editando», que
 *   devuelve el foco adonde se estaba (`components/tocar-afuera.ts`). Recargar o cerrar la pestaña también pregunta
 *   (`components/salida-segura.tsx`).
 * - Si se mandó y no se sabe si quedó (`enDuda`), la pregunta dice eso: que se pierde sería falso, porque puede estar guardado.
 * - Un doble clic vale por uno: el segundo toque no cierra la ventana que abrió el primero, ni contesta la pregunta que hizo
 *   aparecer. Con Escape apretado, que se repite solo, tampoco.
 * - El navegador puede cerrarla por su cuenta, sin preguntarle a la página: si no se perdía nada, queda cerrada; si no, vuelve a
 *   abrirse.
 * - Al abrirse, el foco va al título: la ventana se lee desde el comienzo y ninguna acción queda a un Enter de distancia. En
 *   una que es para buscar, va al campo (`enfocar`). Si sin cerrarse pasa a mostrar otra cosa (`queMuestra`), vuelve al
 *   comienzo igual que si se abriera; salvo que se haya pasado con un botón de abajo, que se queda con el foco para seguir pasando.
 * - El cajón (`ancho="cajon"`) es para mirar algo de una lista sin perderla de vista: va pegado a la derecha, de arriba abajo.
 *
 * La pregunta y las acciones van en el mismo lugar, cada una con su `key`. Sin eso React reusa los botones: «Seguir editando» se
 * vuelve el de guardar antes de que el navegador termine el clic, y el clic manda el formulario.
 */
import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { COPY_CUADRO_ENFOCADO } from '../../../components/cuadro-enfocado';
import { Icono } from '../../../components/icono';
import { useCambiosParaSalir } from '../../../components/salida-segura';
import { deUnToque, useSeguirEditando, useTocarAfuera } from '../../../components/tocar-afuera';
import { useAtras } from './usar-atras';

const LaVentana = createContext<{ readonly pedirCerrar: () => void; readonly enviando: boolean }>({ pedirCerrar: () => {}, enviando: false });

/** La misma pregunta, cuando lo que está en la ventana se mandó y la respuesta nunca llegó. */
const CON_DUDA = {
  preguntaAlCerrar: '¿Cerrar sin saber si quedó?',
  explicacionAlCerrar: 'Se cortó la conexión mientras se guardaba, y puede haber quedado. Al cerrar se vuelve a leer: fijate antes de hacerlo de nuevo.',
  seguirEditando: 'Volver',
  cerrarSinGuardar: 'Cerrar igual',
} as const;

/** Lo que dice la pregunta al cerrar, cuando lo que se pierde no es algo escrito. */
export interface AlPerderlo {
  readonly preguntaAlCerrar: string;
  readonly explicacionAlCerrar: string;
  readonly seguirEditando: string;
  readonly cerrarSinGuardar: string;
}

/** «Cancelar», para el pie: sale por el mismo lugar que la cruz. Si hay algo sin guardar, primero pregunta. */
export function Cancelar() {
  const { pedirCerrar, enviando } = useContext(LaVentana);
  return (
    <button type="button" className="be-boton be-boton--secundario" data-pide-cerrar disabled={enviando} onClick={deUnToque(pedirCerrar)}>
      Cancelar
    </button>
  );
}

/** «Listo», para el pie de la que ya terminó lo suyo: sale por el mismo lugar que la cruz. */
export function Listo() {
  const { pedirCerrar, enviando } = useContext(LaVentana);
  return (
    <button type="button" className="be-boton" data-pide-cerrar disabled={enviando} onClick={deUnToque(pedirCerrar)}>
      Listo
    </button>
  );
}

export function Ventana({
  titulo,
  retrato = null,
  bajada = null,
  ancho = 'media',
  className,
  enviando = false,
  sinGuardar = null,
  enDuda = false,
  alPerderlo,
  pie = null,
  enfocar,
  queMuestra,
  enLaDireccion = false,
  alCerrar,
  children,
}: {
  titulo: ReactNode;
  /** A la izquierda del título: el retrato de quien se mira. */
  retrato?: ReactNode;
  /** Un renglón debajo del título. */
  bajada?: ReactNode;
  ancho?: 'chica' | 'media' | 'grande' | 'cajon';
  /** Para la que se dibuja de otra manera (la mesa de una revisión, a pantalla entera). */
  className?: string;
  /** Con un envío en curso no se cierra. */
  enviando?: boolean;
  /** Lo escrito que se perdería al cerrar, con su nombre: «la plantilla nueva». `null`: nada. */
  sinGuardar?: string | null;
  /** Se mandó y no se sabe si quedó. Solo donde al cerrar se vuelve a leer, que es lo que dice la pregunta. */
  enDuda?: boolean;
  /** La pregunta con sus propias palabras: una clave que no se vuelve a mostrar no es algo que se escribió. */
  alPerderlo?: AlPerderlo;
  /** Las acciones, abajo a la derecha. */
  pie?: ReactNode;
  /** A dónde va el foco al abrirse, si no es al título. */
  enfocar?: RefObject<HTMLElement | null>;
  /** Lo que se está mirando, si puede cambiar con la ventana abierta. */
  queMuestra?: string;
  /** Lo que muestra vive en la dirección: «atrás» ya la cierra. */
  enLaDireccion?: boolean;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const cuadro = useRef<HTMLDialogElement>(null);
  const cabeza = useRef<HTMLHeadingElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const abajo = useRef<HTMLDivElement>(null);
  const muestra = useRef(queMuestra);
  const seguir = useRef<HTMLButtonElement>(null);
  const [pregunta, setPregunta] = useState(false);
  const preguntando = pregunta && sinGuardar !== null;
  const seguirEditando = useSeguirEditando(cuadro, () => cabeza.current, preguntando);
  useCambiosParaSalir(sinGuardar !== null, sinGuardar ?? '');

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
  useLayoutEffect(() => {
    if (muestra.current === queMuestra) return;
    muestra.current = queMuestra;
    cuerpo.current?.scrollTo(0, 0);
    if (!abajo.current?.contains(document.activeElement)) cabeza.current?.focus();
  }, [queMuestra]);

  const seguirAca = () => seguirEditando.seguir(() => setPregunta(false));
  const pedirCerrar = () => {
    if (enviando) return;
    if (preguntando) return seguirAca();
    if (sinGuardar !== null) return setPregunta(true);
    alCerrar();
  };
  const afuera = useTocarAfuera(pedirCerrar, !enviando);
  useAtras(enLaDireccion ? null : pedirCerrar);
  /** Se cerró sin pasar por acá: la cerró el navegador. */
  const alCerrarse = () => {
    const d = cuadro.current;
    if (!d || d.open) return;
    if (!enviando && sinGuardar === null) return alCerrar();
    d.showModal();
    if (enviando) cabeza.current?.focus();
    else pedirCerrar();
  };
  const dice = enDuda ? CON_DUDA : (alPerderlo ?? COPY_CUADRO_ENFOCADO);

  return (
    <dialog
      ref={cuadro}
      className={`be-ventana be-ventana--${ancho}${className ? ` ${className}` : ''}`}
      aria-labelledby={`${id}-titulo`}
      onCancel={(e) => {
        // React lo hace subir: el de otra ventana abierta desde esta, o el de elegir un archivo, no es para cerrar esta.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        pedirCerrar();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && e.repeat) e.preventDefault();
      }}
      onClose={alCerrarse}
      onFocus={seguirEditando.alEnfocar}
      {...afuera}
    >
      <LaVentana value={{ pedirCerrar, enviando }}>
        <header className="be-ventana__cabeza">
          {retrato}
          <div>
            <h2 ref={cabeza} id={`${id}-titulo`} tabIndex={-1}>
              {titulo}
            </h2>
            {bajada ? <p className="be-nota">{bajada}</p> : null}
          </div>
          <button type="button" className="be-redondo" onClick={deUnToque(pedirCerrar)} disabled={enviando || preguntando} aria-label="Cerrar" data-pide-cerrar>
            <Icono nombre="cerrar" />
          </button>
        </header>
        <div ref={cuerpo} className="be-ventana__cuerpo">
          {children}
        </div>
        {preguntando ? (
          <div key="pregunta" className="be-ventana__pie be-ventana__pregunta" role="alertdialog" aria-labelledby={`${id}-pregunta`} data-pregunta-al-cerrar>
            <p id={`${id}-pregunta`}>
              <strong>{dice.preguntaAlCerrar}</strong> {dice.explicacionAlCerrar}
            </p>
            <button ref={seguir} type="button" className="be-boton be-boton--secundario" onClick={deUnToque(seguirAca)}>
              {dice.seguirEditando}
            </button>
            <button type="button" className="be-boton be-boton--quieto" onClick={deUnToque(alCerrar)}>
              {dice.cerrarSinGuardar}
            </button>
          </div>
        ) : pie ? (
          <div key="acciones" ref={abajo} className="be-ventana__pie">
            {pie}
          </div>
        ) : null}
      </LaVentana>
    </dialog>
  );
}
