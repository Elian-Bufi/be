'use client';

/**
 * El dibujo de una lámina de la portada (maqueta A, aprobada por Dirección el 2026-12-02): cinco gráficos propios en SVG,
 * a escala, con fechas de calendario y datos de muestra (`muestra.ts`): cuatro semanas de comidas, la sentadilla serie
 * por serie, la composición en cada toma, la evolución de cada medida y el registro diario.
 * - Cada uno se dibuja al ancho de su lámina (con un ancho de partida para el HTML del servidor), así el texto no se
 *   deforma y en el teléfono se reacomoda.
 * - Es una imagen con su título y su resumen (`<title>` y `<desc>`); los datos, además, en una tabla debajo
 *   (`datos-de-la-lamina.tsx`) cuando la lámina la tiene.
 * - Al pasar el puntero (o tocar), un globo dice lo de esa columna. El globo repite lo que ya dicen el resumen y la tabla:
 *   no es la única forma de leerlo.
 */
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import {
  COMIDAS,
  COMIDAS_DE_NOVIEMBRE,
  conSigno,
  diaDeLaSemana,
  diaDeNoviembre,
  fechaConDia,
  fechaCorta,
  kcalDelDia,
  kg,
  masaLibre,
  numero,
  porcentajeDeGrasa,
  RANGO_DEL_PLAN,
  REGISTRO_DIARIO,
  SERIES_DE_NOVIEMBRE,
  TOMAS,
} from './muestra';

export type Grafico = 'nutricion' | 'series' | 'composicion' | 'medidas' | 'diario';

interface Columna {
  readonly x: number;
  readonly y: number;
  readonly titulo: string;
  readonly lineas: readonly string[];
}

interface Dibujo {
  readonly H: number;
  readonly contenido: ReactNode;
  readonly columnas: readonly Columna[];
  readonly alto: readonly [number, number];
}

const f1 = (n: number) => n.toFixed(1);

function LineaH({ x1, x2, y, clase }: { x1: number; x2: number; y: number; clase: string }) {
  return <line className={clase} x1={f1(x1)} x2={f1(x2)} y1={f1(y)} y2={f1(y)} />;
}

function Texto({ x, y, children, clase, centro = false }: { x: number; y: number; children: ReactNode; clase?: string; centro?: boolean }) {
  return (
    <text x={f1(x)} y={f1(y)} className={clase} textAnchor={centro ? 'middle' : undefined}>
      {children}
    </text>
  );
}

/** Una barra con la punta redondeada y la base recta. */
function Barra({ x, y, w, h, color, radio }: { x: number; y: number; w: number; h: number; color: string; radio: number }) {
  if (h <= 0) return null;
  const r = Math.min(radio, w / 2, h);
  const d = `M${f1(x)} ${f1(y + h)}V${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}H${f1(x + w - r)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + r)}V${f1(y + h)}Z`;
  return <path fill={color} d={d} />;
}

/** Los lunes de las cuatro semanas de noviembre, debajo del eje. */
function EjeDeDias({ x, y }: { x: (i: number) => number; y: number }) {
  return (
    <>
      {Array.from({ length: 28 }, (_, i) => i)
        .filter((i) => diaDeNoviembre(i).getDay() === 1)
        .map((i) => (
          <Texto key={i} x={x(i)} y={y} centro>
            {diaDeNoviembre(i).getDate()}
            {i === 0 ? ' nov' : ''}
          </Texto>
        ))}
    </>
  );
}

/** Los fines de semana, con una banda muy tenue. */
function FinesDeSemana({ izq, cw, alto, opacidad }: { izq: number; cw: number; alto: number; opacidad: number }) {
  return (
    <>
      {Array.from({ length: 28 }, (_, i) => i)
        .filter((i) => i % 7 >= 5)
        .map((i) => (
          <rect key={i} x={f1(izq + cw * i)} y="0" width={f1(cw)} height={f1(alto)} fill="var(--pt-banda)" opacity={opacidad} />
        ))}
    </>
  );
}

