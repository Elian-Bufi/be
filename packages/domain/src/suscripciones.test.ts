/**
 * DL-206 · WP-SUSCRIPCIONES §7: TEST-SUS-001 a 017, el dominio de las suscripciones sin red ni base: la tarifa de la
 * semilla, la cotización (por persona, por área y por mes, de a bloques; el pack, el prepago y su regla), el plan gratuito,
 * la máquina de estados, cómo se lee lo que informa Mercado Pago, el resumen comercial, el mes civil, los textos, los
 * contratos, los descuentos de la tarifa (B4), lo pagado después de una baja (SUS-D21) y Antropometría sin promesas.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terminosProhibidosDeAdministracionEn } from './terminos-de-administracion';
import { terminosProhibidosDeCarteraEn } from './cartera';
import { terminosProhibidosEn } from './copy-nutricion';
import { areasEnPalabras, COPY_COMERCIAL_EN_ADMINISTRACION, COPY_SUSCRIPCIONES, motivoDelCobro, nombreDelPlan, precioEnPalabras } from './copy-suscripciones';
import { CancelarSuscripcionAdministrativaRequestSchema, FijarTarifaRequestSchema, NotificacionDeMercadoPagoSchema, SuscribirseRequestSchema } from './contratos-suscripciones';
import {
  cambioDesdeElProveedor,
  cotizar,
  ESTADOS_DE_SUSCRIPCION,
  estadoDeCobroDelProveedor,
  estadoDeSuscripcionDelProveedor,
  estaEnElPlanGratuito,
  ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION,
  mesCivil,
  mismaTarifa,
  montoMensualizado,
  pagadaHastaDe,
  personasPorEncima,
  personasQueAlcanzan,
  pesos,
  problemasDeLaTarifa,
  resumenComercial,
  sumarMeses,
  TARIFA_DE_LA_SEMILLA as T,
  transicionDeSuscripcionPermitida,
  type Tarifa,
} from './suscripciones';

const total = (tarifa: Tarifa, areas: string[], personas: number, periodicidad: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'YEARLY') => {
  const r = cotizar(tarifa, { areas, personas, periodicidad });
  assert.ok(r.ok, JSON.stringify(r));
  return r.cotizacion;
};

test('TEST-SUS-001 · la tarifa de la semilla: los precios por persona de Dirección, el bloque de 10 y el gratuito de 3', () => {
  assert.deepEqual(T.precios.NUTRICION, { mensual: 4_000, pack: 3_500, prepago: 3_000 });
  assert.deepEqual(T.precios.ENTRENAMIENTO, { mensual: 4_000, pack: 3_500, prepago: 3_000 });
  assert.deepEqual(T.precios.ANTROPOMETRIA, { mensual: 3_000, pack: 3_000, prepago: 2_000 });
  assert.equal(T.tamanoDelBloque, 10);
  assert.equal(T.topeGratuito, 3);
  assert.equal(T.reglaPackYPrepago, 'LOWER');
  assert.deepEqual(problemasDeLaTarifa(T), []);
});

test('TEST-SUS-002 · los ejemplos de Dirección: Entrenamiento solo, 10 personas, mensual = 40.000; el pack = 100.000', () => {
  const solo = total(T, ['ENTRENAMIENTO'], 10, 'MONTHLY');
  assert.equal(solo.totalPorMes, 40_000);
  assert.equal(solo.totalPorPeriodo, 40_000);
  assert.deepEqual(solo.porArea, [{ area: 'ENTRENAMIENTO', modalidad: 'MONTHLY', precioPorPersona: 4_000, subtotalPorMes: 40_000 }]);
  const pack = total(T, ['ANTROPOMETRIA', 'NUTRICION', 'ENTRENAMIENTO'], 10, 'MONTHLY');
  assert.equal(pack.esPack, true);
  assert.deepEqual(pack.areas, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], 'en el orden del catálogo');
  assert.equal(pack.precioPorPersonaPorMes, 3_500 + 3_500 + 3_000);
  assert.equal(pack.totalPorMes, 100_000);
  assert.deepEqual(pack.porArea.map((l) => l.modalidad), ['PACK', 'PACK', 'PACK']);
  // Dos áreas no son el pack: precio mensual.
  assert.equal(total(T, ['NUTRICION', 'ANTROPOMETRIA'], 20, 'MONTHLY').totalPorMes, 20 * (4_000 + 3_000));
});

test('TEST-SUS-003 · el prepago: el trimestral son 3 meses con el precio de prepago, cobrados juntos', () => {
  const trimestral = total(T, ['ENTRENAMIENTO'], 10, 'QUARTERLY');
  assert.equal(trimestral.meses, 3);
  assert.equal(trimestral.porArea[0]!.modalidad, 'PREPAID');
  assert.equal(trimestral.totalPorMes, 30_000);
  assert.equal(trimestral.totalPorPeriodo, 90_000);
  assert.equal(total(T, ['NUTRICION'], 30, 'YEARLY').totalPorPeriodo, 30 * 3_000 * 12);
  assert.equal(total(T, ['ANTROPOMETRIA'], 10, 'SEMIANNUAL').totalPorPeriodo, 10 * 2_000 * 6);
});

test('TEST-SUS-004 · pack y prepago no se suman: rige el menor (3.000 y 2.000 son el piso); con STACK, sí (SUS-D12)', () => {
  const r = total(T, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], 10, 'SEMIANNUAL');
  assert.deepEqual(r.porArea.map((l) => [l.modalidad, l.precioPorPersona]), [['PREPAID', 3_000], ['PREPAID', 3_000], ['PREPAID', 2_000]]);
  assert.equal(r.totalPorPeriodo, 10 * 8_000 * 6);
  const sumadas: Tarifa = { ...T, reglaPackYPrepago: 'STACK' };
  const s = total(sumadas, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], 10, 'SEMIANNUAL');
  // Nutrición: 3.000 − (4.000 − 3.500) = 2.500; Antropometría: 2.000 − 0 = 2.000.
  assert.deepEqual(s.porArea.map((l) => [l.modalidad, l.precioPorPersona]), [['PACK_AND_PREPAID', 2_500], ['PACK_AND_PREPAID', 2_500], ['PACK_AND_PREPAID', 2_000]]);
});

test('TEST-SUS-005 · de a bloques: 10, 20, 30…; lo demás, y las áreas que no existen, se rechazan con su motivo', () => {
  for (const personas of [0, 5, 15, 25]) {
    const r = cotizar(T, { areas: ['NUTRICION'], personas, periodicidad: 'MONTHLY' });
    assert.equal(r.ok, false, String(personas));
    if (!r.ok) assert.deepEqual(r.problemas, ['PERSONAS_FUERA_DEL_BLOQUE']);
  }
  const malas = cotizar(T, { areas: ['NUTRICION', 'NUTRICION', 'OTRA'], personas: 10, periodicidad: 'MONTHLY' });
  assert.equal(malas.ok, false);
  if (!malas.ok) assert.deepEqual(malas.problemas, ['AREA_DESCONOCIDA', 'AREA_REPETIDA']);
  const vacia = cotizar(T, { areas: [], personas: 10, periodicidad: 'MONTHLY' });
  assert.ok(!vacia.ok && vacia.problemas.includes('SIN_AREAS'));
  // Con otro bloque, otra cuenta.
  assert.equal(total({ ...T, tamanoDelBloque: 5 }, ['NUTRICION'], 15, 'MONTHLY').totalPorMes, 60_000);
  assert.equal(personasQueAlcanzan(0, 10), 10);
  assert.equal(personasQueAlcanzan(11, 10), 20);
  assert.equal(personasQueAlcanzan(30, 10), 30);
});

test('TEST-SUS-006 · el plan gratuito: sin una activa ni pausada; pasarse no traba nada, solo se cuenta', () => {
  assert.equal(estaEnElPlanGratuito(null), true);
  assert.equal(estaEnElPlanGratuito('PENDING'), true, 'una pendiente todavía no se pagó');
  assert.equal(estaEnElPlanGratuito('ACTIVE'), false);
  assert.equal(estaEnElPlanGratuito('PAUSED'), false);
  assert.equal(estaEnElPlanGratuito('CANCELLED'), true);
  assert.equal(personasPorEncima(T.topeGratuito, 5), 2);
  assert.equal(personasPorEncima(20, 12), 0);
});

test('TEST-SUS-007 · la máquina de estados: lo terminal no cambia y una pausada vuelve a activa', () => {
  assert.ok(transicionDeSuscripcionPermitida('PENDING', 'ACTIVE'));
  assert.ok(transicionDeSuscripcionPermitida('ACTIVE', 'PAUSED'));
  assert.ok(transicionDeSuscripcionPermitida('PAUSED', 'ACTIVE'));
  assert.ok(transicionDeSuscripcionPermitida('ACTIVE', 'CANCELLED'));
  assert.ok(!transicionDeSuscripcionPermitida('ACTIVE', 'PENDING'), 'una activa no vuelve a pendiente');
  for (const terminal of ['CANCELLED', 'EXPIRED'] as const) {
    for (const otro of ESTADOS_DE_SUSCRIPCION) assert.ok(!transicionDeSuscripcionPermitida(terminal, otro), `${terminal} → ${otro}`);
  }
});

test('TEST-SUS-008 · lo que dice Mercado Pago: los estados documentados, las dos grafías de la baja y nada inventado', () => {
  assert.equal(estadoDeSuscripcionDelProveedor('pending'), 'PENDING');
  assert.equal(estadoDeSuscripcionDelProveedor('authorized'), 'ACTIVE');
  assert.equal(estadoDeSuscripcionDelProveedor('paused'), 'PAUSED');
  assert.equal(estadoDeSuscripcionDelProveedor('cancelled'), 'CANCELLED');
  assert.equal(estadoDeSuscripcionDelProveedor('canceled'), 'CANCELLED');
  assert.equal(estadoDeSuscripcionDelProveedor(' Authorized '), 'ACTIVE');
  assert.equal(estadoDeSuscripcionDelProveedor('otra cosa'), null);
  assert.equal(estadoDeSuscripcionDelProveedor(undefined), null);
  // Una notificación vieja que llega tarde no revive una baja; la misma, nada.
  assert.equal(cambioDesdeElProveedor('CANCELLED', 'ACTIVE'), 'IGNORAR');
  assert.equal(cambioDesdeElProveedor('PENDING', 'ACTIVE'), 'APLICAR');
  assert.equal(cambioDesdeElProveedor('ACTIVE', 'ACTIVE'), 'IGUAL');
  assert.equal(cambioDesdeElProveedor('ACTIVE', null), 'IGUAL');
  // Un cobro: manda el pago; sin pago, la cuota; lo que no se entiende queda pendiente.
  assert.equal(estadoDeCobroDelProveedor('approved', 'processed'), 'APPROVED');
  assert.equal(estadoDeCobroDelProveedor('rejected', 'recycling'), 'REJECTED');
  assert.equal(estadoDeCobroDelProveedor('refunded', null), 'REFUNDED');
  assert.equal(estadoDeCobroDelProveedor('in_process', null), 'PENDING');
  assert.equal(estadoDeCobroDelProveedor(undefined, 'cancelled'), 'REJECTED');
  assert.equal(estadoDeCobroDelProveedor(undefined, 'processed'), 'PENDING', 'una cuota procesada sin el pago no se da por cobrada');
});

test('TEST-SUS-009 · el resumen comercial: activas por plan, el prepago mensualizado, personas por área, altas, bajas y cobros', () => {
  const mes = { desde: new Date('2026-11-01T03:00:00Z'), hasta: new Date('2026-12-01T03:00:00Z') };
  const base = { canceladaEn: null } as const;
  const r = resumenComercial(
    [
      { ...base, estado: 'ACTIVE', areas: ['ENTRENAMIENTO'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: new Date('2026-11-10T12:00:00Z') },
      { ...base, estado: 'ACTIVE', areas: ['ENTRENAMIENTO'], personas: 20, periodicidad: 'MONTHLY', montoPorPeriodo: 80_000, activadaEn: new Date('2026-10-10T12:00:00Z') },
      // El pack trimestral: 10 × 8.000 × 3 = 240.000 cada 3 meses, 80.000 por mes.
      { ...base, estado: 'ACTIVE', areas: ['ANTROPOMETRIA', 'NUTRICION', 'ENTRENAMIENTO'], personas: 10, periodicidad: 'QUARTERLY', montoPorPeriodo: 240_000, activadaEn: new Date('2026-11-30T23:00:00Z') },
      { ...base, estado: 'PAUSED', areas: ['NUTRICION'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: new Date('2026-09-01T12:00:00Z') },
      { ...base, estado: 'PENDING', areas: ['NUTRICION'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: null },
      // Una baja del mes que estuvo activa (y que Mercado Pago informó activa después: SUS-D22).
      { estado: 'CANCELLED', areas: ['NUTRICION'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: new Date('2026-11-02T12:00:00Z'), canceladaEn: new Date('2026-11-20T12:00:00Z'), paraRevisar: true },
      { estado: 'CANCELLED', areas: ['NUTRICION'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: null, canceladaEn: new Date('2026-10-20T12:00:00Z') },
      // B3: una pendiente descartada en el mes no es una baja.
      { estado: 'CANCELLED', areas: ['NUTRICION'], personas: 10, periodicidad: 'MONTHLY', montoPorPeriodo: 40_000, activadaEn: null, canceladaEn: new Date('2026-11-21T12:00:00Z') },
    ],
    [
      { estado: 'APPROVED', monto: 40_000, fecha: new Date('2026-11-10T12:00:00Z') },
      { estado: 'APPROVED', monto: 40_000, fecha: new Date('2026-10-10T12:00:00Z') },
      { estado: 'REJECTED', monto: 40_000, fecha: new Date('2026-11-11T12:00:00Z') },
      { estado: 'PENDING', monto: 240_000, fecha: new Date('2026-10-01T12:00:00Z') },
    ],
    mes,
  );
  assert.deepEqual(r.totales, { activas: 3, pausadas: 1, pendientes: 1, ingresoMensualRecurrente: 40_000 + 80_000 + 80_000, altasDelMes: 3, bajasDelMes: 1, paraRevisar: 1 });
  assert.deepEqual(r.personas, { contratadas: 40, porArea: { NUTRICION: 10, ENTRENAMIENTO: 40, ANTROPOMETRIA: 10 } });
  assert.deepEqual(
    r.activasPorPlan.map((p) => [p.areas.join('+'), p.esPack, p.periodicidad, p.cantidad, p.personas, p.mensualizado]),
    [
      ['NUTRICION+ENTRENAMIENTO+ANTROPOMETRIA', true, 'QUARTERLY', 1, 10, 80_000],
      ['ENTRENAMIENTO', false, 'MONTHLY', 2, 30, 120_000],
    ],
  );
  assert.deepEqual(r.cobros, { aprobadosDelMes: { cantidad: 1, monto: 40_000 }, rechazadosDelMes: { cantidad: 1, monto: 40_000 }, pendientes: { cantidad: 1, monto: 240_000 } });
  assert.equal(montoMensualizado(240_000, 3), 80_000);
});

test('TEST-SUS-010 · el mes civil de Argentina: del 1.º a las 0 (−3 h) al 1.º del mes siguiente, también en diciembre', () => {
  const nov = mesCivil(new Date('2026-11-30T23:30:00Z'));
  assert.equal(nov.desde.toISOString(), '2026-11-01T03:00:00.000Z');
  assert.equal(nov.hasta.toISOString(), '2026-12-01T03:00:00.000Z');
  assert.equal(nov.nombre, 'noviembre de 2026');
  assert.equal(mesCivil(new Date('2026-12-01T02:00:00Z')).nombre, 'noviembre de 2026');
  assert.equal(mesCivil(new Date('2026-12-15T12:00:00Z')).hasta.toISOString(), '2027-01-01T03:00:00.000Z');
});

test('TEST-SUS-011 · los pesos y los nombres de los planes, como se escriben en Argentina', () => {
  assert.equal(pesos(14_900), '$ 14.900');
  assert.equal(pesos(1_490_000), '$ 1.490.000');
  assert.equal(pesos(900), '$ 900');
  assert.equal(precioEnPalabras(270_000, 3), '$ 270.000 cada 3 meses');
  assert.equal(precioEnPalabras(40_000, 1), '$ 40.000 por mes');
  assert.equal(areasEnPalabras(['ANTROPOMETRIA', 'NUTRICION']), 'Nutrición y Antropometría');
  assert.equal(areasEnPalabras(['ANTROPOMETRIA', 'NUTRICION', 'ENTRENAMIENTO']), 'Pack completo');
  assert.equal(nombreDelPlan({ scopes: ['ENTRENAMIENTO'], people: 10, period: 'QUARTERLY' }), 'Entrenamiento · 10 personas · Cada 3 meses');
  assert.equal(motivoDelCobro({ scopes: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], people: 20, period: 'MONTHLY' }), 'BE · Pack completo · 20 personas · Mensual');
  assert.equal(COPY_SUSCRIPCIONES.modoPrueba, 'Modo prueba: no se cobra dinero real.');
});

test('TEST-SUS-012 · los textos de lo comercial de Administración no tienen juicios ni términos prohibidos (B10-03 §20)', () => {
  const textos: string[] = [];
  const juntar = (v: unknown) => {
    if (typeof v === 'string') textos.push(v);
    else if (typeof v === 'function') textos.push(String((v as (...a: unknown[]) => unknown)(3, 1_000)));
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar);
  };
  juntar(COPY_COMERCIAL_EN_ADMINISTRACION);
  const hallados = textos.flatMap((t) => [...terminosProhibidosDeAdministracionEn(t), ...terminosProhibidosEn(t), ...terminosProhibidosDeCarteraEn(t)].map((p) => `«${p}» en ${t}`));
  assert.deepEqual(hallados, []);
  const todos: string[] = [];
  const juntarTodos = (v: unknown) => {
    if (typeof v === 'string') todos.push(v);
    else if (v && typeof v === 'object') Object.values(v).forEach(juntarTodos);
  };
  juntarTodos(COPY_SUSCRIPCIONES);
  assert.ok(!todos.some((t) => /cumplimiento/i.test(t)));
});

test('TEST-SUS-013 · la tarifa que fija Administración: pesos enteros con topes, y la misma otra vez no es una versión', () => {
  assert.deepEqual(problemasDeLaTarifa({ ...T, tamanoDelBloque: 0, precios: { ...T.precios, NUTRICION: { mensual: 4_000.5, pack: 3_500, prepago: 3_000 } } }).map((p) => p.campo), ['NUTRICION.mensual', 'blockSize']);
  assert.equal(mismaTarifa(T, { ...T }), true);
  assert.equal(mismaTarifa(T, { ...T, topeGratuito: 5 }), false);
  const pedido = { pricesPerPerson: { NUTRICION: { monthly: 4_000, pack: 3_500, prepaid: 3_000 }, ENTRENAMIENTO: { monthly: 4_000, pack: 3_500, prepaid: 3_000 }, ANTROPOMETRIA: { monthly: 3_000, pack: 3_000, prepaid: 2_000 } }, blockSize: 10, freeTierLimit: 3, packAndPrepaidRule: 'LOWER', expectedTariffVersionId: 'v', rationale: 'r' };
  assert.equal(FijarTarifaRequestSchema.safeParse(pedido).success, true);
  assert.equal(FijarTarifaRequestSchema.safeParse({ ...pedido, blockSize: 0 }).success, false);
  assert.equal(FijarTarifaRequestSchema.safeParse({ ...pedido, extra: 1 }).success, false);
});

test('TEST-SUS-015 · B4: el pack y el prepago son descuentos; ninguno pasa del mensual de su área', () => {
  const caro = { ...T, precios: { ...T.precios, ENTRENAMIENTO: { mensual: 4_000, pack: 4_100, prepago: 4_000 }, ANTROPOMETRIA: { mensual: 3_000, pack: 3_000, prepago: 3_500 } } };
  assert.deepEqual(problemasDeLaTarifa(caro), [
    { codigo: 'PACK_ABOVE_MONTHLY', campo: 'ENTRENAMIENTO.pack' },
    { codigo: 'PREPAID_ABOVE_MONTHLY', campo: 'ANTROPOMETRIA.prepago' },
  ]);
  // Iguales al mensual, sí (la semilla tiene el pack de Antropometría igual al mensual).
  assert.deepEqual(problemasDeLaTarifa(T), []);
});

test('TEST-SUS-016 · SUS-D21: una baja no corta lo pagado; hasta esa fecha el profesional no está en el plan gratuito', () => {
  const ahora = new Date('2026-12-15T12:00:00Z');
  // Un prepago de 12 meses cobrado el 30/11 cubre hasta el 30/11 del año que viene; uno mensual del 31/1, hasta el 28/2.
  assert.equal(pagadaHastaDe(new Date('2026-11-30T12:00:00Z'), 12).toISOString(), '2027-11-30T12:00:00.000Z');
  assert.equal(pagadaHastaDe(new Date('2027-01-31T12:00:00Z'), 1).toISOString(), '2027-02-28T12:00:00.000Z');
  assert.equal(sumarMeses(new Date('2026-11-30T12:00:00Z'), 3).toISOString(), '2027-02-28T12:00:00.000Z');
  assert.equal(estaEnElPlanGratuito('CANCELLED', new Date('2027-11-30T12:00:00Z'), ahora), false, 'pagada por delante');
  assert.equal(estaEnElPlanGratuito('CANCELLED', new Date('2026-12-01T12:00:00Z'), ahora), true, 'lo pagado ya pasó');
  assert.equal(estaEnElPlanGratuito(null, null, ahora), true);
});

test('TEST-SUS-017 · Antropometría se nombra sola: ningún texto promete la bioimpedancia, que todavía no existe', () => {
  assert.equal(ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION.ANTROPOMETRIA, 'Antropometría');
  const todos: string[] = [];
  const juntar = (v: unknown) => {
    if (typeof v === 'string') todos.push(v);
    else if (typeof v === 'function') todos.push(String((v as (...a: unknown[]) => unknown)(3, 1_000)));
    else if (v && typeof v === 'object') Object.values(v).forEach(juntar);
  };
  juntar([COPY_SUSCRIPCIONES, COPY_COMERCIAL_EN_ADMINISTRACION, ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION]);
  assert.deepEqual(todos.filter((t) => /bioimpedancia/i.test(t)), []);
  // «¿…?» con su signo de apertura (B5).
  assert.equal(COPY_SUSCRIPCIONES.confirmarDescarte, '¿Descartar este pago?');
  assert.ok(!/no se cobró nada/.test(COPY_SUSCRIPCIONES.bajaSinRespuesta));
});

test('TEST-SUS-014 · los contratos: el monto no lo manda el cliente; la notificación acepta campos de más', () => {
  assert.equal(SuscribirseRequestSchema.safeParse({ tariffVersionId: 'x', scopes: ['NUTRICION'], people: 10, period: 'MONTHLY', amount: 1 }).success, false);
  assert.equal(SuscribirseRequestSchema.safeParse({ tariffVersionId: 'x', scopes: ['NUTRICION'], people: 10, period: 'MONTHLY' }).success, true);
  assert.equal(SuscribirseRequestSchema.safeParse({ tariffVersionId: 'x', scopes: [], people: 10, period: 'MONTHLY' }).success, false);
  assert.equal(CancelarSuscripcionAdministrativaRequestSchema.safeParse({ expectedVersion: 1, rationale: 'x', motivo: 'y' }).success, false);
  assert.equal(NotificacionDeMercadoPagoSchema.safeParse({ id: 12345, type: 'subscription_preapproval', action: 'updated', data: { id: 'abc', otro: 1 }, live_mode: false, nuevo: true }).success, true);
});
