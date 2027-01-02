'use client';

/**
 * El cuerpo como índice de la hoja: cada valor y cada problema, unido con su lugar por una línea fina, y alrededor los años de la
 * historia con una marca por papel.
 * - Encendido quiere decir «está en la historia», no «está mal». Lo que no tiene un lugar no está: no se inventa.
 * - Alrededor no va el tiempo a escala: cada año ocupa según cuántos papeles tiene, y los años sin papeles no están.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { Icono } from '../../../components/icono';
import './indice.css';
import type { CuerpoVivo } from './cuerpo';
import { cuando, type EnElIndice } from './lectura';

export interface ElLugar {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
/** Lo que separa a los botones del borde y entre ellos. */
const LOS_BOTONES = 20;
/** Dónde va el aro en la caja: por fuera van los años, y abajo, lo del día que se recorre. */
export const elAroDelIndice = (w: number, h: number, rem: number): ElLugar => {
  const x = w / 2;
  const abajo = h - Math.min(rem * 3.75, 64);
  // Los cuatro botones, de a dos, en la esquina de abajo: el aro sube o cede hasta que sus años no los tocan.
  const esquina = LOS_BOTONES + 2 * Math.max(44, Math.min(rem * 2.5, 52));
  for (let r = Math.min(w, abajo) / 2 - 18; r > 60; r -= 2)
    for (let y = abajo / 2; y >= r + 18; y -= 2) if (Math.hypot(x - esquina, Math.max(0, h - esquina - y)) >= r + 22) return { x, y, r };
  return { x, y: 78, r: 60 };
};
/** Entre qué alturas van los nombres, en radios: más arriba el aro es angosto y taparían la cabeza. */
const NOMBRES_ENTRE = [-0.52, 0.76] as const;
/** El cuerpo entero, adentro del aro. */
export const METROS_EN_EL_ARO = 1.98;
/** La altura que va en el centro del aro. */
export const AL_MEDIO = 0.84;
/** Hasta dónde llega el cuerpo hacia cada costado, desde cada altura hacia abajo, en metros: la cabeza, el hombro, el brazo, la mano y la pierna. */
const SILUETA = [
  [9, 0.09],
  [1.43, 0.17],
  [1.39, 0.23],
  [1.35, 0.26],
  [1.1, 0.29],
  [0.98, 0.32],
  [0.63, 0.19],
] as const;
/** Cuánto sigue derecha la línea al salir del nombre, y cuánto aire queda entre él y el cuerpo. */
const [SALE, AIRE] = [8, 5];
/** Las letras que se prueban, en rem. Si no entran con ninguna, quedan los puntos, y se lee solo el nombre de lo que se señala o se toca. */
const LETRAS = [0.8125, 0.75] as const;
/** Dónde dobla la línea: todas las de un lado en la misma vertical, salvo que su lugar esté más afuera. */
const codo = (lado: EnElIndice['lado'], vertical: number, x: number): number => (lado === 'derecha' ? Math.max(vertical, x + 6) : Math.min(vertical, x - 6));

