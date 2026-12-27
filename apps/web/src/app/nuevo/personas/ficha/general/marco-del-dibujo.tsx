/**
 * Lo que tienen en común los dibujos de las bandas: las fechas de fondo, hoy con lo que viene después, y arriba las revisiones y los
 * planes de esa área. Las medidas van en píxeles, con cuentas (`escala.ts`); los colores y los trazos, en `banda.css`.
 */
import { memo, type ReactNode } from 'react';
import { sumarDias } from '../../../../../lib/fecha-en-palabras';
import { elDiaCivil } from '../../lectura';
import { bordeDe, enX, type Eje, type MarcaDelTiempo } from './escala';
import type { Marca } from './hechos';

/** Lo que necesita cualquier dibujo para ubicarse. */
export interface Lienzo {
  readonly eje: Eje;
  readonly hoy: string;
  readonly alto: number;
  /** El tamaño de la letra del dibujo. */
  readonly letra: number;
  readonly marcas: readonly MarcaDelTiempo[];
}
/** El renglón de arriba, para las revisiones y los planes. */
export const altoDelRiel = (letra: number): number => letra * 1.9;

export const MarcoDelDibujo = memo(function MarcoDelDibujo({ lienzo: { eje, hoy, alto, letra, marcas }, delRiel, children }: { lienzo: Lienzo; delRiel: readonly Marca[]; children: ReactNode }) {
  const x = hoy >= eje.desde && hoy <= eje.fin ? enX(eje, hoy) : null;
  return (
    <svg className="be-banda__svg" viewBox={`0 0 ${eje.ancho} ${alto}`} width={eje.ancho} height={alto} aria-hidden="true" focusable="false">
      {eje.fin > hoy && x !== null ? <rect className="be-banda__despues" x={bordeDe(eje, sumarDias(hoy, 1))} y={0} width={Math.max(0, eje.ancho - bordeDe(eje, sumarDias(hoy, 1)))} height={alto} /> : null}
      {marcas.map((m) => (
        <line key={m.dia} className="be-banda__fecha" x1={bordeDe(eje, m.dia)} x2={bordeDe(eje, m.dia)} y1={0} y2={alto} />
      ))}
      {x !== null ? <line className="be-banda__hoy" x1={x} x2={x} y1={0} y2={alto} /> : null}
      <Riel eje={eje} alto={alto} letra={letra} hoy={hoy} marcas={delRiel} />
      {children}
    </svg>
  );
});

interface Rotulo {
  readonly clave: string;
  readonly x: number;
  readonly texto: string;
  readonly hacia: 'start' | 'end' | 'middle';
  /** En el renglón de abajo de las marcas. */
  readonly debajo?: boolean;
}
/** Un carácter de la letra del eje, en veces su tamaño. */
const DE_UN_CARACTER = 0.6;
const ocupa = (r: Rotulo, letra: number): readonly [number, number] => {
  const ancho = r.texto.length * letra * DE_UN_CARACTER;
  return r.hacia === 'start' ? [r.x, r.x + ancho] : r.hacia === 'end' ? [r.x - ancho, r.x] : [r.x - ancho / 2, r.x + ancho / 2];
};

