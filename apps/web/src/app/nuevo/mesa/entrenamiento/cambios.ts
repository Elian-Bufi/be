/**
 * Lo que se le puede hacer al borrador en la mesa: fases, sesiones y el orden de los ejercicios, sin React. Cada cambio recibe el
 * estado y devuelve otro, y dice **qué se mira después**. No toca lo que recibe.
 *
 * Las operaciones son las del editor anterior (`fases-del-plan.ts`, `copiar-a.ts`, `editar-la-estructura.ts`, `bloques-del-editor.ts`,
 * `reordenar.ts`): con el mismo gesto se guarda lo mismo. Lo nuevo es mover una fase: solo cambia el orden, y las fechas salen solas.
 */
import {
  bloqueDe,
  conProgresion,
  fechasDeLasFases,
  nombreDeLaFase,
  progresionDeLaFase,
  reglaPropiaDe,
  reglasPropiasParaLaCopia,
  type AgendaDeEntrenamiento,
  type DiaDeLaSemana,
  type NotacionDelEsfuerzo,
  type PlanificacionDelPlan,
  type PresetDeEstructura,
} from '@be/domain';
import { conLaEstructura, loQueReemplazaLaEstructura } from '../../../pro/advisees/asistente/operaciones-del-asistente';
import { copiaDeLaSesion, copiaDelEjercicio, duplicarEn, mover } from '../../../pro/advisees/editar-la-estructura';
import { ponerDias } from '../../../pro/advisees/estacion/estacion';
import { TOPES_DE_ENTRENAMIENTO as TOPES } from '../../../pro/advisees/topes-del-plan';
import { moverEjercicio as unPaso } from '../../../pro/advisees/training/bloques-del-editor';
import { copiarElEjercicio, copiarLaSesion, type Grupo, type LugarDeLaSesion } from '../../../pro/advisees/training/copiar-a';
import { agendaConLaCopia, conAnotacionesDeLaFase, conSemanasDeLaFase, copiarLaFase, nombreDeFaseNueva, planificacionConLaCopia } from '../../../pro/advisees/training/fases-del-plan';
import { criterioDeLaIntensidad } from '../../../pro/advisees/training/intensidad-del-plan';
import { moverHasta } from '../../../pro/advisees/training/reordenar';
import { sesionesDe, type BloqueE, type Bloques, type Estado, type PrescripcionE, type SesionE } from './borrador';
import { agendaDesde, agendaVigente, diasDe, sesionesParaLaAgenda } from './dias';
import type { Lugar } from './historia';
import { sinEseGrupoDeUno } from './juntar';
import { TOPE_DE_UNA_FASE } from './semanas';

export interface Cambio {
  readonly estado: Estado;
  readonly lugar: Lugar;
}
type NuevoId = () => string;

const conBloques = (e: Estado, f: (b: Bloques) => Bloques | void): Estado => {
  const copia = structuredClone(e.bloques) as Bloques;
  return { ...e, bloques: f(copia) ?? copia };
};
const enLaFase = (fase: number): Lugar => ({ fase, micro: null, sesion: 0 });

// ─── Qué se mira ──────────────────────────────────────────────────────────────────────────────

/** Las sesiones entre las que se elige: las de la fase, o las de su semana en un plan viejo que las guardaba aparte. */
export const sesionesEn = (b: Bloques, l: Lugar): readonly SesionE[] => (l.micro !== null ? b[l.fase]?.microcycles?.[l.micro]?.sessions : b[l.fase]?.sessions) ?? [];
export const sesionEn = (b: Bloques, l: Lugar): SesionE | null => sesionesEn(b, l)[l.sesion] ?? null;
/** El mismo lugar, si está; si no, el más cercano que haya. */
export function lugarQueHay(b: Bloques, l: Lugar): Lugar {
  const fase = Math.min(Math.max(l.fase, 0), Math.max(b.length - 1, 0));
  const semanas = b[fase]?.microcycles?.length ?? 0;
  const micro = semanas > 0 ? Math.min(Math.max(l.micro ?? 0, 0), semanas - 1) : null;
  const cuantas = sesionesEn(b, { fase, micro, sesion: 0 }).length;
  return { fase, micro, sesion: Math.min(Math.max(l.sesion, 0), Math.max(cuantas - 1, 0)) };
}
export const mismoLugar = (a: Lugar, b: Lugar): boolean => a.fase === b.fase && a.micro === b.micro && a.sesion === b.sesion;
const listaDe = (b: Bloques, l: Lugar): SesionE[] => (l.micro !== null ? b[l.fase]!.microcycles![l.micro]!.sessions : (b[l.fase]!.sessions ??= []));
const enCopiar = (l: Lugar): LugarDeLaSesion => ({ i: l.fase, j: l.micro, k: l.sesion });

