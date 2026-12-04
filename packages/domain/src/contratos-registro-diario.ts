/**
 * Contratos HTTP del registro diario de la persona (DL-209; pedido de Dirección del 2026-12-02): pasos, peso y horas de
 * sueño, cada uno optativo. La familia **API-DIA**, propia de BE: el 09 no la tiene, y no es HBT (los hábitos declarados,
 * versionados como un todo), ANT (las tomas del profesional) ni NUT (el registro de comidas). Operaciones nuevas: ninguna
 * de las que lee una APK instalada cambia (DL-152; DL-137 D-7).
 *
 * - API-DIA-01 · `GET /me/daily-log` — la persona: lo vigente de sus últimos 14 días, el «hoy» de la API y si comparte sus
 *   hábitos (con eso la app dice quién lo ve).
 * - API-DIA-02 · `PUT /me/daily-log/{date}` — la persona guarda o corrige un día: el estado completo de los tres datos, con
 *   la versión que vio. Solo se agrega: corregir es una versión nueva, y la vigente es la última.
 * - API-DIA-03 · `GET /advisees/{adviseeId}/daily-log` — el profesional: lo vigente de cada día del período, si la persona
 *   le comparte sus hábitos (la autorización de DL-165 D-9, que no se duplica) y el PDP lo deja. Si no, el 404 de lo
 *   inexistente. Solo desde que se los comparte (`visibleFrom`): lo anterior lo decide Dirección.
 *
 * Cada dato es **declarado por la persona** (SELF_REPORTED): el peso es el de su balanza, no el de una toma. Objetos
 * estrictos, como el resto de los contratos (09v7 T12).
 *
 * DL-225 (pedido de Dirección del 2026-12-04) suma, de forma aditiva, **la nota del día para sus profesionales** (`note`):
 * en API-DIA-02 es optativa y ausente no la toca; API-DIA-01 y 02 la devuelven solo a quien declara
 * `CAPACIDAD_NOTA_DEL_DIA`; API-DIA-03 la devuelve siempre (la lee el website).
 */
import { z } from 'zod';
import { Instante } from './contratos';
import { EstadoDeCompartirHabitosSchema } from './contratos-habitos-de-la-persona';
import { FechaLocalSchema } from './contratos-nutricion';
import { TokenDeVersionSchema } from './contratos-vinculo';
import { LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA, LIMITES_DEL_REGISTRO_DIARIO as L, normalizarNotaDelDia } from './registro-diario';

/** Los pasos del día: un entero de 0 a 100.000. */
export const PasosDelDiaSchema = z.number().int().min(L.pasos.minimo).max(L.pasos.maximo);
/** El peso declarado, en kg: de 20 a 400, con hasta dos decimales. No es el peso de una toma. */
export const PesoDeclaradoKgSchema = z.number().min(L.pesoKg.minimo).max(L.pesoKg.maximo).multipleOf(L.pesoKg.paso);
/** Las horas de sueño de la noche anterior: de 0 a 24, en cuartos de hora. */
export const HorasDeSuenoSchema = z.number().min(L.horasDeSueno.minimo).max(L.horasDeSueno.maximo).multipleOf(L.horasDeSueno.paso);

const DATOS_DEL_DIA = {
  /** `null`: ese día no cargó los pasos (un hueco, no cero). */
  steps: PasosDelDiaSchema.nullable(),
  weightKg: PesoDeclaradoKgSchema.nullable(),
  sleepHours: HorasDeSuenoSchema.nullable(),
};

/**
 * DL-225 · la nota del día para sus profesionales, como la guardó la API (`normalizarNotaDelDia`): con algo escrito y
 * hasta 500. Nunca `""`: sin nota es `null`.
 */
export const NotaDelDiaSchema = z.string().min(1).max(LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA);

/** Lo vigente de un día, como lo ve la persona: con el token de la versión (`expectedVersion` de API-DIA-02). */
export const DiaDelRegistroSchema = z.strictObject({
  date: FechaLocalSchema,
  version: TokenDeVersionSchema,
  ...DATOS_DEL_DIA,
  /**
   * DL-225: la nota para sus profesionales, o `null` sin nota. Llega solo a un cliente que declara `CAPACIDAD_NOTA_DEL_DIA`
   * (la APK que la muestra): la APK anterior valida esta respuesta con un objeto estricto que no la conoce, y sin la
   * capacidad recibe lo de antes.
   */
  note: NotaDelDiaSchema.nullable().optional(),
  provenance: z.literal('SELF_REPORTED'),
  /** Cuándo se guardó la versión vigente. */
  recordedAt: Instante,
});
export type DiaDelRegistro = z.infer<typeof DiaDelRegistroSchema>;

