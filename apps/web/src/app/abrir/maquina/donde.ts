/**
 * Dónde está una máquina en el salón, dicho y medido, sin React ni la API (`test/salon.test.mjs`). En metros; el fondo está hacia −z.
 *
 * Las palabras y el plano salen de la misma mirada: la de quien entra. El plano se gira para que la entrada quede siempre abajo, y así «a la
 * izquierda» es a la izquierda del plano, «al fondo» es arriba y «cerca de la entrada» es al lado de su marca.
 *
 * Con la máquina en un piso de arriba se dibujan los dos, uno encima del otro y un poco acostados, como dos placas: el camino va por el de abajo,
 * sube la escalera y sigue por el de arriba. Acostar no cambia de lado nada.
 */
import { EQUIPOS_DEL_SALON, type MaquinaEnElSalon } from '@be/domain';
import type { Camino } from './camino';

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
  // La puerta entra entera en la pared: cerca de una punta se corre, igual que en el salón en 3D (`puertaDe`, en `g-edificio.js`).
  const margen = Math.min(3.2, largo * 0.6) / 2 + 0.2;
  const e = Math.max(margen, Math.min(largo - margen, largo * (plan.T[i]!.e ?? 0.5))) / largo;
  return { en: [a[0] + dx * e, a[1] + dz * e], haciaAdentro: [(-dz / largo) * signo, (dx / largo) * signo] };
}

/** Un punto como lo ve quien entra: cuánto hacia adentro, y cuánto a su derecha (con menos, a su izquierda). */
const desdeLaEntrada = ({ en, haciaAdentro: n }: Entrada) => (p: Punto): { readonly adentro: number; readonly derecha: number } => {
  const [dx, dz] = [p[0] - en[0], p[1] - en[1]];
  return { adentro: dx * n[0] + dz * n[1], derecha: dz * n[0] - dx * n[1] };
};

/** Lo más lejos que se puede estar de la entrada y que siga siendo «cerca»: en un salón chico, menos. Si hay que dar toda una vuelta, tampoco. */
const CERCA = { metros: 7, delSalon: 0.34, caminando: 12 };

/** Como los nombra el salón en 3D (`nombrePiso`): con uno solo arriba, es el entrepiso. */
const elPiso = (plan: Plano, p: number): string => (p === 0 ? '' : plan.pisos.length === 2 ? 'En el entrepiso' : p === 1 ? 'En el primer piso' : 'En el segundo piso');
/** El mismo nombre, para elegir cuál se mira. */
export const nombreDelPiso = (plan: Plano, p: number): string => (p === 0 ? 'Planta baja' : plan.pisos.length === 2 ? 'Entrepiso' : p === 1 ? 'Primer piso' : 'Segundo piso');
const unir = (partes: readonly string[]): string => partes.filter(Boolean).join(', ');
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * «Al fondo, a la izquierda»: como lo ve quien entra. `null` si no hay una máquina con ese número.
 * - «Cerca de la entrada» es por los metros que hay hasta ella, no por la profundidad: en un salón ancho, lo que está adelante puede quedar lejos.
 * - En otro piso nunca es cerca: hay que subir. Ahí se dice de qué lado queda.
 */
