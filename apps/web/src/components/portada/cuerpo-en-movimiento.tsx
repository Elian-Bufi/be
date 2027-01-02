'use client';

/**
 * El cuerpo de BE haciendo un ejercicio: el mismo de la app (`public/cuerpo-3d`, ya armado; sus obras, en `LICENCIAS.txt`).
 * - Pesa cerca de un mega y medio comprimido: se pide una sola vez, cuando la persona se acerca, y no con el ahorro de datos.
 * - Hasta que está dibujado, o si algo no llega, se ve la foto. Con «reducir movimiento» arranca quieto en el punto del ejercicio, y el botón
 *   lo pone en marcha: ahí lo pidió la persona.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

const CARPETA = '/cuerpo-3d/';
export type Cual = 'mujer' | 'hombre';
type LoQueLleva = { readonly discos: readonly number[] } | { readonly kg: number } | null;

/** Sus licencias piden nombrar las obras donde se lo muestra. */
export const CREDITO_DEL_CUERPO =
  'Cuerpo: MakeHuman (CC0) y Human Base Meshes, Blender Studio (CC0), modificados. Cabeza: Human Base Meshes, Blender Studio (CC0), modificada. Músculos: BodyParts3D, © The Database Center for Life Science, licencia CC Attribution 4.0 International, modificados.';

interface Montado {
  poner(ejercicio: string, opciones: object): void;
  carga(lleva: LoQueLleva): void;
  pausa(si: boolean): void;
  ajustar(opciones: { readonly quieto: boolean | undefined }): void;
  soltar(): void;
  readonly estado: { readonly hay: boolean; readonly pausado: boolean };
}
interface Escenario {
  listo(): Promise<unknown>;
  montar(el: Element, opciones: object): Montado;
  readonly RUTAS: { signo: string };
}

const archivos = new Map<string, Promise<void>>();
function traer(nombre: string, version: string): Promise<void> {
  const ya = archivos.get(nombre);
  if (ya) return ya;
  const llega = new Promise<void>((ok, no) => {
    const ruta = `${CARPETA}${nombre}?v=${version}`;
    const e = nombre.endsWith('.css') ? Object.assign(document.createElement('link'), { rel: 'stylesheet', href: ruta }) : Object.assign(document.createElement('script'), { src: ruta });
    e.onload = () => ok();
    e.onerror = () => {
      archivos.delete(nombre);
      no(new Error(`No llegó ${nombre}`));
    };
    document.head.append(e);
  });
  archivos.set(nombre, llega);
  return llega;
}

let version: Promise<string> | null = null;
const suyos = (quien: Cual): readonly string[] => ['escena.css', 'escena.js', `cuerpo-${quien}.js`, 'sombras.js'];
const ahorraDatos = (): boolean => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData ?? false;
const pedirLaVersion = (): Promise<string> => (version ??= fetch(`${CARPETA}indice.json`).then(async (r) => String(((await r.json()) as { version: unknown }).version)));

async function cargar(quien: Cual): Promise<Escenario> {
  // Si no llegó, la próxima vez se pide de nuevo.
  const v = await pedirLaVersion().catch((e: unknown) => {
    version = null;
    throw e;
  });
  await Promise.all(suyos(quien).map((n) => traer(n, v)));
  const escenario = (window as unknown as { ESCENARIO?: Escenario }).ESCENARIO;
  if (!escenario) throw new Error('Sin escenario');
  escenario.RUTAS.signo = `${CARPETA}signo.png?v=${v}`;
  if (!(await escenario.listo())) throw new Error('Sin dibujante');
  return escenario;
}

const menosMovimiento = (): MediaQueryList => matchMedia('(prefers-reduced-motion: reduce)');

