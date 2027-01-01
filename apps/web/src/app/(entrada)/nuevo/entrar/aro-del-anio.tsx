'use client';

/**
 * Un año alrededor del logo, con hoy arriba: cada línea es un día con comidas registradas (más larga, más calorías), cada punto
 * una sesión, y la línea de afuera es el peso, con un rombo en cada toma. Es el año de una persona inventada
 * (`anio-de-muestra.ts`) y se recorre con el puntero o con las flechas: lo que hubo ese día se escribe en la esquina más
 * cercana, nunca encima del logo. Con el dedo alcanza con tocarlo, y el día queda hasta tocar otra cosa.
 *
 * El logo es de cristal y tiene volumen (`cristal.ts`): se mece solo, sigue al puntero y mira hacia el día elegido.
 */
import { usePathname } from 'next/navigation';
import { memo, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import isotipo from '../../../../marca/isotipo-640.png';
import { avanzar, llego, SIGUE, VUELVE, type Aguja } from './aguja';
import { COMIDAS, SESIONES, TOMAS } from './anio-de-muestra';
import type { Cristal } from './cristal';

const HOY = COMIDAS.length - 1;
/** Los grados entre hoy y hace un año: el tiempo no se cierra sobre sí mismo. */
const HUECO = 14;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const grados = (d: number) => HUECO + (d / HOY) * (360 - HUECO);
const en = (g: number, radio: number): [number, number] => {
  const a = ((g - 90) * Math.PI) / 180;
  return [500 + Math.cos(a) * radio, 500 + Math.sin(a) * radio].map((v) => Math.round(v * 10) / 10) as [number, number];
};
const punto = (d: number, radio: number) => en(grados(d), radio).join(' ');
/** El peso, del más bajo del año (adentro) al más alto (afuera). */
const PESOS = TOMAS.map(([, kg]) => kg);
const [MENOS, MAS] = [Math.min(...PESOS), Math.max(...PESOS)];
const radioDelPeso = (kg: number) => 398 + ((kg - MENOS) / (MAS - MENOS)) * 44;
/** Entre una toma y la otra, derecho: no se inventa lo que no se midió. */
const LINEA_DEL_PESO = TOMAS.slice(1).reduce(
  (linea, [hasta, kg], i) => {
    const [desde, antes] = TOMAS[i]!;
    for (let d = desde + 2; d < hasta; d += 2) linea += 'L' + punto(d, radioDelPeso(antes + ((kg - antes) * (d - desde)) / (hasta - desde)));
    return linea + 'L' + punto(hasta, radioDelPeso(kg));
  },
  'M' + punto(TOMAS[0]![0], radioDelPeso(TOMAS[0]![1])),
);
const [PRIMERA, ULTIMA] = [TOMAS[0]![0], TOMAS[TOMAS.length - 1]![0]];
const BANDA_DEL_PESO = `${LINEA_DEL_PESO}L${punto(ULTIMA, 384)}A384 384 0 1 0 ${punto(PRIMERA, 384)}Z`;
const miles = (n: number) => n.toLocaleString('es-AR');

const SESION_DE = new Map(SESIONES.map(([d, , hecha]) => [d, hecha]));
const TOMA_DE = new Map(TOMAS);
/** El día que está en ese lugar del aro; en el hueco de arriba, el que quede más cerca. */
const diaEn = (g: number) => (g < HUECO ? (g < HUECO / 2 ? HOY : 0) : Math.round(((g - HUECO) / (360 - HUECO)) * HOY));

type Renglon = readonly [area: 'nutricion' | 'a-medias' | 'entrenamiento' | 'antropometria', texto: string];
function loDeEseDia(d: number): Renglon[] {
  const l: Renglon[] = [];
  const comida = COMIDAS[d];
  if (comida) l.push(['nutricion', `${miles(comida[0])} kcal · ${comida[1]} g de proteína`]);
  if (comida && !comida[2]) l.push(['a-medias', 'registro parcial']);
  const hecha = SESION_DE.get(d);
  if (hecha !== undefined) l.push(['entrenamiento', hecha ? 'entrenó' : 'sesión sin hacer']);
  const peso = TOMA_DE.get(d);
  if (peso !== undefined) l.push(['antropometria', `${miles(peso)} kg`]);
  return l;
}

/** Las marcas no cambian: se dibujan una vez y al recorrerlas solo se les pone o saca una clase. */
const Marcas = memo(function Marcas() {
  const cuando = (d: number) => ({ '--k': (d / HOY).toFixed(3) }) as React.CSSProperties;
  return (
    <g className="be-entrar__marcas">
      {COMIDAS.map((c, d) => {
        if (!c) return null;
        const [x, y] = en(grados(d), 250);
        const [u, v] = en(grados(d), 256 + Math.max(0, Math.min(1, (c[0] - 400) / 2100)) * 88);
        return <line key={d} data-d={d} data-que={c[2] ? 'comida' : 'comida-parcial'} style={cuando(d)} x1={x} y1={y} x2={u} y2={v} />;
      })}
      {SESIONES.map(([d, , hecha]) => {
        const [x, y] = en(grados(d), 365);
        return <circle key={d} data-d={d} data-que={hecha ? 'sesion' : 'sesion-sin-hacer'} style={cuando(d)} cx={x} cy={y} r={hecha ? 4.2 : 3.7} />;
      })}
      {TOMAS.map(([d, kg]) => {
        const [x, y] = en(grados(d), radioDelPeso(kg));
        return <path key={d} data-d={d} data-que="toma" style={cuando(d)} d={`M${x} ${y - 7.5}l7.5 7.5l-7.5 7.5l-7.5 -7.5z`} />;
      })}
    </g>
  );
});

/** Se dibuja solo la primera vez; al ir y volver entre las pantallas de la entrada ya está. */
let yaSeDibujo = false;
/** Si el cristal tarda más que esto en llegar, ya está puesta la imagen: entonces entra armado. */
const TARDE = 1100;

/** El logo: la imagen de siempre, y encima el cristal cuando el navegador puede dibujarlo. */
function Logo({ mira, anio }: { readonly mira: number | null; readonly anio: React.RefObject<HTMLElement | null> }) {
  const lugar = useRef<HTMLDivElement>(null);
  const cristal = useRef<Cristal | null>(null);
  const elegido = useRef(mira);
  const [vive, setVive] = useState(false);

  useEffect(() => {
    const donde = lugar.current;
    if (!donde) return undefined;
    const [desde, primeraVez, lienzo] = [performance.now(), !yaSeDibujo, document.createElement('canvas')];
    let [sigue, inclina] = [true, 1];
    donde.append(lienzo);
    void import('./cristal').then(({ encenderElCristal }) => {
      if (!sigue) return;
      cristal.current = encenderElCristal(lienzo, {
        seArma: primeraVez && performance.now() - desde < TARDE,
        quieto: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        alGirar: (deLado, deFrente) => {
          // El año acompaña al logo, menos; mientras se elige un día queda de frente, para acertarle.
          inclina += ((elegido.current === null ? 1 : 0) - inclina) * 0.12;
          // Va directo en su estilo: como variable, haría repasar las setecientas marcas en cada cuadro.
          anio.current?.style.setProperty('transform', `rotateX(${(-deFrente * 26 * inclina).toFixed(2)}deg) rotateY(${(-deLado * 26 * inclina).toFixed(2)}deg)`);
        },
        alPrimerCuadro: () => setVive(true),
        alPerderse: () => setVive(false),
      });
    }, () => undefined);

    // Sigue al mouse por toda la pantalla; si queda quieto, vuelve a mecerse solo. Mientras se escribe, para.
    let vuelve = 0;
    const seMueve = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse' || elegido.current !== null) return;
      const q = donde.getBoundingClientRect();
      const [x, y] = [(e.clientX - q.left - q.width / 2) / window.innerWidth, (e.clientY - q.top - q.height / 2) / window.innerHeight];
      cristal.current?.mirar([Math.max(-1, Math.min(1, x * 1.4)), Math.max(-1, Math.min(1, y * 1.4))]);
      window.clearTimeout(vuelve);
      vuelve = window.setTimeout(() => (elegido.current === null ? cristal.current?.mirar(null) : undefined), 2500);
    };
    const escribe = (e: FocusEvent) => cristal.current?.pausar(e.type === 'focusin' && e.target instanceof HTMLInputElement);
    window.addEventListener('pointermove', seMueve, { passive: true });
    document.addEventListener('focusin', escribe);
    document.addEventListener('focusout', escribe);
    return () => {
      sigue = false;
      window.clearTimeout(vuelve);
      window.removeEventListener('pointermove', seMueve);
      document.removeEventListener('focusin', escribe);
      document.removeEventListener('focusout', escribe);
      cristal.current?.apagar();
      cristal.current = null;
      lienzo.remove();
      setVive(false);
    };
  }, [anio]);

  useEffect(() => {
    elegido.current = mira;
    if (mira === null) return cristal.current?.mirar(null);
    const a = ((grados(mira) - 90) * Math.PI) / 180;
    cristal.current?.mirar([Math.cos(a), Math.sin(a)]);
  }, [mira]);

  return (
    <div ref={lugar} className="be-entrar__logo" data-vive={vive ? '' : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={isotipo.src} alt="" />
    </div>
  );
}

/**
 * Mueve la aguja hasta donde se la manda y prende las marcas por las que va pasando. La aguja y las marcas prendidas van cada una en
 * su propia hoja, encima del año: moverlas no obliga a volver a dibujarlo.
 */
function useLaAguja(caja: React.RefObject<HTMLElement | null>) {
  const aguja = useRef<SVGSVGElement>(null);
  const luces = useRef<SVGGElement>(null);
  const estado = useRef({ esta: { va: 0, lleva: 0 } as Aguja, destino: 0, ganas: SIGUE, prende: false, pedido: 0, antes: 0, dia: -1 });
  const marcas = useRef<SVGElement[][] | null>(null);

  function alumbrar(dia: number) {
    const e = estado.current;
    if (dia === e.dia) return;
    if (!marcas.current) {
      const l: SVGElement[][] = Array.from({ length: HOY + 1 }, () => []);
      for (const m of caja.current?.querySelectorAll<SVGElement>('[data-d]') ?? []) l[Number(m.dataset.d)]?.push(m);
      marcas.current = l;
    }
    const prendidas: SVGElement[] = [];
    if (dia >= 0) {
      for (let k = -3; k <= 3; k += 1) {
        for (const m of marcas.current[dia + k] ?? []) {
          const copia = m.cloneNode() as SVGElement;
          copia.dataset.luz = k === 0 ? 'ese' : 'cerca';
          prendidas.push(copia);
        }
      }
    }
    luces.current?.replaceChildren(...prendidas);
    e.dia = dia;
  }

  function poner() {
    const e = estado.current;
    aguja.current?.style.setProperty('transform', `rotate(${e.esta.va.toFixed(2)}deg)`);
    alumbrar(e.prende ? diaEn(((e.esta.va % 360) + 360) % 360) : -1);
  }

  function cuadro(ahora: number) {
    const e = estado.current;
    e.pedido = 0;
    e.esta = avanzar(e.esta, e.destino, e.antes ? Math.min((ahora - e.antes) / 1000, 0.05) : 1 / 60, e.ganas);
    e.antes = ahora;
    const ya = llego(e.esta, e.destino);
    if (ya) e.esta = { va: e.destino, lleva: 0 };
    poner();
    if (ya) e.antes = 0;
    else e.pedido = requestAnimationFrame(cuadro);
  }

  function apuntar(grado: number, prende: boolean) {
    const e = estado.current;
    [e.destino, e.prende, e.ganas] = [grado, prende, prende ? SIGUE : VUELVE];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      e.esta = { va: grado, lleva: 0 };
      poner();
    } else if (!e.pedido) e.pedido = requestAnimationFrame(cuadro);
  }

  useEffect(() => {
    const e = estado.current;
    return () => {
      cancelAnimationFrame(e.pedido);
      e.pedido = 0;
    };
  }, []);
  return { aguja, luces, apuntar };
}