function nutricion(W: number): Dibujo {
  const angosto = W < 520;
  const izq = angosto ? 30 : 74;
  const der = 46;
  const cw = (W - izq - der) / 28;
  const x = (i: number) => izq + cw * (i + 0.5);
  const fila = Math.max(14, Math.min(20, cw * 1.05));
  const arriba = 6;
  const bTop = arriba + fila * 4 + 30;
  const bH = angosto ? 120 : 150;
  const max = 2400;
  const y = (v: number) => bTop + bH - (v / max) * bH;
  const H = bTop + bH + 26;
  const bw = Math.max(3, Math.min(14, cw * 0.56));
  const [desde, hasta] = RANGO_DEL_PLAN;
  const columnas: Columna[] = [];
  const barras: ReactNode[] = [];
  for (let j = 0; j < 28; j++) {
    const kc = kcalDelDia(j);
    barras.push(<Barra key={j} x={x(j) - bw / 2} y={y(kc)} w={bw} h={bTop + bH - y(kc)} color="var(--pt-area-n)" radio={3} />);
    const dia = COMIDAS_DE_NOVIEMBRE[j]!;
    const reg = dia.filter((e) => e === 'registrada').length;
    const dif = dia.filter((e) => e === 'diferente').length;
    columnas.push({
      x: x(j),
      y: Math.min(y(kc), bTop) - 4,
      titulo: fechaConDia(diaDeNoviembre(j)),
      lineas: [
        `${reg} de 4 comidas registradas${dif ? ` · ${dif} diferente${dif > 1 ? 's' : ''}` : ''}`,
        `${numero(kc)} kcal de las opciones registradas`,
        `Rango del plan: ${numero(desde)} a ${numero(hasta)} kcal`,
      ],
    });
  }
  const contenido = (
    <>
      <FinesDeSemana izq={izq} cw={cw} alto={H - 18} opacidad={0.55} />
      {COMIDAS.map(([nombre], k) => {
        const yy = arriba + fila * (k + 0.5);
        const r = Math.min(5, cw * 0.32);
        return (
          <g key={nombre}>
            <Texto x={0} y={yy + 3.5}>
              {angosto ? nombre.slice(0, 3) : nombre}
            </Texto>
            {COMIDAS_DE_NOVIEMBRE.map((dia, i) => {
              const e = dia[k];
              const cx = x(i);
              if (e === 'registrada') return <circle key={i} cx={f1(cx)} cy={f1(yy)} r={f1(r)} fill="var(--pt-area-n)" />;
              if (e === 'diferente')
                return (
                  <g key={i}>
                    <circle cx={f1(cx)} cy={f1(yy)} r={f1(r - 0.6)} fill="none" stroke="var(--pt-area-n)" strokeWidth="1.4" />
                    <line x1={f1(cx - r * 0.72)} y1={f1(yy + r * 0.72)} x2={f1(cx + r * 0.72)} y2={f1(yy - r * 0.72)} stroke="var(--pt-area-n)" strokeWidth="1.4" />
                  </g>
                );
              return <circle key={i} cx={f1(cx)} cy={f1(yy)} r="1.7" fill="var(--pt-linea-fuerte)" />;
            })}
          </g>
        );
      })}
      {[0, 1000, 2000].map((v) => (
        <g key={v}>
          <LineaH x1={izq} x2={W - der} y={y(v)} clase={v ? 'pt-g-grilla' : 'pt-g-base'} />
          <Texto x={W - der + 8} y={y(v) + 3.5}>
            {numero(v)}
          </Texto>
        </g>
      ))}
      <rect className="pt-g-rango" x={f1(izq)} y={f1(y(hasta))} width={f1(W - izq - der)} height={f1(y(desde) - y(hasta))} />
      <LineaH x1={izq} x2={W - der} y={y(hasta)} clase="pt-g-rango-borde" />
      <LineaH x1={izq} x2={W - der} y={y(desde)} clase="pt-g-rango-borde" />
      <Texto x={0} y={y((desde + hasta) / 2) + 3.5}>
        Rango
      </Texto>
      <Texto x={0} y={bTop + 3} clase="pt-t-fuerte">
        kcal
      </Texto>
      {barras}
      <EjeDeDias x={x} y={H - 6} />
    </>
  );
  return { H, contenido, columnas, alto: [0, H - 18] };
}