/**
 * Lo vigente de un día, como lo ve el profesional: sin la versión, porque las correcciones son de la persona. Con la nota
 * del día (DL-225), siempre: la lee el website, que se despliega con la API.
 */
export const DiaDelRegistroParaElProfesionalSchema = z.strictObject({
  date: FechaLocalSchema,
  ...DATOS_DEL_DIA,
  /** DL-225: lo que la persona le escribió ese día a sus profesionales, tal cual; `null` sin nota. */
  note: NotaDelDiaSchema.nullable(),
  provenance: z.literal('SELF_REPORTED'),
  recordedAt: Instante,
});
export type DiaDelRegistroParaElProfesional = z.infer<typeof DiaDelRegistroParaElProfesionalSchema>;

// ─── API-DIA-01 — Mis últimos días ──────────────────────────────────────────────────────────────
export const MiRegistroDiarioResponseSchema = z.strictObject({
  data: z.strictObject({
    /** El día de hoy para la API (la zona de la persona): el último de los 14. */
    today: FechaLocalSchema,
    /** Los días con una versión, de los últimos 14 (hoy incluido), del más nuevo al más viejo. */
    days: z.array(DiaDelRegistroSchema),
    /** Si hoy comparte sus hábitos, y con cuántos profesionales: lo mismo vale para lo que carga acá. */
    sharing: z.strictObject({
      status: EstadoDeCompartirHabitosSchema,
      receivingProfessionals: z.number().int().min(0),
    }),
  }),
});
export type MiRegistroDiarioResponse = z.infer<typeof MiRegistroDiarioResponseSchema>;

// ─── API-DIA-02 — Guardar o corregir un día ─────────────────────────────────────────────────────
/**
 * El estado completo del día: los tres datos, cada uno o `null` (no lo cargó, o lo quita). La app manda lo que se ve con
 * el dato cambiado (`cuerpoParaGuardarElDato`). La primera versión de un día declara al menos uno (o la nota).
 */
export const GuardarDiaDelRegistroRequestSchema = z.strictObject({
  /** La versión vigente que se vio de ese día (`null` si no tenía ninguna): una que entró en el medio no se pisa. */
  expectedVersion: TokenDeVersionSchema.nullable(),
  ...DATOS_DEL_DIA,
  /**
   * DL-225 · la nota para sus profesionales. **Ausente: no se toca** (la nota vigente pasa a la versión nueva; así una APK
   * que no la conoce no la borra). `null`, vacía o solo blancos: se borra. Un texto: la reemplaza, limpio
   * (`normalizarNotaDelDia`). Hasta 500 **ya limpia** (auditoría del 4/12: los blancos de los bordes o los `\r\n` no
   * cuentan, como en `notaDelDiaValida`); el texto crudo, hasta el doble, para no aceptar cualquier cosa.
   */
  note: z
    .string()
    .max(LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA * 2)
    .refine((t) => (normalizarNotaDelDia(t)?.length ?? 0) <= LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA, { message: `La nota llega hasta ${LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA} caracteres` })
    .nullable()
    .optional(),
});
export type GuardarDiaDelRegistroRequest = z.infer<typeof GuardarDiaDelRegistroRequestSchema>;
export const DiaDelRegistroGuardadoResponseSchema = z.strictObject({ data: DiaDelRegistroSchema });
export type DiaDelRegistroGuardadoResponse = z.infer<typeof DiaDelRegistroGuardadoResponseSchema>;

// ─── API-DIA-03 — Lo que ve el profesional ──────────────────────────────────────────────────────
export const RegistroDiarioDeLaPersonaResponseSchema = z.strictObject({
  data: z.strictObject({
    /** Desde cuándo este profesional recibe los hábitos de la persona (y con ellos, su registro diario). */
    sharedSince: Instante,
    /**
     * El primer día que ve (en `period.timeZone`): el de `sharedSince`, o el del comienzo del vínculo que hoy lo deja ver
     * si es posterior. Lo anterior no viene, aunque el período lo pida: no es un día sin dato, es antes de compartir
     * (DL-209, sobre DL-165 D-9). La pantalla lo dice: «desde el …».
     */
    visibleFrom: FechaLocalSchema,
    /** El período pedido, tal cual. */
    period: z.strictObject({ start: FechaLocalSchema, end: FechaLocalSchema, timeZone: z.string() }),
    /** Los días del período con algún dato desde `visibleFrom`, del más viejo al más nuevo: lo vigente de cada uno. */
    days: z.array(DiaDelRegistroParaElProfesionalSchema),
  }),
});
export type RegistroDiarioDeLaPersonaResponse = z.infer<typeof RegistroDiarioDeLaPersonaResponseSchema>;
