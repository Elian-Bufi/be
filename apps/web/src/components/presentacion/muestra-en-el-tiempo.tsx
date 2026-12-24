'use client';

/**
 * «Probalo»: el instrumento de 12 semanas de la portada (maqueta A, aprobada por Dirección el 2026-12-02). Tres paneles,
 * uno por área, sobre el mismo eje de semanas: elegir una semana en el eje, o tocar un gráfico, la marca en los tres a la
 * vez, como en «Patrones» («elegir un día en uno lo elige en todos»). Debajo, la lectura de la semana elegida.
 * - Los datos son inventados para esta página (`muestra.ts`) y lo dice: «Datos de muestra».
 * - Un eje por panel, cada uno con su unidad; cada panel dice su nombre, así que el color no es lo único que lo distingue.
 * - Con el teclado: las semanas son un grupo de botones con un solo punto de tabulación; las flechas, Inicio y Fin
 *   cambian de semana. La lectura es texto y se anuncia con cortesía.
 * - Debajo, la frase de todo gráfico con dos áreas o más (`FRASE_DE_LA_COINCIDENCIA`, GR-T06): coincidir no es causar.
 * Cada panel se dibuja al ancho que tiene (con un ancho de partida para el HTML del servidor), para que el texto no se
 * deforme.
 */
import { FRASE_DE_LA_COINCIDENCIA } from '@be/domain';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import {
  conSigno,
  diaDeLaSemanaN,
  DOCE_SEMANAS as D,
  fechaCorta,
  fuerzaEstimada,
  kg,
  MES,
  numero,
  SEMANAS,
  SESIONES_POR_SEMANA,
  TOMAS_POR_SEMANA,
  versionDeEntrenamiento,
  versionDeNutricion,
} from './muestra';

const f1 = (n: number) => n.toFixed(1);
const ALTO = 112;
const ARRIBA = 26;
const ABAJO = 20;
const SEMANA_DE_PARTIDA = 8;
const SEMANAS_CON_TOMA = [...TOMAS_POR_SEMANA.keys()];

interface Panel {
  readonly clave: 'n' | 'e' | 'a';
  readonly area: string;
  readonly clase: string;
  readonly que: string;
  readonly unidad: string;
  readonly descripcion: string;
  readonly min: number;
  readonly max: number;
  readonly valores: readonly number[];
  readonly indices?: readonly number[];
  readonly versiones?: readonly (readonly [number, string])[];
  readonly revisiones?: readonly number[];
  readonly objetivo?: readonly number[];
  readonly cortada?: boolean;
  readonly etiqueta: (v: number) => string;
}

const PANELES: readonly Panel[] = [
  {
    clave: 'n',
    area: 'Nutrición',
    clase: 'pt-de-nutricion',
    que: 'Calorías registradas, promedio por día',
    unidad: 'kcal',
    descripcion: 'Calorías registradas por semana, de 7 sep a 23 nov, con datos inventados para esta página',
    min: 1700,
    max: 2200,
    valores: D.kcal,
    versiones: [[3, 'v4']],
    revisiones: [3, 7, 11],
    objetivo: D.objetivo,
    etiqueta: (v) => numero(v),
  },
  {
    clave: 'e',
    area: 'Entrenamiento',
    clase: 'pt-de-entrenamiento',
    que: 'Sentadilla trasera con barra, carga de la última serie',
    unidad: 'kg',
    descripcion: 'Carga de la última serie de sentadilla por semana, con datos inventados para esta página',
    min: 44,
    max: 57.5,
    valores: D.carga,
    versiones: [[6, 'v2']],
    revisiones: [6],
    etiqueta: (v) => `${kg(v)} kg`,
  },
  {
    clave: 'a',
    area: 'Antropometría',
    clase: 'pt-de-antropometria',
    que: 'Perímetro de cintura, en cada toma',
    unidad: 'cm',
    descripcion: 'Perímetro de cintura en cada toma, con datos inventados para esta página',
    min: 75.5,
    max: 79.2,
    valores: SEMANAS_CON_TOMA.map((t) => TOMAS_POR_SEMANA.get(t)![0]),
    indices: SEMANAS_CON_TOMA,
    cortada: true,
    etiqueta: (v) => `${numero(v, 1)} cm`,
  },
];

