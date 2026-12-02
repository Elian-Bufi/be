'use client';

/**
 * Lo que mira un entrenador en el Resumen de Entrenamiento y en cada revisión (Dirección, 1/12 a la noche: «lo primero que
 * mira es si progresan los ejercicios»; y que no falten las notas de la persona, la duración y los descansos). Las cuentas
 * son de `resumen-del-entrenador.ts`; acá se leen las pocas cosas que faltan y se dibuja, compacto, para 1920, 1440 y 1280.
 *
 * Las lecturas, contadas (el límite por cuenta de la API protegida):
 * - **El detalle de cada versión del plan que rigió en el período** (API-SER-01, `usePlanesDelPeriodo`): la agenda y las
 *   fases para las previstas, los objetivos por serie para lo indicado, y la fase de hoy. Casi siempre es una versión.
 * - **Las notas de la persona y el esfuerzo de la sesión** (API-TRN-25-LISTA y API-ESF-02), una lectura cada una para el
 *   período entero, como en Registros.
 * - **Las zonas de los ejercicios** (API-EJE-05, hasta 50 por pedido), recién al abrir «Series efectivas por músculo».
 * - **Los descansos de una sesión** (API-TIE-03), recién al tocar «Ver descansos» en esa sesión.
 * Nada se lee por ejercicio: el historial de un ejercicio se abre a pedido, con sus propias lecturas, como en el editor.
 */
import {
  duracionParaMostrar,
  nivelDeCalor,
  numero,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type EjecucionDeEntrenamiento,
  type NotacionDelEsfuerzo,
  type ObjetivosDeLaVersion,
  type PlanConObjetivos,
  type ResumenDeVersionDePlanDeEntrenamiento,
} from '@be/domain';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { CuadroEnfocado } from '../../../../components/cuadro-enfocado';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { FiguraDeCalor } from '../../../../components/figura-de-calor';
import { api, type Resultado } from '../../../../lib/api';
import { useFichasVisuales } from '../../../../lib/fichas-visuales';
import { diaYMesCivil } from '../../../../lib/formato';
import { mensajeDeFallo } from '../../../../lib/intento';
import { objetivosDelPlanLeido } from '../graficos/adaptadores';
import { COPY_DEL_HISTORIAL, PasoDelHistorialDiferido } from '../graficos/entrenamiento/acceso-al-historial';
import { limitarLectura } from '../seguimiento/contexto';
import { useEntrenamiento } from './entrenamiento';
import { COPY_LAS_ULTIMAS_SEMANAS, GraficoDeSesionesPorSemana, NotaDeLasPrevistas, type PrevistasDeLasSemanas } from './las-ultimas-semanas';
import {
  descansosDeLaSesion,
  faseDeHoy,
  origenDeLaProcedencia,
  previstasPorSemana,
  seriesDeTrabajo,
  seriesPorMusculo,
  seriesSinZonasPorOrigen,
  semanasDelTableroDelPeriodo,
  sesionesConSuTiempo,
  tableroPorEjercicio,
  textoDeLaFase,
  textoDeLaSerie,
  textoDeLosDudosos,
  textoDelCambio,
  textoDeSeriesDeLaZona,
  ultimasNotas,
  vigenciasDeLasVersiones,
  type FilaDelTablero,
  type SemanaDelEjercicio,
  type Tramo,
} from './resumen-del-entrenador';
import { useTiemposDeLaSesion } from './series-y-tiempos';
import { sesionesPorSemana } from './semanas-del-resumen';

type Contexto = ContextoDeRevisionDeEntrenamientoResponse['data'];

/** «Las 22 son», «Es», «3 son», «1 es»: cuántas de las series sin zonas son de un origen. */
const cuantasSon = (n: number, total: number): string => (n === total ? (n === 1 ? 'Es' : `Las ${n} son`) : n === 1 ? '1 es' : `${n} son`);
type Version = Pick<ResumenDeVersionDePlanDeEntrenamiento, 'planId' | 'activatedAt' | 'isEffective' | 'effortNotation'>;

