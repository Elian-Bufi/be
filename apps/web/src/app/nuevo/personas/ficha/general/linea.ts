/**
 * La línea de tiempo entera de una persona: qué se le pide a la API según lo que se eligió mirar, y cómo se dice. Sin React ni red
 * (`test/nuevo-ficha-linea.test.mjs`). Cómo se junta un día y qué es un hito lo dice el dominio (`dia-de-la-linea.ts`).
 * - **Una vista es un filtro con nombre.** Elegirla deja solo lo que su nombre dice; elegir a mano un tipo o una condición la suelta.
 * - **Se recorre de a un año, de hoy para atrás:** es lo más que da la API de una vez.
 */
import {
  DOMINIO_DE_LA_CALIDAD,
  DOMINIO_DE_TIPO_DE_EVENTO,
  filtrosDeLaVista,
  NOMBRE_DE_TIPO_DE_EVENTO,
  numero,
  TIPOS_DE_EVENTO,
  VISTAS_DE_LA_LINEA,
  type CalidadDeEntrada,
  type DiaDeLaLinea,
  type EntradaDeLineaDeTiempo,
  type EstadoDeEntrada,
  type TipoDeEvento,
} from '@be/domain';
import { MESES_LARGOS, sumarDias } from '../../../../../lib/fecha-en-palabras';
import { numeroDeVersionDe } from '../../../../pro/advisees/seguimiento/hecho-en-un-renglon';
import { AREA, AREAS, type Area } from '../../lectura';
import { hrefDeFicha, hrefDelDia, hrefDeLaRevision, hrefDeLaToma } from '../rutas';
import { noQuiereDecir } from './dia';
import type { Rango } from './mirada';

export type VistaDeLaHistoria = 'todo' | 'hitos' | 'nuevo' | 'distinto' | 'sin-confirmar';
export interface FiltrosDeLaHistoria {
  /** `null`: se eligió a mano qué mirar. */
  readonly vista: VistaDeLaHistoria | null;
  /** «Lo nuevo» es desde la última revisión de esta área. */
  readonly nuevoDe: Area | null;
  /** Vacío: todas las que se pueden ver. */
  readonly areas: readonly Area[];
  readonly tipo: TipoDeEvento | null;
  readonly estados: readonly EstadoDeEntrada[];
  readonly calidades: readonly CalidadDeEntrada[];
  readonly otroDia: boolean;
  /** La clave del ejercicio (`exerciseKey`). */
  readonly ejercicio: string | null;
  /** Solo lo registrado con esa versión de un plan. */
  readonly version: { readonly id: string; readonly nombre: string } | null;
}
export const TODO: FiltrosDeLaHistoria = { vista: 'todo', nuevoDe: null, areas: [], tipo: null, estados: [], calidades: [], otroDia: false, ejercicio: null, version: null };

/** Cuándo se registró la última revisión de cada área: desde ahí se cuenta lo nuevo. */
export type Cortes = Readonly<Partial<Record<Area, string>>>;

export const conVista = (f: FiltrosDeLaHistoria, vista: VistaDeLaHistoria, cortes: Cortes): FiltrosDeLaHistoria => ({
  ...TODO,
  areas: vista === 'nuevo' ? [] : f.areas,
  vista,
  nuevoDe: vista === 'nuevo' ? (AREAS.find((a) => cortes[a]) ?? null) : null,
});
/** Las vistas que ya dicen un tipo o una condición: elegir otro a mano las suelta. */
const DICEN_CUALES: readonly (VistaDeLaHistoria | null)[] = ['hitos', 'distinto', 'sin-confirmar'];
type AMano = Partial<Pick<FiltrosDeLaHistoria, 'tipo' | 'estados' | 'calidades' | 'otroDia' | 'ejercicio' | 'version'>>;
export function conFiltro(f: FiltrosDeLaHistoria, a: AMano): FiltrosDeLaHistoria {
  const suelta = ('tipo' in a || 'calidades' in a) && DICEN_CUALES.includes(f.vista);
  const otra = { ...f, ...a, vista: suelta ? null : f.vista };
  return otra.vista === null && cuantosAMano(otra) === 0 ? { ...otra, vista: 'todo' } : otra;
}
export const cuantosAMano = (f: FiltrosDeLaHistoria): number => (f.tipo ? 1 : 0) + f.estados.length + f.calidades.length + (f.otroDia ? 1 : 0) + (f.ejercicio ? 1 : 0) + (f.version ? 1 : 0);
export const sinLosDeMano = (f: FiltrosDeLaHistoria): FiltrosDeLaHistoria => ({ ...TODO, areas: f.areas, vista: f.vista ?? 'todo', nuevoDe: f.nuevoDe });
export const conOSin = <T>(lista: readonly T[], x: T): T[] => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