/** El dibujo de un panel al ancho `W`, con la semana `sel` marcada. */
function DibujoDelPanel({ p, W, sel }: { p: Panel; W: number; sel: number }) {
  const cw = W / SEMANAS;
  const x = (i: number) => cw * (i + 0.5);
  const y = (v: number) => ARRIBA + (1 - (v - p.min) / (p.max - p.min)) * (ALTO - ARRIBA - ABAJO);
  const idx = p.indices ?? p.valores.map((_, i) => i);
  const linea = idx.map((i, k) => `${k ? 'L' : 'M'}${f1(x(i))} ${f1(y(p.valores[k]!))}`).join('');
  const base = f1(ALTO - ABAJO);
  const elegido = idx.indexOf(sel);
  let valor = null;
  if (elegido >= 0) {
    const t = p.etiqueta(p.valores[elegido]!);
    const tw = t.length * 6.8 + 6;
    const tx = Math.min(Math.max(x(sel), tw / 2 + 2), W - tw / 2 - 2);
    const ty = Math.max(12, y(p.valores[elegido]!) - 11);
    valor = (
      <text className="pt-i-valor" textAnchor="middle" x={f1(tx)} y={f1(ty)}>
        {t}
      </text>
    );
  }
  return (
    <>
      {[0, 0.5, 1].map((t) => {
        const yy = f1(ARRIBA + t * (ALTO - ARRIBA - ABAJO));
        return <line key={t} className="pt-i-grilla" x1="0" x2={W} y1={yy} y2={yy} />;
      })}
      <rect className="pt-i-banda" x={f1(cw * sel)} y="0" width={f1(cw)} height={ALTO} />
      {(p.versiones ?? []).map(([i, texto]) => (
        <g key={texto}>
          <line className="pt-i-version" x1={f1(cw * i)} x2={f1(cw * i)} y1="0" y2={ALTO} />
          <text className="pt-i-version-texto" x={f1(cw * i + 4)} y="11">
            {texto}
          </text>
        </g>
      ))}
      {p.objetivo ? <path className="pt-i-objetivo" d={p.objetivo.map((v, i) => `${i ? 'L' : 'M'}${f1(cw * i)} ${f1(y(v))}H${f1(cw * (i + 1))}`).join('')} /> : null}
      {p.cortada ? null : <path className="pt-i-area" d={`${linea}L${f1(x(idx[idx.length - 1]!))} ${base}L${f1(x(idx[0]!))} ${base}Z`} />}
      <path className={`pt-i-linea${p.cortada ? ' pt-i-linea--cortada' : ''}`} d={linea} />
      {(p.revisiones ?? []).map((i) => (
        <circle key={i} className="pt-i-revision" cx={f1(x(i))} cy={ALTO - 7} r="4" />
      ))}
      <line className="pt-i-cursor" x1={f1(x(sel))} x2={f1(x(sel))} y1="0" y2={ALTO} />
      {idx.map((i, k) => (
        <circle key={i} className={`pt-i-punto${i === sel ? ' pt-i-punto--elegido' : ''}`} cx={f1(x(i))} cy={f1(y(p.valores[k]!))} r={i === sel ? 5.5 : 3.5} />
      ))}
      {valor}
    </>
  );
}

