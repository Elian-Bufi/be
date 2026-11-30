/**
 * WP-SUSCRIPCIONES (DL-206) · los contratos de las suscripciones de los profesionales, una familia propia de BE (SUS):
 * - **El profesional** (SESSION, con perfil profesional): API-SUS-01 la tarifa vigente, 02 su suscripción (o el plan
 *   gratuito), 03 suscribirse (con `Idempotency-Key`; devuelve el enlace de pago), 04 sincronizar el estado con el
 *   proveedor al volver de pagar y 05 el botón de baja, de un paso.
 * - **Mercado Pago** (PUBLIC, firmado): API-SUS-06, la notificación (webhook), verificada con `x-signature`.
 * - **El pago simulado** (PUBLIC, solo sin credenciales y fuera de producción): API-SUS-07 y 08, la página que hace de
 *   Mercado Pago para aprobar o rechazar.
 * - **Administración** (SESSION_MFA): API-SUS-09 el resumen comercial, 10 y 11 las suscripciones y su detalle, 12 cancelar
 *   con fundamento interno, 13 y 14 la tarifa y 15 las cuentas por rol.
 * Nada de esto viaja a la APK ni lleva datos de salud.
 */
import { z } from 'zod';
import { IdOpaco, Instante } from './contratos';
import { ESTADOS_DE_COBRO, ESTADOS_DE_SUSCRIPCION, LIMITES_DE_LA_TARIFA, MAXIMO_DE_PERSONAS, MODALIDADES_DE_PRECIO, PERIODICIDADES, REGLAS_DE_PACK_Y_PREPAGO, type Tarifa } from './suscripciones';

export const AreaDeSuscripcionSchema = z.enum(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
export const PeriodicidadSchema = z.enum(PERIODICIDADES);
export const ModalidadDePrecioSchema = z.enum(MODALIDADES_DE_PRECIO);
export const ReglaDePackYPrepagoSchema = z.enum(REGLAS_DE_PACK_Y_PREPAGO);
export const EstadoDeSuscripcionSchema = z.enum(ESTADOS_DE_SUSCRIPCION);
export const EstadoDeCobroSchema = z.enum(ESTADOS_DE_COBRO);

/**
 * Cómo cobra este ambiente (SUS-D02, SUS-D07): `TEST`, con credenciales de prueba o con el proveedor simulado, sin dinero
 * real; `LIVE`, con las de producción. `SIMULATED`: sin credenciales de Mercado Pago, BE hace de proveedor.
 */
export const ConfiguracionDePagosSchema = z.strictObject({
  mode: z.enum(['TEST', 'LIVE']),
  provider: z.enum(['MERCADO_PAGO', 'SIMULATED']),
});
export type ConfiguracionDePagos = z.infer<typeof ConfiguracionDePagosSchema>;

const PrecioSchema = z.number().int().min(LIMITES_DE_LA_TARIFA.precioMinimo).max(LIMITES_DE_LA_TARIFA.precioMaximo);
/** Los precios de un área, en pesos enteros por persona activa por mes. */
export const PreciosDelAreaSchema = z.strictObject({ monthly: PrecioSchema, pack: PrecioSchema, prepaid: PrecioSchema });
const PreciosPorAreaSchema = z.strictObject({ NUTRICION: PreciosDelAreaSchema, ENTRENAMIENTO: PreciosDelAreaSchema, ANTROPOMETRIA: PreciosDelAreaSchema });

/** Una versión de la tarifa: todos los importes, el tamaño del bloque, el tope del plan gratuito y la regla del pack. */
export const TarifaSchema = z.strictObject({
  tariffVersionId: IdOpaco,
  version: z.number().int().positive(),
  pricesPerPerson: PreciosPorAreaSchema,
  blockSize: z.number().int().min(LIMITES_DE_LA_TARIFA.bloqueMinimo).max(LIMITES_DE_LA_TARIFA.bloqueMaximo),
  freeTierLimit: z.number().int().min(LIMITES_DE_LA_TARIFA.gratuitoMinimo).max(LIMITES_DE_LA_TARIFA.gratuitoMaximo),
  packAndPrepaidRule: ReglaDePackYPrepagoSchema,
  validFrom: Instante,
});
export type TarifaApi = z.infer<typeof TarifaSchema>;

/** La tarifa de la API, como la usa `cotizar`: la pantalla cotiza con lo mismo que la API (que igual vuelve a cotizar). */
export function tarifaDeLaApi(t: Pick<TarifaApi, 'pricesPerPerson' | 'blockSize' | 'freeTierLimit' | 'packAndPrepaidRule'>): Tarifa {
  const area = (a: 'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA') => ({ mensual: t.pricesPerPerson[a].monthly, pack: t.pricesPerPerson[a].pack, prepago: t.pricesPerPerson[a].prepaid });
  return { precios: { NUTRICION: area('NUTRICION'), ENTRENAMIENTO: area('ENTRENAMIENTO'), ANTROPOMETRIA: area('ANTROPOMETRIA') }, tamanoDelBloque: t.blockSize, topeGratuito: t.freeTierLimit, reglaPackYPrepago: t.packAndPrepaidRule };
}

// ─── API-SUS-01 ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const TarifaVigenteResponseSchema = z.strictObject({
  data: z.strictObject({ tariff: TarifaSchema, periods: z.array(z.strictObject({ period: PeriodicidadSchema, months: z.number().int().positive() })) }),
  payments: ConfiguracionDePagosSchema,
});
export type TarifaVigenteResponse = z.infer<typeof TarifaVigenteResponseSchema>;