/** Lo que se pide: los nombres son los de API-DSH-04. */
export interface LoQueSePide {
  readonly domain?: string;
  readonly type?: string;
  readonly state?: string;
  readonly quality?: string;
  readonly late?: true;
  readonly planVersionId?: string;
  readonly exerciseId?: string;
  readonly since?: string;
}
const dominioDe = (a: Area): string => AREA[a].dominio.toUpperCase();
const DE_LA_VISTA = { hitos: 'HITOS', distinto: 'DISTINTO_DE_LO_INDICADO', 'sin-confirmar': 'SIN_CONFIRMAR' } as const;

export function loQueSePide(f: FiltrosDeLaHistoria, cortes: Cortes): LoQueSePide {
  const clave = f.vista && f.vista in DE_LA_VISTA ? DE_LA_VISTA[f.vista as keyof typeof DE_LA_VISTA] : null;
  const conNombre = VISTAS_DE_LA_LINEA.find((v) => v.clave === clave);
  const suyos = conNombre ? filtrosDeLaVista(conNombre) : null;
  const tipos = suyos?.tipos?.length ? suyos.tipos : f.tipo ? [f.tipo] : [];
  const calidades = suyos?.calidades?.length ? suyos.calidades : f.calidades;
  const corte = f.vista === 'nuevo' && f.nuevoDe ? cortes[f.nuevoDe] : undefined;
  const areas = corte && f.nuevoDe ? [f.nuevoDe] : f.areas;
  return {
    ...(areas.length > 0 ? { domain: areas.map(dominioDe).join(',') } : {}),
    ...(tipos.length > 0 ? { type: tipos.join(',') } : {}),
    ...(f.estados.length > 0 ? { state: f.estados.join(',') } : {}),
    ...(calidades.length > 0 ? { quality: calidades.join(',') } : {}),
    ...(f.otroDia ? { late: true as const } : {}),
    ...(f.version ? { planVersionId: f.version.id } : {}),
    ...(f.ejercicio ? { exerciseId: f.ejercicio } : {}),
    ...(corte ? { since: corte } : {}),
  };
}
/** Las comidas de un día van juntas solo si se pidieron todas: con algo que recorta adentro del día, cada una va en su renglón. */
export const vanJuntas = (p: LoQueSePide, buscado: string): boolean => !buscado && !p.state && !p.quality && !p.late && !p.planVersionId && !p.exerciseId && !p.since;
/** Los días sin nada se dicen cuando se mira todo: con un filtro, un día sin coincidencias no es un hueco. */
export const conHuecos = (p: LoQueSePide, buscado: string): boolean => !buscado && Object.keys(p).length === 0;

// ─── De a un año ──────────────────────────────────────────────────────────────────────────────

const UN_ANIO = 365;
/** Hasta dónde se puede ir para atrás. */
export const ANIOS_DE_LA_LINEA = 5;
/** De hoy para atrás, sin pisarse ni dejar un día afuera. */
export const aniosDe = (hoy: string): Rango[] =>
  Array.from({ length: ANIOS_DE_LA_LINEA }, (_, i) => {
    const hasta = sumarDias(hoy, -UN_ANIO * i);
    return { desde: sumarDias(hasta, 1 - UN_ANIO), hasta };
  });

/** Lo que llega se suma a lo que había, sin repetir. */
export function sumarEntradas(antes: readonly EntradaDeLineaDeTiempo[], llegan: readonly EntradaDeLineaDeTiempo[]): EntradaDeLineaDeTiempo[] {
  const hay = new Set(antes.map((e) => e.timelineEntryId));
  return [...antes, ...llegan.filter((e) => !hay.has(e.timelineEntryId))];
}

/** «Se ven 50 de 312 hechos del último año.» `anios`, los que se miraron. */
export function cuantosSeVen(seVen: number, total: number, anios: number): string {
  const donde = anios <= 1 ? 'del último año' : `de los últimos ${numero(anios)} años`;
  if (seVen >= total) return `${total === 1 ? 'Un hecho' : `${numero(total)} hechos`} ${donde}.`;
  return `Se ven ${numero(seVen)} de ${numero(total)} hechos ${donde}.`;
}