export const nombreDeFase = (b: BloqueE, n: number): string => nombreDeLaFase(b.label, n);
export const nombreDeSesion = (s: SesionE, n: number): string => s.label.trim() || `Sesión ${n + 1}`;
export const topeDeSesiones = (l: Lugar): number => (l.micro !== null ? TOPES.sesionesDelMicrociclo : TOPES.sesionesDelBloque);
export const agendaALaVista = (e: Estado): AgendaDeEntrenamiento | null => agendaVigente(e.agenda, sesionesParaLaAgenda(e.bloques));

// ─── Las fases ────────────────────────────────────────────────────────────────────────────────

export const cabeOtraFase = (e: Estado): boolean => e.bloques.length < TOPES.bloques;

/** Una fase vacía al final, con las semanas que le faltan al plan para llegar a su fin, si le faltan. */
export function sumarFase(e: Estado, nuevoId: NuevoId): Cambio {
  const blockId = nuevoId();
  const estado = conBloques(e, (b) => void b.push({ blockId, label: nombreDeFaseNueva(b), sessions: [] }));
  const { weeks, phases } = e.planificacion;
  const escritas = e.bloques.map((b) => phases.find((f) => f.blockId === b.blockId)?.weeks ?? null);
  const quedan = weeks !== null && escritas.every((s) => s !== null) ? weeks - escritas.reduce<number>((a, s) => a + (s ?? 0), 0) : 0;
  const planificacion = quedan > 0 ? conSemanasDeLaFase(e.planificacion, blockId, Math.min(TOPE_DE_UNA_FASE, quedan)) : e.planificacion;
  return { estado: { ...estado, planificacion }, lugar: enLaFase(e.bloques.length) };
}

/** De cada ejercicio, el identificador de su copia. */
type Copias = ReadonlyMap<string, string>;
const copiasDe = (original: SesionE, copia: SesionE): Copias =>
  new Map(original.prescriptions.flatMap((p, n): [string, string][] => (p.prescriptionId && copia.prescriptions[n]?.prescriptionId ? [[p.prescriptionId, copia.prescriptions[n]!.prescriptionId!]] : [])));

const lasDeSusCopias = <T extends { readonly prescriptionId: string }>(lista: readonly T[] | undefined, copias: Copias): T[] =>
  (lista ?? []).flatMap((x) => {
    const copia = copias.get(x.prescriptionId);
    return copia && copia !== x.prescriptionId ? [{ ...x, prescriptionId: copia }] : [];
  });

/** El redondeo de cada ejercicio y si va sin intensidad: lo mismo para su copia. */
function conLosAjustesDeLasCopias(p: PlanificacionDelPlan, copias: Copias): PlanificacionDelPlan {
  const redondeos = lasDeSusCopias(p.loadRoundingByExercise, copias);
  const sinIntensidad = (p.withoutIntensity ?? []).flatMap((id) => copias.get(id) ?? []);
  return {
    ...p,
    ...(redondeos.length > 0 ? { loadRoundingByExercise: [...(p.loadRoundingByExercise ?? []), ...redondeos] } : {}),
    ...(sinIntensidad.length > 0 ? { withoutIntensity: [...new Set([...(p.withoutIntensity ?? []), ...sinIntensidad])] } : {}),
  };
}

/** Además, cómo se arman sus aproximaciones y su progresión propia. La progresión es de una fase (DL-201): en otra, no va. */
function conLoDeLasCopias(plan: PlanificacionDelPlan, copias: Copias, blockId: string | null | undefined): PlanificacionDelPlan {
  const p = conLosAjustesDeLasCopias(plan, copias);
  const aproximaciones = lasDeSusCopias(p.warmUps, copias);
  const nuevas = new Map([...copias].filter(([de, a]) => de !== a));
  const propias = blockId && nuevas.size > 0 ? reglasPropiasParaLaCopia(p, blockId, blockId, nuevas) : [];
  return {
    ...p,
    ...(aproximaciones.length > 0 ? { warmUps: [...(p.warmUps ?? []), ...aproximaciones] } : {}),
    ...(propias.length > 0 ? { progressions: [...(p.progressions ?? []), ...propias] } : {}),
  };
}

