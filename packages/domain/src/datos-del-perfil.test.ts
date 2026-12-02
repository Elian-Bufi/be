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
import { camposDelTelefono, COPY_DATOS_DEL_PERFIL as C, datosDelPerfilQueFaltan, enlaceDeWhatsApp, telefonoDesdeLoEscrito, telefonoLegible } from './datos-del-perfil';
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

test('DL-208 · ida y vuelta: los campos de un teléfono guardado vuelven a dar el mismo teléfono', () => {
  for (const t of ['5491155550000', '5493515550000', '541143210000']) {
    const campos = camposDelTelefono(t);
    const r = telefonoDesdeLoEscrito(campos.codigoDePais, campos.numero);
    if (t.startsWith('549')) assert.deepEqual(r, { ok: true, telefono: t }, t);
  }
  assert.deepEqual(camposDelTelefono('5491155550000'), { codigoDePais: '54', numero: '11 5555 0000' });
  assert.deepEqual(camposDelTelefono(null), { codigoDePais: '54', numero: '' }, 'sin teléfono, el código por omisión');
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
