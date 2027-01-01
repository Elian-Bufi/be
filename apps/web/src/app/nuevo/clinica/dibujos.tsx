'use client';

/**
 * Lo que pasa por dentro, dibujado con las medidas de la caja: así una letra mide lo mismo en un teléfono que en un monitor.
 * Cada dibujo es una comparación, no una foto: lo dice la escena.
 */
import { conComa } from '@be/domain/dist/clinica';
import { useMedida } from '../piezas/usar-medida';
import { ANCHO_DEL_TENDON, type IdDeEscena, type Vez } from './escenas';
import { cuando } from './lectura';

interface Lugar {
  readonly w: number;
  readonly h: number;
  /** Cuánto mide la letra: lo que tiene que esquivar un texto crece con ella. */
  readonly rem: number;
  readonly esta: Vez;
  readonly primera: Vez;
}
/** Siempre el mismo desorden: al cambiar de número se apagan los mismos puntos, y no otros. */
const ORDEN = (() => {
  const azar = (i: number) => {
    const s = Math.sin((i + 1) * 12.9898) * 43758.5453;
    return s - Math.floor(s);
  };
  const puesto: number[] = [];
  [...Array(100).keys()].sort((a, b) => azar(a) - azar(b)).forEach((v, i) => (puesto[v] = i));
  return puesto;
})();
/** Prendido, apagado entre la primera vez y esta, o apagado desde antes. */
const comoVa = (i: number, esta: number, primera: number): 'si' | 'antes' | 'no' => (i < esta ? 'si' : i < primera ? 'antes' : 'no');

function Filtro({ w, h, rem, esta, primera }: Lugar) {
  // Abajo quedan dos renglones para el pie.
  const alto = h - 54 - rem * 3.25;
  const c = Math.min(alto / 10, (w - 32) / 10, 44);
  const [x0, y0] = [w / 2 - c * 5, 54 + (alto - c * 10) / 2];
  const r = c * 0.3;
  return (
    <>
      <text className="be-clinica__titulo" x={w / 2} y={34} textAnchor="middle">
        {esta.dibujo} de cada 100
      </text>
      {ORDEN.map((puesto, i) => {
        const [x, y] = [x0 + ((i % 10) + 0.5) * c, y0 + (Math.floor(i / 10) + 0.5) * c];
        return (
          <g key={i} className="be-clinica__pieza" data-va={comoVa(puesto, esta.dibujo, primera.dibujo)}>
            <circle cx={x} cy={y} r={r} />
            <path d={`M${x - r * 0.55} ${y}q${r * 0.28} ${-r * 0.8} ${r * 0.55} 0t${r * 0.55} 0M${x} ${y + r}v${c * 0.13}`} />
          </g>
        );
      })}
    </>
  );
}

function Oxigeno({ w, h, esta, primera }: Lugar) {
  const columnas = w > 460 ? 8 : 6;
  const filas = 24 / columnas;
  const margen = Math.max(16, w * 0.07);
  const c = Math.min((w - margen * 2) / columnas, (h - 130) / filas);
  const alto = c * filas + 16;
  const [x0, y0] = [w / 2 - (c * columnas) / 2, 62 + (h - 130 - c * filas) / 2];
  const r = c * 0.36;
  return (
    <>
      <text className="be-clinica__titulo" x={w / 2} y={34} textAnchor="middle">
        {conComa(esta.dibujo, 1)} ml de oxígeno
      </text>
      <rect className="be-clinica__vaso" x={-10} width={w + 20} y={y0 - 8} height={alto} />
      {Array.from({ length: 24 }, (_, i) => {
        const [x, y] = [x0 + ((i % columnas) + 0.5) * c, y0 + (Math.floor(i / columnas) + 0.5) * c];
        // La última bolita puede ir por la mitad: el resto del mililitro no entra.
        const lleva = Math.max(0, Math.min(1, esta.dibujo - i));
        return (
          <g key={i} className="be-clinica__pieza" data-va={comoVa(i, Math.ceil(esta.dibujo), Math.ceil(primera.dibujo))}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 0.72} />
            <circle className="be-clinica__carga" cx={x} cy={y} r={r * 0.46 * Math.sqrt(lleva)} />
          </g>
        );
      })}
    </>
  );
}

