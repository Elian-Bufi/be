/**
 * Los dibujos de la línea del tiempo, uno por área. Van en un lienzo de 1000 por 100 que se estira a lo que mida su lugar: así
 * salen enteros del servidor, sin medir nada, y sirven igual en la línea grande, en el PDF y en la imagen del teléfono. Los puntos
 * y los textos van en HTML encima, sin deformarse.
 */
import { ColumnaEnPunta } from '../../app/nuevo/piezas/columna-en-punta';
import type { CSSProperties } from 'react';
import { caloriasDel, kilosDel, nn, objetivosDel, semanasDeCalorias, sentadillaDel, tomasDel, type Movimiento, type Seguimiento, type Tramo } from './cuentas';

export type Banda = 'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA';
export const BANDAS: readonly Banda[] = ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'];

/** Dónde cae un día, en porcentaje del ancho. El último día ocupa su lugar entero. */
export const lugar = ([a, b]: Tramo, d: number): number => ((d - a) / (b - a + 1)) * 100;
const adentro = ([a, b]: Tramo, d: number): boolean => d >= a && d <= b;
const f = (v: number): string => v.toFixed(1);

interface Escala {
  readonly y: (v: number) => number;
}
function escala(valores: readonly number[], aire = 0.18): Escala {
  const [menor, mayor] = [Math.min(...valores), Math.max(...valores)];
  const alto = mayor - menor || 1;
  const [piso, techo] = [menor - alto * aire, mayor + alto * aire];
  return { y: (v) => 100 - ((v - piso) / (techo - piso)) * 100 };
}

function Punto({ x, y, fuera }: { x: number; y: number; fuera: boolean }) {
  return <i className="po-punto" data-fuera={fuera ? '' : undefined} style={{ left: `${f(x)}%`, top: `${f(y)}%` }} />;
}

function Calorias({ s, v, sel }: { s: Seguimiento; v: Tramo; sel: Tramo }) {
  const semanas = semanasDeCalorias(s);
  const { y } = escala([...semanas.flatMap((w) => w.promedio ?? []), ...s.objetivos.map(([, k]) => k)], 0.08);
  const x = (d: number) => lugar(v, d) * 10;
  const puntos = semanas.filter((w) => w.promedio !== null && adentro([v[0], v[1] + 1], w.semana * 7 + 3.5)).map((w) => ({ d: w.semana * 7 + 3.5, semana: w.semana, y: y(w.promedio ?? 0) }));
  const tramos = s.objetivos.map(([d, k], i) => ({ de: Math.max(v[0], d), a: Math.min(v[1] + 1, s.objetivos[i + 1]?.[0] ?? v[1] + 1), k })).filter((t) => t.a > t.de);
  return (
    <>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
        <path className="po-objetivo" d={tramos.map((t) => `M${f(x(t.de))} ${f(y(t.k))}H${f(x(t.a))}`).join('')} />
        {/* El objetivo, un renglón por cada uno. La línea une las semanas; donde faltan días completos, va más fina y tenue. */}
        {puntos.slice(1).map((p, i) => {
          const antes = puntos[i];
          if (!antes) return null;
          return <path key={p.semana} className="po-linea-n" data-hueco={p.semana - antes.semana > 1 ? '' : undefined} data-fuera={adentro(sel, p.d) && adentro(sel, antes.d) ? undefined : ''} d={`M${f(x(antes.d))} ${f(antes.y)}L${f(x(p.d))} ${f(p.y)}`} />;
        })}
      </svg>
      {puntos.map((p) => (
        <Punto key={p.semana} x={lugar(v, p.d)} y={p.y} fuera={!adentro(sel, p.d)} />
      ))}
    </>
  );
}

function Kilos({ s, v, sel }: { s: Seguimiento; v: Tramo; sel: Tramo }) {
  const tope = Math.max(...s.kilos.map(([, k]) => k)) * 1.06;
  const ancho = (7 / (v[1] - v[0] + 1)) * 1000;
  return (
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
      {s.kilos
        .filter(([w]) => w * 7 >= v[0] && w * 7 + 6 <= v[1] + 3)
        .map(([w, k]) => (
          <ColumnaEnPunta key={w} estirada className="po-columna" data-fuera={w * 7 >= sel[0] && w * 7 + 6 <= sel[1] ? undefined : ''} x={lugar(v, w * 7) * 10 + ancho * 0.14} ancho={ancho * 0.72} y={100 - (k / tope) * 100} alto={(k / tope) * 100} />
        ))}
    </svg>
  );
}