/** Cuánto espera antes de volver a hoy: pasar por arriba del logo o rozar el borde no es irse. */
const ESPERA = 650;

/** En el teléfono va arriba de la entrada; al crear la cuenta o recuperar la clave no está. `enElTelefono`: la página lo pide siempre. */
export function AroDelAnio({ enElTelefono = false }: { readonly enElTelefono?: boolean }) {
  const ruta = usePathname();
  const caja = useRef<HTMLElement>(null);
  const anio = useRef<HTMLDivElement>(null);
  const { aguja, luces, apuntar } = useLaAguja(caja);
  const seVa = useRef(0);
  const [dia, setDia] = useState<number | null>(null);
  const [arranca, setArranca] = useState(() => !yaSeDibujo);
  /** La fecha se sabe recién en el navegador: antes de eso los meses no se escriben. */
  const [hoy, setHoy] = useState<Date | null>(null);

  useEffect(() => {
    const ahora = new Date();
    setHoy(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()));
    if (yaSeDibujo) return undefined;
    const fin = window.setTimeout(() => {
      yaSeDibujo = true;
      setArranca(false);
    }, 2600);
    return () => window.clearTimeout(fin);
  }, []);

  const fechaDe = (d: number) => {
    if (!hoy) return '';
    const f = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (HOY - d));
    return `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}`;
  };
  const meses = !hoy
    ? []
    : COMIDAS.flatMap((_, d) => {
        const f = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (HOY - d));
        // Cerca de «hoy», el mes no se escribe: se pisarían.
        return f.getDate() === 1 && grados(d) < 352 ? [[d, MESES[f.getMonth()]!] as const] : [];
      });

  useEffect(() => () => window.clearTimeout(seVa.current), []);

  /** Sin día elegido, la aguja vuelve a hoy. */
  function soltar() {
    window.clearTimeout(seVa.current);
    seVa.current = 0;
    setDia(null);
    apuntar(0, false);
  }

  /** Se fue del año: la aguja se queda donde estaba, y si no vuelve enseguida, va a hoy. */
  function alejarse() {
    if (dia !== null && !seVa.current) seVa.current = window.setTimeout(soltar, ESPERA);
  }

  function mover(e: PointerEvent<SVGSVGElement>) {
    // Se mide el aro, que está quieto, y no el año, que se inclina.
    const q = (caja.current ?? e.currentTarget).getBoundingClientRect();
    const [x, y] = [e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2];
    const radio = (Math.hypot(x, y) / q.width) * 1000;
    if (radio < 215 || radio > 500) return e.type === 'pointerdown' ? soltar() : alejarse();
    window.clearTimeout(seVa.current);
    seVa.current = 0;
    const g = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
    setDia(diaEn(g));
    apuntar(g, true);
  }

  function tecla(e: KeyboardEvent) {
    const paso = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[e.key];
    const va = e.key === 'Home' ? 0 : e.key === 'End' ? HOY : paso === undefined ? null : Math.max(0, Math.min(HOY, (dia ?? HOY) + paso));
    if (va === null) return;
    e.preventDefault();
    window.clearTimeout(seVa.current);
    seVa.current = 0;
    setDia(va);
    apuntar(grados(va), true);
  }

  const renglones = dia === null ? [] : loDeEseDia(dia);
  const esquina = dia === null ? undefined : (['arriba-derecha', 'abajo-derecha', 'abajo-izquierda', 'arriba-izquierda'] as const)[Math.floor((grados(dia) % 360) / 90)];
  const dicho = dia === null ? 'Hoy' : `${fechaDe(dia)}: ${renglones.map(([, t]) => t).join(', ') || 'sin registros'}`;

  return (
    <figure
      ref={caja}
      className="be-entrar__aro"
      data-solo-ancho={enElTelefono || ruta === '/nuevo/entrar' ? undefined : ''}
      data-arranca={arranca ? '' : undefined}
      data-mira={esquina}
      role="slider"
      tabIndex={0}
      aria-label="Un año de seguimiento, día por día"
      aria-valuemin={0}
      aria-valuemax={HOY}
      aria-valuenow={dia ?? HOY}
      aria-valuetext={dicho}
      onKeyDown={tecla}
      onBlur={soltar}
    >
      <Logo mira={dia} anio={anio} />
      <div ref={anio} className="be-entrar__anio">
        <svg viewBox="0 0 1000 1000" aria-hidden="true" onPointerDown={mover} onPointerMove={mover} onPointerLeave={(e) => (e.pointerType === 'mouse' ? alejarse() : undefined)}>
          <defs>
            <radialGradient id="be-entrar-dia" gradientUnits="userSpaceOnUse" cx={500} cy={500} r={344}>
              <stop offset="0.72" stopOpacity={0.42} />
              <stop offset="1" />
            </radialGradient>
            <linearGradient id="be-entrar-aguja" gradientUnits="userSpaceOnUse" x1={0} y1={292} x2={0} y2={60}>
              <stop offset="0" stopOpacity={0} />
              <stop offset="0.4" />
            </linearGradient>
          </defs>
          <path className="be-entrar__banda" d={BANDA_DEL_PESO} />
          <path className="be-entrar__peso" d={LINEA_DEL_PESO} pathLength={1} />
          {meses.map(([d, mes]) => {
            const [x, y] = en(grados(d), 474);
            return (
              <text key={d} x={x} y={y + 6}>
                {mes}
              </text>
            );
          })}
          <Marcas />
          <text className="be-entrar__hoy" x={500} y={33}>
            hoy
          </text>
        </svg>
        <svg viewBox="0 0 1000 1000" aria-hidden="true">
          <g ref={luces} className="be-entrar__marcas be-entrar__luces" />
        </svg>
        <svg ref={aguja} className="be-entrar__aguja" viewBox="0 0 1000 1000" aria-hidden="true">
          <path d="M498.6 292L501.4 292L501.4 60L498.6 60Z" />
          <circle cx={500} cy={56} r={6} />
        </svg>
      </div>
      {dia === null ? null : (
        <div className="be-entrar__dia">
          <strong>{fechaDe(dia)}</strong>
          {renglones.length === 0 ? <span>sin registros</span> : null}
          {renglones.map(([area, texto]) => (
            <span key={area} data-area={area}>
              {texto}
            </span>
          ))}
        </div>
      )}
      <figcaption>
        <span className="be-entrar__que-es">
          <i data-area="nutricion">comidas</i> <i data-area="entrenamiento">sesiones</i> <i data-area="antropometria">peso</i>
        </span>
        Un año entero, día por día.
      </figcaption>
    </figure>
  );
}
