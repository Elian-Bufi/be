/**
 * DL-239 (pedido de Dirección del 2026-12-10) · los permisos del vínculo, juntos: lo que se ofrece y lo que viene marcado
 * (las fotos de tus comidas sumadas, los hábitos siempre), lo que depende de qué, lo que se dice de cada cosa y el aviso
 * de que el profesional todavía no va a poder trabajar. TEST-PVJ-001 a 010; cada prueba dice la mutación que la pone en
 * rojo. Lo que pasa con la base (la evidencia en la misma transacción de API-CMP-02), en compartir.int-spec.ts.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { SE_RETIRAN_CON_CMP, SIN_DECISIONES_ANTERIORES, claveDe, eleccionCoherente, eleccionInicial, leerClave, loQueSePuedeCompartir, revisarLaEleccion, sePuedeElegir, versionDeLoQueSeComparte, type EstadoParaCompartir, type LoQueSeComparte } from './compartir';
import { CAPACIDADES_CONOCIDAS, CAPACIDAD_EVIDENCIA_AL_COMPARTIR, LARGO_MAXIMO_DE_LA_CABECERA, valorDeCapacidades } from './compatibilidad-de-clientes';
import { CompartirLoElegidoRequestSchema, DejarDeCompartirUnaCosaRequestSchema, LoQueSePuedeCompartirResponseSchema } from './contratos-compartir';
import { COPY_COMPARTIR as C, textosDeCompartir } from './copy-compartir';
import { COPY_VINCULO, sinAccesoPorAhoraPorque } from './copy-vinculo';
import {
  alternarCosa,
  avisoDeAhoraNo,
  avisoSinTrabajar,
  caminosDe,
  faltaParaTrabajar,
  lineaDeLoQueSeComparte,
  loQueNoCompartisPorAhora,
  marcadasAlAbrir,
  pedidoParaCompartir,
  porQueNoSePuedeMarcar,
  rechazoAlCompartir,
  sePuedeMarcarLaCosa,
  sinEsto,
  textoDelBotonDeCompartir,
  type CosaParaCompartir,
} from './permisos-del-vinculo';

const PAZ = '11111111-1111-4111-8111-111111111111';
const RUIZ = '22222222-2222-4222-8222-222222222222';
const C_PAZ = 'aaaaaaaa-0000-4000-8000-000000000001';
const C_RUIZ = 'aaaaaaaa-0000-4000-8000-000000000002';
const TEXTOS = { datosDeSalud: 'a3', resumen: 'res', resumenYPlan: 'resp', historiaAnterior: 'hia', habitos: 'hbt', fotosDeChequeo: 'fch', evidenciaVisual: 'evi' };

/** La persona acaba de aceptar a Paz (Nutrición); Ruiz la acompaña en Entrenamiento. Nunca decidió nada ni cargó hábitos. */
function estado(cambios: Partial<EstadoParaCompartir> = {}): EstadoParaCompartir {
  return {
    componentes: [
      { id: C_RUIZ, profesionalId: RUIZ, alcance: 'ENTRENAMIENTO', estado: 'ACEPTADO', inicio: '2026-03-01T00:00:00.000Z' },
      { id: C_PAZ, profesionalId: PAZ, alcance: 'NUTRICION', estado: 'ACEPTADO', inicio: '2026-12-10T00:00:00.000Z' },
    ],
    a3: { estado: 'NUNCA', desde: null },
    b2: new Map([[C_RUIZ, { vigente: true, textoId: 'b2', desde: '2026-03-01T00:00:00.000Z' }]]),
    textoDeB2: new Map([
      [C_RUIZ, 'b2'],
      [C_PAZ, 'b2'],
    ]),
    resumenes: { estado: 'NUNCA', version: null, renglones: [] },
    habitos: { estado: 'NUNCA', version: null, renglones: null, hayHabitos: false },
    historia: new Map(),
    textos: TEXTOS,
    decisiones: SIN_DECISIONES_ANTERIORES,
    evidencia: { ofrecida: true, porComponente: new Map() },
    fotos: { ofrecidas: true, profesionales: null, porProfesional: new Map() },
    ...cambios,
  };
}
const de = (items: readonly LoQueSeComparte[], clave: string) => items.find((i) => i.clave === clave);

