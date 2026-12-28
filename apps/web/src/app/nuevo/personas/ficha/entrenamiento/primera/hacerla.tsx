'use client';

/** Un movimiento mientras lo hace: en qué fijarse, sus series como una escalera y la que sigue. Anotar una serie es un toque. */
import { leerNumero, numero } from '@be/domain';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { LosEjercicios } from '../../../../datos/plantillas';
import { Campo } from '../../../../piezas/campo';
import { Pastillas } from '../../../../piezas/pastillas';
import { Segmento } from '../../../../piezas/segmento';
import { Foto } from '../trabajo-comun';
import { Cuanto } from './cuanto';
import { LO_QUE_SE_VE, queMirar, type Ejercicio } from './movimientos';
import { arranque, cadaUna, CARGA_MAXIMA, conCadaUna, conSuUnidad, laSerieEnPalabras, loQueSigue, mover, type LoQueSigue, type Quedaban, type Serie } from './regla';
import { anotar, conSuNota, corregir, loQueViste, saltear, type Sesion } from './sesion';

const CUANTAS_MAS = [
  { valor: '0', texto: 'Ninguna' },
  { valor: '1', texto: '1' },
  { valor: '2', texto: '2' },
  { valor: '3', texto: '3 o más' },
] as const;
const COMO_LLEGO = [
  { valor: '3', texto: 'Podía seguir' },
  { valor: '1', texto: 'Llegó justo' },
  { valor: '0', texto: 'Perdió la línea' },
] as const;

/** Lo que se está por anotar, como se escribe. */
interface Entrada {
  readonly kg: string;
  readonly cuanto: string;
  readonly quedaban: Quedaban | null;
}
const enTexto = (v: number): string => numero(v, 2).replaceAll('.', '');

const paraLaQueSigue = ({ proba, pide }: LoQueSigue): Entrada => (pide === null ? { kg: '', cuanto: String(proba), quedaban: null } : { kg: enTexto(proba), cuanto: String(pide), quedaban: null });

/** La serie de esos campos, o qué falta. */
function laSerie(e: Ejercicio, { kg, cuanto, quedaban }: Entrada): Serie | string {
  const [k, c] = [e.mide === 'kg' ? leerNumero(kg) : 0, leerNumero(cuanto)];
  if (k === null || (e.mide === 'kg' && (k <= 0 || k > CARGA_MAXIMA))) return `Falta la carga, hasta ${CARGA_MAXIMA} kg.`;
  if (c === null || !Number.isInteger(c) || c < 1 || c > (e.mide === 'seg' ? 600 : 50)) return e.mide === 'seg' ? 'Faltan los segundos, de 1 a 600.' : 'Faltan las repeticiones, de 1 a 50.';
  if (quedaban === null) return e.mide === 'seg' ? 'Falta cómo llegó. Preguntale apenas termina.' : 'Falta cuántas más podía. Preguntale apenas termina.';
  return { kg: k, cuanto: c, quedaban };
}

