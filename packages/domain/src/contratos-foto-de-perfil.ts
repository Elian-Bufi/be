/**
 * DL-219 (pedido de Dirección del 2026-12-03, «le da mucha identidad a la persona») · la foto de perfil de una cuenta.
 * - **Opcional y una por identidad.** Se sube por el flujo de los medios privados (API-MED-01 con `PROFILE_PHOTO` y
 *   API-MED-02): al quedar disponible, reemplaza la anterior, que se suprime (se borran sus bytes y queda el registro).
 * - **Quién la ve:** la propia persona; el profesional con un vínculo activo con ella (algún área aceptada, ni en pausa
 *   ni terminada); la persona, la de sus profesionales con un vínculo activo; Administración, la de un profesional o la de
 *   quien pidió serlo. Nadie más: para cualquier otro, lo mismo que si no tuviera foto (una lista la omite y la lectura de
 *   una sola responde 404).
 * - **Lo que se lee** son dos rutas firmadas de API-MED-04, que vencen como las de cualquier medio privado: la miniatura
 *   (256 px) y el tamaño medio (640 px). Cada foto servida queda en la auditoría.
 * - Nada de reconocimiento facial ni de análisis de la imagen: el servidor la recodifica sin metadatos y nada más.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { LIMITES_DE_MEDIO, RutaDeLecturaDeMedioSchema } from './contratos-medios';

/** La foto de perfil de una identidad, con sus dos rutas de lectura firmadas. */
export const FotoDePerfilSchema = z.strictObject({
  identityId: IdOpaco,
  mediaId: IdOpaco,
  /** La miniatura, de 256 px por lado: los avatares. */
  thumbnail: RutaDeLecturaDeMedioSchema,
  /** El tamaño medio, de 640 px por lado: la tarjeta de la cuenta. */
  medium: RutaDeLecturaDeMedioSchema,
  /** Cuándo vencen las dos rutas (15 minutos como máximo, como las de API-MED-03). */
  expiresAt: Instante,
  /** Cuándo se subió esta foto. */
  updatedAt: Instante,
});
export type FotoDePerfil = z.infer<typeof FotoDePerfilSchema>;

/** API-FPF-02: la foto de una identidad. */
export const FotoDePerfilResponseSchema = z.strictObject({ data: FotoDePerfilSchema });
export type FotoDePerfilResponse = z.infer<typeof FotoDePerfilResponseSchema>;

/**
 * API-FPF-01 y API-FPF-04: las fotos de varias identidades, para una lista. Solo las que existen y quien lee puede ver: una
 * identidad sin foto y una cuya foto no le corresponde ver no se distinguen (las dos faltan).
 */
export const FotosDePerfilResponseSchema = z.strictObject({ data: z.array(FotoDePerfilSchema) });
export type FotosDePerfilResponse = z.infer<typeof FotosDePerfilResponseSchema>;

/** API-FPF-03: quitar la foto propia. `removedMediaId` es la que se suprimió, o `null` si no había ninguna. */
export const QuitarFotoDePerfilResponseSchema = z.strictObject({ data: z.strictObject({ removedMediaId: IdOpaco.nullable() }) });
export type QuitarFotoDePerfilResponse = z.infer<typeof QuitarFotoDePerfilResponseSchema>;

/** El parámetro `identityIds` de una lectura de varias: identificadores separados por comas, de 1 a 100. */
export const MAXIMO_DE_FOTOS_POR_LECTURA = LIMITES_DE_MEDIO.fotosDePerfilPorLectura;

/** Los identificadores de `identityIds`, sin repetir y en minúscula; `null` si el parámetro no es válido. */
export function leerIdentidadesDeLaLectura(valor: unknown): string[] | null {
  if (typeof valor !== 'string' || valor.length === 0) return null;
  const ids = valor.split(',').map((x) => x.trim().toLowerCase());
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  if (ids.some((x) => !uuid.test(x))) return null;
  const unicos = [...new Set(ids)];
  return unicos.length >= 1 && unicos.length <= MAXIMO_DE_FOTOS_POR_LECTURA ? unicos : null;
}