// ─── Por mes ──────────────────────────────────────────────────────────────────────────────────

export interface MesDeLaLinea {
  readonly clave: string;
  readonly nombre: string;
  readonly dias: readonly DiaDeLaLinea[];
}
export function porMes(dias: readonly DiaDeLaLinea[], hoy: string): MesDeLaLinea[] {
  const meses: { clave: string; nombre: string; dias: DiaDeLaLinea[] }[] = [];
  for (const d of dias) {
    const clave = d.fecha.slice(0, 7);
    if (meses.at(-1)?.clave !== clave) {
      const mes = MESES_LARGOS[Number(clave.slice(5)) - 1]!;
      const anio = clave.slice(0, 4);
      meses.push({ clave, nombre: `${mes.charAt(0).toUpperCase()}${mes.slice(1)}${anio === hoy.slice(0, 4) ? '' : ` de ${anio}`}`, dias: [] });
    }
    meses.at(-1)!.dias.push(d);
  }
  return meses;
}

// ─── Lo que se puede elegir ───────────────────────────────────────────────────────────────────

export interface OpcionDeTipo {
  readonly valor: TipoDeEvento;
  readonly texto: string;
  readonly grupo: string;
}
/** Los tipos de hecho de las áreas que se ven, por área; los que no son de ninguna, al final. */
export function tiposQueSeEligen(areas: readonly Area[]): OpcionDeTipo[] {
  const de = (t: TipoDeEvento): Area | null => AREAS.find((a) => dominioDe(a) === DOMINIO_DE_TIPO_DE_EVENTO[t]) ?? null;
  const grupos = [...areas.map((a) => ({ area: a as Area | null, grupo: AREA[a].nombre })), { area: null, grupo: 'De todas' }];
  return grupos.flatMap(({ area, grupo }) => TIPOS_DE_EVENTO.filter((t) => de(t) === area).map((valor) => ({ valor, texto: NOMBRE_DE_TIPO_DE_EVENTO[valor], grupo })));
}
export const ESTADOS: readonly { readonly valor: EstadoDeEntrada; readonly texto: string }[] = [
  { valor: 'EFFECTIVE', texto: 'Vigente' },
  { valor: 'RECTIFIED', texto: 'Rectificado' },
  { valor: 'CORRECTED', texto: 'Corregido' },
  { valor: 'ANNULLED', texto: 'Anulado' },
];
const CALIDADES: readonly { readonly valor: CalidadDeEntrada; readonly texto: string }[] = [
  { valor: 'QUANTITIES_UNCONFIRMED', texto: 'Sin confirmar las cantidades' },
  { valor: 'QUANTITIES_FROM_PLAN', texto: 'Con las porciones del plan' },
  { valor: 'QUANTITIES_REPORTED', texto: 'Con las cantidades escritas' },
  { valor: 'QUANTITIES_DIFFER_FROM_PLAN', texto: 'Distintas de lo indicado' },
  { valor: 'NUTRIENTS_INCOMPLETE', texto: 'Les falta algún nutriente' },
  { valor: 'DIFFERENT_MEAL', texto: 'Comió otra cosa' },
  { valor: 'SESSION_WITH_DEVIATION', texto: 'Con cambios' },
  { valor: 'SESSION_NOT_COMPLETED', texto: 'No realizadas' },
  { valor: 'SESSION_SUMMARY_ONLY', texto: 'Resumidas, sin series' },
];
export const calidadesDe = (area: 'nutricion' | 'entrenamiento') => CALIDADES.filter((c) => DOMINIO_DE_LA_CALIDAD[c.valor] === dominioDe(area));