/** Un cobro de una suscripción, como lo informó el proveedor. */
export const CobroDeSuscripcionSchema = z.strictObject({
  paymentId: IdOpaco,
  amount: z.number().int().nonnegative(),
  state: EstadoDeCobroSchema,
  /** Cuándo se cobró (o se intentó), según el proveedor; `null` si no lo dijo. */
  occurredAt: Instante.nullable(),
  registeredAt: Instante,
});
export type CobroDeSuscripcion = z.infer<typeof CobroDeSuscripcionSchema>;

/** Quién dio de baja una suscripción. */
export const QuienCancelaSchema = z.enum(['PROFESSIONAL', 'ADMINISTRATION', 'PROVIDER']);

/** Lo que se cotizó: cada área con su modalidad y su precio por persona. Queda fijo en la suscripción (SUS-D04). */
export const LineaDeLaCotizacionSchema = z.strictObject({
  scope: AreaDeSuscripcionSchema,
  modality: ModalidadDePrecioSchema,
  pricePerPerson: z.number().int().positive(),
  subtotalPerMonth: z.number().int().nonnegative(),
});

/** La suscripción como la ve su profesional. Sin el fundamento interno de una baja de Administración. */
export const SuscripcionSchema = z.strictObject({
  subscriptionId: IdOpaco,
  tariffVersionId: IdOpaco,
  scopes: z.array(AreaDeSuscripcionSchema).min(1),
  /** Las tres áreas juntas. */
  fullPack: z.boolean(),
  people: z.number().int().positive(),
  period: PeriodicidadSchema,
  monthsPerCharge: z.number().int().positive(),
  breakdown: z.array(LineaDeLaCotizacionSchema),
  pricePerPersonPerMonth: z.number().int().positive(),
  totalPerMonth: z.number().int().positive(),
  /** Lo que se cobra en cada período, en pesos enteros. */
  amountPerPeriod: z.number().int().positive(),
  currency: z.literal('ARS'),
  state: EstadoDeSuscripcionSchema,
  provider: z.enum(['MERCADO_PAGO', 'SIMULATED']),
  /** El enlace para pagar (el `init_point` de Mercado Pago, o la página simulada). Solo mientras está pendiente. */
  paymentUrl: z.string().nullable(),
  createdAt: Instante,
  activatedAt: Instante.nullable(),
  nextChargeAt: Instante.nullable(),
  cancelledAt: Instante.nullable(),
  cancelledBy: QuienCancelaSchema.nullable(),
  /**
   * SUS-D21: hasta cuándo cubre el último cobro aprobado (su fecha más los meses del período); `null` sin cobros aprobados.
   * Una baja no corta lo pagado: dada de baja, no se renueva y queda paga hasta esa fecha.
   */
  paidUntil: Instante.nullable(),
  /** Cuándo BE leyó por última vez el estado en el proveedor. */
  syncedAt: Instante.nullable(),
  version: z.number().int().positive(),
});
export type Suscripcion = z.infer<typeof SuscripcionSchema>;

/** El plan gratuito (SUS-D13): hasta `limit` personas activas, todas las áreas, sin vencimiento ni Mercado Pago. */
export const PlanGratuitoSchema = z.strictObject({
  limit: z.number().int().nonnegative(),
  /** Si el profesional está en él (no tiene una suscripción activa ni pausada). */
  current: z.boolean(),
  /** Cuántas personas activas tiene por encima del tope. No bloquea nada. */
  peopleAbove: z.number().int().nonnegative(),
});

