'use client';

/**
 * Las piezas comunes del Resumen de cada área (maqueta aprobada por Elián el 2026-12-03; `area-herramientas/fuente.html`):
 *
 * - **El contexto del Resumen:** el área, la persona, el eje de semanas del período de la ficha (12 semanas y la actual, o
 *   4 u 8) y adónde lleva cada sección. Adentro, el contexto de la ficha (`ProveedorDeUnGrafico`), para reutilizar las
 *   lecturas de la Vista general sin copiarlas.
 * - **Cada pieza lee al entrar en pantalla** (decisión 2): pide su lectura con `usePedido` cuando se ve (o casi). Las
 *   lecturas viven una sola vez en la raíz del Resumen y se reparten; mientras están en vuelo se comparten con las de la
 *   ficha (`compartirLecturaEnCurso`). No hay una lectura compuesta nueva.
 * - **La pieza se toca entera** (`Pieza`): el título es el único enlace (con teclado y con el lector de pantalla); el clic en
 *   el resto de la tarjeta repite ese enlace, con la misma guardia y Ctrl o Cmd. Los controles de adentro (el clip, los
 *   segmentos, «Ver el registro») hacen lo suyo y no navegan: sobre ellos la tarjeta no se resalta.
 * - **«Ver los números» no está a la vista:** la tabla gemela de cada gráfico la lee siempre el lector de pantalla; con el
 *   teclado aparece un botón que la abre debajo del gráfico (crítica 3, punto 6).
 * - **Los estados:** el esqueleto mientras lee, la falla con «Reintentar» (una falla no es un vacío) y el vacío honesto.
 */
import type { EjeDeLasSemanas, GraficoDeLaRevision } from '@be/domain';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type PointerEvent as EventoDePuntero, type ReactNode, type RefObject } from 'react';
import { Enlace } from '../../../../components/enlace';
import { BloqueDeEstado, Cargando } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import type { MotivoDeFalla } from '../../../../lib/fallas';
import { diaDelAnioEnCurso } from '../../../../lib/formato';
import { razonDeFalla } from '../seguimiento/contexto';
import { ICONO_DE_FALLA } from '../seguimiento/iconos-de-metrica';
import { MAXIMO_DE_GRAFICOS_ADJUNTOS, NOMBRE_DEL_GRAFICO_DE_LA_REVISION } from '@be/domain';
import { alternarEnLaBandeja, estaEnLaBandeja, useBandeja } from './bandeja';

export type AreaDelResumenDelArea = 'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA';

/** «mié 16 dic»: el día de la semana y la fecha (con el año si no es el de hoy). */
const DIA_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const;
export const diaConSemana = (fecha: string, hoy: string): string => `${DIA_CORTO[new Date(`${fecha}T12:00:00Z`).getUTCDay()]} ${diaDelAnioEnCurso(fecha, hoy)}`;

/** «1 día», «3 días». */
export const dias = (n: number): string => `${n} ${n === 1 ? 'día' : 'días'}`;

export interface ContextoDelResumenDelArea {
  readonly area: AreaDelResumenDelArea;
  readonly asesoradoId: string;
  readonly eje: EjeDeLasSemanas;
  readonly hoy: string;
  /** La dirección de una sección del área (`registros`, `plan`, `revisiones`…), con lo que se le sume. */
  readonly destino: (vista: string, extra?: Readonly<Record<string, string>>) => string;
  /** Pide una lectura de la raíz: se hace una sola vez, la primera vez que una pieza que la usa entra en pantalla. */
  readonly pedir: (clave: string) => void;
  /** `true` adentro de una revisión (DL-220): sin enlaces, sin clip y sin bandeja. */
  readonly adjunto: boolean;
}

const Contexto = createContext<ContextoDelResumenDelArea | null>(null);
export const ProveedorDelResumenDelArea = Contexto.Provider;

export function useResumenDelArea(): ContextoDelResumenDelArea {
  const c = useContext(Contexto);
  if (!c) throw new Error('useResumenDelArea fuera del Resumen de un área');
  return c;
}