function series(W: number): Dibujo {
  const izq = 6;
  const der = 44;
  const arriba = 22;
  const alto = W < 520 ? 190 : 230;
  const H = arriba + alto + 40;
  const min = 47.5;
  const max = 57.5;
  const n = SERIES_DE_NOVIEMBRE.length;
  const cw = (W - izq - der) / n;
  const y = (v: number) => arriba + (1 - (v - min) / (max - min)) * alto;
  const columnas: Columna[] = [];
  const ultima = SERIES_DE_NOVIEMBRE[n - 1]!;
  const contenido = (
    <>
      {[50, 52.5, 55, 57.5].map((v) => (
        <g key={v}>
          <LineaH x1={izq} x2={W - der} y={y(v)} clase="pt-g-grilla" />
          <Texto x={W - der + 8} y={y(v) + 3.5}>
            {kg(v)}
          </Texto>
        </g>
      ))}
      <Texto x={W - der + 8} y={arriba - 10} clase="pt-t-fuerte">
        kg
      </Texto>
      {SERIES_DE_NOVIEMBRE.map((s, k) => {
        const x0 = izq + cw * k;
        const paso = Math.min(16, (cw - 16) / 4);
        const medio = x0 + cw / 2;
        const f = diaDeNoviembre(s.dia);
        const distintas = s.hecho.filter((sh) => sh[0] !== s.plan[0] || sh[1] !== s.plan[1]).length;
        columnas.push({
          x: medio,
          y: y(s.plan[0]) - 12,
          titulo: fechaConDia(f),
          lineas: [
            `Indicado: 4 × ${s.plan[1]} con ${kg(s.plan[0])} kg`,
            ...s.hecho.map((sh, j) => `Serie ${j + 1}: ${kg(sh[0])} kg × ${sh[1]}`),
            distintas ? `${distintas} serie distinta del plan` : 'Las cuatro, como el plan',
          ],
        });
        return (
          <g key={s.dia}>
            {k % 2 === 0 ? (
              <>
                <line x1={f1(x0)} x2={f1(x0)} y1={f1(arriba - 6)} y2={f1(arriba + alto)} stroke="var(--pt-linea-fuerte)" strokeDasharray="3 3" />
                <Texto x={x0 + 5} y={arriba - 8}>
                  {`4 × ${s.plan[1]}`}
                </Texto>
              </>
            ) : null}
            {s.hecho.map((sh, j) => {
              const cx = medio + (j - 1.5) * paso;
              return (
                <g key={j}>
                  <circle cx={f1(cx)} cy={f1(y(s.plan[0]))} r="5.5" fill="var(--pt-papel)" stroke="var(--pt-tenue)" strokeWidth="1.3" />
                  <circle cx={f1(cx)} cy={f1(y(sh[0]))} r="3.6" fill="var(--pt-area-e)" />
                  {sh[0] !== s.plan[0] ? <line x1={f1(cx)} x2={f1(cx)} y1={f1(y(s.plan[0]) + 5.5)} y2={f1(y(sh[0]) - 3.6)} stroke="var(--pt-tenue)" strokeWidth="1" /> : null}
                </g>
              );
            })}
            <Texto x={medio} y={arriba + alto + 18} centro>
              {cw < 70 ? String(f.getDate()) : `${diaDeLaSemana(f)} ${f.getDate()}`}
            </Texto>
          </g>
        );
      })}
      <Texto x={izq} y={H - 4}>
        nov · lunes y jueves
      </Texto>
      <text className="pt-t-valor" x={f1(izq + cw * (n - 0.5))} y={f1(y(ultima.plan[0]) - 13)} textAnchor="middle">
        {kg(ultima.plan[0])} kg
      </text>
    </>
  );
  return { H, contenido, columnas, alto: [arriba - 6, arriba + alto] };
}

