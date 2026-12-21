/**
 * Los precios públicos de BE para profesionales: los que muestra la portada del website. Fuente: DECISIÓN de Dirección
 * del 13/12/2026, que reemplaza la del 2/12. Tiene que coincidir con la Tabla 2 bis de «24 · Análisis de viabilidad»
 * (docs/entrega/fuentes/24-analisis-de-viabilidad.md, §2.2): si cambia una, cambia la otra.
 * **Por mes, cada 10 personas acompañadas, más IVA:**
 * - Nutrición, 40.000 pesos;
 * - Entrenamiento, 40.000 pesos;
 * - las dos juntas, 70.000 pesos.
 * Antropometría no se contrata aparte: va incluida en cualquier suscripción. Son los precios del piloto con
 * profesionales que pagan (marzo de 2027).
 *
 * Los bloques de 10 personas y el IVA siguen como el 2/12. Las promociones por cantidad de personas y por meses
 * suscriptos se validan en el piloto: la portada no las muestra.
 *
 * El ahorro del pack se calcula acá, de los precios, y no se escribe a mano: las dos áreas por separado suman 80.000, y
 * juntas 70.000.
 *
 * Una sola fuente: cuando la tarifa de Suscripciones (DL-206, rama wp/suscripciones, todavía fuera de main) se integre, la
 * portada tiene que leer de ahí, y esa rama tiene que pasar a esta tarifa (la suya, del 30/11, era por persona activa).
 */
import type { Alcance } from './alcance';

/** De a cuántas personas se cobra: el precio es por cada bloque de 10 personas acompañadas. */
export const PERSONAS_POR_BLOQUE = 10;

/** El año del piloto en que rigen estos precios. */
export const ANIO_DE_LOS_PRECIOS = 2027;

/** Las áreas que se contratan. Antropometría no está: va incluida en cualquier suscripción (decisión del 13/12). */
export const AREAS_QUE_SE_CONTRATAN = ['NUTRICION', 'ENTRENAMIENTO'] as const satisfies readonly Alcance[];
export type AreaQueSeContrata = (typeof AREAS_QUE_SE_CONTRATAN)[number];

/** El área que viene con cualquier suscripción, sin costo aparte. */
export const AREA_INCLUIDA: Alcance = 'ANTROPOMETRIA';

/** El precio de cada área sola, en pesos por mes, cada 10 personas, con Antropometría incluida. */
export const PRECIO_POR_AREA: Readonly<Record<AreaQueSeContrata, number>> = {
  NUTRICION: 40_000,
  ENTRENAMIENTO: 40_000,
};

export const PACKS = ['NUTRICION_Y_ENTRENAMIENTO'] as const;
export type Pack = (typeof PACKS)[number];

export interface PrecioDeUnPack {
  readonly pack: Pack;
  readonly nombre: string;
  /** Las áreas que se contratan juntas; Antropometría va incluida aparte de estas. */
  readonly areas: readonly AreaQueSeContrata[];
  readonly pesosPorMes: number;
}

/** Los packs con precio decidido (13/12: Nutrición y Entrenamiento juntas). */
export const PRECIOS_DE_LOS_PACKS: readonly PrecioDeUnPack[] = [
  { pack: 'NUTRICION_Y_ENTRENAMIENTO', nombre: 'Nutrición y Entrenamiento', areas: AREAS_QUE_SE_CONTRATAN, pesosPorMes: 70_000 },
];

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
/** La alícuota general del IVA, para la cuenta de la portada: los precios de BE son más IVA. */
export const IVA_DE_BE = 0.21;

/** Lo que paga por BE con el IVA incluido, en pesos enteros. Un monotributista no lo descuenta: es su costo real. */
export function conIvaDeBe(pesos: number): number {
  return Math.round(pesos * (1 + IVA_DE_BE));
}

/** Hasta dónde acepta la portada lo que cobra el profesional por persona y por mes: una cuenta, no un tope del servicio. */
export const COBRO_MAXIMO_POR_PERSONA = 9_999_999;

/** Lo escrito en pesos, sin puntos ni signos: «80.000» → 80000, «$ 1.500» → 1500; nada escrito → null. */
export function pesosEscritos(texto: string): number | null {
  const solo = texto.replace(/\D/g, '');
  return solo ? Math.min(Number(solo), COBRO_MAXIMO_POR_PERSONA) : null;
}
export function importeEnPesos(pesos: number): string {
  const entero = Math.round(pesos);
  const signo = entero < 0 ? '−' : '';
  return signo + String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
