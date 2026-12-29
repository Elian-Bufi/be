/**
 * El cuerpo que hace el ejercicio, en la web: carga el escenario de «El gimnasio de BE» desde la carpeta del build y lo
 * monta donde iba la foto. La foto queda hasta que el cuerpo está dibujado, y vuelve si algo no llega.
 *
 * - Pesa cerca de un mega y medio comprimido: se pide una sola vez, y solo si la pantalla muestra un ejercicio que se mueve.
 *   Con el ahorro de datos del navegador prendido no se pide.
 * - Hay un solo dibujante para toda la página: el escenario lo pasa al que está a la vista.
 * - Con «reducir movimiento», el cuerpo queda quieto en el punto del ejercicio (lo respeta el escenario).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { extra } from '../../api';
import { useApariencia } from '../../apariencia';
import { COLOR } from '../tema';
import { useCualCuerpo } from './cual-cuerpo';
import type { CuerpoQueSeMueve } from './en-movimiento';
import { useMusculosPrendidos } from './musculos-prendidos';
import { carpetaDelCuerpo, leerElIndice, musculosQueSeEncienden, type IndiceDelCuerpo } from './movimiento';

export type { CuerpoQueSeMueve } from './en-movimiento';

// ─── Lo que se usa del navegador y del escenario ────────────────────────────────────────────────

interface Etiqueta {
  src?: string;
  href?: string;
  rel?: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}
interface Montado {
  poner(ejercicio: string, opciones: object): void;
  mirar(vista: string): void;
  tema(tema: string): void;
  quien(quien: string): void;
  pausa(si: boolean): void;
  lento(si: boolean): void;
  descansa(si: boolean): void;
  carga(lleva: object | null): void;
  ajustar(opciones: object): void;
  soltar(): void;
  readonly estado: { readonly hay: boolean; readonly viva: boolean };
}
interface ElEscenario {
  listo(): Promise<unknown>;
  montar(el: unknown, opciones: object): Montado;
  readonly RUTAS: { signo: string };
}
interface Navegador {
  readonly document: { createElement(que: 'script' | 'link'): Etiqueta; readonly head: { append(e: Etiqueta): void } };
  readonly navigator: { readonly connection?: { readonly saveData?: boolean } };
  ESCENARIO?: ElEscenario;
  fetch(ruta: string): Promise<{ readonly ok: boolean; json(): Promise<unknown> }>;
  requestAnimationFrame(f: () => void): number;
  cancelAnimationFrame(id: number): void;
}
const nav = globalThis as unknown as Navegador;

// ─── El índice y los archivos: una sola vez para toda la app ────────────────────────────────────

const carpeta = nav.navigator?.connection?.saveData ? null : carpetaDelCuerpo(extra.cuerpo3d ?? null);
let indice: IndiceDelCuerpo | null = null;
let pedido = false;
const avisar = new Set<() => void>();
const cambiar = (nuevo: IndiceDelCuerpo | null) => {
  indice = nuevo;
  for (const f of avisar) f();
};

function escuchar(f: () => void): () => void {
  avisar.add(f);
  if (carpeta && !pedido) {
    pedido = true;
    nav
      .fetch(`${carpeta}indice.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((dato) => cambiar(leerElIndice(dato)))
      .catch(() => cambiar(null));
  }
  return () => void avisar.delete(f);
}

/** Si ese ejercicio se puede ver en movimiento: hay carpeta, llegó el índice y el ejercicio está. */
export function useSeMueve(ejercicio: string | null): boolean {
  const i = useSyncExternalStore(escuchar, () => indice);
  return ejercicio !== null && (i?.ejercicios.has(ejercicio) ?? false);
}

const archivos = new Map<string, Promise<void>>();
function traer(nombre: string, version: string): Promise<void> {
  const ya = archivos.get(nombre);
  if (ya) return ya;
  const llega = new Promise<void>((ok, no) => {
    const estilo = nombre.endsWith('.css');
    const e = nav.document.createElement(estilo ? 'link' : 'script');
    e.onload = () => ok();
    e.onerror = () => no(new Error(`No llegó ${nombre}`));
    const ruta = `${carpeta}${nombre}?v=${version}`;
    if (estilo) {
      e.rel = 'stylesheet';
      e.href = ruta;
    } else e.src = ruta;
    nav.document.head.append(e);
  });
  archivos.set(nombre, llega);
  return llega;
}

async function cargar(quien: 'mujer' | 'hombre'): Promise<ElEscenario> {
  const version = indice?.version;
  if (!carpeta || !version) throw new Error('Sin cuerpo');
  await Promise.all(['escena.css', 'escena.js', `cuerpo-${quien}.js`, 'sombras.js'].map((n) => traer(n, version)));
  const escenario = nav.ESCENARIO;
  if (!escenario) throw new Error('Sin escenario');
  escenario.RUTAS.signo = `${carpeta}signo.png?v=${version}`;
  // Sin placa de video no hay dibujante: queda la foto.
  if (!(await escenario.listo())) throw new Error('Sin dibujante');
  return escenario;
}

