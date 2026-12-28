/**
 * Los dibujos de Aprender en el navegador. Los hace el mismo programa de la web nueva (`public/aprender/motor.js`), que se trae
 * recién al entrar. Él es dueño de lo que hay en su lugar: React le da la caja y los colores, le avisa si cambia cuánto se quiere
 * saber, y lo saca al irse. Cada uno se arma al acercarse a la pantalla.
 */
import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useApariencia } from '../../apariencia';
import { LETRA } from '../letra';
import { COLOR } from '../tema';
import type { DatosDelDibujo, Ejemplo, Indice, Leccion, Tema } from './lectura';

export const HAY_APRENDER = true;
const LUGAR = '/aprender';

/** Lo que se usa de un nodo del navegador: la app no trae sus tipos. */
interface Nodo {
  innerHTML: string;
  replaceChildren(): void;
}
interface Etiqueta {
  onload: () => void;
  onerror: () => void;
  src: string;
  rel: string;
  href: string;
  remove(): void;
}
interface AP {
  readonly LECCION: Leccion;
  readonly USAR: readonly Leccion[];
  readonly PORTADAS: Readonly<Record<string, (lugar: Nodo, quieta?: boolean) => (() => void) | undefined>>;
  readonly monta: (lugar: Nodo, datos: DatosDelDibujo, como: { readonly hondo: number; readonly paso?: PropsDelDibujo['paso'] }) => { readonly hondo: (n: number) => void; readonly fuera: () => void } | null;
  readonly ejemplo: (lugar: Nodo, e: Ejemplo) => { readonly fuera: () => void } | undefined;
  readonly glifo: (cual: string, como: { readonly t: number }) => string;
}
interface Mirador {
  observe(n: Nodo): void;
  disconnect(): void;
}
const nav = globalThis as unknown as {
  readonly AP?: AP;
  readonly document: { createElement(que: 'script' | 'link'): Etiqueta; readonly head: { append(e: Etiqueta): void } };
  readonly IntersectionObserver: new (f: (v: readonly { readonly isIntersecting: boolean }[]) => void, como: { readonly rootMargin: string }) => Mirador;
  readonly fetch: typeof fetch;
};

export interface Motor {
  readonly lecciones: readonly Leccion[];
  readonly ap: AP;
}

const guardado = new Map<string, Promise<unknown>>();
/** Se pide una vez. Si no llegó, el próximo intento lo vuelve a pedir. */
function unaVez<T>(clave: string, traer: () => Promise<T>): Promise<T> {
  const antes = guardado.get(clave) as Promise<T> | undefined;
  if (antes) return antes;
  const p = traer();
  guardado.set(clave, p);
  p.catch(() => guardado.delete(clave));
  return p;
}
const archivo = (nombre: string): Promise<void> =>
  unaVez(
    nombre,
    () =>
      new Promise<void>((ok, no) => {
        const estilo = nombre.endsWith('.css');
        const e = nav.document.createElement(estilo ? 'link' : 'script');
        e.onload = () => ok();
        e.onerror = () => {
          e.remove();
          no(new Error(`No llegó ${nombre}`));
        };
        if (estilo) {
          e.rel = 'stylesheet';
          e.href = `${LUGAR}/${nombre}`;
        } else e.src = `${LUGAR}/${nombre}`;
        nav.document.head.append(e);
      }),
  );
const json = <T,>(ruta: string): Promise<T> =>
  unaVez(ruta, async () => {
    const r = await nav.fetch(`${LUGAR}/${ruta}`);
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  });

export const traerElMotor = async (): Promise<Motor> => {
  // Los colores y el punto de partida, antes; los del programa, después.
  await Promise.all([archivo('app.css').then(() => archivo('motor.css')), archivo('motor.js')]);
  const ap = nav.AP;
  if (!ap?.LECCION) throw new Error('No llegó el programa');
  return { lecciones: [...ap.USAR, ap.LECCION], ap };
};
export const traerElIndice = (): Promise<Indice> => json('indice.json');
/** El nombre sale de la lista, nunca de lo que alguien escriba. */
export const traerElTema = (id: string): Promise<Tema> => json(`temas/${id}.json`);

// ─── En su lugar ────────────────────────────────────────────────────────────────────────────────

