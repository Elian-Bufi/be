/**
 * Los precios públicos de BE para profesionales: los que muestra la portada del website (pedido de Dirección del
 * 2026-12-02, para la presentación del 4/12). Fuente: DECISIÓN de Dirección del 2/12/2026, que reemplaza la Tabla 2 bis de
 * «24 · Análisis de viabilidad» (docs/entrega/fuentes/24-analisis-de-viabilidad.md, §2.2; el documento queda por
 * actualizar): **por mes y por área, cada 10 personas acompañadas, más IVA**. Nutrición y Entrenamiento 35.000 pesos,
 * Antropometría 15.000 y las tres áreas juntas 75.000. Son los del piloto con profesionales que pagan (marzo de 2027).
 *
 * Los precios son más IVA (decisión del 2/12). Las promociones por cantidad de personas y por meses suscriptos se validan en
 * el piloto: la portada no las muestra. Los packs de dos áreas no tienen precio decidido: no se muestran.
 *
 * El ahorro de cada pack se calcula acá, de los precios, y no se escribe a mano: las tres áreas por separado suman
 * 85.000, y juntas 75.000.
 *
 * Una sola fuente: cuando la tarifa de Suscripciones (DL-206, rama wp/suscripciones, todavía fuera de main) se integre, la
 * portada tiene que leer de ahí, y esa rama tiene que pasar a esta tarifa (la suya, del 30/11, era por persona activa).
 */
import { ALCANCES, type Alcance } from './alcance';

/** De a cuántas personas se cobra: el precio es por cada bloque de 10 personas acompañadas. */
export const PERSONAS_POR_BLOQUE = 10;

/** El año del piloto en que rigen estos precios. */
export const ANIO_DE_LOS_PRECIOS = 2027;

/** El precio de cada área sola, en pesos por mes, cada 10 personas. */
export const PRECIO_POR_AREA: Readonly<Record<Alcance, number>> = {
  NUTRICION: 35_000,
  ENTRENAMIENTO: 35_000,
  ANTROPOMETRIA: 15_000,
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

/** Los packs con precio decidido (2/12: solo las tres áreas juntas). */
export const PRECIOS_DE_LOS_PACKS: readonly PrecioDeUnPack[] = [{ pack: 'LAS_TRES', nombre: 'Las tres áreas', areas: ALCANCES, pesosPorMes: 75_000 }];

/** Los precios son más IVA: la portada lo dice al lado de cada importe. */
export const PRECIOS_MAS_IVA = true;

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