/** Lo elegido a mano, cada cosa con cómo se quita. */
export function lasElegidas(f: FiltrosDeLaHistoria, nombreDelEjercicio: (clave: string) => string | null): { readonly clave: string; readonly texto: string; readonly sin: FiltrosDeLaHistoria }[] {
  return [
    ...(f.tipo ? [{ clave: 'tipo', texto: NOMBRE_DE_TIPO_DE_EVENTO[f.tipo], sin: conFiltro(f, { tipo: null }) }] : []),
    ...f.estados.map((e) => ({ clave: e, texto: ESTADOS.find((x) => x.valor === e)!.texto, sin: conFiltro(f, { estados: conOSin(f.estados, e) }) })),
    ...f.calidades.map((c) => ({ clave: c, texto: CALIDADES.find((x) => x.valor === c)!.texto, sin: conFiltro(f, { calidades: conOSin(f.calidades, c) }) })),
    ...(f.otroDia ? [{ clave: 'otro-dia', texto: 'Cargado otro día', sin: conFiltro(f, { otroDia: false }) }] : []),
    ...(f.ejercicio ? [{ clave: 'ejercicio', texto: nombreDelEjercicio(f.ejercicio) ?? 'Un ejercicio', sin: conFiltro(f, { ejercicio: null }) }] : []),
    ...(f.version ? [{ clave: 'version', texto: f.version.nombre, sin: conFiltro(f, { version: null }) }] : []),
  ];
}

/** Por qué no hay nada, según lo que se pidió. Nunca «no comió» ni «no entrenó». */
export function porQueNoHay(p: LoQueSePide, buscado: string, vista: VistaDeLaHistoria | null, areas: readonly Area[]): string {
  if (buscado) return `No encontramos nada con «${buscado}».`;
  if (vista === 'nuevo') return 'No hay nada nuevo desde esa revisión.';
  if (vista === 'hitos') return `Todavía no hay ${areas.includes('antropometria') ? 'planes, objetivos, revisiones ni tomas' : 'planes, objetivos ni revisiones'}.`;
  if (Object.keys(p).length > 0) return 'No hay nada con lo que elegiste.';
  return `Todavía no hay nada registrado.${noQuiereDecir(areas)}`;
}

// ─── A dónde lleva un hecho ───────────────────────────────────────────────────────────────────

export type Destino = { readonly texto: string } & ({ readonly href: string } | { readonly abre: 'equipo' | 'pedidos' });
export const areaDelHecho = (e: Pick<EntradaDeLineaDeTiempo, 'domain'>): Area => AREAS.find((a) => dominioDe(a) === e.domain) ?? 'nutricion';

/** Dónde se ve entero: su página, o la parte del contexto donde está. `null`, lo que hay es lo que se lee acá. */
export function destinoDe(id: string, e: EntradaDeLineaDeTiempo): Destino | null {
  const area = areaDelHecho(e);
  switch (e.eventType) {
    case 'MEAL_RECORDED':
      return { texto: 'Abrir en Nutrición', href: hrefDelDia(id, 'nutricion', e.occurredDate) };
    case 'TRAINING_SESSION_RECORDED':
      return { texto: 'Abrir en Entrenamiento', href: hrefDelDia(id, 'entrenamiento', e.occurredDate) };
    case 'ANTHROPOMETRIC_EVALUATION_RECORDED':
      return { texto: 'Abrir la toma', href: hrefDeLaToma(id, e.source.id) };
    case 'NUTRITION_REVIEW_RECORDED':
    case 'TRAINING_REVIEW_RECORDED':
      return { texto: 'Abrir la revisión', href: hrefDeLaRevision(id, e.source.id) };
    case 'NUTRITION_PLAN_ACTIVATED':
    case 'TRAINING_PLAN_ACTIVATED':
      return { texto: 'Abrir el plan', href: hrefDeFicha(id, area, 'plan') };
    case 'COORDINATION_NOTE_RECORDED':
      return { texto: 'Ver las notas del equipo', abre: 'equipo' };
    case 'FORM_REQUESTED':
    case 'FORM_RESPONDED':
    case 'FORM_LOADED':
    case 'FORM_CONFIRMED':
    case 'FORM_REJECTED':
      return { texto: 'Ver los pedidos', abre: 'pedidos' };
    default:
      return null;
  }
}
/** Un plan que empezó, para mirar solo lo registrado con él. */
export function versionDe(e: EntradaDeLineaDeTiempo): FiltrosDeLaHistoria['version'] {
  if ((e.eventType !== 'NUTRITION_PLAN_ACTIVATED' && e.eventType !== 'TRAINING_PLAN_ACTIVATED') || !e.planVersionId) return null;
  const n = numeroDeVersionDe(e);
  return { id: e.planVersionId, nombre: `Plan de ${AREA[areaDelHecho(e)].nombre}${n ? `, versión ${n}` : ''}` };
}