/** Las lecturas pedidas por las piezas: un conjunto que solo crece (una lectura pedida no se deja de pedir). */
export function usePedidas(): { readonly pedidas: ReadonlySet<string>; readonly pedir: (clave: string) => void } {
  const [pedidas, setPedidas] = useState<ReadonlySet<string>>(() => new Set());
  const pedir = useCallback((clave: string) => setPedidas((p) => (p.has(clave) ? p : new Set([...p, clave]))), []);
  return { pedidas, pedir };
}

/** Si el elemento ya entró en pantalla (o está a menos de 240 px de entrar). Una vez visto, queda visto. */
export function useAlVerse(ref: RefObject<Element | null>): boolean {
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    if (visto) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisto(true);
      return;
    }
    const o = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        setVisto(true);
        o.disconnect();
      }
    }, { rootMargin: '240px 0px' });
    o.observe(el);
    return () => o.disconnect();
  }, [ref, visto]);
  return visto;
}

/** Pide las lecturas de una pieza cuando entra en pantalla. Adentro de una revisión, enseguida. */
export function usePedido(claves: readonly string[], ref: RefObject<Element | null>): void {
  const { pedir, adjunto } = useResumenDelArea();
  const visto = useAlVerse(ref);
  const lista = claves.join('|');
  useEffect(() => {
    if (visto || adjunto) for (const c of lista.split('|')) if (c) pedir(c);
  }, [visto, adjunto, lista, pedir]);
}

/** El ancho de un elemento en píxeles: los gráficos se dibujan a su ancho real (la letra no se agranda ni se achica). */
export function useAncho(ref: RefObject<Element | null>, inicial = 520): number {
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
    // El elemento puede aparecer después (una pieza que termina de leer): se vuelve a mirar cuando cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, ref.current]);
  return ancho;
}

/**
 * Lo que dentro de una pieza es un control propio: tocarlo hace lo suyo y no lleva a la sección. Las semanas y las marcas
 * consultables de un gráfico tienen `tabindex`.
 */
const CONTROLES_DE_LA_PIEZA = 'a, button, summary, details, input, select, textarea, label, dialog, [role="button"], [tabindex]';

export interface DestinoDeLaPieza {
  readonly href: string;
  /** La sección, como se ve a la derecha del título: «Registros». */
  readonly texto: string;
}

export interface NumerosDeLaPieza {
  readonly titulo: string;
  readonly cabecera: readonly string[];
  readonly filas: readonly (readonly (string | number)[])[];
}

/**
 * Una pieza del Resumen del área. Con `destino`, se toca entera y lleva a su sección; con `clip`, se puede sumar a la
 * revisión (DL-220, DL-221). `numeros` es su tabla gemela.
 */