/** La lectura de la semana `sel`, área por área. */
function lecturaDeLaSemana(sel: number) {
  const a = diaDeLaSemanaN(sel);
  const b = diaDeLaSemanaN(sel, 6);
  const titulo = `Semana del ${a.getMonth() === b.getMonth() ? a.getDate() : fechaCorta(a)} al ${fechaCorta(b)} ${b.getFullYear()}`;
  const dn = sel > 0 ? ` · frente a la semana anterior: ${conSigno(D.kcal[sel]! - D.kcal[sel - 1]!)} kcal` : '';
  const c = D.carga[sel]!;
  const r = D.repeticiones[sel]!;
  const toma = TOMAS_POR_SEMANA.get(sel);
  const k = SEMANAS_CON_TOMA.indexOf(sel);
  let antropometria: { valor: string; unidad: string; que: string; contexto: string };
  if (toma) {
    const primera = TOMAS_POR_SEMANA.get(0)!;
    const anterior = k > 0 ? TOMAS_POR_SEMANA.get(SEMANAS_CON_TOMA[k - 1]!)! : null;
    antropometria = {
      valor: numero(toma[0], 1),
      unidad: 'cm',
      que: `Cintura en la toma del ${fechaCorta(diaDeLaSemanaN(sel))} · Σ 8 pliegues ${numero(toma[1], 1)} mm`,
      contexto: anterior
        ? `Desde la anterior (${fechaCorta(diaDeLaSemanaN(SEMANAS_CON_TOMA[k - 1]!))}): ${conSigno(toma[0] - anterior[0], 1)} cm · desde la primera (${fechaCorta(diaDeLaSemanaN(0))}): ${conSigno(toma[0] - primera[0], 1)} cm`
        : 'Es la primera toma: desde acá se mide la evolución.',
    };
  } else {
    const previa = SEMANAS_CON_TOMA.filter((s) => s < sel).pop()!;
    antropometria = {
      valor: 'Sin toma',
      unidad: '',
      que: 'No hubo toma esta semana',
      contexto: `La anterior: ${fechaCorta(diaDeLaSemanaN(previa))}, cintura ${numero(TOMAS_POR_SEMANA.get(previa)![0], 1)} cm`,
    };
  }
  return {
    titulo,
    celdas: [
      {
        area: 'Nutrición',
        clase: 'pt-de-nutricion',
        valor: numero(D.kcal[sel]!),
        unidad: 'kcal por día',
        que: `${D.diasConRegistro[sel]} de 7 días con registro`,
        contexto: `Objetivo del profesional: ${numero(D.objetivo[sel]!)} kcal por día · ${versionDeNutricion(sel)}${dn}`,
      },
      {
        area: 'Entrenamiento',
        clase: 'pt-de-entrenamiento',
        valor: `${kg(c)} × ${r}`,
        unidad: 'kg × rep',
        que: `RIR ${D.rir[sel]} en la última serie · ${SESIONES_POR_SEMANA[sel]} sesiones`,
        contexto: `1RM estimado (Epley, con el RIR) ≈ ${numero(fuerzaEstimada(c, r, D.rir[sel]!), 1)} kg · ${versionDeEntrenamiento(sel)}`,
      },
      { area: 'Antropometría', clase: 'pt-de-antropometria', ...antropometria },
    ],
  };
}

