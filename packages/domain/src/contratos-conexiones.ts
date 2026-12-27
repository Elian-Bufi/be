/**
 * Contratos HTTP de las claves de conexión (DL-262): la familia **API-CNX**, propia de BE. El 09 no la tiene.
 * - API-CNX-01 · `GET /me/connection-keys` — las propias, sin las que se quitaron.
 * - API-CNX-02 · `POST /me/connection-keys` — crear una. La clave viaja una sola vez, en esta respuesta.
 * - API-CNX-03 · `DELETE /me/connection-keys/{keyId}` — quitarla: deja de servir enseguida.
 * - API-CNX-04 · `POST /auth/connection-sessions` — el asistente cambia la clave por una sesión corta.
 */
import { z } from 'zod';
import { FORMA_DE_LA_CLAVE_DE_CONEXION, LARGO_DEL_NOMBRE_DE_LA_CLAVE } from './claves-de-conexion';
import { Instante } from './contratos';

export const ClaveDeConexionSchema = z.strictObject({
  keyId: z.string(),
  /** Cómo la llamó quien la creó: «Claude en mi notebook». */
  name: z.string(),
  /** Las cuatro últimas letras, para reconocerla. La clave no se vuelve a mostrar. */
  ending: z.string(),
  canSave: z.boolean(),
  state: z.enum(['ACTIVE', 'EXPIRED']),
  createdAt: Instante,
  expiresAt: Instante,
  /** `null`: todavía no se usó. */
  lastUsedAt: Instante.nullable(),
});
export type ClaveDeConexion = z.infer<typeof ClaveDeConexionSchema>;
export const ClavesDeConexionResponseSchema = z.strictObject({ data: z.array(ClaveDeConexionSchema) });
export type ClavesDeConexionResponse = z.infer<typeof ClavesDeConexionResponseSchema>;

export const CrearClaveDeConexionRequestSchema = z.strictObject({ name: z.string().trim().min(1).max(LARGO_DEL_NOMBRE_DE_LA_CLAVE), canSave: z.boolean() });
export type CrearClaveDeConexionRequest = z.infer<typeof CrearClaveDeConexionRequestSchema>;
export const ClaveDeConexionCreadaResponseSchema = z.strictObject({ data: z.strictObject({ key: ClaveDeConexionSchema, secret: z.string().regex(FORMA_DE_LA_CLAVE_DE_CONEXION) }) });
export type ClaveDeConexionCreadaResponse = z.infer<typeof ClaveDeConexionCreadaResponseSchema>;

/** Con cualquier texto: uno que no tiene la forma recibe el mismo rechazo que una clave quitada o vencida. */
export const AbrirSesionDeConexionRequestSchema = z.strictObject({ key: z.string().min(1).max(200) });
export type AbrirSesionDeConexionRequest = z.infer<typeof AbrirSesionDeConexionRequestSchema>;
