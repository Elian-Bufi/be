'use client';

/**
 * La lámina: qué trabaja una sesión, o la semana entera, sobre el cuerpo. Cada músculo lleva su nombre al costado, unido con
 * una línea, y de él cuelgan los ejercicios que lo trabajan (`rotulos.ts`).
 * - **El mismo ejercicio en otro músculo** se une con una línea punteada, sin escribirlo: si el músculo está de su lado, por
 *   afuera de los rótulos; si está en la otra figura, de un cuerpo al otro.
 * - **Pasar por un ejercicio o por un músculo** deja encendido solo lo suyo y lo dice abajo en palabras; tocarlo lo deja así.
 * - De una sesión, el color dice el papel: fuerte, los principales; suave, los que acompañan. De la semana, cuántas series.
 * - En una pantalla angosta no entran las líneas: el cuerpo va arriba y los rótulos, en una lista.
 * - Los rótulos se acomodan con el alto que de verdad ocupan: un nombre largo o una letra más grande no los encima.
 */
import { enumerarZonas, numero, zonasEnTexto } from '@be/domain';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { LosEjercicios, SesionPerdida } from '../datos/plantillas';
import { Cuerpo, type NivelesPorZona } from '../piezas/cuerpo';
import { FotoDelEjercicio } from '../piezas/foto';
import { EscalaDePapeles, EscalaDeSeries } from '../piezas/matriz';
import { useMedida } from '../piezas/usar-medida';
import { useMirar } from '../piezas/usar-mirar';
import { enSeries, loQueNoSeSabe, loQueSeHace, matrizDeLaSemana, sinMusculos, type EjercicioLeido, type SemanaLeida, type ZonasDeLosEjercicios } from './lectura';
import { acomodar, lazosDe, musculosDe, musculosDeTodos, quienesTrabajan, rotulosDeLaSemana, rotulosDeLaSesion, trazoDelArco, trazoDelCorchete, VISTAS, type Punto, type Rotulo } from './rotulos';
import { nivelesDelCuerpo } from './tapa';

const DE_QUE_LADO = { ANTERIOR: 'De frente', POSTERIOR: 'De espalda' } as const;
/** Las medidas, en rem. El cuerpo entra entero en la primera vista de una compu chica y crece si la ventana es más alta. */
const FIGURA = { min: 23.5, max: 32, deLaVentana: 0.5 } as const;
const ENTRE_FIGURAS = 2.75;
const PROPORCION = 320 / 944;
const LINEAS = { min: 3.75, max: 8, delAncho: 0.1 } as const;
const ROTULO = { min: 12, max: 20 } as const;
/** Cuánto pasa de la letra el borde de un rótulo, que es de donde salen las líneas (el mismo que en `nuevo.css`); y desde arriba hasta la mitad del nombre. */
const BORDE = 0.5;
const MITAD_DEL_NOMBRE = 0.75;
/** Los corchetes: a cuánto pasan de la letra más larga y cuánto se separan entre ellos. */
const CORCHETE = { deLaLetra: 1.5, entreCarriles: 0.5 } as const;
const entre = (min: number, valor: number, max: number): number => Math.min(max, Math.max(min, valor));

interface PorPapel {
  readonly principales: readonly string[];
  readonly acompanan: readonly string[];
}
/** Los músculos por su papel: los principales, fuertes; los que acompañan, suaves. */
export const nivelesDe = (m: PorPapel): NivelesPorZona => new Map([...m.acompanan.map((z) => [z, 1] as const), ...m.principales.map((z) => [z, 3] as const)]);
export const nivelesPorPapel = (ejercicios: readonly EjercicioLeido[], zonas: ZonasDeLosEjercicios): NivelesPorZona => nivelesDe(musculosDeTodos(ejercicios, zonas));

const cuandoYCuanto = (deCuantas: number) => (series: number, dias: readonly number[]) =>
  `${enSeries(series)}${deCuantas < 2 ? '' : ` · ${dias.length === deCuantas ? 'en todas las sesiones' : `${dias.length === 1 ? 'día' : 'días'} ${enumerarZonas(dias.map((d) => numero(d)))}`}`}`;
/** «remo sentado», de «Remo sentado en polea baja»: alcanza cuando el nombre entero está al lado. */
const enCorto = (nombre: string): string => nombre.split(/ con | en |, /)[0].toLowerCase();

/**
 * Para mostrar otra cosa sobre el mismo dibujo (lo que una persona hizo, en su ficha): qué rótulos lleva, qué se enciende, qué dice cada
 * ejercicio y qué se abre al tocarlo. Lo que `dice` va en un `be-lo-que-se-hace`, que es lo que se mide.
 */
