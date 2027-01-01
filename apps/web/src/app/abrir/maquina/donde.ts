/**
 * Dónde está una máquina en el salón, dicho y medido, sin React ni la API (`test/salon.test.mjs`). En metros; el fondo está hacia −z.
 *
 * Las palabras y el plano salen de la misma mirada: la de quien entra. El plano se gira para que la entrada quede siempre abajo, y así «a la
 * izquierda» es a la izquierda del plano, «al fondo» es arriba y «cerca de la entrada» es al lado de su marca.
 */
import { EQUIPOS_DEL_SALON, type MaquinaEnElSalon } from '@be/domain';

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

/** Un punto como lo ve quien entra: cuánto hacia adentro, y cuánto a su derecha (con menos, a su izquierda). */
const desdeLaEntrada = ({ en, haciaAdentro: n }: Entrada) => (p: Punto): { readonly adentro: number; readonly derecha: number } => {
  const [dx, dz] = [p[0] - en[0], p[1] - en[1]];
  return { adentro: dx * n[0] + dz * n[1], derecha: dz * n[0] - dx * n[1] };
};

/** Lo más lejos que se puede estar de la entrada y que siga siendo «cerca»: en un salón chico, menos. */
const CERCA = { metros: 7, delSalon: 0.34 };

/** Como los nombra el salón en 3D (`nombrePiso`): con uno solo arriba, es el entrepiso. */
const elPiso = (plan: Plano, p: number): string => (p === 0 ? '' : plan.pisos.length === 2 ? 'En el entrepiso' : p === 1 ? 'En el primer piso' : 'En el segundo piso');
const unir = (partes: readonly string[]): string => partes.filter(Boolean).join(', ');
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * «Al fondo, a la izquierda»: como lo ve quien entra. `null` si no hay una máquina con ese número.
 * - «Cerca de la entrada» es por los metros que hay hasta ella, no por la profundidad: en un salón ancho, lo que está adelante puede quedar lejos.
 * - En otro piso nunca es cerca: hay que subir. Ahí se dice de qué lado queda.
 */
export function dondeQueda(plan: Plano, equipmentId: number): string | null {
  const q = plan.eq.find((x) => x.id === equipmentId);
  if (!q) return null;
  const piso = elPiso(plan, q.p);
  const entrada = laEntrada(plan);
  if (!entrada) return piso || null;
  const ver = desdeLaEntrada(entrada);
  const puntas = contornoDelPiso(plan, q.p).map(ver);
  const { adentro, derecha } = ver([q.x, q.z]);
  const masLejos = Math.max(...puntas.map((p) => Math.hypot(p.adentro, p.derecha)));
  const fondo = Math.max(0.1, ...puntas.map((p) => p.adentro));
  const costado = Math.max(0.1, ...puntas.map((p) => Math.abs(p.derecha)));
  const cerca = q.p === 0 && Math.hypot(adentro, derecha) <= Math.min(CERCA.metros, masLejos * CERCA.delSalon);
  const alCostado = Math.abs(derecha);
  const profundidad = cerca
    ? 'cerca de la entrada'
    : adentro < -1
      ? 'más atrás que la entrada'
      : adentro > fondo * 0.66
        ? 'al fondo'
        : adentro >= fondo * 0.34
          ? 'a mitad del salón'
          : q.p > 0 || alCostado > adentro
            ? 'del lado de la entrada'
            : 'antes de la mitad del salón';
  // De frente: sin correrse mucho, ni para el ancho del salón ni para lo que se camina hacia adentro.
  const deFrente = adentro > 0 && alCostado <= costado * 0.22 && alCostado <= Math.max(1, adentro * 0.6);
  // En un salón mucho más ancho que hondo, «a la derecha» solo puede quedar corto.
  const lado = `${alCostado > fondo && alCostado > costado * 0.66 ? 'bien a la' : 'a la'} ${derecha < 0 ? 'izquierda' : 'derecha'}`;
  return conMayuscula(unir([piso, profundidad, deFrente ? 'de frente' : lado]));
}

