'use client';

/**
 * Lo que comparten las mesas de trabajo: la cabeza con la vuelta al centro, el lugar del dibujo, lo de hoy al costado y los bloques de
 * abajo. El dibujo principal lo pone cada mesa: contesta la pregunta con la que ese profesional la abre.
 */
import { queVe, SI_ES_MUY_ALTA, type IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { HOY } from '../caso';
import { Fuentes } from '../comunes';
import { cuando, type FuenteALaVista } from '../lectura';
import { avisar, lasMuyAltas, retirarElAviso, useLoDeHoy, type Aviso } from './memoria';
import { NOMBRE_DE_ELLA, profesional, type Profesional } from './sistemas';
import { fuentesDeAreas, laPresionDeHoy, type UnaFrase } from './lectura-areas';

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
        <LoQueNoEspera quien={quien} />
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

/**
 * Una presión muy alta de hoy, antes que todo lo demás y en la mesa de cualquiera que la pueda ver, la hayan avisado o no.
 * Enfermería tiene lo suyo al lado de donde la escribe.
 */
function LoQueNoEspera({ quien }: { quien: Profesional }) {
  const hoy = useLoDeHoy();
  const avisos = hoy.avisos.filter((a) => a.urgente && a.para === quien.id);
  const presion = lasMuyAltas(hoy).length && quien.id !== 'enfermeria' ? laPresionDeHoy(hoy) : null;
  const ve = presion ? queVe(quien.quien, presion.dato, HOY) : null;
  const dicen = avisos.length ? avisos.map((a) => a.dice) : ve?.nivel === 'todo' ? [ve.detalle] : [];
  return dicen.length ? (
    <section className="be-mesa__urgente" aria-label="Para ver hoy">
      {dicen.map((d) => (
        <p key={d}>
          <Icono nombre="aviso" tamano={18} /> <strong>{d}</strong>
        </p>
      ))}
      <p>{SI_ES_MUY_ALTA}</p>
    </section>
  ) : null;
}

/**
 * Lo mismo en la ficha de ella, sea cual sea la sección: va arriba de todo, también en el teléfono. Cada mesa tiene el suyo.
 * Si se mira como un profesional (`quien`), solo cuando la presión le toca.
 */
export function LoMuyAltoDeHoy({ quien = null }: { quien?: Profesional | null }) {
  const hoy = useLoDeHoy();
  const presion = lasMuyAltas(hoy).length ? laPresionDeHoy(hoy) : null;
  return presion && (!quien || queVe(quien.quien, presion.dato, HOY).nivel === 'todo') ? (
    <section className="be-mesa__urgente" aria-label="Para ver hoy">
      <p>
        <Icono nombre="aviso" tamano={18} /> <strong>{presion.dato.titulo}.</strong> {presion.dato.detalle}
      </p>
      <p>{SI_ES_MUY_ALTA}</p>
    </section>
  ) : null;
}

/** Cada documento una sola vez, aunque de él salgan varias cosas. */
const sinRepetir = (fuentes: readonly FuenteALaVista[]): readonly FuenteALaVista[] => [...new Map(fuentes.map((f) => [f.url, f])).values()];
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
          {fuentes?.length ? <Fuentes fuentes={sinRepetir(fuentes)} /> : null}
        </details>
      ) : null}
    </section>
  );
}

/** De dónde sale algo que se dice al costado: cada documento, en su renglón. */
export const DeDonde = ({ ids }: { ids: readonly IdFuenteDeLasAreas[] }) => <Fuentes fuentes={sinRepetir(fuentesDeAreas(...ids))} />;

/** Lo que otra mesa le dejó hoy a esta. */
export function LoQueLeDejaronHoy({ para }: { para: string }) {
  const suyos = useLoDeHoy().avisos.filter((a) => a.para === para && !a.urgente);
  return suyos.map((a) => (
    <li key={a.id} className="be-mesa__llego">
      <strong>{profesional(a.de).nombre}, hoy.</strong> {a.dice}
    </li>
  ));
}

/** Deja un aviso en la mesa de otro. Se puede deshacer, y dice dónde se ve. Si después cambió lo que dice, lo cuenta. */
export function Dejar({ aviso, texto, yaSeLee = false }: { aviso: Aviso; texto: string; /** Lo que dice ya está escrito arriba. */ yaSeLee?: boolean }) {
  const ya = useLoDeHoy().avisos.find((a) => a.id === aviso.id);
  const cambio = ya !== undefined && ya.dice !== aviso.dice;
  return (
    <div className="be-mesa__dejar">
      {yaSeLee ? null : <p>{aviso.dice}</p>}
      {ya ? (
        <>
          <p role="status">
            <Icono nombre="tilde" tamano={18} /> {cambio ? `En la mesa de ${profesional(aviso.para).nombre} está lo de antes: «${ya.dice}»` : `Ya está en la mesa de ${profesional(aviso.para).nombre}.`}
          </p>
          {cambio ? (
            <button type="button" className="be-boton be-boton--compacto" onClick={() => avisar(aviso)}>
              Dejarle lo nuevo
            </button>
          ) : null}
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
