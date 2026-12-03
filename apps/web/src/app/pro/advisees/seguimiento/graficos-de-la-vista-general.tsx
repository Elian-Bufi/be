'use client';

/**
 * Las piezas dibujadas de la Vista general de la ficha (rediseño del 2026-12-03; maqueta `res-herramientas/fuente.html`,
 * con las tres críticas aplicadas). Solo dibujan: las cuentas salen de `vista-general-de-la-ficha.ts` (dominio) y de las
 * lecturas de la tarjeta.
 *
 * - **Un solo eje para las tres tarjetas:** el mismo ancho lógico (400), el mismo margen y el mismo paso por semana.
 * - **Tinta de datos neutra** (`--vg-dato`) para las series sueltas; el color, para las partes de un todo; el del área,
 *   para el ciclo y la franja «desde la revisión».
 * - **Cada gráfico se lee sin el globo:** su lectura en texto (`aria-label`) y su gemelo en tabla («Ver los números»).
 *   Los gráficos por semana son un grupo con una marca por semana que se puede consultar con el ratón, el foco o un toque:
 *   una sola es tabulable y las flechas recorren las demás (Escape cierra el globo). Las marcas de un `role="img"` no
 *   reciben el foco (crítica 3).
 * - **Un faltante no es un cero:** la semana sin datos va con contorno y la línea se corta.
 */
import { numero, numeroConPrecision, type EjeDeLasSemanas } from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { diaYMesCivil } from '../../../../lib/formato';

export const ANCHO = 400;
export const MARGEN = 34;
export const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'] as const;

/** La geometría del eje común: el paso por semana y dónde cae cada semana y cada día. */
export function geometriaDelEje(n: number) {
  const paso = (ANCHO - MARGEN) / Math.max(1, n);
  return {
    paso,
    centro: (i: number) => MARGEN + paso * i + paso / 2,
    dia: (i: number, d: number) => MARGEN + paso * i + (paso * (d + 0.5)) / 7,
    inicio: (i: number) => MARGEN + paso * i,
  };
}
export type GeometriaDelEje = ReturnType<typeof geometriaDelEje>;

const f1 = (x: number) => Math.round(x * 10) / 10;

/** Los dos valores de una mancuerna con los mismos decimales: «89,0 · 88,1», no «89 · 88,1». */
const decimalesDelPar = (m: { anterior: number; ultima: number }) => (Math.round(m.anterior * 10) % 10 !== 0 || Math.round(m.ultima * 10) % 10 !== 0 ? 1 : 0);

// ─── El globo ─────────────────────────────────────────────────────────────────────────────────────

interface EstadoDelGlobo {
  readonly texto: string;
  readonly x: number;
  readonly y: number;
}

/** El globo de los gráficos por semana: con el ratón, el foco o un toque. Es para quien ve: el texto ya está en la marca. */
function useGlobo() {
  const [globo, setGlobo] = useState<EstadoDelGlobo | null>(null);
  const cerrar = useCallback(() => setGlobo(null), []);
  useEffect(() => {
    if (!globo) return;
    const alDesplazar = () => setGlobo(null);
    window.addEventListener('scroll', alDesplazar, { passive: true });
    return () => window.removeEventListener('scroll', alDesplazar);
  }, [globo]);
  const nodo = globo ? (
    <div className="vg-globo" aria-hidden="true" style={{ left: Math.max(8, Math.min(globo.x + 12, (typeof window === 'undefined' ? 1200 : window.innerWidth) - 260)), top: Math.max(8, globo.y - 44) }}>
      {globo.texto}
    </div>
  ) : null;
  return { abrir: setGlobo, cerrar, nodo, abierto: globo !== null };
}

/**
 * Un gráfico por semana: un grupo con su lectura, el dibujo (oculto para el lector, que ya tiene la lectura) y una marca
 * consultable por semana, del alto del gráfico. Una sola es tabulable; las flechas, Inicio y Fin recorren las demás.
 */
