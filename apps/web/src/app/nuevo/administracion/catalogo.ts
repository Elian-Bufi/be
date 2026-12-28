/**
 * Lo que comparten las páginas del catálogo en Administración. Sin React ni red, con su prueba (`test/nuevo-admin-catalogo.test.mjs`).
 */
import { COPY_RECETARIO_ADMINISTRADO as C, COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as DE_PLANTILLAS, type EjercicioDeAdministracion, type GrupoDeParecidos, type PlantillaDeBeParaAdministrar, type RecetaDelRecetarioAdministrada } from '@be/domain';
import { conSuUnidad, valorDe } from '../alimentos/lectura';
import { loClasificado } from '../ejercicios/lectura';

/** «cargado.<id>» → el id, si lo que está abierto es de esos. */
export const elAbierto = (letra: string, abierto: string | null): string | null => (abierto?.startsWith(`${letra}.`) ? abierto.slice(letra.length + 1) : null);

/** El que viene después de este y todavía espera; al llegar al final, se vuelve al principio. */
export function elQueSigue<T>(filas: readonly T[], esEste: (t: T) => boolean, espera: (t: T) => boolean): T | null {
  const i = filas.findIndex(esEste);
  return [...filas.slice(i + 1), ...filas.slice(0, Math.max(i, 0))].find((t) => espera(t) && !esEste(t)) ?? null;
}

/** Cuánto se separan los que cargaron lo mismo. `null`: hay uno solo, o todos dicen igual. */
export function entreCuanto(g: Pick<GrupoDeParecidos, 'loads'>): string | null {
  const kcal = g.loads.map((a) => valorDe(a, 'kcal')).filter((v): v is number => v !== null);
  const [menos, mas] = [Math.min(...kcal), Math.max(...kcal)];
  return kcal.length > 1 && Math.round(menos) !== Math.round(mas) ? `Van de ${conSuUnidad(menos, 'kcal')} a ${conSuUnidad(mas, 'kcal')} cada 100.` : null;
}

type Autor = RecetaDelRecetarioAdministrada['versions'][number]['author'];
const quien = (author: Autor, nombre: string | null): string => (author === 'ADMINISTRATION' ? (nombre ?? C.autor.ADMINISTRATION) : C.autor[author]);
export interface UnHecho {
  readonly que: string;
  readonly cuando: string;
  readonly quien: string;
  readonly motivo: string | null;
}
/** Todo lo que le pasó a una receta del Recetario, de lo último a lo primero. */
export function historiaDe(r: Pick<RecetaDelRecetarioAdministrada, 'versions' | 'imageHistory' | 'availabilityHistory'>): UnHecho[] {
  return [
    ...r.versions.map((v) => ({ que: v.versionNumber === 1 ? 'Se creó' : `Se guardó la versión ${v.versionNumber}`, cuando: v.recordedAt, quien: quien(v.author, v.authorName), motivo: null })),
    ...r.imageHistory.map((h) => ({ que: C.cambioDeFoto[h.change], cuando: h.recordedAt, quien: quien(h.author, h.authorName), motivo: null })),
    ...r.availabilityHistory.map((h) => ({ que: h.availability === 'AVAILABLE' ? 'Volvió a ofrecerse' : 'Se dio de baja', cuando: h.decidedAt, quien: h.administratorName ?? C.autor.ADMINISTRATION, motivo: h.reason })),
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
}

export const LO_QUE_FALTA = ['foto', 'musculos', 'clasificacion'] as const;
export type LoQueFalta = (typeof LO_QUE_FALTA)[number];
/**
 * Lo que un ejercicio todavía no tiene. Sin músculos no suma en las cuentas de un plan. Clasificado a medias también le falta: el
 * filtro de lo que no tiene (el grupo, el equipamiento o el movimiento) no lo encuentra.
 */
export function loQueLeFalta(e: Pick<EjercicioDeAdministracion, 'image' | 'muscleZones' | 'classification'>): LoQueFalta[] {
  const c = loClasificado(e.classification);
  const falta: Readonly<Record<LoQueFalta, boolean>> = { foto: e.image === null, musculos: e.muscleZones.length === 0, clasificacion: !c || !c.muscleGroup || c.equipment.length === 0 || !c.movementPattern };
  return LO_QUE_FALTA.filter((x) => falta[x]);
}

/** Las versiones de una Plantilla de BE y lo que se decidió con ella, de lo último a lo primero. */
export function historiaDeLaPlantilla(p: Pick<PlantillaDeBeParaAdministrar, 'versions' | 'history'>): UnHecho[] {
  return [
    ...p.versions.map((v) => ({ que: v.version === 1 ? 'Se creó' : `Se guardó la versión ${v.version}`, cuando: v.recordedAt, quien: v.administratorName ?? DE_PLANTILLAS.autorDeLaVersion[v.author], motivo: null })),
    ...p.history.map((h) => ({ que: h.state === 'PUBLISHED' ? 'Se volvió a ofrecer' : 'Se retiró', cuando: h.decidedAt, quien: h.administratorName ?? DE_PLANTILLAS.autorDeLaVersion.ADMINISTRATION, motivo: h.reason })),
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
}
