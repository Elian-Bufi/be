/**
 * Las medidas que el aro de una revisión comparte con el reloj del gesto de la técnica, el que eligió Elián el 28/12: una
 * corona fina con una marca por día y, apenas adentro, la pista que se enciende y el punto que avanza.
 *
 * Van en partes del radio o en puntos, para que el aro de la pantalla y el de la imagen para compartir sean el mismo.
 */

/** Dónde va la pista, en partes del radio. */
export const PISTA = 0.93;
/** Hasta dónde sale la marca de un día y la del que lleva fecha, en partes del radio. */
export const MARCA = { dia: 1.026, mayor: 1.056 } as const;
/** Los grosores del trazo, en puntos. */
export const TRAZO = { corona: 1, marca: 1, marcaMayor: 1.3, pista: 1.5, encendida: 3.4, senal: 2.4 } as const;
/** Cuánto se ve cada cosa apagada. */
export const TENUE = { corona: 0.4, marca: 0.55, marcaMayor: 0.95, pista: 0.5 } as const;
/** El brillo de un tramo encendido, de afuera hacia adentro: cuántas veces su grosor, y cuánto suma. Varias capas finas, para que no se le vea el borde. */
export const BRILLO = [
  { ancho: 4.4, opacidad: 0.04 },
  { ancho: 3.4, opacidad: 0.05 },
  { ancho: 2.5, opacidad: 0.07 },
  { ancho: 1.7, opacidad: 0.1 },
] as const;
/** El punto que avanza y su brillo, en puntos. */
export const PUNTO = { radio: 4.4, brillo: 13 } as const;
/** Cuánto entra, desde la pista, la marca del profesional con su letra. */
export const ADENTRO_DE_LA_PISTA = 15;
