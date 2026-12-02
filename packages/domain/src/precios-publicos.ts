/**
 * Los precios públicos de BE para profesionales: los que muestra la portada del website (pedido de Dirección del
 * 2026-12-02, para la presentación del 4/12). Fuente: «24 · Análisis de viabilidad»
 * (docs/entrega/fuentes/24-analisis-de-viabilidad.md), §2.2, Tabla 2 bis: definidos el 1/12/2026, **por mes y por área,
 * cada 10 personas acompañadas**, en bloques de 10. Son los del piloto con profesionales que pagan (marzo de 2027, §4.3).
 *
 * Lo que el documento 24 no dice, y por eso la portada no lo muestra: si los precios incluyen IVA, y cuáles son las
 * promociones por cantidad de personas y por meses suscriptos (el documento dice que se validan en el piloto).
 *
 * El ahorro de cada pack se calcula acá, de los precios, y no se copia del texto: para «una de las dos con
 * Antropometría» el documento dice «60.000 (5.000 menos cada una)», pero 45.000 + 20.000 − 60.000 son 5.000 en total.
 *
 * Una sola fuente: cuando la tarifa de Suscripciones (DL-206, rama wp/suscripciones, todavía fuera de main) se integre, la
 * portada tiene que leer de ahí. Esa rama siembra otra tarifa (30/11: por persona activa, 4.000, 3.500 y 3.000 pesos);
 * el documento 24 es del 1/12 y es el que vale acá.
 */
import { ALCANCES, type Alcance } from './alcance';

/** De a cuántas personas se cobra: el precio es por cada bloque de 10 personas acompañadas. */
export const PERSONAS_POR_BLOQUE = 10;

/** El año del piloto en que rigen estos precios. */
export const ANIO_DE_LOS_PRECIOS = 2027;

/** El precio de cada área sola, en pesos por mes, cada 10 personas. */
export const PRECIO_POR_AREA: Readonly<Record<Alcance, number>> = {
  NUTRICION: 45_000,
  ENTRENAMIENTO: 45_000,
  ANTROPOMETRIA: 20_000,
};

export const PACKS = ['NUTRICION_Y_ENTRENAMIENTO', 'UNA_CON_ANTROPOMETRIA', 'LAS_TRES'] as const;
export type Pack = (typeof PACKS)[number];

export interface PrecioDeUnPack {
  readonly pack: Pack;
  readonly nombre: string;
  /** Las áreas que lleva. En «una de las dos con Antropometría» se elige Nutrición o Entrenamiento. */
  readonly areas: readonly Alcance[];
  readonly pesosPorMes: number;
}

/** Los packs de la Tabla 2 bis, en su orden. */
export const PRECIOS_DE_LOS_PACKS: readonly PrecioDeUnPack[] = [
  { pack: 'NUTRICION_Y_ENTRENAMIENTO', nombre: 'Nutrición y Entrenamiento', areas: ['NUTRICION', 'ENTRENAMIENTO'], pesosPorMes: 70_000 },
  { pack: 'UNA_CON_ANTROPOMETRIA', nombre: 'Nutrición o Entrenamiento, con Antropometría', areas: ['NUTRICION', 'ANTROPOMETRIA'], pesosPorMes: 60_000 },
  { pack: 'LAS_TRES', nombre: 'Las tres áreas', areas: ALCANCES, pesosPorMes: 80_000 },
];

/** Lo que costarían las áreas del pack por separado. Nutrición y Entrenamiento valen lo mismo: da igual cuál se elija. */
export function precioPorSeparado(p: PrecioDeUnPack): number {
  return p.areas.reduce((suma, a) => suma + PRECIO_POR_AREA[a], 0);
}

/** Cuántos pesos por mes menos que las áreas por separado. */
export function ahorroDelPack(p: PrecioDeUnPack): number {
  return precioPorSeparado(p) - p.pesosPorMes;
}

/** El pack que más ahorra frente a las áreas por separado: el que la portada destaca. */
export function packQueMasConviene(packs: readonly PrecioDeUnPack[] = PRECIOS_DE_LOS_PACKS): PrecioDeUnPack {
  return packs.reduce((mejor, p) => (ahorroDelPack(p) > ahorroDelPack(mejor) ? p : mejor));
}

/**
 * Un importe en pesos enteros con el punto de los miles, siempre: «45.000», «5.000». `Intl` en español no separa los
 * números de cuatro cifras («5000»), y la portada los pone al lado de los de cinco.
 */
export function importeEnPesos(pesos: number): string {
  const entero = Math.round(pesos);
  const signo = entero < 0 ? '−' : '';
  return signo + String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
