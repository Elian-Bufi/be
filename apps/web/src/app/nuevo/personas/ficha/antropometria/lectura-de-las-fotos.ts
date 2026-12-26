/**
 * Las fotos de chequeo: qué dos se comparan, qué fotos hacen falta y con qué toma va cada una, sin React
 * (`test/nuevo-antropo-medidas.test.mjs`). Las reglas del par y de la cortina son las del dominio (`fotos-de-chequeo.ts`), las mismas de
 * la versión anterior y de la app.
 */
import { chequeosConLaPose, comparacionInicial, diasEntreFechas, elegirFecha, POSES_DE_CHEQUEO, type ChequeoParaComparar, type PoseDeChequeo } from '@be/domain';
import type { ChequeoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import type { Manera, Mirando, Toma } from './lectura';

const paraComparar = (chequeos: readonly ChequeoDelComparador[]): ChequeoParaComparar[] => chequeos.map((c) => ({ id: c.id, fecha: c.fecha, poses: c.fotos.map((f) => f.pose) }));
export const laFotoDe = (c: ChequeoDelComparador | null, pose: PoseDeChequeo): string | null => c?.fotos.find((f) => f.pose === pose)?.fotoId ?? null;

/** Las poses que hay en alguno, en el orden de siempre. */
export const lasPoses = (chequeos: readonly ChequeoDelComparador[]): PoseDeChequeo[] => POSES_DE_CHEQUEO.filter((p) => chequeos.some((c) => laFotoDe(c, p) !== null));

export interface LoQueSeCompara {
  readonly pose: PoseDeChequeo;
  /** Los que se pueden elegir, del más viejo al más nuevo: los de esa pose o, con las tres poses a la vista, todos. */
  readonly chequeos: readonly ChequeoDelComparador[];
  readonly antes: ChequeoDelComparador | null;
  readonly despues: ChequeoDelComparador | null;
}

/** Lo que pide la dirección, con lo que hay. Un par que no existe, o que no tiene esa pose, es el primero con el último. */
export function loQueSeCompara(chequeos: readonly ChequeoDelComparador[], pedido: Pick<Mirando, 'como' | 'pose' | 'antes' | 'despues'>): LoQueSeCompara {
  const poses = lasPoses(chequeos);
  // Sin elegir, la primera que se puede comparar: una con un solo chequeo no dice nada al lado de otra que tiene varios.
  const pose = pedido.pose !== null && poses.includes(pedido.pose) ? pedido.pose : (poses.find((p) => chequeosConLaPose(paraComparar(chequeos), p).length > 1) ?? poses[0] ?? 'FRONT');
  const suyos = losQueValen(chequeos, pedido.como, pose);
  const par = comparacionInicial(suyos, pose, { antes: pedido.antes, despues: pedido.despues });
  const cual = (id: string | null): ChequeoDelComparador | null => chequeos.find((c) => c.id === id) ?? null;
  return { pose, chequeos: chequeosConLaPose(suyos, pose).flatMap((c) => cual(c.id) ?? []), antes: cual(par.antes), despues: cual(par.despues) };
}
/** Con las tres poses a la vista, a un chequeo no se lo deja afuera porque le falte una: esa se dice en su lugar. */
const losQueValen = (chequeos: readonly ChequeoDelComparador[], como: Manera, pose: PoseDeChequeo): ChequeoParaComparar[] => paraComparar(chequeos).map((c) => (como === 'poses' && c.poses.length > 0 ? { ...c, poses: [pose] } : c));

/** Al tocar una fecha: cuál de las dos cambia. Siempre quedan dos, y en orden. */
export function alElegirUna({ pose, chequeos, antes, despues }: LoQueSeCompara, id: string): { readonly antes: string | null; readonly despues: string | null } {
  const suyos = chequeos.map((c) => ({ id: c.id, fecha: c.fecha, poses: [pose] }));
  return elegirFecha(suyos, pose, { antes: antes?.id ?? null, despues: despues?.id ?? null }, id);
}
/** Al cambiar una de las dos desde su lista, la otra queda. Si se cruzan, se dan vuelta: antes es siempre la más vieja. */
export function alCambiarUna({ chequeos, antes, despues }: LoQueSeCompara, cual: 'antes' | 'despues', id: string): { readonly antes: string | null; readonly despues: string | null } {
  const otra = cual === 'antes' ? despues : antes;
  if (!otra || otra.id === id) return { antes: antes?.id ?? null, despues: despues?.id ?? null };
  const lugar = (x: string): number => chequeos.findIndex((c) => c.id === x);
  return lugar(id) < lugar(otra.id) ? { antes: id, despues: otra.id } : { antes: otra.id, despues: id };
}

/** Al comparar un chequeo sin decir con cuál: contra el primero, que es desde donde se cuenta; y el primero, contra el último. */
export function elParDe(chequeos: readonly ChequeoDelComparador[], chequeo: ChequeoDelComparador): { readonly antes: string | null; readonly despues: string | null } {
  const enOrden = [...chequeos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const [primero, ultimo] = [enOrden[0], enOrden[enOrden.length - 1]];
  return primero?.id === chequeo.id ? { antes: chequeo.id, despues: ultimo?.id ?? null } : { antes: primero?.id ?? null, despues: chequeo.id };
}

/** Hasta cuántos días de diferencia una toma y una foto son «de esos días»: rara vez se hacen justo el mismo. */
export const DE_ESOS_DIAS = 7;
/** La más cercana a un día, si está cerca. A igual distancia, la primera. */
export function laMasCercana<T>(hay: readonly T[], diaDe: (x: T) => string, dia: string): T | null {
  const lejos = (x: T): number => Math.abs(diasEntreFechas(diaDe(x), dia));
  const suya = hay.reduce<T | null>((m, x) => (m === null || lejos(x) < lejos(m) ? x : m), null);
  return suya !== null && lejos(suya) <= DE_ESOS_DIAS ? suya : null;
}
export const suToma = (tomas: readonly Toma[], chequeo: ChequeoDelComparador | null): Toma | null => (chequeo ? laMasCercana(tomas, (t) => t.dia, chequeo.fecha) : null);

/** Las que entran de una serie, terminando en la última o donde se haya corrido. */
export function lasQueEntran<T>(todas: readonly T[], cuantas: number, corridas: number): { readonly visibles: readonly T[]; readonly desde: number; readonly hayAntes: boolean; readonly hayDespues: boolean } {
  const entran = Math.max(1, Math.min(cuantas, todas.length));
  const desde = Math.max(0, Math.min(todas.length - entran, todas.length - entran - corridas));
  return { visibles: todas.slice(desde, desde + entran), desde, hayAntes: desde > 0, hayDespues: desde + entran < todas.length };
}

// ─── Ampliar ──────────────────────────────────────────────────────────────────────────────────

/** Cuánto se amplía y para dónde se corrió, en centésimas de la foto. Vale para todas las que están a la vista: se comparan. */
export interface Ampliada {
  readonly cuanto: number;
  readonly x: number;
  readonly y: number;
}
export const ENTERA: Ampliada = { cuanto: 1, x: 0, y: 0 };
export const HASTA_CUANTO = 4;
/** Corrida, pero sin que se le vea el borde. */
export function correr({ cuanto, x, y }: Ampliada, dx: number, dy: number): Ampliada {
  const borde = 50 * (1 - 1 / cuanto);
  const adentro = (n: number): number => Math.min(borde, Math.max(-borde, n)) || 0;
  return { cuanto, x: adentro(x + dx), y: adentro(y + dy) };
}
export const ampliar = (a: Ampliada, por: number): Ampliada => ampliarAhi(a, por, 0, 0);
/** Ampliar sin que se mueva lo que está en `x`, `y` —en centésimas del recuadro, desde el medio—: lo que se señala queda donde estaba. */
export function ampliarAhi(a: Ampliada, por: number, x: number, y: number): Ampliada {
  const cuanto = Math.min(HASTA_CUANTO, Math.max(1, a.cuanto * por));
  const corre = 1 / cuanto - 1 / a.cuanto;
  return correr({ ...a, cuanto }, x * corre, y * corre);
}
