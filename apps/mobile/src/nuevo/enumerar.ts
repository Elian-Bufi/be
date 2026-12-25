/**
 * «Glúteos e isquiotibiales»: la enumeración del dominio, con la «e» que pide el castellano delante de «i». Cuando el dominio
 * la escriba así, esto sobra.
 */
import { enumerarZonas } from '@be/domain';

export const enumerarMusculos = (nombres: readonly string[]): string => enumerarZonas(nombres).replace(/ y (?=h?i(?![aeou]))/i, ' e ');
