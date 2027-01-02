'use client';

/**
 * Lo que pasa por dentro, dibujado con las medidas de la caja: así una letra mide lo mismo en un teléfono que en un monitor.
 * Cada dibujo es una comparación, no una foto: lo dice la escena. Una línea cortada es siempre algo que no se midió, o lo de antes.
 */
import { conComa } from '@be/domain/dist/clinica';
import { useMedida } from '../piezas/usar-medida';
import { UNIDAD_DEL_FILTRADO, type Escena, type IdDeEscena, type Vez } from './escenas';
import { cuando } from './lectura';

interface Lugar {
  readonly w: number;
  readonly h: number;
  /** Cuánto mide la letra: lo que tiene que esquivar un texto crece con ella. */
  readonly rem: number;
  readonly esta: Vez;
  readonly primera: Vez;
}

/**
 * Cuánto pasa por minuto: una corriente, tan ancha como el número. Las dos fechas van a la misma escala y arrancan de cero, con el
 * promedio a esa edad marcado alrededor. Nada se apaga ni se vacía: un número más bajo es una corriente más fina, no filtros perdidos.
 */
function Filtro({ w, h, rem, esta, primera }: Lugar) {
  const van = esta === primera ? [esta] : [primera, esta];
  const renglon = rem * 1.5;
  const arriba = 34 + rem * 0.75;
  const cada = (h - arriba - rem * 3.5) / van.length;
  const mas = Math.max(...van.flatMap((v) => [v.dibujo, v.habitual?.promedio ?? 0]));
  const s = Math.min((cada - renglon - 14) / mas, 1.5);
  const k = Math.min(mas * s, 92);
  const x0 = Math.max(16, w * 0.05);
  const sale = x0 + k * 0.52;
  return (
    <>
      <text className="be-clinica__titulo" x={w / 2} y={34} textAnchor="middle">
        {esta.informado} {UNIDAD_DEL_FILTRADO}
      </text>
      {van.map((v, i) => {
        const y = arriba + cada * i + renglon + (cada - renglon) / 2;
        const grosor = v.dibujo * s;
        const filas = Math.max(1, Math.round(grosor / 11));
        const borde = v.habitual ? (v.habitual.promedio * s) / 2 : 0;
        return (
          <g key={v.id}>
            <text className="be-clinica__nombre" x={x0} y={arriba + cada * i + rem}>
              {cuando(v.fecha)}: {v.informado}
            </text>
            <rect className="be-clinica__vaso" x={sale} width={w - sale + 12} y={y - grosor / 2} height={grosor} />
            {Array.from({ length: filas }, (_, j) => {
              const yy = y - grosor / 2 + ((j + 0.5) * grosor) / filas;
              return <path key={j} className="be-clinica__fluye" d={`M${sale + 8 + (j % 2) * 9} ${yy}H${w + 12}`} style={{ strokeDasharray: '0 18', ['--paso' as string]: '-18px' }} />;
            })}
            <path className="be-clinica__glandula be-clinica__glandula--llena" d={`M${sale + k * 0.1} ${y - k * 0.2}C${sale + k * 0.16} ${y - k * 0.5} ${x0 + k * 0.1} ${y - k * 0.62} ${x0} ${y - k * 0.1}C${x0 - k * 0.04} ${y + k * 0.5} ${sale + k * 0.14} ${y + k * 0.6} ${sale + k * 0.1} ${y + k * 0.2}Q${sale - k * 0.1} ${y} ${sale + k * 0.1} ${y - k * 0.2}Z`} />
            {borde ? <path className="be-clinica__promedio" d={`M${sale + k * 0.3} ${y - borde}H${w}M${sale + k * 0.3} ${y + borde}H${w}`} /> : null}
          </g>
        );
      })}
    </>
  );
}

