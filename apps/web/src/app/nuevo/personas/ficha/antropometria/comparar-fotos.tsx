'use client';

/**
 * Dos fotos, puestas para compararlas: lado a lado, con una cortina que se corre o fundidas una en la otra. Las tres se amplían y se
 * corren juntas, así se mira siempre el mismo lugar en las dos.
 * - **Cada una con su fecha,** que se cambia ahí mismo. Una que falta —retirada, o que no llegó— se dice en su recuadro.
 * - La cortina y el fundido se manejan con el dedo, el mouse o las flechas.
 */
import { COPY_FOTOS_DE_CHEQUEO, moverLaCortina, NOMBRE_DE_LA_POSE, type PoseDeChequeo } from '@be/domain';
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import type { ChequeoDelComparador, FotoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import { Desplegable } from '../../../piezas/desplegable';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { conVariables } from '../../../piezas/variables';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { ampliar, correr, ENTERA, HASTA_CUANTO, laFotoDe, type Ampliada, type LoQueSeCompara } from './lectura-de-las-fotos';
import { UnaFoto } from './una-foto';

const DICE = COPY_FOTOS_DE_CHEQUEO.comparar;
export type VerFoto = (id: string) => FotoDelComparador;

/** La forma del recuadro: la de la primera que haya llegado, para que ninguna quede cortada. */
const laForma = (fotos: readonly (FotoDelComparador | null)[]): number => fotos.reduce<number | null>((f, x) => f ?? (x?.estado === 'disponible' && x.alto > 0 ? x.ancho / x.alto : null), null) ?? 2 / 3;

export function DosFotos({
  como,
  comparo,
  foto,
  reintentar,
  alCambiar,
}: {
  como: 'lado' | 'cortina' | 'fundido';
  comparo: LoQueSeCompara;
  foto: VerFoto;
  reintentar: () => void;
  alCambiar: (cual: 'antes' | 'despues', id: string) => void;
}) {
  const { hoy } = useFicha();
  const [ampliada, setAmpliada] = useState<Ampliada>(ENTERA);
  const [cuanto, setCuanto] = useState(50);
  const { pose, antes, despues } = comparo;
  const dia = (c: ChequeoDelComparador): string => elDiaCivil(c.fecha, hoy);
  const deEse = (c: ChequeoDelComparador | null): FotoDelComparador | null => {
    const id = laFotoDe(c, pose);
    return id ? foto(id) : null;
  };
  const [f1, f2] = [deEse(antes), deEse(despues)];
  const forma = laForma([f2, f1]);
  const mover = conVariables({ '--cuanto': String(ampliada.cuanto), '--x': `${ampliada.x}%`, '--y': `${ampliada.y}%` });
  const dibujar = (c: ChequeoDelComparador | null, f: FotoDelComparador | null) => (c && f ? <UnaFoto foto={f} que={`${NOMBRE_DE_LA_POSE[pose]}, ${dia(c)}`} estilo={mover} reintentar={reintentar} /> : null);
  const fecha = (cual: 'antes' | 'despues') => {
    const suyo = cual === 'antes' ? antes : despues;
    return suyo ? (
      <Desplegable
        etiqueta={cual === 'antes' ? 'La fecha de la primera foto' : 'La fecha de la segunda foto'}
        className="be-antropo-foto-fecha"
        valor={suyo.id}
        opciones={[...comparo.chequeos].reverse().map((c) => ({ valor: c.id, texto: dia(c) }))}
        alElegir={(id) => alCambiar(cual, id)}
      />
    ) : null;
  };
  // Las dos llegaron: recién ahí hay algo que correr.
  const estan = f1?.estado === 'disponible' && f2?.estado === 'disponible';
  return (
    <div className="be-antropo-par" data-como={como} style={conVariables({ '--forma': String(forma) })}>
      {antes === null ? (
        <div className="be-antropo-par__una">
          <Marco ampliada={ampliada} alCorrer={setAmpliada}>
            {dibujar(despues, f2)}
          </Marco>
          <div className="be-antropo-par__fechas">{fecha('despues')}</div>
        </div>
      ) : como === 'lado' ? (
        <>
          {(['antes', 'despues'] as const).map((cual) => (
            <div key={cual} className="be-antropo-par__una">
              <Marco ampliada={ampliada} alCorrer={setAmpliada}>
                {cual === 'antes' ? dibujar(antes, f1) : dibujar(despues, f2)}
              </Marco>
              <div className="be-antropo-par__fechas">{fecha(cual)}</div>
            </div>
          ))}
        </>
      ) : (
        <div className="be-antropo-par__una">
          <Marco ampliada={ampliada} alCorrer={setAmpliada} alApoyarSinAmpliar={como === 'cortina' && estan ? setCuanto : undefined}>
            {dibujar(antes, f1)}
            <div className="be-antropo-par__encima" style={!estan ? undefined : como === 'cortina' ? { clipPath: `inset(0 0 0 ${cuanto}%)` } : { opacity: cuanto / 100 }}>
              {estan || f1?.estado === 'disponible' || f1 === null ? dibujar(despues, f2) : null}
            </div>
            {como === 'cortina' && estan ? <Cortina valor={cuanto} alMover={setCuanto} dias={[dia(antes), dia(despues!)]} /> : null}
          </Marco>
          <div className="be-antropo-par__fechas">
            {fecha('antes')}
            {fecha('despues')}
          </div>
          {como === 'fundido' && estan ? <Fundido valor={cuanto} alMover={setCuanto} dias={[dia(antes), dia(despues!)]} /> : null}
        </div>
      )}
      <div className="be-antropo-par__ampliar" role="group" aria-label="Ampliar las fotos">
        <button type="button" className="be-redondo" aria-label="Acercar" {...siNoEspera(ampliada.cuanto >= HASTA_CUANTO, () => setAmpliada((a) => ampliar(a, 1.5)))}>
          <Icono nombre="mas" />
        </button>
        <button type="button" className="be-redondo" aria-label="Alejar" {...siNoEspera(ampliada.cuanto <= 1, () => setAmpliada((a) => ampliar(a, 1 / 1.5)))}>
          <Icono nombre="guion" />
        </button>
        <button type="button" className="be-redondo" aria-label="Ver la foto entera" {...siNoEspera(ampliada.cuanto === 1, () => setAmpliada(ENTERA))}>
          <Icono nombre="ver-todo" />
        </button>
      </div>
    </div>
  );
}

/** El recuadro de una foto. Ampliada, se corre arrastrando o con las flechas; entera, no se mueve. */
function Marco({ ampliada, alCorrer, alApoyarSinAmpliar, children }: { ampliada: Ampliada; alCorrer: (cambio: (a: Ampliada) => Ampliada) => void; alApoyarSinAmpliar?: (en: number) => void; children: ReactNode }) {
  const desde = useRef<{ x: number; y: number } | null>(null);
  const seCorre = ampliada.cuanto > 1;
  const enCentesimas = (e: PointerEvent<HTMLDivElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(100, Math.max(0, ((e.clientX - r.left) / (r.width || 1)) * 100));
  };
  const alApoyar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, [role="slider"]')) return;
    if (!seCorre && !alApoyarSinAmpliar) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    desde.current = { x: e.clientX, y: e.clientY };
    if (!seCorre) alApoyarSinAmpliar?.(enCentesimas(e));
  };
  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    if (!desde.current) return;
    if (!seCorre) return alApoyarSinAmpliar?.(enCentesimas(e));
    const r = e.currentTarget.getBoundingClientRect();
    const [dx, dy] = [((e.clientX - desde.current.x) / (r.width * ampliada.cuanto)) * 100, ((e.clientY - desde.current.y) / (r.height * ampliada.cuanto)) * 100];
    desde.current = { x: e.clientX, y: e.clientY };
    alCorrer((a) => correr(a, dx, dy));
  };
  const alSoltar = () => {
    desde.current = null;
  };
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const paso = 8 / ampliada.cuanto;
    const va = ({ ArrowLeft: [paso, 0], ArrowRight: [-paso, 0], ArrowUp: [0, paso], ArrowDown: [0, -paso] } as Record<string, [number, number]>)[e.key];
    if (!va) return;
    e.preventDefault();
    alCorrer((a) => correr(a, va[0], va[1]));
  };
  return (
    <div
      className="be-antropo-marco"
      data-se-corre={seCorre ? '' : undefined}
      onPointerDown={alApoyar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
      {...(seCorre ? { tabIndex: 0, role: 'group', 'aria-label': 'La foto ampliada: con las flechas se corre', onKeyDown: alTeclear } : {})}
    >
      {children}
    </div>
  );
}

