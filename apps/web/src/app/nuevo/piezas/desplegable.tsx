'use client';

/**
 * Elegir uno de una lista. Reemplaza al `<select>` del navegador, que abre la lista del sistema operativo encima de la
 * pantalla (regla de Dirección del 23/12: nada del sistema operativo a la vista), y se maneja igual:
 * - **Con el teclado:** Enter, Espacio o las flechas lo abren; las flechas, Inicio y Fin se mueven; escribir salta a la que
 *   empieza así; Enter, Espacio o Tab eligen; Escape lo cierra sin cambiar nada, y no llega a la ventana que lo contenga.
 * - **Con el lector de pantalla** es un «combobox» sin texto para escribir: dice qué se elige, el valor y cuántas hay.
 * - Empieza donde empieza el botón. Si no entra, termina donde termina él, o se corre lo justo (`donde-va-la-lista.ts`); y si abajo no
 *   entra, se abre hacia arriba.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { lugarDeLaLista, type LugarDeLaLista, type Recorte } from './donde-va-la-lista';
import { aQueOpcionVa } from './moverse-en-la-lista';
import { conVariables } from './variables';

const SIN_FIN = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };

/**
 * Todo lo que recorta una lista que cuelga de `raiz`: la pantalla, el margen de la hoja o de la ventana, y cada parte de la página que se
 * corre por su cuenta (en «Sumar una banda», la mitad de la ventana). En un teléfono, además, la barra que queda fija arriba.
 */
function recortesDe(raiz: HTMLElement): Recorte[] {
  const recortes: Recorte[] = [{ left: 0, right: document.documentElement.clientWidth, top: 0, bottom: window.innerHeight }];
  const caja = raiz.closest('.be-hoja, .be-ventana__cuerpo');
  if (caja) {
    const [{ left, right }, margen] = [caja.getBoundingClientRect(), parseFloat(getComputedStyle(caja).paddingInlineEnd) || 0];
    recortes.push({ ...SIN_FIN, left: left + margen, right: right - margen });
  }
  for (let e = raiz.parentElement; e && e !== document.body; e = e.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(e);
    if (overflowX === 'visible' && overflowY === 'visible') continue;
    const { left, right, top, bottom } = e.getBoundingClientRect();
    recortes.push({ ...SIN_FIN, ...(overflowX === 'visible' ? {} : { left, right }), ...(overflowY === 'visible' ? {} : { top, bottom }) });
  }
  const barra = raiz.closest('dialog') ? null : document.querySelector('.be-lado')?.getBoundingClientRect();
  if (barra && barra.width > window.innerWidth / 2) recortes.push({ ...SIN_FIN, top: barra.bottom });
  return recortes;
}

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
  /** Dónde se dibuja la lista; sin eso, todavía no se midió. */
  const [donde, setDonde] = useState<LugarDeLaLista | null>(null);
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
    const [b, l] = [boton.current, lista.current];
    if (!abierto || !raiz.current || !b || !l) return setDonde(null);
    setDonde(lugarDeLaLista({ boton: b.getBoundingClientRect(), lista: { ancho: l.offsetWidth, alto: l.offsetHeight }, recortes: recortesDe(raiz.current) }));
  }, [abierto]);
  // Recién cuando está en su lugar: antes, mostrar la marcada corre la página, y la lista queda donde el botón ya no está.
  const ubicada = donde !== null;
  useLayoutEffect(() => {
    // En un lugar muy bajo la lista puede pasar del borde: se trae entera a la vista.
    if (ubicada) lista.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [ubicada]);
  useLayoutEffect(() => {
    if (abierto && ubicada) document.getElementById(`${id}-${marcada}`)?.scrollIntoView({ block: 'nearest' });
  }, [abierto, ubicada, marcada, id]);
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
      <div ref={lista} id={`${id}-lista`} role="listbox" aria-label={etiqueta} className="be-desplegable__lista" data-arriba={donde?.arriba ? '' : undefined} data-hasta-el-final={donde?.hastaElFinal ? '' : undefined} style={donde ? conVariables({ '--corre': `${donde.corre}px`, '--entra': `${donde.entra}px`, '--cabe': `${donde.cabe}px` }) : undefined} hidden={!abierto} tabIndex={-1}>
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
