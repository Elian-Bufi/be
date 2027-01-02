'use client';

/**
 * «Contárselo»: la explicación a pantalla completa, para mirarla de a dos. Una frase por vez, y cada una mueve el dibujo.
 * - **Un solo viaje.** Lo de adentro va pegado al órgano: en cada cuadro se pregunta dónde quedó y se lo pinta justo encima, con ese
 *   tamaño. Cuando la cámara llega, está en su lugar. La vuelta es el mismo camino.
 * - **No corre solo.** Se pasa con los dos botones, con las flechas o tocando el dibujo. Un viaje a medias se corta y sigue desde ahí.
 * - **Acá no va nada de lo que es para quien atiende:** ni lo que conviene no decir, ni las fuentes, ni las notas. Quedan en la
 *   pantalla de atrás.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { conComa } from '@be/domain/dist/clinica';
import { Icono } from '../../../components/icono';
import { esElSegundoToque } from '../../../components/tocar-afuera';
import { useMedida } from '../piezas/usar-medida';
import { Ventana } from '../piezas/ventana';
import { ALCANZA_AL_COSTADO, ANCHO, encaminar, enElAro, enLaVuelta, HASTA_LAS_MARCAS, laLente, losHuecos, losLugares, losTramos, PINTURAS, porDonde, suave, TARDA, type Colores, type Hueco, type Lugares, type Yendo } from './contar-dibujos';
import './contar.css';
import { traerElModulo, type AdondeVa, type CuerpoVivo } from './cuerpo';
import { UNIDAD_DEL_FILTRADO, type Escena, type EscenaDelCuerpo, type IdDeEscena, type Paso, type PorAdentro, type Vez } from './escenas';
import { cuando, ENTERO } from './lectura';

/** Un viaje, en milésimas. */
const VIAJE = 2400;
/** Cómo arranca: de la cabeza al muslo, para que lo encendido se vea. Sale del aro por abajo. */
const DE_CERCA: AdondeVa = { ...ENTERO, alto: 1.14, centro: 1.13 };
/** Qué cámara pide un paso: con la misma, no se viaja. */
export const laCamara = ({ cuerpo: c, dibujo }: Paso, entra: boolean): string => JSON.stringify([entra && !!dibujo, c.foco, c.alto, c.giro, c.arriba, c.centro]);
/** Cuánto se entró: 0 con el órgano como se ve desde afuera, 1 con el dibujo en su lugar. Sale de cuánto mide un metro en la pantalla. */
export const cuantoEntro = (ahora: number, afuera: number, adentro: number): number => Math.max(0, Math.min(1, Math.log(ahora / afuera) / Math.log(adentro / afuera)));

/** La otra fecha con la que se compara, mientras está dibujada: cuando lo que se dice es que falta medir, ya no está. */
const laOtra = (m: PorAdentro): Vez | null => (m.con.includes('falta') ? null : m.otra);
/** Lo que muestra el dibujo en este paso, para quien no lo ve. */
export function loQueMuestra(escena: Escena | EscenaDelCuerpo, { dibujo: m, cuerpo }: Paso): string {
  if (!m || !('id' in escena)) return cuerpo.luz.length ? `Encendido: ${cuerpo.dicho}.` : `${cuerpo.dicho}.`;
  const con = (x: (typeof m.con)[number]) => m.con.includes(x);
  const otra = laOtra(m);
  const dos = (texto: (v: Vez) => string) => [texto(m.vez), otra ? `La primera vez, el ${cuando(otra.fecha)}, ${otra.informado ?? (escena.id === 'oxigeno' ? conComa(otra.dibujo, 1) : otra.escrito)}.` : ''];
  if (!con('numero')) return `${escena.nombre}.`;
  const dice: Record<IdDeEscena, readonly string[]> = {
    filtro: [`${m.vez.informado} ${UNIDAD_DEL_FILTRADO}.`, `Creatinina: ${m.vez.escrito} ${escena.unidad}, el ${cuando(m.vez.fecha)}.`, con('promedio') && m.vez.habitual ? `El promedio de ${m.vez.habitual.edades} es ${m.vez.habitual.promedio}.` : '', dos(() => '')[1]],
    oxigeno: dos((v) => `${conComa(v.dibujo, 1)} ml de oxígeno en 100 ml de sangre. Hemoglobina: ${v.escrito} ${escena.unidad}.`),
    orden: [...dos((v) => `La orden es de ${v.escrito} ${escena.unidad}.`), 'La respuesta de la tiroides está sin medir.'],
    tendon: [`Abertura de ${m.vez.escrito} mm junto al hueso.`, con('corrida') ? `La punta, corrida ${m.vez.corrida} mm hacia adentro.` : ''],
  };
  return dice[escena.id].filter(Boolean).join(' ');
}