export function GraficoPorSemana({
  alto,
  lectura,
  semanas,
  geo,
  textoDeLaSemana,
  hasta,
  children,
}: {
  alto: number;
  lectura: string;
  semanas: number;
  geo: GeometriaDelEje;
  textoDeLaSemana: (i: number) => string;
  /** Hasta dónde llega la zona consultable de cada semana (el pie de las fechas queda afuera). */
  hasta: number;
  children: ReactNode;
}) {
  const [activa, setActiva] = useState(Math.max(0, semanas - 1));
  const marcas = useRef<(SVGRectElement | null)[]>([]);
  const { abrir, cerrar, nodo, abierto } = useGlobo();
  const mostrar = (i: number) => {
    const el = marcas.current[i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    abrir({ texto: textoDeLaSemana(i), x: r.left + r.width / 2, y: r.top + 8 });
  };
  const alTeclear = (e: KeyboardEvent<SVGRectElement>, i: number) => {
    const destino = e.key === 'ArrowRight' ? Math.min(semanas - 1, i + 1) : e.key === 'ArrowLeft' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? semanas - 1 : null;
    if (e.key === 'Escape') {
      cerrar();
      return;
    }
    if (destino === null) return;
    e.preventDefault();
    setActiva(destino);
    marcas.current[destino]?.focus();
  };
  return (
    <>
      <svg className="vg-grafico" viewBox={`0 0 ${ANCHO} ${alto}`} role="group" aria-label={lectura}>
        <g aria-hidden="true">{children}</g>
        {Array.from({ length: semanas }, (_, i) => (
          <rect
            key={i}
            ref={(el) => {
              marcas.current[i] = el;
            }}
            className="vg-semana"
            x={geo.inicio(i)}
            y={0}
            width={geo.paso}
            height={hasta}
            role="img"
            aria-roledescription="semana"
            aria-label={textoDeLaSemana(i)}
            tabIndex={i === activa ? 0 : -1}
            onFocus={() => {
              setActiva(i);
              mostrar(i);
            }}
            onBlur={cerrar}
            onKeyDown={(e) => alTeclear(e, i)}
            onPointerEnter={(e) => abrir({ texto: textoDeLaSemana(i), x: e.clientX, y: e.clientY })}
            onPointerMove={(e) => abrir({ texto: textoDeLaSemana(i), x: e.clientX, y: e.clientY })}
            onPointerLeave={cerrar}
            onClick={() => (abierto ? cerrar() : mostrar(i))}
          />
        ))}
      </svg>
      {nodo}
    </>
  );
}

/** Un gráfico que se lee en una frase: `role="img"` con su lectura; sus marcas no reciben el foco. */
export function GraficoQueSeLee({ alto, lectura, children, ancho = ANCHO, clase = '' }: { alto: number; lectura: string; children: ReactNode; ancho?: number; clase?: string }) {
  return (
    <svg className={`vg-grafico ${clase}`.trim()} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={lectura}>
      {children}
    </svg>
  );
}

// ─── Lo común a las bandas ────────────────────────────────────────────────────────────────────────

/** Las fechas del eje: el lunes de cada cuatro semanas y «hoy» al final. */
export function FechasDelEje({ eje, geo, y }: { eje: EjeDeLasSemanas; geo: GeometriaDelEje; y: number }) {
  const n = eje.semanas.length;
  const cada = n > 16 ? 8 : 4;
  return (
    <>
      {eje.semanas
        .filter((s) => s.indice % cada === 0 && s.indice < n - 2)
        .map((s) => (
          <text key={s.lunes} x={geo.inicio(s.indice) + 2} y={y}>
            {diaYMesCivil(s.lunes)}
          </text>
        ))}
      <text x={ANCHO - 2} y={y} textAnchor="end" className="vg-fuerte">
        hoy
      </text>
    </>
  );
}

/** Los rótulos de los días a la izquierda de la matriz: «lu ma mi…» (la crítica 2: «L M M» repetía la M). */
export function RotulosDeLosDias({ y0, paso }: { y0: number; paso: number }) {
  return (
    <>
      {DIAS_CORTOS.map((l, d) => (
        <text key={l} x={MARGEN - 8} y={y0 + d * paso + 3.2} textAnchor="end" className="vg-chico">
          {l}
        </text>
      ))}
    </>
  );
}

/** La franja «desde la revisión»: sombrea lo nuevo hasta hoy, con un borde del color del área. */
export function FranjaDesdeLaRevision({ eje, geo, desde, alto, texto }: { eje: EjeDeLasSemanas; geo: GeometriaDelEje; desde: string; alto: number; texto: string }) {
  const primero = eje.semanas[0];
  if (!primero || desde > eje.hoy) return null;
  const pos = (f: string, fin: boolean) => {
    const dias = Math.round((Date.parse(`${f}T12:00:00Z`) - Date.parse(`${primero.lunes}T12:00:00Z`)) / 86_400_000) + (fin ? 1 : 0);
    return Math.max(MARGEN, Math.min(ANCHO, MARGEN + (geo.paso * dias) / 7));
  };
  const x1 = pos(desde < primero.lunes ? primero.lunes : desde, false);
  const x2 = pos(eje.hoy, true);
  return (
    <>
      <rect x={x1} y={12} width={Math.max(0, x2 - x1)} height={alto - 12} rx={3} className="vg-franja" />
      <line x1={x1} x2={x1} y1={12} y2={alto} className="vg-franja__borde" />
      <text x={x2} y={8} textAnchor="end" className="vg-fuerte vg-chico">
        {texto}
      </text>
    </>
  );
}

// ─── El ciclo de la revisión ──────────────────────────────────────────────────────────────────────

/** De la última revisión a la próxima, con «hoy» sobre la línea (pasos unidos por una línea). */
export function CicloDeRevision({ desde, hasta, hoy, lectura }: { desde: { fuerte: string; tenue: string }; hasta: { fuerte: string; tenue: string }; hoy: number; lectura: string }) {
  const x0 = 8;
  const x1 = ANCHO - 8;
  const xh = x0 + (x1 - x0) * Math.max(0, Math.min(1, hoy));
  return (
    <GraficoQueSeLee alto={44} lectura={lectura}>
      <line x1={x0} x2={xh} y1={16} y2={16} className="vg-ciclo__hecho" />
      <line x1={xh} x2={x1} y1={16} y2={16} className="vg-ciclo__falta" />
      <circle cx={x0} cy={16} r={5} className="vg-ciclo__inicio" />
      <circle cx={x1} cy={16} r={5} className="vg-ciclo__proxima" />
      <circle cx={xh} cy={16} r={6.5} className="vg-ciclo__hoy" />
      <text x={Math.max(14, Math.min(ANCHO - 14, xh))} y={5} textAnchor="middle" className="vg-fuerte vg-chico">
        hoy
      </text>
      <text x={x0 - 4} y={38}>
        <tspan className="vg-fuerte">{desde.fuerte}</tspan> {desde.tenue}
      </text>
      <text x={x1 + 4} y={38} textAnchor="end">
        <tspan className="vg-fuerte">{hasta.fuerte}</tspan> {hasta.tenue}
      </text>
    </GraficoQueSeLee>
  );
}

/** Antropometría no tiene revisiones: sus tomas, numeradas sobre el mismo eje de semanas. */
export function TomasSobreElEje({ eje, geo, tomas, lectura }: { eje: EjeDeLasSemanas; geo: GeometriaDelEje; tomas: readonly { fecha: string; semana: number; dia: number }[]; lectura: string }) {
  const hoySemana = eje.semanas.findIndex((s) => s.enCurso);
  const xh = geo.dia(hoySemana < 0 ? eje.semanas.length - 1 : hoySemana, (new Date(`${eje.hoy}T12:00:00Z`).getUTCDay() + 6) % 7);
  const xs = tomas.map((t) => geo.dia(t.semana, t.dia));
  // Con tomas cercanas (cada pocos días en 12 semanas), los números y las fechas se pisaban: una toma pegada a otra va en
  // un punto chico sin número (su número queda en el título), y una fecha se escribe solo si hay lugar, desde la última
  // hacia atrás (la última siempre).
  const apretada = (i: number) => (i > 0 && xs[i]! - xs[i - 1]! < 17) || (i < xs.length - 1 && xs[i + 1]! - xs[i]! < 17);
  const conFecha = new Set<number>();
  for (let i = xs.length - 1, ultima = Infinity; i >= 0; i--) {
    if (ultima - xs[i]! >= 44) {
      conFecha.add(i);
      ultima = xs[i]!;
    }
  }
  return (
    <GraficoQueSeLee alto={44} lectura={lectura}>
      <line x1={MARGEN} x2={ANCHO - 2} y1={16} y2={16} className="vg-ciclo__falta" />
      {xs.length > 1 ? <line x1={xs[0]} x2={xs[xs.length - 1]} y1={16} y2={16} className="vg-ciclo__hecho" /> : null}
      <line x1={xh} x2={xh} y1={9} y2={23} className="vg-ciclo__hoy-raya" />
      <text x={xh} y={6} textAnchor="middle" className="vg-fuerte vg-chico">
        hoy
      </text>
      {tomas.map((t, i) => (
        <g key={`${t.fecha}-${i}`}>
          <circle cx={xs[i]} cy={16} r={apretada(i) ? 4 : 7.5} className="vg-ciclo__toma">
            <title>{`Toma ${i + 1}: ${diaYMesCivil(t.fecha)}`}</title>
          </circle>
          {apretada(i) ? null : (
            <text x={xs[i]} y={19.5} textAnchor="middle" className="vg-ciclo__numero">
              {i + 1}
            </text>
          )}
          {conFecha.has(i) ? (
            <text x={xs[i]} y={38} textAnchor="middle">
              {diaYMesCivil(t.fecha)}
            </text>
          ) : null}
        </g>
      ))}
    </GraficoQueSeLee>
  );
}

// ─── El anillo de composición ─────────────────────────────────────────────────────────────────────

export interface ParteDelAnillo {
  readonly valor: number;
  /** El nombre de la variable de color, sin `var()`: `--vg-prot`. */
  readonly color: string;
  readonly titulo: string;
}

function arco(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Un aro de N partes con 2 px de aire entre ellas, desde arriba y en el sentido del reloj. */
function Aro({ partes, radio, grosor }: { partes: readonly ParteDelAnillo[]; radio: number; grosor: number }) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor), 0);
  if (!(total > 0)) return <circle cx={50} cy={50} r={radio} className="vg-aro__vacio" style={{ strokeWidth: grosor }} />;
  const aire = partes.filter((p) => p.valor > 0).length > 1 ? 2.2 / radio : 0;
  let a = -Math.PI / 2;
  return (
    <>
      {partes.map((p, i) => {
        const largo = (Math.max(0, p.valor) / total) * Math.PI * 2;
        const desde = a;
        a += largo;
        if (largo <= 0) return null;
        // Un aro entero (una sola parte) se dibuja como círculo: un arco de 360° no se ve.
        if (largo >= Math.PI * 2 - 1e-6)
          return (
            <circle key={i} cx={50} cy={50} r={radio} style={{ fill: 'none', stroke: `var(${p.color})`, strokeWidth: grosor }}>
              <title>{p.titulo}</title>
            </circle>
          );
        return (
          <path key={i} d={arco(50, 50, radio, desde + aire / 2, desde + largo - aire / 2)} style={{ fill: 'none', stroke: `var(${p.color})`, strokeWidth: grosor }}>
            <title>{p.titulo}</title>
          </path>
        );
      })}
    </>
  );
}

