'use client';

/**
 * Lo que comparten las mesas de trabajo: la cabeza con la vuelta al centro, el lugar del dibujo, lo de hoy al costado y los bloques de
 * abajo. El dibujo principal lo pone cada mesa: contesta la pregunta con la que ese profesional la abre.
 */
import type { IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { Fuentes } from '../comunes';
import { cuando, type FuenteALaVista } from '../lectura';
import { retirarElAviso, useLoDeHoy, avisar, type Aviso } from './memoria';
import { NOMBRE_DE_ELLA, profesional, type Profesional } from './sistemas';
import { fuentesDeAreas, type UnaFrase } from './lectura-areas';

export function Mesa({ quien, dice, nota, dibujo, costado, alVolver, children }: { quien: Profesional; /** Lo que contesta el dibujo, en una frase. */ dice: string; nota?: string; dibujo: ReactNode; costado: ReactNode; alVolver: () => void; children: ReactNode }) {
  // Al entrar, el foco va al título: quien usa el teclado o un lector empieza por ahí.
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), []);
  return (
    <div className="be-mesa" data-mesa={quien.id}>
      <header className="be-mesa__cabeza">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alVolver}>
          <Icono nombre="izquierda" tamano={18} />
          Todo el centro
        </button>
        <h2 ref={titulo} tabIndex={-1}>
          {quien.nombre} {quien.persona ? <em>{quien.persona}</em> : null}
        </h2>
      </header>
      <section className="be-mesa__dibujo" aria-label={`${NOMBRE_DE_ELLA}, para ${quien.nombre}`}>
        <h3>{dice}</h3>
        {nota ? <p className="be-nota">{nota}</p> : null}
        {dibujo}
      </section>
      <div className="be-mesa__costado">{costado}</div>
      <div className="be-mesa__abajo">{children}</div>
    </div>
  );
}

/** Un bloque con su título. Las fuentes y los cuidados de una cuenta van un paso más adentro. */
export function Bloque({ titulo, cuidado, fuentes, children }: { titulo: string; cuidado?: string; fuentes?: readonly FuenteALaVista[]; children: ReactNode }) {
  return (
    <section className="be-mesa__bloque">
      <h3>{titulo}</h3>
      {children}
      {fuentes?.length || cuidado ? (
        <details>
          <summary>{fuentes?.length ? 'De dónde sale' : 'Qué no dice'}</summary>
          {cuidado ? <p>{cuidado}</p> : null}
          {fuentes?.length ? <Fuentes fuentes={fuentes} /> : null}
        </details>
      ) : null}
    </section>
  );
}

/** De dónde sale algo que se dice al costado, cada documento una sola vez. */
export const DeDonde = ({ ids }: { ids: readonly IdFuenteDeLasAreas[] }) => (
  <p className="be-nota">
    {[...new Map(fuentesDeAreas(...ids).map((f) => [f.url, f])).values()].map((f, i) => (
      <span key={f.url}>
        {i ? ' · ' : null}
        <a href={f.url} target="_blank" rel="noreferrer">
          {f.texto}
          <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
        </a>
      </span>
    ))}
  </p>
);

/** Lo que otra mesa le dejó hoy a esta. */
export function LoQueLeDejaronHoy({ para }: { para: string }) {
  const suyos = useLoDeHoy().avisos.filter((a) => a.para === para);
  return suyos.map((a) => (
    <li key={a.id} className="be-mesa__llego">
      <strong>{profesional(a.de).nombre}, hoy.</strong> {a.dice}
    </li>
  ));
}

/** Deja un aviso en la mesa de otro. Se puede deshacer, y dice dónde se ve. */
export function Dejar({ aviso, texto }: { aviso: Aviso; texto: string }) {
  const ya = useLoDeHoy().avisos.some((a) => a.id === aviso.id);
  return (
    <div className="be-mesa__dejar">
      <p>{aviso.dice}</p>
      {ya ? (
        <>
          <p role="status">
            <Icono nombre="tilde" tamano={18} /> Ya está en la mesa de {profesional(aviso.para).nombre}.
          </p>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => retirarElAviso(aviso.id)}>
            Deshacer
          </button>
        </>
      ) : (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => avisar(aviso)}>
          {texto}
        </button>
      )}
    </div>
  );
}

/** Las frases que firmó un médico, con su firma y hasta cuándo valen. */
export function Frases({ titulo, frases, no = false }: { titulo: string; frases: readonly UnaFrase[]; /** Lo que todavía no: el punto va vacío. */ no?: boolean }) {
  return frases.length ? (
    <div className="be-mesa__frases" data-no={no ? '' : undefined}>
      <h4>{titulo}</h4>
      <ul>
        {frases.map((f) => (
          <li key={f.dice} data-nueva={f.nueva ? '' : undefined}>
            {f.dice}
            {f.nueva ? <small> Nueva, de hoy</small> : null}
          </li>
        ))}
      </ul>
    </div>
  ) : null;
}
/** Quiénes firmaron lo que se lee, una vez cada uno. */
export function Firmas({ frases }: { frases: readonly UnaFrase[] }) {
  const firmas = [...new Map(frases.map((f) => [f.firma, f.hasta])).entries()];
  return firmas.length ? (
    <p className="be-nota">
      {firmas.map(([quien, hasta]) => `Lo firmó ${quien}. Vale hasta el ${cuando(hasta)}.`).join(' ')}
    </p>
  ) : null;
}

/** Un punto del aro: el ángulo va en grados, desde arriba y como el reloj. */
export const enElAro = (cx: number, cy: number, r: number, grados: number): readonly [number, number] => {
  const a = (grados * Math.PI) / 180;
  return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
};
export const arco = (cx: number, cy: number, r: number, desde: number, hasta: number): string => {
  const [x1, y1] = enElAro(cx, cy, r, desde);
  const [x2, y2] = enElAro(cx, cy, r, hasta);
  const va = hasta >= desde ? 1 : 0;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 ${Math.abs(hasta - desde) > 180 ? 1 : 0} ${va} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
};
/** Las marcas finas del aro de BE, de afuera hacia adentro. */
export const marcasDelAro = (cx: number, cy: number, r: number, desde = 0, hasta = 360, cada = 6): string =>
  Array.from({ length: Math.floor((hasta - desde) / cada) + 1 }, (_, i) => {
    const g = desde + i * cada;
    const [x1, y1] = enElAro(cx, cy, r, g);
    const [x2, y2] = enElAro(cx, cy, r - (i % 5 ? 4 : 8), g);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join('');
