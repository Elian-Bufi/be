'use client';

/**
 * Los dibujos de un día de comidas: todos los días posibles a la vez, el que se arma eligiendo y dos cara a cara.
 * - **Cada línea es un día posible,** una opción de cada comida, y sube con lo que va sumando. Un haz cerrado da casi las
 *   mismas calorías elija lo que elija; uno abierto deja mucha diferencia.
 * - **Se dibuja en un lienzo de 100 por 100** que se estira al lugar que haya, con los trazos siempre del mismo grosor. Los
 *   puntos, los números y los nombres son HTML puesto encima: no se deforman y crecen con el texto.
 * - Para el lector de pantalla estos dibujos no existen: quien los usa dice lo mismo con palabras (`diaEnPalabras`, las
 *   tablas de la comparación).
 */
import { iconoDelAlimento } from '@be/domain';
import { useId, useMemo, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { FotoDeLaReceta, type FotoDelPlato } from '../../piezas/foto';
import { sinAbrirConElPunto } from '../../piezas/nombre-largo';
import type { useMirar } from '../../piezas/usar-mirar';
import { useMedida } from '../../piezas/usar-medida';
import { conVariables } from '../../piezas/variables';
import { acomodar } from '../rotulos';
import {
  caminoDelDia,
  conSuUnidad,
  diasPosibles,
  enCorto,
  enEnteros,
  leFaltaUnDato,
  loElegido,
  MACROS,
  nutrientesDe,
  opcionElegida,
  rangoCortito,
  TONO,
  UNIDAD_DEL_NUTRIENTE,
  type CaminoDelDia,
  type ComidaLeida,
  type DiaLeido,
  type Elegidas,
  type Exactos,
  type Nutriente,
  type OpcionLeida,
  type QueSeMira,
  type Tono,
} from './lectura';

// ─── El lienzo ────────────────────────────────────────────────────────────────────────────────

const enElLienzo = (x: number): number => Math.round(x * 100) / 100;
const aLoAncho = (i: number, comidas: number): number => (comidas === 0 ? 0 : enElLienzo((i / comidas) * 100));
const aLoAlto = (v: number, tope: number): number => enElLienzo(100 - (v / tope) * 100);
const linea = (camino: readonly number[], tope: number): string => camino.map((v, i) => `${i === 0 ? 'M' : 'L'}${aLoAncho(i, camino.length - 1)},${aLoAlto(v, tope)}`).join('');

function Lienzo({ children }: { children: ReactNode }) {
  return (
    <svg className="be-lienzo" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Repartidas en varios trazos translúcidos: donde pasan más días se ve más intenso, y son pocos elementos aunque sean muchas líneas. */
const TRAZOS = 6;
function Haz({ dias, tope, tono }: { dias: readonly (readonly number[])[]; tope: number; tono: Tono }) {
  const trazos = useMemo(() => {
    const grupos = Array.from({ length: Math.min(TRAZOS, dias.length) }, (_, k) => dias.filter((_dia, i) => i % TRAZOS === k));
    return grupos.map((g) => g.map((d) => linea(d, tope)).join(''));
  }, [dias, tope]);
  return (
    <g className="be-haz" data-tono={tono} data-pocas={dias.length <= TRAZOS ? '' : undefined}>
      {trazos.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  );
}

const ultimo = (camino: readonly number[]): number => camino[camino.length - 1] ?? 0;

// ─── La tapa ──────────────────────────────────────────────────────────────────────────────────

/** Hasta dónde llega el dibujo de una tapa: el mismo para todas, para que se puedan mirar juntas. Si una lo pasa, usa el suyo. */
const LLEGA_HASTA = { kcal: 2800, gramos: 340 } as const;

/** Las calorías de un lado y los tres macronutrientes del otro, con sus números. Si la plantilla tiene varios días, arriba dice cuál es. */
export function HacesDeLaTapa({ dia, nombre = null }: { dia: DiaLeido; nombre?: string | null }) {
  const haces = useMemo(() => {
    const de = (n: Nutriente) => ({ n, dias: diasPosibles(dia, n), hasta: ultimo(caminoDelDia(dia, n)?.mas ?? [0]) });
    return { kcal: de('energyKcal'), macros: MACROS.map((m) => de(m.nutriente)) };
  }, [dia]);
  const comidas = dia.comidas.length;
  const topeDeKcal = Math.max(LLEGA_HASTA.kcal, haces.kcal.hasta);
  const topeDeGramos = Math.max(LLEGA_HASTA.gramos, ...haces.macros.map((h) => h.hasta));
  const verticales = Array.from({ length: comidas }, (_, i) => <path key={i} className="be-lienzo__comida" d={`M${aLoAncho(i + 1, comidas)},0V100`} />);
  return (
    <div className="be-haces" aria-hidden="true">
      {nombre ? <small className="be-tapa__que-dia">{nombre}</small> : null}
      <div>
        <Lienzo>
          {verticales}
          <Haz dias={haces.kcal.dias} tope={topeDeKcal} tono="kcal" />
        </Lienzo>
        <p>
          <b>{rangoCortito(dia.rango.energyKcal)}</b>
          <small>kcal</small>
        </p>
      </div>
      <div>
        <Lienzo>
          {verticales}
          {haces.macros.map((h) => (
            <Haz key={h.n} dias={h.dias} tope={topeDeGramos} tono={TONO[h.n]} />
          ))}
        </Lienzo>
        <p className="be-haces__macros">
          {MACROS.map((m) => (
            <span key={m.clave} data-tono={m.clave}>
              <b>{enEnteros(dia.promedio[m.nutriente])}</b>
              <small>{m.corto}</small>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/** Cómo se reparten las calorías entre los tres macronutrientes. Los gramos, con su nombre, están siempre al lado. */
export function BarraDeMacros({ partes }: { partes: readonly { readonly clave: Tono; readonly parte: number }[] }) {
  return (
    <span className="be-reparto" aria-hidden="true">
      {partes.map((p) => (
        <i key={p.clave} data-tono={p.clave} style={conVariables({ '--parte': p.parte })} />
      ))}
    </span>
  );
}

// ─── Un plato ─────────────────────────────────────────────────────────────────────────────────

/** Con qué se reconoce un plato: la foto de su receta, si nació de una; si no, los dos grupos de alimentos que más pesan. */
export function DibujoDelPlato({ opcion, foto = null, grande = false }: { opcion: Pick<OpcionLeida, 'grupos'>; foto?: FotoDelPlato | null; grande?: boolean }) {
  const dibujos = (
    <span className={`be-plato__dibujo${grande ? ' be-plato__dibujo--grande' : ''}`} aria-hidden="true">
      {(opcion.grupos.length > 0 ? opcion.grupos : [null]).map((g, i) => (
        <Icono key={i} nombre={iconoDelAlimento(g)} tamano={15} />
      ))}
    </span>
  );
  return foto ? <FotoDeLaReceta foto={foto} className={grande ? 'be-plato__foto--grande' : 'be-plato__foto'} siFalta={dibujos} /> : dibujos;
}

// ─── El día que se arma ───────────────────────────────────────────────────────────────────────

/** Lo que ocupa el rótulo de una línea, en rem: el número y, abajo, de cuánto a cuánto va. */
const ALTO_DEL_ROTULO = 2.75;

/**
 * Los días posibles de una plantilla y, encima, el que se está armando. De un solo nutriente se marca además el promedio;
 * con los tres juntos, cada uno va en su color y con su rótulo. Con el `objetivo` de una persona, la marca es esa y no el promedio.
 */
export function DibujoDelDia({ dia, mira, elegidas, objetivo = null }: { dia: DiaLeido; mira: QueSeMira; elegidas: Elegidas; objetivo?: Readonly<Record<Nutriente, number | null>> | null }) {
  const [ref, { rem, ventana }] = useMedida<HTMLDivElement>();
  const elegido = useMemo(() => loElegido(dia, elegidas), [dia, elegidas]);
  const lineas = useMemo(() => {
    const todas = nutrientesDe(mira).flatMap((n) => {
      const camino = caminoDelDia(dia, n);
      return camino ? [{ n, camino, dias: diasPosibles(dia, n) }] : [];
    });
    // De arriba abajo, como van a quedar los rótulos.
    return todas.sort((a, b) => ultimo(b.camino.promedio) - ultimo(a.camino.promedio));
  }, [dia, mira]);
  if (lineas.length === 0) return null;
  // Lo que ocupa: entero en una pantalla de notebook, con las comidas abajo; ni mínimo ni gigante en las demás.
  const alto = Math.round(Math.min(17 * rem, Math.max(11 * rem, ventana * 0.34)));
  const comidas = dia.comidas.length;
  const una = lineas.length === 1 ? lineas[0] : null;
  const suObjetivo = una ? (objetivo?.[una.n] ?? null) : null;
  const marca = una ? (suObjetivo === null ? { en: ultimo(una.camino.promedio), dice: `el promedio, ${enEnteros(dia.promedio[una.n])}` } : { en: suObjetivo, dice: `objetivo ${enEnteros(String(suObjetivo))}` }) : null;
  const tope = Math.max(1, marca?.en ?? 0, ...lineas.map((l) => ultimo(l.camino.mas))) * 1.04;
  const altoDelRotulo = ALTO_DEL_ROTULO * rem;
  const caminos = lineas.map((l) => elegido.camino[l.n] ?? l.camino.promedio);
  const rotulos = acomodar(
    caminos.map((c) => (aLoAlto(ultimo(c), tope) / 100) * alto - altoDelRotulo * 0.36),
    caminos.map(() => altoDelRotulo),
    alto + altoDelRotulo * 0.5,
  );
  return (
    <div className="be-dia" aria-hidden="true">
      <div ref={ref} className="be-dia__dibujo" style={{ height: alto }}>
        <Lienzo>
          {dia.comidas.map((c, i) => (
            <path key={c.clave} className="be-lienzo__comida" d={`M${aLoAncho(i + 1, comidas)},${aLoAlto(Math.max(...caminos.map((x) => x[i + 1])), tope)}V100`} />
          ))}
          {marca ? <path className="be-lienzo__marca" d={`M0,${aLoAlto(marca.en, tope)}H100`} /> : null}
          {lineas.map((l) => (
            <Haz key={l.n} dias={l.dias} tope={tope} tono={TONO[l.n]} />
          ))}
          {lineas.map((l, i) => (
            <path key={l.n} className="be-lienzo__linea" data-tono={una ? 'a' : TONO[l.n]} d={linea(caminos[i], tope)} />
          ))}
        </Lienzo>
        {lineas.flatMap((l, i) => caminos[i].slice(1).map((v, j) => <Punto key={`${l.n}-${j}`} x={aLoAncho(j + 1, comidas)} y={aLoAlto(v, tope)} tono={una ? 'a' : TONO[l.n]} />))}
        {marca ? (
          <span className="be-dia__marca" style={{ top: `${aLoAlto(marca.en, tope)}%` }}>
            {marca.dice}
          </span>
        ) : null}
        {lineas.map((l, i) => (
          <span key={l.n} className="be-dia__final" data-tono={una ? 'a' : TONO[l.n]} style={{ top: rotulos[i] }}>
            <strong>{una && l.n === 'energyKcal' ? enEnteros(elegido.total[l.n]) : conSuUnidad(elegido.total[l.n], l.n)}</strong>
            <small>
              {una ? '' : `${MACROS.find((m) => m.nutriente === l.n)?.corto} `}
              {rangoCortito(dia.rango[l.n])}
              {una ? <span className="be-dia__unidad">{UNIDAD_DEL_NUTRIENTE[l.n]}</span> : null}
            </small>
          </span>
        ))}
      </div>
      <NombresDeLasComidas comidas={dia.comidas} />
    </div>
  );
}

const Punto = ({ x, y, tono }: { x: number; y: number; tono: Tono }) => <i className="be-punto" data-tono={tono} style={{ left: `${x}%`, top: `${y}%` }} />;

/** Debajo de cada tramo del dibujo. Donde no entran, van cortados siempre igual: «des.», «alm.», «mer.», «cena». */
function NombresDeLasComidas({ comidas }: { comidas: readonly { readonly clave: string; readonly nombre: string }[] }) {
  return (
    <ol className="be-dia__comidas">
      {comidas.map((c) => (
        <li key={c.clave}>
          <span className="be-dia__entero">{c.nombre.toLowerCase()}</span>
          <span className="be-dia__corto">{enCorto(c.nombre)}</span>
        </li>
      ))}
    </ol>
  );
}

/** «12 P 36 C 1 G»: los tres macronutrientes en un renglón apretado, cada uno con su letra. */
export function ConLetras({ de }: { de: (nutriente: (typeof MACROS)[number]['nutriente']) => string | null }) {
  return (
    <span className="be-plato__letras">
      {MACROS.map((m) => (
        <span key={m.clave}>
          <b>{enEnteros(de(m.nutriente)) ?? '—'}</b> <span aria-hidden="true">{m.letra}</span>
          <span className="visualmente-oculto">gramos de {m.nombre.toLowerCase()}, </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Lo que pone una opción de lo que se está mirando: de los tres macros van los tres, cada uno con su marca de color. Al lado
 * de otra, donde el color ya dice de cuál es, van con su letra. Si no se puede contar porque falta un dato, lo dice.
 */
export function LoQueAporta({ opcion, mira, conLetras = false }: { opcion: Pick<OpcionLeida, 'total'>; mira: QueSeMira; conLetras?: boolean }) {
  const cuales = nutrientesDe(mira);
  const [n] = cuales;
  if (cuales.every((x) => opcion.total[x].exacto === null)) return cuales.some((x) => leFaltaUnDato(opcion, x)) ? <small className="be-plato__sin-dato">sin dato</small> : null;
  if (mira === 'macros' && conLetras) return <ConLetras de={(nutriente) => opcion.total[nutriente].exacto} />;
  if (mira === 'macros') {
    return (
      <span className="be-plato__macros">
        {MACROS.map((m) => (
          <span key={m.clave} data-tono={m.clave}>
            <span className="visualmente-oculto">{m.nombre}: </span>
            {conSuUnidad(opcion.total[m.nutriente].exacto, m.nutriente)}
          </span>
        ))}
      </span>
    );
  }
  return <b className="be-plato__cuanto">{mira === 'kcal' ? enEnteros(opcion.total[n].exacto) : conSuUnidad(opcion.total[n].exacto, n)}</b>;
}

/** Las comidas del día, en columnas, con sus opciones para elegir. Son botones de opción de verdad: se recorren con las flechas. */
export function OpcionesDelDia({ dia, mira, elegidas, foto, grandes = false, alElegir }: { dia: DiaLeido; mira: QueSeMira; elegidas: Elegidas; foto: (o: OpcionLeida) => FotoDelPlato | null; grandes?: boolean; alElegir: (comida: string, opcion: string) => void }) {
  const id = useId();
  return (
    <div className="be-comidas" data-cuantas={dia.comidas.length}>
      {dia.comidas.map((c) => {
        const elegida = opcionElegida(c, elegidas);
        return (
          <fieldset key={c.clave} className="be-comida">
            <legend>
              {c.nombre}
              {c.deIntercambio ? <small> en porciones de intercambio</small> : null}
            </legend>
            {c.opciones.length === 0 ? <p className="be-nota">Todavía sin opciones.</p> : null}
            {c.opciones.map((o) => (
              <label key={o.clave} className="be-plato">
                <input type="radio" name={`${id}-${c.clave}`} checked={o.clave === elegida?.clave} onChange={() => alElegir(c.clave, o.clave)} />
                <DibujoDelPlato opcion={o} foto={foto(o)} grande={grandes} />
                <span className="be-plato__nombre">{o.nombre}</span>
                <LoQueAporta opcion={o} mira={mira} />
              </label>
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}

// ─── Dos días ─────────────────────────────────────────────────────────────────────────────────

export interface LineaDelPanel {
  readonly clave: string;
  readonly tono: Tono;
  /** De cuál es, en corto: «v. 4». */
  readonly quien?: string;
  /** «prot.», si en el mismo panel hay más de un nutriente. */
  readonly que?: string;
  readonly camino: CaminoDelDia;
  /** «1.874», «1.397 a 2.374» y «kcal». */
  readonly total: string;
  readonly rango: string;
  readonly unidad: string;
}
export interface PanelDeDias {
  readonly clave: string;
  /** Sin título (un solo panel), los números van al final de cada línea. */
  readonly titulo: string | null;
  readonly lineas: readonly LineaDelPanel[];
  /** El objetivo de la persona, si hay una: una línea punteada. */
  readonly objetivo: { readonly valor: number; readonly dice: string } | null;
}
export interface UnaComida {
  readonly clave: string;
  readonly nombre: string;
}
type Mirar = ReturnType<typeof useMirar>;

/** Cada día como una banda, de lo menos a lo más que puede dar, con su promedio. Todos los paneles comparten la escala. */
export function PanelesDeDias({ comidas, paneles, mirar }: { comidas: readonly UnaComida[]; paneles: readonly PanelDeDias[]; mirar: Mirar }) {
  const [ref, { rem }] = useMedida<HTMLDivElement>();
  const tope = Math.max(1, ...paneles.flatMap((p) => [p.objetivo?.valor ?? 0, ...p.lineas.map((l) => ultimo(l.camino.mas))])) * 1.05;
  const alto = (paneles.length === 1 ? 19 : 14) * rem;
  return (
    <div ref={ref} className="be-paneles" data-cuantos={paneles.length}>
      {paneles.map((p, i) => (
        <Panel key={p.clave} comidas={comidas} panel={p} tope={tope} alto={alto} rem={rem} mirar={mirar} conTeclado={i === 0} />
      ))}
    </div>
  );
}

function Panel({ comidas, panel, tope, alto, rem, mirar, conTeclado }: { comidas: readonly UnaComida[]; panel: PanelDeDias; tope: number; alto: number; rem: number; mirar: Mirar; conTeclado: boolean }) {
  const { titulo, objetivo } = panel;
  const lineas = [...panel.lineas].sort((a, b) => ultimo(b.camino.promedio) - ultimo(a.camino.promedio));
  const altoDelRotulo = ALTO_DEL_ROTULO * rem;
  const rotulos = acomodar(
    lineas.map((l) => (aLoAlto(ultimo(l.camino.promedio), tope) / 100) * alto - altoDelRotulo * 0.36),
    lineas.map(() => altoDelRotulo),
    alto + altoDelRotulo * 0.5,
  );
  return (
    <div className="be-panel" data-solo={titulo === null ? '' : undefined}>
      {titulo === null ? null : (
        <div className="be-panel__cabeza" aria-hidden="true">
          <strong>{titulo}</strong>
          {panel.lineas.map((l) => (
            <span key={l.clave} data-tono={l.tono}>
              <b>{l.total}</b> <small>{l.que ?? `${l.rango} ${l.unidad}`}</small>
            </span>
          ))}
        </div>
      )}
      <div className="be-dia__dibujo" style={{ height: alto }}>
        <Lienzo>
          {comidas.map((c, i) => (
            <path key={c.clave} className="be-lienzo__comida" d={`M${aLoAncho(i + 1, comidas.length)},0V100`} />
          ))}
          {lineas.map((l) => (
            <path key={l.clave} className="be-lienzo__banda" data-tono={l.tono} d={`${linea(l.camino.mas, tope)}${[...l.camino.menos].reverse().map((v, i) => `L${aLoAncho(l.camino.menos.length - 1 - i, l.camino.menos.length - 1)},${aLoAlto(v, tope)}`).join('')}Z`} />
          ))}
          {objetivo ? <path className="be-lienzo__marca" d={`M0,${aLoAlto(objetivo.valor, tope)}H100`} /> : null}
          {lineas.map((l) => (
            <path key={l.clave} className="be-lienzo__linea" data-tono={l.tono} d={linea(l.camino.promedio, tope)} />
          ))}
        </Lienzo>
        {lineas.flatMap((l) => l.camino.promedio.slice(1).map((v, j) => <Punto key={`${l.clave}-${j}`} x={aLoAncho(j + 1, comidas.length)} y={aLoAlto(v, tope)} tono={l.tono} />))}
        {objetivo ? (
          <span className="be-dia__marca" aria-hidden="true" style={{ top: `${aLoAlto(objetivo.valor, tope)}%` }}>
            su objetivo, {objetivo.dice}
          </span>
        ) : null}
        {titulo === null
          ? lineas.map((l, i) => (
              <span key={l.clave} className="be-dia__final" data-tono={l.tono} aria-hidden="true" style={{ top: rotulos[i] }}>
                <strong>
                  {l.total}
                  {l.quien ? <span className="be-dia__quien">{l.quien}</span> : null}
                </strong>
                <small>
                  {l.rango}
                  <span className="be-dia__unidad">{l.unidad}</span>
                </small>
              </span>
            ))
          : null}
        <Franjas comidas={comidas} mirar={mirar} conTeclado={conTeclado} />
      </div>
      <div aria-hidden="true">
        <NombresDeLasComidas comidas={comidas} />
      </div>
    </div>
  );
}

/** Un botón invisible sobre cada comida del dibujo. Con el teclado se llega a los del primer panel: los demás hacen lo mismo. */
function Franjas({ comidas, mirar, conTeclado }: { comidas: readonly UnaComida[]; mirar: Mirar; conTeclado: boolean }) {
  return (
    <div className="be-franjas" aria-hidden={conTeclado ? undefined : true}>
      {comidas.map((c) => (
        <button key={c.clave} {...mirar.tocar(c.clave)} tabIndex={conTeclado ? undefined : -1}>
          <span className="visualmente-oculto">Ver los platos de {c.nombre.toLowerCase()}</span>
        </button>
      ))}
    </div>
  );
}

export interface PanelDeDiferencias {
  readonly clave: string;
  readonly titulo: string | null;
  /** «+705 kcal», la del día entero. */
  readonly total: string;
  readonly tono: Tono;
  /** Una por comida. */
  readonly barras: readonly { readonly clave: string; readonly nombre: string; readonly valor: number; readonly dice: string }[];
}

/** Cuánto más o menos da la segunda en cada comida, a los lados del cero. */
export function PanelesDeDiferencias({ comidas, paneles, mirar }: { comidas: readonly UnaComida[]; paneles: readonly PanelDeDiferencias[]; mirar: Mirar }) {
  const valores = paneles.flatMap((p) => p.barras.map((b) => b.valor));
  const [arriba, abajo] = [Math.max(0, ...valores), Math.min(0, ...valores)];
  const total = arriba - abajo || 1;
  return (
    <div className="be-paneles" data-cuantos={paneles.length}>
      {paneles.map((p, i) => (
        <div key={p.clave} className="be-panel">
          <div className="be-panel__cabeza" aria-hidden="true">
            {p.titulo === null ? null : <strong>{p.titulo}</strong>}
            <span data-tono={p.tono}>
              <b>{p.total}</b> <small>en el día, en promedio</small>
            </span>
          </div>
          <div className="be-diferencias" style={conVariables({ '--cero': arriba / total, '--barras': p.barras.length })}>
            {p.barras.map((b) => (
              <span key={b.clave} className="be-diferencia" data-tono={p.tono} data-menos={b.valor < 0 ? '' : undefined} aria-hidden="true" style={conVariables({ '--parte': Math.abs(b.valor) / total })}>
                <i className="be-en-punta" data-hacia={b.valor < 0 ? 'abajo' : undefined} />
                <b>{b.dice}</b>
              </span>
            ))}
            <Franjas comidas={comidas} mirar={mirar} conTeclado={i === 0} />
          </div>
          <div aria-hidden="true">
            <NombresDeLasComidas comidas={p.barras} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** De cuánto a cuánto va cada lado, con su promedio, en la misma recta. */
export function DosTramos({ a, b, tope }: { a: { readonly min: number; readonly max: number; readonly promedio: number } | null; b: { readonly min: number; readonly max: number; readonly promedio: number } | null; tope: number }) {
  const uno = (t: typeof a, tono: 'a' | 'b') =>
    t ? (
      <span className="be-tramo" data-tono={tono} style={conVariables({ '--desde': t.min / tope, '--ancho': (t.max - t.min) / tope, '--promedio': t.promedio / tope })}>
        <i />
        <b />
      </span>
    ) : (
      <span className="be-tramo" />
    );
  return (
    <span className="be-tramos__dibujo" aria-hidden="true">
      {uno(a, 'a')}
      {uno(b, 'b')}
    </span>
  );
}

/** Una comida con sus platos de un lado: el primero, o todos si se la está mirando. */
export function PlatosDeUnLado({ nombre, tono, comidas, mirada, mira, tope, foto }: { nombre: string; tono: 'a' | 'b'; comidas: readonly { readonly clave: string; readonly nombre: string; readonly comida: ComidaLeida | null }[]; mirada: string | null; mira: QueSeMira; tope: number; foto: (o: OpcionLeida) => FotoDelPlato | null }) {
  const [n] = nutrientesDe(mira);
  const seVen = mirada === null ? comidas : comidas.filter((c) => c.clave === mirada);
  return (
    <section className="be-platos" data-tono={tono}>
      <h4>{sinAbrirConElPunto(nombre)}</h4>
      <ul>
        {seVen.flatMap((c) => {
          if (!c.comida || c.comida.opciones.length === 0) {
            return [
              <li key={c.clave} className="be-platos__falta">
                <small>{c.nombre}</small> {c.comida ? 'Sin opciones' : 'No la tiene'}
              </li>,
            ];
          }
          const opciones = mirada === null ? c.comida.opciones.slice(0, 1) : c.comida.opciones;
          const resto = c.comida.opciones.length - opciones.length;
          return opciones.map((o) => (
            <li key={o.clave} className="be-platos__plato">
              <DibujoDelPlato opcion={o} foto={foto(o)} grande />
              <span>
                <small>
                  {c.nombre}
                  {resto > 0 ? <span className="visualmente-oculto">, uno de {c.comida!.opciones.length}</span> : null}
                </small>
                {o.nombre}
                {/* Con los tres macros no hay una sola barra que dibujar: van con su número. */}
                {o.total[n].exacto === null || mira === 'macros' ? null : <i style={conVariables({ '--parte': Number(o.total[n].exacto) / tope })} />}
              </span>
              <LoQueAporta opcion={o} mira={mira} conLetras />
            </li>
          ));
        })}
      </ul>
    </section>
  );
}

/** Los tres macronutrientes de un total, con su marca de color y su nombre. */
export function TresMacros({ total }: { total: Exactos }) {
  return (
    <>
      {MACROS.map((m) => (
        <span key={m.clave} className="be-con-marca" data-tono={m.clave}>
          {conSuUnidad(total[m.nutriente], m.nutriente)} {m.nombre.toLowerCase()}
        </span>
      ))}
    </>
  );
}