/** El anillo (uno o dos concéntricos) con su centro opcional. Es un reparto: el pie de su tabla lo dice. */
export function AnilloDeComposicion({ anillos, centro, lectura }: { anillos: readonly { partes: readonly ParteDelAnillo[]; radio: number; grosor: number }[]; centro?: { grande: string; chico: string } | null; lectura: string }) {
  return (
    <GraficoQueSeLee alto={100} ancho={100} lectura={lectura} clase="vg-anillo">
      {anillos.map((a, i) => (
        <Aro key={i} partes={a.partes} radio={a.radio} grosor={a.grosor} />
      ))}
      {centro ? (
        <>
          <text x={50} y={53} textAnchor="middle" className="vg-fuerte vg-anillo__grande">
            {centro.grande}
          </text>
          <text x={50} y={65} textAnchor="middle" className="vg-anillo__chico">
            {centro.chico}
          </text>
        </>
      ) : null}
    </GraficoQueSeLee>
  );
}

// ─── Barras pareadas, fuerza y mancuernas ─────────────────────────────────────────────────────────

export interface FilaPareada {
  readonly nombre: string;
  readonly color: string;
  /** Lo indicado; `null` si no se sabe en esta unidad (un objetivo en proporción de las kcal no inventa gramos). */
  readonly indicado: number | null;
  readonly registrado: number | null;
  readonly unidad: string;
}

