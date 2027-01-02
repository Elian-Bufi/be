/**
 * BE Clínica: lo que no puede fallar. Se importa de `@be/domain/dist/clinica` y no del índice general: así no viaja con
 * las pantallas que no lo usan, ni con la app.
 */
export * from './comun';
export * from './fuentes';
export * from './fuentes-areas';
export * from './mesas';
export * from './laboratorio';
export * from './rinon';
export * from './azucar-y-colesterol';
export * from './presion-y-corazon';
export * from './guardia';
export * from './remedios';
export * from './persona';
export * from './quien-ve';
export * from './historia';
export * from './cuentas';
export * from './glucosa';
export * from './tandas-de-presion';
export * from './electro';
export * from './puente';