// ─── API-SUS-02 ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const MiSuscripcionResponseSchema = z.strictObject({
  data: z.strictObject({
    /** La vigente (pendiente, activa o pausada) o, si no hay, la última; `null` si nunca se suscribió. */
    subscription: SuscripcionSchema.nullable(),
    /** Los cobros de esa suscripción, el más nuevo primero. */
    payments: z.array(CobroDeSuscripcionSchema),
    /** Las personas que acompaña hoy (REG-06-84: vínculo aceptado, consentimiento vigente y un proceso abierto). */
    activePeople: z.number().int().nonnegative(),
    freeTier: PlanGratuitoSchema,
  }),
  payments: ConfiguracionDePagosSchema,
});
export type MiSuscripcionResponse = z.infer<typeof MiSuscripcionResponseSchema>;

// ─── API-SUS-03 ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const SuscribirseRequestSchema = z.strictObject({
  /** La versión de la tarifa que se vio: si cambió, 409 VERSION_CONFLICT y la pantalla vuelve a leer. */
  tariffVersionId: IdOpaco,
  scopes: z.array(AreaDeSuscripcionSchema).min(1).max(3),
  /** De a bloques (10, 20, 30… con la semilla). */
  people: z.number().int().positive().max(MAXIMO_DE_PERSONAS),
  period: PeriodicidadSchema,
});
export type SuscribirseRequest = z.infer<typeof SuscribirseRequestSchema>;
export const SuscripcionResponseSchema = z.strictObject({ data: SuscripcionSchema });
export type SuscripcionResponse = z.infer<typeof SuscripcionResponseSchema>;

// ─── API-SUS-04 y 05 ─────────────────────────────────────────────────────────────────────────────────────────────────
/** Sin cuerpo (o vacío): sincronizar y dar de baja no piden nada. La baja no pide motivos (es de un paso). */
export const SinCuerpoRequestSchema = z.strictObject({});

// ─── API-SUS-06 · la notificación de Mercado Pago ────────────────────────────────────────────────────────────────────
/**
 * El cuerpo de una notificación (webhook) de Mercado Pago. Se acepta con campos de más: el proveedor puede sumarlos. BE
 * no confía en lo que dice: solo lo usa para saber qué recurso volver a consultar (API-SUS-06).
 */
export const NotificacionDeMercadoPagoSchema = z.looseObject({
  id: z.union([z.string().max(100), z.number()]).optional(),
  type: z.string().max(80).optional(),
  topic: z.string().max(80).optional(),
  action: z.string().max(80).optional(),
  live_mode: z.boolean().optional(),
  date_created: z.string().max(60).optional(),
  api_version: z.string().max(20).optional(),
  user_id: z.union([z.string().max(100), z.number()]).optional(),
  data: z.looseObject({ id: z.union([z.string().max(200), z.number()]).optional() }).optional(),
});
export const NotificacionRecibidaResponseSchema = z.strictObject({
  /** `RECEIVED`: se guardó y se va a procesar; `DUPLICATE`: ya estaba; `IGNORED`: no es de suscripciones. */
  data: z.strictObject({ status: z.enum(['RECEIVED', 'DUPLICATE', 'IGNORED']) }),
});

// ─── API-SUS-07 y 08 · el pago simulado ──────────────────────────────────────────────────────────────────────────────
export const PagoSimuladoResponseSchema = z.strictObject({
  data: z.strictObject({
    checkoutId: IdOpaco,
    /** Lo que vería el comprador en Mercado Pago: «BE · Pack completo · 10 personas · Mensual». */
    reason: z.string(),
    amount: z.number().int().positive(),
    monthsPerCharge: z.number().int().positive(),
    /** `PENDING`: espera la decisión; `APPROVED`: autorizada; `REJECTED`: el último intento se rechazó; `CANCELLED`: dada de baja. */
    state: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
    /** A dónde vuelve el comprador (la `back_url`). */
    returnUrl: z.string().nullable(),
  }),
});
export type PagoSimuladoResponse = z.infer<typeof PagoSimuladoResponseSchema>;
export const DecidirPagoSimuladoRequestSchema = z.strictObject({ decision: z.enum(['APPROVE', 'REJECT']) });
export type DecidirPagoSimuladoRequest = z.infer<typeof DecidirPagoSimuladoRequestSchema>;

// ─── Administración ──────────────────────────────────────────────────────────────────────────────────────────────────
const MesSchema = z.strictObject({ from: Instante, to: Instante, label: z.string() });
const CantidadYMontoSchema = z.strictObject({ count: z.number().int().nonnegative(), amount: z.number().int().nonnegative() });
const PorAreaSchema = z.strictObject({ NUTRICION: z.number().int().nonnegative(), ENTRENAMIENTO: z.number().int().nonnegative(), ANTROPOMETRIA: z.number().int().nonnegative() });