export interface FaseDuplicada extends Cambio {
  readonly nombre: string;
  /** Sus sesiones tenían días y no se copiaron: sin fechas, las dos fases irían a la vez todas las semanas. */
  readonly sinDias: boolean;
}

/** La copia de una fase, justo después de la original, con sus semanas, su progresión, sus aproximaciones y los días de sus sesiones. */
export function duplicarFase(e: Estado, n: number, nuevoId: NuevoId): FaseDuplicada {
  const original = e.bloques[n]!;
  const copia = copiarLaFase(original, nombreDeFaseNueva(e.bloques), nuevoId);
  const donde = n + 1;
  const bloques = [...e.bloques.slice(0, donde), copia.bloque, ...e.bloques.slice(donde)];
  const conSusEjercicios = conLosAjustesDeLasCopias(planificacionConLaCopia(e.planificacion, original.blockId, copia), copia.prescripciones);
  // La regla de la fase también va: es una copia, y la descarga perdida no se vería hasta esa semana.
  const deLaFase = progresionDeLaFase(e.planificacion, original.blockId);
  const planificacion = deLaFase ? conProgresion(conSusEjercicios, { ...deLaFase, blockId: copia.bloque.blockId! }) : conSusEjercicios;
  const conFechas = (fechasDeLasFases({ ...planificacion, weeks: null }, bloques)[donde] ?? null) !== null;
  const habiaDias = e.agenda?.sessions.some((s) => copia.sesiones.has(s.sessionId)) ?? false;
  return { estado: { ...e, bloques, planificacion, agenda: conFechas ? agendaConLaCopia(e.agenda, copia) : e.agenda }, lugar: enLaFase(donde), nombre: copia.bloque.label, sinDias: habiaDias && !conFechas };
}

export const moverFase = (e: Estado, n: number, hacia: number): Cambio => ({ estado: conBloques(e, (b) => mover(b, n, hacia)), lugar: enLaFase(hacia) });

export const quitarFase = (e: Estado, n: number): Cambio => ({ estado: conBloques(e, (b) => void b.splice(n, 1)), lugar: enLaFase(Math.max(0, n - 1)) });

export interface DatosDeLaFase {
  readonly nombre: string;
  readonly semanas: number | null;
  readonly busca: string | null;
  /** Solo para quien arma el plan: la persona no la ve. */
  readonly notas: string | null;
}
export function conLaFase(e: Estado, n: number, d: DatosDeLaFase, nuevoId: NuevoId): Estado {
  // Una fase de un plan viejo puede no tener identificador: lo necesitan sus semanas y sus notas.
  const blockId = e.bloques[n]?.blockId ?? nuevoId();
  const estado = conBloques(e, (b) => void Object.assign(b[n]!, { blockId, label: d.nombre, purpose: d.busca }));
  return { ...estado, planificacion: conAnotacionesDeLaFase(conSemanasDeLaFase(e.planificacion, blockId, d.semanas), blockId, d.notas) };
}

/** Una fase vacía, y nada más. Las fechas y cómo se pide el esfuerzo quedan. */
export function enBlanco(e: Estado, nuevoId: NuevoId): Cambio {
  const vacio = { ...e, bloques: [], agenda: null, planificacion: { ...e.planificacion, phases: [], privateNotes: { plan: e.planificacion.privateNotes?.plan ?? null, phases: [] } } };
  return sumarFase(vacio, nuevoId);
}

// ─── Las sesiones ─────────────────────────────────────────────────────────────────────────────

/** Todo lo que nace en la mesa nace con su identificador: se le pueden poner días o notas sin esperar al guardado, y deshacer lo encuentra. */
const conIdentificadores = (s: SesionE, nuevoId: NuevoId): SesionE => ({ ...s, sessionId: nuevoId(), prescriptions: s.prescriptions.map((p) => ({ ...p, prescriptionId: nuevoId() })) });

const LETRAS = 26;
/** «Sesión A», «Sesión B»… con la primera letra libre. */
function sesionNueva(yaHay: readonly SesionE[], nuevoId: NuevoId): SesionE {
  const usados = new Set(yaHay.map((s) => s.label.trim().toLowerCase()));
  let n = yaHay.length;
  while (n < LETRAS - 1 && usados.has(`sesión ${String.fromCharCode(97 + n)}`)) n += 1;
  return { sessionId: nuevoId(), label: `Sesión ${String.fromCharCode(65 + Math.min(n, LETRAS - 1))}`, instructions: null, prescriptions: [] };
}

