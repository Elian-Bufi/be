'use client';

/**
 * Elegir uno de una lista. Reemplaza al `<select>` del navegador, que abre la lista del sistema operativo encima de la
 * pantalla (regla de Dirección del 23/12: nada del sistema operativo a la vista), y se maneja igual:
 * - **Con el teclado:** Enter, Espacio o las flechas lo abren; las flechas, Inicio y Fin se mueven; escribir salta a la que
 *   empieza así; Enter, Espacio o Tab eligen; Escape lo cierra sin cambiar nada, y no llega a la ventana que lo contenga.
 * - **Con el lector de pantalla** es un «combobox» sin texto para escribir: dice qué se elige, el valor y cuántas hay.
 * - Empieza donde empieza el botón. Si por ese lado no entra, termina donde termina él; y si abajo no entra, se abre hacia arriba.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { aQueOpcionVa } from './moverse-en-la-lista';

/** Dónde se dibuja la lista. */
const DEBAJO = { arriba: false, hastaElFinal: false };

export interface OpcionDelDesplegable<V extends string> {
  readonly valor: V;
  readonly texto: string;
  /** Lo que dice el botón con esa elegida, si es más corto: «Equipo», por «Cualquier equipo». */
  readonly enElBoton?: string;
  /** Una línea debajo, más tenue. */
  readonly detalle?: string;
  /** Cuántos hay de esa, al final del renglón; y dicho entero para quien no ve la pantalla. */
  readonly cuantos?: { readonly dice: string; readonly seOye: string };
  /** El título bajo el que va. Las de un mismo grupo tienen que venir juntas. */
  readonly grupo?: string;
}