// API-SUS-09
export const ResumenComercialResponseSchema = z.strictObject({
  data: z.strictObject({
    month: MesSchema,
    activeByPlan: z.array(
      z.strictObject({
        scopes: z.array(AreaDeSuscripcionSchema).min(1),
        fullPack: z.boolean(),
        period: PeriodicidadSchema,
        count: z.number().int().positive(),
        people: z.number().int().nonnegative(),
        monthlyRecurring: z.number().int().nonnegative(),
      }),
    ),
    totals: z.strictObject({
      active: z.number().int().nonnegative(),
      paused: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      monthlyRecurringRevenue: z.number().int().nonnegative(),
      newThisMonth: z.number().int().nonnegative(),
      /** Las bajas del mes de las que llegaron a estar activas (descartar o reemplazar una pendiente no es una baja). */
      cancelledThisMonth: z.number().int().nonnegative(),
      /** SUS-D22: las que el proveedor informó activas o pausadas después de la baja. */
      toReview: z.number().int().nonnegative(),
    }),
    /** Las personas contratadas en las activas, en total y por área. */
    people: z.strictObject({ contracted: z.number().int().nonnegative(), byScope: PorAreaSchema }),
    /** Los profesionales en el plan gratuito y cuántos tienen más personas activas que su tope. */
    freeTier: z.strictObject({ limit: z.number().int().nonnegative(), professionals: z.number().int().nonnegative(), exceeding: z.number().int().nonnegative() }),
    payments: z.strictObject({ approvedThisMonth: CantidadYMontoSchema, rejectedThisMonth: CantidadYMontoSchema, pending: CantidadYMontoSchema }),
  }),
  /** Cómo cobra el ambiente; `null`: los pagos no están disponibles (producción sin credenciales, o una cuenta sin confirmar). */
  payments: ConfiguracionDePagosSchema.nullable(),
});
export type ResumenComercialResponse = z.infer<typeof ResumenComercialResponseSchema>;

// API-SUS-10
export const ConsultarSuscripcionesRequestSchema = z.strictObject({
  state: EstadoDeSuscripcionSchema.optional(),
  /** Las que cubren esa área (un pack cubre las tres). */
  scope: AreaDeSuscripcionSchema.optional(),
  /** Busca en el nombre del profesional y en su correo. Va en el cuerpo, no en la dirección. */
  text: z.string().trim().max(100).optional(),
  /** Solo las de estos profesionales (la matriz de «Cuentas y permisos» pide las de su página). */
  professionalIds: z.array(IdOpaco.max(64)).max(50).optional(),
  /** Solo las que hay que revisar (SUS-D22). */
  toReview: z.boolean().optional(),
  cursor: z.string().max(500).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});
export type ConsultarSuscripcionesRequest = z.infer<typeof ConsultarSuscripcionesRequestSchema>;

const ProfesionalDeLaSuscripcionSchema = z.strictObject({ professionalId: IdOpaco, displayName: z.string(), email: z.string().nullable() });

/**
 * La suscripción como la ve Administración: sin el enlace de pago (`paymentUrl` siempre `null`: en el simulado, el enlace es
 * la autorización del pago) y con lo que hay que revisar (SUS-D22).
 */
export const SuscripcionAdministrativaSchema = SuscripcionSchema.extend({
  professional: ProfesionalDeLaSuscripcionSchema,
  lastPayment: CobroDeSuscripcionSchema.nullable(),
  /**
   * SUS-D22: el proveedor la informó activa o pausada (`since`) aunque en BE ya estaba dada de baja; BE le volvió a pedir la
   * baja y, si la confirmó, cuándo (`cancellationConfirmedAt`). `null`: nada que revisar.
   */
  providerMismatch: z.strictObject({ since: Instante, cancellationConfirmedAt: Instante.nullable() }).nullable(),
});
export type SuscripcionAdministrativa = z.infer<typeof SuscripcionAdministrativaSchema>;
export const ListaAdministrativaDeSuscripcionesResponseSchema = z.strictObject({
  data: z.array(SuscripcionAdministrativaSchema),
  page: z.strictObject({ limit: z.number().int(), nextCursor: z.string().nullable(), hasMore: z.boolean() }),
  totals: z.strictObject({ matching: z.number().int().nonnegative() }),
});
export type ListaAdministrativaDeSuscripcionesResponse = z.infer<typeof ListaAdministrativaDeSuscripcionesResponseSchema>;

