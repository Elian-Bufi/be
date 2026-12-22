import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearClienteBe } from './cliente-http';
import { COPY } from './copy';
import { VERSION_VIGENTE } from './textos';

interface Llamada {
  url: string;
  init: RequestInit;
}

function fetchFalso(status: number, cuerpo: unknown, llamadas: Llamada[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status });
  }) as unknown as typeof fetch;
}

const ALTA = {
  data: {
    identityId: '6f1c1a4e-0000-4000-8000-000000000001',
    registrationIntent: 'ADVISEE',
    accountOperationalState: 'OPERATIVA',
    createdAt: '2026-09-18T12:00:00.000Z',
  },
};

test('cliente: el registro envía A1 y A2 con la versión vigente, superficie e Idempotency-Key; nunca A3', async () => {
  const llamadas: Llamada[] = [];
  const cliente = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'APK', fetch: fetchFalso(201, ALTA, llamadas) });
  const r = await cliente.registrar({ correo: 'persona@example.invalid', contrasena: 'clave-sintetica-01', nombre: 'Persona Sintética' }, 'clave-de-prueba-01');
  assert.equal(r.ok, true);
  const [{ url, init }] = llamadas;
  assert.equal(url, 'https://api.example.invalid/api/v1/registrations');
  const encabezados = init.headers as Record<string, string>;
  assert.equal(encabezados['X-BE-Surface'], 'APK');
  assert.equal(encabezados['Idempotency-Key'], 'clave-de-prueba-01');
  assert.equal(init.credentials, 'omit');
  const cuerpo = JSON.parse(String(init.body));
  assert.deepEqual(cuerpo.termsAcceptance, { versionId: VERSION_VIGENTE.TERMINOS.id });
  assert.deepEqual(cuerpo.privacyAcknowledgement, { versionId: VERSION_VIGENTE.PRIVACIDAD_INFO.id });
  assert.equal(JSON.stringify(cuerpo).includes(VERSION_VIGENTE.DATOS_SALUD_BE.id), false);
  assert.equal(cuerpo.registrationIntent, 'ADVISEE');
  // DL-169 (UF-01): la cuenta nace con su nombre.
  assert.deepEqual(cuerpo.profile, { displayName: 'Persona Sintética' });
});

const LINEA_VACIA = {
  data: {
    period: { start: '2026-09-01', end: '2026-09-30', timeZone: 'America/Argentina/Buenos_Aires' },
    partialView: false,
    generatedAt: '2026-09-30T12:00:00.000Z',
    sourceDomains: ['NUTRITION'],
    totalMatching: 0,
    periodCounts: { byEventType: [], byQuality: [], recordedLate: 0 },
    sinceCounts: null,
    searchScope: 'WHOLE_PERIOD',
    entries: [],
  },
  page: { limit: 20, nextCursor: null, hasMore: false },
};

test('cliente: el texto buscado en la línea de tiempo viaja en el cuerpo de un POST, nunca en una URL (DL-127)', async () => {
  const llamadas: Llamada[] = [];
  const cliente = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'WEB', fetch: fetchFalso(200, LINEA_VACIA, llamadas) });
  const asesorado = '6f1c1a4e-0000-4000-8000-000000000002';
  const r = await cliente.buscarEnLineaDeTiempo('token', asesorado, { q: 'cena con nombre propio', periodStart: '2026-09-01', periodEnd: '2026-09-30', limit: 20 });
  assert.equal(r.ok, true);
  assert.equal(llamadas[0]!.url, `https://api.example.invalid/api/v1/advisees/${asesorado}/timeline/search`);
  assert.equal(llamadas[0]!.init.method, 'POST');
  assert.deepEqual(JSON.parse(String(llamadas[0]!.init.body)), { q: 'cena con nombre propio', periodStart: '2026-09-01', periodEnd: '2026-09-30', limit: 20 });
  // La consulta sin búsqueda: aunque el objeto traiga un `q` de más, solo las claves declaradas llegan a la URL.
  const conDeMas = { periodStart: '2026-09-01', q: 'cena con nombre propio' } as unknown as Parameters<typeof cliente.lineaDeTiempo>[2];
  await cliente.lineaDeTiempo('token', asesorado, conDeMas);
  assert.equal(llamadas[1]!.url, `https://api.example.invalid/api/v1/advisees/${asesorado}/timeline?periodStart=2026-09-01`);
  assert.equal(llamadas[1]!.init.body, undefined);
  assert.ok(llamadas.every((l) => !/nombre|propio|cena/i.test(l.url)));
  // DL-249: `counts` es una de las claves declaradas, así que llega a la API.
  await cliente.lineaDeTiempo('token', asesorado, { type: 'COORDINATION_NOTE_RECORDED', counts: 'matching', limit: '3' });
  assert.equal(llamadas[2]!.url, `https://api.example.invalid/api/v1/advisees/${asesorado}/timeline?type=COORDINATION_NOTE_RECORDED&counts=matching&limit=3`);
});