function Riel({ eje, alto, letra, hoy, marcas }: { eje: Eje; alto: number; letra: number; hoy: string; marcas: readonly Marca[] }) {
  const y = altoDelRiel(letra) / 2 + 1;
  const r = letra * 0.42;
  const base = y + letra * 0.34;
  const proxima = marcas.find((m) => m.que === 'proxima');
  // Primero lo que falta hacer; después, los planes. Uno que pise a otro ya puesto no va: su línea queda.
  const candidatos: Rotulo[] = [
    ...(proxima ? [rotuloDeLaProxima(eje, proxima, hoy, letra, r)] : []),
    ...marcas.flatMap((m): Rotulo[] => {
      if (m.que === 'plan') return [{ clave: `plan-${m.dia}`, x: enX(eje, m.dia) + letra * 0.4, texto: m.nombre, hacia: 'start' }];
      return m.que === 'plan-de-antes' ? [{ clave: 'antes', x: 1, texto: `‹ ${m.nombre}`, hacia: 'start' }] : [];
    }),
  ];
  const circulos = marcas.filter((m) => m.que === 'revision').map((m) => enX(eje, m.dia));
  const puestos: Rotulo[] = [];
  for (const c of candidatos) {
    const [a, b] = ocupa(c, letra);
    const pisa = !c.debajo && (puestos.some((p) => !p.debajo && ocupa(p, letra)[0] < b + 3 && ocupa(p, letra)[1] > a - 3) || circulos.some((x) => x > a - r - 2 && x < b + r + 2));
    if (!pisa && b <= eje.ancho + 1) puestos.push(c);
  }
  return (
    <g>
      {marcas.map((m) => {
        const x = enX(eje, m.dia);
        if (m.que === 'plan') return <line key={`plan-${m.dia}`} className="be-banda__plan" x1={x} x2={x} y1={0} y2={alto} />;
        if (m.que === 'proxima') return m.dia <= eje.fin ? <circle key="proxima" className="be-banda__proxima" cx={x} cy={y} r={r} /> : null;
        if (m.que === 'plan-de-antes') return null;
        return (
          <g key={`revision-${m.id}`} className="be-banda__revision">
            <line x1={x} x2={x} y1={y + r} y2={alto} />
            <circle cx={x} cy={y} r={r} />
          </g>
        );
      })}
      {puestos.map((p) => (
        <text key={p.clave} className="be-banda__letra" x={p.x} y={p.debajo ? base + letra * 1.2 : base} textAnchor={p.hacia}>
          {p.texto}
        </text>
      ))}
    </g>
  );
}

function rotuloDeLaProxima(eje: Eje, m: Extract<Marca, { que: 'proxima' }>, hoy: string, letra: number, r: number): Rotulo {
  // Está a la vuelta de la esquina: el año no hace falta y no entra.
  const dia = elDiaCivil(m.dia, hoy).replace(/\s\d{4}$/, '');
  if (m.dia > eje.fin) return { clave: 'proxima', x: eje.ancho - 1, texto: `${dia} ›`, hacia: 'end' };
  const x = enX(eje, m.dia);
  const texto = m.paso ? `venció ${dia}` : dia;
  const ancho = texto.length * letra * DE_UN_CARACTER;
  const despuesDeHoy = bordeDe(eje, sumarDias(hoy, 1)) + 4;
  // Entre hoy y el borde hay poco lugar: va debajo de su marca. Una que venció, a su lado.
  if (m.dia > hoy && eje.ancho - despuesDeHoy >= ancho) return { clave: 'proxima', x: Math.min(eje.ancho - ancho / 2 - 1, Math.max(despuesDeHoy + ancho / 2, x)), texto, hacia: 'middle', debajo: true };
  return x + r + letra * 0.4 + ancho <= eje.ancho ? { clave: 'proxima', x: x + r + letra * 0.4, texto, hacia: 'start' } : { clave: 'proxima', x: x - r - letra * 0.4, texto, hacia: 'end' };
}

/** Una línea por lo que se sabe: se corta donde no hay dato, y de un lado al otro del hueco va punteada. */
export function LineaConHuecos({ puntos, className }: { puntos: readonly ({ readonly x: number; readonly y: number } | null)[]; className: string }) {
  const tramos: { d: string; hueco: boolean }[] = [];
  let antes: { x: number; y: number } | null = null;
  let hubo = false;
  for (const p of puntos) {
    if (!p) {
      hubo = true;
      continue;
    }
    if (antes) tramos.push({ d: `M${antes.x.toFixed(1)} ${antes.y.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`, hueco: hubo });
    antes = p;
    hubo = false;
  }
  return (
    <>
      {tramos.map((t) => (
        <path key={t.d} className={className} data-hueco={t.hueco ? '' : undefined} d={t.d} />
      ))}
    </>
  );
}