/** Hueca lo indicado y llena lo registrado, en una sola escala; cada valor escrito en la punta de su barra. */
export function BarrasPareadas({ filas, lectura }: { filas: readonly FilaPareada[]; lectura: string }) {
  const x0 = 96;
  const x1 = 340;
  const max = Math.max(1, ...filas.flatMap((f) => [f.indicado ?? 0, f.registrado ?? 0])) * 1.08;
  const x = (v: number) => x0 + (v / max) * (x1 - x0);
  const texto = (v: number) => `${numero(v, v % 1 && v < 100 ? 1 : 0)} ${filas[0]?.unidad ?? ''}`;
  return (
    <GraficoQueSeLee alto={6 + filas.length * 30} lectura={lectura}>
      {filas.map((f, i) => {
        const y = 6 + i * 30;
        return (
          <g key={f.nombre}>
            <text x={0} y={y + 11} className="vg-fila">
              {f.nombre}
            </text>
            {f.indicado !== null ? (
              <>
                <rect x={x0} y={y} width={Math.max(1, x(f.indicado) - x0)} height={8} rx={2} style={{ fill: 'none', stroke: `var(${f.color})`, strokeWidth: 1.5 }}>
                  <title>{`${f.nombre} · indicado ${texto(f.indicado)} por día`}</title>
                </rect>
                <text x={x(f.indicado) + 6} y={y + 7.5}>
                  {texto(f.indicado)}
                </text>
              </>
            ) : (
              <text x={x0} y={y + 7.5}>
                indicado como parte de las kcal
              </text>
            )}
            {f.registrado !== null ? (
              <>
                <rect x={x0} y={y + 11} width={Math.max(1, x(f.registrado) - x0)} height={8} rx={2} style={{ fill: `var(${f.color})` }}>
                  <title>{`${f.nombre} · registrado ${texto(f.registrado)} por día`}</title>
                </rect>
                <text x={x(f.registrado) + 6} y={y + 18.5} className="vg-fuerte">
                  {texto(f.registrado)}
                </text>
              </>
            ) : (
              <text x={x0} y={y + 18.5}>
                sin días con cantidades
              </text>
            )}
          </g>
        );
      })}
    </GraficoQueSeLee>
  );
}