// ─── Los dos que se corren ────────────────────────────────────────────────────────────────────

interface QueSeCorre {
  readonly valor: number;
  readonly alMover: (en: number) => void;
  /** El día de la primera y el de la segunda. */
  readonly dias: readonly [string, string];
}

/** Arrastrar de costado dentro de `caja` (el propio elemento o el que lo contiene), y las teclas de siempre. */
function useCorrer(valor: number, alMover: (en: number) => void, cajaDe: (e: HTMLElement) => HTMLElement | null) {
  const agarrada = useRef(false);
  const llevar = (e: PointerEvent<HTMLElement>) => {
    const r = cajaDe(e.currentTarget)?.getBoundingClientRect();
    if (r && r.width > 0) alMover(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };
  return {
    role: 'slider' as const,
    tabIndex: 0,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': Math.round(valor),
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      agarrada.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      llevar(e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => (agarrada.current ? llevar(e) : undefined),
    onPointerUp: () => {
      agarrada.current = false;
    },
    onPointerCancel: () => {
      agarrada.current = false;
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const nuevo = moverLaCortina(valor, e.key);
      if (nuevo === null) return;
      e.preventDefault();
      alMover(nuevo);
    },
  };
}

function Cortina({ valor, alMover, dias }: QueSeCorre) {
  const corre = useCorrer(valor, alMover, (e) => e.parentElement);
  return (
    <div {...corre} className="be-antropo-cortina" style={conVariables({ '--en': `${valor}%` })} aria-label={DICE.moverLaCortina} aria-valuetext={`A la izquierda, la del ${dias[0]}; a la derecha, la del ${dias[1]}. Está en ${Math.round(valor)} de 100.`}>
      <span aria-hidden="true">
        <Icono nombre="izquierda" tamano={15} />
        <Icono nombre="derecha" tamano={15} />
      </span>
    </div>
  );
}

function Fundido({ valor, alMover, dias }: QueSeCorre) {
  const corre = useCorrer(valor, alMover, (e) => e);
  return (
    <div className="be-antropo-fundido">
      <span aria-hidden="true">{dias[0]}</span>
      <div {...corre} style={conVariables({ '--en': `${valor}%` })} aria-label="Pasar de una foto a la otra" aria-valuetext={`${100 - Math.round(valor)} de 100 de la del ${dias[0]}, ${Math.round(valor)} de 100 de la del ${dias[1]}`}>
        <i aria-hidden="true" />
      </div>
      <span aria-hidden="true">{dias[1]}</span>
    </div>
  );
}

// ─── Las tres poses ───────────────────────────────────────────────────────────────────────────

/** Los dos chequeos enteros: cada pose con las dos fechas pegadas. La que un chequeo no trae se dice en su lugar. */
export function LasTresPoses({ comparo, poses, foto, reintentar }: { comparo: LoQueSeCompara; poses: readonly PoseDeChequeo[]; foto: VerFoto; reintentar: () => void }) {
  const { hoy } = useFicha();
  const dos = [comparo.antes, comparo.despues].filter((c) => c !== null);
  const todas = dos.flatMap((c) => poses.map((p) => laFotoDe(c, p))).map((id) => (id ? foto(id) : null));
  return (
    <div className="be-antropo-poses" style={conVariables({ '--forma': String(laForma(todas)), '--cuantas': String(poses.length) })}>
      {poses.map((p) => (
        <section key={p} aria-label={NOMBRE_DE_LA_POSE[p]}>
          <h3>{NOMBRE_DE_LA_POSE[p]}</h3>
          <div>
            {dos.map((c) => {
              const id = laFotoDe(c, p);
              return (
                <figure key={c.id}>
                  <div className="be-antropo-marco">{id ? <UnaFoto foto={foto(id)} que={`${NOMBRE_DE_LA_POSE[p]}, ${elDiaCivil(c.fecha, hoy)}`} reintentar={reintentar} /> : <span className="be-antropo-foto" data-falta="">No sacó esta</span>}</div>
                  <figcaption>{elDiaCivil(c.fecha, hoy)}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