/**
 * El aro de la técnica, con un trazo por frase: los que ya se dijeron, encendidos; el de ahora, más firme y con el punto en la punta.
 * Se abre abajo, donde va el nombre de la parte, y donde lo cruza el dibujo: ni un trazo ni el punto caen nunca ahí.
 */
export function AroPorPartes({ partes, va, huecos, cruzado }: { partes: number; va: number; huecos: readonly Hueco[]; cruzado: boolean }) {
  const en = (v: number, r: number) => `${(Math.sin(v * 2 * Math.PI) * r).toFixed(3)} ${(-Math.cos(v * 2 * Math.PI) * r).toFixed(3)}`;
  const arco = (a: number, b: number) => `M${en(a, 96)}A96 96 0 ${b - a > 0.5 ? 1 : 0} 1 ${en(b, 96)}`;
  const tramos = losTramos(huecos);
  const aire = Math.min(0.006, 0.16 / partes);
  const trazo = (i: number) => {
    const [a, b] = [enLaVuelta(i / partes, tramos) + aire, enLaVuelta((i + 1) / partes, tramos) - aire];
    // El que pasa por un hueco se parte en dos.
    return tramos.flatMap(([d, h]) => (Math.min(b, h) - Math.max(a, d) > 1e-3 ? [arco(Math.max(a, d), Math.min(b, h))] : [])).join('');
  };
  const punta = enLaVuelta((va + 1) / partes, tramos) - aire;
  const dentro = (v: number, [a, b]: Hueco) => v > a && v < b;
  const marcas = (las: (v: number) => boolean) => Array.from({ length: 84 }, (_, i) => i / 84).filter(las).map((v, i) => `M${en(v, 100)}L${en(v, Math.round(v * 84) % 7 ? 102.6 : 105.6)}`).join('');
  const nombre = huecos.at(-1)!;
  const otros = huecos.slice(0, -1);
  return (
    <svg className="be-contar__aro" viewBox="-108 -108 216 216" aria-hidden="true">
      <path className="be-contar__marcas" d={marcas((v) => !huecos.some((h) => dentro(v, h)))} />
      {otros.length ? <path className="be-contar__marcas be-contar__puente" data-abierto={cruzado ? '' : undefined} d={marcas((v) => otros.some((h) => dentro(v, h)) && !dentro(v, nombre)) + otros.map(([a, b]) => arco(a, b)).join('')} /> : null}
      {Array.from({ length: partes }, (_, i) => (
        <g key={i} data-va={i < va ? 'dicho' : i === va ? 'ahora' : 'falta'}>
          <path d={trazo(i)} />
          <path className="be-contar__trazo" d={trazo(i)} pathLength={1} />
        </g>
      ))}
      <g className="be-contar__punto" style={{ transform: `rotate(${(punta * 360).toFixed(3)}deg)` }}>
        <circle cy={-96} r={6.4} />
        <circle cy={-96} r={2.5} />
      </g>
    </svg>
  );
}

/** Qué es cada línea: al costado del aro si hay lugar; si no, arriba. */
export const dondeLaReferencia = (L: Lugares, w: number, h: number, baja: number): { left: number; width: number; top?: number; bottom?: number } => {
  if (w >= ALCANZA_AL_COSTADO) {
    const left = L.x + L.r * 1.14;
    return { left, top: L.y + baja, width: w - left - 16 };
  }
  return { left: 16, bottom: h - (L.y - L.r * HASTA_LAS_MARCAS) + 4, width: w - 32 };
};

