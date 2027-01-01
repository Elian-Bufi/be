'use client';

/**
 * «Contárselo»: la explicación a pantalla completa, para mirarla de a dos. Una frase por vez, y cada una mueve el dibujo.
 * - **Un solo viaje.** El dibujo de adentro va pegado al órgano: en cada cuadro se pregunta dónde quedó y se lo dibuja justo encima,
 *   con ese tamaño. Cuando la cámara llega, está en su lugar. La vuelta es el mismo camino.
 * - **No corre solo.** Se pasa con los dos botones, con las flechas o tocando el dibujo. Un viaje a medias se corta y sigue desde ahí.
 * - **Lo que cambia es el ancho.** Los puntos van siempre a la misma velocidad y a la misma distancia: no son un dato.
 * - **Acá no va nada de lo que es para quien atiende:** ni lo que conviene no decir, ni las fuentes, ni las notas. Quedan en la
 *   pantalla de atrás.
 */
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Icono } from '../../../components/icono';
import { esElSegundoToque } from '../../../components/tocar-afuera';
import { useMedida } from '../piezas/usar-medida';
import { Ventana } from '../piezas/ventana';
import './contar.css';
import { traerElModulo, type AdondeVa, type CuerpoVivo, type EnPantalla } from './cuerpo';
import { UNIDAD_DEL_FILTRADO, type Escena, type Paso, type PorAdentro, type Vez } from './escenas';
import { cuando, ENTERO } from './lectura';

/** Cuál de los dos riñones se abre: visto de atrás, el de la izquierda de la pantalla, con la entrada hacia la columna. */
const LADO = 1;
/** El ancho que ocupa el número más grande, sobre el radio del aro. */
const ANCHO = 0.46;
/** De una fila de puntos a la otra, en píxeles. Siempre la misma. */
const FILA = 12;
/** Lo que mide el cuerpo, en metros. */
const DE_ALTO = 1.68;
/** Un viaje, en milésimas: el primero cruza todo el cuerpo. */
const VIAJE = { entero: 2400, organo: 2600, adentro: 2000 } as const;

const esAdentro = (m: Paso['muestra']): m is PorAdentro => typeof m === 'object';

export interface Lugares {
  /** El centro y el radio del aro. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** El riñón dibujado: su centro y su medio alto. */
  readonly organo: { readonly x: number; readonly y: number; readonly k: number };
}
/** Dónde va cada cosa en la escena. El aro deja lugar abajo para el nombre de la parte y, por lo tanto, también arriba. */
export function losLugares(w: number, h: number, rem: number): Lugares {
  const r = Math.max(40, Math.min(h / 2 - rem * 2.75, w * 0.455));
  return { x: w / 2, y: h / 2, r, organo: { x: w / 2 - r * 0.38, y: h / 2, k: r * 0.62 } };
}
/** Cuántos píxeles de ancho lleva cada mililitro: los mismos para las dos fechas y para el promedio. */
export const laEscala = (r: number, veces: readonly Vez[]): number => (r * ANCHO) / Math.max(...veces.flatMap((v) => [v.dibujo, v.habitual?.promedio ?? 0]));