export const COPY_LO_QUE_MIRA_EL_ENTRENADOR = {
  tablero: 'Qué cambió esta semana, por ejercicio',
  tableroQueEs: 'Cada ejercicio con series registradas en los últimos 14 días: los últimos 7 frente a los 7 anteriores. Primero, los de más series esta semana.',
  comoSeLee: 'Cómo se lee el tablero',
  metodo:
    '1RM estimado con Epley: de cada sesión, la serie de más carga escrita por la persona, con el RIR de 0 a 2 y hasta 12 repeticiones equivalentes. Con más repeticiones, sin RIR o sin carga, se ve solo carga × repeticiones. Es una estimación, no una repetición máxima medida.',
  queEsElCambio: 'El cambio compara el 1RM estimado de las dos semanas; sin 1RM, la mejor serie (la de más carga). En su unidad, nunca en porcentaje.',
  queSonLasMarcas: 'Las marcas ubican lo que pasó: el esfuerzo escrito frente al indicado, serie por serie, y una carga que se repite. La lectura es tuya.',
  ejercicio: 'Ejercicio',
  indicado: 'Indicado',
  estaSemana: 'Últimos 7 días',
  anterior: 'Los 7 anteriores',
  unoRM: '1RM estimado',
  cambio: 'Cambio',
  tendencia: '4 semanas',
  series: (n: number) => (n === 1 ? '1 serie' : `${n} series`),
  sinRegistros: 'sin registros',
  historial: 'Historial',
  sinTablero: 'Sin series registradas en los últimos 14 días. La persona registra cada serie desde la app; lo registrado aparece acá y en «Registros».',
  mas: (n: number) => (n === 1 ? 'Hay 1 ejercicio más con registros: está en «Registros».' : `Hay ${n} ejercicios más con registros: están en «Registros».`),
  verRegistros: 'Ver registros',
  prepararRevision: 'Preparar la revisión',
  delPeriodo: 'Por ejercicio: la última semana del período frente a los 7 días anteriores',
  enElPeriodo: 'en la última semana',
  ultimaDelPeriodo: 'Última semana',
  anteriorDelPeriodo: 'Los 7 anteriores',
  antesDelPeriodo: (desde: string) => `El período es más corto que 4 semanas: para comparar dos semanas enteras y ver la tendencia, se leen también los días de antes, desde el ${desde}.`,
  leyendoLoDeAntes: 'Leyendo los días anteriores al período…',
  noSeLeyoLoDeAntes: 'No pudimos leer los días anteriores al período: sin ellos no hay con qué comparar la última semana.',
  // Lo que contó y cómo fueron las sesiones.
  loQueConto: 'Lo que contó',
  loQueContoQueEs: 'Las notas que dejó la persona al terminar una sesión, tal cual las escribió.',
  sinNotas: 'Todavía no dejó notas en estas 4 semanas. Las escribe en la app al terminar una sesión.',
  verTodas: 'Ver todas en Registros',
  noSeLeyeronLasNotas: 'No pudimos leer las notas.',
  sesiones: 'Duración y esfuerzo',
  sesionesQueEs: 'Los minutos y el esfuerzo de la sesión (de 0 a 10) los responde la persona al terminar; los descansos, si usó el cronómetro de la app.',
  sesion: 'Sesión',
  duracion: 'Duración',
  esfuerzo: 'Esfuerzo (0 a 10)',
  descansos: 'Descansos',
  verDescansos: 'Ver descansos',
  verDescansosDeLaUltima: 'Ver descansos de la última sesión',
  descansosDeLaUltima: 'Descansos de la última sesión',
  leyendoEsfuerzos: 'Leyendo los minutos y el esfuerzo de las sesiones…',
  otrasSinDatos: (n: number) => (n === 1 ? 'Otra sesión reciente no tiene minutos ni esfuerzo.' : `Otras ${n} sesiones recientes no tienen minutos ni esfuerzo.`),
  sinSesiones: 'Sin sesiones registradas en estas 4 semanas: se registran desde la app de la persona.',
  sinEsfuerzos: 'Ninguna sesión tiene minutos ni esfuerzo: para que la app los pregunte, prendé «Pedir el esfuerzo de la sesión al terminar» en el plan.',
  noSeLeyoElEsfuerzo: 'No pudimos leer los minutos y el esfuerzo de las sesiones.',
  delCronometro: 'cronómetro',
  escrito: 'escrito',
  minutos: (n: number) => `${n} min`,
  leyendoDescansos: 'Leyendo…',
  sinDescansos: 'sin descansos medidos',
  noSeLeyeronLosDescansos: 'No se pudieron leer.',
  descansosEnTexto: (medida: string, indicada: string | null, n: number) => `mediana ${medida}${indicada ? ` · indicado ${indicada}` : ''} · ${n} ${n === 1 ? 'medido' : 'medidos'}`,
  // Series efectivas por músculo.
  porMusculo: 'Series efectivas por músculo',
  porMusculoResumen: 'Los últimos 7 días y los 7 anteriores, en la figura y en la tabla',
  porMusculoQueEs: 'Cada serie efectiva registrada cuenta 1 en las zonas principales del ejercicio y ½ en las secundarias. El calentamiento y los datos dudosos no cuentan.',
  musculo: 'Músculo',
  leyendoZonas: 'Leyendo las zonas de los ejercicios…',
  noSeLeyeronLasZonas: 'No pudimos leer las zonas de los ejercicios.',
  sinSeriesPorMusculo: 'Sin series registradas en los últimos 14 días: no hay nada que repartir por músculo.',
  sinZonas: (n: number) =>
    n === 1 ? '1 serie de los últimos 7 días es de un ejercicio sin zonas cargadas: no se reparte.' : `${n} series de los últimos 7 días son de ejercicios sin zonas cargadas: no se reparten.`,
  sinSeriesEstaSemana: 'Sin series en los últimos 7 días; las de los 7 anteriores son de ejercicios sin zonas cargadas.',
  // De dónde son: quién les carga las zonas depende de eso (Dirección, 2/12).
  sinZonasDelCatalogo: (n: number, total: number) =>
    `${cuantasSon(n, total)} de ejercicios del catálogo de BE: sus zonas las completa Administración, en «Catálogo de BE» → «Ejercicios».`,
  sinZonasPropias: (n: number, total: number) => `${cuantasSon(n, total)} de ejercicios propios: quien los creó les carga las zonas en «Mis ejercicios».`,
  sinZonasOtras: (n: number, total: number) => `${cuantasSon(n, total)} de ejercicios hechos en lugar del indicado o que no se pudieron leer.`,
  reintentar: 'Reintentar',
} as const;
const C = COPY_LO_QUE_MIRA_EL_ENTRENADOR;

// ─── Las versiones del plan del período ──────────────────────────────────────────────────────────────────────────────

export type PlanesDelPeriodo = { readonly tipo: 'cargando' } | { readonly tipo: 'listo'; readonly planes: ReadonlyMap<string, PlanConObjetivos | null>; readonly reintentar: () => void };

/**
 * El detalle de cada versión que rigió en el período (API-SER-01): una lectura por versión, casi siempre una. Una versión
 * que no se pudo leer queda en `null` y lo que depende de ella lo dice («No pudimos leer la agenda del plan»).
 */
