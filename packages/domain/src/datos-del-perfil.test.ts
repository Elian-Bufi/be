/**
 * DL-208 · el sexo para los cálculos y el teléfono celular del perfil propio (pedido de Dirección del 2026-12-02): el
 * contrato de API-ACC-10, la capacidad que suma los dos datos a la lectura, el teléfono desde dos campos, legible y para
 * WhatsApp, lo que falta para la tarjeta de Inicio y los textos.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAPACIDAD_DATOS_DEL_PERFIL, CAPACIDADES_CONOCIDAS, capacidadesDeclaradas, valorDeCapacidades } from './compatibilidad-de-clientes';
import { GuardarDatosDelPerfilPropioRequestSchema, ISSUE_DEL_TELEFONO, PerfilPropioResponseSchema, SEXOS_PARA_LOS_CALCULOS, telefonoNormalizado } from './contratos-perfil-propio';
import { DashboardResponseSchema, PerfilDelAsesoradoSchema } from './contratos-vinculo';
import { MENSAJE_DE_CAMPO } from './copy';
import { cambioDelTelefono, camposDelTelefono, codigoDePaisDelTelefono, COPY_DATOS_DEL_PERFIL as C, datosDelPerfilQueFaltan, enlaceDeWhatsApp, telefonoDesdeLoEscrito, telefonoLegible } from './datos-del-perfil';
import { OPERACIONES } from './openapi';

test('DL-208 · el teléfono se guarda con solo dígitos y su código de país, de 8 a 15, sin 0 adelante', () => {
  assert.equal(telefonoNormalizado('+54 9 11 5555-0000'), '5491155550000');
  assert.equal(telefonoNormalizado(' (54) 9.11.5555.0000 '), '5491155550000');
  assert.equal(telefonoNormalizado('12345678'), '12345678', '8, el mínimo');
  assert.equal(telefonoNormalizado('123456789012345'), '123456789012345', '15, el máximo (E.164)');
  for (const malo of ['', '1234567', '1234567890123456', '01155550000', '+54 11 5555 000a', '54-11-5555-0000 int 2', '++5491155550000']) {
    assert.equal(telefonoNormalizado(malo), null, JSON.stringify(malo));
  }
  assert.deepEqual(ISSUE_DEL_TELEFONO, { INVALIDO: 'INVALID_PHONE' });
  assert.ok(MENSAJE_DE_CAMPO[ISSUE_DEL_TELEFONO.INVALIDO], 'el código de la API es la clave de su mensaje de campo');
});

test('DL-208 · desde los dos campos: en la Argentina, el número de siempre y la APK le agrega el 9 del celular', () => {
  const ok = (codigo: string, numero: string) => {
    const r = telefonoDesdeLoEscrito(codigo, numero);
    assert.ok(r.ok, `${codigo} ${numero}`);
    return r.telefono;
  };
  assert.equal(ok('54', '11 5555 0000'), '5491155550000');
  assert.equal(ok('+54', '011 5555-0000'), '5491155550000', 'el 0 de adelante se va');
  assert.equal(ok('54', '9 11 5555 0000'), '5491155550000', 'si ya trae el 9, queda');
  assert.equal(ok('54', '351 555 0000'), '5493515550000');
  assert.equal(ok('598', '94 123 456'), '59894123456', 'otro país: el código y el número, juntos');
  assert.deepEqual(telefonoDesdeLoEscrito('54', '11 15 5555 0000'), { ok: false, problema: 'SIN_EL_15' });
  assert.deepEqual(telefonoDesdeLoEscrito('54', '5555 0000'), { ok: false, problema: 'NUMERO' }, 'sin el código de área');
  assert.deepEqual(telefonoDesdeLoEscrito('', '11 5555 0000'), { ok: false, problema: 'CODIGO_DE_PAIS' });
  assert.deepEqual(telefonoDesdeLoEscrito('0054', '11 5555 0000'), { ok: false, problema: 'CODIGO_DE_PAIS' });
  assert.deepEqual(telefonoDesdeLoEscrito('1', '123'), { ok: false, problema: 'NUMERO' });
  for (const problema of ['CODIGO_DE_PAIS', 'NUMERO', 'SIN_EL_15'] as const) assert.ok(C.problemaDelTelefono[problema]);
});

test('DL-208 · ida y vuelta: los campos de un teléfono guardado vuelven a dar el mismo teléfono, de cualquier país', () => {
  const telefonos = [
    '5491155550000', // Argentina, AMBA
    '5493515550000', // Argentina, Córdoba
    '34612345678', // España (2 dígitos)
    '12025550123', // Estados Unidos (1 dígito)
    '74951234567', // Rusia (1 dígito)
    '59894123456', // Uruguay (3 dígitos)
    '351912345678', // Portugal (3 dígitos que empiezan como un código de 2 que no existe)
    '447911123456', // Reino Unido
    '8613812345678', // China
  ];
  for (const t of telefonos) {
    const campos = camposDelTelefono(t);
    assert.deepEqual(telefonoDesdeLoEscrito(campos.codigoDePais, campos.numero), { ok: true, telefono: t }, t);
    assert.deepEqual(cambioDelTelefono(t, `+${campos.codigoDePais}`, campos.numero), { cambia: false }, `${t}: sin tocar nada, «Guardar» no se habilita`);
  }
  assert.deepEqual(camposDelTelefono('5491155550000'), { codigoDePais: '54', numero: '11 5555 0000' });
  assert.deepEqual(camposDelTelefono('34612345678'), { codigoDePais: '34', numero: '612345678' });
  assert.deepEqual(camposDelTelefono('12025550123'), { codigoDePais: '1', numero: '2025550123' });
  assert.deepEqual(camposDelTelefono('59894123456'), { codigoDePais: '598', numero: '94123456' });
  assert.equal(codigoDePaisDelTelefono('351912345678'), '351');
  assert.deepEqual(camposDelTelefono(null), { codigoDePais: '54', numero: '' }, 'sin teléfono, el código por omisión');
  // El código va en su campo y no en el número: completar el número no lo guarda dos veces.
  assert.deepEqual(cambioDelTelefono('34612345678', '+34', '612345679'), { cambia: true, telefono: '34612345679' });
});

test('DL-208 · «Guardar» compara contra lo que se cargó: un teléfono que la APK no arma no se toca sin cambios', () => {
  // Un fijo argentino sin el 9 (no lo guarda la APK, pero la API lo acepta): los campos lo muestran y, sin tocarlos, no
  // hay nada para guardar. Si la persona lo reescribe, queda como celular, con el 9.
  assert.deepEqual(camposDelTelefono('541143210000'), { codigoDePais: '54', numero: '1143210000' });
  assert.deepEqual(cambioDelTelefono('541143210000', '+54', '1143210000'), { cambia: false });
  assert.deepEqual(cambioDelTelefono('541143210000', '+54', '11 4321 0001'), { cambia: true, telefono: '5491143210001' });
  // Escrito distinto que da el mismo teléfono: no hay cambio.
  assert.deepEqual(cambioDelTelefono('5491155550000', '54', '011 5555-0000'), { cambia: false });
  // Vaciar el número lo quita; sin teléfono guardado y sin número, no hay nada que guardar.
  assert.deepEqual(cambioDelTelefono('5491155550000', '+54', '  '), { cambia: true, telefono: null });
  assert.deepEqual(cambioDelTelefono(null, '+54', ''), { cambia: false });
  assert.deepEqual(cambioDelTelefono(null, '+34', ''), { cambia: false });
  // Lo escrito que todavía no es un teléfono habilita «Guardar», que dice el problema.
  assert.deepEqual(cambioDelTelefono(null, '+54', '15 5555 0000'), { cambia: true, problema: 'SIN_EL_15' });
  assert.deepEqual(cambioDelTelefono('34612345678', '', '612345678'), { cambia: true, problema: 'CODIGO_DE_PAIS' });
});

test('DL-208 · en la Argentina, el 15 sin el código de área no se acepta: se pide sacarlo', () => {
  assert.deepEqual(telefonoDesdeLoEscrito('54', '15 5555 0000'), { ok: false, problema: 'SIN_EL_15' });
  assert.deepEqual(telefonoDesdeLoEscrito('+54', '015 5555-0000'), { ok: false, problema: 'SIN_EL_15' });
  assert.deepEqual(telefonoDesdeLoEscrito('54', '9 15 5555 0000'), { ok: false, problema: 'SIN_EL_15' });
  // Un código de área de verdad sigue andando, aunque tenga un 15 adentro.
  assert.deepEqual(telefonoDesdeLoEscrito('54', '11 1555 0000'), { ok: true, telefono: '5491115550000' });
  assert.deepEqual(telefonoDesdeLoEscrito('54', '351 515 0000'), { ok: true, telefono: '5493515150000' });
  assert.match(C.problemaDelTelefono.SIN_EL_15, /15/);
});

test('DL-208 · legible y para WhatsApp: el profesional lo lee agrupado y lo abre con sus dígitos', () => {
  assert.equal(telefonoLegible('5491155550000'), '+54 9 11 5555-0000');
  assert.equal(telefonoLegible('5493515550000'), '+54 9 351 555-0000');
  assert.equal(telefonoLegible('59894123456'), '+59894123456');
  assert.equal(enlaceDeWhatsApp('5491155550000'), 'https://wa.me/5491155550000');
});

test('DL-208 · lo que falta para la tarjeta de Inicio: «Prefiero no decirlo» es una respuesta, y sin leerlo no falta nada', () => {
  assert.deepEqual(datosDelPerfilQueFaltan({ sex: null, phone: null }), ['SEXO', 'TELEFONO']);
  assert.deepEqual(datosDelPerfilQueFaltan({ sex: 'NO_INDICA', phone: null }), ['TELEFONO']);
  assert.deepEqual(datosDelPerfilQueFaltan({ sex: 'FEMENINO', phone: '5491155550000' }), []);
  assert.deepEqual(datosDelPerfilQueFaltan({}), [], 'un perfil leído sin la capacidad no dibuja la tarjeta');
  assert.equal(C.tarjeta.titulo(2), 'Completá tus datos (2)');
});

test('DL-208 · API-ACC-10: uno o los dos datos, el sexo de la lista y el teléfono como texto o null', () => {
  const bien = [
    { expectedVersion: 'v1', changes: { sex: 'FEMENINO' } },
    { expectedVersion: 'v1', changes: { phone: '+54 9 11 5555-0000' } },
    { expectedVersion: 'v2', changes: { sex: 'NO_INDICA', phone: null } },
    // Vacío es forma válida: la API responde el 400 preciso (NO_CHANGES).
    { expectedVersion: 'v2', changes: {} },
  ];
  for (const b of bien) assert.equal(GuardarDatosDelPerfilPropioRequestSchema.safeParse(b).success, true, JSON.stringify(b));
  const mal = [
    { expectedVersion: 'v1', changes: { sex: 'OTRO' } },
    { expectedVersion: 'v1', changes: { sex: null } },
    { expectedVersion: 'v1', changes: { displayName: 'Ana' } },
    { expectedVersion: 'v1', changes: { phone: 5491155550000 } },
    { expectedVersion: 'v1', changes: { phone: 'x'.repeat(41) } },
    { changes: { sex: 'FEMENINO' } },
  ];
  for (const m of mal) assert.equal(GuardarDatosDelPerfilPropioRequestSchema.safeParse(m).success, false, JSON.stringify(m));
  assert.deepEqual([...SEXOS_PARA_LOS_CALCULOS], ['FEMENINO', 'MASCULINO', 'NO_INDICA']);
  const op = OPERACIONES.find((o) => o.id === 'API-ACC-10');
  assert.ok(op, 'API-ACC-10 está en el contrato');
  assert.deepEqual([op.metodo, op.ruta, op.autenticacion, op.idempotencia], ['patch', '/me/profile/personal-data', 'SESSION', false]);
  assert.match(op.fuente, /DL-208/);
  assert.ok(op.errores[422]?.includes('INVALID_PROFILE_DATA'));
  assert.ok(op.errores[409]?.includes('VERSION_CONFLICT'));
});

test('DL-208 · la lectura del perfil suma sex y phone solo con la capacidad; sin ellos, la forma de la APK 0.32 sigue valiendo', () => {
  assert.equal(PerfilPropioResponseSchema.safeParse({ data: { displayName: 'Ana', version: 'v1', updatedAt: '2026-12-02T12:00:00.000Z' } }).success, true);
  assert.equal(PerfilPropioResponseSchema.safeParse({ data: { displayName: 'Ana', version: 'v2', updatedAt: '2026-12-02T12:00:00.000Z', sex: 'MASCULINO', phone: '5491155550000' } }).success, true);
  assert.equal(PerfilPropioResponseSchema.safeParse({ data: { displayName: 'Ana', version: 'v2', updatedAt: null, sex: null, phone: '+5491155550000' } }).success, false, 'la API lo devuelve normalizado');
  assert.equal(CAPACIDAD_DATOS_DEL_PERFIL, 'profile-details-1');
  assert.ok((CAPACIDADES_CONOCIDAS as readonly string[]).includes(CAPACIDAD_DATOS_DEL_PERFIL));
  assert.ok(capacidadesDeclaradas(valorDeCapacidades([...CAPACIDADES_CONOCIDAS])).has(CAPACIDAD_DATOS_DEL_PERFIL), 'todas juntas entran en la cabecera');
  const lectura = OPERACIONES.find((o) => o.id === 'API-ACC-06-PROPIA')!;
  assert.match(lectura.resumen, /profile-details-1/);
});

test('DL-208 · la ficha (API-DSH-03) trae el perfil de la persona aparte del ActorSummary, con null si no hay', () => {
  assert.equal(PerfilDelAsesoradoSchema.safeParse({ sex: 'FEMENINO', phone: '5491155550000' }).success, true);
  assert.equal(PerfilDelAsesoradoSchema.safeParse({ sex: null, phone: null }).success, true);
  assert.equal(PerfilDelAsesoradoSchema.safeParse({ sex: 'FEMENINO' }).success, false, 'los dos vienen siempre');
  const dashboard = OPERACIONES.find((o) => o.id === 'API-DSH-03')!;
  assert.equal(dashboard.exitos[0]?.schema, DashboardResponseSchema);
  assert.match(dashboard.resumen, /adviseeProfile/);
});

test('DL-208 · los textos: el para qué de cada dato, voseo y nada que califique', () => {
  assert.equal(C.sexoParaQue, 'Las fórmulas de energía y de composición corporal usan el sexo biológico. Si preferís no decirlo, tu profesional lo elige en cada cálculo.');
  assert.equal(C.telefonoParaQue, 'Lo ven los profesionales con los que estás conectado, para escribirte.');
  assert.deepEqual(C.opcionesDeSexo, { FEMENINO: 'Femenino', MASCULINO: 'Masculino', NO_INDICA: 'Prefiero no decirlo' });
  assert.equal(C.ficha.escribirPorWhatsApp, 'Escribir por WhatsApp');
  const todo = JSON.stringify(C) + C.tarjeta.titulo(1);
  assert.doesNotMatch(todo, /cumpl|adherenc|racha|puntaje|incorrect/i);
  assert.doesNotMatch(todo, /\b(tienes|puedes|debes|quieres)\b/i, 'voseo');
});
