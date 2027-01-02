/**
 * Lo que se dibuja encima del cuerpo mientras se cuenta: un lienzo solo, que se pinta cuadro por cuadro. Cada explicación tiene su
 * movimiento: el riñón, una corriente que sale; la sangre, bolitas que llegan y se cuentan; la tiroides, una orden que baja; el
 * tendón, una lente que se acerca.
 *
 * - **Lo que cambia es la medida.** Los puntos van siempre a la misma velocidad: no es un dato.
 * - **Las dos fechas, a la misma escala y desde cero.** Una línea cortada es algo que no se midió, o el promedio, o lo de antes.
 * - Los colores llegan de afuera: acá no hay ninguno escrito.
 */
import type { AdondeVa, EnPantalla } from './cuerpo';
import type { IdDeEscena, PorAdentro, Vez, YaDicho } from './escenas';
import { TENDON } from './lectura';

export interface Lugares {
  /** El centro y el radio del aro. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
}
/** Con este ancho, lo que dice qué es cada línea va al costado del aro; con menos, debajo. */
export const ALCANZA_AL_COSTADO = 1000;
/** Cuánto sale el aro de su radio, con las marcas. */
export const HASTA_LAS_MARCAS = 1.06;
/**
 * Dónde va el aro: lo más grande que entra. El nombre de la parte va en su borde de abajo, que queda abierto. Si no hay lugar al
 * costado, el aro baja hasta quedar junto a la frase, y arriba se guarda el lugar de las referencias.
 */
export function losLugares(w: number, h: number, rem: number): Lugares {
  if (w >= ALCANZA_AL_COSTADO) return { x: w / 2, y: h / 2, r: Math.max(40, Math.min((h / 2 - 8) / HASTA_LAS_MARCAS, w * 0.455)) };
  const letra = Math.min(rem, w * 0.05);
  const r = Math.max(40, Math.min((h - letra * 4.75) / 2 / HASTA_LAS_MARCAS, w * 0.465));
  return { x: w / 2, y: h - letra * 0.75 - r * HASTA_LAS_MARCAS, r };
}
/** Lo que entra en el aro, en metros: la cámara de cada paso se acomoda a él, y no a la pantalla. */
export const enElAro = (c: AdondeVa, L: Lugares, h: number): AdondeVa => ({ ...c, alto: ((c.alto ?? 1.78) * h) / (L.r * 1.88), medio: L.y });

export type Hueco = readonly [desde: number, hasta: number];
/** Dónde se abre el aro, en vueltas desde arriba: abajo, para el nombre, y donde lo cruza el dibujo. */
export function losHuecos(L: Lugares, rem: number, cruza: number | null): readonly Hueco[] {
  const nombre = Math.asin(Math.min(0.66, (rem * 4.4) / L.r)) / (2 * Math.PI);
  const medio = cruza === null ? 0 : Math.asin(Math.min(0.9, cruza)) / (2 * Math.PI) + 0.014;
  return [...(cruza === null ? [] : [[0.25 - medio, 0.25 + medio] as const]), [0.5 - nombre, 0.5 + nombre]];
}
/** Los tramos del aro que quedan, empezando por abajo a la izquierda. */
export function losTramos(huecos: readonly Hueco[]): readonly Hueco[] {
  const de = huecos.at(-1)![1];
  const otros = huecos.slice(0, -1);
  return [...otros.map((g, i) => [i ? otros[i - 1][1] + 1 : de, g[0] + 1] as const), [otros.length ? otros.at(-1)![1] + 1 : de, huecos.at(-1)![0] + 1]];
}
/** Dónde cae en el aro una parte del camino, de 0 a 1, salteando los huecos. */
export function enLaVuelta(v: number, tramos: readonly Hueco[]): number {
  let falta = v * tramos.reduce((s, [a, b]) => s + b - a, 0);
  for (const [a, b] of tramos) {
    if (falta <= b - a + 1e-9) return a + falta;
    falta -= b - a;
  }
  return tramos.at(-1)![1];
}

export type Valores = Record<string, number>;
/** Un valor que va de uno a otro: sale rápido y llega despacio. */
export interface Yendo {
  readonly de: number;
  readonly a: number;
  readonly desde: number;
}
export const TARDA = 1200;
export const porDonde = ({ de, a, desde }: Yendo, t: number): number => de + (a - de) * (1 - (1 - Math.max(0, Math.min(1, (t - desde) / TARDA))) ** 4);
/** Cada valor sigue desde donde está hacia lo que se le pide ahora. Con \`ya\`, aparece ahí. */
export function encaminar(van: Map<string, Yendo>, quiere: Valores, t: number, ya: boolean): void {
  for (const [k, a] of Object.entries(quiere)) {
    const iba = van.get(k);
    if (ya || !iba) van.set(k, { de: a, a, desde: 0 });
    else if (iba.a !== a) van.set(k, { de: porDonde(iba, t), a, desde: t });
  }
}

export interface Colores {
  readonly ahora: string;
  readonly texto: string;
  readonly linea: string;
  readonly borde: string;
  readonly superficie: string;
  /** La porcelana del cuerpo: el hueso. */
  readonly loza: string;
}
/** Un color de la hoja de estilos, con transparencia. */
export const con = (color: string, cuanto: number): string => `${color.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, cuanto)) * 255).toString(16).padStart(2, '0')}`;

export interface Pincel {
  readonly c: CanvasRenderingContext2D;
  readonly w: number;
  readonly L: Lugares;
  /** En milésimas. Con menos movimiento, siempre el mismo. */
  readonly t: number;
  readonly col: Colores;
  readonly veces: readonly Vez[];
  readonly m: PorAdentro;
  /** Lo que un dibujo necesita recordar del cuadro anterior. */
  readonly memoria: Record<string, number>;
  /** Dónde quedó una pieza del cuerpo en este cuadro. Sin el cuerpo en 3D, nada. */
  readonly donde: ((pieza: string) => EnPantalla) | null;
}
export interface Pintura {
  /** A qué pieza va pegado el dibujo, desde dónde se la mira y qué tan grande queda. Sin esto, se pinta sobre el cuerpo a la vista. */
  readonly pegada?: { readonly pieza: string; readonly lado?: 1 | -1; readonly cuerpo: AdondeVa; readonly lugar: (L: Lugares, metros: number) => EnPantalla };
  /** Cuánto del aro cruza el dibujo hacia la derecha, sobre su radio. */
  readonly cruza?: number;
  /** A dónde va cada valor en este paso. \`esta\` en falso: todavía no se llegó, o ya se fue. */
  readonly quiere: (m: PorAdentro, esta: boolean) => Valores;
  readonly pinta: (p: Pincel, v: Valores) => void;
}

const si = (x: unknown): number => (x ? 1 : 0);
const dijo = (m: PorAdentro, que: YaDicho): number => si(m.con.includes(que));
export const suave = (x: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** Un color que se va yendo, de un lado al otro: cada parada es \`[dónde, cuánto se ve]\`. */
function seVa(c: CanvasRenderingContext2D, [x0, y0, x1, y1]: readonly [number, number, number, number], color: string, ...paradas: readonly (readonly [number, number])[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [d, a] of paradas) g.addColorStop(d, con(color, a));
  return g;
}
/** Una fila de puntos sobre el camino que ya está trazado. */
function puntos(c: CanvasRenderingContext2D, cada: number, corrida: number, grosor: number, color: string | CanvasGradient): void {
  c.lineCap = 'round';
  c.lineWidth = grosor;
  c.strokeStyle = color;
  c.setLineDash([0, cada]);
  c.lineDashOffset = -corrida;
  c.stroke();
  c.setLineDash([]);
}

/** Lo que avanza un punto en una milésima, en píxeles. Siempre lo mismo, con cualquier número. */
export const VELOCIDAD = 20 / 900;

// ─── El riñón: una corriente, tan ancha como el número ───
/** El ancho que ocupa el número más grande, sobre el radio del aro. */
export const ANCHO = 0.46;
/** De una fila de puntos a la otra, en píxeles. Siempre la misma. */
export const FILA = 12;
/** Cuántos píxeles de ancho lleva cada mililitro: los mismos para las dos fechas y para el promedio. */
export const laEscala = (r: number, veces: readonly Vez[]): number => (r * ANCHO) / Math.max(...veces.flatMap((v) => [v.dibujo, v.habitual?.promedio ?? 0]));
/** El riñón dibujado: su centro y su medio alto. */
export const elRinon = (L: Lugares) => ({ x: L.x - L.r * 0.38, y: L.y, k: L.r * 0.62 });
/** En línea, en unidades de su medio alto, con el centro de su caja en el cero y la entrada a la derecha. */
const RINON = 'M.5 -.2C.58 -.5 .5 -1 .08 -1C-.38 -1 -.54 -.46 -.54 0C-.54 .46 -.38 1 .08 1C.5 1 .58 .5 .5 .2C.47 .08 .3 .1 .3 0C.3 -.1 .47 -.08 .5 -.2Z';
const PLIEGUES = 'M.37 -.34C.4 -.6 .3 -.8 .08 -.8C-.22 -.8 -.36 -.38 -.36 0C-.36 .38 -.22 .8 .08 .8C.3 .8 .4 .6 .37 .34M.2 -.14L.1 -.52M.12 -.06L-.13 -.3M.1 0L-.2 0M.12 .06L-.13 .3M.2 .14L.1 .52';
/** La punta de arriba mira a la columna, como el del cuerpo. */
const INCLINADO = (8 * Math.PI) / 180;

const filtro: Pintura = {
  // Cuál de los dos se abre: visto de atrás, el de la izquierda de la pantalla, con la entrada hacia la columna.
  pegada: { pieza: 'rinones', lado: 1, cuerpo: { luz: ['rinones'], foco: ['rinones'], lado: 1, giro: Math.PI, arriba: 0, dicho: '' }, lugar: (L, metros) => { const { x, y, k } = elRinon(L); return { x, y, porMetro: (k * 2) / metros }; } },
  cruza: ANCHO / 2,
  quiere: (m, esta) => ({ avanza: si(esta), ancho: m.vez.dibujo, entra: si(esta && !dijo(m, 'numero')), promedio: si(esta && m.vez.habitual) * dijo(m, 'promedio'), huella: si(esta && m.otra), mide: si(esta) * dijo(m, 'numero') }),
  pinta({ c, w, L, t, col, veces, m }, v) {
    const { x, y, k } = elRinon(L);
    const s = laEscala(L.r, veces);
    const grosor = v.ancho * s;
    const sale = x + k * 0.28;
    const largo = w - sale;
    const anda = t * VELOCIDAD;
    // La que entra: baja al lado de la columna y dobla hacia el riñón; lo que sobra, abajo. Se ven solo mientras se cuenta qué hace.
    if (v.entra > 0.01) {
      const [baja, dobla, entra] = [L.x + L.r * 0.34, L.r * 0.34, y - k * 0.68];
      const camino = (o: number) => {
        c.beginPath();
        c.moveTo(baja + o, L.y - L.r);
        c.lineTo(baja + o, entra - dobla);
        c.arc(baja - dobla, entra - dobla, dobla + o, 0, Math.PI / 2);
        c.lineTo(x, entra + o);
      };
      const desdeArriba = (color: string, a: number) => seVa(c, [0, L.y - L.r * 0.96, 0, L.y - L.r * 0.7], color, [0, 0], [1, a * v.entra]);
      const filas = Math.max(1, Math.round((m.vez.dibujo * s) / FILA));
      camino(0);
      c.lineCap = 'butt';
      c.lineWidth = m.vez.dibujo * s;
      c.strokeStyle = desdeArriba(col.ahora, 0.09);
      c.stroke();
      for (let i = 0; i < filas; i++) {
        camino((i + 0.5 - filas / 2) * FILA);
        puntos(c, 20, anda + (i % 2) * 10, 4.5, desdeArriba(col.borde, 1));
      }
      c.beginPath();
      c.moveTo(x + k * 0.36, y + k * 0.1);
      c.bezierCurveTo(x + k * 0.62, y + k * 0.5, x + k * 0.72, y + k * 0.8, x + k * 0.7, L.y + L.r * 0.86);
      const haciaAbajo = (color: string, a: number) => seVa(c, [0, L.y + L.r * 0.6, 0, L.y + L.r * 0.86], color, [0, a * v.entra], [1, 0]);
      c.lineWidth = 10;
      c.strokeStyle = haciaAbajo(col.linea, 0.35);
      c.stroke();
      puntos(c, 20, anda, 4.5, haciaAbajo(col.borde, 1));
    }
    if (v.avanza > 0.001) {
      c.save();
      c.beginPath();
      c.rect(sale, 0, largo * v.avanza, L.y * 2);
      c.clip();
      const alBorde = (color: string, a: number) => seVa(c, [sale, 0, w, 0], color, [0, a], [0.72, a], [1, 0]);
      c.fillStyle = alBorde(col.ahora, 0.1);
      c.fillRect(sale, y - grosor / 2, largo, grosor);
      // La misma separación y la misma velocidad siempre: lo que cambia es cuántas filas entran. Una fila se ve entera o no se ve.
      const lado = Math.floor((laEscala(L.r, veces) * Math.max(...veces.map((q) => q.dibujo))) / 2 / FILA);
      for (let i = -lado; i <= lado; i++) {
        const entra = suave(grosor / 2 - Math.abs(i * FILA), 3, 6);
        if (!entra) continue;
        c.beginPath();
        c.moveTo(sale - 20, y + i * FILA);
        c.lineTo(w + 20, y + i * FILA);
        puntos(c, 20, anda + (i % 2 ? 10 : 0), 5, alBorde(col.ahora, entra));
      }
      // Lo que había la otra vez: solo lo que sobra por fuera de la de ahora, con su borde. Termina donde empieza el promedio.
      const corte = sale + largo * 0.62;
      const otra = m.otra ? m.otra.dibujo * s : 0;
      if (v.huella > 0.01 && otra > grosor)
        for (const z of [-1, 1]) {
          const sobra = (otra - grosor) / 2;
          const arriba = z < 0 ? y - otra / 2 : y + grosor / 2;
          c.fillStyle = seVa(c, [sale, 0, corte, 0], col.ahora, [0, 0.26 * v.huella], [0.86, 0.26 * v.huella], [1, 0]);
          c.fillRect(sale, arriba, corte - sale, sobra);
          c.fillStyle = seVa(c, [sale, 0, corte, 0], col.ahora, [0, 0.9 * v.huella], [0.86, 0.9 * v.huella], [1, 0]);
          c.fillRect(sale, z < 0 ? arriba : arriba + sobra - 1.5, corte - sale, 1.5);
        }
      c.fillStyle = alBorde(col.ahora, 1);
      for (const z of [-1, 1]) c.fillRect(sale, y + (z * grosor) / 2 - 1, largo, 2);
      if (v.promedio > 0.01 && m.vez.habitual) {
        c.strokeStyle = con(col.texto, 0.9 * v.promedio);
        c.lineWidth = 2;
        c.lineCap = 'butt';
        c.setLineDash([9, 7]);
        for (const z of [-1, 1]) {
          const yy = y + (z * m.vez.habitual.promedio * s) / 2;
          c.beginPath();
          c.moveTo(sale + k * 0.3 + (corte - sale - k * 0.3) * (otra > grosor ? v.huella : 0), yy);
          c.lineTo(w, yy);
          c.stroke();
        }
        c.setLineDash([]);
      }
      if (v.mide > 0.01) {
        c.fillStyle = con(col.texto, v.mide);
        c.fillRect(L.x + L.r * 0.16 - 1, y - grosor / 2, 2, grosor);
      }
      c.restore();
    }
    // El riñón, delante de lo que sale de él.
    c.save();
    c.translate(x, y);
    c.rotate(INCLINADO);
    c.scale(k, k);
    const borde = new Path2D(RINON);
    c.fillStyle = col.superficie;
    c.fill(borde);
    c.fillStyle = con(col.ahora, 0.12);
    c.fill(borde);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = col.ahora;
    c.lineWidth = 2.25 / k;
    c.stroke(borde);
    c.strokeStyle = col.linea;
    c.lineWidth = 1.25 / k;
    c.stroke(new Path2D(PLIEGUES));
    c.restore();
  },
};

// ─── La sangre: bolitas que llegan por la arteria y se cuentan ───
export const COLUMNAS = 6;
const AORTA = 'aorta@y:1.06:1.13';
/** El ancho de la aorta de verdad, en metros: desde ahí se abre. */
const DE_ANCHO = 0.022;
/** Dónde va la bolita \`i\`, y de qué tamaño es su lugar. */
export function laBolita(i: number, L: Lugares): { readonly x: number; readonly y: number; readonly cada: number } {
  const cada = (L.r * 1.24) / COLUMNAS;
  return { x: L.x + ((i % COLUMNAS) - (COLUMNAS - 1) / 2) * cada, y: L.y + L.r * 0.16 + (Math.floor(i / COLUMNAS) - 1) * cada, cada };
}
const oxigeno: Pintura = {
  pegada: { pieza: AORTA, cuerpo: { luz: ['aorta'], foco: [AORTA], giro: 0, arriba: 0, dicho: '' }, lugar: (L) => ({ x: L.x, y: L.y, porMetro: (L.r * 0.5) / DE_ANCHO }) },
  quiere: (m, esta) => ({ abre: si(esta), pasan: si(esta) * (1 - dijo(m, 'cuenta')), llegan: si(esta) * dijo(m, 'cuenta'), lleva: m.vez.dibujo, antes: si(esta && m.otra), viaje: si(esta) * dijo(m, 'viaje') }),
  pinta({ c, L, t, col, m, memoria }, v) {
    const { cada } = laBolita(0, L);
    const A = L.r * (0.25 + 0.42 * v.abre);
    const [arriba, abajo] = [L.y - L.r * 0.9, L.y + L.r * 0.8];
    const alto = abajo - arriba;
    const pared = (color: string, a: number) => seVa(c, [0, arriba, 0, abajo], color, [0, 0], [0.16, a], [0.8, a], [1, 0]);
    c.fillStyle = pared(col.superficie, 0.72);
    c.fillRect(L.x - A, arriba, A * 2, alto);
    c.fillStyle = pared(col.ahora, 0.1);
    c.fillRect(L.x - A, arriba, A * 2, alto);
    c.fillStyle = pared(col.ahora, 1);
    for (const z of [-1, 1]) c.fillRect(L.x + z * A - 1, arriba, 2, alto);
    /** Un glóbulo, con el lugar del oxígeno y cuánto lleva. */
    const uno = (x: number, y: number, seVe: number, lleva: number, cortado = false) => {
      c.globalAlpha = seVe;
      c.beginPath();
      c.ellipse(x, y, cada * 0.41, cada * 0.33, 0, 0, Math.PI * 2);
      if (!cortado) {
        c.fillStyle = con(col.ahora, 0.12);
        c.fill();
      }
      c.setLineDash(cortado ? [4, 5] : []);
      c.strokeStyle = con(col.ahora, cortado ? 0.8 : 1);
      c.lineWidth = 1.5;
      c.stroke();
      c.setLineDash([]);
      if (lleva > 0) {
        c.fillStyle = col.ahora;
        c.beginPath();
        c.arc(x, y, cada * 0.2 * Math.sqrt(lleva), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    };
    // Mientras pasan no se cuentan: van cargados, desde el corazón hacia abajo.
    if (v.pasan > 0.01) {
      const vuelta = Math.ceil(alto / cada) + 1;
      for (let f = 0; f < vuelta; f++) {
        const y = arriba + ((f * cada + t * VELOCIDAD * 2.2) % (vuelta * cada)) - cada / 2;
        for (let i = 0; i < COLUMNAS; i++) {
          const { x } = laBolita(i, L);
          const se = suave(y, arriba, arriba + alto * 0.16) * (1 - suave(y, abajo - alto * 0.22, abajo)) * v.pasan * suave(v.abre, 0.6, 1);
          if (se > 0.01) uno(x, y + (i % 2 ? cada * 0.18 : -cada * 0.18), se, 1);
        }
      }
    }
    // Para contarlos, llegan de arriba y cada lugar se llena al llegar. El último puede ir por la mitad.
    if (v.llegan > 0.01) {
      const cuantas = Math.ceil(Math.max(v.lleva, m.otra?.dibujo ?? 0));
      // «Cada viaje»: el grupo sigue de largo por la arteria y llega otro igual.
      const tanda = L.r * 1.1;
      if (v.viaje < 0.01) memoria.salio = t;
      const corrio = v.viaje < 0.01 ? 0 : (((t - (memoria.salio ?? t)) * VELOCIDAD * 2.6) % tanda);
      const techo = L.y - L.r * 0.16;
      for (let n = 0; n < cuantas * (corrio ? 2 : 1); n++) {
        const i = n % cuantas;
        const { x, y: quieta } = laBolita(i, L);
        const y = quieta + corrio - (n < cuantas ? 0 : tanda);
        const entra = corrio ? suave(y, techo, techo + cada * 0.5) * (1 - suave(y, abajo - cada, abajo - cada * 0.2)) : 1;
        if (entra < 0.01) continue;
        const llego = suave(v.llegan, (i / cuantas) * 0.55, (i / cuantas) * 0.55 + 0.45);
        const esta = suave(v.lleva - i, 0, 0.3);
        if (esta > 0) uno(x, y - (1 - llego) * L.r * 0.5, llego * esta * entra, Math.max(0, Math.min(1, v.lleva - i)) * suave(llego, 0.5, 1));
        if (m.otra && esta < 1 && i < m.otra.dibujo) uno(x, y, v.antes * (1 - esta) * entra, 0, true);
      }
    }
  },
};

// ─── La tiroides: una orden que baja, y la respuesta ───
/** Cuántos puntos hay en el camino por cada unidad de TSH. */
export const PUNTOS_POR_UNIDAD = 3;
const orden: Pintura = {
  quiere: (m, esta) => ({ ida: si(esta), fuerza: dijo(m, 'numero') ? m.vez.dibujo : 1, vuelta: si(esta) * dijo(m, 'vuelta'), reves: si(esta) * dijo(m, 'reves'), otra: si(esta && m.otra), falta: si(esta) * dijo(m, 'falta') }),
  pinta({ c, L, t, col, m, donde, memoria }, v) {
    const paso = Math.max(0, Math.min(50, t - (memoria.t ?? t)));
    memoria.t = t;
    if (v.ida < 0.01) return;
    const P = donde?.('hipofisis') ?? { x: L.x, y: L.y - L.r * 0.36 };
    const Q = donde?.('tiroides') ?? { x: L.x, y: L.y + L.r * 0.42 };
    const d = Math.hypot(Q.x - P.x, Q.y - P.y);
    const panza = d * 0.42;
    const camino = (z: number, desde: number, hasta: number) => {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const [x, y] = en(z, desde + ((hasta - desde) * i) / 40);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
    };
    /** Un lugar del camino, de la hipófisis (0) a la tiroides (1), abierto hacia un lado. */
    const en = (z: number, u: number): readonly [number, number] => {
      const q = 1 - u;
      const [a, b, e, f] = [q * q * q, 3 * q * q * u, 3 * q * u * u, u * u * u];
      const x1 = P.x + z * panza * 1.3;
      const x2 = Q.x + z * panza * 1.3;
      return [a * P.x + b * x1 + e * x2 + f * Q.x, a * P.y + b * (P.y + d * 0.12) + e * (Q.y - d * 0.12) + f * Q.y];
    };
    const [sale, llega] = [0.06, 0.93];
    // Mientras se cuenta que parece al revés, la orden crece y afloja; lo que contesta la tiroides, al revés que ella.
    const va = v.reves * Math.sin(t / 620);
    c.lineCap = 'round';
    c.lineWidth = 9;
    c.strokeStyle = con(col.superficie, 0.72 * v.ida);
    camino(1, sale, sale + (llega - sale) * v.ida);
    c.stroke();
    // Después de cambiar la dosis no se volvió a medir: la orden de ahora también queda cortada.
    c.lineWidth = 1.5 + v.falta;
    c.strokeStyle = con(v.falta > 0.5 ? col.texto : col.linea, v.falta > 0.5 ? 0.62 : v.ida);
    c.setLineDash(v.falta > 0.5 ? [7, 8] : []);
    c.stroke();
    c.setLineDash([]);
    // La respuesta no se midió: va cortada, sin puntos y sin un número.
    if (v.vuelta > 0.01) {
      camino(-1, llega, llega - (llega - sale) * v.vuelta);
      c.lineWidth = 9;
      c.strokeStyle = con(col.superficie, 0.72);
      c.stroke();
      c.lineWidth = 2.5;
      c.setLineDash([7, 8]);
      c.strokeStyle = con(col.texto, 0.62 - 0.4 * va);
      c.stroke();
      c.setLineDash([]);
    }
    const bajan = (fuerza: number, aparte: number, seVe: number, lleno: boolean) => {
      const cada = 1 / (fuerza * PUNTOS_POR_UNIDAD);
      // Cuántos salieron ya: se va sumando, y así al cambiar la fuerza ninguno salta.
      const cual = lleno ? 'esta' : 'otra';
      memoria[cual] = ((memoria[cual] ?? 0) + (paso * VELOCIDAD * 2) / d / cada) % 1;
      for (let u = memoria[cual] * cada; u < 1; u += cada) {
        const w = sale + u * (llega - sale);
        const [x, y] = en(1, w);
        c.globalAlpha = seVe * suave(u, 0, 0.06) * (1 - suave(u, 0.94, 1));
        c.beginPath();
        c.arc(x + aparte, y, lleno ? 3.6 : 3, 0, Math.PI * 2);
        if (lleno) {
          c.fillStyle = col.ahora;
          c.fill();
        } else {
          c.lineWidth = 1.5;
          c.strokeStyle = col.texto;
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    };
    bajan(v.fuerza + v.reves * (2 + 1.6 * Math.sin(t / 620)), 0, v.ida * (1 - v.falta), true);
    if (m.otra && v.otra > 0.01) bajan(m.otra.dibujo, 17, v.otra * (1 - v.falta), false);
    for (const [p, r] of [[P, 9], [Q, 0]] as const) {
      if (!r && donde) continue;
      c.beginPath();
      c.arc(p.x, p.y, r || 12, 0, Math.PI * 2);
      c.lineWidth = 1.75;
      c.strokeStyle = con(col.ahora, v.ida);
      c.stroke();
    }
  },
};

// ─── El tendón: una lente que se acerca hasta la abertura ───
/** Cuánto tendón se dibuja a cada lado, en milímetros: un esquema. Ningún estudio dio el ancho, y por eso esos bordes van cortados. */
const A_CADA_LADO = 16;
/** Dónde se agarra al hueso, y cuántos píxeles lleva un milímetro, según cuánto se acercó. */
export function laLente(L: Lugares, cerca: number, veces: readonly Vez[]): { readonly x: number; readonly y: number; readonly mm: number } {
  const lejos = L.r / 38;
  const junto = (L.r * 1.08) / Math.max(...veces.flatMap((v) => [v.dibujo, v.corrida ?? 0]));
  return { x: L.x + L.r * (0.3 - 0.06 * cerca), y: L.y, mm: lejos * (junto / lejos) ** cerca };
}
const PUNTA = 'm_supraes-@x:-0.19:-0.168';
const tendon: Pintura = {
  pegada: { pieza: PUNTA, cuerpo: { luz: ['m_supraes-'], foco: [PUNTA], loza: TENDON.loza, giro: -Math.PI, arriba: 1.35, dicho: '' }, lugar: (L) => { const { x, y } = laLente(L, 0, [{ dibujo: 1 } as Vez]); return { x, y, porMetro: (L.r / 38) * 1000 }; } },
  quiere: (m, esta) => ({ cerca: si(esta) * dijo(m, 'abertura'), abre: si(esta) * dijo(m, 'abertura') * m.vez.dibujo, mide: si(esta) * dijo(m, 'numero'), corre: si(esta) * dijo(m, 'corrida') * (m.vez.corrida ?? 0) }),
  pinta({ c, L, col, veces, m }, v) {
    const { x: hx, y: cy, mm } = laLente(L, v.cerca, veces);
    const A = A_CADA_LADO * mm;
    const B = (v.abre / 2) * mm;
    const izq = hx - 62 * mm;
    const fondo = v.corre * mm;
    c.save();
    c.beginPath();
    c.arc(L.x, L.y, L.r * 0.88, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = con(col.superficie, 0.8);
    c.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    // El hueso, a la derecha.
    c.beginPath();
    c.moveTo(hx, cy - A - 8);
    c.bezierCurveTo(hx + 22 * mm, cy - A - 8, hx + 22 * mm, cy + A + 8, hx, cy + A + 8);
    c.closePath();
    c.fillStyle = con(col.loza, 0.45);
    c.fill();
    c.strokeStyle = col.loza;
    c.lineWidth = 2;
    c.stroke();
    /** La punta a esta altura: pegada al hueso, o suelta. Lo que se corrió, solo si se midió. */
    const suelta = (q: number) => B > 0.5 && Math.abs(q * A) < B;
    const hasta = (q: number) => hx - (suelta(q) ? Math.max(fondo * Math.sqrt(1 - ((q * A) / B) ** 2), Math.min(9, B * 0.3)) : 0);
    // El tejido, con la punta que dejan sus fibras.
    c.beginPath();
    c.moveTo(izq, cy - A * 0.62);
    for (let i = -48; i <= 48; i++) c.lineTo(hasta(i / 48), cy + (i / 48) * A);
    c.lineTo(izq, cy + A * 0.62);
    c.closePath();
    c.fillStyle = con(col.ahora, 0.12);
    c.fill();
    c.lineCap = 'round';
    for (let i = -16; i <= 16; i++) {
      const q = i / 16.8;
      c.beginPath();
      c.moveTo(izq, cy + q * A * 0.62);
      c.lineTo(hasta(q) - (suelta(q) ? 3 : 0), cy + q * A);
      // Sin la medida de hasta dónde se fue la punta, la fibra suelta va cortada.
      c.setLineDash(suelta(q) && v.corre < 0.5 ? [4, 7] : []);
      // De lejos, la mitad: si no, son una mancha.
      c.strokeStyle = con(col.ahora, 0.6 * (i % 2 ? v.cerca : 1));
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.setLineDash([5, 7]);
    c.strokeStyle = col.borde;
    for (const z of [-1, 1]) {
      c.beginPath();
      c.moveTo(izq, cy + z * A * 0.62);
      c.lineTo(hx, cy + z * A);
      c.stroke();
    }
    c.setLineDash([]);
    if (v.corre > 0.5) {
      c.beginPath();
      for (let i = -40; i <= 40; i++) {
        const q = (i / 40) * (B / A) * 0.9999;
        if (i === -40) c.moveTo(hasta(q), cy + q * A);
        else c.lineTo(hasta(q), cy + q * A);
      }
      c.strokeStyle = col.ahora;
      c.lineWidth = 2.25;
      c.stroke();
    }
    // Las dos medidas del informe, cada una con su frase.
    c.strokeStyle = con(col.texto, v.mide);
    c.lineWidth = 2;
    c.lineCap = 'butt';
    if (v.mide > 0.01) {
      const b = B * v.mide;
      c.beginPath();
      for (const z of [-1, 1]) {
        c.moveTo(hx - 7, cy + z * b);
        c.lineTo(hx + 7, cy + z * b);
      }
      c.moveTo(hx, cy - b);
      c.lineTo(hx, cy + b);
      c.stroke();
    }
    if (fondo > 1) {
      c.strokeStyle = col.texto;
      c.beginPath();
      c.moveTo(hx, cy);
      c.lineTo(hx - fondo, cy);
      c.moveTo(hx - fondo, cy - 7);
      c.lineTo(hx - fondo, cy + 7);
      c.stroke();
    }
    c.restore();
  },
};

export const PINTURAS: Readonly<Record<IdDeEscena, Pintura>> = { filtro, oxigeno, orden, tendon };