export function usePlanesDelPeriodo(planIds: readonly string[]): PlanesDelPeriodo {
  const { token, sesionPerdida } = useEntrenamiento();
  const clave = [...new Set(planIds)].sort().join(',');
  const [estado, setEstado] = useState<{ clave: string; planes: ReadonlyMap<string, PlanConObjetivos | null> } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const perdida = useRef(sesionPerdida);
  perdida.current = sesionPerdida;
  useEffect(() => {
    const ids = clave ? clave.split(',') : [];
    let vigente = true;
    void Promise.all(ids.map((planId) => limitarLectura(() => api.planConObjetivos(token, planId)))).then((rs) => {
      if (!vigente || rs.some((r) => perdida.current(r))) return;
      setEstado({ clave, planes: new Map(ids.map((id, i) => [id, rs[i]!.ok ? (rs[i] as { datos: { data: PlanConObjetivos } }).datos.data : null] as const)) });
    });
    return () => {
      vigente = false;
    };
  }, [token, clave, vuelta]);
  const reintentar = useCallback(() => {
    setEstado(null);
    setVuelta((v) => v + 1);
  }, []);
  // El mismo objeto mientras no cambie lo leído: el tablero y las previstas se recalculan solo con una lectura nueva.
  const listo = estado && estado.clave === clave ? estado : null;
  return useMemo<PlanesDelPeriodo>(() => (listo ? { tipo: 'listo', planes: listo.planes, reintentar } : { tipo: 'cargando' }), [listo, reintentar]);
}

/** Las previstas por semana del período, con las versiones que rigieron y su agenda. */
export function previstasDelPeriodo(planes: PlanesDelPeriodo, versiones: readonly Version[], zona: string, periodo: Tramo, semanas: readonly Tramo[]): PrevistasDeLasSemanas {
  // Sin una versión activa en el período no hay agenda que mirar: no es «sin días asignados».
  if (versiones.length === 0) return { tipo: 'lista', valores: semanas.map(() => null), conDias: false, sinPlan: true };
  if (planes.tipo === 'cargando') return { tipo: 'cargando' };
  const vigencias = vigenciasDeLasVersiones(versiones, zona, periodo);
  // Si alguna versión no se leyó, la cuenta quedaría corta sin decirlo: se dice y se reintenta.
  if (vigencias.some((v) => planes.planes.get(v.planId) === null)) return { tipo: 'falla', reintentar: planes.reintentar };
  const r = previstasPorSemana(semanas, vigencias, new Map([...planes.planes].map(([id, p]) => [id, p ? { agenda: p.agenda, planning: p.planning ?? null, blocks: p.blocks } : null] as const)));
  return { tipo: 'lista', valores: r.valores, conDias: r.conDias };
}

const objetivosDe = (planes: PlanesDelPeriodo): ReadonlyMap<string, ObjetivosDeLaVersion> | null =>
  planes.tipo === 'listo' ? new Map([...planes.planes].flatMap(([id, p]) => (p ? [[id, objetivosDelPlanLeido(p)] as const] : []))) : null;

const notacionesDe = (versiones: readonly Version[]): ReadonlyMap<string, NotacionDelEsfuerzo> => new Map(versiones.map((v) => [v.planId, v.effortNotation ?? 'RIR'] as const));

/** La fase de hoy de la versión vigente: «Semana 3 de 4 · Base», o `null`. */
export function faseDelPlanVigente(planes: PlanesDelPeriodo, versiones: readonly Version[], hoy: string): string | null {
  const vigente = versiones.find((v) => v.isEffective);
  const plan = vigente && planes.tipo === 'listo' ? planes.planes.get(vigente.planId) : null;
  const f = plan ? faseDeHoy(plan.planning ?? null, plan.blocks, hoy) : null;
  return f ? textoDeLaFase(f) : null;
}

// ─── La tendencia de 4 semanas ───────────────────────────────────────────────────────────────────────────────────────

/**
 * Un dibujo chico de las 4 semanas, sin interacción: lo que dice está escrito al lado para el lector. No usa el
 * `Minigrafico` de la ficha porque ese dibuja una serie de la proyección (API-PRJ-01), con su calidad y sus tramos; esto
 * son cuatro valores semanales ya contados acá.
 */
function Tendencia({ fila, nombresDeSemana }: { fila: FilaDelTablero; nombresDeSemana: readonly string[] }) {
  const valores = fila.tendencia;
  const presentes = valores.filter((v): v is number => v !== null);
  const enTexto = `${fila.queDibuja === 'unoRM' ? 'Tendencia del 1RM estimado' : 'Tendencia de la mejor carga'}: ${valores.map((v, k) => `${nombresDeSemana[k] ?? `semana ${k + 1}`} ${v === null ? 'sin dato' : `${numero(v, 2)} ${fila.unidad ?? ''}`}`).join(', ')}.`;
  if (presentes.length === 0) return <span className="nota">—</span>;
  const ancho = 88;
  const alto = 26;
  const min = Math.min(...presentes);
  const max = Math.max(...presentes);
  const x = (k: number) => 4 + (k * (ancho - 8)) / Math.max(1, valores.length - 1);
  const y = (v: number) => (max === min ? alto / 2 : alto - 4 - ((v - min) / (max - min)) * (alto - 8));
  const tramos: string[][] = [[]];
  valores.forEach((v, k) => (v === null ? tramos.push([]) : tramos[tramos.length - 1]!.push(`${x(k)},${y(v)}`)));
  return (
    <span className="tendencia-del-ejercicio">
      <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" className="tendencia-del-ejercicio__dibujo">
        {tramos
          .filter((t) => t.length > 1)
          .map((t, k) => (
            <polyline key={k} points={t.join(' ')} fill="none" className="tendencia-del-ejercicio__linea" />
          ))}
        {valores.map((v, k) => (v === null ? null : <circle key={k} cx={x(k)} cy={y(v)} r={k === valores.length - 1 ? 3 : 2.25} className="tendencia-del-ejercicio__punto" />))}
      </svg>
      <span className="visualmente-oculto">{enTexto}</span>
    </span>
  );
}

// ─── «Qué cambió esta semana, por ejercicio» ─────────────────────────────────────────────────────────────────────────

function CeldaDeLaSemana({ semana, notacion }: { semana: SemanaDelEjercicio | null; notacion: NotacionDelEsfuerzo }) {
  if (!semana) return <span className="nota">{C.sinRegistros}</span>;
  return (
    <>
      <span className="tablero-por-ejercicio__dato">{semana.mejor ? textoDeLaSerie(semana.mejor, notacion) : '—'}</span>
      <span className="nota tablero-por-ejercicio__detalle">
        {C.series(semana.series)} · {semana.sesiones === 1 ? '1 sesión' : `${semana.sesiones} sesiones`}
      </span>
    </>
  );
}

