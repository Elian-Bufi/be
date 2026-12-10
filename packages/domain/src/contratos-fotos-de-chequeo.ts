/**
 * DL-235 (ratificada por Dirección el 2026-12-10; la función, aprobada el 2026-12-07) · los contratos de la familia **FCH**, las fotos de
 * chequeo. Propia de BE: el 09 no la tiene (lo nuevo va en operaciones nuevas, DL-137 D-7). Objetos estrictos: un campo no
 * declarado es 400 UNKNOWN_FIELD (09v7 T12).
 *
 * Subir cada foto es la familia MED de siempre (API-MED-01 con `CHECK_IN_PHOTO` y API-MED-02): la misma conversión a WebP
 * sin metadatos, la misma miniatura, los mismos límites y el mismo almacenamiento privado. Lo nuevo es el chequeo que las
 * agrupa por fecha y quién las ve:
 * - API-FCH-01 · `GET /me/check-in-photos` — la persona: sus chequeos, del más nuevo al más viejo, con las rutas firmadas
 *   de cada foto (15 minutos, sin caché) y con quiénes las comparte hoy.
 * - API-FCH-02 · `POST /me/check-in-photos` — la persona guarda un chequeo: una fecha y de una a tres fotos ya subidas.
 * - API-FCH-03 · `DELETE /me/check-in-photos/{checkInId}` — borra el chequeo y sus fotos (el archivo, de verdad).
 * - API-FCH-04 · `DELETE /me/check-in-photos/{checkInId}/photos/{photoId}` — borra una foto.
 * - API-FCH-05 · `GET /advisees/{adviseeId}/check-in-photos` — el profesional con el permiso propio de esa persona: los
 *   chequeos que puede comparar (fechas y poses, sin imágenes).
 * - API-FCH-06 · `GET /advisees/{adviseeId}/check-in-photos/access?photoIds=…` — las rutas firmadas de las fotos que va a
 *   mirar, cada una auditada. Una foto borrada, de un permiso retirado o que no existe: `WITHDRAWN` («foto retirada»).
 *
 * Con la función apagada (`BE_FOTOS_DE_CHEQUEO`), las seis responden el 404 de lo inexistente.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { RutaDeLecturaDeMedioSchema } from './contratos-medios';
import { FechaLocalSchema } from './contratos-nutricion';
import { ResumenDeActorSchema } from './contratos-vinculo';
import { ESTADOS_DE_LA_FOTO_REFERIDA, LIMITES_DE_FOTOS_DE_CHEQUEO as L, POSES_DE_CHEQUEO } from './fotos-de-chequeo';

export const PoseDeChequeoSchema = z.enum(POSES_DE_CHEQUEO);
export const EstadoDeLaFotoReferidaSchema = z.enum(ESTADOS_DE_LA_FOTO_REFERIDA);

// ─── API-FCH-01 · lo de la persona ──────────────────────────────────────────────────────────────────────────────────

/** Una foto propia, con sus dos rutas firmadas (API-MED-04): la grande (lo guardado, 1600 px) y la miniatura (400 px). */
export const FotoDeChequeoPropiaSchema = z.strictObject({
  photoId: IdOpaco,
  pose: PoseDeChequeoSchema,
  mediaId: IdOpaco,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  image: RutaDeLecturaDeMedioSchema,
  thumbnail: RutaDeLecturaDeMedioSchema,
});
export type FotoDeChequeoPropia = z.infer<typeof FotoDeChequeoPropiaSchema>;

export const ChequeoPropioSchema = z.strictObject({
  checkInId: IdOpaco,
  /** La fecha del chequeo, en la zona de la persona. */
  takenOn: FechaLocalSchema,
  recordedAt: Instante,
  /** Las fotos que quedan, en el orden de las poses. Un chequeo sin fotos ya no se lista. */
  photos: z.array(FotoDeChequeoPropiaSchema).min(1).max(L.fotosPorChequeo),
});
export type ChequeoPropio = z.infer<typeof ChequeoPropioSchema>;

export const MisFotosDeChequeoResponseSchema = z.strictObject({
  data: z.strictObject({
    /** El día de hoy para la API, en la zona de la persona: la fecha que la app propone. */
    today: FechaLocalSchema,
    /** Del más nuevo al más viejo, todos (revisión del PR 381: la persona tiene que poder ver y borrar los más viejos). */
    checkIns: z.array(ChequeoPropioSchema),
    /** Cuándo vencen las rutas de esta respuesta (15 minutos). */
    expiresAt: Instante,
    /** Los profesionales con los que hoy las comparte (el permiso propio, activo, con su vínculo vigente), y desde cuándo. */
    sharedWith: z.array(z.strictObject({ professional: ResumenDeActorSchema, since: Instante })),
  }),
});
export type MisFotosDeChequeoResponse = z.infer<typeof MisFotosDeChequeoResponseSchema>;

