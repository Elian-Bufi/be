/**
 * WP-SUSCRIPCIONES (DL-206) · lo comercial de BE en el dominio, sin red ni base: la tarifa (el precio por persona activa,
 * por área y por mes), la cotización de una suscripción, el plan gratuito, la máquina de estados, cómo se lee lo que dice
 * Mercado Pago y el resumen comercial de Administración.
 *
 * El modelo de precios (Dirección, 2026-11-30, segunda versión):
 * - **Por persona activa, por área y por mes**, vendido en **bloques** de personas (10, 20, 30…). El total es personas ×
 *   la suma de los precios por persona de las áreas elegidas.
 * - **Tres modalidades de precio por área:** mensual, **pack completo** (las tres áreas juntas, por mes) y **prepago** (más
 *   de un mes: cada 3, 6 o 12 meses, cobrado en cada período). Por ahora el prepago no se suma con el descuento del pack:
 *   rige el menor (SUS-D12, una regla de la tarifa, a confirmar).
 * - **Plan gratuito:** hasta 3 personas activas, todas las áreas, sin vencimiento y sin Mercado Pago. Es el estado de todo
 *   profesional sin una suscripción activa o pausada. Pasarse **no bloquea nada**: Administración lo ve (SUS-D01).
 * - **Una tarifa es una versión:** Administración fija otra (todos los importes, el bloque y el tope del gratuito) y la
 *   suscripción sigue con el monto que cotizó (SUS-D04).
 * Quién paga: el profesional (03 §2). La persona no paga nada (03 §15). El plan no concede ni retira habilitaciones, no toca
 * la capacidad de B-05 ni ningún permiso (SUS-D01): este archivo no importa nada de la autorización.
 */
import { ALCANCES, ETIQUETA_DE_ALCANCE, type Alcance } from './alcance';

// ─── La tarifa ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Los precios de un área, en pesos enteros por persona activa por mes. */
export interface PreciosDelArea {
  readonly mensual: number;
  /** Con el pack completo (las tres áreas), por mes. */
  readonly pack: number;
  /** Pagando más de un mes por adelantado (cada 3, 6 o 12 meses). */
  readonly prepago: number;
}

/**
 * Cómo se combinan el pack y el prepago cuando se dan los dos (SUS-D12, a confirmar con Dirección):
 * - `LOWER`: no se suman; rige el menor de los dos precios (hoy, el prepago: 3.000 y 2.000 son el piso).
 * - `STACK`: se suman; al prepago se le resta el descuento del pack (mensual − pack), con un piso de $ 1.
 */
export const REGLAS_DE_PACK_Y_PREPAGO = ['LOWER', 'STACK'] as const;
export type ReglaDePackYPrepago = (typeof REGLAS_DE_PACK_Y_PREPAGO)[number];

export interface Tarifa {
  readonly precios: Readonly<Record<Alcance, PreciosDelArea>>;
  /** De a cuántas personas se contrata (10: se elige 10, 20, 30…). */
  readonly tamanoDelBloque: number;
  /** Cuántas personas activas cubre el plan gratuito. */
  readonly topeGratuito: number;
  readonly reglaPackYPrepago: ReglaDePackYPrepago;
}

/**
 * La tarifa de la semilla (Dirección, 2026-11-30). Es la única definición: la
 * migración `20261130120000_suscripciones` siembra exactamente esto y la prueba de integración lo compara.
 */
export const TARIFA_DE_LA_SEMILLA: Tarifa = {
  precios: {
    NUTRICION: { mensual: 4_000, pack: 3_500, prepago: 3_000 },
    ENTRENAMIENTO: { mensual: 4_000, pack: 3_500, prepago: 3_000 },
    ANTROPOMETRIA: { mensual: 3_000, pack: 3_000, prepago: 2_000 },
  },
  tamanoDelBloque: 10,
  topeGratuito: 3,
  reglaPackYPrepago: 'LOWER',
};

/** Lo que Administración puede fijar (SUS-D05): pesos enteros por persona, un bloque y un tope del gratuito razonables. */
export const LIMITES_DE_LA_TARIFA = {
  precioMinimo: 1,
  precioMaximo: 1_000_000,
  bloqueMinimo: 1,
  bloqueMaximo: 100,
  gratuitoMinimo: 0,
  gratuitoMaximo: 100,
} as const;