// ─── Lecturas compartidas (la carga rápida del website, 2026-12-09) ──────────────────────────────

/** Un fetch que responde cuando se lo pide: así dos lecturas quedan en vuelo a la vez. */
function fetchControlado() {
  const llamadas: { url: string; metodo: string; responder: (status: number, cuerpo: unknown) => void }[] = [];
  const fetch = ((url: string, init: RequestInit) =>
    new Promise<Response>((listo) => {
      llamadas.push({ url, metodo: String(init.method), responder: (status, cuerpo) => listo(new Response(JSON.stringify(cuerpo), { status })) });
    })) as unknown as typeof globalThis.fetch;
  return { fetch, llamadas };
}

const ASESORADO = '6f1c1a4e-0000-4000-8000-000000000003';
const FILTRO = { periodStart: '2026-09-01', periodEnd: '2026-09-30', limit: '1' };
const RUTA_DE_LA_LINEA = `/advisees/${ASESORADO}/timeline?periodStart=2026-09-01&periodEnd=2026-09-30&limit=1`;
const esperarUnTurno = () => new Promise((listo) => setTimeout(listo, 0));

test('lecturas compartidas: sin la opción (la APK), dos lecturas iguales a la vez salen dos veces, como siempre', async () => {
  const { fetch, llamadas } = fetchControlado();
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'APK', fetch });
  const a = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  const b = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 2);
  for (const l of llamadas) l.responder(200, LINEA_VACIA);
  assert.equal((await a).ok, true);
  assert.equal((await b).ok, true);
});

test('lecturas compartidas: dos lecturas iguales en vuelo salen una vez; una de datos de salud no se recuerda después', async () => {
  const { fetch, llamadas } = fetchControlado();
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'WEB', fetch, lecturasCompartidas: { recordarMs: 60_000, recordar: (ruta) => ruta === '/me' } });
  const a = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  const b = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  // Otra sesión, u otra consulta, es otra lectura.
  const deOtraSesion = cliente.lineaDeTiempo('otro-token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 2);
  assert.equal(llamadas[0]!.url, `/api/v1${RUTA_DE_LA_LINEA}`);
  for (const l of llamadas) l.responder(200, LINEA_VACIA);
  const [ra, rb] = await Promise.all([a, b, deOtraSesion]);
  assert.equal(ra.ok, true);
  // La misma respuesta, pero cada uno con su copia.
  assert.deepEqual(ra, rb);
  assert.notEqual(ra, rb);
  await esperarUnTurno();
  // La línea de tiempo no está en `recordar`: llegada la respuesta, se suelta, y la próxima vuelve a la API (DL-174).
  void cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 3);
});

test('lecturas compartidas: lo de la cuenta se recuerda un rato; un error no, y una escritura lo borra', async () => {
  const { fetch, llamadas } = fetchControlado();
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'WEB', fetch, lecturasCompartidas: { recordarMs: 60_000, recordar: (ruta) => ruta.startsWith('/advisees/') } });
  const primera = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  llamadas[0]!.responder(503, { error: { code: 'DEPENDENCY_UNAVAILABLE', message: 'x', requestId: 'r' } });
  assert.equal((await primera).ok, false);
  await esperarUnTurno();
  // Un error nunca se recuerda: se vuelve a pedir.
  const segunda = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 2);
  llamadas[1]!.responder(200, LINEA_VACIA);
  assert.equal((await segunda).ok, true);
  await esperarUnTurno();
  // Salió bien y `recordar` la acepta: dentro del rato, la misma respuesta sin ir a la API.
  assert.deepEqual(await cliente.lineaDeTiempo('token', ASESORADO, FILTRO), await segunda);
  assert.equal(llamadas.length, 2);
  // Una escritura olvida lo recordado.
  const escritura = cliente.marcarNovedadesVistas('token', ['n1']);
  await esperarUnTurno();
  llamadas[2]!.responder(200, {});
  await escritura;
  void cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 4);
  assert.equal(llamadas[3]!.metodo, 'GET');
});

