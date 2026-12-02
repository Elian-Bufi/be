'use client';

/**
 * Las sesiones por semana, con el gráfico de semanas del editor (`GraficoDeSemanas`: lectura con el teclado, renglón
 * reservado y «Ver la tabla»). Simulacro del 4/12, y desde el 1/12 a la noche (Dirección: «un entrenador decide con lo
 * previsto frente a lo hecho»), **las previstas y las registradas lado a lado**:
 * - **Previstas** (punteadas y huecas, como todo lo planificado): las fechas que fija la agenda de la versión del plan que
 *   regía cada día, con las semanas de sus fases (`previstasPorSemana`). Solo si el plan tiene días asignados; si no, una
 *   línea lo dice y el gráfico muestra solo las registradas (las Plantillas de BE vienen sin días).
 * - **Registradas** (puntos llenos): las sesiones que la persona registró en esos siete días.
 * - No se restan ni se dice un porcentaje: dos cuentas de la misma semana, una al lado de la otra.
 * Esta pieza no lee nada: el Resumen le pasa las ejecuciones que ya leyó y las previstas que armó con el detalle del plan
 * (`resumen.tsx`). El período de una revisión vive en `lo-que-mira-el-entrenador.tsx`.
 */
import { useMemo } from 'react';
import { diaYMes } from '../graficos/eje-de-fechas';
import { GraficoDeSemanas, type SerieDeSemanas } from './grafico-de-semanas';
import { esIncompleta, SEMANAS_DEL_RESUMEN, sesionesPorSemana, textoDeDias, textoDeSesiones, type SemanaDelResumen } from './semanas-del-resumen';

export const COPY_LAS_ULTIMAS_SEMANAS = {
  titulo: `Las últimas ${SEMANAS_DEL_RESUMEN} semanas`,
  grafico: 'Sesiones registradas por semana',
  graficoConPrevistas: 'Sesiones previstas y registradas por semana',
  previstas: 'Previstas',
  registradas: 'Registradas',
  nota: 'Cada semana termina el día del rótulo; la última termina hoy. Una semana sin registros no es una semana sin entrenar: es una semana sin datos.',
  queEs: 'Cada punto es la cantidad de sesiones que la persona registró en esos siete días. Lo indicado y lo registrado de cada sesión, serie por serie, está en «Registros».',
  queEsConPrevistas:
    'Previstas, punteadas y huecas: las fechas que fija la agenda del plan que regía, con las semanas de cada fase. Registradas, en puntos llenos: las sesiones que la persona registró en esos siete días. Van lado a lado: no se restan.',
  sinDias: 'El plan no tiene días asignados: no hay previstas.',
  dondeSeAsignan: 'Los días se eligen en el plan, junto a cada sesión.',
  sinPlan: 'Ningún plan estuvo activo en estas semanas: no hay previstas.',
  leyendoElPlan: 'Leyendo la agenda del plan…',
  noSeLeyoElPlan: 'No pudimos leer la agenda del plan: se ven solo las registradas.',
  sinPlanEseDia: 'sin plan con días',
  verRegistros: 'Ver registros',
  verPlan: 'Ver plan',
  delPeriodo: 'Sesiones registradas en el período revisado',
  delPeriodoConPrevistas: 'Sesiones previstas y registradas en el período revisado',
  cargando: 'Leyendo las sesiones del período…',
  reintentar: 'Reintentar',
  incompleta: 'Semana incompleta',
  queEsLaIncompleta:
    'Las semanas terminan con el período. Si el período no es un múltiplo de 7 días, la primera semana empieza con el período y tiene menos días: su punto va tenue, con el borde punteado, y su rótulo dice cuántos días tiene.',
} as const;
const C = COPY_LAS_ULTIMAS_SEMANAS;

/** El ancho del dibujo de «Las últimas 4 semanas», en unidades del `viewBox` (el del editor es 360). */
const ANCHO_DEL_GRAFICO_DEL_RESUMEN = 540;

/** Las previstas, como las arma quien lee el plan: leyendo, sin poder leerlas, o la cuenta (con o sin días). */
export type PrevistasDeLasSemanas =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'falla'; readonly reintentar: () => void }
  | { readonly tipo: 'lista'; readonly valores: readonly (number | null)[]; readonly conDias: boolean; readonly sinPlan?: boolean };

/** Una semana en la que no regía un plan con días no es «0 previstas»: no se sabe. */
const textoDePrevistas = (n: number | null): string => (n === null ? C.sinPlanEseDia : textoDeSesiones(n));

/**
 * Cómo se nombra una semana en la lectura y en la tabla: «Semana del 3 nov al 9 nov»; la incompleta, con sus días
 * («26 oct, 1 día · semana incompleta»), para que 1 sesión en 1 día no se lea como una semana floja.
 */