/** Miniaturas del 1RM estimado: una línea por ejercicio, con la primera y la última estimación. Una semana sin el ejercicio corta la línea. */
export function LineasDeFuerza({ filas, lectura }: { filas: readonly { nombre: string; porSemana: readonly (number | null)[] }[]; lectura: string }) {
  const xa = 118;
  const xb = 300;
  return (
    <GraficoQueSeLee alto={14 + filas.length * 34} lectura={lectura}>
      <text x={xb + 14} y={9} className="vg-chico">
        primera
      </text>
      <text x={ANCHO} y={9} textAnchor="end" className="vg-chico">
        última
      </text>
      {filas.map((f, k) => {
        const n = f.porSemana.length;
        const px = (i: number) => xa + ((xb - xa) * (i + 0.5)) / Math.max(1, n);
        const vals = f.porSemana.filter((v): v is number => v !== null);
        const y0 = 14 + k * 34;
        const lo = Math.min(...vals) - 1;
        const hi = Math.max(...vals) + 1;
        const y = (v: number) => y0 + 27 - ((v - lo) / (hi - lo || 1)) * 25;
        const tramos: [number, number][][] = [];
        let tramo: [number, number][] = [];
        f.porSemana.forEach((v, i) => {
          if (v === null) {
            if (tramo.length) tramos.push(tramo);
            tramo = [];
          } else tramo.push([px(i), y(v)]);
        });
        if (tramo.length) tramos.push(tramo);
        const pri = vals[0];
        const ult = vals[vals.length - 1];
        return (
          <g key={f.nombre}>
            <text x={0} y={y0 + 18} className="vg-fila">
              {f.nombre.length > 20 ? `${f.nombre.slice(0, 19)}…` : f.nombre}
            </text>
            {tramos
              .filter((t) => t.length > 1)
              .map((t, i) => (
                <polyline key={i} points={t.map(([a, b]) => `${f1(a)},${f1(b)}`).join(' ')} className="vg-linea vg-linea--fina" />
              ))}
            {f.porSemana.map((v, i) => (v === null ? null : <circle key={i} cx={px(i)} cy={y(v)} r={2.4} className="vg-dato" />))}
            {pri !== undefined ? (
              <text x={xb + 14} y={y0 + 18}>
                {numero(pri, pri % 1 ? 1 : 0)} kg
              </text>
            ) : null}
            {ult !== undefined ? (
              <text x={ANCHO} y={y0 + 18} textAnchor="end" className="vg-fuerte">
                {numero(ult, ult % 1 ? 1 : 0)} kg
              </text>
            ) : null}
          </g>
        );
      })}
    </GraficoQueSeLee>
  );
}

