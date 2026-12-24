'use client';

/**
 * Los dibujos con los que se lee una semana de entrenamiento. Todos cuentan lo mismo que dicen: una barra entera es una serie
 * en la que el músculo es el principal, y media barra, una en la que acompaña. Cada uno es una tabla o una lista de verdad,
 * con el número escrito: el dibujo ayuda a verlo y no hace falta para saberlo.
 */
import { numero } from '@be/domain';
import { useId, type ReactNode } from 'react';
import type { LosEjercicios, SesionPerdida } from '../datos/plantillas';
import { Corre } from '../piezas/corre';
import { FotoDelEjercicio } from '../piezas/foto';
import { sinAbrirConElPunto } from '../piezas/nombre-largo';
import { useMedida } from '../piezas/usar-medida';
import { conVariables } from '../piezas/variables';
import { RAYA, type ParDeSeries } from './comparacion';
import { LoQueSeHace } from './lamina';
import { cuantasSeries, enFila, enHoras, enSuTiempo, loQueElTiempoNoCuenta, queDicenLasBarras, sobreSuTiempo, type EjercicioLeido, type FilaDeLaMatriz, type SemanaLeida, type SesionEnElTiempo } from './lectura';
import { acomodar } from './rotulos';

/** Una barra por serie: las enteras primero y, después, las medias, más claras. El largo de la fila es el número que va al lado. */
function Barras({ series, medias = 0, hacia = 'derecha' }: { series: number; /** De esas, en cuántas acompaña. */ medias?: number; hacia?: 'derecha' | 'izquierda' }) {
  return (
    <span className="be-barras" data-hacia={hacia} aria-hidden="true">
      {Array.from({ length: Math.round(series - medias / 2) }, (_, i) => (
        <i key={i} />
      ))}
      {Array.from({ length: medias }, (_, i) => (
        <i key={`m${i}`} data-media="" />
      ))}
    </span>
  );
}

// ─── La huella de la semana ───────────────────────────────────────────────────────────────────

/** Cuántas series hace cada grupo en cada sesión, y en toda la semana. */
export function HuellaDeLaSemana({ semana, filas }: { semana: SemanaLeida; filas: readonly FilaDeLaMatriz[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => f.porDia.map(Math.ceil)));
  return (
    <Corre nombre="La huella de la semana">
      <table className="be-huella" style={conVariables({ '--maximo': maximo, '--dias': Math.max(1, semana.sesiones.length) })}>
        <caption className="visualmente-oculto">Series de cada grupo muscular en cada sesión y en la semana</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Grupo</span>
              <EnCorto>día</EnCorto>
            </th>
            {semana.sesiones.map((s, i) => (
              <th key={s.clave} scope="col">
                <span className="be-huella__entero">{s.nombre}</span>
                <EnCorto>{numero(i + 1)}</EnCorto>
              </th>
            ))}
            <th scope="col">
              <span className="be-huella__entero">por semana</span>
              <EnCorto>sem.</EnCorto>
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.clave}>
              <th scope="row">{f.nombre}</th>
              {f.porDia.map((n, i) => (
                <td key={semana.sesiones[i].clave}>
                  <div className="be-huella__casilla">
                    {n > 0 ? <Barras series={n} medias={f.mediasPorDia[i]} /> : <i className="be-huella__nada" aria-hidden="true" />}
                    <span className="visualmente-oculto">{n > 0 ? numero(n) : 'ninguna'}</span>
                  </div>
                </td>
              ))}
              <td className="be-huella__total">{f.total > 0 ? numero(f.total) : RAYA}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Corre>
  );
}

/** El encabezado de una columna en un teléfono: el número de la sesión, como en las tapas. Para el lector de pantalla, su nombre. */
const EnCorto = ({ children }: { children: ReactNode }) => (
  <span className="be-huella__corto" aria-hidden="true">
    {children}
  </span>
);

// ─── Dos cuentas, de espaldas ─────────────────────────────────────────────────────────────────