export interface DeOtraManera {
  readonly rotulos: readonly Rotulo[];
  readonly niveles: NivelesPorZona;
  readonly dice: (e: EjercicioLeido) => ReactNode;
  readonly alAbrir: (e: EjercicioLeido) => void;
  readonly pie: ReactNode;
  readonly escala: ReactNode;
}

export function Lamina({ semana, indice, ejercicios, token, sesionPerdida, deOtraManera = null }: { semana: SemanaLeida; /** Qué sesión se mira; `null`, la semana entera. */ indice: number | null; ejercicios: LosEjercicios; token: string; sesionPerdida: SesionPerdida; deOtraManera?: DeOtraManera | null }) {
  const [ref, { ancho, rem, ventana }] = useMedida<HTMLDivElement>();
  const { mirado, tocar } = useMirar();
  const [medidas, setMedidas] = useState<ReadonlyMap<string, MedidaDelRotulo>>(new Map());
  const alMedir = useCallback((clave: string, m: MedidaDelRotulo) => setMedidas((antes) => (JSON.stringify(antes.get(clave)) === JSON.stringify(m) ? antes : new Map(antes).set(clave, m))), []);
  const { zonas } = ejercicios;
  const sesion = indice === null ? null : (semana.sesiones[indice] ?? null);
  const otros = deOtraManera?.rotulos;
  const rotulos = useMemo(() => otros ?? (sesion ? rotulosDeLaSesion(sesion, zonas) : rotulosDeLaSemana(semana, zonas, cuandoYCuanto(semana.sesiones.length))), [otros, semana, sesion, zonas]);
  const lazos = useMemo(() => lazosDe(rotulos), [rotulos]);

  const elRotulo = rotulos.find((r) => `m:${r.clave}` === mirado) ?? null;
  const elEjercicio = sesion?.ejercicios.find((e) => `e:${e.clave}` === mirado) ?? null;
  const otrosNiveles = deOtraManera?.niveles;
  const deTodos = useMemo(() => otrosNiveles ?? (sesion ? nivelesPorPapel(sesion.ejercicios, zonas) : nivelesDelCuerpo(semana, zonas)), [otrosNiveles, semana, sesion, zonas]);
  const niveles = elEjercicio ? nivelesPorPapel([elEjercicio], zonas) : elRotulo ? new Map([[elRotulo.zona, deTodos.get(elRotulo.zona) ?? 1]]) : deTodos;
  const seEnciende = (r: Rotulo) => (elEjercicio ? r.ejercicios.includes(elEjercicio) || r.tambien.includes(elEjercicio) : r === elRotulo);

  // Dónde va cada cosa. Sin medir todavía, o si no entran las líneas, va todo en su lugar de siempre, uno debajo del otro.
  const altoDeLaFigura = entre(FIGURA.min * rem, ventana * FIGURA.deLaVentana, FIGURA.max * rem);
  const anchoDeLaFigura = altoDeLaFigura * PROPORCION;
  const hastaElBorde = (ENTRE_FIGURAS / 2) * rem + anchoDeLaFigura;
  const paraLasLineas = entre(LINEAS.min * rem, ancho * LINEAS.delAncho, LINEAS.max * rem);
  const libre = ancho / 2 - hastaElBorde - paraLasLineas;
  const paraLosCorchetes = VISTAS.map((v) => Math.max(0, ...lazos.corchetes.map((c) => (c.vista === v ? (CORCHETE.deLaLetra + c.carril * CORCHETE.entreCarriles) * rem + 2 : 0))));
  const angosta = libre - Math.max(...paraLosCorchetes) < ROTULO.min * rem;
  const anchoDelRotulo = paraLosCorchetes.map((c) => Math.min(ROTULO.max * rem, libre - c));
  const porVista = VISTAS.map((v) => rotulos.filter((r) => r.vista === v));
  const altosDe = (l: readonly Rotulo[]) => l.map((r) => medidas.get(r.clave)?.alto ?? 0);
  const alto = Math.max(altoDeLaFigura + 1.5 * rem, ...porVista.map((l) => altosDe(l).reduce((a, b) => a + b, 0)));
  const arriba = (alto - altoDeLaFigura) / 2;
  const puntoDe = (r: Rotulo): Punto => [(r.vista === 'ANTERIOR' ? ancho / 2 - hastaElBorde : ancho / 2 + (ENTRE_FIGURAS / 2) * rem) + (anchoDeLaFigura * r.punto[0]) / 100, arriba + (altoDeLaFigura * r.punto[1]) / 100];
  const desde = porVista.map((l) => acomodar(l.map((r) => puntoDe(r)[1] - MITAD_DEL_NOMBRE * rem), altosDe(l), alto));
  // Los corchetes salen del borde de cada rótulo y van por afuera del más largo de su lado. El del ejercicio que se mira va
  // encima, encendido y solo con sus puntas.
  const alCostado = (vista: Rotulo['vista'], largo: number) => ancho / 2 + (vista === 'ANTERIOR' ? -1 : 1) * (hastaElBorde + paraLasLineas + largo);
  const masLarga = porVista.map((l) => Math.max(0, ...l.map((r) => medidas.get(r.clave)?.letra ?? 0)));
  const puntaDe = (r: Rotulo, ejercicio: EjercicioLeido | null): Punto | null => {
    const m = medidas.get(r.clave);
    const suya = ejercicio ? m?.ejercicios[r.ejercicios.indexOf(ejercicio)] : m ? ([m.nombre, MITAD_DEL_NOMBRE * rem] as const) : null;
    const i = VISTAS.indexOf(r.vista);
    return suya ? [alCostado(r.vista, suya[0] + BORDE * rem), desde[i][porVista[i].indexOf(r)] + suya[1]] : null;
  };
  /** Hasta dónde llega lo escrito en un botón, para que el borde lo ciña aunque el nombre ocupe dos renglones. En una lista, van todos iguales. */
  const cenido = (largo: number | undefined) => (angosta || largo === undefined ? undefined : ({ '--letra': `${largo}px` } as CSSProperties));
  const corchetes = lazos.corchetes.flatMap(({ vista, musculos, ejercicios: suyos, carril }) => {
    const x = alCostado(vista, masLarga[VISTAS.indexOf(vista)] + (CORCHETE.deLaLetra + carril * CORCHETE.entreCarriles) * rem);
    const camino = (cuales: typeof suyos) => trazoDelCorchete([...musculos.map((r) => puntaDe(r, null)), ...cuales.map((c) => puntaDe(c.casa, c.ejercicio))], x);
    const clave = musculos.map((m) => m.clave).join('|');
    const elQueSeMira = suyos.filter((s) => s.ejercicio === elEjercicio);
    return [{ clave, camino: camino(suyos), encendido: false }, ...(elQueSeMira.length > 0 ? [{ clave: `${clave}|suyo`, camino: camino(elQueSeMira), encendido: true }] : [])];
  });
  const arcos = lazos.arcos.map((a, i) => ({ clave: a.musculos.map((m) => m.clave).join('~'), camino: trazoDelArco(puntoDe(a.musculos[0]), puntoDe(a.musculos[1]), i), encendido: elEjercicio !== null && a.ejercicios.includes(elEjercicio) }));

  return (
    <div>
      <div ref={ref} className="be-lamina" data-angosta={angosta ? (sesion ? 'con-ejercicios' : 'solo-nombres') : undefined} style={{ '--alto': `${alto}px`, '--figura-alto': `${altoDeLaFigura}px`, '--entre-figuras': `${ENTRE_FIGURAS}rem` } as CSSProperties}>
        <Cuerpo niveles={niveles} className="be-lamina__cuerpo" />
        {angosta ? null : (
          <svg className="be-lamina__lineas" width={ancho} height={alto} aria-hidden="true" focusable="false" data-mirando={mirado ? '' : undefined}>
            {[...arcos, ...corchetes].map((l) => (
              <g key={l.clave} data-encendida={l.encendido ? '' : undefined}>
                <path className="be-lamina__sombra" d={l.camino} />
                <path className="be-lamina__lazo" d={l.camino} />
              </g>
            ))}
            {porVista.map((l, i) =>
              l.map((r, j) => {
                const hacia = i === 0 ? 1 : -1;
                const x = ancho / 2 - hacia * (hastaElBorde + paraLasLineas - BORDE * rem);
                return <Linea key={r.clave} desde={[x, desde[i][j] + MITAD_DEL_NOMBRE * rem]} hacia={hacia} punto={puntoDe(r)} encendida={seEnciende(r)} />;
              }),
            )}
          </svg>
        )}
        {porVista.map((l, i) => (
          <ul key={VISTAS[i]} className="be-lamina__lado" data-lado={VISTAS[i]} aria-label={DE_QUE_LADO[VISTAS[i]]} style={angosta ? undefined : { width: anchoDelRotulo[i], [i === 0 ? 'right' : 'left']: ancho / 2 + hastaElBorde + paraLasLineas }}>
            {l.map((r, j) => (
              <Medido key={r.clave} clave={r.clave} vista={r.vista} alMedir={alMedir} desde={angosta ? null : desde[i][j]} encendido={mirado ? seEnciende(r) : null}>
                <button className="be-rotulo__musculo" style={cenido(medidas.get(r.clave)?.nombre)} {...tocar(`m:${r.clave}`)}>
                  <strong>{r.nombre}</strong>
                  {r.dice ? <span>{r.dice}</span> : null}
                </button>
                {r.ejercicios.map((e, k) => (
                  <button key={e.clave} className="be-rotulo__ejercicio" style={cenido(medidas.get(r.clave)?.ejercicios[k]?.[0])} data-encendido={elEjercicio && seEnciende(r) && e !== elEjercicio ? 'no' : undefined} {...tocar(`e:${e.clave}`)} {...(deOtraManera ? { 'aria-pressed': undefined, 'aria-haspopup': 'dialog' as const, onClick: () => deOtraManera.alAbrir(e) } : {})}>
                    <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(e.exerciseId)} />
                    <span>
                      <strong>{e.nombre}</strong>
                      {deOtraManera ? deOtraManera.dice(e) : <LoQueSeHace ejercicio={e} />}
                      <span className="visualmente-oculto">
                        . <QueMusculos {...musculosDe(e, zonas)} />
                      </span>
                    </span>
                  </button>
                ))}
                {r.tambien.length > 0 ? <p className={angosta ? undefined : 'visualmente-oculto'}>también, con {enumerarZonas([...new Set(r.tambien.map((e) => enCorto(e.nombre)))])}</p> : null}
              </Medido>
            ))}
          </ul>
        ))}
      </div>
      <div className="be-lamina__abajo">
        <p className="be-lamina__pie">{elEjercicio ? <DeUnEjercicio ejercicio={elEjercicio} zonas={zonas} /> : elRotulo ? <DeUnMusculo rotulo={elRotulo} semana={semana} indice={indice} zonas={zonas} /> : ejercicios.estado === 'lista' ? (deOtraManera?.pie ?? <DeTodo semana={semana} indice={indice} zonas={zonas} />) : ejercicios.estado === 'cargando' ? 'Leyendo sus músculos…' : null}</p>
        {deOtraManera?.escala ?? (sesion ? <EscalaDePapeles /> : <EscalaDeSeries />)}
      </div>
    </div>
  );
}

