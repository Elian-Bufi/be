/**
 * Saca el fondo blanco de una foto de estudio, punto por punto. Sin React ni navegador, con su prueba
 * (`test/nuevo-habituales.test.mjs`).
 *
 * Las fotos de los ejercicios vienen sobre blanco: en Azul noche cada una es un recuadro que encandila, y al agrandarla para
 * que llene su lugar se le van la cabeza o los pies. Sin el fondo, la figura entra entera y se apoya en el escenario de la
 * pantalla.
 * - **Solo si el borde de la imagen es blanco.** Una foto con su lugar atrás (la que subió un profesional) queda como está.
 * - **Es fondo lo blanco que llega hasta el borde,** lo que quedó encerrado —entre un brazo y el cuerpo— y las motas sueltas
 *   que deja la compresión alrededor de la figura. Una suela o un brillo no lo son.
 * - **Una sombra suave sobre el piso** queda como sombra: oscurece lo que tenga detrás en vez de ser una mancha clara.
 * - **El contorno se separa del blanco con el que venía mezclado:** cada punto del borde queda tan transparente como blanco
 *   tenía. Si no, sobre un fondo oscuro la figura llevaría un hilo claro alrededor.
 */

/** Desde qué valor, en el más oscuro de sus tres colores, un punto puede ser fondo. */
const CASI_BLANCO = 246;
/** Cuánto del borde de la imagen tiene que ser blanco para tomarlo como un fondo. */
const BORDE_BLANCO = 0.9;
/** Un hueco encerrado es fondo desde este tamaño (una parte de la imagen) si en promedio es blanco de verdad. */
const HUECO = { parte: 1 / 10_000, promedio: 250 } as const;
/** Lo que quedó suelto y es más chico que esto no es parte de la figura. */
const MOTA = 1 / 4000;
/** Una sombra sale del fondo y se oscurece de a poco, sin color. */
const SOMBRA = { paso: 4, desde: 205, color: 9 } as const;
/** Hasta dónde llega la mezcla con el blanco, en puntos desde el fondo, y hasta dónde se busca el color de la figura. */
const MEZCLA = 3;
const BUSCAR = 6;
/** Desde qué opacidad un punto cuenta para el recuadro de la figura: una sombra apenas visible no lo agranda. */
const SE_VE = 24;

/** Lo que es cada punto. Los del contorno guardan a cuántos puntos del fondo están (`CONTORNO` y los que siguen). */
const [FIGURA, FONDO, PISO, CONTORNO] = [0, 1, 2, 3];

/** Dónde quedó la figura, en puntos de la imagen. */
export interface Recuadro {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

/** Cambia `rgba` en su lugar y dice dónde quedó la figura. `null`: no había un fondo blanco que sacar, y no tocó nada. */
export function sacarElFondoBlanco(rgba: Uint8ClampedArray, ancho: number, alto: number): Recuadro | null {
  const total = ancho * alto;
  if (total === 0 || rgba.length !== total * 4) return null;
  const claro = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) claro[i] = Math.min(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);

  const borde: number[] = [];
  for (let x = 0; x < ancho; x += 1) borde.push(x, (alto - 1) * ancho + x);
  for (let y = 1; y < alto - 1; y += 1) borde.push(y * ancho, y * ancho + ancho - 1);
  if (borde.filter((i) => claro[i] >= CASI_BLANCO).length < borde.length * BORDE_BLANCO) return null;

  const que = new Uint8Array(total);
  const cola = new Int32Array(total);
  const visto = new Uint8Array(total);
  /** Todo lo que se alcanza desde unos puntos, pasando solo por los que `entra` deja. Queda en `cola`; devuelve cuántos son. */
  const alcanzar = (desde: readonly number[], entra: (i: number, viniendoDe: number) => boolean): number => {
    let fin = 0;
    const probar = (i: number, viniendoDe: number) => {
      if (visto[i] || !entra(i, viniendoDe)) return;
      visto[i] = 1;
      cola[fin] = i;
      fin += 1;
    };
    for (const i of desde) probar(i, i);
    for (let k = 0; k < fin; k += 1) {
      const i = cola[k];
      const x = i % ancho;
      if (x > 0) probar(i - 1, i);
      if (x < ancho - 1) probar(i + 1, i);
      if (i >= ancho) probar(i - ancho, i);
      if (i < total - ancho) probar(i + ancho, i);
    }
    return fin;
  };
  const marcar = (cuantos: number, como: number) => {
    for (let k = 0; k < cuantos; k += 1) que[cola[k]] = como;
  };

  const esBlanco = (i: number) => claro[i] >= CASI_BLANCO;
  marcar(alcanzar(borde, esBlanco), FONDO);
  for (let i = 0; i < total; i += 1) {
    if (visto[i] || !esBlanco(i)) continue;
    const cuantos = alcanzar([i], esBlanco);
    let suma = 0;
    for (let k = 0; k < cuantos; k += 1) suma += claro[cola[k]];
    if (cuantos >= total * HUECO.parte && suma / cuantos >= HUECO.promedio) marcar(cuantos, FONDO);
  }

