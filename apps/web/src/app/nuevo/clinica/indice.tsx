'use client';

/**
 * El cuerpo como índice de la hoja: cada valor y cada problema, unido con su lugar por una línea fina, y alrededor los años de la
 * historia con una marca por papel.
 * - Encendido quiere decir «está en la historia», no «está mal». Lo que no tiene un lugar no está: no se inventa.
 * - Alrededor no va el tiempo a escala: cada año ocupa según cuántos papeles tiene, y los años sin papeles no están.
 */
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { Icono } from '../../../components/icono';
import './indice.css';
import type { CuerpoVivo } from './cuerpo';
import { cuando, type EnElIndice } from './lectura';

export interface ElLugar {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
/** Dónde va el aro en la caja: abajo quedan los botones que mueven el cuerpo, y por fuera, los años. */
export const elAroDelIndice = (w: number, h: number): ElLugar => {
  const alto = h - 56;
  return { x: w / 2, y: alto / 2, r: Math.max(60, Math.min(w, alto) / 2 - 18) };
};
/** Entre qué alturas van los nombres, en radios: más arriba el aro es angosto y taparían la cabeza. */
export const NOMBRES_ENTRE = [-0.52, 0.76] as const;
/** Con menos que esto los nombres taparían el cuerpo: quedan los puntos, y se lee solo el de lo que se señala o se toca. */
export const LES_ALCANZA = 330;
/** El cuerpo entero, adentro del aro. */
export const METROS_EN_EL_ARO = 1.98;

/** A qué altura va cada nombre, desde la de su lugar: separados, en orden y sin salirse. */
export function repartir(pide: readonly number[], cada: number, desde: number, hasta: number): readonly number[] {
  const y = [...pide];
  // Se apartan de a pares hasta que entran; el corrimiento se reparte entre los dos.
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    for (let i = 1; i < y.length; i++) {
      const falta = cada - (y[i] - y[i - 1]);
      if (falta <= 0) continue;
      y[i - 1] -= falta / 2;
      y[i] += falta / 2;
    }
    for (let i = 0; i < y.length; i++) y[i] = Math.max(desde + i * cada, Math.min(hasta - (y.length - 1 - i) * cada, y[i]));
  }
  return y;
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
        for (const { id, anclas, lado } of indice) {
          const nombre = raiz.querySelector<HTMLElement>(`[data-indice="${id}"]`);
          const linea = raiz.querySelector<SVGPathElement>(`[data-linea="${id}"]`);
          if (!nombre || !linea) continue;
          const van = anclas.map(([pieza, mitad]) => c.donde(pieza, mitad));
          puntos.current.set(id, van);
          // El nombre va centrado en su altura: `top` ya es la mitad.
          const y = nombre.offsetTop;
          const x = lado === 'derecha' ? nombre.offsetLeft - 2 : nombre.offsetLeft + nombre.offsetWidth + 2;
          const z = lado === 'derecha' ? -1 : 1;
          const soloElPunto = nombre.hasAttribute('data-calla');
          linea.setAttribute('d', van.map((a) => `${soloElPunto ? 'M' : `M${x.toFixed(1)} ${y.toFixed(1)}h${z * 8}L`}${a.x.toFixed(1)} ${a.y.toFixed(1)}${soloElPunto ? 'm-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0' : 'm-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0'}`).join(''));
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

export function LosNombres({ indice, lineas, lugar: L, metros, cada, senalados, mirado, deEseDia, alSenalar, alMirar }: { indice: readonly EnElIndice[]; lineas: LasLineas; lugar: ElLugar; metros: number; cada: number; senalados: readonly string[]; mirado: string | null; /** De qué habla el día elegido: los demás nombres se apartan. */ deEseDia: readonly string[] | null; alSenalar: (ids: readonly string[]) => void; alMirar: (id: string | null) => void }) {
  const porMetro = (L.r * 2) / METROS_EN_EL_ARO;
  const lados = (['izquierda', 'derecha'] as const).map((lado) => {
    const van = indice.filter((i) => i.lado === lado);
    const altos = repartir(van.map((i) => L.y + (metros / 2 - i.altura) * porMetro), cada, L.y + L.r * NOMBRES_ENTRE[0], L.y + L.r * NOMBRES_ENTRE[1]);
    return van.map((i, n) => {
      const y = altos[n];
      const medio = Math.sqrt(Math.max(0, L.r ** 2 - (Math.abs(y - L.y) + 10) ** 2)) - 14;
      return { ...i, y, borde: medio };
    });
  });
  const va = (id: string) => senalados.includes(id) || mirado === id || !!deEseDia?.includes(id);
  // De cerca, los otros nombres caerían encima de lo que se mira.
  const calla = (id: string) => !va(id) && (!!mirado || L.x * 2 < LES_ALCANZA);
  const hayOtro = senalados.length > 0 || !!mirado || !!deEseDia;
  return (
    <div ref={lineas.capa} className="be-indice">
      <svg aria-hidden="true">
        {indice.filter((i) => !mirado || mirado === i.id).map((i) => (
          <path key={i.id} data-linea={i.id} data-va={va(i.id) ? 'si' : hayOtro ? 'no' : undefined} />
        ))}
      </svg>
      <ul aria-label="Cada cosa en su lugar">
        {lados.flat().map((i) => (
          <li key={i.id}>
            <button
              type="button"
              data-indice={i.id}
              data-senalado={va(i.id) ? '' : undefined}
              data-aparte={deEseDia && !va(i.id) ? '' : undefined}
              data-calla={calla(i.id) ? '' : undefined}
              aria-pressed={mirado === i.id}
              aria-label={`${i.entero}: ver en el cuerpo`}
              style={{ top: i.y, ...(i.lado === 'derecha' ? { right: L.x - i.borde } : { left: L.x - i.borde }) }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && alSenalar([i.id])}
              onPointerLeave={() => alSenalar([])}
              onFocus={() => alSenalar([i.id])}
              onBlur={() => alSenalar([])}
              onClick={() => alMirar(mirado === i.id ? null : i.id)}
            >
              {i.nombre}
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
/** El papel cuya marca está más cerca de un punto del aro. */
export function elMasCercano(anios: readonly UnAnio[], dx: number, dy: number): UnPapel | null {
  const v = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  const lejos = (en: number) => { const d = Math.abs((en % 1) - v); return Math.min(d, 1 - d); };
  return anios.flatMap((a) => a.papeles).reduce<(UnPapel & { en: number }) | null>((m, p) => (!m || lejos(p.en) < lejos(m.en) ? p : m), null);
}

/** La línea del tiempo, en redondo. Es un solo control: se toca donde está la marca, o se pasa de día en día con las flechas. */
export function AroDelTiempo({ papeles, lugar: L, dia, alElegir }: { papeles: readonly UnPapel[]; lugar: ElLugar; dia: string | null; alElegir: (fecha: string | null) => void }) {
  const anios = useMemo(() => losAnios(papeles), [papeles]);
  const dias = useMemo(() => [...new Set(anios.flatMap((a) => a.papeles.map((p) => p.fecha)))], [anios]);
  const [sobre, setSobre] = useState<string | null>(null);
  const en = (v: number, r: number) => `${(Math.sin(v * 2 * Math.PI) * r).toFixed(2)} ${(-Math.cos(v * 2 * Math.PI) * r).toFixed(2)}`;
  const arco = (a: number, b: number, r: number) => `M${en(a, r)}A${r} ${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${en(b, r)}`;
  const va = dia ? dias.indexOf(dia) : -1;
  const deEseDia = (f: string) => papeles.filter((p) => p.fecha === f).map((p) => p.titulo).join('; ');
  const tecla = (e: KeyboardEvent) => {
    const a = { ArrowRight: va + 1, ArrowUp: va + 1, ArrowLeft: va < 0 ? dias.length - 1 : va - 1, ArrowDown: va < 0 ? dias.length - 1 : va - 1, Home: 0, End: dias.length - 1 }[e.key];
    if (e.key === 'Escape' && dia) return void (e.preventDefault(), alElegir(null));
    if (a === undefined) return;
    e.preventDefault();
    alElegir(dias[Math.max(0, Math.min(dias.length - 1, a))]);
  };
  const cual = (e: PointerEvent<SVGElement>) => {
    const c = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    return elMasCercano(anios, e.clientX - c.left - L.x, e.clientY - c.top - L.y);
  };
  return (
    <svg
      className="be-indice__aro"
      role="slider"
      tabIndex={0}
      aria-label="Los días de la historia"
      aria-valuemin={0}
      aria-valuemax={dias.length}
      aria-valuenow={va + 1}
      aria-valuetext={dia ? `${cuando(dia)}: ${deEseDia(dia)}` : 'Ningún día elegido'}
      onKeyDown={tecla}
    >
      <g transform={`translate(${L.x} ${L.y})`}>
        {anios.map((a) => {
          const medio = (a.desde + a.hasta) / 2;
          // En la mitad de abajo el año se da vuelta: siempre se lee derecho.
          const abajo = medio % 1 > 0.25 && medio % 1 < 0.75;
          return (
            <g key={a.anio} data-va={dia?.startsWith(a.anio) ? '' : undefined}>
              <path d={arco(a.desde + 0.003, a.hasta - 0.003, L.r)} />
              <text textAnchor="middle" transform={`rotate(${((medio * 360) % 360).toFixed(2)}) translate(0 ${-L.r - 5})${abajo ? ' rotate(180) translate(0 8)' : ''}`}>
                {a.anio}
              </text>
              {a.papeles.map((p) => (
                <path key={p.id} className="be-indice__marca" data-va={p.fecha === dia ? 'si' : p.fecha === sobre ? 'sobre' : undefined} d={`M${en(p.en, L.r - 1)}L${en(p.en, L.r - 9)}`} />
              ))}
            </g>
          );
        })}
        <circle
          className="be-indice__banda"
          r={L.r - 2}
          onPointerMove={(e) => e.pointerType === 'mouse' && setSobre(cual(e)?.fecha ?? null)}
          onPointerLeave={() => setSobre(null)}
          onClick={(e) => {
            const p = cual(e as unknown as PointerEvent<SVGElement>);
            if (p) alElegir(p.fecha === dia ? null : p.fecha);
          }}
        />
        {sobre && sobre !== dia ? (
          <text className="be-indice__sobre" textAnchor="middle" y={L.r - 22}>
            {cuando(sobre)}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
