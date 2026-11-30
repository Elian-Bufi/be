import {
  cotizar,
  MESES_DE_LA_PERIODICIDAD,
  type Alcance,
  type CobroDeSuscripcion,
  type Cotizacion,
  type EstadoDeCobro,
  type EstadoDeSuscripcion,
  type Periodicidad,
  type ReglaDePackYPrepago,
  type Suscripcion,
  type Tarifa,
  type TarifaApi,
} from '@be/domain';
import type {
  CobroDeSuscripcion as FilaDeCobro,
  EstadoDeCobro as EstadoDeCobroEnLaBase,
  EstadoDeNotificacionDePagos,
  EstadoDeSuscripcion as EstadoEnLaBase,
  PeriodicidadDeCobro,
  ProveedorDePagos,
  QuienCancelaLaSuscripcion,
  ReglaDePackYPrepago as ReglaEnLaBase,
  SuscripcionProfesional,
  TarifaDeSuscripcion,
} from '@prisma/client';

/**
 * WP-SUSCRIPCIONES (DL-206) · de la base a la API y vuelta. La base nombra en castellano (06, CONV-06-01); la API, como el
 * resto de las familias nuevas, con los tokens del contrato.
 */

export const PERIODICIDAD_EN_LA_BASE: Readonly<Record<Periodicidad, PeriodicidadDeCobro>> = { MONTHLY: 'MENSUAL', QUARTERLY: 'TRIMESTRAL', SEMIANNUAL: 'SEMESTRAL', YEARLY: 'ANUAL' };
export const PERIODICIDAD_EN_LA_API: Readonly<Record<PeriodicidadDeCobro, Periodicidad>> = { MENSUAL: 'MONTHLY', TRIMESTRAL: 'QUARTERLY', SEMESTRAL: 'SEMIANNUAL', ANUAL: 'YEARLY' };
export const REGLA_EN_LA_BASE: Readonly<Record<ReglaDePackYPrepago, ReglaEnLaBase>> = { LOWER: 'EL_MENOR', STACK: 'SE_SUMAN' };
export const REGLA_EN_LA_API: Readonly<Record<ReglaEnLaBase, ReglaDePackYPrepago>> = { EL_MENOR: 'LOWER', SE_SUMAN: 'STACK' };
export const ESTADO_EN_LA_BASE: Readonly<Record<EstadoDeSuscripcion, EstadoEnLaBase>> = { PENDING: 'PENDIENTE', ACTIVE: 'ACTIVA', PAUSED: 'PAUSADA', CANCELLED: 'CANCELADA', EXPIRED: 'VENCIDA' };
export const ESTADO_EN_LA_API: Readonly<Record<EstadoEnLaBase, EstadoDeSuscripcion>> = { PENDIENTE: 'PENDING', ACTIVA: 'ACTIVE', PAUSADA: 'PAUSED', CANCELADA: 'CANCELLED', VENCIDA: 'EXPIRED' };
export const COBRO_EN_LA_BASE: Readonly<Record<EstadoDeCobro, EstadoDeCobroEnLaBase>> = { APPROVED: 'APROBADO', PENDING: 'PENDIENTE', REJECTED: 'RECHAZADO', REFUNDED: 'DEVUELTO' };
export const COBRO_EN_LA_API: Readonly<Record<EstadoDeCobroEnLaBase, EstadoDeCobro>> = { APROBADO: 'APPROVED', PENDIENTE: 'PENDING', RECHAZADO: 'REJECTED', DEVUELTO: 'REFUNDED' };
export const PROVEEDOR_EN_LA_API: Readonly<Record<ProveedorDePagos, 'MERCADO_PAGO' | 'SIMULATED'>> = { MERCADO_PAGO: 'MERCADO_PAGO', SIMULADO: 'SIMULATED' };
export const QUIEN_EN_LA_API: Readonly<Record<QuienCancelaLaSuscripcion, 'PROFESSIONAL' | 'ADMINISTRATION' | 'PROVIDER'>> = { PROFESIONAL: 'PROFESSIONAL', ADMINISTRACION: 'ADMINISTRATION', PROVEEDOR: 'PROVIDER' };
export const NOTIFICACION_EN_LA_API: Readonly<Record<EstadoDeNotificacionDePagos, 'RECEIVED' | 'PROCESSED' | 'IGNORED' | 'FAILED'>> = { RECIBIDA: 'RECEIVED', PROCESADA: 'PROCESSED', IGNORADA: 'IGNORED', FALLIDA: 'FAILED' };

