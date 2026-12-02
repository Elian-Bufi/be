'use client';

/**
 * DL-196 parte B (E7 y E18) · el gráfico X/Y del editor de Entrenamiento: las semanas de la fase en X y la carga en Y.
 * Lo usan la vista previa de una progresión, la carga por semana de un ejercicio y los favoritos del plan.
 *
 * - **La forma distingue, no solo el color** (TB-03): lo planificado va punteado con puntos huecos; lo realizado, lleno;
 *   el máximo estimado, rombos (huecos si son de la banda orientativa). La descarga es un escalón con su franja de fondo.
 *   DL-204 (GE-D04): lo realizado va en puntos llenos, sin una línea que los una; lo planificado antes del inicio, punteado
 *   y tenue; el inicio de la fase, una línea vertical con su rótulo.
 * - **Se lee con el teclado:** el gráfico recibe el foco; ← y → pasan de semana y la lectura de esa semana se dice en el
 *   renglón de abajo, que tiene su lugar reservado (RP-19: nada se corre). Con el puntero, lo mismo.
 * - **Tiene su tabla:** «Ver la tabla» la abre debajo, con todos los valores; el dibujo tiene su texto alternativo.
 * - Los colores son tokens de los dos temas (`--metrica-1`, `--metrica-2`, `--banda`, `--grafico-cursor`).
 */
import { numero } from '@be/domain';
import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';

/**
 * DL-199 (ET3, pasada de densidad E5): cómo se lee el gráfico va en su «?», en la esquina; el renglón de la lectura
 * queda reservado y vacío hasta que se elige una semana (para el lector, la indicación sigue ahí, oculta).
 */
export const COPY_GRAFICO_DE_SEMANAS = {
  comoSeLee: 'Cómo se lee el gráfico',
  indicacion: 'Pasá el puntero, o enfocá el gráfico y usá ← y →, para leer cada semana.',
  formas: 'Lo planificado va punteado, con puntos huecos; lo realizado, en puntos llenos; el máximo estimado, con rombos. La franja de fondo marca la descarga.',
  ejemplo: 'Ejemplo: con el foco en el gráfico, → tres veces lleva a la semana 3 y abajo se lee «Semana 3: Planificado 65 kg · Realizado 62,5 kg».',
} as const;

export interface SerieDeSemanas {
  readonly clave: string;
  readonly nombre: string;
  /**
   * `plan`: punteado y hueco. `hecho`: puntos llenos, sin línea (DL-204). `estimado`: rombos, en el segundo color.
   * `antes` (DL-204): lo planificado antes del inicio, punteado y tenue.
   */
  readonly forma: 'plan' | 'hecho' | 'estimado' | 'antes';
  /** Un valor por semana (la 1 primero); `null` si esa semana no tiene. */
  readonly valores: readonly (number | null)[];
  /** Para `estimado`: las semanas cuyo valor es de la banda orientativa (rombo hueco). */
  readonly orientativas?: readonly boolean[];
  /**
   * Cuánto se corre la serie a un costado dentro de su columna, en fracción de la columna (−0,5 a 0,5). Dos cuentas de la
   * misma semana (las sesiones previstas y las registradas) van lado a lado y no una encima de la otra: con el mismo valor,
   * el punto lleno taparía al hueco.
   */
  readonly corrimiento?: number;
  /** Cómo se escribe un valor de esta serie, si no es como los demás (una semana sin plan con días no es «sin registros»). */
  readonly formato?: (v: number | null) => string;
  /**
   * Las semanas incompletas (la primera del período de una revisión, con menos de 7 días): su punto va tenue, con el
   * borde punteado, y la leyenda lo dice. No se esconde: lo registrado en esos días es un dato.
   */
  readonly incompletas?: readonly boolean[];
}

/** El ancho del dibujo por omisión, en unidades del `viewBox`. */
const ANCHO_DEL_DIBUJO = 360;
const ALTO = 172;
const M = { izq: 42, der: 10, arr: 10, aba: 24 } as const;
/** Lo que suma abajo un segundo renglón en el rótulo de una semana («1 día»). */
const RENGLON_DEL_SUBROTULO = 12;

/** Tres o cuatro marcas «redondas» entre el mínimo y el máximo. */
function marcasDelEje(min: number, max: number, enteros = false): number[] {
  const rango = max - min || Math.max(1, Math.abs(max) * 0.1);
  const crudo = rango / 3;
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const redondo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= crudo) ?? crudo;
  // Una cuenta (sesiones) no tiene medios: el paso es entero, de 1 como mínimo.
  const paso = enteros ? Math.max(1, Math.ceil(redondo)) : redondo;
  const desde = Math.floor(min / paso) * paso;
  const marcas: number[] = [];
  for (let v = desde; v <= max + paso * 0.5 && marcas.length < 6; v += paso) marcas.push(Math.round(v * 100) / 100);
  return marcas;
}