/** La parte del mundo que se dibuja: el piso entero y un margen, donde va la marca de la entrada. */
export function marcoDelPlano(P: readonly Punto[]): { readonly x: number; readonly z: number; readonly ancho: number; readonly alto: number } {
  const [xs, zs] = [P.map((p) => p[0]), P.map((p) => p[1])];
  const [x, z] = [Math.min(...xs), Math.min(...zs)];
  const [ancho, alto] = [Math.max(...xs) - x, Math.max(...zs) - z];
  const margen = Math.max(ancho, alto) * 0.07;
  return { x: x - margen, z: z - margen, ancho: ancho + margen * 2, alto: alto + margen * 2 };
}

/** Algo apoyado en el piso: el centro, sus medidas y cuánto está girado, en los grados del plano. */
export interface Pieza {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly giro: number;
}

/**
 * Lo que mide cada escalera: la altura del piso la dice el salón, y el motor las hace con escalones de 17,2 por 28 centímetros (`ESCALERAS`, en
 * `t-planta.js`; `test/salon.test.mjs` compara las dos cuentas).
 */
function medidaDeLaEscalera(t: Plano['escaleras'][number]['t'], alto: number): { readonly w: number; readonly d: number } {
  if (t === 'caracol') return { w: 2.1, d: 2.1 };
  const escalones = (alto + 0.3) / 0.172;
  const d = t === 'recta' ? Math.ceil(escalones) * 0.28 : Math.ceil(escalones / 2) * 0.28 + 1.2;
  return { w: t === 'recta' ? 1.35 : 2.5, d: Number(d.toFixed(2)) };
}

export interface PlanoDelPiso {
  readonly contorno: readonly Punto[];
  /** En un piso de arriba, la planta baja: ahí está la entrada. */
  readonly abajo: readonly Punto[] | null;
  readonly entrada: Entrada | null;
  readonly esta: Pieza;
  readonly equipos: readonly Pieza[];
  /** Las que salen de este piso y las que llegan. */
  readonly escaleras: readonly Pieza[];
  /** Lo que se gira el dibujo para que la entrada quede abajo. */
  readonly giro: number;
  readonly marco: ReturnType<typeof marcoDelPlano>;
}

/** Lo que se dibuja del piso donde está la máquina. `null` si no hay una con ese número. */
export function elPlano(plan: Plano, equipmentId: number): PlanoDelPiso | null {
  const suya = plan.eq.find((q) => q.id === equipmentId);
  if (!suya) return null;
  // El motor gira alrededor del eje que va hacia arriba, y el plano se mira desde arriba: el mismo giro, con el signo cambiado.
  const pieza = (q: { readonly id: number; readonly x: number; readonly z: number; readonly r: number }, { w, d }: { readonly w: number; readonly d: number }): Pieza => ({ id: q.id, x: q.x, z: q.z, w, d, giro: q.r === 0 ? 0 : -q.r });
  const contorno = contornoDelPiso(plan, suya.p);
  const abajo = suya.p > 0 ? plan.P : null;
  const entrada = laEntrada(plan);
  const giro = entrada ? Math.round((-90 - (Math.atan2(entrada.haciaAdentro[1], entrada.haciaAdentro[0]) * 180) / Math.PI) * 1e3) / 1e3 : 0;
  const a = (giro * Math.PI) / 180;
  const girado = ([x, z]: Punto): Punto => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  const equipos = plan.eq.filter((q) => q.p === suya.p && q.id !== suya.id).map((q) => pieza(q, EQUIPOS_DEL_SALON[q.k]));
  const escaleras = plan.escaleras.filter((q) => q.p === suya.p || q.p === suya.p - 1).map((q) => pieza(q, medidaDeLaEscalera(q.t, plan.alto)));
  return { contorno, abajo, entrada, esta: pieza(suya, EQUIPOS_DEL_SALON[suya.k]), equipos, escaleras, giro, marco: marcoDelPlano([...contorno, ...(abajo ?? [])].map(girado)) };
}
