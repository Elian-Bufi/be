/**
 * API-FAV-01 a 06 — Las favoritas del profesional (DL-251; decidido por Dirección el 2026-12-24: «Guardar tus favoritas en
 * BE y no en el navegador»). La estrella de una receta y de una plantilla: las propias y las de BE.
 *
 * - Viajan **solo identificadores**, con la última marcada primero: la pantalla ya tiene sus recetas y sus plantillas, y con
 *   esto sabe cuáles llevan la estrella. Nada de esto es de una persona.
 * - Marcar y quitar es la misma operación que en «Mis habituales» (DL-109), con el mismo cuerpo: idempotente por naturaleza.
 * - Se marca lo que el profesional puede leer; lo ajeno y lo inexistente responden igual (404). Quitar se puede siempre.
 * - Una favorita que después se archiva o se retira conserva su marca: si vuelve, vuelve con su estrella.
 * - Hasta `MAXIMO_DE_FAVORITAS` de cada clase. Pasado el tope, la API lo dice (422 TOO_MANY_FAVORITES): nunca recorta la lista.
 */
import { z } from 'zod';
import { IdOpaco } from './contratos';
import { EstadoDeMarcaSchema } from './contratos-habituales';
import { ClaveDePlantillaDeBeSchema } from './contratos-plantillas-de-be';

/** Cuántas favoritas de cada clase puede tener un profesional. */
export const MAXIMO_DE_FAVORITAS = 500;

/** API-FAV-01: las recetas (propias y del Recetario de BE) y las plantillas de Nutrición con la estrella. */
export const FavoritasDeNutricionResponseSchema = z.strictObject({
  data: z.strictObject({ recipeIds: z.array(IdOpaco), mealTemplateIds: z.array(IdOpaco) }),
});
export type FavoritasDeNutricionResponse = z.infer<typeof FavoritasDeNutricionResponseSchema>;

/** API-FAV-04: las plantillas de Entrenamiento propias, por su identificador, y las de BE, por su clave. */
export const FavoritasDeEntrenamientoResponseSchema = z.strictObject({
  data: z.strictObject({ templateIds: z.array(IdOpaco), baseTemplateKeys: z.array(ClaveDePlantillaDeBeSchema) }),
});
export type FavoritasDeEntrenamientoResponse = z.infer<typeof FavoritasDeEntrenamientoResponseSchema>;

/** API-FAV-02, 03 y 05: cómo quedó la marca. */
export const MarcaDeFavoritaResponseSchema = z.strictObject({ data: z.strictObject({ id: IdOpaco, state: EstadoDeMarcaSchema }) });
export type MarcaDeFavoritaResponse = z.infer<typeof MarcaDeFavoritaResponseSchema>;

/** API-FAV-06: lo mismo para una Plantilla de BE, que se nombra por su clave. */
export const MarcaDePlantillaDeBeFavoritaResponseSchema = z.strictObject({ data: z.strictObject({ key: z.string().min(1), state: EstadoDeMarcaSchema }) });
export type MarcaDePlantillaDeBeFavoritaResponse = z.infer<typeof MarcaDePlantillaDeBeFavoritaResponseSchema>;