export function GraficoDeSemanas({
  titulo,
  semanas,
  series,
  descargas = [],
  unidad,
  formatoDelValor,
  explicacion,
  cuenta = false,
  rotuloDeSemana = (n) => `S${n}`,
  pie = null,
  acciones = null,
  ayuda = null,
  separador = null,
  nombreDeColumna,
  subrotuloDeSemana,
  ancho: ANCHO = ANCHO_DEL_DIBUJO,
  textoDeIncompleta = 'Semana incompleta',
}: {
  titulo: string;
  semanas: number;
  series: readonly SerieDeSemanas[];
  /** Las semanas de descarga (1 es la primera). */
  descargas?: readonly number[];
  /** La unidad del eje Y: la carga (`kg`, `lb`) o una cuenta («sesiones», en el Resumen del área). */
  unidad: string;
  /** Cómo se escribe un valor en la lectura y en la tabla; por omisión, «62,5 kg» y «—» sin valor. */
  formatoDelValor?: (v: number | null) => string;
  /**
   * Lo que explica el «?» del gráfico, en lugar del texto de la carga (planificado, realizado, rombos), que no corresponde
   * cuando lo dibujado es otra cosa.
   */
  explicacion?: ReactNode;
  /** Una cuenta: el eje Y va en enteros y la unidad no se escribe sobre él (la dice el título). */
  cuenta?: boolean;
  rotuloDeSemana?: (n: number) => string;
  /** Lo que va debajo de la lectura (una nota sobre los límites, por ejemplo). */
  pie?: ReactNode;
  /** Lo que va a la derecha del título (la estrella de favoritos). */
  acciones?: ReactNode;
  /** Lo que se suma al «?» del gráfico (el método de lo dibujado, por ejemplo). */
  ayuda?: ReactNode;
  /** DL-204: una línea vertical antes de la columna `columna` (1 es la primera), con su rótulo: el inicio de la fase. */
  separador?: { readonly columna: number; readonly rotulo: string } | null;
  /** DL-204: cómo se nombra cada columna en la lectura y en la tabla; por omisión, «Semana N». */
  nombreDeColumna?: (n: number) => string;
  /** Un segundo renglón, más tenue, debajo del rótulo de una semana («1 día» en una semana incompleta); `null`, ninguno. */
  subrotuloDeSemana?: (n: number) => string | null;
  /**
   * El ancho del dibujo en unidades del `viewBox` (por omisión, 360). Más ancho, con el mismo alto, el gráfico ocupa una
   * tarjeta ancha sin agrandar la letra ni estirarse para abajo.
   */
  ancho?: number;
  /** Cómo nombra la leyenda a una semana incompleta. */
  textoDeIncompleta?: string;
}) {
  const id = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);
  const todos = series.flatMap((s) => s.valores.filter((v): v is number => v !== null));
  const n = Math.max(1, semanas);
  const subrotulos = Array.from({ length: n }, (_, k) => subrotuloDeSemana?.(k + 1) ?? null);
  const conSubrotulo = subrotulos.some((s) => s !== null);
  const altoTotal = ALTO + (conSubrotulo ? RENGLON_DEL_SUBROTULO : 0);
  const conIncompletas = series.some((s) => s.incompletas?.some(Boolean));
  // DL-197 (F8, GUIA-UX-UI): la carga y las cantidades se leen desde 0; acercar el eje agranda las diferencias.
  const marcas = todos.length > 0 ? marcasDelEje(0, Math.max(...todos), cuenta) : [0, 1];
  const yMin = marcas[0]!;
  const yMax = marcas[marcas.length - 1]!;
  const ancho = ANCHO - M.izq - M.der;
  const alto = ALTO - M.arr - M.aba;
  const columna = ancho / n;
  const x = (semana: number) => M.izq + columna * (semana - 0.5);
  const y = (v: number) => M.arr + alto - ((v - yMin) / (yMax - yMin || 1)) * alto;
  const valor = formatoDelValor ?? ((v: number | null) => (v === null ? '—' : `${numero(v, 2)} ${unidad}`));
  const nombreDe = nombreDeColumna ?? ((s: number) => rotuloDeSemana(s).replace(/^S/, 'Semana '));
  const valorDe = (x: SerieDeSemanas, v: number | null) => (x.formato ?? valor)(v);
  const lecturaDe = (s: number) =>
    `${nombreDe(s)}${descargas.includes(s) ? ' (descarga)' : ''}: ${series.map((x) => `${x.nombre} ${valorDe(x, x.valores[s - 1] ?? null)}`).join(' · ')}`;
  const alTeclado = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setCursor((c) => Math.min(n, Math.max(1, (c ?? (d > 0 ? 0 : n + 1)) + d)));
    } else if (e.key === 'Home') setCursor(1);
    else if (e.key === 'End') setCursor(n);
  };
  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const enX = ((e.clientX - r.left) / r.width) * ANCHO;
    const s = Math.floor((enX - M.izq) / columna) + 1;
    setCursor(s >= 1 && s <= n ? s : null);
  };
  // Una etiqueta de semana cada tanto, para que no se encimen.
  const cadaCuanto = n <= 8 ? 1 : n <= 16 ? 2 : 4;
  // DL-204: con semanas de antes, las etiquetas se cuentan desde el inicio, para que la primera de la fase siempre se lea.
  const desdeLaColumna = separador?.columna ?? 1;
  const resumen = `${titulo}. ${n} ${n === 1 ? 'semana' : 'semanas'}, de ${numero(yMin, 2)} a ${numero(yMax, 2)} ${unidad}. ${series.map((s) => s.nombre).join(', ')}.`;

  return (
    <figure className="grafico-de-semanas" aria-labelledby={`${id}-titulo`} data-grafico-de-semanas={series.map((s) => s.clave).join(' ')}>
      <figcaption className="grafico-de-semanas__cabecera">
        <span id={`${id}-titulo`} className="grafico-de-semanas__titulo">
          {titulo}
        </span>
        <span className="grafico-de-semanas__acciones">
          {acciones}
          <ExplicacionAPedido nombre={COPY_GRAFICO_DE_SEMANAS.comoSeLee} como="div" lugar="esquina">
            <p>{COPY_GRAFICO_DE_SEMANAS.indicacion}</p>
            {explicacion ?? (
              <>
                <p>{COPY_GRAFICO_DE_SEMANAS.formas}</p>
                {ayuda}
                <p className="ayuda-con-ejemplo__ejemplo" data-ejemplo-resuelto>
                  {COPY_GRAFICO_DE_SEMANAS.ejemplo}
                </p>
              </>
            )}
          </ExplicacionAPedido>
        </span>
      </figcaption>
      <ul className="grafico-de-semanas__leyenda" aria-hidden="true">
        {series.map((s) => (
          <li key={s.clave}>
            <svg width="22" height="10" viewBox="0 0 22 10">
              {s.forma === 'hecho' ? null : <line x1="1" x2="21" y1="5" y2="5" className={`grafico-de-semanas__linea grafico-de-semanas__linea--${s.forma}`} />}
              {s.forma === 'estimado' ? <path d="M11 1 L15 5 L11 9 L7 5 Z" className="grafico-de-semanas__rombo" /> : <circle cx="11" cy="5" r="3" className={`grafico-de-semanas__punto grafico-de-semanas__punto--${s.forma}`} />}
            </svg>
            {s.nombre}
          </li>
        ))}
        {conIncompletas ? (
          <li data-leyenda-incompleta>
            <svg width="22" height="10" viewBox="0 0 22 10">
              <circle cx="11" cy="5" r="3" className="grafico-de-semanas__punto grafico-de-semanas__punto--incompleta" />
            </svg>
            {textoDeIncompleta}
          </li>
        ) : null}
        {descargas.length > 0 ? (
          <li>
            <span className="grafico-de-semanas__muestra-descarga" />
            Descarga
          </li>
        ) : null}
      </ul>
      <svg
        viewBox={`0 0 ${ANCHO} ${altoTotal}`}
        className="grafico-de-semanas__dibujo"
        role="img"
        aria-label={resumen}
        aria-describedby={`${id}-lectura`}
        tabIndex={0}
        onKeyDown={alTeclado}
        onPointerMove={alMover}
        onPointerLeave={() => setCursor(null)}
        onBlur={() => setCursor(null)}
        data-cursor={cursor ?? undefined}
      >
        {descargas
          .filter((s) => s >= 1 && s <= n)
          .map((s) => (
            <rect key={`d${s}`} x={x(s) - columna / 2} y={M.arr} width={columna} height={alto} className="grafico-de-semanas__descarga" />
          ))}
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.izq} x2={ANCHO - M.der} y1={y(m)} y2={y(m)} className="grafico-de-semanas__guia" />
            <text x={M.izq - 6} y={y(m)} className="grafico-de-semanas__eje grafico-de-semanas__eje--y">
              {numero(m, 2)}
            </text>
          </g>
        ))}
        {cuenta ? null : (
          <text x={4} y={M.arr - 1} className="grafico-de-semanas__eje grafico-de-semanas__eje--unidad">
            {unidad}
          </text>
        )}
        {Array.from({ length: n }, (_, k) => k + 1)
          .filter((s) => Math.abs(s - desdeLaColumna) % cadaCuanto === 0 || s === n)
          .map((s) => (
            <text key={s} x={x(s)} y={ALTO - 6} className="grafico-de-semanas__eje grafico-de-semanas__eje--x">
              {rotuloDeSemana(s)}
              {subrotulos[s - 1] ? (
                <tspan x={x(s)} dy={RENGLON_DEL_SUBROTULO} className="grafico-de-semanas__subrotulo" data-subrotulo>
                  {subrotulos[s - 1]}
                </tspan>
              ) : null}
            </text>
          ))}
        {separador && separador.columna > 1 && separador.columna <= n ? (
          <g className="grafico-de-semanas__separador" data-separador>
            <line x1={x(separador.columna) - columna / 2} x2={x(separador.columna) - columna / 2} y1={M.arr} y2={M.arr + alto} />
            <text x={x(separador.columna) - columna / 2 + 3} y={M.arr + 1} className="grafico-de-semanas__eje grafico-de-semanas__eje--separador">
              {separador.rotulo}
            </text>
          </g>
        ) : null}
        {cursor !== null ? <line x1={x(cursor)} x2={x(cursor)} y1={M.arr} y2={M.arr + alto} className="grafico-de-semanas__cursor" /> : null}
        {series.map((s) => {
          const corrido = (semana: number) => x(semana) + (s.corrimiento ?? 0) * columna;
          // Los tramos se cortan donde falta un valor: una semana sin dato no se une con la siguiente.
          const tramos: string[][] = [[]];
          s.valores.slice(0, n).forEach((v, k) => {
            if (v === null) tramos.push([]);
            else tramos[tramos.length - 1]!.push(`${corrido(k + 1)},${y(v)}`);
          });
          return (
            <g key={s.clave} data-serie={s.clave}>
              {/* DL-204 (GE-D04): lo realizado no se une con una línea; son puntos. */}
              {tramos
                .filter((t) => t.length > 1 && s.forma !== 'hecho')
                .map((t, k) => (
                  <polyline key={k} points={t.join(' ')} className={`grafico-de-semanas__linea grafico-de-semanas__linea--${s.forma}`} fill="none" />
                ))}
              {s.valores.slice(0, n).map((v, k) =>
                v === null ? null : s.forma === 'estimado' ? (
                  <path
                    key={k}
                    d={`M${corrido(k + 1)} ${y(v) - 4.5} L${corrido(k + 1) + 4.5} ${y(v)} L${corrido(k + 1)} ${y(v) + 4.5} L${corrido(k + 1) - 4.5} ${y(v)} Z`}
                    className={`grafico-de-semanas__rombo${s.orientativas?.[k] ? ' grafico-de-semanas__rombo--orientativo' : ''}`}
                  />
                ) : (
                  <circle
                    key={k}
                    cx={corrido(k + 1)}
                    cy={y(v)}
                    r={cursor === k + 1 ? 4.5 : 3.25}
                    className={`grafico-de-semanas__punto grafico-de-semanas__punto--${s.incompletas?.[k] ? 'incompleta' : s.forma}`}
                    data-incompleta={s.incompletas?.[k] ? '' : undefined}
                  />
                ),
              )}
            </g>
          );
        })}
      </svg>
      {/* RP-19: la lectura tiene su renglón reservado; aparece y desaparece sin mover nada. */}
      <p id={`${id}-lectura`} className="grafico-de-semanas__lectura nota" aria-live="polite">
        {cursor !== null ? lecturaDe(cursor) : <span className="visualmente-oculto">{COPY_GRAFICO_DE_SEMANAS.indicacion}</span>}
      </p>
      {pie}
      <button type="button" className="boton boton--discreto boton--compacto grafico-de-semanas__ver-tabla" aria-expanded={tabla} aria-controls={`${id}-tabla`} onClick={() => setTabla((t) => !t)} data-ver-tabla>
        {tabla ? 'Ocultar la tabla' : 'Ver la tabla'}
      </button>
      <div id={`${id}-tabla`} hidden={!tabla} className="grafico-de-semanas__tabla desplazable-x">
        {tabla ? (
          <table className="tabla tabla--compacta">
            <caption className="visualmente-oculto">{titulo}</caption>
            <thead>
              <tr>
                <th scope="col">Semana</th>
                {series.map((s) => (
                  <th key={s.clave} scope="col">
                    {s.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: n }, (_, k) => k + 1).map((s) => (
                <tr key={s} data-descarga={descargas.includes(s) ? '' : undefined}>
                  <th scope="row">
                    {nombreDeColumna ? nombreDeColumna(s) : s}
                    {descargas.includes(s) ? ' · descarga' : ''}
                  </th>
                  {series.map((x) => (
                    <td key={x.clave}>
                      {valorDe(x, x.valores[s - 1] ?? null)}
                      {x.orientativas?.[s - 1] ? ' (orientativa)' : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </figure>
  );
}