// API-SUS-11
export const EventoDelProveedorSchema = z.strictObject({
  eventId: IdOpaco,
  topic: z.string(),
  action: z.string().nullable(),
  resourceId: z.string(),
  state: z.enum(['RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED']),
  receivedAt: Instante,
  processedAt: Instante.nullable(),
});
export const DetalleDeSuscripcionResponseSchema = z.strictObject({
  data: z.strictObject({
    subscription: SuscripcionAdministrativaSchema,
    /** Quién la dio de baja y por qué (el fundamento interno solo lo ve Administración). */
    cancellation: z
      .strictObject({ by: QuienCancelaSchema, at: Instante, administratorName: z.string().nullable(), rationale: z.string().nullable() })
      .nullable(),
    payments: z.array(CobroDeSuscripcionSchema),
    events: z.array(EventoDelProveedorSchema),
    /** Las personas activas que acompaña hoy el profesional, frente a las contratadas. */
    activePeople: z.number().int().nonnegative(),
    /**
     * El id en el proveedor. En el simulado va abreviado («sim…c90»): ese id es la autorización de su página de pago, y
     * Administración no aprueba pagos ajenos. Lo mismo con el recurso de cada notificación del simulado.
     */
    providerReference: z.string(),
  }),
});
export type DetalleDeSuscripcionResponse = z.infer<typeof DetalleDeSuscripcionResponseSchema>;

// API-SUS-12
export const CancelarSuscripcionAdministrativaRequestSchema = z.strictObject({
  /** La versión que se vio: si cambió (la pagó, la dio de baja el profesional), 409 VERSION_CONFLICT. */
  expectedVersion: z.number().int().positive(),
  /** El fundamento interno, como en las demás decisiones de Administración. Lo ve solo Administración. */
  rationale: z.string().max(500),
});
export type CancelarSuscripcionAdministrativaRequest = z.infer<typeof CancelarSuscripcionAdministrativaRequestSchema>;

// API-SUS-13 y 14
export const VersionDeTarifaSchema = TarifaSchema.extend({
  /** Hasta cuándo rigió (cuando la reemplazó la siguiente); `null`, la vigente. */
  validUntil: Instante.nullable(),
  setBy: z.strictObject({ kind: z.enum(['SEED', 'ADMINISTRATION']), administratorName: z.string().nullable() }),
  rationale: z.string().nullable(),
  /** Cuántas suscripciones se cotizaron con esta versión (siguen con su monto aunque haya otra). */
  subscriptions: z.number().int().nonnegative(),
});
export const TarifasResponseSchema = z.strictObject({
  data: z.strictObject({
    current: VersionDeTarifaSchema,
    /** Todas las versiones, la vigente primero. */
    history: z.array(VersionDeTarifaSchema),
  }),
});
export type TarifasResponse = z.infer<typeof TarifasResponseSchema>;
export const FijarTarifaRequestSchema = z.strictObject({
  pricesPerPerson: PreciosPorAreaSchema,
  blockSize: z.number().int().min(LIMITES_DE_LA_TARIFA.bloqueMinimo).max(LIMITES_DE_LA_TARIFA.bloqueMaximo),
  freeTierLimit: z.number().int().min(LIMITES_DE_LA_TARIFA.gratuitoMinimo).max(LIMITES_DE_LA_TARIFA.gratuitoMaximo),
  packAndPrepaidRule: ReglaDePackYPrepagoSchema,
  /** La versión vigente que se vio: si otra consola fijó otra, 409 VERSION_CONFLICT. */
  expectedTariffVersionId: IdOpaco,
  rationale: z.string().max(500),
});
export type FijarTarifaRequest = z.infer<typeof FijarTarifaRequestSchema>;
export const TarifaFijadaResponseSchema = TarifasResponseSchema;

// API-SUS-15
export const RolDeCuentaSchema = z.enum(['PROFESSIONAL', 'PERSON', 'ADMINISTRATION']);
export const ResumenDeCuentasResponseSchema = z.strictObject({
  data: z.strictObject({
    month: MesSchema,
    roles: z.array(
      z.strictObject({
        role: RolDeCuentaSchema,
        total: z.number().int().nonnegative(),
        newThisMonth: z.number().int().nonnegative(),
        activeLast30Days: z.number().int().nonnegative(),
      }),
    ),
    /** Cuentas cerradas: no cuentan en ningún rol. */
    closedAccounts: z.number().int().nonnegative(),
  }),
});
export type ResumenDeCuentasResponse = z.infer<typeof ResumenDeCuentasResponseSchema>;