/** «4 × 6–8, RIR 2»: cuánto, más fuerte; cómo, más tenue. */
export function LoQueSeHace({ ejercicio }: { ejercicio: EjercicioLeido }) {
  const dicho = loQueSeHace(ejercicio);
  return (
    <span className="be-lo-que-se-hace">
      {dicho ? <b>{dicho.cuanto}</b> : 'Sin indicar'}
      {dicho?.como ? `, ${dicho.como.replace('RIR ', 'RIR\u00a0')}` : null}
    </span>
  );
}

interface MedidaDelRotulo {
  readonly alto: number;
  /** Hasta dónde llega lo escrito, contando desde el lado que da al cuerpo: lo más largo, el músculo y cada ejercicio, con la altura de su mitad. */
  readonly letra: number;
  readonly nombre: number;
  readonly ejercicios: readonly Punto[];
}

/** Un rótulo en su lugar, que avisa cuánto ocupa. */
function Medido({ clave, vista, alMedir, desde, encendido, children }: { clave: string; vista: Rotulo['vista']; alMedir: (clave: string, m: MedidaDelRotulo) => void; desde: number | null; encendido: boolean | null; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const n = ref.current;
    if (!n) return;
    let sigue = true;
    const medir = () => {
      if (!sigue) return;
      const caja = n.getBoundingClientRect();
      const letraDe = (boton: Element, que: string) =>
        Math.max(
          ...[...boton.querySelectorAll(que)].map((e) => {
            const suya = document.createRange();
            suya.selectNodeContents(e);
            const b = suya.getBoundingClientRect();
            return Math.ceil(vista === 'ANTERIOR' ? caja.right - b.left : b.right - caja.left);
          }),
        );
      const nombre = letraDe(n, '.be-rotulo__musculo > *');
      const ejercicios = [...n.querySelectorAll('.be-rotulo__ejercicio')].map((boton): Punto => {
        const b = boton.getBoundingClientRect();
        return [letraDe(boton, ':scope > span > strong, .be-lo-que-se-hace'), Math.round(b.top - caja.top + b.height / 2)];
      });
      alMedir(clave, { alto: n.offsetHeight, letra: Math.max(nombre, ...ejercicios.map(([largo]) => largo)), nombre, ejercicios });
    };
    medir();
    void document.fonts.ready.then(medir);
    const mirar = new ResizeObserver(medir);
    mirar.observe(n);
    return () => {
      sigue = false;
      mirar.disconnect();
    };
  }, [clave, vista, alMedir]);
  return (
    <li ref={ref} className="be-rotulo" data-encendido={encendido === null ? undefined : encendido ? 'si' : 'no'} style={desde === null ? undefined : { top: desde }}>
      {children}
    </li>
  );
}