/** Los nombres que usan los dibujos, con los colores y las letras de la app. */
const losColores = (): Record<string, string> => ({
  '--tinta': COLOR.tinta,
  '--texto': COLOR.tinta,
  '--tenue': COLOR.tenue,
  '--fondo': COLOR.fondo,
  '--ap-papel': COLOR.fondo,
  '--linea': COLOR.linea,
  '--borde': COLOR.linea,
  '--linea-fuerte': COLOR.lineaFuerte,
  '--accion': COLOR.accion,
  '--enlace': COLOR.enlace,
  '--senal': COLOR.senal,
  '--error': COLOR.error,
  '--macro-1': COLOR.macro1,
  '--macro-2': COLOR.macro2,
  '--macro-3': COLOR.macro3,
  '--font-titulo': LETRA.tituloFino,
  '--font-serif': LETRA.realce,
  '--font-dato': LETRA.dato,
  '--font-texto': LETRA.texto,
});

/** La caja donde dibuja el programa. `nivel` va en el atributo que él mira para mostrar u ocultar las cuentas. */
function Lugar({ lugar, nivel, alto, callado = false }: { readonly lugar: (n: Nodo | null) => void; readonly nivel?: number; readonly alto?: number; readonly callado?: boolean }): ReactNode {
  const { tema } = useApariencia();
  const adentro = createElement('div', { ref: lugar as never, style: alto === undefined ? undefined : { height: alto } });
  return createElement('div', { 'data-tema': tema }, createElement('div', { className: 'be-aprender', 'data-hondo': nivel, 'aria-hidden': callado || undefined, style: losColores() as CSSProperties }, adentro));
}

/** Arma algo en su lugar cuando se acerca a la pantalla. Lo que arma dice cómo sacarlo. */
function useAlAcercarse(armar: (n: Nodo) => (() => void) | undefined, de: readonly unknown[]): (n: Nodo | null) => void {
  const [nodo, setNodo] = useState<Nodo | null>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    if (!nodo || cerca) return;
    const mira = new nav.IntersectionObserver(
      (v) => {
        if (v.some((x) => x.isIntersecting)) setCerca(true);
      },
      { rootMargin: '500px 0px' },
    );
    mira.observe(nodo);
    return () => mira.disconnect();
  }, [nodo, cerca]);
  useEffect(() => {
    if (!nodo || !cerca) return;
    const sacar = armar(nodo);
    return () => {
      sacar?.();
      nodo.replaceChildren();
    };
    // Se arma de nuevo solo si cambia lo que se dibuja.
  }, [nodo, cerca, ...de]);
  return setNodo;
}

export interface PropsDelDibujo {
  readonly motor: Motor;
  readonly datos: DatosDelDibujo;
  /** 1, 2 o 3. */
  readonly nivel: number;
  readonly paso?: { readonly k: number; readonly n: string; readonly abre: string };
}
export function Dibujo({ motor, datos, nivel, paso }: PropsDelDibujo) {
  const vivo = useRef<ReturnType<AP['monta']>>(null);
  const elNivel = useRef(nivel);
  const { k, n, abre } = paso ?? {};
  const lugar = useAlAcercarse(
    (nodo) => {
      vivo.current = motor.ap.monta(nodo, datos, { hondo: elNivel.current, paso: k && n && abre ? { k, n, abre } : undefined });
      return () => {
        vivo.current?.fuera();
        vivo.current = null;
      };
    },
    [motor, datos, k, n, abre],
  );
  useEffect(() => {
    elNivel.current = nivel;
    vivo.current?.hondo(nivel);
  }, [nivel]);
  return <Lugar lugar={lugar} nivel={nivel} />;
}

export function UnEjemplo({ motor, ejemplo, nivel }: { readonly motor: Motor; readonly ejemplo: Ejemplo; readonly nivel: number }) {
  const lugar = useAlAcercarse((nodo) => motor.ap.ejemplo(nodo, ejemplo)?.fuera, [motor, ejemplo]);
  return <Lugar lugar={lugar} nivel={nivel} />;
}

/** El dibujo que abre una lección. Chico y quieto es solo una seña: lo que dice está al lado. */
export function Portada({ motor, cual, alto, chica = false }: { readonly motor: Motor; readonly cual: string; readonly alto: number; readonly chica?: boolean }) {
  const lugar = useAlAcercarse(
    (nodo) => {
      (nodo as unknown as { className: string }).className = `ap-portada${chica ? ' ap-portada--chica' : ''}`;
      return motor.ap.PORTADAS[cual]?.(nodo, chica);
    },
    [motor, cual, chica],
  );
  return <Lugar lugar={lugar} alto={alto} callado={chica} />;
}

export function Glifo({ motor, cual }: { readonly motor: Motor; readonly cual: string }) {
  const lugar = useAlAcercarse(
    (nodo) => {
      nodo.innerHTML = motor.ap.glifo(cual, { t: 48 });
      return undefined;
    },
    [motor, cual],
  );
  return <Lugar lugar={lugar} alto={48} callado />;
}