/** La tarifa de una fila, como la usa el dominio para cotizar. */
export function tarifaDeLaFila(f: TarifaDeSuscripcion): Tarifa {
  return {
    precios: {
      NUTRICION: { mensual: f.nutricionMensual, pack: f.nutricionPack, prepago: f.nutricionPrepago },
      ENTRENAMIENTO: { mensual: f.entrenamientoMensual, pack: f.entrenamientoPack, prepago: f.entrenamientoPrepago },
      ANTROPOMETRIA: { mensual: f.antropometriaMensual, pack: f.antropometriaPack, prepago: f.antropometriaPrepago },
    },
    tamanoDelBloque: f.tamanoDelBloque,
    topeGratuito: f.topeGratuito,
    reglaPackYPrepago: REGLA_EN_LA_API[f.reglaPackYPrepago],
  };
}

/** Las columnas de una tarifa para guardarla. */
export function columnasDeLaTarifa(t: Tarifa) {
  return {
    nutricionMensual: t.precios.NUTRICION.mensual,
    nutricionPack: t.precios.NUTRICION.pack,
    nutricionPrepago: t.precios.NUTRICION.prepago,
    entrenamientoMensual: t.precios.ENTRENAMIENTO.mensual,
    entrenamientoPack: t.precios.ENTRENAMIENTO.pack,
    entrenamientoPrepago: t.precios.ENTRENAMIENTO.prepago,
    antropometriaMensual: t.precios.ANTROPOMETRIA.mensual,
    antropometriaPack: t.precios.ANTROPOMETRIA.pack,
    antropometriaPrepago: t.precios.ANTROPOMETRIA.prepago,
    tamanoDelBloque: t.tamanoDelBloque,
    topeGratuito: t.topeGratuito,
    reglaPackYPrepago: REGLA_EN_LA_BASE[t.reglaPackYPrepago],
  };
}

export function tarifaApi(f: TarifaDeSuscripcion): TarifaApi {
  const t = tarifaDeLaFila(f);
  const area = (a: Alcance) => ({ monthly: t.precios[a].mensual, pack: t.precios[a].pack, prepaid: t.precios[a].prepago });
  return {
    tariffVersionId: f.id,
    version: f.version,
    pricesPerPerson: { NUTRICION: area('NUTRICION'), ENTRENAMIENTO: area('ENTRENAMIENTO'), ANTROPOMETRIA: area('ANTROPOMETRIA') },
    blockSize: t.tamanoDelBloque,
    freeTierLimit: t.topeGratuito,
    packAndPrepaidRule: t.reglaPackYPrepago,
    validFrom: f.vigenteDesde.toISOString(),
  };
}

/** La tarifa del cuerpo de API-SUS-14, como la usa el dominio. */
export function tarifaDelPedido(p: { readonly pricesPerPerson: Record<Alcance, { monthly: number; pack: number; prepaid: number }>; readonly blockSize: number; readonly freeTierLimit: number; readonly packAndPrepaidRule: ReglaDePackYPrepago }): Tarifa {
  const area = (a: Alcance) => ({ mensual: p.pricesPerPerson[a].monthly, pack: p.pricesPerPerson[a].pack, prepago: p.pricesPerPerson[a].prepaid });
  return { precios: { NUTRICION: area('NUTRICION'), ENTRENAMIENTO: area('ENTRENAMIENTO'), ANTROPOMETRIA: area('ANTROPOMETRIA') }, tamanoDelBloque: p.blockSize, topeGratuito: p.freeTierLimit, reglaPackYPrepago: p.packAndPrepaidRule };
}

