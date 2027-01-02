/** Las máquinas de un gimnasio, sin React ni la API (`test/maquinas.test.mjs`). */
import { numero, TOPES_DE_LAS_MAQUINAS, type CambiarMaquinaRequest, type EjercicioEncontrado, type Maquina, type MaquinaNueva, type PlanoParaQuienEscanea } from '@be/domain';

export const RUTA_DE_LAS_MAQUINAS = '/nuevo/maquinas';

const TIENE_MAQUINA: ReadonlySet<string> = new Set(['MACHINE', 'CABLE']);

/**
 * Los que se pueden poner en una máquina: los del catálogo de todos. Uno que cargó un profesional es suyo, y la página de la máquina la
 * abre cualquiera.
 */
export const sePuedePoner = (e: Pick<EjercicioEncontrado, 'provenance' | 'available'>): boolean => e.available && e.provenance !== 'PROFESSIONAL_MANUAL';
/** Los que se hacen en una máquina o en una polea: lo primero que se ofrece al sumarlas. */
export const esDeMaquina = (e: Pick<EjercicioEncontrado, 'classification'>): boolean => e.classification?.equipment.some((x) => TIENE_MAQUINA.has(x)) ?? false;

/** Cada ejercicio elegido es una máquina con su nombre; el lugar y lo demás que se hace en ella se completan después. */
export const comoMaquinas = (elegidos: readonly Pick<EjercicioEncontrado, 'exerciseId' | 'name'>[]): MaquinaNueva[] =>
  elegidos.map((e) => ({ name: e.name.slice(0, TOPES_DE_LAS_MAQUINAS.nombre).replace(/[\ud800-\udbff]$/, '').trim(), spot: null, exerciseIds: [e.exerciseId] }));

const porNumero = new Intl.Collator('es-AR', { numeric: true, sensitivity: 'base' });
/** Primero las que tienen lugar, por su número («2» antes que «10»), y después las demás por su nombre. */
export function enOrden(maquinas: readonly Maquina[]): { readonly enUso: readonly Maquina[]; readonly retiradas: readonly Maquina[] } {
  const orden = [...maquinas].sort((a, b) => Number(a.spot === null) - Number(b.spot === null) || porNumero.compare(a.spot ?? '', b.spot ?? '') || porNumero.compare(a.name, b.name));
  return { enUso: orden.filter((m) => m.state === 'ACTIVE'), retiradas: orden.filter((m) => m.state === 'RETIRED') };
}

export const cuantasMaquinas = (n: number): string => (n === 1 ? '1 máquina' : `${numero(n)} máquinas`);
/** «Se abrió 12 veces en 30 días»: son veces, no personas. */
export const cuantoSeAbrio = (veces: number): string => (veces === 0 ? 'Nadie la abrió en 30 días' : veces === 1 ? 'Se abrió 1 vez en 30 días' : `Se abrió ${numero(veces)} veces en 30 días`);

/** «Remo, Jalón, Face pull y 4 más»: lo que se hace en una máquina, sin llenar la pantalla. */
export const unosPocos = (nombres: readonly string[], entre = ', ', hasta = 3): string => (nombres.length <= hasta + 1 ? nombres.join(entre) : `${nombres.slice(0, hasta).join(entre)} y ${numero(nombres.length - hasta)} más`);

/** Lo que se hace en ella, sin repetir el que ya dice su nombre. */
export const queSeHace = (m: Pick<Maquina, 'name' | 'exercises'>): string =>
  unosPocos(
    m.exercises.map((e) => e.name).filter((n) => n.toLowerCase() !== m.name.toLowerCase()),
    ' · ',
  );

/** Lo que se corrigió de una máquina, o `null` si está todo igual. Va solo eso: el resto puede haberlo cambiado otra persona. */
export function loQueCambio(antes: Pick<Maquina, 'name' | 'spot' | 'exercises'>, ahora: { readonly nombre: string; readonly lugar: string; readonly ejercicios: Maquina['exercises'] }): CambiarMaquinaRequest | null {
  const name = ahora.nombre.trim();
  const spot = ahora.lugar.trim() || null;
  const ids = (l: Maquina['exercises']): string[] => l.map((e) => e.exerciseId);
  const r: CambiarMaquinaRequest = {
    ...(name !== antes.name ? { name } : {}),
    ...(spot !== antes.spot ? { spot } : {}),
    ...(ids(ahora.ejercicios).join() !== ids(antes.exercises).join() ? { exerciseIds: ids(ahora.ejercicios) } : {}),
  };
  return Object.keys(r).length > 0 ? r : null;
}

/** Qué ve quien escanea según lo que eligió el gimnasio: cómo está ahora, y qué se dice al cambiarlo. */
export const loQueVeQuienEscanea = (plano: PlanoParaQuienEscanea): { readonly ahora: string; readonly quedo: string } =>
  plano === 'VISIBLE'
    ? { ahora: 'Ve el plano del salón y el camino desde la entrada, si la ubicaste.', quedo: 'Quien escanee una máquina va a ver dónde está.' }
    : { ahora: 'Por ahora ve la máquina y sus ejercicios, sin el plano del salón.', quedo: 'El plano del salón quedó oculto para quien escanea.' };