// ─── El cuerpo, montado ─────────────────────────────────────────────────────────────────────────

export function CuerpoEnMovimiento({ token, sesionPerdida, ejercicio, musculos, vista = 'musculo', aire, conReloj = false, lento = false, enPausa = false, descansa = false, seGira = false, carga = null, children }: CuerpoQueSeMueve) {
  const { tema } = useApariencia();
  const quien = useCualCuerpo(token, sesionPerdida);
  const lugar = useRef<View>(null);
  const [montado, setMontado] = useState<Montado | null>(null);
  const [aLaVista, setALaVista] = useState(false);
  const prendidos = JSON.stringify(musculosQueSeEncienden(musculos));
  const conLuz = useMusculosPrendidos();
  const lleva = JSON.stringify(carga);
  const medidas = useRef(aire);
  medidas.current = aire;
  const inicial = useRef({ ejercicio, prendidos, conLuz, vista, tema, conReloj });
  inicial.current = { ejercicio, prendidos, conLuz, vista, tema, conReloj };

  useEffect(() => {
    if (!quien || quien === 'ninguno') return;
    let vigente = true;
    let este: Montado | null = null;
    let cuadro = 0;
    cargar(quien)
      .then((escenario) => {
        if (!vigente || !lugar.current) return;
        const i = inicial.current;
        este = escenario.montar(lugar.current, {
          ejercicio: i.ejercicio,
          quien,
          tema: i.tema,
          vista: i.vista,
          musculos: JSON.parse(i.prendidos) as object,
          prendidos: i.conLuz,
          instrumento: i.conReloj,
          rotulo: i.conReloj,
          margen: () => ({ x: medidas.current.costado, a: medidas.current.arriba, b: medidas.current.abajo, r: medidas.current.radio }),
        });
        setMontado(este);
        const mirar = () => {
          if (!vigente || !este) return;
          if (este.estado.hay) setALaVista(true);
          else cuadro = nav.requestAnimationFrame(mirar);
        };
        mirar();
      })
      // Algo no llegó: nadie se entera de un error por un dibujo. Queda la foto, acá y en las demás pantallas.
      .catch(() => cambiar(null));
    return () => {
      vigente = false;
      nav.cancelAnimationFrame(cuadro);
      este?.soltar();
      setMontado(null);
      setALaVista(false);
    };
  }, [quien]);

  // Las llaves importan: el escenario devuelve algo en cada pedido, y React lo tomaría por la limpieza del efecto.
  const paraLeer = `${ejercicio}, en movimiento.${musculos ? ` Trabaja ${musculos.texto}.` : ''} Con las flechas se gira y con la barra espaciadora se pausa.`;
  useEffect(() => {
    montado?.poner(ejercicio, { musculos: JSON.parse(prendidos) as object });
    // Lo que se lee va con las palabras de BE. Si no se gira, es un dibujo: no se nombra ni se llega con el teclado.
    const caja = (lugar.current as unknown as { readonly firstElementChild: { setAttribute(que: string, valor: string): void } | null } | null)?.firstElementChild;
    caja?.setAttribute('aria-label', paraLeer);
    caja?.setAttribute('tabindex', seGira ? '0' : '-1');
  }, [montado, ejercicio, prendidos, paraLeer, seGira]);
  useEffect(() => {
    montado?.ajustar({ prendidos: conLuz });
  }, [montado, conLuz, ejercicio]);
  useEffect(() => {
    montado?.carga(JSON.parse(lleva) as object | null);
  }, [montado, lleva, ejercicio]);
  useEffect(() => {
    montado?.mirar(vista);
  }, [montado, vista, ejercicio]);
  useEffect(() => {
    montado?.tema(tema);
  }, [montado, tema]);
  useEffect(() => {
    montado?.lento(lento);
  }, [montado, lento]);
  useEffect(() => {
    montado?.descansa(descansa);
  }, [montado, descansa]);
  useEffect(() => {
    montado?.pausa(enPausa);
  }, [montado, enPausa]);
  useEffect(() => {
    montado?.ajustar({});
  }, [montado, aire.costado, aire.arriba, aire.abajo, aire.radio]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={seGira ? 'auto' : 'none'}>
      {aLaVista ? null : <View style={StyleSheet.absoluteFill}>{children}</View>}
      <View ref={lugar} style={[StyleSheet.absoluteFill, { color: COLOR.tinta } as object]} {...(seGira ? {} : { 'aria-hidden': true })} />
    </View>
  );
}