/** El desglose de una cotización, como se guarda (y se devuelve: `breakdown`). */
export function desgloseDe(c: Cotizacion) {
  return c.porArea.map((l) => ({ scope: l.area, modality: l.modalidad, pricePerPerson: l.precioPorPersona, subtotalPerMonth: l.subtotalPorMes }));
}

type Linea = Suscripcion['breakdown'][number];

/** El desglose guardado; si una fila vieja no lo tuviera bien, se vuelve a cotizar con su tarifa (nunca se inventa). */
function desgloseGuardado(s: SuscripcionProfesional, tarifa: TarifaDeSuscripcion | null): Linea[] {
  if (Array.isArray(s.desglose)) return s.desglose as unknown as Linea[];
  if (!tarifa) return [];
  const r = cotizar(tarifaDeLaFila(tarifa), { areas: s.areas, personas: s.personas, periodicidad: PERIODICIDAD_EN_LA_API[s.periodicidad] });
  return r.ok ? desgloseDe(r.cotizacion) : [];
}

/** La suscripción como la ve su profesional. */
export function suscripcionApi(s: SuscripcionProfesional, tarifa: TarifaDeSuscripcion | null = null): Suscripcion {
  const breakdown = desgloseGuardado(s, tarifa);
  const porPersona = breakdown.reduce((t, l) => t + l.pricePerPerson, 0);
  const meses = s.mesesPorCobro || MESES_DE_LA_PERIODICIDAD[PERIODICIDAD_EN_LA_API[s.periodicidad]];
  return {
    subscriptionId: s.id,
    tariffVersionId: s.tarifaId,
    scopes: [...s.areas],
    fullPack: s.areas.length === 3,
    people: s.personas,
    period: PERIODICIDAD_EN_LA_API[s.periodicidad],
    monthsPerCharge: meses,
    breakdown,
    pricePerPersonPerMonth: Math.max(1, porPersona),
    totalPerMonth: Math.max(1, Math.round(s.montoPorPeriodo / meses)),
    amountPerPeriod: s.montoPorPeriodo,
    currency: 'ARS',
    state: ESTADO_EN_LA_API[s.estado],
    provider: PROVEEDOR_EN_LA_API[s.proveedor],
    paymentUrl: s.estado === 'PENDIENTE' ? s.enlaceDePago : null,
    createdAt: s.momentoDeRegistro.toISOString(),
    activatedAt: s.momentoDeActivacion?.toISOString() ?? null,
    nextChargeAt: s.estado === 'ACTIVA' ? (s.proximoCobro?.toISOString() ?? null) : null,
    cancelledAt: s.momentoDeCancelacion?.toISOString() ?? null,
    cancelledBy: s.canceladaPor ? QUIEN_EN_LA_API[s.canceladaPor] : null,
    paidUntil: s.pagadaHasta?.toISOString() ?? null,
    syncedAt: s.momentoDeSincronizacion?.toISOString() ?? null,
    version: s.version,
  };
}

/**
 * B1 · la referencia en el proveedor, como la ve Administración: la de Mercado Pago, entera; la del simulado, abreviada
 * («sim…c90»), porque ese id es la autorización de su página de pago y Administración no aprueba pagos ajenos.
 */
export function referenciaParaAdministracion(proveedor: ProveedorDePagos, id: string): string {
  return proveedor === 'SIMULADO' && id.length > 8 ? `${id.slice(0, 3)}…${id.slice(-4)}` : id;
}

export function cobroApi(c: FilaDeCobro): CobroDeSuscripcion {
  return { paymentId: c.id, amount: c.monto, state: COBRO_EN_LA_API[c.estado], occurredAt: c.momentoDelCobro?.toISOString() ?? null, registeredAt: c.momentoDeRegistro.toISOString() };
}