export function dondeQueda(plan: Plano, equipmentId: number, camino: Camino | null = null): string | null {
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
  const cerca = q.p === 0 && Math.hypot(adentro, derecha) <= Math.min(CERCA.metros, masLejos * CERCA.delSalon) && (camino?.m ?? 0) <= CERCA.caminando;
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

/** «Son unos 20 metros caminando»: lo que se camina, no la línea recta. Cerca no suma, y no se dice. */
export function cuantoSeCamina(camino: Camino | null): string | null {
  return camino && camino.m > CERCA.caminando ? `Son unos ${Math.round(camino.m / 5) * 5} metros caminando.` : null;
}

/** La parte del mundo que se dibuja: el piso entero y un margen, donde va la marca de la entrada. */
export function marcoDelPlano(P: readonly Punto[]): { readonly x: number; readonly z: number; readonly ancho: number; readonly alto: number } {
  const [xs, zs] = [P.map((p) => p[0]), P.map((p) => p[1])];
  const [x, z] = [Math.min(...xs), Math.min(...zs)];
  const [ancho, alto] = [Math.max(...xs) - x, Math.max(...zs) - z];
  const margen = Math.max(ancho, alto) * 0.07;
  return { x: x - margen, z: z - margen, ancho: ancho + margen * 2, alto: alto + margen * 2 };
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

/** Las cuatro puntas de algo apoyado en el piso. `r`: lo que gira alrededor del eje que va hacia arriba, como lo gira el motor. */
function puntasDe({ x, z, r }: { readonly x: number; readonly z: number; readonly r: number }, { w, d }: { readonly w: number; readonly d: number }): readonly Punto[] {
  const a = (r * Math.PI) / 180;
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [(i * w) / 2, (j * d) / 2] as const).map(([u, v]) => [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a)]);
}
const entre = (a: Punto, b: Punto, k: number): Punto => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** Todo lo de acá abajo está en el dibujo: a la derecha y hacia abajo, con la entrada siempre abajo. */
export interface PisoDibujado {
  readonly p: number;
  readonly contorno: readonly Punto[];
  /** En un piso de arriba, hasta dónde llega el salón: ayuda a ver qué parte cubre. */
  readonly abajo: readonly Punto[] | null;
  readonly zonas: readonly { readonly id: number; readonly puntas: readonly Punto[] }[];
  readonly muros: readonly { readonly id: number; readonly puntas: readonly [Punto, Punto]; readonly grosor: number }[];
  readonly columnas: readonly { readonly id: number; readonly en: Punto; readonly radio: number }[];
  readonly equipos: readonly { readonly id: number; readonly puntas: readonly Punto[]; readonly sePisa: boolean }[];
  /** Las que salen de este piso y las que llegan. Con cuatro rayas a lo ancho se lee como una escalera sin nombrarla. */
  readonly escaleras: readonly { readonly id: number; readonly puntas: readonly Punto[]; readonly rayas: readonly (readonly [Punto, Punto])[] }[];
}
export interface PlanoDelSalon {
  /** De abajo para arriba, hasta el de la máquina. En la planta baja es uno solo. */
  readonly pisos: readonly PisoDibujado[];
  readonly entrada: Punto | null;
  readonly esta: { readonly puntas: readonly Punto[]; readonly centro: Punto; readonly radio: number };
  /** Entero, de la entrada a la máquina; en una escalera pasa de un piso al otro. */
  readonly camino: readonly Punto[] | null;
  readonly marco: ReturnType<typeof marcoDelPlano>;
  /** Dónde cae en el dibujo un punto del salón. `sube`: cuánto va del piso `p` al de arriba, de 0 a 1. */
  readonly en: (q: Punto, p: number, sube?: number) => Punto;
}

/** Los que se pisan: el camino pasa por encima, igual que en el motor (`CHATOS`, en `g-camino.js`). Van en contorno, para que no parezca que atraviesa algo. */
export const SE_PISAN: ReadonlySet<string> = new Set(['piso', 'plataforma', 'trineo', 'cuerdas']);

/** Cuánto se acuesta cada piso cuando hay más de uno, y el aire entre los dos. */
const ACOSTADO = { alto: 0.6, aire: 0.05 };

/** El giro que deja la entrada abajo: «hacia adentro» pasa a ser hacia arriba. */
function giroDe(entrada: Entrada | null): (q: Punto) => Punto {
  const a = entrada ? -Math.PI / 2 - Math.atan2(entrada.haciaAdentro[1], entrada.haciaAdentro[0]) : 0;
  const [cos, sen] = [Math.cos(a), Math.sin(a)];
  return ([x, z]) => [x * cos - z * sen, x * sen + z * cos];
}