/** Una bolita por mililitro. Van las que había la primera vez: no hay casilleros vacíos de más, que dirían que faltan. */
function Oxigeno({ w, h, esta, primera }: Lugar) {
  const cuantas = Math.ceil(Math.max(esta.dibujo, primera.dibujo));
  const columnas = 6;
  const filas = Math.ceil(cuantas / columnas);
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
      {Array.from({ length: cuantas }, (_, i) => {
        const [x, y] = [x0 + ((i % columnas) + 0.5) * c, y0 + (Math.floor(i / columnas) + 0.5) * c];
        // La última bolita puede ir por la mitad: el resto del mililitro no entra.
        const lleva = Math.max(0, Math.min(1, esta.dibujo - i));
        return (
          <g key={i} className="be-clinica__pieza" data-va={i < Math.ceil(esta.dibujo) ? 'si' : 'antes'}>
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

/** Cuánto tendón se dibuja a cada lado, en milímetros: un esquema. Ningún estudio dio el ancho, y por eso esos bordes van cortados. */
const ALREDEDOR_DEL_TENDON = 16;
function Tendon({ w, h, rem, esta }: Lugar) {
  // Arriba va el título y abajo, hasta tres renglones.
  const libre = h - 54 - rem * 4;
  const mm = Math.min((w - 40) / 56, (libre - 16) / (ALREDEDOR_DEL_TENDON * 2));
  const A = ALREDEDOR_DEL_TENDON * mm;
  const cy = 54 + libre / 2;
  const hx = w / 2 + 10 * mm;
  const izq = Math.max(16, hx - 42 * mm);
  const B = (esta.dibujo * mm) / 2;
  const fondo = esta.corrida ? esta.corrida * mm : null;
  const enElHueso = (q: number) => cy + q * A;
  const enElMusculo = (q: number) => cy + q * A * 0.62;
  const b = B / A;
  // Con la punta medida, la abertura tiene fondo. Sin esa medida no se dibuja ninguno: solo la marca contra el hueso.
  const borde = fondo === null ? `V${cy + B}` : `C${hx - fondo * 1.33} ${cy - B} ${hx - fondo * 1.33} ${cy + B} ${hx} ${cy + B}`;
  return (
    <>
      <text className="be-clinica__titulo" x={w / 2} y={34} textAnchor="middle">
        Abertura de {esta.escrito} mm
      </text>
      <path className="be-clinica__hueso" d={`M${hx} ${cy - A - 8}C${hx + 20 * mm} ${cy - A - 8} ${hx + 20 * mm} ${cy + A + 8} ${hx} ${cy + A + 8}Z`} />
      <text className="be-clinica__nombre" x={hx + 7.5 * mm} y={cy + 5} textAnchor="middle">
        Hueso
      </text>
      <path className="be-clinica__tejido" d={`M${izq} ${enElMusculo(-1)}L${hx} ${cy - A}V${cy - B}${borde}V${cy + A}L${izq} ${enElMusculo(1)}Z`} />
      <path className="be-clinica__camino" data-cortado="" d={`M${izq} ${enElMusculo(-1)}L${hx} ${cy - A}M${izq} ${enElMusculo(1)}L${hx} ${cy + A}`} />
      {Array.from({ length: 11 }, (_, i) => {
        const q = (i - 5) / 5.6;
        const suelta = Math.abs(q) < b;
        const x = suelta && fondo !== null ? hx - fondo * Math.sqrt(Math.max(0, 1 - (q / b) ** 2)) - 4 : hx - (suelta ? 10 : 0);
        return <line key={i} className="be-clinica__fibra" data-sinmedir={suelta && fondo === null ? '' : undefined} x1={izq} y1={enElMusculo(q)} x2={x} y2={enElHueso(q)} />;
      })}
      {fondo === null ? null : <path className="be-clinica__corte" d={`M${hx} ${cy - B}${borde}`} />}
      <path className="be-clinica__medida" d={`M${hx - 5} ${cy - B}h10M${hx - 5} ${cy + B}h10M${hx} ${cy - B}V${cy + B}`} />
      {fondo === null ? null : (
        <>
          <path className="be-clinica__medida" d={`M${hx - fondo} ${cy}H${hx - 3}M${hx - fondo} ${cy - 5}v10`} />
          <text className="be-clinica__nombre" x={hx - fondo / 2} y={cy - 8} textAnchor="middle">
            {esta.corrida}
          </text>
        </>
      )}
    </>
  );
}

const DIBUJO = { filtro: Filtro, oxigeno: Oxigeno, orden: Orden, tendon: Tendon } satisfies Record<IdDeEscena, (l: Lugar) => unknown>;
function elPie(id: IdDeEscena, esta: Vez, primera: Vez): string {
  if (id === 'filtro') return esta.habitual ? `Entre las líneas cortadas, el promedio de ${esta.habitual.edades}: ${esta.habitual.promedio}.` : '';
  if (id === 'oxigeno') return `En 100 ml de sangre.${esta.dibujo < primera.dibujo ? ` Con borde cortado, lo que llevaba el ${cuando(primera.fecha)}.` : ''}`;
  if (id === 'tendon') return `Mirado desde arriba: el músculo tira hacia la izquierda. ${esta.corrida ? 'Las marcas son las dos medidas del informe, en milímetros.' : 'Hasta dónde llega hacia adentro, el informe no lo dice.'}`;
  return '';
}

/** El dibujo solo, con las medidas dadas. */
export function Dibujo({ escena, w, h, rem, esta, primera }: { escena: Escena } & Lugar) {
  const Uno = DIBUJO[escena.id];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${escena.nombre}. ${escena.dicho(esta, primera)}`}>
      <Uno w={w} h={h} rem={rem} esta={esta} primera={primera} />
    </svg>
  );
}

/** La letra de un dibujo crece hasta acá, como en la hoja de estilo: más grande, se pisaría. Los números se leen grandes al lado. */
const LETRA_MAS_GRANDE = 21;
export function PorDentro({ escena, esta, primera }: { escena: Escena; esta: Vez; primera: Vez }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const pie = elPie(escena.id, esta, primera);
  return (
    <div ref={ref} className="be-clinica__lamina be-clinica__lamina--dentro">
      {w && h ? <Dibujo escena={escena} w={w} h={h} rem={Math.min(rem, LETRA_MAS_GRANDE)} esta={esta} primera={primera} /> : null}
      {pie ? <p className="be-clinica__pie">{pie}</p> : null}
    </div>
  );
}