function composicion(W: number): Dibujo {
  const izq = 34;
  const der = 8;
  const arriba = 26;
  const alto = 220;
  const H = arriba + alto + 40;
  const max = 80;
  const y = (v: number) => arriba + (1 - v / max) * alto;
  const n = TOMAS.length;
  const cw = (W - izq - der) / n;
  const bw = Math.min(46, cw * 0.46);
  const columnas: Columna[] = [];
  const contenido = (
    <>
      {[0, 20, 40, 60, 80].map((v) => (
        <g key={v}>
          <LineaH x1={izq} x2={W - der} y={y(v)} clase={v ? 'pt-g-grilla' : 'pt-g-base'} />
          <Texto x={0} y={y(v) + 3.5}>
            {v}
          </Texto>
        </g>
      ))}
      <Texto x={0} y={arriba - 14} clase="pt-t-fuerte">
        kg
      </Texto>
      {TOMAS.map((t, k) => {
        const cx = izq + cw * (k + 0.5);
        const libre = masaLibre(t);
        const grasa = porcentajeDeGrasa(t);
        columnas.push({
          x: cx,
          y: y(t.peso) - 26,
          titulo: `Toma del ${fechaCorta(t.fecha)}`,
          lineas: [`Peso: ${numero(t.peso, 1)} kg`, `Masa libre de grasa: ${numero(libre, 1)} kg`, `Masa grasa: ${numero(t.grasa, 1)} kg (${numero(grasa, 1)} %)`, 'Método: Durnin y Womersley'],
        });
        // La masa libre abajo; arriba, separada por 2 px de papel, la masa grasa con la punta redondeada.
        return (
          <g key={k}>
            <rect x={f1(cx - bw / 2)} y={f1(y(libre))} width={f1(bw)} height={f1(y(0) - y(libre))} fill="var(--pt-libre)" />
            <Barra x={cx - bw / 2} y={y(t.peso)} w={bw} h={y(libre) - y(t.peso) - 2} color="var(--pt-grasa)" radio={4} />
            <text className="pt-t-valor" x={f1(cx)} y={f1(y(t.peso) - 8)} textAnchor="middle">
              {numero(t.peso, 1)}
            </text>
            <Texto x={cx} y={H - 18} centro>
              {fechaCorta(t.fecha)}
            </Texto>
            <Texto x={cx} y={H - 4} centro>
              {`${numero(grasa, 1)} %`}
            </Texto>
          </g>
        );
      })}
    </>
  );
  return { H, contenido, columnas, alto: [arriba, arriba + alto] };
}

const MEDIDAS = [
  ['Perímetro de cintura', 'cintura', 'cm', 75.8, 79],
  ['Σ 8 pliegues', 'pliegues', 'mm', 84, 98],
] as const;

function medidas(W: number): Dibujo {
  // Dos medidas: lado a lado en lo ancho, una debajo de la otra en el teléfono.
  const dos = W >= 620;
  const gap = 48;
  const bw = dos ? (W - gap) / 2 : W;
  const alto = 96;
  const cab = 62;
  let H = 0;
  const columnas: Columna[] = [];
  const bloques = MEDIDAS.map(([nombre, clave, unidad, min, max], b) => {
    const x0 = dos ? b * (bw + gap) : 0;
    const top = dos ? cab : b * (alto + cab + 44) + cab;
    const izq = x0 + 10;
    const der = x0 + bw - 10;
    const y = (v: number) => top + (1 - (v - min) / (max - min)) * alto;
    const cw = (der - izq) / TOMAS.length;
    const x = (k: number) => izq + cw * (k + 0.5);
    const v0 = TOMAS[0][clave];
    const vn = TOMAS[3][clave];
    const vp = TOMAS[2][clave];
    const d = TOMAS.map((t, k) => `${k ? 'L' : 'M'}${f1(x(k))} ${f1(y(t[clave]))}`).join('');
    H = Math.max(H, top + alto + 30);
    return (
      <g key={clave}>
        <text x={f1(x0)} y={top - 44} className="pt-t-fuerte">
          {nombre} · {unidad}
        </text>
        <text x={f1(x0)} y={top - 27}>
          {conSigno(vn - v0, 1)} desde la primera · {conSigno(vn - vp, 1)} desde la anterior
        </text>
        {[min, (min + max) / 2, max].map((v, i) => (
          <LineaH key={i} x1={x0} x2={x0 + bw} y={y(v)} clase={i ? 'pt-g-grilla' : 'pt-g-base'} />
        ))}
        <path d={`${d}L${f1(x(3))} ${f1(y(min))}L${f1(x(0))} ${f1(y(min))}Z`} fill="var(--pt-area-a)" opacity=".07" />
        <path d={d} fill="none" stroke="var(--pt-area-a)" strokeWidth="2" strokeLinejoin="round" />
        {TOMAS.map((t, k) => {
          const cx = x(k);
          const cy = y(t[clave]);
          if (dos || b === 0)
            columnas.push({ x: cx, y: top - 10, titulo: `Toma del ${fechaCorta(t.fecha)}`, lineas: [`Cintura: ${numero(t.cintura, 1)} cm`, `Σ 8 pliegues: ${numero(t.pliegues, 1)} mm`] });
          return (
            <g key={k}>
              <rect x={f1(cx - 4.5)} y={f1(cy - 4.5)} width="9" height="9" transform={`rotate(45 ${f1(cx)} ${f1(cy)})`} fill="var(--pt-area-a)" stroke="var(--pt-papel)" strokeWidth="2" />
              <text className="pt-t-valor" x={f1(cx)} y={f1(cy - 11)} textAnchor="middle">
                {numero(t[clave], 1)}
              </text>
              {dos || b === 1 ? (
                <Texto x={cx} y={top + alto + 22} centro>
                  {fechaCorta(t.fecha)}
                </Texto>
              ) : null}
            </g>
          );
        })}
      </g>
    );
  });
  return { H, contenido: <>{bloques}</>, columnas, alto: [cab - 8, H - 24] };
}