export const ETIQUETA_DE_LA_REGLA: Readonly<Record<ReglaDePackYPrepago, string>> = {
  LOWER: 'El pack y el prepago no se suman: rige el menor',
  STACK: 'El pack y el prepago se suman: al prepago se le resta el descuento del pack',
};

/** Las áreas que se contratan, en el orden del catálogo. */
export const AREAS_DE_SUSCRIPCION: readonly Alcance[] = ALCANCES;

/**
 * Cada área, con su nombre de siempre. Antropometría va sola: la importación de la bioimpedancia todavía no existe y la
 * pantalla no la promete (Dirección la pidió como un trabajo aparte).
 */
export const ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION: Readonly<Record<Alcance, string>> = {
  NUTRICION: ETIQUETA_DE_ALCANCE.NUTRICION,
  ENTRENAMIENTO: ETIQUETA_DE_ALCANCE.ENTRENAMIENTO,
  ANTROPOMETRIA: ETIQUETA_DE_ALCANCE.ANTROPOMETRIA,
};

// ─── La periodicidad ─────────────────────────────────────────────────────────────────────────────────────────────────

export const PERIODICIDADES = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'YEARLY'] as const;
export type Periodicidad = (typeof PERIODICIDADES)[number];

/** Cada cuántos meses se cobra. Es lo que va en `auto_recurring.frequency` de Mercado Pago, con `frequency_type: months`. */
export const MESES_DE_LA_PERIODICIDAD: Readonly<Record<Periodicidad, number>> = { MONTHLY: 1, QUARTERLY: 3, SEMIANNUAL: 6, YEARLY: 12 };

export const ETIQUETA_DE_LA_PERIODICIDAD: Readonly<Record<Periodicidad, string>> = {
  MONTHLY: 'Mensual',
  QUARTERLY: 'Cada 3 meses',
  SEMIANNUAL: 'Cada 6 meses',
  YEARLY: 'Cada 12 meses',
};

// ─── La cotización ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Qué precio rige para un área: mensual, pack, prepago o, con la regla `STACK`, el prepago con el descuento del pack. */
export const MODALIDADES_DE_PRECIO = ['MONTHLY', 'PACK', 'PREPAID', 'PACK_AND_PREPAID'] as const;
export type ModalidadDePrecio = (typeof MODALIDADES_DE_PRECIO)[number];

export const ETIQUETA_DE_LA_MODALIDAD: Readonly<Record<ModalidadDePrecio, string>> = {
  MONTHLY: 'mensual',
  PACK: 'pack completo',
  PREPAID: 'prepago',
  PACK_AND_PREPAID: 'pack completo y prepago',
};

/** El techo de lo que se cotiza: más personas o un monto mayor por período no es un pedido real. */
export const MAXIMO_DE_PERSONAS = 10_000;
export const MONTO_MAXIMO_POR_PERIODO = 100_000_000;

export interface LineaDeLaCotizacion {
  readonly area: Alcance;
  readonly modalidad: ModalidadDePrecio;
  readonly precioPorPersona: number;
  /** personas × precio por persona, por mes. */
  readonly subtotalPorMes: number;
}

export interface Cotizacion {
  /** En el orden del catálogo, sin repetidas. */
  readonly areas: readonly Alcance[];
  /** Las tres áreas juntas. */
  readonly esPack: boolean;
  readonly personas: number;
  readonly periodicidad: Periodicidad;
  readonly meses: number;
  readonly porArea: readonly LineaDeLaCotizacion[];
  /** La suma de los precios por persona de las áreas, por mes. */
  readonly precioPorPersonaPorMes: number;
  readonly totalPorMes: number;
  /** Lo que se cobra en cada período: meses × total por mes. */
  readonly totalPorPeriodo: number;
}

export type ProblemaDeCotizacion = 'SIN_AREAS' | 'AREA_DESCONOCIDA' | 'AREA_REPETIDA' | 'PERSONAS_FUERA_DEL_BLOQUE' | 'DEMASIADAS_PERSONAS' | 'MONTO_DEMASIADO_ALTO';