export function nombreDeLaSemana(s: SemanaDelResumen, hoy: string): string {
  if (!esIncompleta(s)) return `Semana del ${diaYMes(s.desde, hoy)} al ${diaYMes(s.hasta, hoy)}`;
  const dias = textoDeDias(s.dias);
  return s.desde === s.hasta ? `${diaYMes(s.desde, hoy)}, ${dias} · ${C.incompleta.toLowerCase()}` : `Del ${diaYMes(s.desde, hoy)} al ${diaYMes(s.hasta, hoy)}, ${dias} · ${C.incompleta.toLowerCase()}`;
}

/** El gráfico, con las semanas ya contadas y, si las hay, las previstas al costado. `ancho`: el del dibujo (ver `GraficoDeSemanas`). */
export function GraficoDeSesionesPorSemana({
  semanas,
  hoy,
  titulo,
  previstas = null,
  ancho,
}: {
  semanas: readonly SemanaDelResumen[];
  hoy: string;
  titulo: string;
  previstas?: readonly (number | null)[] | null;
  ancho?: number;
}) {
  const incompletas = semanas.map(esIncompleta);
  const series: SerieDeSemanas[] = [
    ...(previstas ? [{ clave: 'previstas', nombre: C.previstas, forma: 'plan' as const, valores: previstas, corrimiento: -0.16, formato: textoDePrevistas }] : []),
    { clave: 'sesiones', nombre: previstas ? C.registradas : 'Sesiones registradas', forma: 'hecho', valores: semanas.map((s) => s.sesiones), corrimiento: previstas ? 0.16 : 0, incompletas },
  ];
  return (
    <GraficoDeSemanas
      titulo={titulo}
      semanas={semanas.length}
      series={series}
      unidad="sesiones"
      cuenta
      formatoDelValor={textoDeSesiones}
      explicacion={
        <>
          <p>{previstas ? C.queEsConPrevistas : C.queEs}</p>
          {incompletas.some(Boolean) ? <p>{C.queEsLaIncompleta}</p> : null}
        </>
      }
      rotuloDeSemana={(n) => diaYMes(semanas[n - 1]?.hasta ?? hoy, hoy)}
      subrotuloDeSemana={(n) => {
        const s = semanas[n - 1];
        return s && esIncompleta(s) ? textoDeDias(s.dias) : null;
      }}
      nombreDeColumna={(n) => {
        const s = semanas[n - 1];
        return s ? nombreDeLaSemana(s, hoy) : `Semana ${n}`;
      }}
      textoDeIncompleta={C.incompleta}
      ancho={ancho}
    />
  );
}

/** Lo que se dice de las previstas debajo del título: nada si están, una línea si no las hay o no se leyeron. */
export function NotaDeLasPrevistas({ previstas, onVerPlan }: { previstas: PrevistasDeLasSemanas; onVerPlan?: (() => void) | null }) {
  if (previstas.tipo === 'cargando') return <p className="nota">{C.leyendoElPlan}</p>;
  if (previstas.tipo === 'falla')
    return (
      <p className="nota">
        {C.noSeLeyoElPlan}{' '}
        <button type="button" className="boton boton--discreto boton--compacto" onClick={previstas.reintentar}>
          {C.reintentar}
        </button>
      </p>
    );
  if (previstas.conDias) return null;
  if (previstas.sinPlan) return <p className="nota" data-sin-plan>{C.sinPlan}</p>;
  return (
    <p className="nota" data-sin-dias>
      {C.sinDias} {C.dondeSeAsignan}{' '}
      {onVerPlan ? (
        <button type="button" className="boton boton--discreto boton--compacto boton--con-flecha" data-navega onClick={onVerPlan}>
          {C.verPlan}
        </button>
      ) : null}
    </p>
  );
}

export function LasUltimasSemanas({
  ejecuciones,
  hoy,
  previstas,
  onVerRegistros,
  onVerPlan,
}: {
  ejecuciones: readonly { readonly date: string }[];
  hoy: string;
  previstas: PrevistasDeLasSemanas;
  onVerRegistros: () => void;
  onVerPlan: () => void;
}) {
  const semanas = useMemo(() => sesionesPorSemana(ejecuciones, hoy), [ejecuciones, hoy]);
  const conPrevistas = previstas.tipo === 'lista' && previstas.conDias ? previstas.valores : null;
  return (
    <section className="seccion seccion--media las-ultimas-semanas" aria-labelledby="titulo-las-ultimas-semanas" data-las-ultimas-semanas data-recorrido="las-ultimas-semanas">
      <h2 id="titulo-las-ultimas-semanas">{C.titulo}</h2>
      <p className="nota">{C.nota}</p>
      <NotaDeLasPrevistas previstas={previstas} onVerPlan={onVerPlan} />
      {/* Más ancho que alto: ocupa la tarjeta en 1920 sin agrandar la letra (Dirección, 2/12: «la mitad derecha vacía»). */}
      <GraficoDeSesionesPorSemana semanas={semanas} hoy={hoy} titulo={conPrevistas ? C.graficoConPrevistas : C.grafico} previstas={conPrevistas} ancho={ANCHO_DEL_GRAFICO_DEL_RESUMEN} />
      <div className="acciones">
        <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onVerRegistros}>
          {C.verRegistros}
        </button>
      </div>
    </section>
  );
}
