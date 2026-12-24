/**
 * Qué músculo hay en un punto del maniquí, sin React ni navegador (`test/nuevo-ejercicios.test.mjs`).
 *
 * Por cada vista se arma un mapa con las mismas máscaras que pintan el dibujo (`public/zonas/`): en cada punto, el músculo que
 * más se ve ahí. Así se toca justo lo que se ve. Algunos son finos (el tibial, los oblicuos): si en el punto exacto no hay
 * ninguno, vale el más cercano, hasta la distancia que diga quien pregunta.
 */

/** Hasta qué transparencia (de 255) es el borde esfumado de una máscara, y no el músculo. */
const BORDE_ESFUMADO = 60;

export interface CapaDeMusculo {
  readonly zona: string;
  readonly ancho: number;
  readonly alto: number;
  /** Rojo, verde, azul y transparencia de cada punto, como los da un lienzo. */
  readonly puntos: Uint8ClampedArray | Uint8Array;
}

export interface MapaDeMusculos {
  readonly ancho: number;
  readonly alto: number;
  readonly zonas: readonly string[];
  /** En cada punto, cuál: 0, ninguno; `n`, `zonas[n - 1]`. */
  readonly cual: Uint8Array;
}

export function armarElMapa(capas: readonly CapaDeMusculo[]): MapaDeMusculos | null {
  const [primera] = capas;
  if (!primera) return null;
  const { ancho, alto } = primera;
  const cual = new Uint8Array(ancho * alto);
  const loMasVisto = new Uint8Array(ancho * alto).fill(BORDE_ESFUMADO);
  capas.forEach((capa, i) => {
    if (capa.ancho !== ancho || capa.alto !== alto) return;
    for (let p = 0; p < cual.length; p += 1) {
      const seVe = capa.puntos[p * 4 + 3];
      if (seVe > loMasVisto[p]) {
        loMasVisto[p] = seVe;
        cual[p] = i + 1;
      }
    }
  });
  return { ancho, alto, zonas: capas.map((c) => c.zona), cual };
}

/** `x` e `y`, en partes del ancho y del alto del dibujo (de 0 a 1). `hasta`, en puntos del mapa. */
export function musculoEn(mapa: MapaDeMusculos, x: number, y: number, hasta = 0): string | null {
  const [cx, cy] = [Math.floor(x * mapa.ancho), Math.floor(y * mapa.alto)];
  const radio = Math.floor(hasta);
  let elegido = 0;
  let distancia = hasta * hasta;
  for (let py = Math.max(0, cy - radio); py <= Math.min(mapa.alto - 1, cy + radio); py += 1) {
    for (let px = Math.max(0, cx - radio); px <= Math.min(mapa.ancho - 1, cx + radio); px += 1) {
      const d = (px - cx) ** 2 + (py - cy) ** 2;
      const este = mapa.cual[py * mapa.ancho + px];
      if (este === 0 || d > distancia || (elegido !== 0 && d === distancia)) continue;
      elegido = este;
      distancia = d;
    }
  }
  return elegido === 0 ? null : mapa.zonas[elegido - 1];
}