/** Un piso con todo lo que tiene, menos el equipo que va marcado aparte. `en`: dónde cae cada punto en el dibujo. */
function dibujar(plan: Plano, p: number, en: (q: Punto) => Punto, marcado: number | null): PisoDibujado {
  const poner = (l: readonly Punto[]) => l.map(en);
  const suyos = <T extends { readonly p: number }>(l: readonly T[]) => l.filter((q) => q.p === p);
  return {
    p,
    contorno: poner(contornoDelPiso(plan, p)),
    abajo: p > 0 ? poner(plan.P) : null,
    zonas: suyos(plan.zonas).map((q) => ({ id: q.id, puntas: poner(q.Q ?? puntasDe({ ...q, r: 0 }, q)) })),
    muros: suyos(plan.muros).map((q) => ({ id: q.id, puntas: [en(q.a), en(q.b)], grosor: q.g })),
    columnas: suyos(plan.columnas).map((q) => ({ id: q.id, en: en([q.x, q.z]), radio: q.g / 2 })),
    equipos: suyos(plan.eq).filter((q) => q.id !== marcado).map((q) => ({ id: q.id, puntas: poner(puntasDe(q, EQUIPOS_DEL_SALON[q.k])), sePisa: SE_PISAN.has(q.k) })),
    escaleras: plan.escaleras
      .filter((q) => q.p === p || q.p === p - 1)
      .map((q) => {
        const puntas = poner(puntasDe(q, medidaDeLaEscalera(q.t, plan.alto)));
        return { id: q.id, puntas, rayas: [0.2, 0.4, 0.6, 0.8].map((k) => [entre(puntas[0]!, puntas[3]!, k), entre(puntas[1]!, puntas[2]!, k)] as const) };
      }),
  };
}

/** Un piso entero, sin buscar nada en él: el plano de quien lo administra cuando no hay 3D. Girado igual que el otro, así las palabras coinciden. */
export function elPisoEntero(plan: Plano, p: number): { readonly piso: PisoDibujado; readonly entrada: Punto | null; readonly marco: ReturnType<typeof marcoDelPlano> } {
  const entrada = laEntrada(plan);
  const girado = giroDe(entrada);
  const piso = dibujar(plan, p, girado, null);
  return { piso, entrada: entrada && p === 0 ? girado(entrada.en) : null, marco: marcoDelPlano([...piso.contorno, ...(piso.abajo ?? [])]) };
}

/** Lo que se dibuja para llegar a una máquina. `null` si no hay una con ese número. */
export function elPlano(plan: Plano, equipmentId: number, camino: Camino | null = null): PlanoDelSalon | null {
  const suya = plan.eq.find((q) => q.id === equipmentId);
  if (!suya) return null;
  const entrada = laEntrada(plan);
  const girado = giroDe(entrada);
  const altos = plan.P.map((q) => girado(q)[1]);
  const acuesta = suya.p > 0 ? ACOSTADO.alto : 1;
  const cadaPiso = (Math.max(...altos) - Math.min(...altos)) * (acuesta + ACOSTADO.aire);
  const en = (q: Punto, p: number, sube = 0): Punto => {
    const [x, y] = girado(q);
    return [x, y * acuesta - cadaPiso * (p + sube)];
  };
  const pisos = Array.from({ length: suya.p + 1 }, (_, p) => dibujar(plan, p, (q) => en(q, p), suya.id));
  const { w, d } = EQUIPOS_DEL_SALON[suya.k];
  const alturaDelPiso = plan.alto + 0.3;
  return {
    pisos,
    entrada: entrada ? en(entrada.en, 0) : null,
    esta: { puntas: puntasDe(suya, { w, d }).map((q) => en(q, suya.p)), centro: en([suya.x, suya.z], suya.p), radio: Math.hypot(w, d) / 2 },
    camino: camino?.T.flatMap((t) => t.P.map(([x = 0, z = 0, y]) => en([x, z], t.p, y === undefined ? 0 : y / alturaDelPiso - t.p))) ?? null,
    marco: marcoDelPlano(pisos.flatMap((q) => [...q.contorno, ...(q.abajo ?? [])])),
    en,
  };
}