/** Desde la última serie: para saber cuándo sigue. */
function Descanso({ desde }: { desde: number }) {
  const [ahora, setAhora] = useState(desde);
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, []);
  const s = Math.max(0, Math.floor((ahora - desde) / 1000));
  return <span className="be-nota be-primera__descanso">{`Descanso ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</span>;
}

export function Hacerla({ sesion, cual, fichas, quieto, alCambiar, alIr }: { sesion: Sesion; cual: number; fichas: LosEjercicios; quieto: boolean; alCambiar: (s: Sesion) => void; alIr: (cual: number) => void }) {
  const m = sesion.movimientos[cual]!;
  const e = m.ejercicio;
  const sigue = loQueSigue(sesion.camino, m);
  const [entrada, setEntrada] = useState<Entrada>(() => paraLaQueSigue(sigue));
  const [corrige, setCorrige] = useState<number | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const [desde, setDesde] = useState<number | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const pone = (parte: Partial<Entrada>) => {
    setFalta(null);
    setEntrada((x) => ({ ...x, ...parte }));
  };
  const seguir = (s: Sesion) => {
    const suyo = s.movimientos[cual]!;
    alCambiar(s);
    setCorrige(null);
    setFalta(null);
    setEntrada(paraLaQueSigue(loQueSigue(s.camino, suyo)));
    boton.current?.focus({ preventScroll: true });
  };
  const guardar = () => {
    const serie = laSerie(e, entrada);
    if (typeof serie === 'string') return setFalta(serie);
    if (corrige !== null) return seguir(corregir(sesion, cual, corrige, serie));
    setDesde(Date.now());
    seguir(anotar(sesion, cual, serie, new Date().toISOString()));
  };
  /** Lo que se vio puede frenar la carga que venía puesta: si no se la tocó, cambia con ella. */
  const ver = (dice: string) => {
    if (quieto) return;
    const s = loQueViste(sesion, cual, dice);
    const [antes, ahora] = [paraLaQueSigue(sigue), paraLaQueSigue(loQueSigue(s.camino, s.movimientos[cual]!))];
    if (corrige === null) setEntrada((x) => (x.kg === antes.kg && x.cuanto === antes.cuanto ? { ...ahora, quedaban: x.quedaban } : x));
    alCambiar(s);
  };
  const abrir = (i: number) => {
    const s = m.series[i]!;
    setFalta(null);
    setCorrige(i);
    setEntrada({ kg: enTexto(s.kg), cuanto: String(s.cuanto), quedaban: s.quedaban });
  };
  const deUna = (campo: 'kg' | 'cuanto', para: 1 | -1) => {
    const v = leerNumero(entrada[campo]) ?? 0;
    pone({ [campo]: enTexto(campo === 'kg' ? mover(e, v, para) : e.mide === 'seg' ? Math.max(5, v + 5 * para) : Math.max(1, v + para)) });
  };

  return (
    <div className="be-primera__hacerla">
      <ol className="be-primera__tira">
        {sesion.movimientos.map((x, i) => {
          const a = arranque(sesion.camino, x);
          return (
            <li key={x.ejercicio.exerciseId}>
              <button type="button" aria-current={i === cual ? 'step' : undefined} data-salteado={x.salteado ? '' : undefined} onClick={() => alIr(i)}>
                <Foto exerciseId={x.ejercicio.exerciseId} fichas={fichas} />
                <span>
                  {x.ejercicio.nombre}
                  <small>{x.salteado ? 'Salteado' : a ? `Arranca con ${conCadaUna(x.ejercicio, a.con)}` : 'Sin series'}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <section className="be-primera__una" aria-labelledby="primera-una">
        <header>
          <h3 id="primera-una">{e.nombre}</h3>
          {desde !== null && !m.salteado ? <Descanso key={desde} desde={desde} /> : null}
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" disabled={quieto} onClick={() => alCambiar(saltear(sesion, cual))}>
            {m.salteado ? 'Hacerlo igual' : 'Saltear'}
          </button>
        </header>
        {m.salteado ? (
          <p className="be-nota">{`Lo salteaste${m.series.length > 0 ? ': lo que anotaste no se cuenta' : ''}.`}</p>
        ) : (
          <>
            <Escalera ejercicio={e} series={m.series} sigue={sigue.alcanza || corrige !== null ? null : sigue.proba} elegida={corrige} quieto={quieto} alTocar={abrir} />
            <p className="be-primera__dice" role="status">
              <strong>{corrige !== null ? `Corregís la serie ${corrige + 1}.` : sigue.dice}</strong> <span className="be-nota">{corrige !== null ? `Era ${laSerieEnPalabras(e, m.series[corrige]!)}.` : sigue.porQue}</span>
            </p>
            <div className="be-primera__anota">
              {e.mide === 'kg' ? <Cuanto etiqueta={`Carga${cadaUna(e)}`} unidad="kg" valor={entrada.kg} quieto={quieto} alEscribir={(kg) => pone({ kg })} alMover={(para) => deUna('kg', para)} alConfirmar={guardar} /> : null}
              <Cuanto etiqueta={e.mide === 'seg' ? 'Tiempo' : 'Repeticiones'} unidad={e.mide === 'seg' ? 's' : null} valor={entrada.cuanto} quieto={quieto} alEscribir={(cuanto) => pone({ cuanto })} alMover={(para) => deUna('cuanto', para)} alConfirmar={guardar} />
              <div className="be-primera__quedaban">
                <span aria-hidden="true">{e.mide === 'seg' ? 'Cómo llegó' : '¿Cuántas más podía?'}</span>
                <Segmento
                  className="be-segmento--entero"
                  etiqueta={e.mide === 'seg' ? 'Cómo llegó' : '¿Cuántas más podía?'}
                  valor={entrada.quedaban === null ? null : (String(entrada.quedaban) as '0' | '1' | '2' | '3')}
                  opciones={e.mide === 'seg' ? COMO_LLEGO : CUANTAS_MAS}
                  alElegir={(v) => pone({ quedaban: Number(v) as Quedaban })}
                />
              </div>
              <div className="be-primera__botones">
                {corrige !== null ? (
                  <>
                    <button type="button" className="be-boton be-boton--quieto" onClick={() => seguir(corregir(sesion, cual, corrige, null))}>
                      Quitar la serie
                    </button>
                    <button type="button" className="be-boton be-boton--secundario" onClick={() => seguir(sesion)}>
                      Dejarla como estaba
                    </button>
                  </>
                ) : null}
                <button ref={boton} type="button" className={`be-boton${sigue.alcanza && corrige === null ? ' be-boton--secundario' : ''}`} disabled={quieto || (corrige === null && m.series.length >= 20)} onClick={guardar}>
                  {corrige !== null ? 'Guardar la serie' : m.series.length === 0 ? 'Anotar la serie' : sigue.alcanza ? 'Anotar otra' : 'Anotar la serie'}
                </button>
              </div>
              <p className="be-primera__falta" role="alert">
                {falta}
              </p>
            </div>
          </>
        )}
      </section>
      {m.salteado ? null : (
        <section className="be-primera__como" aria-labelledby="primera-como">
          <h3 id="primera-como">En qué fijarse</h3>
          <Foto exerciseId={e.exerciseId} fichas={fichas} />
          <ul>
            {queMirar(e).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <Pastillas etiqueta="Cómo lo hizo" aLaVista opciones={LO_QUE_SE_VE[e.patron].map((v) => ({ valor: v.dice, texto: v.dice }))} elegidas={m.visto} alTocar={ver} />
          <Campo etiqueta="Otra cosa que viste" opcional valor={m.nota} maximo={200} deshabilitado={quieto} alCambiar={(nota) => alCambiar(conSuNota(sesion, cual, nota))} />
        </section>
      )}
    </div>
  );
}

/** Cada serie es un escalón, más alto cuanto más carga. Llenas, las repeticiones que hizo; huecas, las que le quedaban. */
function Escalera({ ejercicio: e, series, sigue, elegida, quieto, alTocar }: { ejercicio: Ejercicio; series: readonly Serie[]; sigue: number | null; elegida: number | null; quieto: boolean; alTocar: (i: number) => void }) {
  const valor = (s: Serie): number => (e.mide === 'kg' ? s.kg : s.cuanto);
  const todos = [...series.map(valor), ...(sigue === null ? [] : [sigue])];
  const [lo, hi] = [Math.min(...todos), Math.max(...todos)];
  const alto = (v: number) => ({ '--alto': hi === lo ? 60 : 45 + (55 * (v - lo)) / (hi - lo) }) as CSSProperties;
  return (
    <ol className="be-primera__escalera" aria-label="Sus series">
      {series.map((s, i) => (
        <li key={i} style={alto(valor(s))}>
          <button type="button" aria-pressed={elegida === i} disabled={quieto} aria-label={`Serie ${i + 1}: ${laSerieEnPalabras(e, s)}. Corregirla`} onClick={() => alTocar(i)}>
            <b>{conSuUnidad(e, valor(s))}</b>
            {e.mide === 'seg' ? null : (
              <span aria-hidden="true">
                {Array.from({ length: s.cuanto }, (_, k) => (
                  <i key={k} />
                ))}
                {Array.from({ length: s.quedaban }, (_, k) => (
                  <i key={`q${k}`} data-quedaba="" />
                ))}
              </span>
            )}
          </button>
        </li>
      ))}
      {sigue === null ? null : (
        <li className="be-primera__sigue" style={alto(sigue)}>
          <span>
            <b>{conSuUnidad(e, sigue)}</b>
            <small>{series.length === 0 ? 'Para empezar' : 'Sigue'}</small>
          </span>
        </li>
      )}
    </ol>
  );
}