export function sumarSesion(e: Estado, l: Lugar, nuevoId: NuevoId, sesion?: SesionE): Cambio {
  const n = sesionesEn(e.bloques, l).length;
  return { estado: conBloques(e, (b) => void listaDe(b, l).push(sesion ? conIdentificadores(structuredClone(sesion), nuevoId) : sesionNueva(listaDe(b, l), nuevoId))), lugar: { ...l, sesion: n } };
}

export function duplicarSesion(e: Estado, l: Lugar, nuevoId: NuevoId): Cambio {
  const original = sesionEn(e.bloques, l)!;
  const copia = conIdentificadores(copiaDeLaSesion(original, l.sesion), nuevoId);
  const estado = conBloques(e, (b) => void duplicarEn(listaDe(b, l), l.sesion, copia));
  return { estado: { ...estado, planificacion: conLoDeLasCopias(e.planificacion, copiasDe(original, copia), e.bloques[l.fase]?.blockId) }, lugar: { ...l, sesion: l.sesion + 1 } };
}

/** Con su identificador: no pierde sus días. */
export const moverSesion = (e: Estado, l: Lugar, hacia: number): Cambio => ({ estado: conBloques(e, (b) => void mover(listaDe(b, l), l.sesion, hacia)), lugar: { ...l, sesion: hacia } });

export const quitarSesion = (e: Estado, l: Lugar): Cambio => ({ estado: conBloques(e, (b) => void listaDe(b, l).splice(l.sesion, 1)), lugar: { ...l, sesion: Math.max(0, l.sesion - 1) } });

export const conLaSesion = (e: Estado, l: Lugar, cambio: Partial<Pick<SesionE, 'label' | 'instructions'>>): Estado => conBloques(e, (b) => void Object.assign(listaDe(b, l)[l.sesion]!, cambio));

/** A otra fase, al final. Se sigue mirando la copia. */
export function copiarSesionA(e: Estado, l: Lugar, hacia: Pick<Grupo, 'i' | 'j'>, nuevoId: NuevoId): Cambio | null {
  const r = copiarLaSesion(e.bloques, enCopiar(l), hacia);
  if (r.tipo === 'no-se-puede') return null;
  const lugar = { fase: hacia.i, micro: hacia.j, sesion: r.posicion };
  const copia = conIdentificadores(sesionEn(r.bloques, lugar)!, nuevoId);
  const planificacion = conLoDeLasCopias(e.planificacion, copiasDe(sesionEn(e.bloques, l)!, copia), e.bloques[hacia.i]?.blockId);
  return { estado: conBloques({ ...e, bloques: r.bloques, planificacion }, (b) => void (listaDe(b, lugar)[r.posicion] = copia)), lugar };
}

/** Lo de otra sesión, en esta que está vacía: conserva su nombre, su lugar y sus días. */
export function llenarCon(e: Estado, l: Lugar, otra: SesionE, nuevoId: NuevoId): Estado {
  const copia = conIdentificadores(structuredClone(otra), nuevoId);
  return conBloques({ ...e, planificacion: conLoDeLasCopias(e.planificacion, copiasDe(otra, copia), e.bloques[l.fase]?.blockId) }, (b) => {
    const lista = listaDe(b, l);
    const esta = lista[l.sesion]!;
    lista[l.sesion] = { ...copia, label: esta.label, sessionId: esta.sessionId, instructions: esta.instructions ?? copia.instructions ?? null };
  });
}

// ─── Los días ─────────────────────────────────────────────────────────────────────────────────

export type DiasDeCadaSesion = readonly { readonly sessionId: string; readonly dias: readonly DiaDeLaSemana[] }[];
export function conLosDias(e: Estado, filas: DiasDeCadaSesion, hoy: string): Estado {
  const inicio = e.planificacion.startDate ?? hoy;
  let agenda = agendaALaVista(e);
  for (const f of filas) agenda = ponerDias(agenda, f.sessionId, f.dias, inicio);
  return { ...e, agenda: agendaDesde(agenda, e.planificacion.startDate) };
}

// ─── Una estructura: los nombres y los días, sin ejercicios ───────────────────────────────────

