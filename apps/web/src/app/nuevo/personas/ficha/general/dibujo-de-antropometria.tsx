/**
 * La banda de Antropometría, dibujada: cada toma en su día.
 * - **El peso en partes:** grasa, músculo y resto apilados desde cero, con una cinta entre una toma y la siguiente que solo une: entre
 *   dos tomas no se sabe. Si falta la masa muscular, músculo y resto van juntos y rayados.
 * - **Una medida, o la suma de pliegues:** un punto por toma. La línea une las que se pueden comparar; si cambió el método o el
 *   protocolo, se corta.
 * - **El peso de su balanza:** un círculo hueco por día, en la misma escala. No se une con nada ni corrige a la toma: son dos instrumentos.
 */
import { numero } from '@be/domain';
import { memo } from 'react';
import type { Composicion, Toma } from './antropometria';
import type { PuntoDeUnDia } from './entrenamiento';
import { enX, enY, type Alto, type Eje } from './escala';
import { altoDelRiel, type Lienzo } from './marco-del-dibujo';
import { ColumnaEnPunta } from '../../../piezas/columna-en-punta';

export type QueSeMide =
  | { readonly forma: 'partes'; readonly tomas: readonly Composicion[]; readonly enPorcentaje: boolean }
  | { readonly forma: 'medida'; readonly codigo: string; readonly tomas: readonly Toma[]; /** Lo que cargó ella, día por día. */ readonly balanza: readonly PuntoDeUnDia[] };
export const lugarDeLasTomas = (l: Lienzo): readonly [number, number] => [altoDelRiel(l.letra) + l.letra * 0.4, l.alto - l.letra * 0.4];
export const valoresDeLasTomas = (q: QueSeMide): number[] => (q.forma === 'partes' ? (q.enPorcentaje ? [100] : q.tomas.map((t) => t.peso)) : [...q.tomas.flatMap((t) => t.medidas.get(q.codigo)?.valor ?? []), ...q.balanza.map((b) => b.valor)]);

export const PARTES = ['grasa', 'musculo', 'resto'] as const;
export type ParteDelPeso = (typeof PARTES)[number];
export const NOMBRE_DE_LA_PARTE: Readonly<Record<ParteDelPeso, string>> = { grasa: 'Grasa', musculo: 'Músculo', resto: 'Resto' };

export const DibujoDeAntropometria = memo(function DibujoDeAntropometria({ lienzo, que, alto }: { lienzo: Lienzo; que: QueSeMide; alto: Alto }) {
  return que.forma === 'partes' ? <Partes lienzo={lienzo} alto={alto} que={que} /> : <UnaMedida lienzo={lienzo} alto={alto} que={que} />;
});

/** El ancho de cada toma: el que entra sin tocar a la de al lado. */
function anchoDe(eje: Eje, dias: readonly string[], letra: number): number {
  const entre = dias.slice(1).map((d, i) => enX(eje, d) - enX(eje, dias[i]));
  return Math.max(5, Math.min(letra * 3.6, ...entre.filter((x) => x > 0).map((x) => x * 0.62)));
}
const alturas = (t: Composicion, alto: Alto, enPorcentaje: boolean) => {
  const de = (n: number): number => enY(alto, enPorcentaje ? (n / t.peso) * 100 : n);
  const [abajo, resto, musculo] = [de(0), de(t.resto), de(t.resto + (t.musculo ?? 0))];
  return { grasa: [de(t.peso), musculo], musculo: [musculo, resto], resto: [resto, abajo] } as const;
};

function Partes({ lienzo: { eje, letra }, alto, que: { tomas, enPorcentaje } }: { lienzo: Lienzo; alto: Alto; que: Extract<QueSeMide, { forma: 'partes' }> }) {
  const ancho = anchoDe(
    eje,
    tomas.map((t) => t.toma.dia),
    letra,
  );
  const conNumeros = ancho >= letra * 2.4;
  const lugar = (t: Composicion): number => Math.min(eje.ancho - ancho / 2, Math.max(ancho / 2, enX(eje, t.toma.dia)));
  // El total va arriba de cada una si entran todos; si no, de la primera y la última.
  const conTotal = (i: number): boolean => conNumeros || i === 0 || i === tomas.length - 1;
  return (
    <>
      {tomas.slice(1).map((t, i) => {
        const antes = tomas[i];
        const [a, b] = [alturas(antes, alto, enPorcentaje), alturas(t, alto, enPorcentaje)];
        const [x1, x2] = [lugar(antes) + ancho / 2, lugar(t) - ancho / 2];
        return x2 <= x1
          ? null
          : PARTES.filter((p) => p === 'grasa' || (antes.musculo !== null && t.musculo !== null)).map((p) => <path key={`${t.toma.id}-${p}`} className="be-banda__cinta" data-parte={p} d={`M${x1} ${a[p][0]}L${x2} ${b[p][0]}L${x2} ${b[p][1]}L${x1} ${a[p][1]}Z`} />);
      })}
      {tomas.map((t, i) => {
        const y = alturas(t, alto, enPorcentaje);
        const x = lugar(t) - ancho / 2;
        return (
          <g key={t.toma.id}>
            {PARTES.filter((p) => p !== 'musculo' || t.musculo !== null).map((p) => {
              const valor = t[p] ?? 0;
              return (
                <g key={p}>
                  <ColumnaEnPunta className="be-banda__parte" data-parte={p} data-sin-separar={p === 'resto' && t.musculo === null ? '' : undefined} x={x} ancho={ancho} y={y[p][0] + 0.75} alto={y[p][1] - y[p][0] - 1.5} />
                  {conNumeros && y[p][1] - y[p][0] > letra * 1.3 ? (
                    <text className="be-banda__adentro" x={x + ancho / 2} y={(y[p][0] + y[p][1]) / 2 + letra * 0.35} textAnchor="middle">
                      {numero(enPorcentaje ? (valor / t.peso) * 100 : valor, 1)}
                    </text>
                  ) : null}
                </g>
              );
            })}
            {conTotal(i) && !enPorcentaje ? (
              <text className="be-banda__numero" x={Math.min(eje.ancho - letra * 2.1, Math.max(letra * 2.1, x + ancho / 2))} y={y.grasa[0] - letra * 0.4} textAnchor="middle">
                {numero(t.peso, 1)}
              </text>
            ) : null}
          </g>
        );
      })}
    </>
  );
}