/** Sale derecho del nombre y dobla hacia el músculo. La de abajo, del color del fondo, la separa del cuerpo. */
function Linea({ desde: [x, y], hacia, punto: [a, b], encendida }: { desde: readonly [number, number]; hacia: 1 | -1; punto: readonly [number, number]; encendida: boolean }) {
  const camino = `M${x.toFixed(1)} ${y.toFixed(1)}H${(x + hacia * entre(14, Math.abs(a - x) * 0.42, 90)).toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}`;
  return (
    <g data-encendida={encendida ? '' : undefined}>
      <path className="be-lamina__sombra" d={camino} />
      <path d={camino} />
      <circle cx={a} cy={b} r={8} />
      <circle className="be-lamina__punto" cx={a} cy={b} r={4} />
    </g>
  );
}

// ─── Lo mismo, en palabras ────────────────────────────────────────────────────────────────────

export function QueMusculos({ principales, acompanan }: PorPapel) {
  if (principales.length === 0 && acompanan.length === 0) return 'No tiene músculos cargados.';
  const { principales: p, secundarias: s } = zonasEnTexto([...principales.map((zoneId) => ({ zoneId, role: 'PRIMARY' as const })), ...acompanan.map((zoneId) => ({ zoneId, role: 'SECONDARY' as const }))]);
  return (
    <>
      {p.length > 0 ? (
        <>
          Principales: <strong>{enumerarZonas(p).toLowerCase()}</strong>.
        </>
      ) : null}
      {s.length > 0 ? ` Acompañan: ${enumerarZonas(s).toLowerCase()}.` : null}
    </>
  );
}

