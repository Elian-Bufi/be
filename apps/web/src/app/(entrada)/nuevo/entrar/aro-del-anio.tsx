'use client';

/**
 * Un año alrededor de la esfera, con hoy arriba: cada línea es un día con comidas registradas, cada punto una sesión y cada
 * rombo una toma de medidas. Es el año de una persona de muestra (`anio-de-muestra.ts`) y se recorre con el puntero o con las
 * flechas: al parar en un día, el centro dice qué hubo. Con el dedo alcanza con tocarlo, y el día queda hasta tocar otra cosa.
 */
import { usePathname } from 'next/navigation';
import { memo, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import isotipo from '../../../../marca/isotipo-640.png';
import { COMIDAS, SESIONES, TOMAS } from './anio-de-muestra';

const HOY = COMIDAS.length - 1;
/** Los grados entre hoy y hace un año: el tiempo no se cierra sobre sí mismo. */
const HUECO = 14;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const grados = (d: number) => HUECO + (d / HOY) * (360 - HUECO);
const en = (g: number, radio: number): [number, number] => {
  const a = ((g - 90) * Math.PI) / 180;
  return [500 + Math.cos(a) * radio, 500 + Math.sin(a) * radio].map((v) => Math.round(v * 10) / 10) as [number, number];
};
const [RX, RY] = en(HUECO, 416);
const RIEL = `M${RX} ${RY}A416 416 0 1 1 500 84`;
const miles = (n: number) => n.toLocaleString('es-AR');

const SESION_DE = new Map(SESIONES.map(([d, , hecha]) => [d, hecha]));
const TOMA_DE = new Map(TOMAS);

type Renglon = readonly [area: 'nutricion' | 'a-medias' | 'entrenamiento' | 'antropometria', texto: string];
function loDeEseDia(d: number): Renglon[] {
  const l: Renglon[] = [];
  const comida = COMIDAS[d];
  if (comida) l.push(['nutricion', `${miles(comida[0])} kcal · ${comida[1]} g de proteína`]);
  if (comida && !comida[2]) l.push(['a-medias', 'registró parte del día']);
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
        const [u, v] = en(grados(d), 256 + Math.max(0, Math.min(1, (c[0] - 500) / 2000)) * 74);
        return <line key={d} data-d={d} data-que={c[2] ? 'comida' : 'comida-parcial'} style={cuando(d)} x1={x} y1={y} x2={u} y2={v} />;
      })}
      {SESIONES.map(([d, lugar, hecha]) => {
        const [x, y] = en(grados(d), 352 + (lugar - 1) * 13);
        return <circle key={d} data-d={d} data-que={hecha ? 'sesion' : 'sesion-sin-hacer'} style={cuando(d)} cx={x} cy={y} r={hecha ? 4.4 : 3.8} />;
      })}
      {TOMAS.map(([d]) => {
        const [x, y] = en(grados(d), 416);
        return <path key={d} data-d={d} data-que="toma" style={cuando(d)} d={`M${x} ${y - 9.5}l9.5 9.5l-9.5 9.5l-9.5 -9.5z`} />;
      })}
    </g>
  );
});

/** Se dibuja solo la primera vez; al ir y volver entre las pantallas de la entrada ya está. */
let yaSeDibujo = false;

export function AroDelAnio() {
  const ruta = usePathname();
  const caja = useRef<HTMLElement>(null);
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

  useEffect(() => {
    const marcas = [...(caja.current?.querySelectorAll<SVGElement>('[data-d]') ?? [])];
    for (const m of marcas) m.toggleAttribute('data-luz', dia !== null && Math.abs(Number(m.dataset.d) - dia) <= 2);
  }, [dia]);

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

  function mover(e: PointerEvent<SVGSVGElement>) {
    const q = e.currentTarget.getBoundingClientRect();
    const [x, y] = [e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2];
    const radio = (Math.hypot(x, y) / q.width) * 1000;
    if (radio < 225 || radio > 500) return setDia(null);
    const g = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
    setDia(g < HUECO ? (g < HUECO / 2 ? HOY : 0) : Math.round(((g - HUECO) / (360 - HUECO)) * HOY));
  }

  function tecla(e: KeyboardEvent) {
    const paso = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[e.key];
    const va = e.key === 'Home' ? 0 : e.key === 'End' ? HOY : paso === undefined ? null : Math.max(0, Math.min(HOY, (dia ?? HOY) + paso));
    if (va === null) return;
    e.preventDefault();
    setDia(va);
  }

  const renglones = dia === null ? [] : loDeEseDia(dia);
  const dicho = dia === null ? 'Hoy' : `${fechaDe(dia)}: ${renglones.map(([, t]) => t).join(', ') || 'sin registros'}`;

  return (
    <figure
      ref={caja}
      className="be-entrar__aro"
      data-solo-ancho={ruta === '/nuevo/entrar' ? undefined : ''}
      data-arranca={arranca ? '' : undefined}
      data-mira={dia === null ? undefined : ''}
      role="slider"
      tabIndex={0}
      aria-label="Un año de una persona de muestra, día por día"
      aria-valuemin={0}
      aria-valuemax={HOY}
      aria-valuenow={dia ?? HOY}
      aria-valuetext={dicho}
      onKeyDown={tecla}
      onBlur={() => setDia(null)}
    >
      <svg viewBox="0 0 1000 1000" aria-hidden="true" onPointerDown={mover} onPointerMove={mover} onPointerLeave={(e) => (e.pointerType === 'mouse' ? setDia(null) : undefined)}>
        <circle className="be-entrar__riel" cx={500} cy={500} r={250} />
        <path className="be-entrar__riel" d={RIEL} />
        {meses.map(([d, mes]) => {
          const [x, y] = en(grados(d), 470);
          return (
            <text key={d} x={x} y={y + 6}>
              {mes}
            </text>
          );
        })}
        <Marcas />
        <image href={isotipo.src} x={277} y={277} width={446} height={446} />
        <g className="be-entrar__aguja" style={{ transform: `rotate(${dia === null ? 0 : grados(dia) - 360}deg)` }}>
          <line x1={500} y1={286} x2={500} y2={52} />
          <circle cx={500} cy={52} r={5} />
        </g>
        <text className="be-entrar__hoy" x={500} y={33}>
          hoy
        </text>
      </svg>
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
      <figcaption>Un año de Carolina R., persona de muestra.</figcaption>
    </figure>
  );
}