/** Con `espera`, se ve la foto y no baja nada: la página todavía tiene algo más urgente que traer. */
export function CuerpoEnMovimiento({ ejercicio, quien, musculos, lleva, espera = false, children }: { ejercicio: string; quien: Cual; musculos: Readonly<Record<string, number>>; lleva: LoQueLleva; espera?: boolean; children: ReactNode }) {
  const lugar = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  const [montado, setMontado] = useState<Montado | null>(null);
  const [seVe, setSeVe] = useState(false);
  const [pausado, setPausado] = useState(false);
  const inicial = useRef({ ejercicio, musculos });
  inicial.current = { ejercicio, musculos };

  useEffect(() => {
    const n = lugar.current;
    if (!n || espera || ahorraDatos()) return;
    const mira = new IntersectionObserver((l) => l.some((x) => x.isIntersecting) && setCerca(true), { rootMargin: '700px 0px' });
    mira.observe(n);
    return () => mira.disconnect();
  }, [espera]);

  useEffect(() => {
    if (!cerca) return;
    let vigente = true;
    let este: Montado | null = null;
    let cuadro = 0;
    const prefiere = menosMovimiento();
    const segunPrefiere = () => {
      if (!prefiere.matches || !este) return;
      este.ajustar({ quieto: undefined });
      este.pausa(true);
      setPausado(true);
    };
    prefiere.addEventListener('change', segunPrefiere);
    cargar(quien)
      .then((escenario) => {
        if (!vigente || !lugar.current) return;
        este = escenario.montar(lugar.current, { ...inicial.current, quien, tema: 'azul-noche', vista: 'musculo', prendidos: true, instrumento: true, rotulo: true });
        segunPrefiere();
        setMontado(este);
        const mirar = () => {
          if (!vigente || !este) return;
          if (este.estado.hay) setSeVe(true);
          else cuadro = requestAnimationFrame(mirar);
        };
        mirar();
      })
      // Algo no llegó: queda la foto.
      .catch(() => undefined);
    return () => {
      vigente = false;
      cancelAnimationFrame(cuadro);
      prefiere.removeEventListener('change', segunPrefiere);
      este?.soltar();
      setMontado(null);
      setSeVe(false);
      setPausado(false);
    };
  }, [cerca, quien]);

  const encendidos = JSON.stringify(musculos);
  const carga = JSON.stringify(lleva);
  useEffect(() => {
    montado?.poner(ejercicio, { musculos: JSON.parse(encendidos) as object });
    lugar.current?.firstElementChild?.setAttribute('aria-label', `${ejercicio}, en movimiento. Con las flechas se gira y con la barra espaciadora se pausa.`);
  }, [montado, ejercicio, encendidos]);
  useEffect(() => {
    montado?.carga(JSON.parse(carga) as LoQueLleva);
  }, [montado, carga, ejercicio]);

  /** El botón dice lo que pasa de verdad; y si la persona lo puso en marcha, se mueve aunque prefiera menos movimiento. */
  const ponerseAlDia = () => {
    const quieta = montado?.estado.pausado ?? false;
    if (!quieta && menosMovimiento().matches) montado?.ajustar({ quieto: false });
    setPausado(quieta);
  };

  return (
    <div className="po-cuerpo3d" data-se-ve={seVe ? '' : undefined}>
      <div className="po-cuerpo3d__foto">{children}</div>
      {/* También se pausa con la barra espaciadora, desde adentro: el botón se entera. */}
      <div ref={lugar} className="po-cuerpo3d__lugar" onKeyUp={ponerseAlDia} />
      {montado && seVe ? (
        <button
          type="button"
          className="po-cuerpo3d__pausa"
          aria-label={pausado ? 'Ver el movimiento' : 'Pausar el movimiento'}
          onClick={() => {
            montado.pausa(!montado.estado.pausado);
            ponerseAlDia();
          }}
        >
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true">
            <path d={pausado ? 'M6.5 4.2v11.6L15.8 10z' : 'M5.5 4h3v12h-3zM11.5 4h3v12h-3z'} />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