test('TEST-PVJ-001 · al aceptar a Paz: todo junto, con las fotos de sus comidas y los hábitos aunque no haya ninguno', () => {
  // Mutación: no listar la evidencia, o volver a exigir hábitos cargados, la pone en rojo.
  const items = loQueSePuedeCompartir(estado(), C_PAZ);
  const tipos = items.map((i) => i.tipo);
  for (const t of ['HEALTH_DATA', 'AREA_CONSENT', 'SUMMARY', 'HABITS', 'CHECK_IN_PHOTOS', 'VISUAL_EVIDENCE'] as const) assert.ok(tipos.includes(t), t);
  const evi = de(items, claveDe.evidencia(C_PAZ));
  assert.deepEqual(evi && [evi.ofrecido, evi.dado, evi.textoId], [true, false, 'evi']);
  assert.equal(de(items, claveDe.habitos(PAZ))?.ofrecido, true);
});

test('TEST-PVJ-002 · nada marcado de más: las fotos de comidas y las de chequeo, nunca; lo demás, como antes', () => {
  // Mutación: preseleccionar la evidencia (o las fotos de chequeo) la pone en rojo.
  const items = loQueSePuedeCompartir(estado(), C_PAZ);
  const marcadas = eleccionInicial(items);
  assert.ok(!marcadas.has(claveDe.evidencia(C_PAZ)), 'las fotos de tus comidas, sin marcar');
  assert.ok(!marcadas.has(claveDe.fotos(PAZ)), 'las fotos de chequeo, sin marcar');
  for (const k of ['HEALTH_DATA', claveDe.area(C_PAZ), claveDe.habitos(PAZ), claveDe.resumen(PAZ, 'ENTRENAMIENTO')]) assert.ok(marcadas.has(k), k);
  // Tampoco «Compartir todo» las marca.
  assert.ok(!eleccionInicial(loQueSePuedeCompartir(estado(), null)).has(claveDe.evidencia(C_PAZ)));
});

test('TEST-PVJ-003 · las fotos de comidas piden la autorización de su área (dada o elegida), no el A3', () => {
  // Mutación: dejar elegirlas sin el B2, o pedirles el A3, la pone en rojo.
  const items = loQueSePuedeCompartir(estado(), C_PAZ);
  const k = claveDe.evidencia(C_PAZ);
  assert.equal(sePuedeElegir(items, new Set(), k), false, 'sin su área, no');
  assert.equal(sePuedeElegir(items, new Set([claveDe.area(C_PAZ)]), k), true, 'con su área elegida, sí, aun sin el A3');
  assert.deepEqual([...eleccionCoherente(items, new Set([k]))], [], 'sacar el área la saca');
  assert.deepEqual(revisarLaEleccion(items, [k], ['evi']), { ok: false, motivo: 'SIN_EL_B2' });
  assert.equal(revisarLaEleccion(items, [claveDe.area(C_PAZ), k], ['b2', 'evi']).ok, true);
  // Con el B2 vigente, sola.
  const conB2 = loQueSePuedeCompartir(estado({ b2: new Map([[C_PAZ, { vigente: true, textoId: 'b2', desde: '2026-12-10T00:00:00.000Z' }]]) }), C_PAZ);
  assert.equal(revisarLaEleccion(conB2, [k], ['evi']).ok, true);
});

