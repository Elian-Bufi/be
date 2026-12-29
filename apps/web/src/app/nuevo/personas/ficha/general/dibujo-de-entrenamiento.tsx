/**
 * La banda de Entrenamiento, dibujada: arriba lo que se eligió mirar, y al pie cada sesión en su día, siempre.
 * - **De un ejercicio:** la carga más alta de cada sesión o lo que BE estima con ella, con una línea; las repeticiones y el RIR, serie
 *   por serie contra lo que indicaba el plan; las series, hechas e indicadas.
 * - **De todos, o de un músculo:** las series de cada semana, con el contorno de lo que indicaba el plan.
 * - **Al pie:** llena, hecha; con una raya, no realizada; punteada, prevista y sin registro. Ninguna es una falta: es lo que hay.
 */
import { numero } from '@be/domain';
import { memo } from 'react';
import { bordeDe, deLejos, enX, enY, type Alto } from './escala';
import type { ComoFue, PuntoDeUnaSerie, PuntoDeUnDia, Unidad } from './entrenamiento';
import { dondeQuedo } from './entrenamiento';
import { altoDelRiel, LineaConHuecos, type Lienzo } from './marco-del-dibujo';
import { ColumnaEnPunta } from '../../../piezas/columna-en-punta';

/** Las series de una sesión o de una semana. */
export interface Columna {
  readonly desde: string;
  readonly hasta: string;
  readonly hechas: number;
  readonly indicadas: number | null;
}
export type QueSeDibuja =
  | { readonly forma: 'linea'; readonly puntos: readonly PuntoDeUnDia[]; readonly unidad: Unidad | null }
  | { readonly forma: 'series'; readonly puntos: readonly PuntoDeUnaSerie[] }
  | { readonly forma: 'columnas'; readonly columnas: readonly Columna[] };
export interface AlPie {
  readonly dia: string;
  readonly como: ComoFue | 'sin-registro';
}

const ALTO_DEL_PIE = 1.5;
export const lugarDelTrabajo = (l: Lienzo): readonly [number, number] => [altoDelRiel(l.letra) + l.letra * 1.4, l.alto - l.letra * (ALTO_DEL_PIE + 0.75)];
export function valoresDelTrabajo(q: QueSeDibuja): number[] {
  if (q.forma === 'linea') return q.puntos.map((p) => p.valor);
  if (q.forma === 'series') return q.puntos.flatMap((p) => [p.valor, ...(p.indicado ? [p.indicado.min, p.indicado.max] : [])]);
  return q.columnas.flatMap((c) => [c.hechas, c.indicadas ?? 0]);
}

export const DibujoDeEntrenamiento = memo(function DibujoDeEntrenamiento({ lienzo, que, alto, pie }: { lienzo: Lienzo; que: QueSeDibuja; alto: Alto; pie: readonly AlPie[] }) {
  return (
    <>
      {que.forma === 'linea' ? <Linea lienzo={lienzo} alto={alto} que={que} /> : que.forma === 'series' ? <Series lienzo={lienzo} alto={alto} puntos={que.puntos} /> : <Columnas lienzo={lienzo} alto={alto} columnas={que.columnas} />}
      <Pie lienzo={lienzo} pie={pie} />
    </>
  );
});

