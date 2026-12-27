/**
 * Lo que se mira en Nutrición, como va en la dirección: qué vista, qué fechas, qué de lo registrado, qué nutriente y el día abierto. Sin
 * React ni red (`test/nuevo-ficha-nutricion.test.mjs`). Lo que no se reconoce se ignora: un enlace viejo abre igual.
 */
import type { ClaveDeVistaDeRegistros } from '@be/domain';
import { queSeMira, type QueSeMira } from '../../../plantillas/comidas/lectura';
import { enLaDireccionDelPeriodo, leerPeriodo, type DeNutricion, type Periodo } from '../general/mirada';
import { hrefDeFicha, PESTANAS, vistaDe } from '../rutas';

export interface Mirando {
  readonly id: string;
  readonly vista: string;
  readonly periodo: Periodo;
  readonly ver: ClaveDeVistaDeRegistros;
  /** Del día que se arma. */
  readonly mira: QueSeMira;
  /** De lo que registró en esas fechas. */
  readonly banda: DeNutricion;
}

/** Los nombres con que va cada una: los mismos que en la versión anterior. */
const VER: Readonly<Record<string, ClaveDeVistaDeRegistros>> = { distintas: 'DISTINTAS', 'sin-confirmar': 'SIN_CONFIRMAR', 'comida-diferente': 'COMIDA_DIFERENTE', 'sin-registro': 'SIN_REGISTRO' };
const BANDAS: readonly DeNutricion[] = ['kcal', 'macros', 'proteinas', 'carbohidratos', 'grasas'];
const NUTRICION = PESTANAS.find((p) => p.clave === 'nutricion')!;

type Parametros = { readonly get: (nombre: string) => string | null };
export const leerMirando = (p: Parametros): Mirando => ({
  id: p.get('id') ?? '',
  vista: vistaDe(NUTRICION, p.get('vista'))!,
  periodo: leerPeriodo(p),
  ver: VER[p.get('ver') ?? ''] ?? 'TODAS',
  mira: queSeMira(p.get('mira')),
  banda: BANDAS.find((b) => b === p.get('banda')) ?? 'kcal',
});

export function hrefDeMirando({ id, vista, periodo, ver, mira, banda }: Mirando, dia: string | null): string {
  const comoVa = Object.entries(VER).find(([, v]) => v === ver)?.[0];
  return hrefDeFicha(id, 'nutricion', vista, {
    ...enLaDireccionDelPeriodo(periodo),
    ...(vista === 'registros' && comoVa ? { ver: comoVa } : {}),
    ...(vista === 'como-viene' && mira !== 'kcal' ? { mira } : {}),
    ...(vista === 'como-viene' && banda !== 'kcal' ? { banda } : {}),
    ...(dia ? { dia } : {}),
  });
}