/** Se suma a la fase. Reemplaza solo las sesiones sin nada propio; los días van si la sesión todavía no tiene. */
export function conLaEstructuraDe(e: Estado, l: Lugar, p: PresetDeEstructura, hoy: string, nuevoId: NuevoId): Cambio {
  const agenda = agendaALaVista(e);
  const tieneDias = (s: SesionE) => diasDe(agenda, s.sessionId).length > 0;
  const quedan = sesionesEn(e.bloques, l).length - loQueReemplazaLaEstructura(sesionesEn(e.bloques, l), tieneDias).length;
  const estado = conBloques(e, (b) => {
    const lista = listaDe(b, l);
    conLaEstructura(lista, p.sesiones.map((s) => s.nombre), tieneDias);
    for (const s of lista) s.sessionId ??= nuevoId();
  });
  const nuevas = sesionesEn(estado.bloques, l).slice(quedan);
  return { estado: conLosDias(estado, nuevas.map((s, n) => ({ sessionId: s.sessionId!, dias: p.sesiones[n]?.dias ?? [] })), hoy), lugar: { ...l, sesion: quedan } };
}

// ─── Configurar ───────────────────────────────────────────────────────────────────────────────

const conOtroCriterio = (p: PlanificacionDelPlan['intensity']) => {
  const criterio = criterioDeLaIntensidad(p);
  return (q: PrescripcionE): boolean => !!q.intensity && q.intensity.criterion !== criterio;
};
/** Cuántos ejercicios tienen un criterio propio que no es el de esta intensidad. RIR y RPE son el mismo. */
export const cuantosConOtroCriterio = (e: Estado, intensidad: PlanificacionDelPlan['intensity']): number => sesionesDe(e.bloques).flatMap((s) => s.prescriptions).filter(conOtroCriterio(intensidad)).length;

/** Con una sola fase, dura lo que el plan: si no tenía semanas, o tenía las del plan, toma las nuevas. */
export function conLaUnicaFase(e: Estado, p: PlanificacionDelPlan): PlanificacionDelPlan {
  const blockId = e.bloques.length === 1 ? e.bloques[0]!.blockId : null;
  const antes = e.planificacion.weeks;
  if (!blockId || p.weeks === null || p.weeks > TOPE_DE_UNA_FASE || p.weeks === antes) return p;
  const suyas = p.phases.find((f) => f.blockId === blockId)?.weeks ?? null;
  return suyas === null || suyas === antes ? conSemanasDeLaFase(p, blockId, p.weeks) : p;
}

export function conLaConfiguracion(e: Estado, c: { readonly planificacion: PlanificacionDelPlan; readonly notacion: NotacionDelEsfuerzo; readonly pasarlos: boolean }): Estado {
  const conOtro = conOtroCriterio(c.planificacion.intensity);
  // Los que pasan quedan sin objetivo propio y sin el RIR de sus series, como en el editor anterior.
  const pasar = (s: SesionE): SesionE => ({ ...s, prescriptions: s.prescriptions.map((q) => (conOtro(q) ? { ...q, intensity: null, sets: q.sets.map(({ rir: _rir, ...x }) => x) } : q)) });
  const bloques = c.pasarlos
    ? e.bloques.map((b) => ({ ...b, ...(b.sessions ? { sessions: b.sessions.map(pasar) } : {}), ...(b.microcycles ? { microcycles: b.microcycles.map((m) => ({ ...m, sessions: m.sessions.map(pasar) })) } : {}) }))
    : e.bloques;
  return { ...e, bloques, planificacion: conLaUnicaFase(e, c.planificacion), notacion: c.notacion, agenda: agendaDesde(agendaALaVista(e), c.planificacion.startDate) };
}

// ─── Los ejercicios de una sesión: su lugar ───────────────────────────────────────────────────

/** Lo lleva lo más cerca posible de `hasta`: dentro de una vuelta no sale de ella, y uno suelto la saltea entera. */
export function moverEjercicio(e: Estado, l: Lugar, desde: number, hasta: number): { readonly estado: Estado; readonly posicion: number } | null {
  const sesion = sesionEn(e.bloques, l);
  const r = sesion ? moverHasta(sesion, sesion.prescriptions.length, desde, hasta, unPaso) : null;
  return r ? { estado: conBloques(e, (b) => void (listaDe(b, l)[l.sesion] = structuredClone(r.sesion))), posicion: r.posicion } : null;
}
export const sePuedeMoverEl = (s: SesionE, n: number, hacia: -1 | 1): boolean => unPaso(s, n, hacia) !== null;