const suave = (x: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** Cuánto se entró: 0 con el órgano como se ve desde afuera, 1 con el dibujo en su lugar. Sale de lo que mide el órgano en la pantalla. */
export const cuantoEntro = (alto: number, afuera: number, adentro: number): number => Math.max(0, Math.min(1, Math.log(alto / afuera) / Math.log(adentro / afuera)));

/** Cómo se llama la parte en la que se está: un lugar, o la fecha de lo que se ve. */
export const laParte = (p: Paso): string => (!esAdentro(p.muestra) ? 'En el cuerpo' : p.muestra.conNumero ? cuando(p.muestra.vez.fecha) : 'Por dentro');

/** Lo que muestra el dibujo en este paso, para quien no lo ve. */
export function loQueMuestra(escena: Escena, { muestra: m }: Paso): string {
  if (!esAdentro(m)) return `Encendido: ${escena.cuerpo.dicho}.`;
  if (!m.conNumero) return `${escena.nombre}.`;
  return [`${m.vez.informado} ${UNIDAD_DEL_FILTRADO}.`, m.conPromedio && m.vez.habitual ? `El promedio de ${m.vez.habitual.edades} es ${m.vez.habitual.promedio}.` : '', m.huella ? `La primera vez, el ${cuando(m.huella.fecha)}, ${m.huella.informado}.` : ''].filter(Boolean).join(' ');
}

/**
 * El aro de la técnica, con un trazo por frase: los que ya se dijeron, encendidos; el de ahora, más firme y con el punto en la punta.
 * Afuera, la corona de marcas.
 */
export function AroPorPartes({ partes, va }: { partes: number; va: number }) {
  const en = (v: number, r: number) => `${(Math.sin(v * 2 * Math.PI) * r).toFixed(3)} ${(-Math.cos(v * 2 * Math.PI) * r).toFixed(3)}`;
  const hueco = partes > 1 ? 0.006 : 0;
  const arco = (i: number) => {
    const [a, b] = [i / partes + hueco, (i + 1) / partes - hueco];
    return `M${en(a, 93)}A93 93 0 ${b - a > 0.5 ? 1 : 0} 1 ${en(b, 93)}`;
  };
  const marcas = Array.from({ length: 84 }, (_, i) => `M${en(i / 84, 100)}L${en(i / 84, i % 7 ? 102.6 : 105.6)}`).join('');
  return (
    <svg className="be-contar__aro" viewBox="-108 -108 216 216" aria-hidden="true">
      <path className="be-contar__marcas" d={marcas} />
      {Array.from({ length: partes }, (_, i) => (
        <g key={i} data-va={i < va ? 'dicho' : i === va ? 'ahora' : 'falta'}>
          <path d={arco(i)} />
          <path className="be-contar__trazo" d={arco(i)} pathLength={1} />
        </g>
      ))}
      <g className="be-contar__punto" style={{ transform: `rotate(${((va + 1) / partes - hueco) * 360}deg)` }}>
        <circle cy={-93} r={7} />
        <circle cy={-93} r={2.7} />
      </g>
    </svg>
  );
}

/** El riñón en línea, en unidades de su medio alto, con el centro de su caja en el cero y la entrada a la derecha. */
const RINON = 'M.5 -.2C.58 -.5 .5 -1 .08 -1C-.38 -1 -.54 -.46 -.54 0C-.54 .46 -.38 1 .08 1C.5 1 .58 .5 .5 .2C.47 .08 .3 .1 .3 0C.3 -.1 .47 -.08 .5 -.2Z';
/** La punta de arriba mira a la columna, como el del cuerpo. */
const INCLINADO = 8;
const PLIEGUES = 'M.37 -.34C.4 -.6 .3 -.8 .08 -.8C-.22 -.8 -.36 -.38 -.36 0C-.36 .38 -.22 .8 .08 .8C.3 .8 .4 .6 .37 .34M.2 -.14L.1 -.52M.12 -.06L-.13 -.3M.1 0L-.2 0M.12 .06L-.13 .3M.2 .14L.1 .52';

/** Se apaga hacia el borde de abajo del aro: el nombre de la parte queda limpio. */
const seApaga = (L: Lugares, desde: number): CSSProperties => ({ maskImage: `linear-gradient(transparent, black ${Math.max(0, L.y - L.r * 0.9)}px, black ${L.y + L.r * desde}px, transparent ${L.y + L.r}px)` });

/** Qué es cada línea: al costado del aro si hay lugar; si no, adentro, debajo de la corriente y hasta el borde de la pantalla. */
export const dondeLaMarca = (L: Lugares, w: number, tope: number, rem: number): { left: number; top: number; maxWidth: number } => {
  const alCostado = w / 2 - L.r > 272;
  const left = alCostado ? L.x + Math.max(L.r * 1.12, 88) : L.x;
  return { left, top: L.organo.y + tope / 2 + (alCostado ? 14 : 8), maxWidth: alCostado ? w - left - 16 : Math.min(w - left - 8, Math.max(L.r * 0.82, 11 * Math.min(rem * 0.875, w * 0.046))) };
};

/** Lo de adentro. Las medidas son las de la escena: la transformación que lo pega al órgano va en la caja que lo envuelve. */
export function ElDibujo({ muestra: m, veces, lugares: L, w, h, rem, corre }: { muestra: PorAdentro; veces: readonly Vez[]; lugares: Lugares; w: number; h: number; rem: number; corre: boolean }) {
  const s = laEscala(L.r, veces);
  const tope = Math.max(...veces.flatMap((v) => [v.dibujo, v.habitual?.promedio ?? 0])) * s;
  const { x, y, k } = L.organo;
  const ancho = m.vez.dibujo * s;
  const sale = x + k * 0.28;
  const largo = w - sale + 24;
  const corrida = (v: number): CSSProperties => ({ clipPath: `inset(${(tope - v * s) / 2}px ${corre ? 0 : largo}px ${(tope - v * s) / 2}px 0px)` });
  const caja: CSSProperties = { left: sale, top: y - tope / 2, width: largo, height: tope };
  // La que entra: baja al lado de la columna y dobla hacia el riñón. Se ve solo mientras se cuenta qué hace.
  const [baja, dobla, entra] = [L.x + L.r * 0.34, L.r * 0.34, y - k * 0.68];
  const filas = Math.max(1, Math.round(ancho / FILA));
  const lado = Math.floor(tope / 2 / FILA);
  const camino = (o: number) => `M${baja + o} 0V${entra - dobla}A${dobla + o} ${dobla + o} 0 0 1 ${baja - dobla} ${entra + o}H${x}`;
  const sobra = `M${x + k * 0.36} ${y + k * 0.1}C${x + k * 0.62} ${y + k * 0.5} ${x + k * 0.72} ${y + k * 0.8} ${x + k * 0.7} ${L.y + L.r}`;
  const promedio = m.vez.habitual;
  const mide = L.x + L.r * 0.16;
  return (
    <>
      <svg className="be-contar__entra" width={w} height={h} data-va={!m.conNumero && corre ? '' : undefined} style={seApaga(L, 0.72)}>
        <path className="be-contar__cauce" d={camino(0)} strokeWidth={ancho} />
        {Array.from({ length: filas }, (_, i) => (
          <path key={i} className="be-contar__gotas" d={camino(((i + 0.5) / filas - 0.5) * ancho)} strokeDashoffset={i % 2 ? -10 : 0} />
        ))}
        <path className="be-contar__hilo" d={sobra} />
        <path className="be-contar__gotas" d={sobra} />
      </svg>
      <div className="be-contar__huella" data-va={m.huella ? '' : undefined} style={{ ...caja, ...corrida((m.huella ?? m.vez).dibujo) }} />
      <div className="be-contar__corriente" style={{ ...caja, ...corrida(m.vez.dibujo) }}>
        {Array.from({ length: 2 * lado + 1 }, (_, i) => {
          const deCentro = (i - lado) * FILA;
          // Una fila se ve entera o no se ve: con menos ancho entran menos, y las que quedan no se apuran ni se apartan.
          return <i key={i} data-va={Math.abs(deCentro) + 3 <= ancho / 2 ? '' : undefined} style={{ top: tope / 2 + deCentro, backgroundPositionX: i % 2 ? 10 : 0 }} />;
        })}
      </div>
      {[-1, 1].map((z) => (
        <div key={z} className="be-contar__orilla" data-va={corre ? '' : undefined} style={{ left: sale, top: y, width: largo, transform: `translateY(${(z * ancho) / 2}px) scaleX(${corre ? 1 : 0})` }} />
      ))}
      {promedio
        ? [-1, 1].map((z) => <div key={z} className="be-contar__promedio" data-va={corre && m.conPromedio ? '' : undefined} style={{ left: sale + k * 0.3, top: y + (z * promedio.promedio * s) / 2, width: w - sale }} />)
        : null}
      <svg className="be-contar__organo" width={w} height={h}>
        <g transform={`translate(${x} ${y}) rotate(${INCLINADO}) scale(${k})`}>
          <path d={RINON} />
          <path className="be-contar__pliegues" d={PLIEGUES} />
        </g>
      </svg>
      <div className="be-contar__mide" data-va={corre && m.conNumero ? '' : undefined} style={{ left: mide, top: y - tope / 2, height: tope, transform: `scaleY(${ancho / tope})` }} />
      {corre && m.conNumero ? (
        <p key={m.vez.id} className="be-contar__numero" style={{ left: mide, bottom: h - (y - tope / 2 - 10), fontSize: Math.max(24, L.r * ((m.vez.informado ?? '').length > 3 ? 0.17 : 0.36)) }}>
          <strong>{m.vez.informado}</strong>
          <small>{UNIDAD_DEL_FILTRADO}</small>
        </p>
      ) : null}
      {corre && m.conPromedio ? (
        <ul className="be-contar__marca" style={dondeLaMarca(L, w, tope, rem)}>
          {promedio ? (
            <li data-que="promedio">
              Promedio de {promedio.edades}: {promedio.promedio}
            </li>
          ) : null}
          {m.huella ? (
            <li data-que="huella">
              {cuando(m.huella.fecha)}: {m.huella.informado}
            </li>
          ) : null}
        </ul>
      ) : null}
    </>
  );
}

export function Contar({ escena, pasos, veces, alCerrar }: { escena: Escena; pasos: readonly Paso[]; veces: readonly Vez[]; alCerrar: () => void }) {
  const id = useId();
  const [va, setVa] = useState(0);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const [llego, setLlego] = useState(false);
  const [medidor, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const lienzo = useRef<HTMLDivElement>(null);
  const dibujo = useRef<HTMLDivElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const vivo = useRef<CuerpoVivo | null>(null);
  const paso = pasos[va];
  const adentro = esAdentro(paso.muestra);
  const donde = esAdentro(paso.muestra) ? 'adentro' : paso.muestra;
  // Al salir, el dibujo se va como estaba.
  const ultimo = useRef<PorAdentro | null>(null);
  if (esAdentro(paso.muestra)) ultimo.current = paso.muestra;
  const loDeAdentro = ultimo.current ?? pasos.map((p) => p.muestra).find(esAdentro) ?? null;
  const lugares = losLugares(w, h, rem);
  const medidas = useRef(lugares);
  medidas.current = lugares;

  const pasar = useCallback((n: number) => setVa((v) => Math.max(0, Math.min(pasos.length - 1, v + n))), [pasos.length]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const n = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (!n) return;
      e.preventDefault();
      pasar(n);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [pasar]);

  /** El dibujo, encima del órgano: donde lo dejó la cámara en este cuadro y con ese tamaño. */
  const pegar = useCallback(() => {
    const [c, d, l] = [vivo.current, dibujo.current, lienzo.current];
    if (!c || !d || !l) return;
    const { organo } = medidas.current;
    const o = c.donde(escena.cuerpo.foco?.[0] ?? '', LADO);
    const entro = cuantoEntro(o.alto, (o.metros * l.clientHeight) / ((escena.cuerpo.alto ?? 1.8) * 1.04), organo.k * 2);
    const justo = suave(entro, 0.85, 1);
    const s = o.alto / (organo.k * 2) + (1 - o.alto / (organo.k * 2)) * justo;
    const [x, y] = [o.x + (organo.x - o.x) * justo, o.y + (organo.y - o.y) * justo];
    d.style.transform = `translate(${x - organo.x * s}px, ${y - organo.y * s}px) scale(${s})`;
    d.style.opacity = String(suave(entro, 0.35, 0.75));
    l.style.opacity = String(1 - suave(entro, 0.45, 1) * 0.9);
  }, [escena]);

  const adonde = useCallback(
    (a: 'entero' | 'organo' | 'adentro'): AdondeVa => {
      const { r, organo } = medidas.current;
      // De la cabeza a los pies, adentro del aro.
      if (a === 'entero') return { ...ENTERO, luz: escena.cuerpo.luz, alto: (DE_ALTO * (lienzo.current?.clientHeight ?? 0)) / (r * 1.84) };
      if (a === 'organo') return escena.cuerpo;
      const enPantalla: EnPantalla = { x: organo.x, y: organo.y, alto: organo.k * 2 };
      return { ...escena.cuerpo, lado: LADO, arriba: 0, enPantalla };
    },
    [escena],
  );
  useEffect(() => {
    const caja = lienzo.current;
    if (!caja) return;
    let sigue = true;
    traerElModulo()
      .then((m) => (sigue ? m.montar(caja, { alCortarse: () => setEstado('falla'), alDibujar: () => pegar() }) : null))
      .then(
        (c) => {
          if (!c) return;
          if (!sigue) return c.fuera();
          vivo.current = c;
          c.pon(adonde('entero'));
          setEstado('listo');
        },
        () => sigue && setEstado('falla'),
      );
    return () => {
      sigue = false;
      vivo.current?.fuera();
      vivo.current = null;
    };
  }, [adonde, escena, pegar]);

  const seVe = w > 0 && h > 0;
  const iba = useRef<string | null>(null);
  useEffect(() => {
    if (estado === 'falla') {
      setLlego(donde === 'adentro');
      return;
    }
    if (estado !== 'listo' || !seVe) return;
    // El mismo lugar con otra medida de pantalla: se acomoda, sin volver a viajar.
    if (iba.current === donde) return vivo.current?.pon(llego ? { ...adonde(donde), luz: [] } : adonde(donde));
    iba.current = donde;
    setLlego(false);
    vivo.current?.viajar(adonde(donde), VIAJE[donde], () => {
      if (donde !== 'adentro') return;
      setLlego(true);
      // El dibujo ya está en su lugar: los del cuerpo se apagan, y detrás queda solo el cuerpo.
      vivo.current?.pon({ ...adonde('adentro'), luz: [] });
    });
  }, [adonde, donde, estado, h, seVe, w]);

  const tocar = (e: MouseEvent<HTMLDivElement>) => {
    if (esElSegundoToque(e)) return;
    const c = e.currentTarget.getBoundingClientRect();
    pasar(e.clientX - c.left < c.width * 0.3 ? -1 : 1);
  };
  const esElUltimo = va === pasos.length - 1;
  return (
    <Ventana titulo={escena.nombre} className="be-contar" enfocar={siguiente} alCerrar={alCerrar}>
      <div className="be-contar__todo" data-donde={donde} data-estado={estado} data-llego={llego ? '' : undefined}>
        <div ref={medidor} className="be-contar__escena" role="img" aria-label={`${laParte(paso)}. ${loQueMuestra(escena, paso)}`} onClick={tocar}>
          <div ref={lienzo} className="be-contar__lienzo" style={seVe ? seApaga(lugares, 0.88) : undefined} />
          {seVe ? (
            <>
              <div className="be-contar__centro" style={{ left: lugares.x, top: lugares.y, width: lugares.r * 2.16 }}>
                <AroPorPartes partes={pasos.length} va={va} />
              </div>
              {loDeAdentro ? (
                <div ref={dibujo} className="be-contar__dibujo">
                  <ElDibujo muestra={loDeAdentro} veces={veces} lugares={lugares} w={w} h={h} rem={rem} corre={adentro && llego} />
                </div>
              ) : null}
              <p key={laParte(paso)} className="be-contar__parte" style={{ top: lugares.y + lugares.r * 1.03 + 6 }}>
                {laParte(paso)}
              </p>
            </>
          ) : null}
        </div>
        {estado === 'cargando' ? (
          <p className="be-contar__espera" role="status">
            Trayendo el cuerpo…
          </p>
        ) : null}
        <div className="be-contar__habla">
          <button type="button" className="be-redondo be-contar__boton" aria-label="Anterior" aria-disabled={va === 0} onClick={() => pasar(-1)}>
            <Icono nombre="izquierda" tamano={24} />
          </button>
          <div className="be-contar__frases">
            {/* Las demás guardan el lugar: la escena no cambia de alto entre una frase y otra. */}
            {pasos.map((p) => (
              <p key={p.dice} className="be-contar__lugar" aria-hidden="true">
                {p.dice}
              </p>
            ))}
            <p id={`${id}-frase`} className="be-contar__frase" aria-live="polite">
              <span key={va}>{paso.dice}</span>
            </p>
          </div>
          <button ref={siguiente} type="button" className="be-redondo be-contar__boton be-contar__boton--sigue" aria-label="Siguiente" aria-describedby={va === 0 ? `${id}-frase` : undefined} aria-disabled={esElUltimo} onClick={() => pasar(1)}>
            <Icono nombre="derecha" tamano={24} />
          </button>
        </div>
      </div>
    </Ventana>
  );
}