const FILAS_DEL_DIARIO = [
  { nombre: 'Pasos', clave: 'pasos', min: 0, max: 12000, marcas: [0, 6000, 12000], alto: 64, tipo: 'barra', color: 'var(--pt-acento)' },
  { nombre: 'Sueño', clave: 'sueno', min: 0, max: 9, marcas: [0, 4, 8], alto: 52, tipo: 'barra', color: 'var(--pt-area-a)' },
  { nombre: 'Peso', clave: 'peso', min: 72.5, max: 73.6, marcas: [72.6, 73.4], alto: 44, tipo: 'punto', color: 'var(--pt-area-n)' },
] as const;

function diario(W: number): Dibujo {
  const angosto = W < 520;
  const izq = angosto ? 0 : 64;
  const der = 50;
  const cw = (W - izq - der) / 28;
  const x = (i: number) => izq + cw * (i + 0.5);
  const arribaRotulo = angosto ? 18 : 0;
  const bw = Math.max(2.5, Math.min(10, cw * 0.5));
  let top = 8;
  const filas = FILAS_DEL_DIARIO.map((fl) => {
    const rotulo = (
      <Texto x={0} y={top + (angosto ? 9 : 10)} clase="pt-t-fuerte">
        {fl.nombre}
      </Texto>
    );
    if (angosto) top += arribaRotulo;
    const t0 = top;
    const y = (v: number) => t0 + (1 - (v - fl.min) / (fl.max - fl.min)) * fl.alto;
    const puntos = REGISTRO_DIARIO.map((r, j) => [j, r[fl.clave]] as const).filter((p): p is readonly [number, number] => p[1] !== null);
    const g = (
      <g key={fl.clave}>
        {rotulo}
        {fl.marcas.map((m) => (
          <g key={m}>
            <LineaH x1={izq} x2={W - der} y={y(m)} clase={m === fl.min ? 'pt-g-base' : 'pt-g-grilla'} />
            <Texto x={W - der + 8} y={y(m) + 3.5}>
              {fl.clave === 'pasos' ? `${m / 1000} mil` : numero(m, fl.clave === 'peso' ? 1 : 0)}
            </Texto>
          </g>
        ))}
        {fl.tipo === 'barra' ? (
          REGISTRO_DIARIO.map((r, j) => {
            const v = r[fl.clave];
            if (v === null) return <circle key={j} cx={f1(x(j))} cy={f1(y(fl.min) - 3)} r="1.6" fill="var(--pt-tenue)" />;
            return <Barra key={j} x={x(j) - bw / 2} y={y(v)} w={bw} h={y(fl.min) - y(v)} color={fl.color} radio={2.5} />;
          })
        ) : (
          <>
            <path d={puntos.map(([j, v], k) => `${k ? 'L' : 'M'}${f1(x(j))} ${f1(y(v))}`).join('')} fill="none" stroke={fl.color} strokeWidth="1.5" strokeDasharray="3 3" opacity=".8" />
            {puntos.map(([j, v]) => (
              <circle key={j} cx={f1(x(j))} cy={f1(y(v))} r="3.8" fill={fl.color} stroke="var(--pt-papel-2)" strokeWidth="2" />
            ))}
          </>
        )}
      </g>
    );
    top += fl.alto + 26;
    return g;
  });
  const H = top - 4;
  const columnas = REGISTRO_DIARIO.map((r, j) => ({
    x: x(j),
    y: 4,
    titulo: fechaConDia(diaDeNoviembre(j)),
    lineas: [
      r.pasos === null ? 'Pasos: sin registro' : `Pasos: ${numero(r.pasos)}`,
      r.sueno === null ? 'Sueño: sin registro' : `Sueño: ${numero(r.sueno, 1)} h`,
      r.peso === null ? 'Peso: no se pesó' : `Peso: ${numero(r.peso, 1)} kg`,
    ],
  }));
  const contenido = (
    <>
      <FinesDeSemana izq={izq} cw={cw} alto={8 + 64 + 52 + 44 + 2 * 26 + 6 + 3 * arribaRotulo} opacidad={0.5} />
      {filas}
      <EjeDeDias x={x} y={H} />
    </>
  );
  return { H: H + 4, contenido, columnas, alto: [0, H - 14] };
}