test('lecturas compartidas: lo que cambia quien la pidió primero no le llega a quien se sumó ni a lo recordado', async () => {
  const { fetch, llamadas } = fetchControlado();
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'WEB', fetch, lecturasCompartidas: { recordarMs: 60_000, recordar: () => true } });
  const conUnaEntrada = { ...LINEA_VACIA, data: { ...LINEA_VACIA.data, totalMatching: 2 } };
  const primera = cliente.lineaDeTiempo('token', ASESORADO, FILTRO).then((r) => {
    // Quien la pidió primero la toca apenas llega (como un `sort` en el lugar).
    if (r.ok) (r.datos.data as { totalMatching: number }).totalMatching = 99;
    return r;
  });
  const sumada = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 1);
  llamadas[0]!.responder(200, conUnaEntrada);
  const [r1, r2] = await Promise.all([primera, sumada]);
  assert.equal(r1.ok && r1.datos.data.totalMatching, 99);
  assert.equal(r2.ok && r2.datos.data.totalMatching, 2);
  await esperarUnTurno();
  const recordada = await cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  assert.equal(recordada.ok && recordada.datos.data.totalMatching, 2);
  assert.equal(llamadas.length, 1);
});

test('lecturas compartidas: una lectura que estaba en vuelo mientras se escribía no queda recordada', async () => {
  const { fetch, llamadas } = fetchControlado();
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'WEB', fetch, lecturasCompartidas: { recordarMs: 60_000, recordar: () => true } });
  const lectura = cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  const escritura = cliente.marcarNovedadesVistas('token', ['n1']);
  await esperarUnTurno();
  llamadas[1]!.responder(200, {});
  await escritura;
  // La lectura salió antes de la escritura: puede traer lo de antes. Llega bien, pero no se recuerda.
  llamadas[0]!.responder(200, LINEA_VACIA);
  assert.equal((await lectura).ok, true);
  await esperarUnTurno();
  void cliente.lineaDeTiempo('token', ASESORADO, FILTRO);
  await esperarUnTurno();
  assert.equal(llamadas.length, 3);
});

test('cliente: una respuesta 2xx con otra forma no se interpreta (validación de contrato)', async () => {
  const cliente = crearClienteBe({ baseUrl: '/api/v1', superficie: 'WEB', fetch: fetchFalso(201, { data: { identityId: 'x', rol: 'ADMIN' } }) });
  const r = await cliente.registrar({ correo: 'a@example.invalid', contrasena: 'clave-sintetica-01', nombre: 'Ana Sintética' }, 'clave-de-prueba-01');
  assert.deepEqual(r, { ok: false, tipo: 'API', status: 201, codigo: 'RESPUESTA_NO_RECONOCIDA', issues: [] });
});

test('cliente: un ErrorEnvelope se traduce a su código e issues, sin exponer el mensaje del servidor', async () => {
  const cliente = crearClienteBe({
    baseUrl: '/api/v1',
    superficie: 'WEB',
    fetch: fetchFalso(400, { error: { code: 'INVALID_REQUEST', message: 'x', details: { issues: [{ code: 'CREDENCIAL_DEMASIADO_CORTA', path: 'identity.localCredential' }] } } }),
  });
  const r = await cliente.registrar({ correo: 'a@example.invalid', contrasena: 'corta', nombre: 'Ana Sintética' }, 'clave-de-prueba-01');
  assert.deepEqual(r, { ok: false, tipo: 'API', status: 400, codigo: 'INVALID_REQUEST', issues: [{ code: 'CREDENCIAL_DEMASIADO_CORTA', path: 'identity.localCredential' }] });
});