test('TEST-PVJ-004 · dada, se lista como dada y no se ofrece; en otra área, o con un cliente que no la conoce, no existe', () => {
  // Mutación: ofrecer la evidencia a un vínculo de Entrenamiento, o listarla sin la capacidad, la pone en rojo.
  const dada = loQueSePuedeCompartir(estado({ evidencia: { ofrecida: true, porComponente: new Map([[C_PAZ, { desde: '2026-12-10T12:00:00.000Z' }]]) } }), C_PAZ);
  const evi = de(dada, claveDe.evidencia(C_PAZ));
  assert.deepEqual(evi && [evi.dado, evi.ofrecido, evi.desde], [true, false, '2026-12-10T12:00:00.000Z']);
  assert.ok(!loQueSePuedeCompartir(estado(), C_RUIZ).some((i) => i.tipo === 'VISUAL_EVIDENCE'), 'Entrenamiento no tiene fotos de comidas');
  const sinCapacidad = estado({ evidencia: undefined });
  assert.ok(!loQueSePuedeCompartir(sinCapacidad, C_PAZ).some((i) => i.tipo === 'VISUAL_EVIDENCE'));
  // Sin listarla, la versión es la de siempre; listada, cambia cuando se da.
  assert.equal(versionDeLoQueSeComparte(estado({ evidencia: { ofrecida: false, porComponente: new Map([[C_PAZ, { desde: 'x' }]]) } })), versionDeLoQueSeComparte(estado({ evidencia: undefined })));
  assert.notEqual(versionDeLoQueSeComparte(estado()), versionDeLoQueSeComparte(estado({ evidencia: { ofrecida: true, porComponente: new Map([[C_PAZ, { desde: 'x' }]]) } })));
  // Un vínculo pausado no la ofrece.
  const pausado = estado({ componentes: estado().componentes.map((c) => (c.id === C_PAZ ? { ...c, estado: 'PAUSADO' as const } : c)) });
  assert.ok(!loQueSePuedeCompartir(pausado, null).some((i) => i.tipo === 'VISUAL_EVIDENCE' && i.ofrecido));
});

test('TEST-PVJ-005 · la clave y el contrato de la evidencia', () => {
  // Mutación: aceptar una clave de evidencia con otra forma la pone en rojo.
  assert.deepEqual(leerClave(claveDe.evidencia(C_PAZ)), { tipo: 'VISUAL_EVIDENCE', componenteId: C_PAZ });
  assert.equal(leerClave('VISUAL_EVIDENCE:no-es-un-id'), null);
  assert.ok(CompartirLoElegidoRequestSchema.safeParse({ relationshipId: C_PAZ, expectedVersion: 'p1', acceptedTextIds: ['evi'], choices: [claveDe.evidencia(C_PAZ)] }).success);
  assert.ok(CAPACIDADES_CONOCIDAS.includes(CAPACIDAD_EVIDENCIA_AL_COMPARTIR));
  // Revisión del PR 396: se retiran desde «Quién ve qué» (API-CMP-03), como todo lo demás que se comparte.
  assert.ok(SE_RETIRAN_CON_CMP.has('VISUAL_EVIDENCE'));
  assert.ok(DejarDeCompartirUnaCosaRequestSchema.safeParse({ key: claveDe.evidencia(C_PAZ) }).success);
  assert.ok(!DejarDeCompartirUnaCosaRequestSchema.safeParse({ key: 'VISUAL_EVIDENCE:no-es-un-id' }).success);
  assert.ok(valorDeCapacidades(CAPACIDADES_CONOCIDAS).length <= LARGO_MAXIMO_DE_LA_CABECERA, 'todas juntas entran en la cabecera');
});

// ─── Lo que ve el cliente (API-CMP-01) ──────────────────────────────────────────────────────────────────────────────

