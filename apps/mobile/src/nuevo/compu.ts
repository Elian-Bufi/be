/**
 * La app en una computadora (la «app en web» abierta en una ventana ancha). Es la misma app: cambian el lugar de las cosas
 * y su tamaño, nunca lo que se puede hacer.
 *
 * - **A partir de 1000 puntos de ancho** los cinco destinos pasan al costado y el contenido se acomoda en columnas. Con
 *   menos, es la del teléfono.
 * - **Cada pantalla dice qué forma tiene.** Una escena (Inicio, la sesión) usa todo el ancho; una ancha reparte sus bloques
 *   en columnas hasta un máximo; las demás se leen en una sola columna, porque un renglón de punta a punta no se lee.
 *
 * Este archivo no dibuja nada ni importa React Native: lo que necesita la ventana está en `usar-compu.ts`.
 */
import type { Ruta } from '../navegacion';

export const COMPU = {
  /** Desde qué ancho de ventana la app es la de la computadora. */
  desde: 1000,
  /** Desde qué ancho entran tres columnas con el aro en el medio. Con menos, la tercera va abajo. */
  tresColumnas: 1240,
  /** Los destinos, al costado. */
  costado: 104,
  /** El aire a cada lado del contenido. */
  margen: 28,
  /** Lo más ancho que es una pantalla de columnas. */
  ancha: 1280,
  /** Lo más ancha que es una columna para leer o completar. */
  una: 760,
  /** Lo más ancho que son los botones del pie de un formulario, y el panel de la sesión con el suyo. */
  pie: 460,
} as const;

/** Los tres anchos de Inicio en la computadora: lo que toca y el día. Lo del medio es del aro. */
export function costadosDeInicio(ancho: number): { readonly izquierda: number; readonly derecha: number } {
  return ancho >= 1400 ? { izquierda: 340, derecha: 316 } : { izquierda: 300, derecha: 288 };
}

/**
 * Si la frase de Inicio entra en su letra más grande. Se fija en la palabra más larga, que no se puede partir, y en que lo
 * que importa no pase de dos renglones: «el almuerzo» entra; el nombre completo de un plato va en la mediana.
 */
export function entraLaFraseGrande({ antes, realce, ancho }: { readonly antes: string; readonly realce: string; readonly ancho: number }): boolean {
  const masLarga = (t: string): number => Math.max(...t.split(' ').map((p) => p.length));
  const porRenglon = Math.floor(ancho / 28);
  return masLarga(antes) * 32 <= ancho && masLarga(realce) <= porRenglon && realce.length <= porRenglon * 2 - 3;
}

export const esCompu = (ancho: number): boolean => ancho >= COMPU.desde;
export const entranTresColumnas = (ancho: number): boolean => ancho >= COMPU.tresColumnas;

export type FormaDeLaPantalla = 'escena' | 'ancha' | 'una';

/** Las pantallas con lugar propio en la computadora. La que no está acá va en una sola columna. */
const FORMAS: Readonly<Partial<Record<Ruta['nombre'], FormaDeLaPantalla>>> = {
  inicio: 'escena',
  'mi-registro-diario': 'ancha',
  hoy: 'ancha',
  'plan-actual': 'ancha',
  'registros-nutricionales': 'ancha',
  'opcion-de-comida': 'ancha',
  'mi-evolucion': 'ancha',
  'fotos-de-chequeo': 'ancha',
  revisiones: 'ancha',
  revision: 'ancha',
  perfil: 'ancha',
  aprender: 'ancha',
  vinculo: 'ancha',
  entrenamiento: 'ancha',
  'historial-de-entrenamiento': 'ancha',
  'registro-rapido': 'ancha',
  'corregir-ejecucion': 'ancha',
  'ejecucion-de-entrenamiento': 'ancha',
  'sesion-de-entrenamiento': 'escena',
};

export const formaDe = (ruta: Ruta['nombre']): FormaDeLaPantalla => FORMAS[ruta] ?? 'una';

/** El aire que trae el contenido de la app a los cuatro lados (App.tsx): lo de acá se cuenta desde ahí. */
export const AIRE_DE_LA_APP = 20;

interface Ventana {
  readonly ancho: number;
  readonly conCostado: boolean;
  readonly forma: FormaDeLaPantalla;
}

/**
 * Lo que se corre el contenido en una ventana muy ancha, para quedar al medio: contra los destinos dejaba un tercio de la
 * pantalla vacío de un solo lado. El título, las pestañas y los botones del pie se corren igual, así todo empieza en la misma
 * línea. Una escena usa el ancho entero y no se corre.
 */
export function aireAlCostado({ ancho, conCostado, forma }: Ventana): number {
  if (!esCompu(ancho) || forma === 'escena') return 0;
  return Math.max(0, Math.floor((ancho - (conCostado ? COMPU.costado : 0) - 2 * COMPU.margen - COMPU.ancha) / 2));
}

export interface LugarEnLaCompu {
  readonly marginLeft: number;
  readonly marginRight: number;
  readonly maxWidth?: number;
}

/** Dónde va el contenido de una pantalla. `null` en el teléfono: usa el ancho entero, como siempre. */
export function lugarEnLaCompu(ventana: Ventana): LugarEnLaCompu | null {
  const { ancho, conCostado, forma } = ventana;
  if (!esCompu(ancho)) return null;
  return {
    marginLeft: (conCostado ? COMPU.costado : 0) + COMPU.margen - AIRE_DE_LA_APP + aireAlCostado(ventana),
    marginRight: COMPU.margen - AIRE_DE_LA_APP,
    ...(forma === 'escena' ? {} : { maxWidth: forma === 'ancha' ? COMPU.ancha : COMPU.una }),
  };
}