export function Pieza({
  titulo,
  destino = null,
  clip = null,
  controles = null,
  bajada = null,
  ancla,
  clase = '',
  numeros = null,
  pie = null,
  cuerpo,
  children,
}: {
  titulo: ReactNode;
  destino?: DestinoDeLaPieza | null;
  clip?: GraficoDeLaRevision | null;
  controles?: ReactNode;
  bajada?: ReactNode;
  /** `data-pieza`: las pruebas y las capturas la encuentran por acá. */
  ancla: string;
  clase?: string;
  numeros?: NumerosDeLaPieza | null;
  pie?: ReactNode;
  /** La referencia del cuerpo: la pieza pide sus lecturas cuando entra en pantalla. */
  cuerpo?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const { adjunto } = useResumenDelArea();
  const id = useId();
  const enlace = useRef<HTMLAnchorElement>(null);
  const tocable = destino !== null && !adjunto;
  const alTocar = (e: MouseEvent<HTMLElement>) => {
    if (!tocable) return;
    const destinoDelClic = e.target as Element;
    if (e.defaultPrevented || e.button !== 0 || !e.currentTarget.contains(destinoDelClic)) return;
    if (destinoDelClic.closest(CONTROLES_DE_LA_PIEZA)) return;
    if ((window.getSelection()?.toString() ?? '').trim().length > 0) return;
    enlace.current?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
  };
  return (
    <section className={`ra-pieza${tocable ? ' ra-pieza--tocable' : ''} ${clase}`.trim()} aria-labelledby={`${id}-titulo`} data-pieza={ancla} onClick={alTocar}>
      <header className="ra-pieza__cabecera">
        <h3 id={`${id}-titulo`} className="ra-pieza__titulo">
          {tocable ? (
            <Enlace ref={enlace} className="ra-pieza__enlace" href={destino.href}>
              {titulo}
              <span className="visualmente-oculto">: abrir {destino.texto}</span>
            </Enlace>
          ) : (
            titulo
          )}
        </h3>
        {controles ? <div className="ra-pieza__controles">{controles}</div> : null}
        {tocable ? (
          <span className="ra-pieza__destino" aria-hidden="true">
            {destino.texto}
            <Icono nombre="derecha" tamano={15} />
          </span>
        ) : null}
        {clip && !adjunto ? <ClipDeLaRevision chart={clip} /> : null}
      </header>
      {bajada ? <p className="ra-pieza__bajada">{bajada}</p> : null}
      <div className="ra-pieza__cuerpo" ref={cuerpo}>
        {children}
      </div>
      {numeros ? <LosNumeros {...numeros} /> : null}
      {pie ? <div className="ra-pieza__pie">{pie}</div> : null}
    </section>
  );
}

/**
 * El clip de una pieza (DL-220 y DL-221): la suma a la bandeja «Para la revisión» o la saca. Con el tope elegido (ocho
 * desde el pedido del 2026-12-04), los demás no se pueden sumar y lo dicen. Es un control: no lleva a ninguna sección.
 */
function ClipDeLaRevision({ chart }: { chart: GraficoDeLaRevision }) {
  const { area, asesoradoId, eje } = useResumenDelArea();
  const areaDeLaBandeja = area === 'ENTRENAMIENTO' ? 'ENTRENAMIENTO' : 'NUTRICION';
  const bandeja = useBandeja(asesoradoId, areaDeLaBandeja);
  if (area === 'ANTROPOMETRIA') return null;
  const elegido = estaEnLaBandeja(bandeja, chart);
  const lleno = !elegido && bandeja.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS;
  return (
    <button
      type="button"
      className="ra-clip"
      aria-pressed={elegido}
      disabled={lleno}
      title={lleno ? `Ya elegiste ${MAXIMO_DE_GRAFICOS_ADJUNTOS}: para sumar otro, sacá uno de la bandeja.` : undefined}
      onClick={() => alternarEnLaBandeja(asesoradoId, areaDeLaBandeja, chart, { start: eje.desde, end: eje.hasta })}
    >
      <Icono nombre={elegido ? 'tilde' : 'revision'} tamano={15} />
      {elegido ? 'En la revisión' : 'Para la revisión'}
      <span className="visualmente-oculto"> · {NOMBRE_DEL_GRAFICO_DE_LA_REVISION[chart].titulo}</span>
    </button>
  );
}

/** La tabla gemela: el lector de pantalla la lee siempre; con el teclado, «Ver los números» la abre a la vista. */
export function LosNumeros({ titulo, cabecera, filas }: NumerosDeLaPieza) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  return (
    <div className="ra-numeros">
      <button type="button" className="ra-numeros__boton" aria-expanded={abierta} aria-controls={id} onClick={() => setAbierta((a) => !a)}>
        {abierta ? 'Ocultar los números' : 'Ver los números'}
        <span className="visualmente-oculto"> de «{titulo}»</span>
      </button>
      {/* Oculta, la tabla va adentro de un bloque oculto: una tabla no se achica a 1 px y ensanchaba la página. */}
      <div className={abierta ? 'ra-numeros__marco' : 'visualmente-oculto'}>
      <table id={id} className="ra-numeros__tabla">
        <caption>{titulo}</caption>
        <thead>
          <tr>
            {cabecera.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i}>
              {f.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {c}
                  </th>
                ) : (
                  <td key={j}>{c}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

/** Mientras lee: la forma de la pieza, sin valores (DL-211), y un solo aviso para el lector. */
export function PiezaCargando({ que, forma = 'grafico' }: { que: string; forma?: 'grafico' | 'tarjeta' }) {
  return <Cargando forma={forma} filas={3} que={que} />;
}

/** Lo que no se pudo leer, en el lugar de la pieza: una falla no es un vacío. */
export function PiezaConFalla({ que, motivo, onReintentar }: { que: string; motivo: MotivoDeFalla; onReintentar: () => void }) {
  return (
    <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[motivo]} titulo={`No pudimos leer ${que}`} onReintentar={onReintentar} deQue={que}>
      {razonDeFalla(motivo)}
    </BloqueDeEstado>
  );
}

/** Un vacío honesto: qué no hay, y con qué aparece. */
export function PiezaVacia({ children }: { children: ReactNode }) {
  return <p className="ra-vacio">{children}</p>;
}

/** Sin acceso a lo que la pieza muestra (el PDP decide en cada lectura): una línea neutra. */
export function PiezaSinAcceso({ que }: { que: string }) {
  return <p className="ra-vacio">{que} no está disponible con tu acceso actual.</p>;
}

/** Las marcas de una leyenda, en una lista. */
export function LeyendaDeLaPieza({ items }: { items: readonly (readonly [ReactNode, string])[] }) {
  const id = useId();
  return (
    <ul className="ra-leyenda" aria-label="Leyenda">
      {items.map(([marca, texto], i) => (
        <li key={`${id}-${i}`}>
          {marca}
          {texto}
        </li>
      ))}
    </ul>
  );
}

/** Una cifra del renglón de cinco: el rótulo (con su marca: hueca lo indicado, llena lo registrado), el número y su base. */
export interface CifraDelResumen {
  readonly rotulo: string;
  readonly marca?: 'hueco' | 'lleno' | null;
  readonly valor: string;
  readonly unidad?: string;
  readonly base: string;
}

/** Las cifras de lo indicado y lo registrado, del mismo tamaño; cada una con su base. Nunca la resta. */
export function CincoCifras({ cifras }: { cifras: readonly CifraDelResumen[] }) {
  return (
    <dl className="ra-cifras" data-cifras={cifras.length}>
      {cifras.map((c) => (
        <div key={c.rotulo} className="ra-cifra">
          <dt>
            {c.marca ? <i className={`ra-cifra__marca ra-cifra__marca--${c.marca}`} aria-hidden="true" /> : null}
            {c.rotulo}
          </dt>
          <dd>
            <span className="ra-cifra__valor">
              {c.valor}
              {c.unidad ? <small> {c.unidad}</small> : null}
            </span>
            <span className="ra-cifra__base">{c.base}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** El selector interno de una pieza (el macro, pliegues o perímetros): botones que no navegan. */
export function Segmentos<T extends string>({ etiqueta, opciones, valor, onElegir }: { etiqueta: string; opciones: readonly { readonly clave: T; readonly texto: string }[]; valor: T; onElegir: (v: T) => void }) {
  return (
    <div className="ra-segmentos" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.clave} type="button" aria-pressed={o.clave === valor} onClick={() => onElegir(o.clave)}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** El globo de un gráfico: con el puntero, sobre las marcas que lo tienen (`data-globo`). Es para quien ve: la tabla ya lo dice. */
export function useGloboDelGrafico(): { readonly nodo: ReactNode; readonly props: { onPointerMove: (e: EventoDePuntero) => void; onPointerLeave: () => void } } {
  const [globo, setGlobo] = useState<{ texto: string; x: number; y: number } | null>(null);
  const props = useMemo(
    () => ({
      onPointerMove: (e: EventoDePuntero) => {
        const el = (e.target as Element).closest('[data-globo]');
        const texto = el?.getAttribute('data-globo') ?? null;
        setGlobo(texto ? { texto, x: e.clientX, y: e.clientY } : null);
      },
      onPointerLeave: () => setGlobo(null),
    }),
    [],
  );
  const nodo = globo ? (
    <div className="vg-globo" aria-hidden="true" style={{ left: Math.max(8, Math.min(globo.x + 12, (typeof window === 'undefined' ? 1200 : window.innerWidth) - 260)), top: Math.max(8, globo.y - 44) }}>
      {globo.texto}
    </div>
  ) : null;
  return { nodo, props };
}