/** El precio de un área según si es pack y si es prepago, con la regla de la tarifa. */
export function precioDelArea(tarifa: Tarifa, area: Alcance, esPack: boolean, meses: number): { readonly modalidad: ModalidadDePrecio; readonly precio: number } {
  const p = tarifa.precios[area];
  const prepago = meses > 1;
  if (prepago && esPack) {
    if (tarifa.reglaPackYPrepago === 'STACK') return { modalidad: 'PACK_AND_PREPAID', precio: Math.max(1, p.prepago - Math.max(0, p.mensual - p.pack)) };
    return p.prepago <= p.pack ? { modalidad: 'PREPAID', precio: p.prepago } : { modalidad: 'PACK', precio: p.pack };
  }
  if (prepago) return { modalidad: 'PREPAID', precio: p.prepago };
  if (esPack) return { modalidad: 'PACK', precio: p.pack };
  return { modalidad: 'MONTHLY', precio: p.mensual };
}

/**
 * La cotización de un pedido con una tarifa: la usan la pantalla (para mostrar el total con su desglose) y la API (que
 * nunca le cree al monto del cliente: lo vuelve a calcular). Las personas van de a bloques.
 */
export function cotizar(
  tarifa: Tarifa,
  pedido: { readonly areas: readonly string[]; readonly personas: number; readonly periodicidad: Periodicidad },
): { readonly ok: true; readonly cotizacion: Cotizacion } | { readonly ok: false; readonly problemas: readonly ProblemaDeCotizacion[] } {
  const problemas: ProblemaDeCotizacion[] = [];
  if (pedido.areas.length === 0) problemas.push('SIN_AREAS');
  if (pedido.areas.some((a) => !(ALCANCES as readonly string[]).includes(a))) problemas.push('AREA_DESCONOCIDA');
  if (new Set(pedido.areas).size !== pedido.areas.length) problemas.push('AREA_REPETIDA');
  if (!Number.isInteger(pedido.personas) || pedido.personas < tarifa.tamanoDelBloque || pedido.personas % tarifa.tamanoDelBloque !== 0) problemas.push('PERSONAS_FUERA_DEL_BLOQUE');
  else if (pedido.personas > MAXIMO_DE_PERSONAS) problemas.push('DEMASIADAS_PERSONAS');
  if (problemas.length > 0) return { ok: false, problemas };
  const areas = ALCANCES.filter((a) => pedido.areas.includes(a));
  const esPack = areas.length === ALCANCES.length;
  const meses = MESES_DE_LA_PERIODICIDAD[pedido.periodicidad];
  const porArea = areas.map((area) => {
    const { modalidad, precio } = precioDelArea(tarifa, area, esPack, meses);
    return { area, modalidad, precioPorPersona: precio, subtotalPorMes: precio * pedido.personas };
  });
  const precioPorPersonaPorMes = porArea.reduce((t, l) => t + l.precioPorPersona, 0);
  const totalPorMes = precioPorPersonaPorMes * pedido.personas;
  const totalPorPeriodo = totalPorMes * meses;
  if (totalPorPeriodo > MONTO_MAXIMO_POR_PERIODO) return { ok: false, problemas: ['MONTO_DEMASIADO_ALTO'] };
  return { ok: true, cotizacion: { areas, esPack, personas: pedido.personas, periodicidad: pedido.periodicidad, meses, porArea, precioPorPersonaPorMes, totalPorMes, totalPorPeriodo } };
}

/** Las personas que alcanzan para tantas activas, de a bloques (como mínimo, un bloque). */
export function personasQueAlcanzan(personasActivas: number, tamanoDelBloque: number): number {
  return Math.max(tamanoDelBloque, Math.ceil(Math.max(0, personasActivas) / tamanoDelBloque) * tamanoDelBloque);
}

/** Cuántas personas activas quedan por encima de lo contratado (o del tope del gratuito). No traba nada (SUS-D01). */
export function personasPorEncima(contratadas: number, personasActivas: number): number {
  return Math.max(0, personasActivas - contratadas);
}

/** Lo que vale por mes un monto cobrado cada tantos meses, sin redondear (SUS-D11). */
export function montoMensualizado(montoPorPeriodo: number, meses: number): number {
  return montoPorPeriodo / Math.max(1, meses);
}

