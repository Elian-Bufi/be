/** Dónde está una máquina en el salón, dicho y medido, sin React ni la API (`test/salon.test.mjs`). En metros; el fondo está hacia −z. */
import type { MaquinaEnElSalon } from '@be/domain';

type Plano = MaquinaEnElSalon['plan'];
type Punto = readonly [number, number];
export interface Entrada {
  readonly en: Punto;
  /** Hacia adentro, de largo 1. */
  readonly haciaAdentro: Punto;
}

/** El contorno del piso donde está: el de abajo es el del salón. */
export const contornoDelPiso = (plan: Plano, piso: number): readonly Punto[] => (piso === 0 ? plan.P : plan.pisos[piso]?.P) ?? plan.P;

/** Por dónde se entra; `null` si el salón no lo dice. */
export function laEntrada(plan: Plano): Entrada | null {
  const i = plan.T.findIndex((t) => t.e !== undefined);
  const [a, b] = [plan.P[i], plan.P[(i + 1) % plan.P.length]];
  if (i < 0 || !a || !b) return null;
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const largo = Math.hypot(dx, dz);
  if (largo === 0) return null;
  // El adentro queda siempre del mismo lado de la pared, según para qué lado gira el contorno.
  const area = plan.P.reduce((s, p, j) => { const q = plan.P[(j + 1) % plan.P.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const signo = area > 0 ? 1 : -1;
  const e = plan.T[i]!.e ?? 0.5;
  return { en: [a[0] + dx * e, a[1] + dz * e], haciaAdentro: [(-dz / largo) * signo, (dx / largo) * signo] };
}

/** Como los nombra el salón en 3D (`nombrePiso`): con uno solo arriba, es el entrepiso. */
const elPiso = (plan: Plano, p: number): string => (p === 0 ? '' : plan.pisos.length === 2 ? 'En el entrepiso' : p === 1 ? 'En el primer piso' : 'En el segundo piso');
const unir = (partes: readonly string[]): string => partes.filter(Boolean).join(', ');
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** «Al fondo, a la izquierda»: como lo ve quien entra. `null` si no hay una máquina con ese número. */
export function dondeQueda(plan: Plano, equipmentId: number): string | null {
  const q = plan.eq.find((x) => x.id === equipmentId);
  if (!q) return null;
  const piso = elPiso(plan, q.p);
  const entrada = laEntrada(plan);
  if (!entrada) return piso || null;
  const { en, haciaAdentro: n } = entrada;
  const hasta = (p: Punto) => (p[0] - en[0]) * n[0] + (p[1] - en[1]) * n[1];
  const alCostado = (p: Punto) => (p[0] - en[0]) * -n[1] + (p[1] - en[1]) * n[0];
  const P = contornoDelPiso(plan, q.p);
  const fondo = Math.max(...P.map(hasta)) || 1;
  const costado = Math.max(...P.map((p) => Math.abs(alCostado(p)))) || 1;
  const [lejos, lado] = [hasta([q.x, q.z]) / fondo, alCostado([q.x, q.z]) / costado];
  return conMayuscula(unir([piso, lejos < 0.34 ? 'cerca de la entrada' : lejos > 0.66 ? 'al fondo' : 'a mitad del salón', lado < -0.22 ? 'a la izquierda' : lado > 0.22 ? 'a la derecha' : 'de frente']));
}

/** La parte del mundo que se dibuja: el piso entero y un margen, donde va la marca de la entrada. */
export function marcoDelPlano(P: readonly Punto[]): { readonly x: number; readonly z: number; readonly ancho: number; readonly alto: number } {
  const [xs, zs] = [P.map((p) => p[0]), P.map((p) => p[1])];
  const [x, z] = [Math.min(...xs), Math.min(...zs)];
  const [ancho, alto] = [Math.max(...xs) - x, Math.max(...zs) - z];
  const margen = Math.max(ancho, alto) * 0.07;
  return { x: x - margen, z: z - margen, ancho: ancho + margen * 2, alto: alto + margen * 2 };
}