function Linea({ lienzo: { eje, letra }, alto, que: { puntos, unidad } }: { lienzo: Lienzo; alto: Alto; que: Extract<QueSeDibuja, { forma: 'linea' }> }) {
  const en = puntos.map((p) => ({ ...p, x: enX(eje, p.dia), y: enY(alto, p.valor) }));
  const [primero, ultimo] = [en[0], en.at(-1)];
  const ancho = (t: string): number => t.length * letra * 0.58;
  const dice = (v: number): string => `${numero(v, 2)}${unidad ? ` ${unidad}` : ''}`;
  /** Si la línea pasa por donde iría un texto. */
  const pasa = (x: number, y: number, largo: number): boolean =>
    en.slice(1).some((b, i) => {
      const a = en[i]!;
      const [desde, hasta] = [Math.max(a.x, x), Math.min(b.x, x + largo)];
      if (desde > hasta) return false;
      const enEse = (donde: number): number => (b.x === a.x ? b.y : a.y + ((b.y - a.y) * (donde - a.x)) / (b.x - a.x));
      const [uno, otro] = [enEse(desde), enEse(hasta)];
      return Math.max(uno, otro) > y - letra * 0.9 && Math.min(uno, otro) < y + letra * 0.25;
    });
  // El primer número va arriba de su punto o, si la línea sube por ahí, al lado o abajo. Si se pisa en los tres, no va.
  const sube = primero && en[1] ? Math.max(0, (primero.y - en[1].y) / (en[1].x - primero.x)) : 0;
  const lugarDelPrimero = primero
    ? [
        { x: Math.max(1, primero.x - letra * 0.4), y: primero.y - letra * 0.7 },
        { x: primero.x + letra * 0.7, y: primero.y + letra * (0.92 - 0.7 * Math.min(sube, 0.9)) },
        { x: Math.max(1, primero.x - letra * 0.4), y: primero.y + letra * 1.35 },
      ].find((l) => !pasa(l.x, l.y, ancho(dice(primero.valor))))
    : undefined;
  return (
    <>
      <LineaConHuecos puntos={en} className="be-banda__linea" />
      {en.map((p) => (
        <circle key={`${p.dia}-${p.valor}`} className="be-banda__punto" cx={p.x} cy={p.y} r={deLejos(eje) ? letra * 0.14 : letra * 0.24} />
      ))}
      {primero && ultimo && lugarDelPrimero && primero !== ultimo && ultimo.x - primero.x > ancho(dice(primero.valor)) * 2 ? (
        <text className="be-banda__letra be-banda__letra--fuerte" x={lugarDelPrimero.x} y={lugarDelPrimero.y}>
          {dice(primero.valor)}
        </text>
      ) : null}
      {ultimo ? (
        <text className="be-banda__numero" x={Math.min(eje.ancho - ancho(dice(ultimo.valor)) / 2, Math.max(ancho(dice(ultimo.valor)) / 2, ultimo.x))} y={ultimo.y - letra * 0.7} textAnchor="middle">
          {dice(ultimo.valor)}
        </text>
      ) : null}
    </>
  );
}

function Series({ lienzo: { eje, letra }, alto, puntos }: { lienzo: Lienzo; alto: Alto; puntos: readonly PuntoDeUnaSerie[] }) {
  const dias = [...new Set(puntos.map((p) => p.dia))];
  // Lo que entra entre una sesión y la siguiente: quien lo hace una vez por semana tiene lugar para círculos más grandes.
  const entreDos = dias.slice(1).map((d, i) => Math.abs(enX(eje, d) - enX(eje, dias[i]!))).sort((a, b) => a - b);
  const medio = Math.min(letra * 0.42, Math.max(eje.dia * 0.7, (entreDos[Math.floor(entreDos.length / 2)] ?? letra) * 0.42));
  // Repeticiones y RIR van de a uno. El número va donde no hay series: después de hoy, si ese lugar está.
  const alFinal = eje.fin > eje.hasta;
  return (
    <>
      {alto.marcas.filter(Number.isInteger).map((m) => (
        <g key={m}>
          <line className="be-banda__guia" x1={0} x2={eje.ancho} y1={enY(alto, m)} y2={enY(alto, m)} />
          <text className="be-banda__letra" x={alFinal ? eje.ancho - 2 : 1} y={enY(alto, m) + (alFinal ? letra * 0.34 : -letra * 0.3)} textAnchor={alFinal ? 'end' : 'start'}>
            {numero(m, 1)}
          </text>
        </g>
      ))}
      {dias.map((dia) => {
        const suyos = puntos.filter((p) => p.dia === dia);
        const indicados = suyos.flatMap((p) => p.indicado ?? []);
        const x = enX(eje, dia);
        // Las que dieron lo mismo se dibujan una vez, más grande.
        const juntas = [...new Map(suyos.map((p) => [`${p.valor}|${dondeQuedo(p)}`, p])).values()].map((p) => ({ p, veces: suyos.filter((q) => q.valor === p.valor).length }));
        const [a, b] = indicados.length > 0 ? [enY(alto, Math.max(...indicados.map((i) => i.max))), enY(alto, Math.min(...indicados.map((i) => i.min)))] : [0, 0];
        return (
          <g key={dia}>
            {indicados.length > 0 ? <rect className="be-banda__indicado" x={x - medio} width={medio * 2} y={a - letra * 0.25} height={b - a + letra * 0.5} rx={letra * 0.25} /> : null}
            {juntas.map(({ p, veces }) => (
              <circle key={`${p.valor}|${dondeQuedo(p)}`} className="be-banda__serie" data-donde={dondeQuedo(p)} cx={x} cy={enY(alto, p.valor)} r={Math.min(medio, letra * (0.17 + 0.045 * veces))} />
            ))}
          </g>
        );
      })}
    </>
  );
}