/** «$ 14.900»: pesos enteros con el punto de los miles, como se escriben en Argentina. Sin `Intl`: igual en todos lados. */
export function pesos(monto: number): string {
  const entero = Math.round(monto);
  const signo = entero < 0 ? '−' : '';
  return `${signo}$ ${String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** Los problemas de una tarifa que Administración quiere fijar (con su campo), o ninguno. */
export function problemasDeLaTarifa(t: Tarifa): readonly { readonly codigo: string; readonly campo: string }[] {
  const L = LIMITES_DE_LA_TARIFA;
  const fuera = (n: number, min: number, max: number) => !Number.isInteger(n) || n < min || n > max;
  const problemas: { codigo: string; campo: string }[] = [];
  for (const area of ALCANCES) {
    for (const modalidad of ['mensual', 'pack', 'prepago'] as const) {
      if (fuera(t.precios[area][modalidad], L.precioMinimo, L.precioMaximo)) problemas.push({ codigo: 'PRICE_OUT_OF_RANGE', campo: `${area}.${modalidad}` });
    }
  }
  // El pack y el prepago son descuentos: en cada área, ninguno pasa del mensual (la base lo exige igual).
  for (const area of ALCANCES) {
    const p = t.precios[area];
    if (p.pack > p.mensual) problemas.push({ codigo: 'PACK_ABOVE_MONTHLY', campo: `${area}.pack` });
    if (p.prepago > p.mensual) problemas.push({ codigo: 'PREPAID_ABOVE_MONTHLY', campo: `${area}.prepago` });
  }
  if (fuera(t.tamanoDelBloque, L.bloqueMinimo, L.bloqueMaximo)) problemas.push({ codigo: 'BLOCK_SIZE_OUT_OF_RANGE', campo: 'blockSize' });
  if (fuera(t.topeGratuito, L.gratuitoMinimo, L.gratuitoMaximo)) problemas.push({ codigo: 'FREE_TIER_OUT_OF_RANGE', campo: 'freeTierLimit' });
  return problemas;
}

/** Si dos tarifas dicen lo mismo (fijar la misma otra vez no es una versión nueva). */
export function mismaTarifa(a: Tarifa, b: Tarifa): boolean {
  return (
    a.tamanoDelBloque === b.tamanoDelBloque &&
    a.topeGratuito === b.topeGratuito &&
    a.reglaPackYPrepago === b.reglaPackYPrepago &&
    ALCANCES.every((x) => a.precios[x].mensual === b.precios[x].mensual && a.precios[x].pack === b.precios[x].pack && a.precios[x].prepago === b.precios[x].prepago)
  );
}

// ─── La suscripción ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * - `PENDING`: creada, esperando el primer pago (el enlace de Mercado Pago está abierto).
 * - `ACTIVE`: Mercado Pago la autorizó; cobra en cada período.
 * - `PAUSED`: pausada en Mercado Pago; no cobra.
 * - `CANCELLED`: dada de baja, por el profesional, por Administración o por Mercado Pago. Terminal.
 * - `EXPIRED`: terminó sin baja (Mercado Pago la dio por terminada). Terminal.
 * Sin una activa o pausada, el profesional está en el plan gratuito (SUS-D13).
 */
export const ESTADOS_DE_SUSCRIPCION = ['PENDING', 'ACTIVE', 'PAUSED', 'CANCELLED', 'EXPIRED'] as const;
export type EstadoDeSuscripcion = (typeof ESTADOS_DE_SUSCRIPCION)[number];

/** Las que todavía cuentan: un profesional tiene a lo sumo una (índice parcial en la base). */
export const ESTADOS_VIGENTES_DE_SUSCRIPCION: readonly EstadoDeSuscripcion[] = ['PENDING', 'ACTIVE', 'PAUSED'];

/** La lista blanca de transiciones; la base la exige igual (trigger de `suscripcion_profesional`). */
export const TRANSICIONES_DE_SUSCRIPCION: Readonly<Record<EstadoDeSuscripcion, readonly EstadoDeSuscripcion[]>> = {
  PENDING: ['ACTIVE', 'PAUSED', 'CANCELLED', 'EXPIRED'],
  ACTIVE: ['PAUSED', 'CANCELLED', 'EXPIRED'],
  PAUSED: ['ACTIVE', 'CANCELLED', 'EXPIRED'],
  CANCELLED: [],
  EXPIRED: [],
};

export function transicionDeSuscripcionPermitida(de: EstadoDeSuscripcion, a: EstadoDeSuscripcion): boolean {
  return TRANSICIONES_DE_SUSCRIPCION[de].includes(a);
}

export const esVigente = (estado: EstadoDeSuscripcion): boolean => ESTADOS_VIGENTES_DE_SUSCRIPCION.includes(estado);

/**
 * SUS-D13: el plan gratuito es de quien no tiene una suscripción activa ni pausada (una pendiente todavía no se pagó).
 * SUS-D21: tampoco mientras dure lo que ya pagó una suscripción dada de baja (`pagadaHasta`, todavía por delante).
 */
export function estaEnElPlanGratuito(estadoDeLaVigente: EstadoDeSuscripcion | null, pagadaHasta: Date | null = null, ahora: Date = new Date()): boolean {
  if (estadoDeLaVigente === 'ACTIVE' || estadoDeLaVigente === 'PAUSED') return false;
  return !(pagadaHasta !== null && pagadaHasta > ahora);
}

/** El mismo día, tantos meses después (el 31 que no existe, el último del mes), en UTC. */
export function sumarMeses(fecha: Date, meses: number): Date {
  const d = new Date(fecha.getTime());
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d;
}

/**
 * SUS-D21: hasta cuándo cubre un cobro aprobado: su fecha más los meses de su período. Una baja no corta lo pagado: la
 * suscripción no se renueva, y la pantalla y Comercial dicen hasta cuándo quedó paga.
 */
export function pagadaHastaDe(fechaDelCobro: Date, mesesPorCobro: number): Date {
  return sumarMeses(fechaDelCobro, Math.max(1, mesesPorCobro));
}

/**
 * El estado de un `preapproval` de Mercado Pago, en el de BE. La documentación nombra `pending`, `authorized`, `paused` y
 * la baja como `cancelled` o `canceled` (según la página): se aceptan las dos. `finished` y `expired` no figuran en la
 * referencia pública; se leen como vencida por las dudas (supuesto del paquete). Otro valor, `null`: no se interpreta.
 */
export function estadoDeSuscripcionDelProveedor(status: unknown): EstadoDeSuscripcion | null {
  switch (typeof status === 'string' ? status.trim().toLowerCase() : null) {
    case 'pending':
      return 'PENDING';
    case 'authorized':
      return 'ACTIVE';
    case 'paused':
      return 'PAUSED';
    case 'cancelled':
    case 'canceled':
      return 'CANCELLED';
    case 'finished':
    case 'expired':
      return 'EXPIRED';
    default:
      return null;
  }
}

/**
 * Lo que hace BE con el estado que informa el proveedor, desde el que tiene: aplicarlo, nada (es el mismo o no se
 * entiende) o ignorarlo (no es una transición permitida: una notificación vieja que llega tarde no revive una baja).
 */
export function cambioDesdeElProveedor(actual: EstadoDeSuscripcion, informado: EstadoDeSuscripcion | null): 'APLICAR' | 'IGUAL' | 'IGNORAR' {
  if (informado === null || informado === actual) return 'IGUAL';
  return transicionDeSuscripcionPermitida(actual, informado) ? 'APLICAR' : 'IGNORAR';
}

// ─── Los cobros ──────────────────────────────────────────────────────────────────────────────────────────────────────

export const ESTADOS_DE_COBRO = ['APPROVED', 'PENDING', 'REJECTED', 'REFUNDED'] as const;
export type EstadoDeCobro = (typeof ESTADOS_DE_COBRO)[number];

/**
 * El estado de un cobro de la suscripción (`authorized_payment` de Mercado Pago): manda el del pago (`payment.status`) si
 * vino; si no, el de la cuota (`status`: `scheduled`, `processed`, `recycling`, `cancelled`). Lo que no se entiende queda
 * pendiente: nunca se da por cobrado algo que no se sabe.
 */
export function estadoDeCobroDelProveedor(estadoDelPago: unknown, estadoDeLaCuota: unknown): EstadoDeCobro {
  const pago = typeof estadoDelPago === 'string' ? estadoDelPago.trim().toLowerCase() : '';
  if (pago === 'approved' || pago === 'authorized') return 'APPROVED';
  if (pago === 'rejected' || pago === 'cancelled' || pago === 'canceled') return 'REJECTED';
  if (pago === 'refunded' || pago === 'charged_back') return 'REFUNDED';
  if (pago !== '') return 'PENDING';
  const cuota = typeof estadoDeLaCuota === 'string' ? estadoDeLaCuota.trim().toLowerCase() : '';
  if (cuota === 'cancelled' || cuota === 'canceled') return 'REJECTED';
  return 'PENDING';
}

// ─── El resumen comercial de Administración ──────────────────────────────────────────────────────────────────────────

export interface SuscripcionParaElResumen {
  readonly estado: EstadoDeSuscripcion;
  readonly areas: readonly Alcance[];
  readonly personas: number;
  readonly periodicidad: Periodicidad;
  readonly montoPorPeriodo: number;
  readonly activadaEn: Date | null;
  readonly canceladaEn: Date | null;
  /** SUS-D22: el proveedor la informó activa o pausada después de la baja; Administración la revisa. */
  readonly paraRevisar?: boolean;
}

export interface CobroParaElResumen {
  readonly estado: EstadoDeCobro;
  readonly monto: number;
  /** Cuándo se cobró (o se intentó); sin fecha, cuándo lo registró BE. */
  readonly fecha: Date;
}

export interface ResumenComercial {
  /** Las activas agrupadas por lo que cubren y su periodicidad. */
  readonly activasPorPlan: readonly {
    readonly areas: readonly Alcance[];
    readonly esPack: boolean;
    readonly periodicidad: Periodicidad;
    readonly cantidad: number;
    readonly personas: number;
    readonly mensualizado: number;
  }[];
  readonly totales: {
    readonly activas: number;
    readonly pausadas: number;
    readonly pendientes: number;
    /** El ingreso mensual recurrente: lo que cobran por mes las activas, con el prepago mensualizado, redondeado al peso. */
    readonly ingresoMensualRecurrente: number;
    readonly altasDelMes: number;
    /** Las bajas de las que llegaron a estar activas: descartar o reemplazar una pendiente no es una baja. */
    readonly bajasDelMes: number;
    /** SUS-D22: las que el proveedor informó activas o pausadas después de la baja. */
    readonly paraRevisar: number;
  };
  /** Las personas contratadas en las activas, en total y por área (una suscripción de pack suma en las tres). */
  readonly personas: { readonly contratadas: number; readonly porArea: Readonly<Record<Alcance, number>> };
  readonly cobros: {
    readonly aprobadosDelMes: { readonly cantidad: number; readonly monto: number };
    readonly rechazadosDelMes: { readonly cantidad: number; readonly monto: number };
    /** Los que siguen pendientes, de cualquier mes. */
    readonly pendientes: { readonly cantidad: number; readonly monto: number };
  };
}

const enElMes = (fecha: Date | null, mes: { readonly desde: Date; readonly hasta: Date }) => fecha !== null && fecha >= mes.desde && fecha < mes.hasta;
/** El orden de los planes en el resumen: el pack primero, después más áreas antes que menos, en el orden del catálogo. */
const ordenDelPlan = (areas: readonly Alcance[], periodicidad: Periodicidad): number => {
  const indices = areas.map((a) => ALCANCES.indexOf(a));
  const posicion = indices.reduce((t, i, n) => t + (i + 1) * 4 ** (ALCANCES.length - 1 - n), 0);
  return (ALCANCES.length - areas.length) * 10_000 + posicion * 10 + PERIODICIDADES.indexOf(periodicidad);
};

/**
 * El resumen comercial (SUS-D11), puro: las activas por plan, el ingreso mensual recurrente (solo las activas: una pausada
 * no cobra), las personas contratadas, las altas (activadas en el mes), las bajas (canceladas en el mes, de las que llegaron
 * a estar activas), las que hay que revisar (SUS-D22) y los cobros. Sin
 * datos de salud: ni una persona, ni un registro. El plan gratuito lo cuenta la API (son profesionales sin suscripción).
 */
export function resumenComercial(suscripciones: readonly SuscripcionParaElResumen[], cobros: readonly CobroParaElResumen[], mes: { readonly desde: Date; readonly hasta: Date }): ResumenComercial {
  const porPlan = new Map<string, { areas: readonly Alcance[]; esPack: boolean; periodicidad: Periodicidad; cantidad: number; personas: number; mensualizado: number }>();
  const porArea: Record<Alcance, number> = { NUTRICION: 0, ENTRENAMIENTO: 0, ANTROPOMETRIA: 0 };
  let ingreso = 0;
  let contratadas = 0;
  for (const s of suscripciones) {
    if (s.estado !== 'ACTIVE') continue;
    const areas = ALCANCES.filter((a) => s.areas.includes(a));
    const clave = `${areas.join('+')}|${s.periodicidad}`;
    const fila = porPlan.get(clave) ?? { areas, esPack: areas.length === ALCANCES.length, periodicidad: s.periodicidad, cantidad: 0, personas: 0, mensualizado: 0 };
    const mensual = montoMensualizado(s.montoPorPeriodo, MESES_DE_LA_PERIODICIDAD[s.periodicidad]);
    fila.cantidad += 1;
    fila.personas += s.personas;
    fila.mensualizado += mensual;
    porPlan.set(clave, fila);
    ingreso += mensual;
    contratadas += s.personas;
    for (const a of areas) porArea[a] += s.personas;
  }
  const sumar = (filtro: (c: CobroParaElResumen) => boolean) => {
    const elegidos = cobros.filter(filtro);
    return { cantidad: elegidos.length, monto: elegidos.reduce((t, c) => t + c.monto, 0) };
  };
  return {
    activasPorPlan: [...porPlan.values()].sort((a, b) => ordenDelPlan(a.areas, a.periodicidad) - ordenDelPlan(b.areas, b.periodicidad)).map((f) => ({ ...f, mensualizado: Math.round(f.mensualizado) })),
    totales: {
      activas: suscripciones.filter((s) => s.estado === 'ACTIVE').length,
      pausadas: suscripciones.filter((s) => s.estado === 'PAUSED').length,
      pendientes: suscripciones.filter((s) => s.estado === 'PENDING').length,
      ingresoMensualRecurrente: Math.round(ingreso),
      altasDelMes: suscripciones.filter((s) => enElMes(s.activadaEn, mes)).length,
      bajasDelMes: suscripciones.filter((s) => s.estado === 'CANCELLED' && s.activadaEn !== null && enElMes(s.canceladaEn, mes)).length,
      paraRevisar: suscripciones.filter((s) => s.paraRevisar === true).length,
    },
    personas: { contratadas, porArea },
    cobros: {
      aprobadosDelMes: sumar((c) => c.estado === 'APPROVED' && enElMes(c.fecha, mes)),
      rechazadosDelMes: sumar((c) => c.estado === 'REJECTED' && enElMes(c.fecha, mes)),
      pendientes: sumar((c) => c.estado === 'PENDING'),
    },
  };
}

/** Los nombres de los meses, para decir de qué mes es el resumen. */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/**
 * El mes civil de un instante en una zona horaria (por omisión, la de Argentina): desde el primer día a las 0 hasta el
 * primero del mes siguiente, como instantes, y su nombre («noviembre de 2026»). El desfase se calcula en cada borde, así
 * vale también en una zona con horario de verano.
 */
export function mesCivil(ahora: Date, zona = 'America/Argentina/Buenos_Aires'): { readonly desde: Date; readonly hasta: Date; readonly nombre: string } {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit' }).formatToParts(ahora);
  const anio = Number(partes.find((p) => p.type === 'year')?.value);
  const mes = Number(partes.find((p) => p.type === 'month')?.value);
  const inicio = (a: number, m: number) => {
    const comoUtc = Date.UTC(a, m - 1, 1);
    return new Date(comoUtc - desfaseEn(new Date(comoUtc), zona));
  };
  const siguiente = mes === 12 ? { a: anio + 1, m: 1 } : { a: anio, m: mes + 1 };
  return { desde: inicio(anio, mes), hasta: inicio(siguiente.a, siguiente.m), nombre: `${MESES[mes - 1]} de ${anio}` };
}

/** Cuántos milisegundos adelanta la zona sobre UTC en ese instante (Buenos Aires: −3 h). */
function desfaseEn(instante: Date, zona: string): number {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(instante);
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - Math.floor(instante.getTime() / 1000) * 1000;
}