const DIBUJOS: Readonly<Record<Grafico, (W: number) => Dibujo>> = { nutricion, series, composicion, medidas, diario };

/** El ancho de partida, para el HTML del servidor: el de la lámina en una pantalla de escritorio. */
const ANCHO_DE_PARTIDA: Readonly<Record<Grafico, number>> = { nutricion: 800, series: 800, composicion: 440, medidas: 800, diario: 800 };

export function LaminaDeMuestra({ grafico, titulo, resumen }: { grafico: Grafico; titulo: string; resumen: string }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [ancho, setAncho] = useState(ANCHO_DE_PARTIDA[grafico]);
  const [globo, setGlobo] = useState<{ columna: Columna; izquierda: number } | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const medir = () => setAncho(Math.max(260, Math.round(el.getBoundingClientRect().width)));
    medir();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir);
      return () => window.removeEventListener('resize', medir);
    }
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const dibujo = DIBUJOS[grafico](ancho);

  const mostrar = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let mejor: Columna | null = null;
    for (const c of dibujo.columnas) if (!mejor || Math.abs(c.x - px) < Math.abs(mejor.x - px)) mejor = c;
    if (!mejor) return;
    const gw = caja.current?.offsetWidth || 200;
    setGlobo({ columna: mejor, izquierda: Math.min(Math.max(mejor.x, gw / 2), r.width - gw / 2) });
  };

  return (
    <div className={`pt-lienzo${globo ? ' pt-activo' : ''}`}>
      <svg
        ref={svg}
        role="img"
        aria-labelledby={`${id}-titulo ${id}-resumen`}
        viewBox={`0 0 ${ancho} ${Math.round(dibujo.H)}`}
        height={Math.round(dibujo.H)}
        onPointerMove={mostrar}
        onPointerDown={mostrar}
        onPointerLeave={() => setGlobo(null)}
      >
        <title id={`${id}-titulo`}>{titulo}</title>
        <desc id={`${id}-resumen`}>{resumen}</desc>
        {dibujo.contenido}
        <line className="pt-g-hover" x1={globo ? f1(globo.columna.x) : 0} x2={globo ? f1(globo.columna.x) : 0} y1={dibujo.alto[0]} y2={dibujo.alto[1]} />
      </svg>
      <div ref={caja} className="pt-globo" aria-hidden="true" style={globo ? { left: globo.izquierda, top: Math.max(globo.columna.y, 0) } : undefined}>
        {globo ? (
          <>
            <b>{globo.columna.titulo}</b>
            {globo.columna.lineas.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}
