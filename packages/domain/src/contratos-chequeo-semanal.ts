/**
 * Contratos HTTP del chequeo semanal (DL-261): la familia **API-CHS**, propia de BE. El 09 no la tiene.
 * - API-CHS-01 · `GET /advisees/{adviseeId}/weekly-check-in` — el profesional: si lo tiene encendido y sus últimas semanas.
 * - API-CHS-02 · `PUT /advisees/{adviseeId}/weekly-check-in` — el profesional: encenderlo, cambiar el día o apagarlo.
 * - API-CHS-03 · `GET /me/weekly-check-in` — la persona: el de hoy, si hay, quiénes lo leen y lo último que contó.
 * - API-CHS-04 · `POST /me/weekly-check-in/answers` — la persona: responderlo, o corregir el que todavía está abierto.
 */
import { z } from 'zod';
import { LO_QUE_MAS_COSTO, NIVELES_DEL_CHEQUEO, TOPE_DEL_MENSAJE_DEL_CHEQUEO } from './chequeo-semanal';
import { Instante } from './contratos';
import { ResumenDeActorSchema } from './contratos-vinculo';

const Fecha = z.iso.date();
export const DiaDelChequeoSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]);
const Nivel = z.enum(NIVELES_DEL_CHEQUEO);

export const LoQueContoDeSuSemanaSchema = z.strictObject({
  hunger: Nivel,
  energy: Nivel,
  rest: Nivel,
  hardest: z.enum(LO_QUE_MAS_COSTO),
  /** Sus palabras, si quiso; `null` si no escribió. */
  message: z.string().nullable(),
});
export type LoQueContoDeSuSemana = z.infer<typeof LoQueContoDeSuSemanaSchema>;

export const ChequeoRespondidoSchema = LoQueContoDeSuSemanaSchema.extend({
  answeredAt: Instante,
  /** Lo corrigió después de enviarlo. */
  corrected: z.boolean(),
});
export type ChequeoRespondido = z.infer<typeof ChequeoRespondidoSchema>;

// ─── El profesional ─────────────────────────────────────────────────────────

export const SemanaDelChequeoSchema = z.strictObject({
  date: Fecha,
  /** `null`: no lo respondió. Nunca es un cero. */
  answer: ChequeoRespondidoSchema.nullable(),
});
export type SemanaDelChequeo = z.infer<typeof SemanaDelChequeoSchema>;

export const ChequeoDeLaPersonaSchema = z.strictObject({
  status: z.enum(['OFF', 'ON']),
  /** El día elegido; apagado, el último que tuvo, o `null` si nunca se encendió. */
  weekday: DiaDelChequeoSchema.nullable(),
  /** Cuándo pregunta por próxima vez; `null` si está apagado. */
  nextDate: Fecha.nullable(),
  /** De la más vieja a la más nueva, hasta seis. */
  weeks: z.array(SemanaDelChequeoSchema),
});
export type ChequeoDeLaPersona = z.infer<typeof ChequeoDeLaPersonaSchema>;
export const ChequeoDeLaPersonaResponseSchema = z.strictObject({ data: ChequeoDeLaPersonaSchema });
export type ChequeoDeLaPersonaResponse = z.infer<typeof ChequeoDeLaPersonaResponseSchema>;

export const ConfigurarChequeoRequestSchema = z.discriminatedUnion('status', [z.strictObject({ status: z.literal('ON'), weekday: DiaDelChequeoSchema }), z.strictObject({ status: z.literal('OFF') })]);
export type ConfigurarChequeoRequest = z.infer<typeof ConfigurarChequeoRequestSchema>;

// ─── La persona ──────────────────────────────────────────────────────────

export const MiChequeoSchema = z.strictObject({
  /** El de esta semana: para responder, o ya respondido y todavía corregible. `null`: hoy no hay nada. */
  current: z
    .strictObject({
      date: Fecha,
      /** Quiénes lo van a leer (o lo leyeron). */
      professionals: z.array(ResumenDeActorSchema).min(1),
      answer: ChequeoRespondidoSchema.nullable(),
    })
    .nullable(),
  /** Lo que contó antes, de lo más nuevo a lo más viejo; cada envío, una vez. */
  history: z.array(z.strictObject({ date: Fecha, answer: ChequeoRespondidoSchema })),
});
export type MiChequeo = z.infer<typeof MiChequeoSchema>;
export const MiChequeoResponseSchema = z.strictObject({ data: MiChequeoSchema });
export type MiChequeoResponse = z.infer<typeof MiChequeoResponseSchema>;

export const ResponderChequeoRequestSchema = z.strictObject({
  /** La fecha que se vio en `current.date`: si cambió mientras tanto, 409 VERSION_CONFLICT. */
  date: Fecha,
  hunger: Nivel,
  energy: Nivel,
  rest: Nivel,
  hardest: z.enum(LO_QUE_MAS_COSTO),
  message: z.string().trim().min(1).max(TOPE_DEL_MENSAJE_DEL_CHEQUEO).nullable(),
});
export type ResponderChequeoRequest = z.infer<typeof ResponderChequeoRequestSchema>;