/** Lo que se lee sobre el dibujo: el número con su unidad, y qué es cada línea. Aparece recién cuando se llegó. */
export function LoEscrito({ id, unidad, muestra: m, lugares: L, w, h, veces }: { id: IdDeEscena; unidad: string; muestra: PorAdentro; lugares: Lugares; w: number; h: number; veces: readonly Vez[] }) {
  const con = (x: (typeof m.con)[number]) => m.con.includes(x);
  const numero = { filtro: m.vez.informado ?? '', oxigeno: conComa(m.vez.dibujo, 1), orden: m.vez.escrito, tendon: m.vez.escrito }[id];
  const suya = { filtro: UNIDAD_DEL_FILTRADO, oxigeno: 'ml de oxígeno en 100 ml de sangre', orden: unidad, tendon: unidad }[id];
  const lente = laLente(L, 1, veces);
  const letra = L.r * (id === 'filtro' ? (numero.length > 3 ? 0.17 : 0.36) : id === 'oxigeno' ? 0.27 : 0.3);
  const donde = {
    filtro: { left: L.x + L.r * 0.16, bottom: h - (L.y - (L.r * ANCHO) / 2 - 10) },
    oxigeno: { left: L.x - L.r * 0.66, width: L.r * 1.32, bottom: h - (L.y - L.r * 0.19), textAlign: 'center' as const },
    // Al lado de los puntos de la otra fecha, que van siempre a la misma distancia.
    orden: { left: L.x + Math.max(L.r * 0.44, L.r * 0.33 + 26), top: L.y - L.r * 0.1 },
    tendon: { left: lente.x + 16, top: L.y },
  }[id];
  const promedio = con('promedio') ? m.vez.habitual : null;
  const otra = laOtra(m);
  return (
    <>
      {con('numero') && (
        <p key={m.vez.id} className="be-contar__numero" data-de={id} style={{ ...donde, fontSize: Math.max(24, letra) }}>
          <strong>{numero}</strong>
          <small>{suya}</small>
          {/* El del dibujo sale de una cuenta: al lado va el que está en su papel. */}
          {id === 'oxigeno' ? (
            <small data-que="papel">
              Hemoglobina: {m.vez.escrito} {unidad}
            </small>
          ) : null}
        </p>
      )}
      {/* Lo que se estima, arriba; de dónde sale, abajo: el número de su papel, con su fecha. */}
      {id === 'filtro' && con('numero') ? (
        <p key={`papel-${m.vez.id}`} className="be-contar__numero" style={{ left: donde.left, top: L.y + (L.r * ANCHO) / 2 + 10 }}>
          <small>Creatinina</small>
          <small data-que="papel">
            {m.vez.escrito} {unidad}
          </small>
          <small>{cuando(m.vez.fecha)}</small>
        </p>
      ) : null}
      {id === 'tendon' && con('corrida') ? (
        <p className="be-contar__numero" style={{ left: lente.x - m.vez.corrida! * lente.mm, width: m.vez.corrida! * lente.mm, bottom: h - L.y + 8, textAlign: 'center', fontSize: Math.max(20, letra * 0.66) }}>
          <strong>{m.vez.corrida}</strong>
          <small>{unidad}</small>
        </p>
      ) : null}
      {id === 'orden' && con('vuelta') ? (
        <p className="be-contar__rotulo" style={{ left: L.x - L.r * 0.92, width: L.r * 0.52, top: L.y - L.r * 0.06 }}>
          Respuesta: sin medir
        </p>
      ) : null}
      {promedio || otra ? (
        <ul className="be-contar__marca" style={dondeLaReferencia(L, w, h, id === 'filtro' ? (L.r * ANCHO) / 2 + 14 : L.r * 0.3)}>
          {promedio ? (
            <li data-que="promedio">
              Promedio de {promedio.edades}: {promedio.promedio}
            </li>
          ) : null}
          {otra ? (
            <li data-que={id}>
              {cuando(otra.fecha)}: {{ filtro: otra.informado, oxigeno: conComa(otra.dibujo, 1), orden: otra.escrito, tendon: otra.escrito }[id]}
            </li>
          ) : null}
        </ul>
      ) : null}
    </>
  );
}

const losColores = (e: Element): Colores => {
  const s = getComputedStyle(e);
  const de = (n: string) => s.getPropertyValue(n).trim();
  const [linea, tenue] = [de('--be-linea-fuerte'), de('--tenue')];
  const claridad = (c: string) => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16);
  return { ahora: de('--ahora'), texto: de('--texto'), linea, borde: de('--be-borde-control'), superficie: de('--superficie'), loza: claridad(linea) > claridad(tenue) ? linea : tenue };
};
/** Una fecha no se parte en dos renglones. */
const sinPartir = (dice: string): string => dice.replace(/(\d{1,2}) ([a-z]{3,4}) (\d{4})/g, '$1\u00a0$2\u00a0$3');
const menosMovimiento = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** La hora de este cuadro: la misma para el cuerpo y para lo que va encima. */
const laHora = (): number => Number(document.timeline.currentTime ?? performance.now());

