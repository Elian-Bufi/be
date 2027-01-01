'use client';

/**
 * Un mapa de puntos: cada cosa, un punto, con un valor a lo ancho y otro a lo alto. Sirve para encontrar entre muchas: se marca una
 * zona y quedan esas.
 * - **Arrastrar** marca una caja, que va saltando a valores redondos: lo que dice mientras se la mueve es lo que queda. Después se
 *   la corre entera, o se la agarra de un borde o de una esquina; tocar afuera la suelta.
 * - **Pasar por un punto** dice qué es; tocarlo lo abre. Con el dedo no se arrastra, porque la página tiene que poder correrse:
 *   la zona se escribe en los campos de abajo, que hacen lo mismo.
 * - **Lo que no entra en lo elegido** no desaparece: queda apenas marcado, y se sigue viendo contra qué se eligió.
 * - **Los nombres** van donde no tapan nada: primero los destacados y después los que están más solos.
 *
 * Su tamaño lo pone la hoja de estilos. Para el lector de pantalla es una imagen con una descripción: la lista de al lado dice lo
 * mismo, ordenada por lo que se mira.
 */
import { numero } from '@be/domain';
import { memo, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { arrastrar, cajaEntre, dentroDe, finDeLaRecta, lugarEn, masCercano, punteroPara, queSeAgarra, rotular, sobreLaRecta, valorEn, type Caja, type EnElDibujo, type Escala, type FinDeLaRecta, type Lado } from './cuentas-del-mapa';
import { useMedida } from './usar-medida';
import { conVariables } from './variables';

/** Un eje: hasta dónde llega y cómo va (`Escala`), y lo que se escribe en él. Conviene que sea siempre el mismo objeto. */
export interface EjeDelMapa extends Escala {
  readonly unidad: string;
  /** Los valores que se marcan, de menor a mayor. */
  readonly guias: readonly number[];
  /** A qué valor salta un borde de la caja. */
  readonly redondear: (valor: number) => number;
}
export interface PuntoDelMapa {
  readonly clave: string;
  readonly nombre: string;
  /** El nombre que entra al lado del punto. */
  readonly corto: string;
  /** Sus valores, en palabras: van en el globo, debajo del nombre. */
  readonly dice: string;
  readonly x: number;
  readonly y: number;
  /** Con borde, y primero para llevar su nombre. */
  readonly destacado: boolean;
  /** Si cumple con todo lo que se eligió fuera del mapa. La zona la mira el mapa. */
  readonly cumple: boolean;
}
/** Desde dónde y hasta dónde, en cada eje; `null`: sin ese límite. */
export interface Tramo {
  readonly desde: number | null;
  readonly hasta: number | null;
}
export interface Zona {
  readonly x: Tramo | null;
  readonly y: Tramo | null;
}
const enElTramo = (valor: number, t: Tramo | null): boolean => !t || ((t.desde === null || valor >= t.desde) && (t.hasta === null || valor <= t.hasta));

/** Lo que hay que moverse para que sea un arrastre y no un toque. */
const ES_ARRASTRE = 6;
/** A qué distancia se da por apuntado un punto: con el dedo, más. */
const A_MANO = { mouse: 13, dedo: 26 } as const;
/** Más cerca que esto del borde del dibujo, la caja no pone ese límite. */
const AL_BORDE = 3;
const RADIO = 4.5;
/** Con pocos a la vista, se nombran todos los que entren; con muchos, unos hitos. */
const HITOS = 15;
const POCOS = 36;

/**
 * Una recta punteada desde el cero: cuánto de `x` hay por cada uno de `y`, y qué quiere decir estar sobre ella. Solo es una recta
 * con los dos ejes desde cero y en escala de raíz: con otro eje no se dibuja.
 */
export interface LineaDelMapa {
  readonly porCada: number;
  readonly dice: string;
}

interface EnSuLugar extends EnElDibujo {
  readonly punto: PuntoDelMapa;
}
type Dibujado = EnSuLugar & { readonly entra: boolean };

export function Mapa({
  etiqueta,
  puntos,
  ejeX,
  ejeY,
  tono,
  linea = null,
  nota = null,
  zona,
  alMarcar,
  mirado,
  alMirar,
  alAbrir,
}: {
  /** Qué es, para quien no lo ve. */
  etiqueta: string;
  puntos: readonly PuntoDelMapa[];
  ejeX: EjeDelMapa;
  ejeY: EjeDelMapa;
  tono: string;
  linea?: LineaDelMapa | null;
  /** Unas palabras en el rincón de arriba a la izquierda, que queda vacío. */
  nota?: ReactNode;
  zona: Zona;
  alMarcar: (zona: Zona) => void;
  mirado: string | null;
  alMirar: (clave: string | null) => void;
  alAbrir: (clave: string) => void;
}) {
  const [ref, { ancho, alto, rem }] = useMedida<HTMLDivElement>(true);
  const limites = useMemo<Caja>(() => ({ x0: 2.75 * rem, y0: 0.625 * rem, x1: Math.max(2.75 * rem + 1, ancho - 0.625 * rem), y1: alto - 1.5 * rem }), [ancho, alto, rem]);
  const enX = (v: number): number => limites.x0 + lugarEn(v, ejeX) * (limites.x1 - limites.x0);
  const enY = (v: number): number => limites.y1 - lugarEn(v, ejeY) * (limites.y1 - limites.y0);
  const losPuntos = useMemo<readonly EnSuLugar[]>(
    () => puntos.map((punto) => ({ punto, x: limites.x0 + lugarEn(punto.x, ejeX) * (limites.x1 - limites.x0), y: limites.y1 - lugarEn(punto.y, ejeY) * (limites.y1 - limites.y0) })),
    [puntos, limites, ejeX, ejeY],
  );

  // Un límite en cero es un límite: en un eje que no empieza en cero no cae en el borde.
  const cajaDe = ({ x, y }: Zona): Caja | null => (x || y ? { x0: x?.desde != null ? enX(x.desde) : limites.x0, x1: x?.hasta != null ? enX(x.hasta) : limites.x1, y0: y?.hasta != null ? enY(y.hasta) : limites.y0, y1: y?.desde != null ? enY(y.desde) : limites.y1 } : null);
  /** La zona que se está arrastrando; hasta soltarla, la de afuera no cambia. */
  const [enMovimiento, setEnMovimiento] = useState<Zona | null>(null);
  const laCaja = cajaDe(zona);
  const [puntero, setPuntero] = useState('crosshair');
  const agarrado = useRef<{ readonly en: EnElDibujo; readonly caja: Caja | null; readonly lados: readonly Lado[] | null; seMovio: boolean } | null>(null);
  /** El navegador manda un clic al soltar: el que cierra un arrastre no abre ni suelta nada. */
  const recienArrastrado = useRef(false);

  const { x: enEjeX, y: enEjeY } = enMovimiento ?? zona;
  const dibujados = useMemo<readonly Dibujado[]>(() => losPuntos.map((p) => ({ ...p, entra: p.punto.cumple && enElTramo(p.punto.x, enEjeX) && enElTramo(p.punto.y, enEjeY) })), [losPuntos, enEjeX, enEjeY]);
  const seTocan = useMemo(() => dibujados.filter((p) => p.entra), [dibujados]);
  const deCeroYEnRaiz = !ejeX.desde && !ejeX.pareja && !ejeY.desde && !ejeY.pareja;
  const fin = useMemo(() => (linea && deCeroYEnRaiz ? finDeLaRecta(linea.porCada, ejeX.tope, ejeY.tope, limites) : null), [linea, deCeroYEnRaiz, ejeX.tope, ejeY.tope, limites]);
  /** Lo que ya está escrito: la nota del rincón y lo que dice la recta. */
  const ocupado = useMemo<readonly Caja[]>(
    () => [...(nota ? [{ x0: limites.x0, y0: 0, x1: limites.x0 + 11.5 * rem, y1: limites.y0 + 4 * rem }] : []), ...(linea && fin ? sobreLaRecta(fin, (linea.dice.length * 0.42 + 0.75) * rem, rem) : [])],
    [nota, linea, fin, limites, rem],
  );
  const nombres = useMemo(
    () =>
      ancho === 0 || enMovimiento
        ? []
        : rotular(
            seTocan.map((p) => ({ clave: p.punto.clave, texto: p.punto.corto, x: p.x, y: p.y, primero: p.punto.destacado })),
            {
              limites: { ...limites, y0: 0, x1: ancho },
              cuantos: seTocan.length <= POCOS ? POCOS : HITOS,
              letra: 0.6875 * rem,
              radio: RADIO,
              ocupado,
            },
          ),
    [seTocan, limites, ancho, rem, ocupado, enMovimiento],
  );

  /** De píxeles a valores. Un borde de la caja pegado al del dibujo no pone límite. */
  const zonaDe = ({ x0, x1, y0, y1 }: Caja): Zona => {
    const valor = (parte: number, de: number, a: number, eje: EjeDelMapa): number => eje.redondear(valorEn((parte - de) / (a - de), eje));
    const tramo = (desde: number | null, hasta: number | null): Tramo | null => (desde === null && hasta === null ? null : { desde, hasta });
    return {
      x: tramo(x0 <= limites.x0 + AL_BORDE ? null : valor(x0, limites.x0, limites.x1, ejeX), x1 >= limites.x1 - AL_BORDE ? null : valor(x1, limites.x0, limites.x1, ejeX)),
      y: tramo(y1 >= limites.y1 - AL_BORDE ? null : valor(y1, limites.y1, limites.y0, ejeY), y0 <= limites.y0 + AL_BORDE ? null : valor(y0, limites.y1, limites.y0, ejeY)),
    };
  };
  const donde = (e: { readonly clientX: number; readonly clientY: number }): EnElDibujo => {
    const caja = ref.current?.getBoundingClientRect();
    return { x: e.clientX - (caja?.left ?? 0), y: e.clientY - (caja?.top ?? 0) };
  };
  const alApretar = (e: PointerEvent) => {
    recienArrastrado.current = false;
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const p = donde(e);
    agarrado.current = { en: p, caja: laCaja, lados: laCaja ? queSeAgarra(laCaja, p) : null, seMovio: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const laZonaHasta = (a: NonNullable<typeof agarrado.current>, p: EnElDibujo): Zona => zonaDe(a.caja && a.lados ? arrastrar(a.caja, a.lados, p.x - a.en.x, p.y - a.en.y, limites) : cajaEntre(dentroDe(limites, a.en), dentroDe(limites, p)));
  const alMover = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const p = donde(e);
    const a = agarrado.current;
    if (!a) {
      const punto = masCercano(seTocan, p.x, p.y, A_MANO.mouse);
      if ((punto?.punto.clave ?? null) !== mirado) alMirar(punto?.punto.clave ?? null);
      return setPuntero(punto ? 'pointer' : punteroPara(laCaja ? queSeAgarra(laCaja, p) : null));
    }
    if (!a.seMovio && Math.hypot(p.x - a.en.x, p.y - a.en.y) < ES_ARRASTRE) return;
    if (!a.seMovio) alMirar(null);
    a.seMovio = true;
    setEnMovimiento(laZonaHasta(a, p));
  };
  const alSoltar = (e: PointerEvent) => {
    const a = agarrado.current;
    if (a?.seMovio) {
      recienArrastrado.current = true;
      // Vale donde se soltó, no lo último que se llegó a dibujar. Si el navegador lo cortó, no hay lugar: queda lo dibujado.
      const zonaFinal = e.type === 'pointercancel' ? enMovimiento : laZonaHasta(a, donde(e));
      if (zonaFinal) alMarcar(zonaFinal);
    }
    agarrado.current = null;
    setEnMovimiento(null);
  };
  const alTocar = (e: { readonly clientX: number; readonly clientY: number; readonly nativeEvent: MouseEvent }) => {
    if (recienArrastrado.current) return void (recienArrastrado.current = false);
    const p = donde(e);
    const conElDedo = 'pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'touch';
    const punto = masCercano(seTocan, p.x, p.y, conElDedo ? A_MANO.dedo : A_MANO.mouse);
    if (punto) return alAbrir(punto.punto.clave);
    if (laCaja && !queSeAgarra(laCaja, p)) alMarcar({ x: null, y: null });
  };

  const elMirado = mirado && !enMovimiento ? (losPuntos.find((p) => p.punto.clave === mirado) ?? null) : null;
  const caja = enMovimiento ? (cajaDe(enMovimiento) ?? limites) : laCaja;
  return (
    <div ref={ref} className="be-mapa" role="img" aria-label={etiqueta} data-tono={tono} style={conVariables({ '--desde': `${limites.x0}px`, '--arriba': `${limites.y0}px` })}>
      {ancho > 0 ? (
        <svg
          width={ancho}
          height={alto}
          viewBox={`0 0 ${ancho} ${alto}`}
          focusable="false"
          style={{ cursor: enMovimiento ? undefined : puntero }}
          onPointerDown={alApretar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
          onPointerLeave={() => (agarrado.current ? undefined : alMirar(null))}
          onClick={alTocar}
        >
          {/* Todo el dibujo recibe el mouse, no solo donde hay algo dibujado. */}
          <rect className="be-mapa__fondo" width={ancho} height={alto} />
          <Ejes limites={limites} ejeX={ejeX} ejeY={ejeY} dice={linea?.dice ?? null} fin={fin} />
          {caja ? <rect className="be-mapa__caja" x={caja.x0} y={caja.y0} width={caja.x1 - caja.x0} height={caja.y1 - caja.y0} rx={4} /> : null}
          <Puntos puntos={dibujados} />
          {enMovimiento ? null : (
            <g className="be-mapa__nombres" data-uno={elMirado ? '' : undefined}>
              {nombres.map((n) => (
                <text key={n.clave} x={n.x} y={n.y} textAnchor={n.ancla} dy="0.36em">
                  {n.texto}
                </text>
              ))}
            </g>
          )}
          {elMirado ? <circle className="be-mapa__mirado" cx={elMirado.x} cy={elMirado.y} r={RADIO + 3} /> : null}
        </svg>
      ) : null}
      {nota ? <p className="be-mapa__nota">{nota}</p> : null}
      {elMirado ? (
        <div className="be-mapa__globo" data-lado={ancho < 36 * rem ? 'en-el-medio' : elMirado.x > ancho * 0.58 ? 'izquierda' : 'derecha'} data-abajo={elMirado.y < 3.5 * rem ? '' : undefined} style={conVariables({ '--x': `${elMirado.x}px`, '--y': `${elMirado.y}px` })}>
          <strong>{elMirado.punto.nombre}</strong>
          <small>{elMirado.punto.dice}</small>
        </div>
      ) : null}
      {enMovimiento && caja ? (
        <div className="be-mapa__cuantos" style={conVariables({ '--x': `${(caja.x0 + caja.x1) / 2}px`, '--y': `${caja.y0}px` })}>
          {numero(seTocan.length)}
        </div>
      ) : null}
    </div>
  );
}

/** Las guías con sus valores y la recta punteada. No cambian al pasar por los puntos. */
const Ejes = memo(function Ejes({ limites: l, ejeX, ejeY, dice, fin }: { limites: Caja; ejeX: EjeDelMapa; ejeY: EjeDelMapa; dice: string | null; fin: FinDeLaRecta | null }) {
  const x = (v: number): number => l.x0 + lugarEn(v, ejeX) * (l.x1 - l.x0);
  const y = (v: number): number => l.y1 - lugarEn(v, ejeY) * (l.y1 - l.y0);
  const [ultimaX, ultimaY] = [ejeX.guias.at(-1), ejeY.guias.at(-1)];
  // La última lleva la unidad: termina en el borde o, si la guía queda lejos de él, con su número debajo de la guía.
  const finDeLaUltima = ultimaX === undefined ? l.x1 : Math.min(l.x1, x(ultimaX) + 12 + ejeX.unidad.length * 6);
  // En un mapa angosto no entran todos los números de abajo: se saltea el que tocaría al de su derecha.
  const conNumero = new Set<number>();
  let libreHasta = Infinity;
  for (const v of [...ejeX.guias].reverse()) {
    const ancho = v === ultimaX ? 58 : 26;
    const derecha = v === ultimaX ? finDeLaUltima : x(v) + ancho / 2;
    if (derecha > libreHasta) continue;
    conNumero.add(v);
    libreHasta = derecha - ancho;
  }
  return (
    <g className="be-mapa__ejes">
      {ejeX.guias.map((v) => (
        <g key={`x${v}`}>
          <path d={`M${x(v)},${l.y0}V${l.y1}`} />
          {conNumero.has(v) ? (
            <text x={v === ultimaX ? finDeLaUltima : x(v)} y={l.y1 + 16} textAnchor={v === ultimaX ? 'end' : v === (ejeX.desde ?? 0) ? 'start' : 'middle'}>
              {v === ultimaX ? `${numero(v)} ${ejeX.unidad}` : numero(v)}
            </text>
          ) : null}
        </g>
      ))}
      {ejeY.guias.map((v) => (
        <g key={`y${v}`}>
          <path d={`M${l.x0},${y(v)}H${l.x1}`} />
          <text x={l.x0 - 8} y={y(v)} dy="0.36em" textAnchor="end">
            {v === ultimaY ? `${numero(v)} ${ejeY.unidad}` : numero(v)}
          </text>
        </g>
      ))}
      {fin ? (
        <>
          <path className="be-mapa__linea" d={`M${l.x0},${l.y1}L${fin.x},${fin.y}`} />
          <text className="be-mapa__de-la-linea" textAnchor="end" transform={`translate(${fin.x},${fin.y}) rotate(${fin.giro})`} x={-10} y={-7}>
            {dice}
          </text>
        </>
      ) : null}
    </g>
  );
});

const Puntos = memo(function Puntos({ puntos }: { puntos: readonly Dibujado[] }) {
  return (
    <g className="be-mapa__puntos">
      {puntos.map((p) => (
        <circle key={p.punto.clave} cx={p.x} cy={p.y} r={RADIO} data-fuera={p.entra ? undefined : ''} data-destacado={p.punto.destacado && p.entra ? '' : undefined} />
      ))}
    </g>
  );
});
