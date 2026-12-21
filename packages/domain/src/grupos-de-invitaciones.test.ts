/**
 * DL-243 (ratificada por Dirección el 2026-12-18): invitar a varias áreas a la vez. Las pruebas del dominio, TEST-INVG-001
 * a 006; las de la API están en test/integration/grupos-de-invitaciones.int-spec.ts (TEST-INVG-020 a 032).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Alcance } from './alcance';
import { crearClienteBe } from './cliente-http';
import { CompartirLoElegidoRequestSchema, LoQueSePuedeCompartirResponseSchema } from './contratos-compartir';
import {
  AreasParaInvitarResponseSchema,
  CrearGrupoDeInvitacionesRequestSchema,
  EstadoDeInvitacionSchema,
  GrupoDeInvitacionesCreadoResponseSchema,
  GrupoDeInvitacionesSchema,
  GrupoUsadoResponseSchema,
  InvitacionEnLaListaSchema,
  ListaDeInvitacionesResponseSchema,
  VistaPreviaDelGrupoResponseSchema,
} from './contratos-invitaciones';
import { COPY_INVITACION } from './copy-vinculo';
import {
  areasALaVista,
  areasDelGrupo,
  areasMarcadasAlInvitar,
  estadoDelGrupo,
  estadoEnLaLista,
  ordenDeUso,
  planDeUso,
  puedeInvitarConEstasAreas,
  resultadoDelUso,
  usadoPorQuienConsulta,
} from './grupos-de-invitaciones';
import { documentoOpenApi, erroresDeclarados, OPERACIONES } from './openapi';

const TOKEN = randomBytes(32).toString('base64url');
const N: Alcance = 'NUTRICION';
const E: Alcance = 'ENTRENAMIENTO';
const A: Alcance = 'ANTROPOMETRIA';

test('TEST-INVG-001 · las áreas del grupo: sin repetir, de 1 a 3, y Antropometría acompañada', () => {
  assert.deepEqual(areasDelGrupo([N]), { ok: true, areas: [N] });
  assert.deepEqual(areasDelGrupo([E]), { ok: true, areas: [E] });
  // En el orden del catálogo, pida como pida.
  assert.deepEqual(areasDelGrupo([A, N]), { ok: true, areas: [N, A] });
  assert.deepEqual(areasDelGrupo([A, E, N]), { ok: true, areas: [N, E, A] });
  // Antropometría sola, nunca.
  assert.deepEqual(areasDelGrupo([A]), { ok: false, problemas: [{ code: 'SCOPE_NEEDS_COMPANION', path: 'scopes' }] });
  // Repetida: la segunda, con su ruta. Y todos los problemas a la vez.
  assert.deepEqual(areasDelGrupo([N, N]), { ok: false, problemas: [{ code: 'SCOPE_REPEATED', path: 'scopes[1].code' }] });
  assert.deepEqual(areasDelGrupo([A, A]), {
    ok: false,
    problemas: [
      { code: 'SCOPE_REPEATED', path: 'scopes[1].code' },
      { code: 'SCOPE_NEEDS_COMPANION', path: 'scopes' },
    ],
  });
  // De 1 a 3.
  assert.equal(areasDelGrupo([]).ok, false);
  assert.equal(areasDelGrupo([N, E, A, N]).ok, false);
  // El contrato: de 1 a 3 áreas, cada una con su finalidad, sin campos de más.
  const pedido = (scopes: unknown) => CrearGrupoDeInvitacionesRequestSchema.safeParse({ scopes }).success;
  assert.ok(pedido([{ code: 'NUTRICION', purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }]));
  assert.ok(!pedido([]));
  assert.ok(!pedido(Array.from({ length: 4 }, () => ({ code: 'NUTRICION', purpose: 'x' }))));
  assert.ok(!pedido([{ code: 'NUTRICION' }]));
  assert.ok(!CrearGrupoDeInvitacionesRequestSchema.safeParse({ scopes: [{ code: 'NUTRICION', purpose: 'x', extra: 1 }] }).success);
});

test('TEST-INVG-002 · qué viene marcado al invitar y cuándo se deshabilita Antropometría', () => {
  // Al abrir: todas las habilitadas, marcadas.
  assert.deepEqual(areasMarcadasAlInvitar([N, E, A]), [
    { area: N, marcada: true, habilitada: true },
    { area: E, marcada: true, habilitada: true },
    { area: A, marcada: true, habilitada: true },
  ]);
  // Antropometría se puede desmarcar sola.
  assert.deepEqual(areasMarcadasAlInvitar([N, A], [N]), [
    { area: N, marcada: true, habilitada: true },
    { area: A, marcada: false, habilitada: true },
  ]);
  // Sin Nutrición ni Entrenamiento marcadas: Antropometría, desmarcada y deshabilitada.
  assert.deepEqual(areasMarcadasAlInvitar([N, E, A], [A]), [
    { area: N, marcada: false, habilitada: true },
    { area: E, marcada: false, habilitada: true },
    { area: A, marcada: false, habilitada: false },
  ]);
  // Con una de las dos marcada, vuelve a estar habilitada (y marcada si el profesional la tenía marcada).
  assert.deepEqual(areasMarcadasAlInvitar([N, E, A], [E, A])[2], { area: A, marcada: true, habilitada: true });
  // Las áreas sin habilitación no aparecen; habilitado solo en Antropometría, no puede invitar.
  assert.deepEqual(areasMarcadasAlInvitar([A]), [{ area: A, marcada: false, habilitada: false }]);
  assert.equal(puedeInvitarConEstasAreas([A]), false);
  assert.equal(puedeInvitarConEstasAreas([]), false);
  assert.equal(puedeInvitarConEstasAreas([E, A]), true);
  // API-INV-07: el contrato de las áreas para invitar.
  assert.ok(
    AreasParaInvitarResponseSchema.safeParse({ data: { areas: [{ scope: { code: 'NUTRICION', label: 'Nutrición' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }] } }).success,
  );
  assert.ok(AreasParaInvitarResponseSchema.safeParse({ data: { areas: [] } }).success);
});

test('TEST-INVG-003 · el estado derivado del grupo y el de cada área en la lista', () => {
  const ahora = new Date('2026-12-18T12:00:00.000Z');
  const antes = new Date(ahora.getTime() - 1);
  const despues = new Date(ahora.getTime() + 1);
  assert.equal(estadoDelGrupo({ resolucion: null, venceEn: despues }, ahora), 'PENDING');
  assert.equal(estadoDelGrupo({ resolucion: null, venceEn: ahora }, ahora), 'EXPIRED');
  assert.equal(estadoDelGrupo({ resolucion: null, venceEn: antes }, ahora), 'EXPIRED');
  assert.equal(estadoDelGrupo({ resolucion: 'USADO', venceEn: antes }, ahora), 'USED');
  assert.equal(estadoDelGrupo({ resolucion: 'ANULADO', venceEn: despues }, ahora), 'REVOKED');
  assert.equal(estadoDelGrupo({ resolucion: 'ANULADO', venceEn: antes }, ahora), 'REVOKED');
  // En la lista, un área salteada es SKIPPED; las demás, como siempre.
  assert.equal(estadoEnLaLista({ resolucion: 'SALTEADA', venceEn: antes }, ahora), 'SKIPPED');
  assert.equal(estadoEnLaLista({ resolucion: 'USADA', venceEn: antes }, ahora), 'USED');
  assert.equal(estadoEnLaLista({ resolucion: 'REVOCADA', venceEn: despues }, ahora), 'REVOKED');
  assert.equal(estadoEnLaLista({ resolucion: null, venceEn: despues }, ahora), 'PENDING');
  assert.equal(estadoEnLaLista({ resolucion: null, venceEn: ahora }, ahora), 'EXPIRED');
  // SKIPPED es solo de la lista: el estado de API-INV-04 no cambia.
  assert.ok(!EstadoDeInvitacionSchema.safeParse('SKIPPED').success);
  const enLaLista = {
    invitationId: '6f1c1a4e-0000-4000-8000-000000000001',
    scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' },
    purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO',
    state: 'SKIPPED',
    createdAt: '2026-12-18T12:00:00.000Z',
    expiresAt: '2026-12-25T12:00:00.000Z',
    usedAt: null,
    revokedAt: null,
    relationshipRequestId: null,
    groupId: '6f1c1a4e-0000-4000-8000-000000000002',
    skippedAt: '2026-12-19T12:00:00.000Z',
    skipReason: 'VINCULO_VIGENTE',
  };
  assert.ok(InvitacionEnLaListaSchema.safeParse(enLaLista).success);
  assert.ok(ListaDeInvitacionesResponseSchema.safeParse({ data: [enLaLista], page: { limit: 20, nextCursor: null, hasMore: false } }).success);
  assert.ok(!InvitacionEnLaListaSchema.safeParse({ ...enLaLista, skipReason: 'OTRO' }).success);
  const { groupId: _sinGrupo, ...sinGrupo } = enLaLista;
  assert.ok(!InvitacionEnLaListaSchema.safeParse(sinGrupo).success, 'groupId es obligatorio (null si es suelta)');
});

test('TEST-INVG-004 · el orden de uso y la regla de acompañar al usar', () => {
  const todas = new Set<Alcance>([N, E, A]);
  const ninguno = new Set<Alcance>();
  assert.deepEqual(ordenDeUso([A, E, N]), [N, E, A]);
  // Todo entra.
  assert.deepEqual(planDeUso({ areas: [A, N], disponibles: todas, conVinculo: ninguno }), [
    { area: N, decision: 'USAR' },
    { area: A, decision: 'USAR' },
  ]);
  // Un vínculo vigente saltea esa área; Antropometría igual entra, porque queda Nutrición con ese profesional.
  assert.deepEqual(planDeUso({ areas: [N, E, A], disponibles: todas, conVinculo: new Set([E]) }), [
    { area: N, decision: 'USAR' },
    { area: E, decision: 'SALTEAR', motivo: 'VINCULO_VIGENTE' },
    { area: A, decision: 'USAR' },
  ]);
  // Con vínculo en Nutrición y el grupo de Nutrición y Antropometría: Antropometría entra (la acompaña el vínculo).
  assert.deepEqual(planDeUso({ areas: [N, A], disponibles: todas, conVinculo: new Set([N]) }), [
    { area: N, decision: 'SALTEAR', motivo: 'VINCULO_VIGENTE' },
    { area: A, decision: 'USAR' },
  ]);
  // También la acompaña un vínculo en un área que no está en el grupo.
  assert.deepEqual(planDeUso({ areas: [N, A], disponibles: new Set([A]), conVinculo: new Set([E]) }), [
    { area: N, decision: 'SALTEAR', motivo: 'AREA_NO_DISPONIBLE' },
    { area: A, decision: 'USAR' },
  ]);
  // El profesional perdió Nutrición y no hay vínculo: Antropometría se saltea, y no entra ninguna (el mismo 404).
  const sinCompania = planDeUso({ areas: [N, A], disponibles: new Set([A]), conVinculo: ninguno });
  assert.deepEqual(sinCompania, [
    { area: N, decision: 'SALTEAR', motivo: 'AREA_NO_DISPONIBLE' },
    { area: A, decision: 'SALTEAR', motivo: 'SIN_AREA_QUE_ACOMPANE' },
  ]);
  assert.equal(resultadoDelUso(sinCompania), 'NINGUNA_DISPONIBLE');
  assert.deepEqual(areasALaVista(sinCompania), []);
  // Todas con vínculo: el 409 de siempre.
  const conVinculo = planDeUso({ areas: [N, E], disponibles: todas, conVinculo: new Set([N, E]) });
  assert.equal(resultadoDelUso(conVinculo), 'TODAS_CON_VINCULO');
  assert.deepEqual(areasALaVista(conVinculo).map((d) => d.area), [N, E]);
  // Un área perdida no se muestra; la de la propia persona (ya trabajan juntos), sí.
  const mixto = planDeUso({ areas: [N, E, A], disponibles: new Set([N, A]), conVinculo: new Set([N]) });
  assert.deepEqual(mixto, [
    { area: N, decision: 'SALTEAR', motivo: 'VINCULO_VIGENTE' },
    { area: E, decision: 'SALTEAR', motivo: 'AREA_NO_DISPONIBLE' },
    { area: A, decision: 'USAR' },
  ]);
  assert.deepEqual(areasALaVista(mixto).map((d) => d.area), [N, A]);
  assert.equal(resultadoDelUso(mixto), 'USAR');
  // Una suelta de Antropometría sigue sirviendo sola: la regla de acompañar es del grupo.
  assert.deepEqual(planDeUso({ areas: [A], disponibles: todas, conVinculo: ninguno, acompaniar: false }), [{ area: A, decision: 'USAR' }]);
  assert.deepEqual(planDeUso({ areas: [A], disponibles: todas, conVinculo: ninguno }), [{ area: A, decision: 'SALTEAR', motivo: 'SIN_AREA_QUE_ACOMPANE' }]);
});

test('TEST-INVG-005 · el contrato de API-INV-06 a 10: rutas, idempotencia, límite de intentos y el token solo al crear', () => {
  const op = (id: string) => OPERACIONES.find((o) => o.id === id);
  const ids = ['API-INV-06', 'API-INV-07', 'API-INV-08', 'API-INV-09', 'API-INV-10'];
  assert.deepEqual(
    ids.map((id) => `${id} ${op(id)?.metodo.toUpperCase()} ${op(id)?.ruta}`),
    [
      'API-INV-06 POST /relationship-invitation-groups',
      'API-INV-07 GET /relationship-invitation-groups/scopes',
      'API-INV-08 POST /relationship-invitation-groups/preview',
      'API-INV-09 POST /relationship-invitation-groups/claim',
      'API-INV-10 POST /relationship-invitation-groups/{groupId}/revoke',
    ],
  );
  assert.deepEqual(ids.map((id) => op(id)?.idempotencia), [true, false, false, true, true]);
  // Ver y usar cuentan en el mismo límite que API-INV-04 y 05, y responden el mismo 404.
  for (const id of ['API-INV-08', 'API-INV-09']) {
    assert.deepEqual(erroresDeclarados(id)['429'], ['RATE_LIMITED'], id);
    assert.ok(erroresDeclarados(id)['404']?.includes('RESOURCE_NOT_FOUND'), id);
  }
  assert.deepEqual(op('API-INV-09')?.exitos.map((e) => e.status), [201, 200]);
  for (const codigo of ['INVITATION_EXPIRED', 'INVITATION_USED', 'INVITATION_REVOKED', 'COUNTERPART_NOT_ELIGIBLE']) {
    assert.ok(erroresDeclarados('API-INV-09')['422']?.includes(codigo), codigo);
  }
  assert.ok(erroresDeclarados('API-INV-09')['409']?.includes('RESOURCE_CONFLICT'));
  for (const codigo of ['SCOPE_NOT_AVAILABLE', 'PURPOSE_REQUIRED', 'VALIDATION_FAILED']) assert.ok(erroresDeclarados('API-INV-06')['422']?.includes(codigo), codigo);
  assert.ok(erroresDeclarados('API-INV-10')['404']?.includes('RESOURCE_NOT_FOUND'));
  assert.ok(erroresDeclarados('API-INV-10')['422']?.includes('INVITATION_USED'));
  // La lista acepta el filtro SKIPPED.
  const doc = documentoOpenApi() as { paths: Record<string, Record<string, { parameters?: { name: string; schema: { enum?: string[] } }[]; responses: Record<string, unknown> }>> };
  assert.ok(doc.paths['/relationship-invitations']?.get?.parameters?.find((p) => p.name === 'state')?.schema.enum?.includes('SKIPPED'));
  // El token y el código, solo en el 201 de crear el grupo.
  const respuestas = (ruta: string, metodo: string) => JSON.stringify(doc.paths[ruta]?.[metodo]?.responses ?? {});
  assert.match(respuestas('/relationship-invitation-groups', 'post'), /"token"/);
  for (const [ruta, metodo] of [
    ['/relationship-invitation-groups/scopes', 'get'],
    ['/relationship-invitation-groups/preview', 'post'],
    ['/relationship-invitation-groups/claim', 'post'],
    ['/relationship-invitation-groups/{groupId}/revoke', 'post'],
  ] as const) {
    assert.doesNotMatch(respuestas(ruta, metodo), /"token"/, `${metodo} ${ruta}`);
  }
  assert.ok(!('token' in GrupoDeInvitacionesSchema.shape) && !('code' in GrupoDeInvitacionesSchema.shape));
  const vista = VistaPreviaDelGrupoResponseSchema.shape.data.shape;
  assert.ok(!('token' in vista) && !('code' in vista) && !('professionalId' in vista));
  // Las formas: el grupo creado (token de 43 y código XXXX-XXXX) y el grupo usado (la versión también en la deduplicada).
  const invitacion = {
    invitationId: '6f1c1a4e-0000-4000-8000-000000000001',
    scope: { code: 'NUTRICION', label: 'Nutrición' },
    purpose: 'ACOMPANAMIENTO_NUTRICIONAL',
    state: 'PENDING',
    createdAt: '2026-12-18T12:00:00.000Z',
    expiresAt: '2026-12-25T12:00:00.000Z',
    usedAt: null,
    revokedAt: null,
    relationshipRequestId: null,
    groupId: '6f1c1a4e-0000-4000-8000-000000000002',
    skippedAt: null,
    skipReason: null,
  };
  const creado = { data: { groupId: invitacion.groupId, state: 'PENDING', createdAt: invitacion.createdAt, expiresAt: invitacion.expiresAt, invitations: [invitacion], token: TOKEN, code: 'ABCD-EFGH' } };
  assert.ok(GrupoDeInvitacionesCreadoResponseSchema.safeParse(creado).success);
  assert.ok(!GrupoDeInvitacionesCreadoResponseSchema.safeParse({ data: { ...creado.data, code: 'ABCDEFGH' } }).success);
  assert.ok(!GrupoDeInvitacionesCreadoResponseSchema.safeParse({ data: { ...creado.data, invitations: [] } }).success);
  const usado = {
    data: {
      requests: [{ scope: { code: 'NUTRICION', label: 'Nutrición' }, relationshipRequestId: '6f1c1a4e-0000-4000-8000-000000000003', version: 'v1', deduplicated: true }],
      skipped: [{ scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' }, reason: 'ALREADY_LINKED' }],
    },
  };
  assert.ok(GrupoUsadoResponseSchema.safeParse(usado).success);
  // La persona no ve el motivo de un área que el profesional perdió: solo ALREADY_LINKED.
  assert.ok(!GrupoUsadoResponseSchema.safeParse({ data: { ...usado.data, skipped: [{ scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' }, reason: 'AREA_NO_DISPONIBLE' }] } }).success);
  assert.ok(!GrupoUsadoResponseSchema.safeParse({ data: { ...usado.data, requests: [] } }).success);
});

test('TEST-INVG-005 · el cliente: rutas, Idempotency-Key y el secreto siempre en el cuerpo; API-CMP-01 y 02 con varios componentes', async () => {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const fetchFalso = (async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    return new Response(JSON.stringify({ error: { code: 'RESOURCE_NOT_FOUND', message: 'x' } }), { status: 404 });
  }) as unknown as typeof fetch;
  const cliente = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'WEB', fetch: fetchFalso });
  await cliente.crearGrupoDeInvitaciones('sesion', [N, A], 'clave-de-prueba-01');
  await cliente.areasParaInvitar('sesion');
  await cliente.verInvitacionOGrupo('sesion', { token: TOKEN });
  await cliente.usarInvitacionOGrupo('sesion', { code: 'ABCD-EFGH' }, 'clave-de-prueba-02');
  await cliente.anularGrupoDeInvitaciones('sesion', 'grupo-1', 'clave-de-prueba-03');
  await cliente.loQueSePuedeCompartir('sesion', ['c-1', 'c-2']);
  await cliente.loQueSePuedeCompartir('sesion', 'c-1');
  assert.deepEqual(
    llamadas.map((l) => `${l.init.method} ${l.url.replace('https://api.example.invalid/api/v1', '')}`),
    [
      'POST /relationship-invitation-groups',
      'GET /relationship-invitation-groups/scopes',
      'POST /relationship-invitation-groups/preview',
      'POST /relationship-invitation-groups/claim',
      'POST /relationship-invitation-groups/grupo-1/revoke',
      'GET /me/sharing-proposal?relationshipIds=c-1,c-2',
      'GET /me/sharing-proposal?relationshipId=c-1',
    ],
  );
  assert.deepEqual(JSON.parse(String(llamadas[0]?.init.body)), {
    scopes: [
      { code: 'NUTRICION', purpose: 'ACOMPANAMIENTO_NUTRICIONAL' },
      { code: 'ANTROPOMETRIA', purpose: 'EVALUACION_ANTROPOMETRICA' },
    ],
  });
  const clave = (i: number) => (llamadas[i]?.init.headers as Record<string, string>)['Idempotency-Key'];
  assert.deepEqual([0, 1, 2, 3, 4].map(clave), ['clave-de-prueba-01', undefined, undefined, 'clave-de-prueba-02', 'clave-de-prueba-03']);
  assert.deepEqual(JSON.parse(String(llamadas[2]?.init.body)), { token: TOKEN });
  assert.deepEqual(JSON.parse(String(llamadas[3]?.init.body)), { code: 'ABCD-EFGH' });
  assert.deepEqual(JSON.parse(String(llamadas[4]?.init.body)), {});
  for (const l of llamadas) assert.ok(!l.url.includes(TOKEN) && !l.url.includes('ABCD'), l.url);

  // API-CMP-02: relationshipId o relationshipIds, uno de los dos; de 1 a 3, sin repetir.
  const base = { expectedVersion: 'p1a2b3', acceptedTextIds: [], choices: ['HEALTH_DATA'] };
  const id = (n: number) => `6f1c1a4e-0000-4000-8000-00000000000${n}`;
  const pide = (p: Record<string, unknown>) => CompartirLoElegidoRequestSchema.safeParse({ ...base, ...p }).success;
  assert.ok(pide({ relationshipId: null }));
  assert.ok(pide({ relationshipId: id(1) }));
  assert.ok(pide({ relationshipIds: [id(1), id(2), id(3)] }));
  assert.ok(!pide({}));
  assert.ok(!pide({ relationshipId: id(1), relationshipIds: [id(2)] }));
  assert.ok(!pide({ relationshipId: null, relationshipIds: [id(2)] }));
  assert.ok(!pide({ relationshipIds: [] }));
  assert.ok(!pide({ relationshipIds: [id(1), id(1)] }));
  assert.ok(!pide({ relationshipIds: [id(1), id(2), id(3), id(4)] }));
  // API-CMP-01: relationshipIds solo si se pidió así (la APK vigente no lo ve).
  const propuesta = { relationshipId: null, version: base.expectedVersion, items: [], texts: [] };
  assert.ok(LoQueSePuedeCompartirResponseSchema.safeParse({ data: propuesta }).success);
  assert.ok(LoQueSePuedeCompartirResponseSchema.safeParse({ data: { ...propuesta, relationshipIds: [id(1), id(2)] } }).success);
});

test('TEST-INVG-006 · los textos con varias áreas', () => {
  assert.equal(COPY_INVITACION.teInvitaA('Lucía', ['Nutrición']), 'Lucía te invita a acompañarte en Nutrición.');
  assert.equal(COPY_INVITACION.teInvitaA('Lucía', ['Nutrición', 'Antropometría']), 'Lucía te invita a acompañarte en Nutrición y Antropometría.');
  assert.equal(
    COPY_INVITACION.teInvitaA('Lucía', ['Nutrición', 'Entrenamiento', 'Antropometría']),
    'Lucía te invita a acompañarte en Nutrición, Entrenamiento y Antropometría.',
  );
  // El de una sola área no cambia: la APK vigente lo usa.
  assert.equal(COPY_INVITACION.teInvita('Lucía', 'Nutrición'), COPY_INVITACION.teInvitaA('Lucía', ['Nutrición']));
  assert.equal(COPY_INVITACION.yaTrabajanJuntos(['Entrenamiento']), 'En Entrenamiento ya trabajan juntos.');
  assert.equal(COPY_INVITACION.yaTrabajanJuntos(['Nutrición', 'Entrenamiento']), 'En Nutrición y Entrenamiento ya trabajan juntos.');
  assert.equal(COPY_INVITACION.antropometriaAcompaniada, 'Antropometría va con Nutrición o Entrenamiento.');
  assert.equal(COPY_INVITACION.estado.SKIPPED, 'Salteada');
  assert.equal(COPY_INVITACION.motivoDelSalteo.VINCULO_VIGENTE, 'ya tenían vínculo');
  assert.equal(COPY_INVITACION.motivoDelSalteo.AREA_NO_DISPONIBLE, 'no estaba disponible');
  assert.match(COPY_INVITACION.mensajeDeVariasAreas(['Nutrición', 'Antropometría'], 'https://x/invitacion#t=y', 'ABCD-EFGH', '25/12'), /seguimiento de Nutrición y Antropometría en BE/);
  // Sin las palabras que BE no usa.
  const todos = JSON.stringify(COPY_INVITACION) + COPY_INVITACION.teInvitaA('L', ['a', 'b']) + COPY_INVITACION.yaTrabajanJuntos(['a']);
  for (const prohibida of [/cumplimiento/i, /adherencia/i, /volumen/i]) assert.doesNotMatch(todos, prohibida);
});

test('TEST-INVG-007 · API-INV-08 usedByYou: solo quien lo usó lo ve en true; nadie más se entera de quién fue', () => {
  const persona = '6f1c1a4e-0000-4000-8000-0000000000aa';
  const otra = '6f1c1a4e-0000-4000-8000-0000000000bb';
  // Usado por la persona: ella ve true (también con otras mayúsculas); otra persona, o el profesional, false.
  assert.equal(usadoPorQuienConsulta({ estado: 'USED', actorDelUso: persona }, persona), true);
  assert.equal(usadoPorQuienConsulta({ estado: 'USED', actorDelUso: persona.toUpperCase() }, persona), true);
  assert.equal(usadoPorQuienConsulta({ estado: 'USED', actorDelUso: persona }, otra), false);
  // Sin usar (pendiente, anulado o vencido): false para todos.
  for (const estado of ['PENDING', 'REVOKED', 'EXPIRED'] as const) {
    assert.equal(usadoPorQuienConsulta({ estado, actorDelUso: null }, persona), false);
    assert.equal(usadoPorQuienConsulta({ estado, actorDelUso: persona }, persona), false);
  }
  assert.equal(usadoPorQuienConsulta({ estado: 'USED', actorDelUso: null }, persona), false);
  // El contrato lo exige siempre, como booleano, y nunca trae quién lo usó.
  const vista = VistaPreviaDelGrupoResponseSchema.shape.data;
  const base = {
    professional: { displayName: 'Profesional' },
    areas: [{ scope: { code: 'NUTRICION', label: 'Nutrición' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL', status: 'TO_REQUEST' }],
    expiresAt: '2026-12-25T12:00:00.000Z',
    state: 'USED',
  };
  assert.equal(vista.safeParse({ ...base, usedByYou: true }).success, true);
  assert.equal(vista.safeParse(base).success, false);
  assert.equal(vista.safeParse({ ...base, usedByYou: 'true' }).success, false);
  assert.equal(vista.safeParse({ ...base, usedByYou: true, usedBy: persona }).success, false);
  assert.ok(!('usedBy' in vista.shape) && !('actorId' in vista.shape));
});