  const sinColor = (i: number) => Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) - claro[i] <= SOMBRA.color;
  // Se sale solo de la orilla del fondo: es la parte que puede tocar una sombra, y el resto ya se sabe qué es.
  const orilla: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (que[i] !== FONDO) continue;
    const x = i % ancho;
    if ((x > 0 && que[i - 1] !== FONDO) || (x < ancho - 1 && que[i + 1] !== FONDO) || (i >= ancho && que[i - ancho] !== FONDO) || (i < total - ancho && que[i + ancho] !== FONDO)) orilla.push(i);
  }
  visto.fill(0);
  const conSombra = alcanzar(orilla, (i, de) => (que[i] === FONDO ? i === de : claro[i] >= SOMBRA.desde && Math.abs(claro[i] - claro[de]) <= SOMBRA.paso && sinColor(i)));
  for (let k = 0; k < conSombra; k += 1) if (que[cola[k]] !== FONDO) que[cola[k]] = PISO;

  visto.fill(0);
  for (let i = 0; i < total; i += 1) {
    if (visto[i] || que[i] !== FIGURA) continue;
    const cuantos = alcanzar([i], (j) => que[j] === FIGURA);
    if (cuantos < total * MOTA) marcar(cuantos, FONDO);
  }
  if (!que.includes(FIGURA)) return null;

  // De afuera hacia adentro, de a un punto: cada capa es lo que de la figura toca a la anterior.
  let anterior: number[] = [];
  for (let i = 0; i < total; i += 1) if (que[i] === FONDO || que[i] === PISO) anterior.push(i);
  for (let capa = 0; capa < MEZCLA; capa += 1) {
    const esta: number[] = [];
    const suma = (i: number) => {
      if (que[i] !== FIGURA) return;
      que[i] = CONTORNO + capa;
      esta.push(i);
    };
    for (const i of anterior) {
      const x = i % ancho;
      if (x > 0) suma(i - 1);
      if (x < ancho - 1) suma(i + 1);
      if (i >= ancho) suma(i - ancho);
      if (i < total - ancho) suma(i + ancho);
    }
    anterior = esta;
  }

  const original = rgba.slice();
  /** Cuánto le falta a cada punto para ser blanco, sumados sus tres colores. */
  const oscuridad = new Uint16Array(total);
  for (let i = 0; i < total; i += 1) oscuridad[i] = 765 - original[i * 4] - original[i * 4 + 1] - original[i * 4 + 2];
  for (let i = 0; i < total; i += 1) {
    if (que[i] === FONDO) rgba[i * 4 + 3] = 0;
    else if (que[i] === PISO) {
      rgba.fill(0, i * 4, i * 4 + 3);
      rgba[i * 4 + 3] = 255 - claro[i];
    } else if (que[i] >= CONTORNO) separarDelBlanco(rgba, original, oscuridad, que, i, ancho, alto);
  }
  return dondeSeVe(rgba, ancho, alto);
}

/** El recuadro más chico que tiene adentro todo lo que se ve. */
function dondeSeVe(rgba: Uint8ClampedArray, ancho: number, alto: number): Recuadro {
  let [x0, y0, x1, y1] = [ancho, alto, 0, 0];
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      if (rgba[(y * ancho + x) * 4 + 3] < SE_VE) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

/**
 * Un punto del contorno es una mezcla de la figura y del blanco. El color de la figura sale de los puntos de adentro que
 * tiene cerca, y pesan más los más cercanos; si es algo tan fino que no tiene adentro (un cable), del más oscuro de
 * alrededor. Cuánto tiene de cada uno sale de qué tan lejos del blanco quedó.
 */
function separarDelBlanco(rgba: Uint8ClampedArray, original: Uint8ClampedArray, oscuridad: Uint16Array, que: Uint8Array, i: number, ancho: number, alto: number): void {
  const x = i % ancho;
  const y = (i - x) / ancho;
  const falta = (j: number, c: number): number => 255 - original[j * 4 + c];
  let rojo = 0;
  let verde = 0;
  let azul = 0;
  let peso = 0;
  let oscuro = i;
  for (let b = Math.max(0, y - BUSCAR); b <= Math.min(alto - 1, y + BUSCAR); b += 1) {
    for (let a = Math.max(0, x - BUSCAR); a <= Math.min(ancho - 1, x + BUSCAR); a += 1) {
      const j = b * ancho + a;
      if (que[j] === FONDO || que[j] === PISO) continue;
      const d = (a - x) ** 2 + (b - y) ** 2;
      if (que[j] === FIGURA) {
        const p = 1 / (d * d);
        rojo += (255 - original[j * 4]) * p;
        verde += (255 - original[j * 4 + 1]) * p;
        azul += (255 - original[j * 4 + 2]) * p;
        peso += p;
      }
      if (d <= MEZCLA * MEZCLA && oscuridad[j] > oscuridad[oscuro]) oscuro = j;
    }
  }
  const figura = [rojo, verde, azul];
  let [arriba, abajo] = [0, 0];
  for (let c = 0; c < 3; c += 1) {
    const f = peso > 0 ? figura[c] / peso : falta(oscuro, c);
    arriba += falta(i, c) * f;
    abajo += f * f;
  }
  const parte = abajo === 0 ? 1 : Math.min(1, arriba / abajo);
  if (parte > 0.97) return;
  rgba[i * 4 + 3] = Math.round(parte * 255);
  if (parte < 0.02) return;
  for (let c = 0; c < 3; c += 1) rgba[i * 4 + c] = 255 - falta(i, c) / parte;
}