function UnaMedida({ lienzo: { eje, letra }, alto, que: { codigo, tomas, balanza } }: { lienzo: Lienzo; alto: Alto; que: Extract<QueSeMide, { forma: 'medida' }> }) {
  const puntos = tomas.flatMap((t) => {
    const o = t.medidas.get(codigo);
    return o ? [{ id: t.id, o, x: enX(eje, t.dia), y: enY(alto, o.valor) }] : [];
  });
  const separados = puntos.every((p, i) => i === 0 || p.x - puntos[i - 1].x > letra * 3.4);
  const medio = letra * 1.7;
  /** El número va arriba de su punto, corrido hacia el lado por donde la línea no sube. */
  const donde = (i: number): { x: number; y: number; ancla: 'start' | 'middle' | 'end' } => {
    const p = puntos[i]!;
    const sube = (q: (typeof puntos)[number] | undefined): boolean => q !== undefined && q.o.comparable === p.o.comparable && ((p.y - q.y) / Math.abs(p.x - q.x)) * medio > letra * 0.45;
    const [deAntes, despues] = [sube(puntos[i - 1]), sube(puntos[i + 1])];
    if (deAntes && despues && p.y < alto.abajo - letra) return { x: p.x, y: p.y + letra * 1.4, ancla: 'middle' };
    if (deAntes && !despues && p.x + letra * 0.4 + medio * 2 < eje.ancho) return { x: p.x + letra * 0.4, y: p.y - letra * 0.55, ancla: 'start' };
    if (despues && !deAntes && p.x - letra * 0.4 - medio * 2 > 0) return { x: p.x - letra * 0.4, y: p.y - letra * 0.55, ancla: 'end' };
    return { x: Math.min(eje.ancho - medio, Math.max(medio, p.x)), y: p.y - letra * 0.75, ancla: 'middle' };
  };
  return (
    <>
      {balanza.map((b) => (
        <circle key={b.dia} className="be-banda__de-la-balanza" cx={enX(eje, b.dia)} cy={enY(alto, b.valor)} r={Math.max(1.5, Math.min(letra * 0.24, eje.dia * 0.45))} />
      ))}
      {puntos.slice(1).map((p, i) => (p.o.comparable === puntos[i].o.comparable ? <path key={p.id} className="be-banda__linea" d={`M${puntos[i].x} ${puntos[i].y}L${p.x} ${p.y}`} /> : null))}
      {puntos.map((p, i) => (
        <g key={p.id}>
          <circle className="be-banda__punto" cx={p.x} cy={p.y} r={letra * 0.32} />
          {separados || i === 0 || i === puntos.length - 1 ? (
            <text className="be-banda__numero" x={donde(i).x} y={donde(i).y} textAnchor={donde(i).ancla}>
              {numero(p.o.valor, 1)}
            </text>
          ) : null}
        </g>
      ))}
    </>
  );
}

/** La toma que vale ese día, la última hasta ahí, señalada; y lo de su balanza, si ese día lo cargó. */
export function CursorDeAntropometria({ lienzo: { eje, letra }, que, alto, toma, dia }: { lienzo: Lienzo; que: QueSeMide; alto: Alto; toma: string | null; dia: string }) {
  if (que.forma === 'medida') {
    const t = que.tomas.find((x) => x.id === toma);
    const o = t?.medidas.get(que.codigo);
    const suyo = que.balanza.find((b) => b.dia === dia);
    return (
      <>
        {suyo ? <circle className="be-banda__esta" cx={enX(eje, dia)} cy={enY(alto, suyo.valor)} r={letra * 0.42} /> : null}
        {t && o ? <circle className="be-banda__aca" cx={enX(eje, t.dia)} cy={enY(alto, o.valor)} r={letra * 0.45} /> : null}
      </>
    );
  }
  const t = que.tomas.find((x) => x.toma.id === toma);
  if (!t) return null;
  const ancho = anchoDe(
    eje,
    que.tomas.map((x) => x.toma.dia),
    letra,
  );
  const x = Math.min(eje.ancho - ancho / 2, Math.max(ancho / 2, enX(eje, t.toma.dia)));
  const y = alturas(t, alto, que.enPorcentaje);
  return <rect className="be-banda__esta" x={x - ancho / 2 - 1.5} width={ancho + 3} y={y.grasa[0] - 1} height={y.resto[1] - y.grasa[0] + 2} rx={4} />;
}
