/**
 * Los dibujos de Aprender, en la APK: todavía no están. Los hace un programa del navegador, y traerlo es una versión nueva para
 * instalar. En la web los muestra `dibujo.web.tsx`, que Metro elige solo. Mientras tanto, acá Aprender no se ofrece.
 */
import type { DatosDelDibujo, Ejemplo, Indice, Leccion, Tema } from './lectura';

export const HAY_APRENDER = false;

/** El programa que dibuja, y las cinco lecciones que vienen con él. */
export interface Motor {
  readonly lecciones: readonly Leccion[];
}
const NO_ESTA = () => Promise.reject<never>(new Error('En la APK todavía no está'));
export const traerElMotor: () => Promise<Motor> = NO_ESTA;
export const traerElIndice: () => Promise<Indice> = NO_ESTA;
export const traerElTema: (id: string) => Promise<Tema> = NO_ESTA;

export interface PropsDelDibujo {
  readonly motor: Motor;
  readonly datos: DatosDelDibujo;
  /** 1, 2 o 3. */
  readonly nivel: number;
  readonly paso?: { readonly k: number; readonly n: string; readonly abre: string };
}
export const Dibujo = (_: PropsDelDibujo) => null;
export const UnEjemplo = (_: { readonly motor: Motor; readonly ejemplo: Ejemplo; readonly nivel: number }) => null;
export const Portada = (_: { readonly motor: Motor; readonly cual: string; readonly alto: number; readonly chica?: boolean }) => null;
export const Glifo = (_: { readonly motor: Motor; readonly cual: string }) => null;