function Recorrido({ puntos, v, sel, clase }: { puntos: readonly (readonly [number, number])[]; v: Tramo; sel: Tramo; clase: string }) {
  const { y } = escala(puntos.map(([, k]) => k));
  const vistos = puntos.filter(([d]) => adentro(v, d));
  return (
    <>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
        {vistos.slice(1).map(([d, k], i) => {
          const antes = vistos[i];
          return antes ? <path key={d} className={clase} data-fuera={adentro(sel, d) && adentro(sel, antes[0]) ? undefined : ''} d={`M${f(lugar(v, antes[0]) * 10)} ${f(y(antes[1]))}L${f(lugar(v, d) * 10)} ${f(y(k))}`} /> : null;
        })}
      </svg>
      {vistos.map(([d, k]) => (
        <Punto key={d} x={lugar(v, d)} y={y(k)} fuera={!adentro(sel, d)} />
      ))}
    </>
  );
}

/** El dibujo de un área entre dos fechas; lo que queda fuera de lo marcado, más tenue. */
export function DibujoDelArea({ s, banda, ventana, sel, movimiento }: { s: Seguimiento; banda: Banda; ventana: Tramo; sel: Tramo; movimiento: Movimiento }) {
  if (banda === 'NUTRICION') return <Calorias s={s} v={ventana} sel={sel} />;
  if (banda === 'ANTROPOMETRIA') return <Recorrido puntos={s.tomas.map((t) => [t.d, t.peso])} v={ventana} sel={sel} clase="po-linea-a" />;
  return movimiento === 'todo' ? <Kilos s={s} v={ventana} sel={sel} /> : <Recorrido puntos={s.sentadilla.map(([d, k]) => [d, k])} v={ventana} sel={sel} clase="po-linea-e" />;
}

export interface Dato {
  readonly cifra: string;
  readonly unidad: string;
  readonly nota: string;
}

/** El número de cada área en lo marcado, con su base al lado. */
export function datoDelArea(s: Seguimiento, banda: Banda, sel: Tramo, movimiento: Movimiento): Dato {
  if (banda === 'NUTRICION') {
    const { promedio, dias } = caloriasDel(s, sel);
    const l = objetivosDel(s, sel);
    const objetivo = l.length > 2 ? `objetivos, ${nn(Math.min(...l))} a ${nn(Math.max(...l))}` : `objetivo ${l.map((k) => nn(k)).join(' a ')}`;
    if (promedio === null) return { cifra: '—', unidad: '', nota: `Ningún día completo; ${objetivo}` };
    return { cifra: nn(promedio), unidad: 'kcal por día', nota: `${dias} ${dias === 1 ? 'día completo' : 'días completos'}; ${objetivo}` };
  }
  if (banda === 'ENTRENAMIENTO') {
    if (movimiento === 'sentadilla') {
      const l = sentadillaDel(s, sel);
      const [primera, ultima] = [l[0], l.at(-1)];
      if (!primera || !ultima) return { cifra: '—', unidad: '', nota: 'Sin sentadilla registrada' };
      return { cifra: nn(ultima[1]), unidad: `kg × ${ultima[2]}`, nota: `${l.length} ${l.length === 1 ? 'sesión' : 'sesiones'}; la primera, ${nn(primera[1])} × ${primera[2]}` };
    }
    const l = kilosDel(s, sel);
    const [primera, ultima] = [l[0], l.at(-1)];
    if (!primera || !ultima) return { cifra: '—', unidad: '', nota: 'Sin sesiones registradas' };
    return { cifra: nn(ultima[1]), unidad: 'kg en la semana', nota: l.length === 1 ? 'Carga por repeticiones, en total' : `La última marcada; la primera, ${nn(primera[1])}` };
  }
  const l = tomasDel(s, sel);
  const [primera, ultima] = [l[0], l.at(-1)];
  if (!primera || !ultima) return { cifra: '—', unidad: '', nota: 'Sin tomas en estas semanas' };
  return { cifra: nn(ultima.peso), unidad: 'kg', nota: l.length === 1 ? 'Una toma en estas semanas' : `En ${l.length} tomas; la primera, ${nn(primera.peso)}` };
}

export const enSuLugar = (ventana: Tramo, [a, b]: Tramo): CSSProperties => ({ left: `${f(lugar(ventana, a))}%`, width: `${f(lugar(ventana, b + 1) - lugar(ventana, a))}%` });