function Orden({ w, h, rem, esta }: Lugar) {
  const s = Math.min(w / 560, h / 420, 1.15);
  const [ax, ay] = [w * 0.24, 92 * s + 20];
  const [bx, by] = [w * 0.72, h - 128 * s];
  const ida = `M${ax} ${ay + 48 * s}C${ax} ${by} ${bx - 170 * s} ${by + 6} ${bx - 74 * s} ${by}`;
  const vuelta = `M${bx} ${by - 84 * s}C${bx} ${ay + 20} ${bx - 40 * s} ${ay} ${ax + 32 * s + rem * 5} ${ay}`;
  const ala = (z: number) => `M${bx + z * 8 * s} ${by}C${bx + z * 14 * s} ${by - 62 * s} ${bx + z * 56 * s} ${by - 70 * s} ${bx + z * 54 * s} ${by - 20 * s}C${bx + z * 52 * s} ${by + 34 * s} ${bx + z * 16 * s} ${by + 42 * s} ${bx + z * 8 * s} ${by + 14 * s}Z`;
  const paso = Math.max(9, 92 / Math.max(0.6, esta.dibujo));
  return (
    <>
      <path className="be-clinica__perfil" d={`M${ax - 54 * s} ${ay - 34 * s}Q${ax - 26 * s} ${ay - 66 * s} ${ax + 10 * s} ${ay - 54 * s}T${ax + 54 * s} ${ay - 22 * s}`} />
      <path className="be-clinica__glandula" d={`M${ax - 8 * s} ${ay - 34 * s}v${16 * s}a${20 * s} ${22 * s} 0 1 0 ${16 * s} 0v${-16 * s}Z`} />
      <text className="be-clinica__nombre" x={ax + 32 * s} y={ay + 10}>
        Hipófisis
      </text>
      <path className="be-clinica__camino" d={ida} />
      <path className="be-clinica__fluye" d={ida} style={{ strokeDasharray: `0 ${paso}`, ['--paso' as string]: `${-paso}px` }} />
      <path className="be-clinica__camino" data-cortado="" d={vuelta} />
      <path className="be-clinica__glandula" d={ala(1)} />
      <path className="be-clinica__glandula" d={ala(-1)} />
      <rect className="be-clinica__glandula" x={bx - 9 * s} y={by - 2} width={18 * s} height={18 * s} rx={4} />
      <text className="be-clinica__nombre" x={bx} y={by + 68 * s} textAnchor="middle">
        Tiroides
      </text>
      <text className="be-clinica__titulo" x={Math.max(20, ax - 46 * s)} y={h - 34}>
        Orden: {esta.escrito}
      </text>
      <text className="be-clinica__chica" x={w - 20} y={ay - rem * 0.75} textAnchor="end">
        Respuesta: sin medir
      </text>
    </>
  );
}

function Tendon({ w, h, esta }: Lugar) {
  const mm = Math.min((w - 40) / 56, (h - 150) / (ANCHO_DEL_TENDON + 2));
  const cy = 62 + ((ANCHO_DEL_TENDON + 2) * mm) / 2;
  const hx = w / 2 + 10 * mm;
  const izq = Math.max(16, hx - 42 * mm);
  const [A, n] = [(ANCHO_DEL_TENDON / 2) * mm, esta.dibujo];
  // Si el estudio no dice cuánto se corrió la punta, el fondo de la abertura es un esquema.
  const fondo = (esta.corrida ?? 8) * mm;
  const B = (n * mm) / 2;
  const ry = h - 30;
  const rx = w / 2 - 10 * mm;
  return (
    <>
      <text className="be-clinica__titulo" x={w / 2} y={34} textAnchor="middle">
        Abertura de {esta.escrito} mm
      </text>
      <path className="be-clinica__hueso" d={`M${hx} ${cy - A - 10}C${hx + 20 * mm} ${cy - A - 10} ${hx + 20 * mm} ${cy + A + 10} ${hx} ${cy + A + 10}Z`} />
      <text className="be-clinica__nombre" x={hx + 7.5 * mm} y={cy + 5} textAnchor="middle">
        Hueso
      </text>
      <path className="be-clinica__glandula" d={`M${izq} ${cy - A * 0.62}L${hx} ${cy - A}V${cy - B}C${hx - fondo * 1.33} ${cy - B} ${hx - fondo * 1.33} ${cy + B} ${hx} ${cy + B}V${cy + A}L${izq} ${cy + A * 0.62}Z`} />
      {Array.from({ length: 9 }, (_, i) => {
        const q = (i - 4) / 4.6;
        const y = cy + q * A;
        const adentro = Math.abs(y - cy) < B;
        const x = adentro ? hx - fondo * Math.sqrt(Math.max(0, 1 - ((y - cy) / B) ** 2)) : hx;
        return <line key={i} className="be-clinica__fibra" x1={izq} y1={cy + q * A * 0.62} x2={x - 4} y2={y} />;
      })}
      <line className="be-clinica__medida" x1={hx - 6} x2={hx - 6} y1={cy - B + 2} y2={cy + B - 2} />
      <text className="be-clinica__chica" x={izq} y={cy + A + 22}>
        El músculo tira de este lado
      </text>
      <path className="be-clinica__regla" d={`M${rx} ${ry}H${rx + 20 * mm}${[0, 5, 10, 15, 20].map((i) => `M${rx + i * mm} ${ry}v${i % 10 ? -6 : -11}`).join('')}`} />
      {[0, 10, 20].map((i) => (
        <text key={i} className="be-clinica__chica" x={rx + i * mm} y={ry + 18} textAnchor="middle">
          {i}
          {i === 20 ? ' mm' : ''}
        </text>
      ))}
    </>
  );
}

const DIBUJO = { filtro: Filtro, oxigeno: Oxigeno, orden: Orden, tendon: Tendon } satisfies Record<IdDeEscena, (l: Lugar) => unknown>;

export function PorDentro({ id, nombre, esta, primera }: { id: IdDeEscena; nombre: string; esta: Vez; primera: Vez }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const Uno = DIBUJO[id];
  const antes = esta.dibujo < primera.dibujo ? `Con borde cortado, como el ${cuando(primera.fecha)}.` : '';
  const pie = id === 'filtro' ? antes : id === 'oxigeno' ? `En 100 ml de sangre. ${antes}`.trim() : '';
  return (
    <div ref={ref} className="be-clinica__lamina be-clinica__lamina--dentro">
      {w && h ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${nombre}. ${id === 'filtro' ? `${esta.dibujo} de cada 100` : id === 'oxigeno' ? `${conComa(esta.dibujo, 1)} ml de oxígeno en 100 ml de sangre` : id === 'orden' ? `La orden es de ${esta.escrito}` : `Abertura de ${esta.escrito} mm`}.`}>
          <Uno w={w} h={h} rem={rem} esta={esta} primera={primera} />
        </svg>
      ) : null}
      {pie ? <p className="be-clinica__pie">{pie}</p> : null}
    </div>
  );
}