const actor = (id: string, displayName: string) => ({ identityId: id, displayName });
const base = { since: null, given: false, offered: true, preselected: true };
const ITEMS: CosaParaCompartir[] = [
  { kind: 'HEALTH_DATA', key: 'HEALTH_DATA', textId: 'a3', ...base },
  { kind: 'AREA_CONSENT', key: `AREA_CONSENT:${C_PAZ}`, textId: 'b2', ...base, relationshipId: C_PAZ, professional: actor(PAZ, 'Lic. Sofía Paz'), scope: { code: 'NUTRICION', label: 'Nutrición' }, profileNotice: 'Aviso' },
  { kind: 'HABITS', key: `HABITS:${PAZ}`, textId: 'hbt', ...base, recipient: actor(PAZ, 'Lic. Sofía Paz') },
  { kind: 'VISUAL_EVIDENCE', key: `VISUAL_EVIDENCE:${C_PAZ}`, textId: 'evi', ...base, preselected: false, relationshipId: C_PAZ, professional: actor(PAZ, 'Lic. Sofía Paz'), scope: { code: 'NUTRICION', label: 'Nutrición' } },
];

test('TEST-PVJ-006 · la respuesta de API-CMP-01 con la evidencia es válida, y cada cosa dice qué y qué pasa sin ella', () => {
  // Mutación: un renglón sin su «Sin esto», o el área sin los formularios, la pone en rojo.
  assert.ok(LoQueSePuedeCompartirResponseSchema.safeParse({ data: { relationshipId: C_PAZ, version: 'p1', items: ITEMS, texts: [] } }).success);
  const [a3, area, habitos, evi] = ITEMS as [CosaParaCompartir, CosaParaCompartir, CosaParaCompartir, CosaParaCompartir];
  assert.match(lineaDeLoQueSeComparte(area), /responder los formularios que te mande Lic\. Sofía Paz/);
  assert.match(lineaDeLoQueSeComparte(habitos), /registro diario/);
  assert.match(lineaDeLoQueSeComparte(evi), /fotos de tus comidas/);
  assert.match(sinEsto(area), /^Sin esto, Lic\. Sofía Paz no puede ver tus datos de Nutrición ni mandarte formularios/);
  assert.match(sinEsto(a3), /^Sin esto, ningún profesional/);
  assert.match(sinEsto(evi), /no ve las fotos de tus comidas/);
});

test('TEST-PVJ-007 · qué se puede marcar en la pantalla, y por qué no', () => {
  // Mutación: dejar marcar la evidencia sin el área, o explicarlo con el A3, la pone en rojo.
  const evi = `VISUAL_EVIDENCE:${C_PAZ}`;
  assert.equal(sePuedeMarcarLaCosa(ITEMS, new Set(), evi), false);
  assert.equal(porQueNoSePuedeMarcar(ITEMS, new Set(), evi), C.pideElB2('Lic. Sofía Paz'));
  assert.equal(sePuedeMarcarLaCosa(ITEMS, new Set([`AREA_CONSENT:${C_PAZ}`]), evi), true);
  assert.equal(porQueNoSePuedeMarcar(ITEMS, new Set(), `HABITS:${PAZ}`), C.pideElA3);
  assert.equal(sePuedeMarcarLaCosa(ITEMS, new Set(['HEALTH_DATA']), `HABITS:${PAZ}`), true);
});