function Columnas({ lienzo: { eje, letra }, alto, columnas }: { lienzo: Lienzo; alto: Alto; columnas: readonly Columna[] }) {
  const cero = enY(alto, 0);
  const ultima = columnas.filter((c) => c.hechas > 0).at(-1);
  return (
    <>
      <line className="be-banda__guia" x1={0} x2={eje.ancho} y1={cero} y2={cero} />
      {columnas.map((c) => {
        const centro = (bordeDe(eje, c.desde) + bordeDe(eje, c.hasta) + eje.dia) / 2;
        const ancho = c.desde === c.hasta ? Math.min(letra * 0.95, Math.max(3, eje.dia * 1.7)) : Math.max(2, (bordeDe(eje, c.hasta) - bordeDe(eje, c.desde) + eje.dia) * 0.72);
        const x = centro - ancho / 2;
        return (
          <g key={c.desde}>
            {c.indicadas ? <rect className="be-banda__contorno" x={x} width={ancho} y={enY(alto, c.indicadas)} height={cero - enY(alto, c.indicadas)} rx={2} /> : null}
            {c.hechas > 0 ? <ColumnaEnPunta className="be-banda__hecho" x={x} ancho={ancho} y={enY(alto, c.hechas)} alto={cero - enY(alto, c.hechas)} /> : null}
            {c === ultima ? (
              <text className="be-banda__numero" x={Math.min(eje.ancho - letra, centro)} y={enY(alto, Math.max(c.hechas, c.indicadas ?? 0)) - letra * 0.45} textAnchor="middle">
                {numero(c.hechas, 1)}
              </text>
            ) : null}
          </g>
        );
      })}
    </>
  );
}

function Pie({ lienzo: { eje, alto, letra, hoy }, pie }: { lienzo: Lienzo; pie: readonly AlPie[] }) {
  const y = alto - letra * 0.72;
  const r = Math.max(1.2, Math.min(letra * 0.27, eje.dia * 0.85));
  const fin = eje.hasta >= hoy ? hoy : eje.hasta;
  return (
    <g>
      <line className="be-banda__guia" x1={0} x2={bordeDe(eje, fin) + eje.dia} y1={y} y2={y} />
      {pie.map((p, i) => {
        const x = enX(eje, p.dia);
        if (p.como === 'no-realizada') return <path key={i} className="be-banda__sesion" data-como={p.como} d={`M${x - r} ${y - r}l${r * 2} ${r * 2}M${x + r} ${y - r}l${-r * 2} ${r * 2}`} />;
        return <circle key={i} className="be-banda__sesion" data-como={p.como} cx={x} cy={y} r={r} />;
      })}
    </g>
  );
}

/** El día del cursor: el valor de ese día, si hubo, marcado en su lugar. */
export function CursorDeEntrenamiento({ lienzo, que, alto, dia, pie }: { lienzo: Lienzo; que: QueSeDibuja; alto: Alto; dia: string; pie: readonly AlPie[] }) {
  const { eje, letra } = lienzo;
  const x = enX(eje, dia);
  const ese = que.forma === 'linea' ? que.puntos.find((p) => p.dia === dia) : null;
  const columna = que.forma === 'columnas' ? que.columnas.find((c) => c.desde <= dia && dia <= c.hasta && c.hechas > 0) : null;
  const aLaIzquierda = x > eje.ancho * 0.72;
  return (
    <g>
      {ese ? (
        <>
          <circle className="be-banda__aca" cx={x} cy={enY(alto, ese.valor)} r={letra * 0.36} />
          <text className="be-banda__numero" x={aLaIzquierda ? x - letra * 0.75 : x + letra * 0.75} y={enY(alto, ese.valor) + letra * 1.35} textAnchor={aLaIzquierda ? 'end' : 'start'}>
            {numero(ese.valor, 2)}
          </text>
        </>
      ) : null}
      {columna ? (
        <text className="be-banda__numero" x={(bordeDe(eje, columna.desde) + bordeDe(eje, columna.hasta) + eje.dia) / 2} y={enY(alto, Math.max(columna.hechas, columna.indicadas ?? 0)) - letra * 0.45} textAnchor="middle">
          {numero(columna.hechas, 1)}
        </text>
      ) : null}
      {pie.some((p) => p.dia === dia) ? <circle className="be-banda__esta" cx={x} cy={lienzo.alto - letra * 0.72} r={letra * 0.55} /> : null}
    </g>
  );
}