test('cliente: sin respuesta de red el resultado es RED (incierto), nunca éxito', async () => {
  const cliente = crearClienteBe({
    baseUrl: '/api/v1',
    superficie: 'WEB',
    fetch: (async () => {
      throw new TypeError('sin conexión');
    }) as unknown as typeof fetch,
  });
  assert.deepEqual(await cliente.consultarCuenta('token'), { ok: false, tipo: 'RED' });
});

test('cliente: el cierre envía la versión de consecuencias mostrada y confirmación explícita, con Bearer', async () => {
  const llamadas: Llamada[] = [];
  const cliente = crearClienteBe({
    baseUrl: '/api/v1',
    superficie: 'WEB',
    fetch: fetchFalso(201, { data: { id: 'c1', identityId: 'i1', accountOperationalState: 'CERRADA', requestedAt: '2026-09-18T12:00:00.000Z' } }, llamadas),
  });
  const r = await cliente.solicitarCierre('token-sintetico', 'clave-de-prueba-02');
  assert.equal(r.ok, true);
  assert.equal((llamadas[0].init.headers as Record<string, string>).Authorization, 'Bearer token-sintetico');
  assert.deepEqual(JSON.parse(String(llamadas[0].init.body)), {
    consequencesAcknowledgement: { versionId: VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE.id },
    confirmed: true,
  });
});

test('copy: sin frases prohibidas por el 10 (10-B02, 10-ADD, 10-B10)', () => {
  const todo = JSON.stringify(COPY) + COPY.resumenDeErrores(2);
  for (const prohibida of ['Aceptar todo', 'ya tiene una cuenta', 'usuario inexistente', 'contraseña incorrecta', 'incompleta', 'Eliminar todos mis datos', 'Borrar historia', 'fueron borrados']) {
    assert.equal(todo.includes(prohibida), false, prohibida);
  }
  assert.equal(COPY.loginFallido, 'No pudimos verificar los datos de acceso.');
  assert.notEqual(COPY.a1Texto, COPY.a2Texto);
});

/**
 * Las dos colecciones de la familia ANT viven en rutas distintas y el legajo no las intercambia: la de las
 * registradas «no es una vía residual para leer un draft» (09v16:1718). Una pantalla que pida el borrador por la ruta
 * equivocada recibe un 404 y se ve como si no hubiera nada, que es justo lo que pasó una vez. Esta prueba fija a qué
 * ruta va cada método del cliente, que es donde ese error se cuela.
 */
test('cliente ANT: cada operación va a la ruta que declara el 09, y las dos colecciones no se cruzan', async () => {
  const rutas: string[] = [];
  const registrar = (): typeof fetch =>
    (async (url: string) => {
      rutas.push(new URL(url).pathname + new URL(url).search);
      // La forma de la respuesta no importa acá: lo que se verifica es a dónde fue la llamada.
      return new Response('{}', { status: 500 });
    }) as unknown as typeof fetch;
  const cliente = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'WEB', fetch: registrar() });
  const ase = '6f1c1a4e-0000-4000-8000-000000000001';
  const eval1 = '6f1c1a4e-0000-4000-8000-000000000002';
  const med = '6f1c1a4e-0000-4000-8000-000000000003';

  await cliente.crearEvaluacionAntropometrica(
    't',
    ase,
    { occurredAt: '2026-09-18T12:00:00.000Z', specificationVersionId: eval1, source: { type: 'DIRECT_CAPTURE' }, directMeasurements: [{ metricCode: 'peso', value: 1, unit: 'kg' }] },
    'k',
  );
  await cliente.crearBorradorAntropometrico('t', ase, {}, 'k');
  await cliente.listarBorradoresAntropometricos('t', ase);
  await cliente.listarEvaluacionesAntropometricas('t', ase);
  await cliente.consultarEvaluacionAntropometrica('t', eval1);
  await cliente.consultarBorradorAntropometrico('t', eval1);
  await cliente.guardarBorradorAntropometrico('t', eval1, { expectedVersion: 'v1', directMeasurements: [] });
  await cliente.registrarEvaluacionAntropometrica('t', eval1, 'v1', 'k');
  await cliente.corregirMedicion('t', eval1, { targetId: med, reason: 'x', magnitude: { value: 1, unit: 'kg' } }, 'k');
  await cliente.anularMedicion('t', med, { reason: 'x' }, 'k');
  await cliente.evolucionAntropometrica('t', ase, { metric: 'peso', periodStart: '2026-09-01', periodEnd: '2026-09-18' });

  assert.deepEqual(rutas, [
    `/api/v1/advisees/${ase}/anthropometry/evaluations`,
    `/api/v1/advisees/${ase}/anthropometry/evaluation-drafts`,
    `/api/v1/advisees/${ase}/anthropometry/evaluation-drafts`,
    `/api/v1/advisees/${ase}/anthropometry/evaluations`,
    `/api/v1/anthropometry/evaluations/${eval1}`,
    `/api/v1/anthropometry/evaluation-drafts/${eval1}`,
    `/api/v1/anthropometry/evaluation-drafts/${eval1}`,
    `/api/v1/anthropometry/evaluation-drafts/${eval1}/register`,
    `/api/v1/anthropometry/evaluations/${eval1}/corrections`,
    `/api/v1/anthropometry/measurements/${med}/annulments`,
    `/api/v1/advisees/${ase}/anthropometry/progress?metric=peso&periodStart=2026-09-01&periodEnd=2026-09-18`,
  ]);
});