test('TEST-PVJ-008 · sin el A3 o sin su área, el aviso de que no va a poder trabajar, con el camino', () => {
  // Mutación: no avisar cuando queda afuera el área, o avisar con todo marcado, la pone en rojo.
  const todo = new Set(ITEMS.filter((i) => i.preselected).map((i) => i.key));
  assert.equal(avisoSinTrabajar(ITEMS, todo, 'Lic. Sofía Paz'), null, 'con el A3 y el área: nada que avisar');
  assert.equal(faltaParaTrabajar(ITEMS, todo), null);
  const sinArea = new Set([...todo].filter((k) => !k.startsWith('AREA_CONSENT')));
  const aviso = avisoSinTrabajar(ITEMS, sinArea, 'Lic. Sofía Paz');
  assert.equal(aviso?.titulo, 'Lic. Sofía Paz todavía no va a poder trabajar con tus datos');
  assert.deepEqual(aviso?.lineas, [C.sinTrabajar.faltaElArea('Nutrición'), C.sinTrabajar.camino]);
  // El lugar real: esta misma pantalla, que se abre desde el vínculo («Quién ve qué» no cambia ni el A3 ni el B2).
  assert.match(C.sinTrabajar.camino, /esta misma pantalla/);
  assert.match(C.sinTrabajar.camino, /vínculo/);
  assert.doesNotMatch(C.sinTrabajar.camino, /Quién ve qué/);
  // El botón abre la pantalla de permisos del vínculo al que le falta el área.
  assert.deepEqual(aviso?.vinculos, [C_PAZ]);
  // «Ahora no»: todo lo que falta, también el A3.
  assert.deepEqual(avisoDeAhoraNo(ITEMS, 'Lic. Sofía Paz')?.lineas, [C.sinTrabajar.faltaLaSalud, C.sinTrabajar.faltaElArea('Nutrición'), C.sinTrabajar.camino]);
  // Con el A3 y el área ya dados (se vuelve a la pantalla), «Ahora no» no tiene nada que avisar.
  const dados = ITEMS.map((i) => (i.kind === 'HEALTH_DATA' || i.kind === 'AREA_CONSENT' ? { ...i, given: true, offered: false } : i));
  assert.equal(avisoDeAhoraNo(dados, 'Lic. Sofía Paz'), null);
});

test('TEST-PVJ-009 · el profesional sin acceso: qué falta, con lo que ya ve de cada área, y nunca las fotos', () => {
  // Mutación: afirmar que falta el consentimiento de salud (sin «puede»), o nombrar las fotos, la pone en rojo.
  const v = (consentState: 'REQUIRED' | 'ACTIVE' | 'REVOKED', accessMode: 'BLOCKED' | 'CONTEXTUAL', label: string, relationshipState: 'ACEPTADO' | 'PAUSADO' | 'FINALIZADO' = 'ACEPTADO') => ({ relationshipState, consentState, accessMode, scope: { label } });
  assert.deepEqual(sinAccesoPorAhoraPorque([v('REQUIRED', 'BLOCKED', 'Nutrición'), v('REQUIRED', 'BLOCKED', 'Entrenamiento')]), [COPY_VINCULO.sinAccesoFaltaElArea('Nutrición y Entrenamiento'), COPY_VINCULO.sinAccesoAlActualizar]);
  assert.deepEqual(sinAccesoPorAhoraPorque([v('ACTIVE', 'BLOCKED', 'Nutrición')]), [COPY_VINCULO.sinAccesoPuedeFaltarLaSalud, COPY_VINCULO.sinAccesoAlActualizar]);
  assert.match(COPY_VINCULO.sinAccesoPuedeFaltarLaSalud, /puede faltar/);
  assert.deepEqual(sinAccesoPorAhoraPorque([v('REVOKED', 'BLOCKED', 'Nutrición')]), [COPY_VINCULO.sinAccesoRetiroElArea('Nutrición'), COPY_VINCULO.sinAccesoAlActualizar]);
  assert.deepEqual(sinAccesoPorAhoraPorque([v('ACTIVE', 'BLOCKED', 'Nutrición', 'PAUSADO')]), [COPY_VINCULO.sinAccesoPorAhora], 'sin un área aceptada, el texto general');
  for (const l of [COPY_VINCULO.sinAccesoFaltaElArea('Nutrición'), COPY_VINCULO.sinAccesoRetiroElArea('Nutrición'), COPY_VINCULO.sinAccesoPuedeFaltarLaSalud, COPY_VINCULO.sinAccesoAlActualizar]) assert.doesNotMatch(l, /foto/i);
});

test('TEST-PVJ-010 · el vocabulario de lo nuevo: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  // Mutación: un texto nuevo con alguna de esas palabras la pone en rojo.
  const nuevos = [...textosDeCompartir(), COPY_VINCULO.sinAccesoFaltaElArea('Nutrición'), COPY_VINCULO.sinAccesoRetiroElArea('Nutrición'), COPY_VINCULO.sinAccesoPuedeFaltarLaSalud, COPY_VINCULO.sinAccesoAlActualizar];
  for (const t of nuevos) assert.doesNotMatch(t, /cumplimiento|adherencia|volumen/i, t);
});