export function Desplegable<V extends string>({
  etiqueta,
  valor,
  opciones,
  alElegir,
  sinElegir = 'Elegí una',
  icono,
  className = '',
  deshabilitado = false,
}: {
  /** Qué se elige. */
  etiqueta: string;
  valor: V | null;
  opciones: readonly OpcionDelDesplegable<V>[];
  alElegir: (v: V) => void;
  sinElegir?: string;
  icono?: ReactNode;
  className?: string;
  deshabilitado?: boolean;
}) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [marcada, setMarcada] = useState(0);
  const [donde, setDonde] = useState(DEBAJO);
  const escrito = useRef({ texto: '', en: 0 });
  const elegida = opciones.findIndex((o) => o.valor === valor);

  const abrir = (en = Math.max(0, elegida)) => {
    if (deshabilitado || opciones.length === 0) return;
    setMarcada(en);
    setAbierto(true);
  };
  const cerrar = () => setAbierto(false);
  const elegir = (i: number) => {
    const o = opciones[i];
    cerrar();
    if (o && o.valor !== valor) alElegir(o.valor);
  };

  useLayoutEffect(() => {
    const [b, l, caja] = [boton.current?.getBoundingClientRect(), lista.current, raiz.current?.closest('.be-hoja, .be-ventana__cuerpo')];
    if (!abierto || !b || !l || !caja) return setDonde(DEBAJO);
    const [{ left: de, right: a }, margen] = [caja.getBoundingClientRect(), parseFloat(getComputedStyle(caja).paddingInlineEnd) || 0];
    const [aLaDerecha, aLaIzquierda] = [a - margen - b.left, b.right - margen - de];
    setDonde({
      arriba: b.bottom + 6 + l.offsetHeight > window.innerHeight && b.top > window.innerHeight - b.bottom,
      hastaElFinal: l.offsetWidth > aLaDerecha && aLaIzquierda > aLaDerecha,
    });
  }, [abierto]);
  useLayoutEffect(() => {
    if (abierto) document.getElementById(`${id}-${marcada}`)?.scrollIntoView({ block: 'nearest' });
  }, [abierto, marcada, id]);
  useEffect(() => {
    if (!abierto) return;
    const alTocar = (e: PointerEvent) => {
      if (raiz.current && e.target instanceof Node && !raiz.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener('pointerdown', alTocar);
    return () => document.removeEventListener('pointerdown', alTocar);
  }, [abierto]);

  const alTeclear = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && abierto) {
      e.preventDefault();
      e.stopPropagation();
      return cerrar();
    }
    if (e.key === 'Tab') return abierto ? elegir(marcada) : undefined;
    if (e.key === 'Enter' || e.key === ' ') {
      // Mientras se escribe el comienzo de un nombre, el espacio es parte del nombre.
      const buscando = e.key === ' ' && escrito.current.texto !== '' && Date.now() - escrito.current.en < 700;
      if (!buscando) {
        e.preventDefault();
        return abierto ? elegir(marcada) : abrir();
      }
    }
    const va = aQueOpcionVa(e.key, opciones.map((o) => o.texto), abierto ? marcada : Math.max(0, elegida), escrito.current, Date.now());
    if (!va || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    escrito.current = va.escrito;
    if (abierto) setMarcada(va.a);
    else abrir(e.key === 'ArrowDown' || e.key === 'ArrowUp' ? Math.max(0, elegida) : va.a);
  };

  const grupos = useMemo(() => {
    const g: { nombre: string | null; opciones: { o: OpcionDelDesplegable<V>; i: number }[] }[] = [];
    for (const [i, o] of opciones.entries()) {
      const nombre = o.grupo ?? null;
      if (g.length === 0 || g[g.length - 1].nombre !== nombre) g.push({ nombre, opciones: [] });
      g[g.length - 1].opciones.push({ o, i });
    }
    return g;
  }, [opciones]);

  return (
    <div ref={raiz} className={`be-desplegable ${className}`} data-abierto={abierto ? '' : undefined}>
      <button
        ref={boton}
        type="button"
        role="combobox"
        className="be-desplegable__boton"
        aria-label={etiqueta}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        aria-activedescendant={abierto ? `${id}-${marcada}` : undefined}
        disabled={deshabilitado}
        onClick={() => (abierto ? cerrar() : abrir())}
        onKeyDown={alTeclear}
        onBlur={(e) => {
          if (!(e.relatedTarget instanceof Node && raiz.current?.contains(e.relatedTarget))) cerrar();
        }}
      >
        {icono}
        <span>{elegida >= 0 ? (opciones[elegida].enElBoton ?? opciones[elegida].texto) : sinElegir}</span>
        <Icono nombre="abajo" tamano={18} />
      </button>
      <div ref={lista} id={`${id}-lista`} role="listbox" aria-label={etiqueta} className="be-desplegable__lista" data-arriba={donde.arriba ? '' : undefined} data-hasta-el-final={donde.hastaElFinal ? '' : undefined} hidden={!abierto} tabIndex={-1}>
        {abierto
          ? grupos.map((g, n) => (
              <div key={g.nombre ?? n} role={g.nombre ? 'group' : 'presentation'} aria-labelledby={g.nombre ? `${id}-g${n}` : undefined}>
                {g.nombre ? (
                  <p id={`${id}-g${n}`} className="be-desplegable__grupo">
                    {g.nombre}
                  </p>
                ) : null}
                {g.opciones.map(({ o, i }) => (
                  <div
                    key={o.valor}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === elegida}
                    className="be-desplegable__opcion"
                    data-marcada={i === marcada ? '' : undefined}
                    onPointerMove={() => setMarcada(i)}
                    // Con el botón del mouse apretado el foco no sale del combobox: así no se cierra antes de elegir.
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => elegir(i)}
                  >
                    <span>
                      {o.texto}
                      {o.detalle ? <small>{o.detalle}</small> : null}
                    </span>
                    {o.cuantos ? (
                      <span className="be-desplegable__cuantos">
                        <span aria-hidden="true">{o.cuantos.dice}</span>
                        <span className="visualmente-oculto">{o.cuantos.seOye}</span>
                      </span>
                    ) : null}
                    {i === elegida ? <Icono nombre="tilde" tamano={18} /> : null}
                  </div>
                ))}
              </div>
            ))
          : null}
      </div>
    </div>
  );
}