/** Mancuernas: la toma anterior (aro) y la última (punto), cada medida en su escala mínima. */
export function Mancuernas({ filas, lectura }: { filas: readonly { nombre: string; unidad: string; anterior: number; ultima: number; escala: { abajo: number; arriba: number } }[]; lectura: string }) {
  const xa = 130;
  const xb = 300;
  return (
    <GraficoQueSeLee alto={4 + filas.length * 22} lectura={lectura}>
      {filas.map((m, k) => {
        const y = 12 + k * 22;
        const x = (v: number) => xa + ((v - m.escala.abajo) / (m.escala.arriba - m.escala.abajo || 1)) * (xb - xa);
        return (
          <g key={m.nombre}>
            <text x={0} y={y + 3.5} className="vg-fila">
              {m.nombre}
            </text>
            <line x1={xa} x2={xb} y1={y} y2={y} className="vg-pista" />
            <line x1={x(m.anterior)} x2={x(m.ultima)} y1={y} y2={y} className="vg-linea vg-linea--mancuerna" />
            <circle cx={x(m.anterior)} cy={y} r={4} className="vg-aro-dato" />
            <circle cx={x(m.ultima)} cy={y} r={4.5} className="vg-dato" />
            <text x={ANCHO} y={y + 3.5} textAnchor="end">
              <tspan>{numeroConPrecision(m.anterior, decimalesDelPar(m))}</tspan> · <tspan className="vg-fuerte">{numeroConPrecision(m.ultima, decimalesDelPar(m))}</tspan> {m.unidad}
            </text>
          </g>
        );
      })}
    </GraficoQueSeLee>
  );
}

