/**
 * Las cuentas de un mapa de puntos (`mapa.tsx`), sin React (`test/nuevo-alimentos.test.mjs`): dónde va cada valor, qué punto está
 * más cerca, cómo se arrastra la caja que marca una zona y qué puntos pueden llevar su nombre al lado sin tapar nada.
 *
 * Si no se dice otra cosa, un eje va desde cero y en escala de raíz. En una común casi todos los puntos quedan apretados en un
 * rincón: la mitad de los alimentos tiene menos de 150 kcal cada 100 g, y el eje llega a 900. Con la raíz los chicos se separan, los
 * grandes no se van del dibujo y el cero sigue siendo cero, que con un logaritmo no se podría.
 *
 * Con las recetas pasa lo contrario: una porción no baja de 150 kcal ni se amontona contra el cero. Ahí el eje empieza donde
 * empiezan los datos (`desde`) y va parejo (`pareja`): la raíz gastaría medio dibujo en valores que no tiene ninguna.
 */

/** Cómo va un eje. */
export interface Escala {
  /** Hasta dónde llega. */
  readonly tope: number;
  /** Dónde empieza, si no es en el cero. */
  readonly desde?: number;
  /** Cada paso mide lo mismo. Sin esto va en escala de raíz. */
  readonly pareja?: boolean;
}

/** De 0 a 1, en qué parte del eje va un valor. */
export function lugarEn(valor: number, { tope, desde = 0, pareja = false }: Escala): number {
  const parte = Math.min(Math.max((valor - desde) / (tope - desde), 0), 1);
  return pareja ? parte : Math.sqrt(parte);
}
/** Lo inverso: qué valor hay en esa parte del eje. */
export function valorEn(lugar: number, { tope, desde = 0, pareja = false }: Escala): number {
  const parte = Math.min(Math.max(lugar, 0), 1);
  return desde + (tope - desde) * (pareja ? parte : parte ** 2);
}

/** Lo mismo, en un eje desde cero y en escala de raíz. */
export const lugarEnElEje = (valor: number, tope: number): number => lugarEn(valor, { tope });
export const valorEnElEje = (lugar: number, tope: number): number => valorEn(lugar, { tope });

export interface EnElDibujo {
  readonly x: number;
  readonly y: number;
}

/** El punto que está más cerca de donde se apunta, si está a mano. */
export function masCercano<P extends EnElDibujo>(puntos: readonly P[], x: number, y: number, radio: number): P | null {
  let mejor: P | null = null;
  let aCuanto = radio * radio;
  for (const p of puntos) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d <= aCuanto) [mejor, aCuanto] = [p, d];
  }
  return mejor;
}

// ─── La caja que marca una zona ───────────────────────────────────────────────────────────────

/** En píxeles del dibujo: `x0` es la izquierda y `y0`, arriba. */
export interface Caja {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
export type Lado = keyof Caja;
const TODA: readonly Lado[] = ['x0', 'y0', 'x1', 'y1'];
/** A cuántos píxeles de un borde se lo agarra. */
const A_MANO = 6;

export const cajaEntre = (a: EnElDibujo, b: EnElDibujo): Caja => ({ x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) });
export const dentroDe = (limites: Caja, p: EnElDibujo): EnElDibujo => ({ x: Math.min(Math.max(p.x, limites.x0), limites.x1), y: Math.min(Math.max(p.y, limites.y0), limites.y1) });

/** Qué se agarra de la caja al apretar ahí: un borde, una esquina, toda (adentro), o `null` si es afuera. */
export function queSeAgarra(c: Caja, p: EnElDibujo): readonly Lado[] | null {
  if (p.x < c.x0 - A_MANO || p.x > c.x1 + A_MANO || p.y < c.y0 - A_MANO || p.y > c.y1 + A_MANO) return null;
  const borde = (valor: number, [uno, otro]: readonly [Lado, Lado]): Lado[] => (Math.abs(valor - c[uno]) <= A_MANO ? [uno] : Math.abs(valor - c[otro]) <= A_MANO ? [otro] : []);
  const lados = [...borde(p.x, ['x0', 'x1']), ...borde(p.y, ['y0', 'y1'])];
  return lados.length > 0 ? lados : TODA;
}

/** La caja con esos lados corridos. Entera, no cambia de tamaño ni se sale; un lado que pasa al otro la da vuelta. */
export function arrastrar(c: Caja, lados: readonly Lado[], dx: number, dy: number, limites: Caja): Caja {
  if (lados.length === TODA.length) {
    const x = Math.min(Math.max(dx, limites.x0 - c.x0), limites.x1 - c.x1);
    const y = Math.min(Math.max(dy, limites.y0 - c.y0), limites.y1 - c.y1);
    return { x0: c.x0 + x, y0: c.y0 + y, x1: c.x1 + x, y1: c.y1 + y };
  }
  const corrido = (l: Lado): number => c[l] + (lados.includes(l) ? (l.startsWith('x') ? dx : dy) : 0);
  return cajaEntre(dentroDe(limites, { x: corrido('x0'), y: corrido('y0') }), dentroDe(limites, { x: corrido('x1'), y: corrido('y1') }));
}

