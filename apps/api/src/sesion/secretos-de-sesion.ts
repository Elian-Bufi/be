import { createHash, randomBytes } from 'node:crypto';

/**
 * Los secretos de las sesiones: el de la reanudación del website (DL-147, en una cookie HttpOnly) y el de la renovación de
 * la APK (DL-229, en el almacenamiento seguro del teléfono). Los dos son 256 bits al azar en base64url, sin relleno, y la
 * base guarda solo su huella SHA-256: nunca el secreto.
 */
export const FORMA_DEL_SECRETO = /^[A-Za-z0-9_-]{43}$/;

export const huellaDelSecreto = (secreto: string): string => createHash('sha256').update(secreto).digest('hex');

export const secretoAlAzar = (): string => randomBytes(32).toString('base64url');
