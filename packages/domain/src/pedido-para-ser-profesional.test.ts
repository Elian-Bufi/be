/**
 * DL-210 · el pedido para ser profesional (API-SPR-01 a 05), sin la base: la forma de lo que pide la cuenta, la de lo que
 * incorpora Administración desde un pedido y el motivo de «No habilitar». Las reglas de lo profesional son las de la
 * incorporación (API-ADM-14): esta prueba lo comprueba con los mismos casos. Lo que hace la API con la base lo prueba la
 * integración (test/integration/pedido-para-ser-profesional.int-spec.ts).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluarIncorporacion, type IncorporarProfesionalRequest } from './incorporacion-de-profesionales';
import {
  COPY_SER_PROFESIONAL,
  datosDelPedidoParaElFormulario,
  evaluarIncorporacionDesdePedido,
  evaluarPedidoParaSerProfesional,
  IncorporarDesdePedidoRequestSchema,
  motivoDeNoHabilitar,
  PedirSerProfesionalRequestSchema,
  type PedirSerProfesionalRequest,
} from './pedido-para-ser-profesional';

const pedido: PedirSerProfesionalRequest = {
  professionalName: '  Lic.   Ana Sintética ',
  profileType: 'HEALTH_PROFESSIONAL',
  license: { number: ' MN 123456 ', jurisdiction: 'Ciudad Autónoma de Buenos Aires' },
  scopes: ['ANTROPOMETRIA', 'NUTRICION'],
  comment: '  Trabajo en un consultorio de Palermo.\r\nTeléfono: 11 5555 0000  ',
  replacesRequestId: null,
};
const codigos = (r: { ok: boolean; issues?: readonly { code: string; path: string }[] }) => (r.ok ? [] : (r.issues ?? []).map((i) => `${i.code}@${i.path}`));

test('DL-210 · un pedido completo sale normalizado, con las áreas en el orden del catálogo y los renglones del comentario', () => {
  assert.ok(PedirSerProfesionalRequestSchema.safeParse(pedido).success);
  assert.deepEqual(evaluarPedidoParaSerProfesional(pedido), {
    ok: true,
    nombre: 'Lic. Ana Sintética',
    tipo: 'SANITARIO',
    matricula: { numero: 'MN 123456', jurisdiccion: 'Ciudad Autónoma de Buenos Aires' },
    alcances: ['NUTRICION', 'ANTROPOMETRIA'],
    comentario: 'Trabajo en un consultorio de Palermo.\nTeléfono: 11 5555 0000',
  });
  // Sin comentario, o solo con espacios: null.
  assert.deepEqual(evaluarPedidoParaSerProfesional({ ...pedido, comment: '   ' }), { ...evaluarPedidoParaSerProfesional(pedido), comentario: null });
  // Un no sanitario, sin matrícula.
  const noSanitario = evaluarPedidoParaSerProfesional({ ...pedido, profileType: 'NON_HEALTH_PROFESSIONAL', license: null, scopes: ['ENTRENAMIENTO'] });
  assert.ok(noSanitario.ok && noSanitario.tipo === 'NO_SANITARIO' && noSanitario.matricula === null);
});

test('DL-210 · lo profesional del pedido tiene exactamente las reglas de la incorporación (los mismos issues, en el mismo orden)', () => {
  const casos: Partial<PedirSerProfesionalRequest>[] = [
    { professionalName: ' ' },
    { professionalName: 'x'.repeat(61) },
    { professionalName: 'Lic.​Oculta' },
    { license: null },
    { license: { number: ' ', jurisdiction: 'CABA' } },
    { license: { number: 'MN 1', jurisdiction: 'x'.repeat(81) } },
    { profileType: 'NON_HEALTH_PROFESSIONAL' },
    { scopes: [] },
    { scopes: ['NUTRICION', 'NUTRICION'] },
    { professionalName: '', license: null, scopes: [] },
  ];
  for (const cambio of casos) {
    const delPedido = codigos(evaluarPedidoParaSerProfesional({ ...pedido, ...cambio }));
    const incorporacion: IncorporarProfesionalRequest = { email: 'a@example.invalid', rationale: 'Verificada.', professionalName: pedido.professionalName, profileType: pedido.profileType, license: pedido.license, scopes: pedido.scopes, ...(cambio as object) };
    assert.ok(delPedido.length > 0, JSON.stringify(cambio));
    assert.deepEqual(delPedido, codigos(evaluarIncorporacion(incorporacion)), JSON.stringify(cambio));
    const desdePedido: Parameters<typeof evaluarIncorporacionDesdePedido>[0] = { professionalName: incorporacion.professionalName, profileType: incorporacion.profileType, license: incorporacion.license, scopes: incorporacion.scopes, rationale: 'Verificada.' };
    assert.deepEqual(codigos(evaluarIncorporacionDesdePedido(desdePedido)), delPedido, JSON.stringify(cambio));
  }
});

test('DL-210 · el comentario: hasta 1000 caracteres, sin invisibles; el motivo de «No habilitar», de 1 a 500', () => {
  assert.deepEqual(codigos(evaluarPedidoParaSerProfesional({ ...pedido, comment: 'x'.repeat(1001) })), ['COMMENT_TOO_LONG@comment']);
  assert.deepEqual(codigos(evaluarPedidoParaSerProfesional({ ...pedido, comment: 'hola\u0007' })), ['COMMENT_TOO_LONG@comment']);
  assert.equal(evaluarPedidoParaSerProfesional({ ...pedido, comment: 'x'.repeat(1000) }).ok, true);
  assert.ok(COPY_SER_PROFESIONAL.problema.COMMENT_TOO_LONG);
  assert.equal(motivoDeNoHabilitar('  Falta   la matrícula.  '), 'Falta la matrícula.');
  assert.equal(motivoDeNoHabilitar('   '), null);
  assert.equal(motivoDeNoHabilitar('x'.repeat(501)), null);
});

test('DL-210 · incorporar desde un pedido pide dónde se verificó; el cuerpo no lleva correo (es el de la cuenta del pedido)', () => {
  const cuerpo = { professionalName: 'Lic. Ana', profileType: 'HEALTH_PROFESSIONAL' as const, license: { number: 'MN 1', jurisdiction: 'CABA' }, scopes: ['NUTRICION' as const], rationale: ' ' };
  assert.deepEqual(codigos(evaluarIncorporacionDesdePedido(cuerpo)), ['RATIONALE_REQUIRED@rationale']);
  assert.equal(IncorporarDesdePedidoRequestSchema.safeParse({ ...cuerpo, email: 'a@example.invalid' }).success, false);
  assert.deepEqual(evaluarIncorporacionDesdePedido({ ...cuerpo, rationale: 'Registro sintético, 2026-12-02.' }), {
    ok: true,
    nombre: 'Lic. Ana',
    tipo: 'SANITARIO',
    matricula: { numero: 'MN 1', jurisdiccion: 'CABA' },
    alcances: ['NUTRICION'],
    fundamento: 'Registro sintético, 2026-12-02.',
  });
});

test('DL-210 · lo pedido carga el formulario tal cual, para corregirlo, volver a pedirlo o revisarlo', () => {
  assert.deepEqual(datosDelPedidoParaElFormulario({ professionalName: 'Lic. Ana', profileType: 'HEALTH_PROFESSIONAL', license: { number: 'MN 1', jurisdiction: 'CABA' }, scopes: ['ENTRENAMIENTO'] }), {
    nombre: 'Lic. Ana',
    sanitario: true,
    numero: 'MN 1',
    jurisdiccion: 'CABA',
    areas: ['ENTRENAMIENTO'],
  });
  assert.deepEqual(datosDelPedidoParaElFormulario({ professionalName: 'Ana', profileType: 'NON_HEALTH_PROFESSIONAL', license: null, scopes: ['NUTRICION'] }), { nombre: 'Ana', sanitario: false, numero: '', jurisdiccion: '', areas: ['NUTRICION'] });
});