export function MuestraEnElTiempo() {
  const [sel, setSel] = useState(SEMANA_DE_PARTIDA);
  const [ancho, setAncho] = useState(1000);
  const primerPanel = useRef<SVGSVGElement>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);

  // Cada panel, al ancho que tiene: se mide el primero (los tres miden lo mismo) y se vuelve a medir si cambia.
  useEffect(() => {
    const svg = primerPanel.current;
    if (!svg) return;
    const medir = () => setAncho(Math.max(240, Math.round(svg.getBoundingClientRect().width)));
    medir();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir);
      return () => window.removeEventListener('resize', medir);
    }
    const observador = new ResizeObserver(medir);
    observador.observe(svg);
    return () => observador.disconnect();
  }, []);

  const elegir = (i: number, enfocar = false) => {
    const n = Math.max(0, Math.min(SEMANAS - 1, i));
    setSel(n);
    if (enfocar) botones.current[n]?.focus();
  };

  const alTocarElGrafico = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width > 0) elegir(Math.floor((e.clientX - r.left) / (r.width / SEMANAS)));
  };

  const conLasFlechas = (e: KeyboardEvent<HTMLDivElement>) => {
    const destino = ({ ArrowLeft: sel - 1, ArrowRight: sel + 1, Home: 0, End: SEMANAS - 1 } as Record<string, number>)[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    elegir(destino, true);
  };

  const lectura = lecturaDeLaSemana(sel);

  return (
    <div className="pt-instrumento">
      <div className="pt-instrumento__cabeza">
        <span>
          <b>Probalo:</b> elegí una semana en el eje o tocá un gráfico
        </span>
        <span className="pt-chip">Datos de muestra · 7 sep a 29 nov 2026</span>
      </div>
      <div className="pt-instrumento__cuerpo">
        {PANELES.map((p, n) => (
          <div key={p.clave} className={`pt-panel ${p.clase}`}>
            <p className="pt-panel__titulo">
              <b>{p.area}</b>
              <span>{p.que}</span>
              <span className="pt-panel__unidad">{p.unidad}</span>
            </p>
            <svg
              ref={n === 0 ? primerPanel : undefined}
              className="pt-grafico"
              viewBox={`0 0 ${ancho} ${ALTO}`}
              role="img"
              aria-labelledby={`pt-panel-${p.clave}`}
              onClick={alTocarElGrafico}
            >
              <title id={`pt-panel-${p.clave}`}>{p.descripcion}</title>
              <DibujoDelPanel p={p} W={ancho} sel={sel} />
            </svg>
          </div>
        ))}
        <div className="pt-semanas" role="group" aria-label="Elegí una semana" onKeyDown={conLasFlechas}>
          {Array.from({ length: SEMANAS }, (_, i) => {
            const a = diaDeLaSemanaN(i);
            const b = diaDeLaSemanaN(i, 6);
            const nuevoMes = i === 0 || a.getMonth() !== diaDeLaSemanaN(i - 1).getMonth();
            return (
              <button
                key={i}
                ref={(el) => {
                  botones.current[i] = el;
                }}
                type="button"
                className={`pt-semana${nuevoMes ? ' pt-semana--mes' : ''}`}
                aria-label={`Semana del ${fechaCorta(a)} al ${fechaCorta(b)}`}
                aria-pressed={i === sel}
                tabIndex={i === sel ? 0 : -1}
                onClick={() => elegir(i)}
              >
                <span className="pt-semana__d">{a.getDate()}</span>
                <span className="pt-semana__m">{MES[a.getMonth()]}</span>
              </button>
            );
          })}
        </div>
        <p className="pt-instrumento__ayuda">
          Línea vertical de trazos: nueva versión del plan. Línea horizontal de puntos: el objetivo de calorías. Círculo abajo: revisión. Con el teclado, las
          flechas cambian de semana.
        </p>
      </div>
      <div className="pt-lectura" aria-live="polite">
        <div className="pt-lectura__cabeza">
          <h3>{lectura.titulo}</h3>
          <div className="pt-pasar">
            <button type="button" disabled={sel === 0} onClick={() => elegir(sel - 1)}>
              ← Anterior
            </button>
            <button type="button" disabled={sel === SEMANAS - 1} onClick={() => elegir(sel + 1)}>
              Siguiente →
            </button>
          </div>
        </div>
        <div className="pt-lectura__celdas">
          {lectura.celdas.map((c) => (
            <div key={c.area} className={`pt-celda ${c.clase}`}>
              <span className="pt-celda__area">{c.area}</span>
              <span className="pt-celda__valor">
                {c.valor}
                {c.unidad ? <small>{c.unidad}</small> : null}
              </span>
              <span className="pt-celda__que">{c.que}</span>
              <span className="pt-celda__contexto">{c.contexto}</span>
            </div>
          ))}
        </div>
        <p className="pt-frase">
          BE muestra qué coincidió, sin afirmar causas: <q>{FRASE_DE_LA_COINCIDENCIA}</q>
        </p>
      </div>
    </div>
  );
}