test('TEST-PVJ-011 · la elección de la pantalla, la misma en la APK y en el website', () => {
  // Mutación: marcar al abrir lo que pide el área sin el área, o no desmarcarlo al sacar el área, la pone en rojo.
  const evi = `VISUAL_EVIDENCE:${C_PAZ}`;
  const area = `AREA_CONSENT:${C_PAZ}`;
  const conEvi = ITEMS.map((i) => (i.kind === 'VISUAL_EVIDENCE' ? { ...i, preselected: true } : i));
  assert.deepEqual([...marcadasAlAbrir(ITEMS)], ['HEALTH_DATA', area, `HABITS:${PAZ}`], 'las fotos de comidas no vienen marcadas');
  // Desmarcar el área desmarca lo que la pide; desmarcar el A3, lo que pide el A3.
  const todas = new Set([...marcadasAlAbrir(conEvi), evi]);
  assert.ok(!alternarCosa(conEvi, todas, area).has(evi));
  assert.ok(!alternarCosa(conEvi, todas, 'HEALTH_DATA').has(`HABITS:${PAZ}`));
  assert.ok(alternarCosa(conEvi, new Set([area]), evi).has(evi));
  const p = { relationshipId: C_PAZ, version: 'p1', items: ITEMS, texts: [] };
  const pedido = pedidoParaCompartir(p, new Set(['HEALTH_DATA', area]));
  assert.deepEqual(pedido, { relationshipId: C_PAZ, expectedVersion: 'p1', acceptedTextIds: ['a3', 'b2'], choices: ['HEALTH_DATA', area] });
  assert.ok(CompartirLoElegidoRequestSchema.safeParse(pedido).success);
  // «Lo que no compartís por ahora»: lo ofrecido sin marcar, con lo que pasa sin cada cosa.
  const fuera = loQueNoCompartisPorAhora(p, new Set(['HEALTH_DATA', area]));
  assert.deepEqual(fuera.map((x) => x.cosa.key), [`HABITS:${PAZ}`, evi]);
  assert.match(fuera[0]!.sinEsto, /^Sin esto, Lic\. Sofía Paz no ve tus hábitos/);
  assert.equal(textoDelBotonDeCompartir(false), C.aceptarYCompartir);
  assert.equal(rechazoAlCompartir({ codigo: 'VERSION_CONFLICT' }).actualizar, true);
  assert.equal(rechazoAlCompartir({ codigo: 'ACTION_FORBIDDEN' }).privacidad, true);
  assert.equal(rechazoAlCompartir({ sinRespuesta: true }).reintentar, true);
});

test('TEST-PVJ-012 · cada superficie dice dónde se retira y se completa: la APK, «Quién ve qué»; el website, el vínculo y Privacidad', () => {
  // Mutación: que el website diga «Quién ve qué», o que la APK pierda su camino, la pone en rojo.
  const web = caminosDe('WEB');
  for (const t of Object.values(web)) {
    assert.doesNotMatch(t, /Quién ve qué|Perfil/, t);
    assert.match(t, /vínculo/, t);
    assert.match(t, /Privacidad/, t);
  }
  assert.equal(caminosDe('APK').caminoSinTrabajar, C.sinTrabajar.camino);
  const sinArea = new Set(['HEALTH_DATA']);
  assert.equal(avisoSinTrabajar(ITEMS, sinArea, 'Lic. Sofía Paz', 'WEB')?.lineas.at(-1), web.caminoSinTrabajar);
  assert.equal(avisoDeAhoraNo(ITEMS, 'Lic. Sofía Paz', 'WEB')?.lineas.at(-1), web.caminoSinTrabajar);
  assert.equal(avisoDeAhoraNo(ITEMS, 'Lic. Sofía Paz')?.lineas.at(-1), C.sinTrabajar.camino, 'sin superficie, la de la APK');
});
