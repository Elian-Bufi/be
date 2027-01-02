/** El salón y las máquinas de un gimnasio, puestos juntos: sin React ni la API (`test/salon.test.mjs`). */
import { codigoALaVista, esMuebleDelSalon, normalizarTexto, numero, TOPES_DE_LAS_MAQUINAS, type EjercicioEncontrado, type EquipoDelSalon, type Gimnasio, type Maquina, type MaquinaNueva, type Salon } from '@be/domain';
import { sePuedePoner } from '../lectura';

export const RUTA_DEL_SALON = '/nuevo/maquinas/salon';
/** `maquina`: la que se quiere ver; si todavía no tiene lugar, se la ubica. */
export const rutaDelSalon = (gymId: string, maquina: string | null = null): string => `${RUTA_DEL_SALON}?gimnasio=${gymId}${maquina ? `&maquina=${maquina}` : ''}`;

/** Lo que el motor dice de cada equipo: cómo se llama y qué se hace en él. */
export type ClasesDelSalon = Readonly<Record<string, { readonly nombre: string; readonly ejercicios: readonly string[] }>>;

/** Una máquina como la muestra el motor. Son cuentas de veces: no dicen de quién. */
export const paraElMotor = (m: Maquina) => ({
  id: m.machineId,
  codigo: codigoALaVista(m.code),
  nombre: m.name,
  lugar: m.spot,
  ejercicios: m.exercises.map((e) => e.name),
  veces: m.openings.last30Days,
  enUso: m.state === 'ACTIVE',
});

export interface ComoEstan {
  /** En uso y sin un equipo en el salón. */
  readonly porUbicar: readonly Maquina[];
  /** Equipos donde se entrena, sin máquina. */
  readonly sinMaquina: readonly EquipoDelSalon[];
  readonly equipoDe: ReadonlyMap<string, number>;
  /** Cada equipo donde se entrena tiene una máquina que se puede escanear, y no falta ubicar ninguna. */
  readonly completo: boolean;
}
export function comoEstan(plan: Salon | null, maquinas: readonly Maquina[]): ComoEstan {
  const eq = plan?.eq ?? [];
  const equipoDe = new Map(eq.flatMap((q) => (q.maq ? [[q.maq, q.id] as const] : [])));
  const enUso = new Set(maquinas.filter((m) => m.state === 'ACTIVE').map((m) => m.machineId));
  const deEntrenar = eq.filter((q) => !esMuebleDelSalon(q.k));
  return {
    equipoDe,
    porUbicar: maquinas.filter((m) => m.state === 'ACTIVE' && !equipoDe.has(m.machineId)),
    sinMaquina: deEntrenar.filter((q) => !q.maq),
    completo: deEntrenar.length > 0 && deEntrenar.every((q) => q.maq !== undefined && enUso.has(q.maq)) && [...enUso].every((m) => equipoDe.has(m)),
  };
}

const igualQue = (texto: string): string => normalizarTexto(texto).trim();

/** Para unir un equipo: primero las que muestran algo que se hace en él, o se llaman igual. */
export function primeroLasParecidas(maquinas: readonly Maquina[], clase: ClasesDelSalon[string] | undefined): { readonly parecidas: readonly Maquina[]; readonly otras: readonly Maquina[] } {
  const suyos = new Set((clase ? [clase.nombre, ...clase.ejercicios] : []).map(igualQue));
  const seParece = (m: Maquina) => suyos.has(igualQue(m.name.replace(/\s+\d+$/, ''))) || m.exercises.some((e) => suyos.has(igualQue(e.name)));
  return { parecidas: maquinas.filter(seParece), otras: maquinas.filter((m) => !seParece(m)) };
}

export interface DesdeElSalon {
  readonly equipo: number;
  readonly maquina: MaquinaNueva;
  /** Los nombres de lo que va a mostrar. */
  readonly muestra: readonly string[];
}
/**
 * Una máquina por cada equipo que no tiene, con su nombre y lo que se hace en él según el catálogo. Si hay dos iguales, van numeradas,
 * y siguen la cuenta de las que ya están cargadas. `sinEjercicio`: no hay ninguno en BE que se haga ahí, y una máquina lleva al menos uno.
 */
export function maquinasDesdeElSalon(equipos: readonly EquipoDelSalon[], clases: ClasesDelSalon, catalogo: readonly EjercicioEncontrado[], yaHay: readonly Pick<Maquina, 'name'>[]): { readonly nuevas: readonly DesdeElSalon[]; readonly sinEjercicio: readonly string[] } {
  const porNombre = new Map<string, EjercicioEncontrado>();
  for (const e of catalogo) if (sePuedePoner(e) && !porNombre.has(igualQue(e.name))) porNombre.set(igualQue(e.name), e);
  const nuevas: DesdeElSalon[] = [];
  const sinEjercicio = new Set<string>();
  const cuantos = new Map<string, number>();
  for (const q of equipos) cuantos.set(q.k, (cuantos.get(q.k) ?? 0) + 1);
  const ultimo = new Map<string, number>();
  const mayorDe = (nombre: string) => Math.max(0, ...yaHay.map((m) => (igualQue(m.name) === igualQue(nombre) ? 1 : igualQue(m.name).startsWith(`${igualQue(nombre)} `) ? Number(/ (\d{1,4})$/.exec(m.name.trim())?.[1] ?? 0) : 0)));
  for (const q of equipos) {
    const clase = clases[q.k];
    const ejercicios = [...new Set((clase?.ejercicios ?? []).flatMap((n) => porNombre.get(igualQue(n)) ?? []))].slice(0, TOPES_DE_LAS_MAQUINAS.ejercicios);
    if (!clase || ejercicios.length === 0) {
      sinEjercicio.add(clase?.nombre ?? q.k);
      continue;
    }
    let name = clase.nombre;
    const antes = ultimo.get(q.k) ?? mayorDe(name);
    if ((cuantos.get(q.k) ?? 0) > 1 || antes > 0) {
      const n = antes + 1;
      ultimo.set(q.k, n);
      name = `${name} ${n}`;
    }
    nuevas.push({ equipo: q.id, maquina: { name, spot: null, exerciseIds: ejercicios.map((e) => e.exerciseId) }, muestra: ejercicios.map((e) => e.name) });
  }
  return { nuevas, sinEjercicio: [...sinEjercicio] };
}

export const enTandas = <T>(lista: readonly T[], de: number = TOPES_DE_LAS_MAQUINAS.deUnaVez): readonly (readonly T[])[] => Array.from({ length: Math.ceil(lista.length / de) }, (_, i) => lista.slice(i * de, (i + 1) * de));

/** Lo que pasa al ubicar una máquina, dicho ahí mismo: depende de lo que eligió el gimnasio. */
export const siSeVeElPlano = ({ floorPlanForScanners }: Pick<Gimnasio, 'floorPlanForScanners'>): string =>
  floorPlanForScanners === 'VISIBLE' ? 'Quien escanee su código va a ver el plano del salón y dónde está.' : 'Quien escanee su código no ve el plano: si querés mostrarlo, se elige en Máquinas.';
export const cuantasFaltanUbicar = (n: number): string => (n === 1 ? 'Falta ubicar 1' : `Faltan ubicar ${numero(n)}`);
export const cuantosSinMaquina = (n: number): string => (n === 1 ? '1 equipo sin máquina' : `${numero(n)} equipos sin máquina`);