export function Contar({ alCerrar, ...queCuenta }: { escena: Escena | EscenaDelCuerpo; pasos: readonly Paso[]; veces: readonly Vez[]; alCerrar: () => void }) {
  const id = useId();
  // Lo que se cuenta no cambia mientras está abierto.
  const [{ escena, pasos, veces }] = useState(queCuenta);
  const [va, setVa] = useState(0);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'falla'>('cargando');
  const [llego, setLlego] = useState(false);
  const [medidor, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const lienzo = useRef<HTMLDivElement>(null);
  const encima = useRef<HTMLCanvasElement>(null);
  const siguiente = useRef<HTMLButtonElement>(null);
  const vivo = useRef<CuerpoVivo | null>(null);
  const paso = pasos[va];
  const cual = 'id' in escena ? escena.id : null;
  const pintura = cual && PINTURAS[cual];
  const pegada = pintura?.pegada;
  // Al salir, el dibujo se va como estaba.
  const ultimo = useRef<PorAdentro | null>(null);
  if (paso.dibujo) ultimo.current = paso.dibujo;
  const muestra = ultimo.current ?? pasos.find((p) => p.dibujo)?.dibujo ?? null;
  const seVe = w > 0 && h > 0;
  const lugares = losLugares(w, h, rem);
  const esta = !!paso.dibujo && llego;
  const quieren = pintura && muestra ? pintura.quiere(muestra, esta) : null;
  const ahora = useRef({ lugares, h, w, muestra, esta, quieren, sinCuerpo: false });
  ahora.current = { lugares, h, w, muestra, esta, quieren, sinCuerpo: estado === 'falla' };
  const valores = useRef(new Map<string, Yendo>());
  const memoria = useRef<Record<string, number>>({});
  const colores = useRef<Colores | null>(null);
  const viajando = useRef(false);
  const ensayando = useRef(false);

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

  /** Un cuadro de lo que va encima. El dibujo pegado a un órgano va donde la cámara lo dejó en este cuadro y con ese tamaño. */
  const pintar = useCallback(() => {
    const [l, e] = [encima.current, lienzo.current];
    const c = l?.getContext('2d');
    const { lugares: L, w: ancho, h: alto, muestra: m, quieren: q, sinCuerpo } = ahora.current;
    if (!l || !e || !c || !pintura || !m || !q || !ancho || ensayando.current) return;
    const px = l.width / ancho;
    const t = laHora();
    const cuerpo = sinCuerpo ? null : vivo.current;
    let [s, x, y, seNota] = [1, 0, 0, 1];
    if (pegada && cuerpo && e.clientWidth) {
      const o = cuerpo.donde(pegada.pieza, pegada.lado);
      const fin = pegada.lugar(L, o.metros);
      const afuera = (L.r * 1.88) / ((escena as Escena).cuerpo.alto ?? 1.78);
      const entro = cuantoEntro(o.porMetro, afuera, fin.porMetro);
      const justo = suave(entro, 0.85, 1);
      s = o.porMetro / fin.porMetro;
      s += (1 - s) * justo;
      x = o.x + (fin.x - o.x) * justo - fin.x * s;
      y = o.y + (fin.y - o.y) * justo - fin.y * s;
      seNota = suave(entro, 0.35, 0.75);
      e.style.opacity = String(1 - suave(entro, 0.45, 1) * 0.9);
    }
    // Sin el cuerpo, el dibujo aparece en su lugar y se va con su frase.
    l.style.opacity = String(pegada && !cuerpo ? Number(ahora.current.esta) : seNota);
    c.setTransform(px, 0, 0, px, 0, 0);
    c.clearRect(0, 0, ancho, alto);
    if (!seNota) return;
    c.transform(s, 0, 0, s, x, y);
    const v = Object.fromEntries([...valores.current].map(([k, yendo]) => [k, porDonde(yendo, t)]));
    colores.current ??= losColores(l);
    pintura.pinta({ c, w: ancho, L, t: menosMovimiento() ? 0 : t, col: colores.current, veces, m, memoria: memoria.current, donde: cuerpo ? (pieza) => cuerpo.donde(pieza) : null }, v);
  }, [escena, pegada, pintura, veces]);
  /**
   * La primera vez que se pinta cada clase de trazo, la placa de video arma con qué hacerlo, y ese cuadro tarda. Se pinta todo una vez
   * antes de empezar, tan tenue que no se ve: con opacidad cero el navegador no lo pinta y no serviría.
   */
  const ensayar = useCallback(async () => {
    const [l, c, cuerpo] = [encima.current, encima.current?.getContext('2d'), vivo.current];
    const { lugares: L, w: ancho } = ahora.current;
    if (!l || !c || !cuerpo || !pintura || !ancho) return;
    const cuadroQueViene = () => new Promise((sigue) => requestAnimationFrame(sigue));
    ensayando.current = true;
    l.style.opacity = '0.004';
    colores.current ??= losColores(l);
    const px = l.width / ancho;
    for (const m of pasos.flatMap((p) => p.dibujo ?? [])) {
      // En su lugar; a medio aparecer, y a medio irse con la cámara: cada una se pinta distinto.
      for (const [parte, s] of [[1, 1], [0.5, 1], [0.5, 0.63]]) {
        const v = Object.fromEntries(Object.entries(pintura.quiere(m, true)).map(([k, x]) => [k, x * parte]));
        c.setTransform(px * s, 0, 0, px * s, (1 - s) * 90.3, (1 - s) * 41.7);
        pintura.pinta({ c, w: ancho, L, t: 0, col: colores.current, veces, m, memoria: {}, donde: (pieza) => cuerpo.donde(pieza) }, v);
      }
      await cuadroQueViene();
    }
    await cuadroQueViene();
    ensayando.current = false;
  }, [pasos, pintura, veces]);
  useEffect(() => {
    const mirar = new MutationObserver(() => {
      colores.current = null;
      pintar();
    });
    mirar.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    return () => mirar.disconnect();
  }, [pintar]);

  const pide = quieren && JSON.stringify(quieren);
  useLayoutEffect(() => {
    if (!pide) return;
    encaminar(valores.current, JSON.parse(pide), laHora(), menosMovimiento());
    pintar();
    if (menosMovimiento()) return;
    // Mientras la cámara viaja, cada cuadro lo pinta ella. Al salir, se sigue hasta que todo llegó a donde iba.
    const desde = laHora();
    let cuadro = 0;
    const otro = () => {
      if (!esta && laHora() - desde > TARDA) return;
      if (!viajando.current) pintar();
      cuadro = requestAnimationFrame(otro);
    };
    cuadro = requestAnimationFrame(otro);
    return () => cancelAnimationFrame(cuadro);
  }, [esta, pide, pintar, w, h, muestra]);

  const adonde = useCallback(
    (p: Paso): AdondeVa => {
      const { lugares: L, h: alto } = ahora.current;
      if (!p.dibujo || !pegada) return enElAro(p.cuerpo, L, alto);
      const metros = vivo.current?.donde(pegada.pieza, pegada.lado).metros ?? 1;
      return { ...pegada.cuerpo, dicho: p.cuerpo.dicho, enPantalla: pegada.lugar(L, metros) };
    },
    [pegada],
  );
  useEffect(() => {
    const caja = lienzo.current;
    if (!caja) return;
    let sigue = true;
    traerElModulo()
      .then((m) => (sigue ? m.montar(caja, { alCortarse: () => setEstado('falla'), alDibujar: () => pintar() }) : null))
      .then(
        async (c) => {
          if (!c) return;
          if (!sigue) return c.fuera();
          vivo.current = c;
          const { lugares: L, h: alto } = ahora.current;
          const { luz, recorre } = pasos[0].cuerpo;
          // Lo que se va a encender de a poco arranca sin encender: se ve de dónde sale.
          c.pon(enElAro({ ...DE_CERCA, luz: recorre ? luz.filter((n) => n.startsWith('corazon')) : luz }, L, alto));
          c.preparar([...new Set(pasos.flatMap((p) => [...p.cuerpo.luz, ...(p.cuerpo.loza ?? []), ...(p.cuerpo.suave ?? [])]))]);
          await ensayar();
          if (sigue) setEstado('listo');
        },
        () => sigue && setEstado('falla'),
      );
    return () => {
      sigue = false;
      vivo.current?.fuera();
      vivo.current = null;
    };
  }, [ensayar, pasos, pintar]);

  const camara = laCamara(paso, !!pegada);
  const iba = useRef<string | null>(null);
  useEffect(() => {
    if (estado === 'falla') return setLlego(true);
    if (estado !== 'listo' || !seVe) return;
    const entra = !!paso.dibujo && !!pegada;
    const va = adonde(paso);
    // La misma cámara: cambia lo encendido, o se acomoda a otra medida de pantalla, sin volver a viajar. A medio viaje, lo sigue.
    const aca = `${camara} ${w}x${h}`;
    if (iba.current === aca && viajando.current) return vivo.current?.encender(va);
    if (iba.current?.startsWith(camara) && !viajando.current) {
      iba.current = aca;
      return vivo.current?.pon(entra ? { ...va, luz: [], loza: [] } : va);
    }
    iba.current = aca;
    setLlego(false);
    viajando.current = true;
    vivo.current?.viajar(va, VIAJE, () => {
      viajando.current = false;
      setLlego(true);
      // El dibujo ya está en su lugar: lo del cuerpo se apaga, y detrás queda solo el cuerpo.
      if (entra) vivo.current?.pon({ ...va, luz: [], loza: [] });
    });
  }, [adonde, camara, estado, h, paso, pegada, seVe, w]);

  const tocar = (e: MouseEvent<HTMLDivElement>) => {
    if (esElSegundoToque(e)) return;
    const c = e.currentTarget.getBoundingClientRect();
    pasar(e.clientX - c.left < c.width * 0.3 ? -1 : 1);
  };
  const esElUltimo = va === pasos.length - 1;
  const aumento = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const abajo = lugares.y + lugares.r;
  return (
    <Ventana titulo={escena.nombre} className="be-contar" enfocar={siguiente} alCerrar={alCerrar}>
      <div className="be-contar__todo" data-estado={estado} data-llego={llego ? '' : undefined}>
        <div ref={medidor} className="be-contar__escena" style={{ ['--be-aro' as string]: `${lugares.r}px` }} role="img" aria-label={`${paso.parte}. ${loQueMuestra(escena, paso)}`} onClick={tocar}>
          {/* Arriba el cuerpo se va antes del título, y abajo, antes del nombre de la parte. */}
          <div ref={lienzo} className="be-contar__lienzo" style={seVe ? { maskImage: `linear-gradient(transparent, black ${Math.max(28, lugares.y - lugares.r * 0.9)}px, black ${abajo - lugares.r * 0.2}px, transparent ${abajo - 16}px)` } : undefined} />
          {seVe ? (
            <>
              <div className="be-contar__centro" style={{ left: lugares.x, top: lugares.y, width: lugares.r * 2.16 }}>
                <AroPorPartes partes={pasos.length} va={va} huecos={losHuecos(lugares, rem, pintura?.cruza ?? null)} cruzado={esta} />
              </div>
              {pintura ? <canvas ref={encima} className="be-contar__dibujo" width={Math.round(w * aumento)} height={Math.round(h * aumento)} aria-hidden="true" /> : null}
              {/* Parte del ensayo: lo que se va a leer también tarda la primera vez. */}
              {cual && estado === 'cargando' ? (
                <div className="be-contar__ensayo" aria-hidden="true">
                  {pasos.map((p, i) => (p.dibujo ? <LoEscrito key={i} id={cual} unidad={(escena as Escena).unidad} muestra={p.dibujo} lugares={lugares} w={w} h={h} veces={veces} /> : null))}
                </div>
              ) : null}
              {cual && paso.dibujo && llego ? <LoEscrito id={cual} unidad={(escena as Escena).unidad} muestra={paso.dibujo} lugares={lugares} w={w} h={h} veces={veces} /> : null}
              <p key={paso.parte} className="be-contar__parte" style={{ top: abajo }}>
                {paso.parte}
              </p>
            </>
          ) : null}
          {estado === 'falla' && !paso.dibujo ? <p className="be-contar__espera">No pudimos mostrar el cuerpo en 3D. Lo demás se lee igual.</p> : null}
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
              <p key={p.dice} className="be-contar__lugar" data-aparte={p.aparte} aria-hidden="true">
                {sinPartir(p.dice)}
              </p>
            ))}
            <p id={`${id}-frase`} className="be-contar__frase" data-aparte={paso.aparte} aria-live="polite">
              <span key={va}>{sinPartir(paso.dice)}</span>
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