const SESION_ABIERTA = {
  data: {
    session: { id: '6f1c1a4e-0000-4000-8000-0000000000a1', expiresAt: '2026-10-20T08:00:00.000Z', renewable: false, accessToken: 'token-sintetico', tokenType: 'Bearer' },
    actor: { identityId: '6f1c1a4e-0000-4000-8000-000000000001', accountOperationalState: 'OPERATIVA' },
  },
};

test('DL-147: el website manda credenciales solo en las operaciones de sesión (abrir, reanudar, cerrar); la APK nunca', async () => {
  const web: Llamada[] = [];
  const clienteWeb = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'WEB', fetch: fetchFalso(201, SESION_ABIERTA, web) });
  await clienteWeb.iniciarSesion('persona@example.invalid', 'clave-sintetica-01');
  await clienteWeb.iniciarSesionConGoogle('id-token-sintetico');
  await clienteWeb.reanudarSesion();
  await clienteWeb.finalizarSesion('token-sintetico');
  await clienteWeb.cerrarTodasLasSesiones('token-sintetico');
  assert.deepEqual(
    web.map((l) => [l.init.method, l.url.replace('https://api.example.invalid/api/v1', ''), l.init.credentials]),
    [
      ['POST', '/auth/sessions', 'include'],
      ['POST', '/auth/federated/google/sessions', 'include'],
      ['POST', '/auth/sessions/resume', 'include'],
      ['DELETE', '/auth/sessions/current', 'include'],
      ['DELETE', '/auth/sessions', 'include'],
    ],
  );
  // La reanudación no lleva Bearer ni cuerpo: la autentica la cookie, y la cabecera de superficie fuerza la verificación previa de CORS.
  const reanudacion = web[2].init.headers as Record<string, string>;
  assert.equal(reanudacion.Authorization, undefined);
  assert.equal(reanudacion['X-BE-Surface'], 'WEB');
  assert.equal(web[2].init.body, undefined);

  // Cualquier otra operación del website sigue sin credenciales.
  const otra: Llamada[] = [];
  await crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'WEB', fetch: fetchFalso(200, { data: {} }, otra) }).consultarCuenta('token-sintetico');
  assert.equal(otra[0].init.credentials, 'omit');

  // La APK no manda ni recibe cookies, ni siquiera al abrir la sesión.
  const apk: Llamada[] = [];
  const clienteApk = crearClienteBe({ baseUrl: 'https://api.example.invalid/api/v1', superficie: 'APK', fetch: fetchFalso(201, SESION_ABIERTA, apk) });
  await clienteApk.iniciarSesion('persona@example.invalid', 'clave-sintetica-01');
  await clienteApk.finalizarSesion('token-sintetico');
  assert.deepEqual(apk.map((l) => l.init.credentials), ['omit', 'omit']);
});