/** El puntero que dice qué se puede hacer ahí. */
export function punteroPara(lados: readonly Lado[] | null): 'crosshair' | 'move' | 'ew-resize' | 'ns-resize' | 'nwse-resize' | 'nesw-resize' {
  if (!lados) return 'crosshair';
  if (lados.length === TODA.length) return 'move';
  const [uno, otro] = lados;
  if (!otro) return uno?.startsWith('x') ? 'ew-resize' : 'ns-resize';
  return (uno === 'x0') === (otro === 'y0') ? 'nwse-resize' : 'nesw-resize';
}

// ─── La recta desde el cero ───────────────────────────────────────────────────────────────────

export interface FinDeLaRecta extends EnElDibujo {
  /** Cuánto se inclina, en grados. */
  readonly giro: number;
}
/**
 * La recta de los que tienen `porCada` de lo que va a lo ancho por cada uno de lo que va a lo alto: dónde toca el primer borde del
 * dibujo. Con los dos ejes en escala de raíz sigue siendo una recta.
 */
export function finDeLaRecta(porCada: number, topeX: number, topeY: number, l: Caja): FinDeLaRecta {
  const hasta = Math.min(topeY, topeX / porCada);
  const [x, y] = [l.x0 + lugarEnElEje(hasta * porCada, topeX) * (l.x1 - l.x0), l.y1 - lugarEnElEje(hasta, topeY) * (l.y1 - l.y0)];
  return { x, y, giro: (Math.atan2(y - l.y1, x - l.x0) * 180) / Math.PI };
}
/** Lo que ocupan las palabras escritas sobre su final: cajas chicas, una al lado de la otra, porque van inclinadas como ella. */
export function sobreLaRecta({ x, y, giro }: FinDeLaRecta, largo: number, alto: number): readonly Caja[] {
  const [cos, sen, medio] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180), alto * 0.65];
  return Array.from({ length: Math.ceil(largo / alto) }, (_, i) => {
    const [atras, arriba] = [(i + 0.5) * alto, medio];
    const [cx, cy] = [x - atras * cos + arriba * sen, y - atras * sen - arriba * cos];
    return { x0: cx - medio, x1: cx + medio, y0: cy - medio, y1: cy + medio };
  });
}

// ─── Los nombres ──────────────────────────────────────────────────────────────────────────────

export interface PuntoConNombre extends EnElDibujo {
  readonly clave: string;
  readonly texto: string;
  /** Se nombra antes que los demás. */
  readonly primero?: boolean;
}
export interface Rotulo extends EnElDibujo {
  readonly clave: string;
  readonly texto: string;
  readonly ancla: 'start' | 'middle' | 'end';
}

const seTocan = (a: Caja, b: Caja): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
/** Lo que ocupa una letra a lo ancho, contra su alto: un poco de más, para no quedarse corto. */
const ANCHO_DE_LETRA = 0.58;

/**
 * Los puntos que llevan su nombre al lado: primero los que se pidan y después los que están más solos, que son los que uno se
 * pregunta qué son. Un nombre no pisa a otro, ni a un punto, ni a lo que ya está escrito (`ocupado`), ni se sale.
 */
export function rotular(puntos: readonly PuntoConNombre[], { limites, cuantos, letra, radio, ocupado = [] }: { limites: Caja; cuantos: number; letra: number; radio: number; ocupado?: readonly Caja[] }): readonly Rotulo[] {
  const soledad = new Map(puntos.map((p) => [p.clave, puntos.reduce((d, q) => (q === p ? d : Math.min(d, (p.x - q.x) ** 2 + (p.y - q.y) ** 2)), Infinity)]));
  const enFila = [...puntos].sort((a, b) => Number(b.primero ?? false) - Number(a.primero ?? false) || (soledad.get(b.clave) ?? 0) - (soledad.get(a.clave) ?? 0));
  const puestos: Rotulo[] = [];
  const cajas: Caja[] = [...ocupado];
  const dichos = new Set<string>();
  const [aire, medio] = [radio + 3, letra * 0.62];
  for (const p of enFila) {
    if (puestos.length >= cuantos) break;
    if (dichos.has(p.texto)) continue;
    const ancho = p.texto.length * letra * ANCHO_DE_LETRA;
    const lugares: readonly (readonly [Rotulo['ancla'], number, number, Caja])[] = [
      ['start', p.x + aire, p.y, { x0: p.x + aire, x1: p.x + aire + ancho, y0: p.y - medio, y1: p.y + medio }],
      ['end', p.x - aire, p.y, { x0: p.x - aire - ancho, x1: p.x - aire, y0: p.y - medio, y1: p.y + medio }],
      ['middle', p.x, p.y - aire - medio, { x0: p.x - ancho / 2, x1: p.x + ancho / 2, y0: p.y - aire - 2 * medio, y1: p.y - aire }],
      ['middle', p.x, p.y + aire + medio, { x0: p.x - ancho / 2, x1: p.x + ancho / 2, y0: p.y + aire, y1: p.y + aire + 2 * medio }],
    ];
    const lugar = lugares.find(([, , , c]) => c.x0 >= limites.x0 && c.x1 <= limites.x1 && c.y0 >= limites.y0 && c.y1 <= limites.y1 && !cajas.some((o) => seTocan(o, c)) && !puntos.some((q) => q !== p && seTocan({ x0: q.x - radio, x1: q.x + radio, y0: q.y - radio, y1: q.y + radio }, c)));
    if (!lugar) continue;
    const [ancla, x, y, caja] = lugar;
    puestos.push({ clave: p.clave, texto: p.texto, x, y, ancla });
    cajas.push(caja);
    dichos.add(p.texto);
  }
  return puestos;
}