type Punto = readonly [x: number, y: number];
/** Si dos tramos se cruzan. Los que llegan al mismo punto no se cruzan: se juntan. */
export function seCruzan([a, b]: readonly [Punto, Punto], [c, d]: readonly [Punto, Punto]): boolean {
  const de = (p: Punto, q: Punto, r: Punto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return de(a, b, c) * de(a, b, d) < -1e-6 && de(c, d, a) * de(c, d, b) < -1e-6;
}
/** A cuánto pasa un tramo de un punto. */
function aCuanto([a, b]: readonly [Punto, Punto], p: Punto): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}
/** Una línea que pasa rozando el lugar de otra parece que llega ahí. */
export const rozan = (a: readonly [Punto, Punto], b: readonly [Punto, Punto]): boolean => Math.hypot(a[1][0] - b[1][0], a[1][1] - b[1][1]) > 1 && Math.min(aCuanto(a, b[1]), aCuanto(b, a[1])) < 7;
const enTodosLosOrdenes = <T,>(l: readonly T[]): readonly (readonly T[])[] => (l.length < 2 ? [l] : l.flatMap((x, i) => enTodosLosOrdenes([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));

export interface UnNombre extends EnElIndice {
  readonly y: number;
  /** Del centro del aro al borde de afuera del nombre. */
  readonly borde: number;
}
export interface Acomodados {
  readonly nombres: readonly UnNombre[];
  /** En píxeles. */
  readonly letra: number;
  /** Si entran todos sin taparse ni tapar el cuerpo. */
  readonly entran: boolean;
}
/**
 * Dónde va cada nombre: lo más cerca que se puede de la altura de su lugar, sin tocar el cuerpo ni a otro nombre, y en el orden en que
 * ninguna línea cruza a otra. `ancho`: cuánto mide cada uno, en veces su letra.
 */
export function acomodar(indice: readonly EnElIndice[], { y: cy, r }: ElLugar, cada: number, rem: number, ancho: (i: EnElIndice) => number): Acomodados {
  const porMetro = (r * 2) / METROS_EN_EL_ARO;
  const [desde, hasta] = [cy + r * NOMBRES_ENTRE[0], cy + r * NOMBRES_ENTRE[1]];
  const enElAro = (y: number) => Math.sqrt(Math.max(0, r ** 2 - (Math.abs(y - cy) + 10) ** 2)) - 14;
  const ahi = (y: number) => SILUETA.findLast(([alto]) => AL_MEDIO - (y - cy) / porMetro <= alto)![1] * porMetro;
  const delCuerpo = (y: number) => Math.max(ahi(y - 8), ahi(y + 8));
  const puntos = (i: EnElIndice): readonly Punto[] => i.anclas.map(([, [x, alto]]) => [x * porMetro, cy + (AL_MEDIO - alto) * porMetro]);
  const pide = (i: EnElIndice) => puntos(i).reduce((s, [, y]) => s + y, 0) / i.anclas.length;
  type Van = { readonly van: readonly UnNombre[]; readonly mal: number };
  const unLado = (lado: EnElIndice['lado'], letra: number): Van | null => {
    const z = lado === 'derecha' ? 1 : -1;
    let mejor: Van | null = null;
    for (const orden of enTodosLosOrdenes(indice.filter((i) => i.lado === lado))) {
      let y = desde - cada;
      const van = orden.map((i): UnNombre => {
        y = Math.max(y + cada, pide(i));
        while (y <= hasta && enElAro(y) - ancho(i) * letra < delCuerpo(y) + AIRE) y++;
        return { ...i, y, borde: enElAro(y) };
      });
      if (y > hasta) continue;
      const vertical = z * (Math.min(...van.map((i) => i.borde - ancho(i) * letra)) - SALE);
      const lineas = van.map((i) => puntos(i).map((p) => [[codo(lado, vertical, p[0]), i.y], p] as const));
      const pares = lineas.flatMap((l, n) => lineas.slice(n + 1).flatMap((m) => l.flatMap((a) => m.map((b) => [a, b] as const))));
      const mal = pares.filter(([a, b]) => seCruzan(a, b)).length * 1e5 + pares.filter(([a, b]) => rozan(a, b)).length * 1e3 + van.reduce((s, i) => s + Math.abs(i.y - pide(i)), 0);
      if (!mejor || mal < mejor.mal) mejor = { van, mal };
    }
    return mejor;
  };
  let mejor: (Acomodados & { readonly mal: number }) | null = null;
  for (const [n, l] of LETRAS.entries()) {
    const [a, b] = [unLado('izquierda', l * rem), unLado('derecha', l * rem)];
    // La letra más chica, solo si así quedan mucho más cerca de su lugar.
    const mal = a && b ? a.mal + b.mal + n * 40 : Infinity;
    if (a && b && mal < (mejor?.mal ?? Infinity)) mejor = { nombres: [...a.van, ...b.van], letra: l * rem, entran: true, mal };
  }
  if (mejor) return mejor;
  const nombres = (['izquierda', 'derecha'] as const).flatMap((lado) => indice.filter((i) => i.lado === lado).map((i, n, l): UnNombre => {
    const y = desde + ((n + 0.5) * (hasta - desde)) / l.length;
    return { ...i, y, borde: enElAro(y) };
  }));
  return { nombres, letra: LETRAS[1] * rem, entran: false };
}

interface Donde {
  readonly x: number;
  readonly y: number;
}
/** Lo que se dibuja sobre el cuerpo: se acomoda en cada cuadro, sin volver a armar la pantalla. */
export interface LasLineas {
  readonly seguir: (c: CuerpoVivo) => void;
  /** Lo que tiene su lugar cerca de ese punto. */
  readonly cerca: (x: number, y: number) => readonly string[];
  readonly capa: RefObject<HTMLDivElement | null>;
}
export function useLasLineas(indice: readonly EnElIndice[]): LasLineas {
  const capa = useRef<HTMLDivElement>(null);
  const puntos = useRef(new Map<string, readonly Donde[]>());
  return useMemo(
    () => ({
      capa,
      seguir: (c) => {
        const raiz = capa.current;
        if (!raiz) return;
        const van = indice.flatMap(({ id, anclas, lado }) => {
          const nombre = raiz.querySelector<HTMLElement>(`[data-indice="${id}"]`);
          const linea = raiz.querySelector<SVGPathElement>(`[data-linea="${id}"]`);
          if (!nombre || !linea) return [];
          // El nombre va centrado en su altura: `top` ya es la mitad.
          const x = lado === 'derecha' ? nombre.offsetLeft - 2 : nombre.offsetLeft + nombre.offsetWidth + 2;
          return [{ id, lado, linea, x, y: nombre.offsetTop, calla: nombre.hasAttribute('data-calla'), anclas: anclas.map(([pieza, , mitad]) => c.donde(pieza, mitad)) }];
        });
        const vertical = { izquierda: Math.max(...van.map((i) => (i.lado === 'izquierda' ? i.x : -Infinity))) + SALE, derecha: Math.min(...van.map((i) => (i.lado === 'derecha' ? i.x : Infinity))) - SALE };
        for (const { id, lado, linea, x, y, calla: soloElPunto, anclas } of van) {
          puntos.current.set(id, anclas);
          const d = anclas.map((a) => `${soloElPunto ? 'M' : `M${x.toFixed(1)} ${y.toFixed(1)}H${codo(lado, vertical[lado], a.x).toFixed(1)}L`}${a.x.toFixed(1)} ${a.y.toFixed(1)}${soloElPunto ? 'm-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0' : 'm-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0'}`).join('');
          // Si no se movió, no se toca: escribirla igual obliga a rehacer la página en cada cuadro.
          if (linea.getAttribute('d') !== d) linea.setAttribute('d', d);
        }
      },
      cerca: (x, y) => {
        const lejos = [...puntos.current].map(([id, van]) => [id, Math.min(...van.map((a) => Math.hypot(a.x - x, a.y - y)))] as const);
        const menor = Math.min(...lejos.map(([, d]) => d));
        // Dos cosas pueden ir al mismo lugar: van las dos, y primero la que señala solo ese.
        const cuantos = (id: string) => puntos.current.get(id)!.length;
        return menor < 30 ? lejos.filter(([, d]) => d < menor + 2).map(([id]) => id).sort((a, b) => cuantos(a) - cuantos(b)) : [];
      },
    }),
    [indice],
  );
}

export function LosNombres({ indice, lineas, lugar: L, cada, rem, senalados, mirado, deEseDia, faltan, alSenalar, alMirar }: { indice: readonly EnElIndice[]; lineas: LasLineas; lugar: ElLugar; cada: number; rem: number; senalados: readonly string[]; mirado: string | null; /** De qué habla el día elegido. */ deEseDia: readonly string[] | null; /** Lo que ese día todavía no estaba en ningún papel. */ faltan: readonly string[]; alSenalar: (ids: readonly string[]) => void; alMirar: (id: string | null) => void }) {
  /** Cuánto mide cada nombre, en veces su letra. Hasta medirlo, lo que mide uno de los más anchos. */
  const [anchos, setAnchos] = useState<Readonly<Record<string, number>>>({});
  useLayoutEffect(() => {
    let sigue = true;
    const medir = () => {
      if (!sigue || !lineas.capa.current) return;
      const van = [...lineas.capa.current.querySelectorAll<HTMLElement>('[data-indice] > span')].map((e) => [e.parentElement!.dataset.indice!, e.offsetWidth / parseFloat(getComputedStyle(e).fontSize)] as const);
      setAnchos((antes) => (van.every(([id, a]) => Math.abs((antes[id] ?? 0) - a) < 0.05) ? antes : Object.fromEntries(van)));
    };
    medir();
    // La letra puede llegar después.
    void document.fonts?.ready.then(medir);
    return () => void (sigue = false);
  }, [indice, lineas]);
  const { nombres, letra, entran } = useMemo(() => acomodar(indice, L, cada, rem, (i) => anchos[i.id] ?? i.nombre.length * 0.55), [L, anchos, cada, indice, rem]);
  const va = (id: string) => senalados.includes(id) || mirado === id || !!deEseDia?.includes(id);
  // De cerca, los otros nombres caerían encima de lo que se mira. Sin lugar para todos, los de un día caerían encima del cuerpo.
  const calla = (id: string) => !senalados.includes(id) && mirado !== id && (!!mirado || !entran);
  const hayOtro = senalados.length > 0 || !!mirado;
  return (
    <div ref={lineas.capa} className="be-indice">
      <svg aria-hidden="true">
        {indice.filter((i) => !mirado || mirado === i.id).map((i) => (
          <path key={i.id} data-linea={i.id} data-va={va(i.id) ? 'si' : faltan.includes(i.id) ? 'falta' : hayOtro ? 'no' : undefined} />
        ))}
      </svg>
      <ul aria-label="Cada cosa en su lugar">
        {nombres.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              data-indice={i.id}
              data-senalado={va(i.id) ? '' : undefined}
              data-falta={faltan.includes(i.id) && !va(i.id) ? '' : undefined}
              data-calla={calla(i.id) ? '' : undefined}
              aria-pressed={mirado === i.id}
              aria-label={`${i.entero}: ver en el cuerpo`}
              style={{ top: i.y, fontSize: letra, ...(i.lado === 'derecha' ? { right: L.x - i.borde } : { left: L.x - i.borde }) }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && alSenalar([i.id])}
              onPointerLeave={() => alSenalar([])}
              onFocus={() => alSenalar([i.id])}
              onBlur={() => alSenalar([])}
              onClick={() => alMirar(mirado === i.id ? null : i.id)}
            >
              <span>{i.nombre}</span>
              {mirado === i.id ? <Icono nombre="cerrar" tamano={15} /> : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface UnPapel {
  readonly id: string;
  readonly fecha: string;
  readonly titulo: string;
}
interface UnAnio {
  readonly anio: string;
  /** En vueltas, desde arriba. */
  readonly desde: number;
  readonly hasta: number;
  readonly papeles: readonly (UnPapel & { readonly en: number })[];
}
/** El aro queda abierto abajo: ahí empieza y ahí termina la historia. */
const ABIERTO = 0.02;
/** Los años que tienen papeles, en orden, y dónde va cada papel. */
export function losAnios(papeles: readonly UnPapel[]): readonly UnAnio[] {
  const por = new Map<string, UnPapel[]>();
  for (const p of [...papeles].sort((a, b) => a.fecha.localeCompare(b.fecha))) por.set(p.fecha.slice(0, 4), [...(por.get(p.fecha.slice(0, 4)) ?? []), p]);
  const pesa = (n: number) => n + 0.9;
  const todo = [...por.values()].reduce((s, l) => s + pesa(l.length), 0);
  let va = 0.5 + ABIERTO;
  return [...por].map(([anio, l]) => {
    const desde = va;
    const ancho = (pesa(l.length) / todo) * (1 - ABIERTO * 2);
    va += ancho;
    return { anio, desde, hasta: va, papeles: l.map((p, i) => ({ ...p, en: desde + (ancho * (i + 0.95)) / (l.length + 0.9) })) };
  });
}
/** El papel cuya marca está más cerca de un punto del aro. `null`: está más cerca de hoy. */
export function elMasCercano(anios: readonly UnAnio[], dx: number, dy: number): UnPapel | null {
  const v = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  const lejos = (en: number) => { const d = Math.abs((en % 1) - v); return Math.min(d, 1 - d); };
  const cerca = anios.flatMap((a) => a.papeles).reduce<(UnPapel & { en: number }) | null>((m, p) => (!m || lejos(p.en) < lejos(m.en) ? p : m), null);
  return cerca && lejos(cerca.en) <= lejos(enHoy(anios)) ? cerca : null;
}

/** Dónde termina el aro: hoy. */
export const enHoy = (anios: readonly UnAnio[]): number => (anios.at(-1)?.hasta ?? 1.5) - 0.003;
/** A qué altura de la historia cae un punto. Abajo el aro está abierto: por ahí no se pasa de una punta a la otra. */
export function porDondeVa(anios: readonly UnAnio[], dx: number, dy: number, venia: number): number {
  const [empieza, termina] = [(anios[0]?.desde ?? 0.5) + 0.003, enHoy(anios)];
  let v = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  if (v < 0.5) v += 1;
  if (Math.abs(v - venia) > 0.5) v = venia > 1 ? termina : empieza;
  return Math.max(empieza, Math.min(termina, v));
}
/** El último papel que había hasta ahí; antes del primero, el primero. `null`: hasta hoy. */
export function elUltimoHasta(anios: readonly UnAnio[], v: number): UnPapel | null {
  if (v >= enHoy(anios) - 1e-6) return null;
  const todos = anios.flatMap((a) => a.papeles);
  return todos.findLast((p) => p.en <= v + 0.003) ?? todos[0] ?? null;
}

/**
 * La línea del tiempo, en redondo, y el punto que dice hasta qué día se mira. Es un solo control:
 * - **Arrastrar el punto** recorre los años, y al soltarlo vuelve a hoy. Con el mouse se lo agarra desde cualquier parte del aro; con
 *   el dedo, desde él, para que sobre el resto se pueda correr la página.
 * - **Tocar una marca**, o pasar con las flechas, se queda en ese día. Escape vuelve a hoy.
 */
export function AroDelTiempo({ papeles, lugar: L, dia, recorre = false, alElegir, alRecorrer }: { papeles: readonly UnPapel[]; lugar: ElLugar; dia: string | null; recorre?: boolean; alElegir: (fecha: string | null) => void; alRecorrer: (fecha: string | null, sigue: boolean) => void }) {
  const anios = useMemo(() => losAnios(papeles), [papeles]);
  const dias = useMemo(() => [...new Set(anios.flatMap((a) => a.papeles.map((p) => p.fecha)))], [anios]);
  const [sobre, setSobre] = useState<string | null>(null);
  const punto = useRef<SVGGElement>(null);
  const lugarDe = (f: string | null) => (f ? anios.flatMap((a) => a.papeles).findLast((p) => p.fecha === f)?.en : null) ?? enHoy(anios);
  const gira = (v: number) => `rotate(${(v * 360).toFixed(2)}deg)`;
  const [alArmar] = useState(() => gira(lugarDe(dia)));
  /** Lo que hace el puntero desde que apoyó. Mientras arrastra, el punto va con él sin volver a armar la pantalla. */
  const gesto = useRef<{ readonly x: number; readonly y: number; v: number; arrastra: boolean; dia: string | null } | null>(null);
  const reciente = useRef(false);
  const donde = lugarDe(dia);
  useLayoutEffect(() => {
    if (!gesto.current?.arrastra) punto.current?.style.setProperty('transform', gira(donde));
  }, [donde, recorre]);
  // Sin esto el teléfono corre la página y corta el arrastre: lo que dice la hoja de estilo no le alcanza a una parte de un dibujo.
  useEffect(() => {
    const g = punto.current;
    const quieta = (e: TouchEvent) => e.cancelable && e.preventDefault();
    g?.addEventListener('touchstart', quieta, { passive: false });
    return () => g?.removeEventListener('touchstart', quieta);
  }, []);
  const agarra = (e: PointerEvent<SVGElement>) => {
    if (e.button === 0) gesto.current = { x: e.clientX, y: e.clientY, v: donde, arrastra: false, dia };
  };
  const mueve = (e: PointerEvent<SVGSVGElement>) => {
    const g = gesto.current;
    if (!g) return;
    if (!g.arrastra) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return;
      g.arrastra = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setSobre(null);
      alRecorrer(g.dia, true);
    }
    const c = e.currentTarget.getBoundingClientRect();
    g.v = porDondeVa(anios, e.clientX - c.left - L.x, e.clientY - c.top - L.y, g.v);
    punto.current?.style.setProperty('transform', gira(g.v));
    const f = elUltimoHasta(anios, g.v)?.fecha ?? null;
    if (f === g.dia) return;
    g.dia = f;
    alRecorrer(f, true);
  };
  const suelta = () => {
    const g = gesto.current;
    gesto.current = null;
    if (!g?.arrastra) return;
    reciente.current = true;
    alRecorrer(null, false);
  };
  const soltar = useRef(suelta);
  soltar.current = suelta;
  useEffect(() => {
    if (!recorre) return;
    const escape = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && (e.preventDefault(), soltar.current());
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [recorre]);
  const en = (v: number, r: number) => `${(Math.sin(v * 2 * Math.PI) * r).toFixed(2)} ${(-Math.cos(v * 2 * Math.PI) * r).toFixed(2)}`;
  const arco = (a: number, b: number, r: number) => `M${en(a, r)}A${r} ${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${en(b, r)}`;
  const va = dia ? dias.indexOf(dia) : -1;
  const deEseDia = (f: string) => papeles.filter((p) => p.fecha === f).map((p) => p.titulo).join('; ');
  const tecla = (e: KeyboardEvent) => {
    // Hoy va después del último día.
    const esta = va < 0 ? dias.length : va;
    const a = { ArrowRight: esta + 1, ArrowUp: esta + 1, ArrowLeft: esta - 1, ArrowDown: esta - 1, Home: 0, End: dias.length }[e.key];
    if (e.key === 'Escape' && dia) return void (e.preventDefault(), alElegir(null));
    if (a === undefined || recorre) return;
    e.preventDefault();
    alElegir(dias[Math.max(0, a)] ?? null);
  };
  const toca = (e: MouseEvent<SVGElement>) => {
    // Lo que se suelta después de arrastrar no es un toque.
    if (reciente.current) return;
    const p = cual(e);
    alElegir(p && p.fecha !== dia ? p.fecha : null);
  };
  const cual = (e: MouseEvent<SVGElement>) => {
    const c = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    return elMasCercano(anios, e.clientX - c.left - L.x, e.clientY - c.top - L.y);
  };
  return (
    <svg
      className="be-indice__aro"
      role="slider"
      tabIndex={0}
      aria-label="Los días de la historia"
      data-recorre={recorre ? '' : undefined}
      aria-valuemin={1}
      aria-valuemax={dias.length + 1}
      aria-valuenow={va < 0 ? dias.length + 1 : va + 1}
      aria-valuetext={dia ? `${cuando(dia)}: ${deEseDia(dia)}` : 'Hoy, con toda la historia'}
      onKeyDown={tecla}
      onPointerDownCapture={() => (reciente.current = false)}
      onPointerMove={mueve}
      onPointerUp={suelta}
      onPointerCancel={suelta}
    >
      <g transform={`translate(${L.x} ${L.y})`}>
        {anios.map((a) => {
          const medio = (a.desde + a.hasta) / 2;
          // En la mitad de abajo el año se da vuelta: siempre se lee derecho.
          const abajo = medio % 1 > 0.25 && medio % 1 < 0.75;
          return (
            <g key={a.anio} data-va={dia?.startsWith(a.anio) ? '' : undefined} data-falta={dia && a.anio > dia.slice(0, 4) ? '' : undefined}>
              {/* Hasta el punto, encendido: lo que falta recorrer, no. */}
              {dia && donde > a.desde ? <path data-va="ya" d={arco(a.desde + 0.003, Math.min(donde, a.hasta - 0.003), L.r)} /> : null}
              {!dia || donde < a.hasta - 0.003 ? <path d={arco(dia ? Math.max(donde, a.desde + 0.003) : a.desde + 0.003, a.hasta - 0.003, L.r)} /> : null}
              <text textAnchor="middle" transform={`rotate(${((medio * 360) % 360).toFixed(2)}) translate(0 ${-L.r - 5})${abajo ? ' rotate(180) translate(0 8)' : ''}`}>
                {a.anio}
              </text>
              {a.papeles.map((p) => (
                <path key={p.id} className="be-indice__marca" data-va={p.fecha === dia ? 'si' : p.fecha === sobre ? 'sobre' : dia && p.fecha < dia ? 'antes' : undefined} d={`M${en(p.en, L.r - 1)}L${en(p.en, L.r - 9)}`} />
              ))}
            </g>
          );
        })}
        <circle
          className="be-indice__banda"
          r={L.r - 2}
          onPointerDown={(e) => e.pointerType === 'mouse' && agarra(e)}
          onPointerMove={(e) => e.pointerType === 'mouse' && !e.buttons && setSobre(cual(e)?.fecha ?? null)}
          onPointerLeave={() => setSobre(null)}
          onClick={toca}
        />
        <g ref={punto} className="be-indice__punto" style={{ transform: alArmar }} onPointerDown={agarra} onClick={toca}>
          <circle cy={-L.r} r={22} />
          <circle cy={-L.r} r={10} />
          <circle cy={-L.r} r={4} />
        </g>
        {sobre && sobre !== dia ? (
          <text className="be-indice__sobre" textAnchor="middle" y={L.r - 22}>
            {cuando(sobre)}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