/** Con lo que la planificación sabe de él: su progresión, sus aproximaciones y su redondeo. */
export function duplicarEjercicio(e: Estado, l: Lugar, n: number, nuevoId: NuevoId): Estado {
  const original = sesionEn(e.bloques, l)!.prescriptions[n]!;
  const copia = { ...copiaDelEjercicio(original), prescriptionId: nuevoId() };
  const estado = conBloques(e, (b) => void duplicarEn(listaDe(b, l)[l.sesion]!.prescriptions, n, copia));
  return original.prescriptionId ? { ...estado, planificacion: conLoDeLasCopias(e.planificacion, new Map([[original.prescriptionId, copia.prescriptionId]]), e.bloques[l.fase]?.blockId) } : estado;
}

/** Lo de un ejercicio, cambiado. */
export const conElEjercicio = (e: Estado, l: Lugar, n: number, f: (p: PrescripcionE) => PrescripcionE): Estado =>
  conBloques(e, (b) => {
    const lista = listaDe(b, l)[l.sesion]?.prescriptions;
    if (lista?.[n]) lista[n] = f(lista[n]);
  });
export const sumarEjercicios = (e: Estado, l: Lugar, nuevos: readonly PrescripcionE[]): Estado => conBloques(e, (b) => void listaDe(b, l)[l.sesion]!.prescriptions.push(...structuredClone(nuevos)));
export const TOPE_DE_EJERCICIOS: number = TOPES.ejercicios;
/** Lo de una sesión, cambiado. */
export const conSuSesion = (e: Estado, l: Lugar, f: (s: SesionE) => SesionE): Estado =>
  conBloques(e, (b) => {
    const lista = listaDe(b, l);
    if (lista[l.sesion]) lista[l.sesion] = f(lista[l.sesion]!);
  });
/** Si iba con otro y ese queda solo, el grupo se deshace. */
export const quitarEjercicio = (e: Estado, l: Lugar, n: number): Estado => conSuSesion(e, l, (s) => sinEseGrupoDeUno({ ...s, prescriptions: s.prescriptions.filter((_, m) => m !== n) }, bloqueDe(s.prescriptions[n] ?? {})));

/** Una copia, al final de otra sesión. */
export function copiarEjercicioA(e: Estado, l: Lugar, n: number, hacia: LugarDeLaSesion, nuevoId: NuevoId): Estado | null {
  const r = copiarElEjercicio(e.bloques, { ...enCopiar(l), l: n }, hacia);
  if (r.tipo === 'no-se-puede') return null;
  const lugar = { fase: hacia.i, micro: hacia.j, sesion: hacia.k };
  const id = nuevoId();
  const suyo = sesionEn(e.bloques, l)?.prescriptions[n]?.prescriptionId;
  const planificacion = suyo ? conLoDeLasCopias(e.planificacion, new Map([[suyo, id]]), e.bloques[hacia.i]?.blockId) : e.planificacion;
  return conBloques({ ...e, bloques: r.bloques, planificacion }, (b) => void (listaDe(b, lugar)[hacia.k]!.prescriptions[r.posicion]!.prescriptionId = id));
}

/** Si tiene una progresión propia que no va a esa sesión: es de su fase, y la otra es de otra (DL-201). */
export function dejaSuProgresion(e: Estado, l: Lugar, n: number, hacia: LugarDeLaSesion): boolean {
  return hacia.i !== l.fase && reglaPropiaDe(e.planificacion, e.bloques[l.fase]?.blockId, sesionEn(e.bloques, l)?.prescriptions[n]?.prescriptionId) !== null;
}

/** A otra sesión, y sale de esta. Es el mismo ejercicio: conserva su identificador, y con él sus aproximaciones. */
export function llevarEjercicioA(e: Estado, l: Lugar, n: number, hacia: LugarDeLaSesion): Estado | null {
  const suyo = sesionEn(e.bloques, l)?.prescriptions[n]?.prescriptionId;
  const copiado = copiarEjercicioA(e, l, n, hacia, () => suyo ?? crypto.randomUUID());
  return copiado && quitarEjercicio(copiado, l, n);
}
export const cabeOtroEjercicio = (s: SesionE): boolean => s.prescriptions.length < TOPES.ejercicios;