// ─── Lo que acompaña a cada gráfico ───────────────────────────────────────────────────────────────

/** El gemelo en tabla de un gráfico, con todo lo que dibuja. */
export function VerLosNumeros({ titulo, cabecera, filas }: { titulo: string; cabecera: readonly string[]; filas: readonly (readonly (string | number)[])[] }) {
  return (
    <details className="vg-numeros">
      <summary>
        Ver los números<span className="visualmente-oculto"> · {titulo}</span>
      </summary>
      <div className="vg-numeros__tabla">
        <table>
          <caption className="visualmente-oculto">{titulo}</caption>
          <thead>
            <tr>
              {cabecera.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                {f.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {c}
                    </th>
                  ) : (
                    <td key={j}>{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Las marcas de la leyenda, las mismas del gráfico. */
export const MARCA = {
  barra: (color = '--vg-dato') => (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <rect x={3} y={0} width={8} height={10} rx={2} style={{ fill: `var(${color})` }} />
    </svg>
  ),
  linea: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <line x1={1} x2={13} y1={5} y2={5} className="vg-linea" />
      <circle cx={7} cy={5} r={2.6} className="vg-dato" />
    </svg>
  ),
  velo: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <rect x={0} y={1} width={14} height={8} rx={2} className="vg-velo" />
    </svg>
  ),
  marca: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <line x1={1} x2={13} y1={5} y2={5} className="vg-marca-del-plan" />
    </svg>
  ),
  lleno: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <circle cx={7} cy={5} r={3.2} className="vg-dato" />
    </svg>
  ),
  rombo: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <path d="M7 1.2 10.8 5 7 8.8 3.2 5z" className="vg-dato" />
    </svg>
  ),
  aro: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <circle cx={7} cy={5} r={3} className="vg-aro-dato" />
    </svg>
  ),
  aroIndicado: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <circle cx={7} cy={5} r={3} className="vg-aro-indicado" />
    </svg>
  ),
  hueco: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <circle cx={7} cy={5} r={1.4} className="vg-hueco" />
    </svg>
  ),
  raya: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <line x1={4} x2={10} y1={5} y2={5} className="vg-raya" />
    </svg>
  ),
  sinDatos: (
    <svg viewBox="0 0 14 10" aria-hidden="true">
      <rect x={3} y={0} width={8} height={10} rx={2} className="vg-semana-sin" />
    </svg>
  ),
};

export function Leyenda({ items }: { items: readonly (readonly [ReactNode, string])[] }) {
  const id = useId();
  return (
    <ul className="vg-leyenda" aria-label="Leyenda">
      {items.map(([marca, texto], i) => (
        <li key={`${id}-${i}`}>
          {marca}
          {texto}
        </li>
      ))}
    </ul>
  );
}

/** Dos numerales del mismo tamaño: el cuadro hueco es lo indicado y el lleno lo registrado. Nunca la resta. */
export function CifrasLadoALado({
  izquierda,
  derecha,
}: {
  izquierda: { rotulo: string; valor: string; unidad: string; regla: string; marca: 'hueco' | 'lleno' | null };
  derecha: { rotulo: string; valor: string; unidad: string; regla: string; marca: 'hueco' | 'lleno' | null };
}) {
  const cifra = (c: typeof izquierda) => (
    <div className="vg-cifra">
      <dt className="vg-cifra__rotulo">
        {c.marca ? <i className={`vg-cifra__marca vg-cifra__marca--${c.marca}`} aria-hidden="true" /> : null}
        {c.rotulo}
      </dt>
      <dd>
        <span className="vg-cifra__valor">
          {c.valor}
          <small>{c.unidad}</small>
        </span>
        <span className="vg-cifra__regla">{c.regla}</span>
      </dd>
    </div>
  );
  return (
    <dl className="vg-cifras">
      {cifra(izquierda)}
      {cifra(derecha)}
    </dl>
  );
}