const unoRMEnTexto = (s: SemanaDelEjercicio | null): string => (s?.unoRM ? `≈ ${numero(s.unoRM.value, 1)} ${s.unoRM.unit}` : '—');

/**
 * El tablero semanal por ejercicio (aprobado por Dirección el 18/11): lo indicado, lo registrado en las dos semanas, el
 * 1RM estimado, el cambio en su unidad y la tendencia de 4 semanas; debajo de cada ejercicio, sus marcas neutras y el
 * acceso a su historial. Sirve para el Resumen (los últimos 14 días) y para el período de una revisión.
 */
export function TableroPorEjercicio({
  ejecuciones,
  semanas,
  planes,
  versiones,
  fase = null,
  enUnaRevision = false,
  acciones = null,
}: {
  ejecuciones: readonly EjecucionDeEntrenamiento[];
  /** Los tramos de 7 días, del más viejo al último (el que se compara con el anterior). */
  semanas: readonly Tramo[];
  planes: PlanesDelPeriodo;
  versiones: readonly Version[];
  fase?: string | null;
  enUnaRevision?: boolean;
  acciones?: ReactNode;
}) {
  const id = useId();
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [historial, setHistorial] = useState<{ exerciseId: string; nombre: string } | null>(null);
  const objetivos = useMemo(() => objetivosDe(planes), [planes]);
  const tablero = useMemo(() => tableroPorEjercicio({ ejecuciones, semanas, notacionPorPlan: notacionesDe(versiones), objetivos }), [ejecuciones, semanas, versiones, objetivos]);
  const nombresDeSemana = semanas.map((s) => `semana al ${diaYMesCivil(s.hasta)}`);
  const ultima = semanas[semanas.length - 1];
  const anterior = semanas[semanas.length - 2];
  const dudosas = textoDeLosDudosos(tablero.dudosas);
  return (
    <div className="tablero-por-ejercicio" data-tablero-por-ejercicio={tablero.filas.length}>
      <div className="tablero-por-ejercicio__cabecera">
        <p className="nota">
          {fase ? <span className="insignia tablero-por-ejercicio__fase">{fase}</span> : null}
          {ultima ? `${enUnaRevision ? C.ultimaDelPeriodo : C.estaSemana}: ${diaYMesCivil(ultima.desde)} al ${diaYMesCivil(ultima.hasta)}` : null}
          {anterior ? ` · frente a ${diaYMesCivil(anterior.desde)} al ${diaYMesCivil(anterior.hasta)}` : null}
        </p>
        <ExplicacionAPedido nombre={C.comoSeLee} como="div" lugar="esquina">
          <p>{C.tableroQueEs}</p>
          <p>{C.metodo}</p>
          <p>{C.queEsElCambio}</p>
          <p>{C.queSonLasMarcas}</p>
        </ExplicacionAPedido>
      </div>
      {tablero.filas.length === 0 ? (
        <p className="nota tablero-por-ejercicio__vacio">{C.sinTablero}</p>
      ) : (
        <div className="desplazable-x">
          <table className="tabla tabla--compacta tablero-por-ejercicio__tabla" aria-describedby={`${id}-metodo`}>
            <caption className="visualmente-oculto">{enUnaRevision ? C.delPeriodo : C.tablero}</caption>
            <thead>
              <tr>
                <th scope="col">{C.ejercicio}</th>
                <th scope="col">{C.indicado}</th>
                <th scope="col">{enUnaRevision ? C.ultimaDelPeriodo : C.estaSemana}</th>
                <th scope="col">{enUnaRevision ? C.anteriorDelPeriodo : C.anterior}</th>
                <th scope="col">{C.unoRM}</th>
                <th scope="col">{C.cambio}</th>
                <th scope="col">{C.tendencia}</th>
              </tr>
            </thead>
            <tbody>
              {tablero.filas.map((f) => (
                <tr key={f.clave} data-ejercicio={f.clave}>
                  <th scope="row" className="tablero-por-ejercicio__ejercicio">
                    <span className="tablero-por-ejercicio__nombre">{f.nombre}</span>
                    {f.marcas.length > 0 ? (
                      <ul className="tablero-por-ejercicio__marcas" aria-label={`Marcas de ${f.nombre}`}>
                        {f.marcas.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    ) : null}
                    {f.exerciseId ? (
                      <button type="button" className="boton boton--discreto boton--compacto boton--con-flecha" data-abrir-historial onClick={() => setHistorial({ exerciseId: f.exerciseId!, nombre: f.nombre })}>
                        {C.historial}
                        <span className="visualmente-oculto"> de {f.nombre}</span>
                      </button>
                    ) : null}
                  </th>
                  <td>{f.indicado ?? <span className="nota">—</span>}</td>
                  <td>
                    <CeldaDeLaSemana semana={f.estaSemana} notacion={f.notacion} />
                  </td>
                  <td>
                    <CeldaDeLaSemana semana={f.anterior} notacion={f.notacion} />
                  </td>
                  <td>
                    <span className="tablero-por-ejercicio__dato">{unoRMEnTexto(f.estaSemana)}</span>
                    <span className="nota tablero-por-ejercicio__detalle">antes {unoRMEnTexto(f.anterior)}</span>
                  </td>
                  <td className="tablero-por-ejercicio__cambio">{textoDelCambio(f.cambio, enUnaRevision ? C.enElPeriodo : undefined)}</td>
                  <td>
                    <Tendencia fila={f} nombresDeSemana={nombresDeSemana} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p id={`${id}-metodo`} className="nota tablero-por-ejercicio__pie">
        {tablero.filas.length > 0 ? 'El 1RM, estimado con Epley solo con series de hasta 12 repeticiones equivalentes.' : null}
        {tablero.mas > 0 ? ` ${C.mas(tablero.mas)}` : null}
        {dudosas ? ` ${dudosas}: una serie con 0 repeticiones o una carga fuera de lo creíble.` : null}
      </p>
      {acciones ? <div className="acciones">{acciones}</div> : null}
      <CuadroEnfocado abierto={historial !== null} forma="panel" titulo={COPY_DEL_HISTORIAL.titulo.historial} sobretitulo={historial?.nombre ?? null} paso="historial" className="detalle-con-fuerza cuadro-de-la-vez-pasada" onCerrar={() => setHistorial(null)}>
        {historial ? <PasoDelHistorialDiferido paso="historial" token={token} asesoradoId={asesoradoId} sesionPerdida={sesionPerdida} exerciseId={historial.exerciseId} nombre={historial.nombre} /> : null}
      </CuadroEnfocado>
    </div>
  );
}

// ─── Lo que contó, la duración, el esfuerzo y los descansos ──────────────────────────────────────────────────────────

type LecturaDe<T> = { readonly tipo: 'cargando' } | { readonly tipo: 'falla' } | { readonly tipo: 'lista'; readonly datos: T };

/** Una lectura del período que no bloquea lo demás: si falla, se dice en su lugar con «Reintentar». */
function useLecturaDelPeriodo<T>(leer: () => Promise<Resultado<T>>, clave: string): { lectura: LecturaDe<T>; reintentar: () => void } {
  const { sesionPerdida } = useEntrenamiento();
  const [lectura, setLectura] = useState<LecturaDe<T>>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  const leerActual = useRef(leer);
  leerActual.current = leer;
  const perdida = useRef(sesionPerdida);
  perdida.current = sesionPerdida;
  useEffect(() => {
    let vigente = true;
    setLectura({ tipo: 'cargando' });
    void leerActual.current().then((r) => {
      if (!vigente || perdida.current(r)) return;
      setLectura(r.ok ? { tipo: 'lista', datos: r.datos } : { tipo: 'falla' });
    });
    return () => {
      vigente = false;
    };
  }, [clave, vuelta]);
  return { lectura, reintentar: useCallback(() => setVuelta((v) => v + 1), []) };
}

function Reintentar({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return (
    <p className="nota">
      {texto}{' '}
      <button type="button" className="boton boton--discreto boton--compacto" onClick={onReintentar}>
        {C.reintentar}
      </button>
    </p>
  );
}

/** Los descansos de una sesión, leídos al tocar «Ver descansos» (API-TIE-03, una lectura por sesión). */
function DescansosDeLaSesion({ executionId }: { executionId: string }) {
  const tiempos = useTiemposDeLaSesion(executionId);
  if (tiempos.tipo === 'cargando') return <span className="nota">{C.leyendoDescansos}</span>;
  if (tiempos.tipo === 'fallo') return <Reintentar texto={C.noSeLeyeronLosDescansos} onReintentar={tiempos.reintentar} />;
  const d = descansosDeLaSesion(tiempos.datos.rests);
  const dudosos = textoDeLosDudosos(d.dudosos);
  if (d.medianaMedida === null) return <span className="nota">{C.sinDescansos}{dudosos ? ` · ${dudosos}` : ''}</span>;
  return (
    <span data-descansos={executionId}>
      {C.descansosEnTexto(duracionParaMostrar(d.medianaMedida) ?? '—', d.medianaIndicada === null ? null : duracionParaMostrar(d.medianaIndicada), d.medidos)}
      {dudosos ? <span className="nota"> · {dudosos}</span> : null}
    </span>
  );
}

/** Sin minutos ni esfuerzo en ninguna sesión: un único acceso a los descansos, los de la última sesión (una lectura, a pedido). */
function DescansosDeLaUltima({ executionId }: { executionId: string }) {
  const [ver, setVer] = useState(false);
  if (ver)
    return (
      <span className="lo-que-conto__descansos-de-la-ultima">
        {C.descansosDeLaUltima}: <DescansosDeLaSesion executionId={executionId} />
      </span>
    );
  return (
    <button type="button" className="boton boton--discreto boton--compacto" onClick={() => setVer(true)} data-ver-descansos-de-la-ultima>
      {C.verDescansosDeLaUltima}
    </button>
  );
}

function CeldaDeDescansos({ executionId }: { executionId: string }) {
  const [ver, setVer] = useState(false);
  if (ver) return <DescansosDeLaSesion executionId={executionId} />;
  return (
    <button type="button" className="boton boton--discreto boton--compacto" onClick={() => setVer(true)} data-ver-descansos>
      {C.verDescansos}
    </button>
  );
}

/**
 * «Lo que contó» (las últimas notas de la persona) y «Duración y esfuerzo» (las últimas sesiones con sus minutos, su
 * esfuerzo de 0 a 10 y, a pedido, sus descansos). Dos lecturas del período: las notas y los esfuerzos.
 */
export function LoQueContoYComoFueron({ ejecuciones, periodo, onVerRegistros }: { ejecuciones: readonly EjecucionDeEntrenamiento[]; periodo: Tramo; onVerRegistros: () => void }) {
  const { token, asesoradoId } = useEntrenamiento();
  const clave = `${asesoradoId}|${periodo.desde}|${periodo.hasta}`;
  const notas = useLecturaDelPeriodo(() => api.notasDeLasSesiones(token, asesoradoId, { periodStart: periodo.desde, periodEnd: periodo.hasta }), clave);
  const esfuerzos = useLecturaDelPeriodo(() => api.esfuerzosDeLaSesion(token, asesoradoId, { periodStart: periodo.desde, periodEnd: periodo.hasta }), clave);
  const lasNotas = notas.lectura.tipo === 'lista' ? ultimasNotas(notas.lectura.datos.data.notes, ejecuciones) : [];
  const tiempos = useMemo(() => sesionesConSuTiempo(ejecuciones, esfuerzos.lectura.tipo === 'lista' ? esfuerzos.lectura.datos.data.efforts : []), [ejecuciones, esfuerzos.lectura]);
  const conAlgo = esfuerzos.lectura.tipo === 'lista' ? tiempos.sesiones.filter((s) => s.minutos !== null || s.esfuerzo !== null) : [];
  const sinEsfuerzos = esfuerzos.lectura.tipo === 'lista' && tiempos.sesiones.length > 0 && conAlgo.length === 0;
  const dudosas = textoDeLosDudosos(tiempos.dudosas);
  return (
    <section className="seccion seccion--media lo-que-conto" aria-labelledby="titulo-lo-que-conto" data-recorrido="lo-que-conto">
      <h2 id="titulo-lo-que-conto">{C.loQueConto}</h2>
      <p className="nota">{C.loQueContoQueEs}</p>
      {notas.lectura.tipo === 'cargando' ? <p className="nota">Leyendo las notas…</p> : null}
      {notas.lectura.tipo === 'falla' ? <Reintentar texto={C.noSeLeyeronLasNotas} onReintentar={notas.reintentar} /> : null}
      {notas.lectura.tipo === 'lista' && lasNotas.length === 0 ? <p className="nota">{C.sinNotas}</p> : null}
      {lasNotas.length > 0 ? (
        <ul className="lo-que-conto__notas" data-notas={lasNotas.length}>
          {lasNotas.map((n) => (
            <li key={n.noteId}>
              <span className="nota">
                {diaYMesCivil(n.fecha)}
                {n.sesion ? ` · ${n.sesion}` : ''}
              </span>
              <q className="lo-que-conto__texto">{n.texto}</q>
            </li>
          ))}
        </ul>
      ) : null}
      <h3 className="lo-que-conto__subtitulo">{C.sesiones}</h3>
      {tiempos.sesiones.length === 0 ? <p className="nota">{C.sinSesiones}</p> : null}
      {tiempos.sesiones.length > 0 && esfuerzos.lectura.tipo === 'cargando' ? <p className="nota">{C.leyendoEsfuerzos}</p> : null}
      {esfuerzos.lectura.tipo === 'falla' ? <Reintentar texto={C.noSeLeyoElEsfuerzo} onReintentar={esfuerzos.reintentar} /> : null}
      {/* Dirección (2/12): sin ningún dato, una línea con el aviso y cómo prenderlo, y los descansos de la última sesión a
          pedido; no una tabla de guiones. Con algunos, la tabla solo con las sesiones que tienen algo. */}
      {sinEsfuerzos ? (
        <div className="nota lo-que-conto__sin-esfuerzos" data-sin-esfuerzos>
          <span>{C.sinEsfuerzos}</span> <DescansosDeLaUltima executionId={tiempos.sesiones[0]!.executionId} />
        </div>
      ) : null}
      {conAlgo.length > 0 ? (
        <div className="desplazable-x">
          <table className="tabla tabla--compacta lo-que-conto__sesiones">
            <caption className="visualmente-oculto">{`${C.sesiones}: las últimas sesiones registradas con minutos o esfuerzo`}</caption>
            <thead>
              <tr>
                <th scope="col">{C.sesion}</th>
                <th scope="col">{C.duracion}</th>
                <th scope="col">{C.esfuerzo}</th>
                <th scope="col">{C.descansos}</th>
              </tr>
            </thead>
            <tbody>
              {conAlgo.map((s) => (
                <tr key={s.executionId}>
                  <th scope="row">
                    {s.sesion} <span className="nota">· {diaYMesCivil(s.fecha)}</span>
                  </th>
                  <td>{s.minutos === null ? '—' : `${C.minutos(s.minutos)} · ${s.deDonde === 'TIMER' ? C.delCronometro : C.escrito}`}</td>
                  <td>{s.esfuerzo === null ? '—' : s.esfuerzo}</td>
                  <td>
                    <CeldaDeDescansos executionId={s.executionId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {conAlgo.length > 0 && conAlgo.length < tiempos.sesiones.length ? <p className="nota">{C.otrasSinDatos(tiempos.sesiones.length - conAlgo.length)}</p> : null}
      {conAlgo.length > 0 || dudosas ? (
        <p className="nota">
          {conAlgo.length > 0 ? C.sesionesQueEs : null}
          {dudosas ? ` ${dudosas}: una duración de más de 4 h.` : ''}
        </p>
      ) : null}
      <div className="acciones">
        <button type="button" className="boton boton--discreto boton--con-flecha" data-navega onClick={onVerRegistros}>
          {C.verTodas}
        </button>
      </div>
    </section>
  );
}

// ─── Series efectivas por músculo ─────────────────────────────────────────────────────────────────────────────────────

function ContenidoPorMusculo({ ejecuciones, tramos }: { ejecuciones: readonly EjecucionDeEntrenamiento[]; tramos: readonly Tramo[] }) {
  const { token, sesionPerdida } = useEntrenamiento();
  const series = useMemo(() => seriesDeTrabajo(ejecuciones).series.filter((s) => tramos.some((t) => s.fecha >= t.desde && s.fecha <= t.hasta)), [ejecuciones, tramos]);
  const ids = useMemo(() => [...new Set(series.flatMap((s) => (s.exerciseId ? [s.exerciseId.toLowerCase()] : [])))], [series]);
  const { lectura, releer } = useFichasVisuales(token, ids, sesionPerdida);
  const zonas = useMemo(
    () => (lectura.tipo === 'lista' ? new Map([...lectura.fichas].map(([id, f]) => [id.toLowerCase(), f.muscleZones] as const)) : new Map<string, readonly { zoneId: string; role: 'PRIMARY' | 'SECONDARY' }[]>()),
    [lectura],
  );
  if (series.length === 0) return <p className="nota">{C.sinSeriesPorMusculo}</p>;
  if (lectura.tipo === 'cargando') return <p className="nota">{C.leyendoZonas}</p>;
  if (lectura.tipo === 'sin-area') return null;
  if (lectura.tipo === 'falla') return <Reintentar texto={C.noSeLeyeronLasZonas} onReintentar={releer} />;
  const r = seriesPorMusculo(series, zonas, tramos);
  const k = tramos.length - 1;
  const maximo = Math.max(0, ...r.zonas.flatMap((z) => z.porTramo.map((v) => v ?? 0)));
  const sinZonas = r.sinZonas[k] ?? 0;
  const fichas = new Map([...lectura.fichas].map(([id, f]) => [id.toLowerCase(), { origen: origenDeLaProcedencia(f.provenance), zonas: f.muscleZones }] as const));
  const porOrigen = tramos[k] ? seriesSinZonasPorOrigen(series, fichas, tramos[k]) : { catalogo: 0, propios: 0, otros: 0 };
  const textoSinZonas = (
    <div className="nota series-por-musculo__sin-zonas" data-series-sin-zonas={sinZonas}>
      <p>{sinZonas > 0 ? C.sinZonas(sinZonas) : C.sinSeriesEstaSemana}</p>
      {porOrigen.catalogo > 0 ? <p data-sin-zonas-del-catalogo={porOrigen.catalogo}>{C.sinZonasDelCatalogo(porOrigen.catalogo, sinZonas)}</p> : null}
      {porOrigen.propios > 0 ? <p data-sin-zonas-propias={porOrigen.propios}>{C.sinZonasPropias(porOrigen.propios, sinZonas)}</p> : null}
      {porOrigen.otros > 0 ? <p>{C.sinZonasOtras(porOrigen.otros, sinZonas)}</p> : null}
    </div>
  );
  // Sin zonas en ningún ejercicio, no hay figura: el texto ocupa el ancho de la tarjeta, sin la columna de la figura.
  if (r.zonas.length === 0) return textoSinZonas;
  return (
    <div className="series-por-musculo__contenido">
      {r.zonas.length > 0 ? (
        <FiguraDeCalor
          rotulo="series-por-musculo"
          chica
          zonas={r.zonas.map((z) => ({ zoneId: z.zoneId, nivel: nivelDeCalor(z.porTramo[k] ?? 0, maximo), texto: `${z.nombre}: ${textoDeSeriesDeLaZona(z.porTramo[k] ?? null)} en los últimos 7 días` }))}
        />
      ) : null}
      <div>
        {r.zonas.length > 0 ? (
          <table className="tabla tabla--compacta series-por-musculo__tabla">
            <caption className="visualmente-oculto">{`${C.porMusculo}: ${C.estaSemana.toLowerCase()} y ${C.anterior.toLowerCase()}`}</caption>
            <thead>
              <tr>
                <th scope="col">{C.musculo}</th>
                <th scope="col">{C.estaSemana}</th>
                <th scope="col">{C.anterior}</th>
              </tr>
            </thead>
            <tbody>
              {r.zonas.map((z) => (
                <tr key={z.zoneId} data-zona={z.zoneId}>
                  <th scope="row">{z.nombre}</th>
                  <td>{textoDeSeriesDeLaZona(z.porTramo[k] ?? null)}</td>
                  <td>{textoDeSeriesDeLaZona(z.porTramo[k - 1] ?? null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {sinZonas > 0 ? textoSinZonas : null}
      </div>
    </div>
  );
}

/**
 * «Series efectivas por músculo», plegada: el Resumen no se alarga y las zonas de los ejercicios (API-EJE-05) se leen
 * recién al abrirla. La figura pinta los últimos 7 días; la tabla los pone al lado de los 7 anteriores, sin restar.
 */
export function SeriesPorMusculo({ ejecuciones, tramos }: { ejecuciones: readonly EjecucionDeEntrenamiento[]; tramos: readonly Tramo[] }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <section className="seccion seccion--media series-por-musculo" aria-labelledby="titulo-series-por-musculo" data-recorrido="series-por-musculo">
      <h2 id="titulo-series-por-musculo">{C.porMusculo}</h2>
      <details className="series-por-musculo__plegable" onToggle={(e) => setAbierta((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>{C.porMusculoResumen}</summary>
        <p className="nota">{C.porMusculoQueEs}</p>
        {abierta ? <ContenidoPorMusculo ejecuciones={ejecuciones} tramos={tramos} /> : null}
      </details>
    </section>
  );
}

// ─── El período de una revisión ──────────────────────────────────────────────────────────────────────────────────────

type LoDeAntes = { readonly tipo: 'no-hace-falta' } | { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly motivo: string } | { readonly tipo: 'lista'; readonly contexto: Contexto };

/**
 * Los días anteriores al período que necesita el tablero (API-TRN-21, una lectura): el tablero compara siempre dos tramos
 * de 7 días (la última semana del período y los 7 anteriores) y dibuja la tendencia de 4 semanas, aunque el período sea
 * más corto (Dirección, 2/12: un período de 8 días comparaba contra un tramo de un día y decía «nuevo» a ejercicios de
 * hace meses). Con un período de 28 días o más no lee nada: ya está todo en el contexto.
 */
function useLoDeAntesDelPeriodo(tramo: Tramo | null): { lo: LoDeAntes; reintentar: () => void } {
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [lo, setLo] = useState<LoDeAntes>(tramo ? { tipo: 'cargando' } : { tipo: 'no-hace-falta' });
  const [vuelta, setVuelta] = useState(0);
  const perdida = useRef(sesionPerdida);
  perdida.current = sesionPerdida;
  const desde = tramo?.desde ?? null;
  const hasta = tramo?.hasta ?? null;
  useEffect(() => {
    if (!desde || !hasta) {
      setLo({ tipo: 'no-hace-falta' });
      return;
    }
    let vigente = true;
    setLo({ tipo: 'cargando' });
    void limitarLectura(() => api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, { periodStart: desde, periodEnd: hasta })).then((r) => {
      if (!vigente || perdida.current(r)) return;
      setLo(r.ok ? { tipo: 'lista', contexto: r.datos.data } : { tipo: 'falla', motivo: mensajeDeFallo(r) });
    });
    return () => {
      vigente = false;
    };
  }, [token, asesoradoId, desde, hasta, vuelta]);
  return { lo, reintentar: useCallback(() => setVuelta((v) => v + 1), []) };
}

/**
 * Lo mismo que el Resumen, para el período que se revisa: las previstas y las registradas por semana, y el tablero por
 * ejercicio de la última semana del período frente a los 7 días anteriores. Lo usan «Preparar la revisión» (con el
 * contexto que ya leyó) y cada revisión registrada (`ElPeriodoRevisado`, que lee el suyo a pedido).
 * - **El gráfico** cuenta el período: sus semanas terminan con el período y la primera, si tiene menos de 7 días, se dice
 *   incompleta.
 * - **El tablero** mira siempre 4 semanas enteras que terminan con el período. Si el período es más corto, los días de
 *   antes se leen (`useLoDeAntesDelPeriodo`) y se dice que la comparación empieza antes del período; mientras no se leen, o
 *   si no se pudieron leer, el tablero no se muestra: sin esos días, «sin registros» sería suponer.
 */
export function LoDelPeriodo({ contexto }: { contexto: Contexto }) {
  const { start: desde, end: hasta, timeZone } = contexto.period;
  const semanas = useMemo(() => sesionesPorSemana(contexto.registeredExecutions, hasta, 4, desde), [contexto.registeredExecutions, desde, hasta]);
  const tramos = useMemo(() => semanas.map(({ desde: d, hasta: h }) => ({ desde: d, hasta: h })), [semanas]);
  const planes = usePlanesDelPeriodo(contexto.activePlanVersions.map((v) => v.planId));
  const previstas = previstasDelPeriodo(planes, contexto.activePlanVersions, timeZone, { desde, hasta }, tramos);
  const conPrevistas = previstas.tipo === 'lista' && previstas.conDias ? previstas.valores : null;
  const delTablero = useMemo(() => semanasDelTableroDelPeriodo({ desde, hasta }), [desde, hasta]);
  const inicioDelTablero = delTablero.semanas[0]!.desde;
  const antes = useLoDeAntesDelPeriodo(delTablero.antes);
  const lo = antes.lo;
  const ejecuciones = useMemo(() => {
    if (lo.tipo !== 'lista') return contexto.registeredExecutions;
    const del = new Set(contexto.registeredExecutions.map((x) => x.executionId));
    return [...lo.contexto.registeredExecutions.filter((x) => !del.has(x.executionId)), ...contexto.registeredExecutions];
  }, [lo, contexto.registeredExecutions]);
  // Las versiones de antes del período solo dan la notación del esfuerzo de esas sesiones; lo indicado sale de la última.
  const versiones = useMemo(() => {
    if (lo.tipo !== 'lista') return contexto.activePlanVersions;
    const del = new Set(contexto.activePlanVersions.map((v) => v.planId));
    return [...contexto.activePlanVersions, ...lo.contexto.activePlanVersions.filter((v) => !del.has(v.planId))];
  }, [lo, contexto.activePlanVersions]);
  return (
    <div className="lo-del-periodo" data-lo-del-periodo={`${desde}|${hasta}`}>
      <div className="lo-del-periodo__cuerpo">
        <div className="lo-del-periodo__semanas">
          <NotaDeLasPrevistas previstas={previstas} />
          <GraficoDeSesionesPorSemana semanas={semanas} hoy={hasta} titulo={conPrevistas ? COPY_LAS_ULTIMAS_SEMANAS.delPeriodoConPrevistas : COPY_LAS_ULTIMAS_SEMANAS.delPeriodo} previstas={conPrevistas} />
        </div>
        <div className="lo-del-periodo__tablero">
          <h4 className="lo-del-periodo__titulo">{C.delPeriodo}</h4>
          {lo.tipo !== 'no-hace-falta' ? (
            <p className="nota" data-antes-del-periodo={inicioDelTablero}>
              {C.antesDelPeriodo(diaYMesCivil(inicioDelTablero))}
            </p>
          ) : null}
          {lo.tipo === 'cargando' ? <p className="nota">{C.leyendoLoDeAntes}</p> : null}
          {lo.tipo === 'falla' ? <Reintentar texto={`${C.noSeLeyoLoDeAntes} ${lo.motivo}`} onReintentar={antes.reintentar} /> : null}
          {lo.tipo === 'no-hace-falta' || lo.tipo === 'lista' ? <TableroPorEjercicio ejecuciones={ejecuciones} semanas={delTablero.semanas} planes={planes} versiones={versiones} enUnaRevision /> : null}
        </div>
      </div>
    </div>
  );
}

type EstadoDelPeriodo = { readonly tipo: 'cargando' } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'falla'; readonly motivo: string } | { readonly tipo: 'lista'; readonly contexto: Contexto };

/** El período de una revisión registrada: una lectura de API-TRN-21 por ese período, al tocar «Ver el gráfico del período». */
export function ElPeriodoRevisado({ desde, hasta }: { desde: string; hasta: string }) {
  const { token, asesoradoId, sesionPerdida } = useEntrenamiento();
  const [estado, setEstado] = useState<EstadoDelPeriodo>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const r = await api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, { periodStart: desde, periodEnd: hasta });
    if (sesionPerdida(r) || este !== turno.current) return;
    if (!r.ok) return setEstado(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'falla', motivo: mensajeDeFallo(r) });
    setEstado({ tipo: 'lista', contexto: r.datos.data });
  }, [token, asesoradoId, sesionPerdida, desde, hasta]);
  useEffect(() => {
    void leer();
  }, [leer]);
  if (estado.tipo === 'sin-acceso') return null;
  if (estado.tipo === 'cargando') return <p className="nota">{COPY_LAS_ULTIMAS_SEMANAS.cargando}</p>;
  if (estado.tipo === 'falla') return <Reintentar texto={estado.motivo} onReintentar={() => void leer()} />;
  return <LoDelPeriodo contexto={estado.contexto} />;
}