function DeUnEjercicio({ ejercicio, zonas }: { ejercicio: EjercicioLeido; zonas: ZonasDeLosEjercicios }) {
  return (
    <>
      <b>{ejercicio.nombre}.</b> <QueMusculos {...musculosDe(ejercicio, zonas)} />
    </>
  );
}

function DeUnMusculo({ rotulo, semana, indice, zonas }: { rotulo: Rotulo; semana: SemanaLeida; indice: number | null; zonas: ZonasDeLosEjercicios }) {
  const quienes = quienesTrabajan(indice === null ? semana.sesiones : semana.sesiones.slice(indice, indice + 1), zonas, rotulo.zona);
  const enLista = (principal: boolean) => enumerarZonas(quienes.filter((q) => q.principal === principal).map((q) => `${q.nombre.toLowerCase()} (${enSeries(q.series)})`));
  const [loTrabajan, acompana] = [enLista(true), enLista(false)];
  return (
    <>
      <b>{rotulo.nombre}.</b>
      {loTrabajan ? ` Lo trabajan: ${loTrabajan}.` : ''}
      {acompana ? ` Acompaña en: ${acompana}.` : ''}
    </>
  );
}

function DeTodo({ semana, indice, zonas }: { semana: SemanaLeida; indice: number | null; zonas: ZonasDeLosEjercicios }) {
  const suyos = (indice === null ? semana.sesiones : semana.sesiones.slice(indice, indice + 1)).flatMap((s) => s.ejercicios);
  if (suyos.length === 0) return 'Todavía no tiene ejercicios.';
  const noSeSabe = loQueNoSeSabe(sinMusculos(suyos, zonas));
  if (indice !== null) {
    const m = musculosDeTodos(suyos, zonas);
    return (
      <>
        {m.principales.length + m.acompanan.length > 0 ? <QueMusculos {...m} /> : null} {noSeSabe}
      </>
    );
  }
  const sinSeries = matrizDeLaSemana(semana, zonas).flatMap((f) => (f.total === 0 ? [f.nombre.toLowerCase()] : []));
  return [sinSeries.length === 0 ? 'Trabaja todos los grupos musculares.' : `${noSeSabe ? 'Sin series contadas' : 'Sin series en la semana'}: ${enumerarZonas(sinSeries)}.`, noSeSabe].filter(Boolean).join(' ');
}