// ─── API-FCH-02 · un chequeo nuevo ──────────────────────────────────────────────────────────────────────────────────

export const GuardarChequeoRequestSchema = z.strictObject({
  /** De hoy hasta un año atrás (si no, 422 con CHECK_IN_DATE_IN_THE_FUTURE o CHECK_IN_DATE_TOO_OLD). */
  takenOn: FechaLocalSchema,
  /** De una a tres, una por pose: cada una, un medio propio, disponible, de finalidad CHECK_IN_PHOTO y sin chequeo. */
  photos: z.array(z.strictObject({ pose: PoseDeChequeoSchema, mediaId: IdOpaco })).min(1).max(L.fotosPorChequeo),
});
export type GuardarChequeoRequest = z.infer<typeof GuardarChequeoRequestSchema>;

export const ChequeoGuardadoResponseSchema = z.strictObject({ data: z.strictObject({ checkIn: ChequeoPropioSchema, expiresAt: Instante }) });
export type ChequeoGuardadoResponse = z.infer<typeof ChequeoGuardadoResponseSchema>;

// ─── API-FCH-03 y 04 · borrar ───────────────────────────────────────────────────────────────────────────────────────

export const ChequeoBorradoResponseSchema = z.strictObject({
  data: z.strictObject({
    checkInId: IdOpaco,
    /** Cuántas fotos se borraron ahora (0 si ya estaba borrado: borrar dos veces responde lo mismo). */
    deletedPhotos: z.number().int().min(0).max(L.fotosPorChequeo),
    deletedAt: Instante,
  }),
});
export type ChequeoBorradoResponse = z.infer<typeof ChequeoBorradoResponseSchema>;

export const FotoDeChequeoBorradaResponseSchema = z.strictObject({
  data: z.strictObject({
    checkInId: IdOpaco,
    photoId: IdOpaco,
    deletedAt: Instante,
    /** Si con esta foto se fue la última del chequeo, que deja de listarse. */
    checkInDeleted: z.boolean(),
  }),
});
export type FotoDeChequeoBorradaResponse = z.infer<typeof FotoDeChequeoBorradaResponseSchema>;

// ─── API-FCH-05 · lo que puede comparar el profesional ──────────────────────────────────────────────────────────────

export const ChequeosDeLaPersonaResponseSchema = z.strictObject({
  data: z.strictObject({
    /** Desde cuándo se las comparte (el permiso activo). */
    sharedSince: Instante,
    /** Del más viejo al más nuevo, con las poses que tiene cada uno. Sin imágenes: esas, con API-FCH-06. */
    checkIns: z
      .array(
        z.strictObject({
          checkInId: IdOpaco,
          takenOn: FechaLocalSchema,
          photos: z.array(z.strictObject({ photoId: IdOpaco, pose: PoseDeChequeoSchema })).min(1).max(L.fotosPorChequeo),
        }),
      )
      .max(L.chequeosPorLectura),
  }),
});
export type ChequeosDeLaPersonaResponse = z.infer<typeof ChequeosDeLaPersonaResponseSchema>;

// ─── API-FCH-06 · las fotos que va a mirar ──────────────────────────────────────────────────────────────────────────

/**
 * Revisión del PR 381: la ruta de una foto para el profesional (API-FCH-07). No es al portador: la sirve la API con la
 * sesión de ese profesional, y el token es opaco (cifrado, sin ningún identificador en claro).
 */
export const RutaDeFotoParaElProfesionalSchema = z.string().regex(/^\/advisees\/[0-9a-f-]{36}\/check-in-photos\/content\/[A-Za-z0-9_-]{1,400}$/);

export const FotoParaElProfesionalSchema = z.discriminatedUnion('status', [
  z.strictObject({
    photoId: IdOpaco,
    status: z.literal('AVAILABLE'),
    pose: PoseDeChequeoSchema,
    takenOn: FechaLocalSchema,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    image: RutaDeFotoParaElProfesionalSchema,
    thumbnail: RutaDeFotoParaElProfesionalSchema,
  }),
  /** Borrada, de un permiso retirado o inexistente: se dice «foto retirada» y no se reemplaza por otra. */
  z.strictObject({ photoId: IdOpaco, status: z.literal('WITHDRAWN') }),
]);
export type FotoParaElProfesional = z.infer<typeof FotoParaElProfesionalSchema>;

export const FotosParaElProfesionalResponseSchema = z.strictObject({
  data: z.strictObject({
    /** En el orden pedido, una por id (sin repetir). */
    photos: z.array(FotoParaElProfesionalSchema).max(L.fotosPorAcceso),
    expiresAt: Instante,
  }),
});
export type FotosParaElProfesionalResponse = z.infer<typeof FotosParaElProfesionalResponseSchema>;