/** Las mismas filas de las dos semanas: una hacia cada lado, con el nombre en el medio. */
export function Mariposa({ que, nombres, filas }: { /** Qué se compara, para el lector de pantalla. */ que: string; nombres: readonly [string, string]; filas: readonly ParDeSeries[] }) {
  const maximo = Math.max(1, ...filas.flatMap((f) => [Math.ceil(f.a), Math.ceil(f.b)]));
  return (
    <table className="be-mariposa" style={conVariables({ '--maximo': maximo })}>
      <caption className="visualmente-oculto">{que}</caption>
      <thead>
        <tr>
          <th scope="col">{nombres[0]}</th>
          <td />
          <th scope="col">{nombres[1]}</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.clave}>
            <td>
              <div className="be-mariposa__lado" data-lado="a">
                <span>{f.a > 0 ? numero(f.a) : RAYA}</span>
                <Barras series={f.a} medias={f.mediasA} hacia="izquierda" />
              </div>
            </td>
            <th scope="row">{f.nombre}</th>
            <td>
              <div className="be-mariposa__lado" data-lado="b">
                <Barras series={f.b} medias={f.mediasB} />
                <span>{f.b > 0 ? numero(f.b) : RAYA}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Cuánto tiempo lleva la semana ────────────────────────────────────────────────────────────

/**
 * Cada sesión, tan larga como lo que dura, con la parte de trabajo llena. Las dos semanas van con la misma escala: la más
 * larga ocupa todo el ancho.
 */
export function TiemposDeLaSemana({ semanas }: { semanas: readonly { readonly clave: string; readonly nombre: string; readonly semana: SemanaLeida }[] }) {
  const deCadaUna = semanas.map((s) => {
    const sesiones = s.semana.sesiones.filter((x) => x.ejercicios.length > 0);
    const total = sesiones.every((x) => x.duracion) ? sesiones.reduce((n, x) => n + (x.duracion?.totalMinutos ?? 0), 0) : null;
    return { ...s, sesiones, total: sesiones.length > 0 ? total : null, noCuenta: loQueElTiempoNoCuenta(sesiones) };
  });
  const tope = Math.max(1, ...deCadaUna.map((s) => s.total ?? 0));
  return (
    <div className="be-tiempos">
      {deCadaUna.map((s) => (
        <section key={s.clave} aria-label={s.nombre}>
          <h3>{sinAbrirConElPunto(s.nombre)}</h3>
          {s.total === null ? (
            <p className="be-nota">{s.sesiones.length === 0 ? 'Todavía sin ejercicios.' : 'No indica los descansos: su tiempo no se puede estimar.'}</p>
          ) : (
            <div className="be-tiempos__fila">
              <ol style={conVariables({ '--ancho': s.total / tope })}>
                {s.sesiones.map((x) => {
                  const d = x.duracion!;
                  const trabajo = d.seriesMinutos + d.cardioMinutos;
                  return (
                    <li key={x.clave} style={conVariables({ '--minutos': d.totalMinutos, '--trabajo': trabajo / d.totalMinutos })}>
                      <span className="be-tiempos__tramo" aria-hidden="true">
                        <span>
                          {numero(d.totalMinutos)}
                          <span> min</span>
                        </span>
                      </span>
                      <small>{x.nombre}</small>
                      <span className="visualmente-oculto">
                        : {numero(d.totalMinutos)} minutos, {numero(trabajo)} de trabajo y {numero(d.descansosMinutos)} de descanso
                      </span>
                    </li>
                  );
                })}
              </ol>
              <strong>{enHoras(s.total)}</strong>
            </div>
          )}
          {s.total !== null && s.noCuenta ? <p className="be-nota">{s.noCuenta}</p> : null}
        </section>
      ))}
    </div>
  );
}

// ─── Cada sesión, en su tiempo ────────────────────────────────────────────────────────────────

/** El ancho del cartel de un ejercicio, en rem: con lugar de sobra no crece; si no entran todos, va uno por renglón. */
const CARTEL = { min: 6.5, max: 12 } as const;
const HILOS = 1.25;
/** El aire entre dos ejercicios, en píxeles: se dibuja, no se suma al tiempo. */
const ENTRE_TRAMOS = 4;
/** Los que se alternan llevan un tono cada uno; con más de tres, se repiten en el mismo orden. */
const TONOS = 3;
/** Cada cuántos minutos va una marca, según lo que dure la sesión más larga. */
const cadaCuanto = (minutos: number): number => (minutos <= 12 ? 2 : minutos <= 30 ? 5 : minutos <= 80 ? 10 : 20);

/**
 * Las sesiones de una semana, cada una sobre su pista: un ejercicio detrás del otro, tan largo como lo que lleva, con sus
 * series puestas donde van. Todas tienen la misma escala: la más larga ocupa todo el ancho. Los de un bloque en vueltas van
 * en el mismo tramo y se alternan, cada uno con su tono.
 * - **Cada foto va arriba de su tramo.** Si dos quedarían encimadas se corren, y un hilo dice cuál es cuál: la pista nunca se
 *   estira para que entren, porque su largo es el tiempo.
 * - **Si no entran todas** (en el teléfono, o con muchos ejercicios), va un ejercicio por renglón sobre los mismos minutos: la
 *   sesión se ve entera sin correr nada de costado.
 * - Sin descansos indicados no hay tiempo que dibujar: van las series, parejas, y se dice.
 */
export function SesionesEnSuTiempo({
  semana,
  elegida,
  alElegir,
  token,
  sesionPerdida,
  ejercicios,
}: {
  semana: SemanaLeida;
  /** La que se está mirando arriba, si se mira una. */
  elegida: number | null;
  alElegir: (indice: number) => void;
  token: string;
  sesionPerdida: SesionPerdida;
  ejercicios: LosEjercicios;
}) {
  const id = useId();
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const enTiempo = semana.sesiones.map(enSuTiempo);
  const conTiempo = semana.sesiones.every((s, i) => s.ejercicios.length === 0 || enTiempo[i] !== null);
  const puestas = semana.sesiones.map((s, i) => (conTiempo ? enTiempo[i] : null) ?? enFila(s));
  const tope = Math.max(1, ...puestas.map((p) => p.segundos));
  const entran = CARTEL.min * rem * Math.max(...semana.sesiones.map((s) => s.ejercicios.length)) <= ancho;
  const foto = (e: EjercicioLeido): ReactNode => <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(e.exerciseId)} className="be-foto--grande" />;
  return (
    <section className="be-seccion" aria-labelledby={id}>
      <h2 id={id}>{conTiempo ? 'Cada sesión, en su tiempo' : 'Sesión por sesión'}</h2>
      <p className="be-nota">{queDicenLasBarras(semana.sesiones, conTiempo)}</p>
      <div ref={ref} className="be-sesiones">
        {semana.sesiones.map((s, i) => {
          return (
            <article key={s.clave} className="be-sesion" aria-labelledby={`${id}-${i}`} data-elegida={i === elegida ? '' : undefined}>
              <header>
                <h3 id={`${id}-${i}`}>{s.nombre}</h3>
                <p className="be-nota">{[conTiempo && s.duracion ? `unos ${numero(s.duracion.totalMinutos)} minutos` : null, cuantasSeries(s.ejercicios)].filter(Boolean).join(' · ')}</p>
                {i === elegida || s.ejercicios.length === 0 ? null : (
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alElegir(i)}>
                    Serie por serie<span className="visualmente-oculto"> de {s.nombre}</span>
                  </button>
                )}
              </header>
              {s.ejercicios.length === 0 ? (
                <p className="be-nota">Sin ejercicios todavía: se completan al usarla con alguien.</p>
              ) : ancho === 0 ? null : entran ? (
                <Pista puesta={puestas[i]} tope={tope} conTiempo={conTiempo} largo={ancho} rem={rem} foto={foto} />
              ) : (
                <PorRenglon puesta={puestas[i]} tope={tope} conTiempo={conTiempo} foto={foto} />
              )}
              {conTiempo
                ? sobreSuTiempo(s).map((dice) => (
                    <p key={dice} className="be-nota">
                      {dice}
                    </p>
                  ))
                : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

interface EnSuPista {
  readonly puesta: SesionEnElTiempo;
  /** Cuánto dura la más larga: la escala de todas. */
  readonly tope: number;
  readonly conTiempo: boolean;
  readonly foto: (e: EjercicioLeido) => ReactNode;
}
type SerieEnElTiempo = SesionEnElTiempo['tramos'][number]['ejercicios'][number]['series'][number];

/** Una serie: dónde empieza y cuánto dura, en partes del total, y qué tan cerca del límite. */
const BarraDeLaSerie = ({ serie, desde, total, turno }: { serie: SerieEnElTiempo; desde: number; total: number; turno: number | null }) => (
  <i data-aproximacion={serie.aproximacion ? '' : undefined} data-sin-intensidad={serie.sinIntensidad ? '' : undefined} data-turno={turno === null ? undefined : turno % TONOS} style={{ left: `${enParte(serie.desde - desde, total)}%`, width: `${enParte(serie.segundos, total)}%`, height: `${Math.round(serie.alto * 100)}%` }} />
);
/** De cien partes del total, cuántas. */
const enParte = (cuanto: number, total: number): string => ((cuanto / total) * 100).toFixed(3);

const CuantoLleva = ({ segundos }: { segundos: number }) => <span className="visualmente-oculto">, unos {enHoras(Math.max(1, Math.round(segundos / 60)))}</span>;

/** Los minutos, abajo de la pista. El del borde se corre para no salirse. */
function LosMinutos({ puesta, tope }: { puesta: SesionEnElTiempo; tope: number }) {
  const cada = cadaCuanto(tope / 60);
  return (
    <div className="be-pista__eje" aria-hidden="true">
      <span style={{ left: 0 }}>min</span>
      {Array.from({ length: Math.floor(puesta.segundos / 60 / cada) }, (_, i) => (i + 1) * cada).map((m) => (
        <span key={m} data-minuto={(m * 60) / tope > 0.97 ? 'ultimo' : ''} style={{ left: `${enParte(m * 60, tope)}%` }}>
          {numero(m)}′
        </span>
      ))}
    </div>
  );
}

function PorRenglon({ puesta, tope, conTiempo, foto }: EnSuPista) {
  return (
    <div className="be-renglones">
      <ol>
        {puesta.tramos.flatMap((t) =>
          t.ejercicios.map((e) => (
            <li key={e.ejercicio.clave}>
              {foto(e.ejercicio)}
              <div>
                <strong>{e.ejercicio.nombre}</strong>
                <LoQueSeHace ejercicio={e.ejercicio} />
                {conTiempo && e.segundos > 0 ? <CuantoLleva segundos={e.segundos} /> : null}
                <span className="be-pista__tira" aria-hidden="true">
                  <span style={{ left: `${enParte(t.desde, tope)}%`, width: `${enParte(t.segundos, tope)}%` }}>
                    {e.series.map((s) => (
                      <BarraDeLaSerie key={s.desde} serie={s} desde={t.desde} total={t.segundos} turno={null} />
                    ))}
                  </span>
                </span>
              </div>
            </li>
          )),
        )}
      </ol>
      {conTiempo ? <LosMinutos puesta={puesta} tope={tope} /> : null}
    </div>
  );
}

function Pista({ puesta, tope, conTiempo, largo, rem, foto }: EnSuPista & { largo: number; rem: number }) {
  const x = (segundos: number): number => (segundos / tope) * largo;
  const todos = puesta.tramos.flatMap((t) => t.ejercicios);
  const anchoDelCartel = Math.min(CARTEL.max * rem, largo / todos.length);
  const carteles = acomodar(todos.map((e) => x(e.desde)), todos.map(() => anchoDelCartel), largo);
  const corridos = todos.some((e, i) => Math.abs(carteles[i] - x(e.desde)) > 1);
  return (
    <div className="be-pista">
      <ol>
        {todos.map((e, i) => (
          <li key={e.ejercicio.clave} style={{ marginInlineStart: carteles[i], width: anchoDelCartel }}>
            {foto(e.ejercicio)}
            <strong>
              {e.turno === null ? null : <i className="be-turno" data-turno={e.turno % TONOS} aria-hidden="true" />}
              {e.ejercicio.nombre}
            </strong>
            <LoQueSeHace ejercicio={e.ejercicio} />
            {conTiempo && e.segundos > 0 ? <CuantoLleva segundos={e.segundos} /> : null}
          </li>
        ))}
      </ol>
      {corridos ? (
        <svg className="be-pista__hilos" width={largo} height={HILOS * rem} aria-hidden="true" focusable="false">
          {todos.map((e, i) => (
            <path key={e.ejercicio.clave} d={`M${(carteles[i] + 0.5).toFixed(1)} 0V${(HILOS * rem * 0.3).toFixed(1)}L${(x(e.desde) + 0.5).toFixed(1)} ${(HILOS * rem * 0.8).toFixed(1)}V${(HILOS * rem).toFixed(1)}`} />
          ))}
        </svg>
      ) : null}
      <div className="be-pista__tira" aria-hidden="true">
        {puesta.tramos.map((t, i) => (
          <span key={i} style={{ left: x(t.desde), width: Math.max(3, x(t.segundos) - ENTRE_TRAMOS) }}>
            {t.ejercicios.flatMap((e) => e.series.map((s) => <BarraDeLaSerie key={s.desde} serie={s} desde={t.desde} total={t.segundos} turno={e.turno} />))}
          </span>
        ))}
      </div>
      {conTiempo ? <LosMinutos puesta={puesta} tope={tope} /> : null}
    </div>
  );
}
