/**
 * La primera sesión de alguien mientras se hace, sin React (`test/nuevo-primera-sesion.test.mjs`): con quién, con qué equipo, los
 * movimientos y lo que se anota. Vive en la memoria de la pestaña hasta que se registra: en el navegador no se guarda nada (DL-148, D-5).
 */
import { elPropuesto, PATRONES, type Camino, type Ejercicio, type Equipo } from './movimientos';
import { movimientoNuevo, type Movimiento, type Serie } from './regla';

export interface Sesion {
  readonly camino: Camino;
  readonly equipo: Equipo;
  readonly movimientos: readonly Movimiento[];
  /** Lo que se anota de toda la sesión. */
  readonly nota: string;
  /** Cuándo se anotó la primera serie. `null`: todavía ninguna. */
  readonly empezo: string | null;
}

const tocado = (m: Movimiento): boolean => m.series.length > 0 || m.visto.length > 0 || m.nota.trim() !== '';
export const conSeries = (s: Sesion): readonly Movimiento[] => s.movimientos.filter((m) => !m.salteado && m.series.length > 0);
export const hayAlgoAnotado = (s: Sesion): boolean => s.nota.trim() !== '' || s.movimientos.some(tocado);

const propuestos = (camino: Camino, equipo: Equipo, catalogo: ReadonlyMap<string, Ejercicio>, enSuPlan?: ReadonlySet<string>): readonly Movimiento[] =>
  PATRONES.flatMap(([patron]) => {
    const e = elPropuesto(patron, camino, equipo, catalogo, enSuPlan);
    return e ? [movimientoNuevo(e)] : [];
  });
export const sesionNueva = (catalogo: ReadonlyMap<string, Ejercicio>, enSuPlan?: ReadonlySet<string>): Sesion => ({ camino: 'empieza', equipo: 'gimnasio', movimientos: propuestos('empieza', 'gimnasio', catalogo, enSuPlan), nota: '', empezo: null });

/** Cambiar con quién o con qué vuelve a proponer los movimientos, salvo los que ya tienen algo anotado y los que se sumaron. */
export function conOtro(s: Sesion, cambio: Partial<Pick<Sesion, 'camino' | 'equipo'>>, catalogo: ReadonlyMap<string, Ejercicio>, enSuPlan?: ReadonlySet<string>): Sesion {
  const queda = { ...s, ...cambio };
  const nuevos = propuestos(queda.camino, queda.equipo, catalogo, enSuPlan);
  const usados = new Set<string>();
  const movimientos = PATRONES.flatMap(([patron]) => {
    const suyo = s.movimientos.find((m) => m.ejercicio.patron === patron);
    const nuevo = nuevos.find((m) => m.ejercicio.patron === patron);
    // El que ahora se propone puede ser uno que ya se había sumado, con lo suyo anotado.
    const yaEsta = s.movimientos.find((m) => m.ejercicio.exerciseId === nuevo?.ejercicio.exerciseId && tocado(m));
    const va = suyo && tocado(suyo) ? suyo : (yaEsta ?? (nuevo ? { ...nuevo, salteado: suyo?.salteado ?? false } : null));
    if (va) usados.add(va.ejercicio.exerciseId);
    return va ? [va] : [];
  });
  const primeros = new Set(PATRONES.map(([patron]) => s.movimientos.find((m) => m.ejercicio.patron === patron)));
  return { ...queda, movimientos: [...movimientos, ...s.movimientos.filter((m) => !primeros.has(m) && !usados.has(m.ejercicio.exerciseId))] };
}

const cambiarUno = (s: Sesion, n: number, cambio: (m: Movimiento) => Movimiento): Sesion => ({ ...s, movimientos: s.movimientos.map((m, i) => (i === n ? cambio(m) : m)) });
export const anotar = (s: Sesion, n: number, serie: Serie, ahora: string): Sesion => ({ ...cambiarUno(s, n, (m) => ({ ...m, series: [...m.series, serie], salteado: false, elegida: null })), empezo: s.empezo ?? ahora });
export const corregir = (s: Sesion, n: number, cual: number, serie: Serie | null): Sesion => cambiarUno(s, n, (m) => ({ ...m, elegida: null, series: serie ? m.series.map((x, i) => (i === cual ? serie : x)) : m.series.filter((_, i) => i !== cual) }));
export const loQueViste = (s: Sesion, n: number, dice: string): Sesion => cambiarUno(s, n, (m) => ({ ...m, visto: m.visto.includes(dice) ? m.visto.filter((x) => x !== dice) : [...m.visto, dice] }));
export const conSuNota = (s: Sesion, n: number, nota: string): Sesion => cambiarUno(s, n, (m) => ({ ...m, nota }));
export const saltear = (s: Sesion, n: number): Sesion => cambiarUno(s, n, (m) => ({ ...m, salteado: !m.salteado }));
export const elegir = (s: Sesion, n: number, elegida: number | null): Sesion => cambiarUno(s, n, (m) => ({ ...m, elegida }));
export const porOtro = (s: Sesion, n: number, e: Ejercicio): Sesion => cambiarUno(s, n, (m) => (m.ejercicio.exerciseId === e.exerciseId ? m : { ...movimientoNuevo(e), nota: m.nota }));
export const sumar = (s: Sesion, e: Ejercicio): Sesion => (s.movimientos.some((m) => m.ejercicio.exerciseId === e.exerciseId) ? s : { ...s, movimientos: [...s.movimientos, movimientoNuevo(e)] });
export const quitar = (s: Sesion, n: number): Sesion => ({ ...s, movimientos: s.movimientos.filter((_, i) => i !== n) });
