/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo, la parte pura: el permiso propio dentro de «compartir» (aparte, por
 * profesional y nunca marcado), el comparador (qué fechas, la cortina con teclado), lo que pide un chequeo nuevo, el texto
 * del consentimiento y el vocabulario. Cada prueba dice la mutación que la pone en rojo. Lo que pasa con la base y la API
 * (borrar borra el archivo, retirar corta, el profesional sin permiso no recibe nada, las rutas vencen y los avisos no llevan
 * fotos), en test/integration/fotos-de-chequeo.int-spec.ts.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  SIN_DECISIONES_ANTERIORES,
  claveDe,
  eleccionInicial,
  leerClave,
  loQueSePuedeCompartir,
  revisarLaEleccion,
  sePuedeElegir,
  versionDeLoQueSeComparte,
  type ComponenteParaCompartir,
  type EstadoParaCompartir,
  type FotosParaCompartir,
} from './compartir';
import { CAPACIDAD_FOTOS_DE_CHEQUEO, CAPACIDADES_CONOCIDAS, capacidadesDeclaradas } from './compatibilidad-de-clientes';
import { CompartirLoElegidoRequestSchema, DejarDeCompartirUnaCosaRequestSchema, LoQueSePuedeCompartirResponseSchema } from './contratos-compartir';
import { FotosParaElProfesionalResponseSchema, GuardarChequeoRequestSchema } from './contratos-fotos-de-chequeo';
import { FinalidadDeMedioSchema, IntencionDeSubidaRequestSchema } from './contratos-medios';
import { COPY_COMPARTIR } from './copy-compartir';
import { terminosProhibidosDeEntrenamientoEn } from './copy-entrenamiento';
import { terminosProhibidosEn } from './copy-nutricion';
import {
  COPY_FOTOS_DE_CHEQUEO,
  LIMITES_DE_FOTOS_DE_CHEQUEO,
  NOMBRE_DE_LA_POSE,
  POSES_DE_CHEQUEO,
  comparacionInicial,
  chequeosConLaPose,
  diasEntreChequeos,
  elegirFecha,
  moverLaCortina,
  posesComparables,
  problemasDelChequeo,
  textosDeFotosDeChequeo,
  type ChequeoParaComparar,
} from './fotos-de-chequeo';
import { OPERACIONES } from './openapi';
import { CATALOGO_DE_TEXTOS, VERSION_VIGENTE, VERSIONES_PROPUESTAS } from './textos';

const PAZ = '11111111-1111-4111-8111-111111111111';
const RUIZ = '22222222-2222-4222-8222-222222222222';
const C_PAZ = 'aaaaaaaa-0000-4000-8000-000000000001';
const C_RUIZ = 'aaaaaaaa-0000-4000-8000-000000000002';
const comp = (id: string, profesionalId: string, alcance: ComponenteParaCompartir['alcance'], estado: ComponenteParaCompartir['estado'] = 'ACEPTADO'): ComponenteParaCompartir => ({ id, profesionalId, alcance, estado, inicio: '2026-11-01T00:00:00.000Z' });
const TEXTO_DE_LAS_FOTOS = VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.id;
const PRENDIDAS: FotosParaCompartir = { ofrecidas: true, profesionales: null, porProfesional: new Map() };

/** Una persona con A3 que nunca decidió nada, con Paz (Nutrición) y Ruiz (Entrenamiento). */
function estado(cambios: Partial<EstadoParaCompartir> = {}): EstadoParaCompartir {
  return {
    componentes: [comp(C_PAZ, PAZ, 'NUTRICION'), comp(C_RUIZ, RUIZ, 'ENTRENAMIENTO')],
    a3: { estado: 'VIGENTE', desde: '2026-11-01T00:00:00.000Z' },
    b2: new Map([
      [C_PAZ, { vigente: true, textoId: 'b2', desde: '2026-11-01T00:00:00.000Z' }],
      [C_RUIZ, { vigente: true, textoId: 'b2', desde: '2026-11-01T00:00:00.000Z' }],
    ]),
    textoDeB2: new Map([
      [C_PAZ, 'b2'],
      [C_RUIZ, 'b2'],
    ]),
    resumenes: { estado: 'NUNCA', version: null, renglones: [] },
    habitos: { estado: 'NUNCA', version: null, renglones: null, hayHabitos: true },
    historia: new Map(),
    textos: { datosDeSalud: 'a3', resumen: 'res', resumenYPlan: 'resp', historiaAnterior: 'hia', habitos: 'hbt', fotosDeChequeo: TEXTO_DE_LAS_FOTOS },
    decisiones: SIN_DECISIONES_ANTERIORES,
    fotos: PRENDIDAS,
    ...cambios,
  };
}

// ─── El permiso propio ──────────────────────────────────────────────────────────────────────────────────────────────

test('DL-235 · las fotos son una cosa aparte, una por profesional, con su texto propio, y NUNCA vienen marcadas (ni al aceptar el vínculo)', () => {
  // Mutación: `preseleccionado: !dado` en la rama de las fotos, o meterlas en PIDEN_EL_A3 sin texto propio.
  for (const alAceptar of [null, C_PAZ]) {
    const items = loQueSePuedeCompartir(estado(), alAceptar);
    const fotos = items.filter((i) => i.tipo === 'CHECK_IN_PHOTOS');
    assert.deepEqual(fotos.map((f) => f.clave), alAceptar ? [claveDe.fotos(PAZ)] : [claveDe.fotos(PAZ), claveDe.fotos(RUIZ)]);
    for (const f of fotos) {
      assert.equal(f.ofrecido, true);
      assert.equal(f.preseleccionado, false, 'nunca preseleccionada');
      assert.equal(f.textoId, TEXTO_DE_LAS_FOTOS);
    }
    // Lo demás que nunca decidió sí viene marcado: las fotos no.
    const marcadas = eleccionInicial(items);
    assert.ok(marcadas.size > 0);
    for (const f of fotos) assert.equal(marcadas.has(f.clave), false);
  }
  // El texto es otro que el de cualquier otra cosa: aceptar el resto no las da.
  const items = loQueSePuedeCompartir(estado(), null);
  const otros = new Set(items.filter((i) => i.tipo !== 'CHECK_IN_PHOTOS').map((i) => i.textoId));
  assert.equal(otros.has(TEXTO_DE_LAS_FOTOS), false);
});

test('DL-235 · elegir las fotos pide su texto y el A3; sin el A3, no se pueden elegir', () => {
  // Mutación: sacar CHECK_IN_PHOTOS de PIDEN_EL_A3.
  const items = loQueSePuedeCompartir(estado(), null);
  const clave = claveDe.fotos(PAZ);
  assert.equal(revisarLaEleccion(items, [clave], []).ok, false);
  assert.deepEqual(revisarLaEleccion(items, [clave], [TEXTO_DE_LAS_FOTOS]).ok, true);
  const sinA3 = loQueSePuedeCompartir(estado({ a3: { estado: 'NUNCA', desde: null } }), null);
  assert.equal(sePuedeElegir(sinA3, new Set(), clave), false);
  assert.deepEqual(revisarLaEleccion(sinA3, [clave], [TEXTO_DE_LAS_FOTOS]), { ok: false, motivo: 'SIN_EL_A3' });
});

test('DL-235 · apagadas, o para un cliente que no las conoce, no se listan y la versión de lo que se vio es la de siempre', () => {
  // Mutación: sumar `fch:` a la versión aunque `ofrecidas` sea falso (una APK vieja recibiría 409 siempre).
  const sin = estado({ fotos: undefined });
  const apagadas = estado({ fotos: { ofrecidas: false, profesionales: null, porProfesional: new Map([[PAZ, { estado: 'ACTIVA', version: 1, desde: '2026-12-01T00:00:00.000Z' }]]) } });
  assert.equal(loQueSePuedeCompartir(sin, null).some((i) => i.tipo === 'CHECK_IN_PHOTOS'), false);
  assert.equal(loQueSePuedeCompartir(apagadas, null).some((i) => i.tipo === 'CHECK_IN_PHOTOS'), false);
  assert.equal(versionDeLoQueSeComparte(apagadas), versionDeLoQueSeComparte(sin));
  // Prendidas, dar o retirar cambia la versión (la pantalla vuelve a leer).
  const dadas = estado({ fotos: { ...PRENDIDAS, porProfesional: new Map([[PAZ, { estado: 'ACTIVA', version: 1, desde: '2026-12-01T00:00:00.000Z' }]]) } });
  const retiradas = estado({ fotos: { ...PRENDIDAS, porProfesional: new Map([[PAZ, { estado: 'RETIRADA', version: 2, desde: '2026-12-02T00:00:00.000Z' }]]) } });
  assert.notEqual(versionDeLoQueSeComparte(dadas), versionDeLoQueSeComparte(estado()));
  assert.notEqual(versionDeLoQueSeComparte(dadas), versionDeLoQueSeComparte(retiradas));
});

test('DL-235 · dadas, se listan como dadas y no se ofrecen; retiradas, se ofrecen de nuevo y tampoco vuelven marcadas', () => {
  const dadas = loQueSePuedeCompartir(estado({ fotos: { ...PRENDIDAS, porProfesional: new Map([[PAZ, { estado: 'ACTIVA', version: 1, desde: '2026-12-01T00:00:00.000Z' }]]) } }), null);
  const paz = dadas.find((i) => i.clave === claveDe.fotos(PAZ))!;
  assert.deepEqual([paz.dado, paz.ofrecido, paz.desde], [true, false, '2026-12-01T00:00:00.000Z']);
  const retiradas = loQueSePuedeCompartir(estado({ fotos: { ...PRENDIDAS, porProfesional: new Map([[PAZ, { estado: 'RETIRADA', version: 2, desde: '2026-12-02T00:00:00.000Z' }]]) } }), null);
  const otraVez = retiradas.find((i) => i.clave === claveDe.fotos(PAZ))!;
  assert.deepEqual([otraVez.dado, otraVez.ofrecido, otraVez.preseleccionado], [false, true, false]);
});

test('DL-235 · el interruptor por profesional: a uno sin la función no se le ofrecen; si ya las veía, se listan para poder retirarlas', () => {
  const soloPaz: FotosParaCompartir = { ofrecidas: true, profesionales: new Set([PAZ]), porProfesional: new Map([[RUIZ, { estado: 'ACTIVA', version: 1, desde: '2026-12-01T00:00:00.000Z' }]]) };
  const items = loQueSePuedeCompartir(estado({ fotos: soloPaz }), null).filter((i) => i.tipo === 'CHECK_IN_PHOTOS');
  assert.deepEqual(items.map((i) => [i.profesionalId, i.dado, i.ofrecido]), [
    [PAZ, false, true],
    [RUIZ, true, false],
  ]);
  // Un profesional con el vínculo terminado no aparece.
  const terminado = loQueSePuedeCompartir(estado({ componentes: [comp(C_PAZ, PAZ, 'NUTRICION'), comp(C_RUIZ, RUIZ, 'ENTRENAMIENTO', 'FINALIZADO')] }), null);
  assert.deepEqual(terminado.filter((i) => i.tipo === 'CHECK_IN_PHOTOS').map((i) => i.profesionalId), [PAZ]);
});

test('DL-235 · la clave de las fotos se lee, se elige con API-CMP-02 y se retira con API-CMP-03; la respuesta la lista con su texto', () => {
  const clave = claveDe.fotos(PAZ);
  assert.deepEqual(leerClave(clave), { tipo: 'CHECK_IN_PHOTOS', profesionalId: PAZ });
  assert.ok(CompartirLoElegidoRequestSchema.safeParse({ relationshipId: null, expectedVersion: 'pabc', acceptedTextIds: [TEXTO_DE_LAS_FOTOS], choices: [clave] }).success);
  assert.ok(DejarDeCompartirUnaCosaRequestSchema.safeParse({ key: clave }).success);
  assert.equal(DejarDeCompartirUnaCosaRequestSchema.safeParse({ key: 'CHECK_IN_PHOTOS:otra-cosa' }).success, false);
  const respuesta = {
    data: {
      relationshipId: null,
      version: 'pabc',
      items: [{ kind: 'CHECK_IN_PHOTOS', key: clave, given: false, since: null, offered: true, preselected: false, textId: TEXTO_DE_LAS_FOTOS, recipient: { identityId: PAZ, displayName: 'Lic. Paz' } }],
      texts: [{ id: TEXTO_DE_LAS_FOTOS, kind: 'CHECK_IN_PHOTOS', title: 't', text: 'x', textHash: VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.hash, effectiveFrom: '2026-12-07T00:00:00.000Z', approval: 'PENDING_APPROVAL' }],
    },
  };
  assert.ok(LoQueSePuedeCompartirResponseSchema.safeParse(respuesta).success);
});

test('DL-235 · el texto del permiso: propuesto, con su hash, y dice qué, con quién, para qué, que se retira y que nunca va en avisos, correo ni a una IA', () => {
  const v = VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS;
  // Dirección lo ratificó el 2026-12-10; sigue propuesto hasta la validación jurídica, con el aviso de demostración.
  assert.ok(VERSIONES_PROPUESTAS.has(v.id), 'pendiente de validación jurídica');
  assert.equal(v.hash, createHash('sha256').update(v.texto, 'utf8').digest('hex'));
  assert.equal(CATALOGO_DE_TEXTOS.filter((t) => t.tipo === 'FOTOS_DE_CHEQUEO_COMPARTIDAS').length, 1);
  assert.doesNotMatch(v.texto, /a ratificar/);
  for (const dice of [/Texto propuesto, pendiente de validación jurídica\./, /[Dd]emostración/,/frente, de perfil y de espalda/, /solo con el profesional/, /Para qué/, /dejar de compartirlas cuando quieras/, /avisos del teléfono ni en el correo/, /ninguna inteligencia artificial/, /foto retirada/, /15 minutos/, /nunca viene marcado/]) {
    assert.match(v.texto, dice);
  }
});

test('DL-235 · la capacidad de la APK nueva se conoce y se lee de la cabecera', () => {
  assert.ok((CAPACIDADES_CONOCIDAS as readonly string[]).includes(CAPACIDAD_FOTOS_DE_CHEQUEO));
  assert.ok(capacidadesDeclaradas(`review-charts-2,${CAPACIDAD_FOTOS_DE_CHEQUEO}`).has(CAPACIDAD_FOTOS_DE_CHEQUEO));
});

// ─── El comparador ──────────────────────────────────────────────────────────────────────────────────────────────────

const CHEQUEOS: ChequeoParaComparar[] = [
  { id: 'c3', fecha: '2026-12-04', poses: ['FRONT', 'SIDE', 'BACK'] },
  { id: 'c1', fecha: '2026-10-06', poses: ['FRONT'] },
  { id: 'c2', fecha: '2026-11-06', poses: ['FRONT', 'SIDE'] },
];

test('DL-235 · al entrar se comparan el chequeo más viejo y el más nuevo de esa pose; cambiar de pose conserva el par si lo tiene', () => {
  assert.deepEqual(chequeosConLaPose(CHEQUEOS, 'FRONT').map((c) => c.id), ['c1', 'c2', 'c3']);
  assert.deepEqual(comparacionInicial(CHEQUEOS, 'FRONT'), { antes: 'c1', despues: 'c3' });
  assert.deepEqual(comparacionInicial(CHEQUEOS, 'SIDE'), { antes: 'c2', despues: 'c3' });
  assert.deepEqual(comparacionInicial(CHEQUEOS, 'BACK'), { antes: null, despues: 'c3' });
  assert.deepEqual(comparacionInicial([], 'FRONT'), { antes: null, despues: null });
  // El par c2-c3 tiene perfil: pasar de Frente a Perfil no cambia las fechas.
  assert.deepEqual(comparacionInicial(CHEQUEOS, 'SIDE', { antes: 'c2', despues: 'c3' }), { antes: 'c2', despues: 'c3' });
  // c1 no tiene perfil: se vuelve al más viejo y al más nuevo de esa pose.
  assert.deepEqual(comparacionInicial(CHEQUEOS, 'SIDE', { antes: 'c1', despues: 'c3' }), { antes: 'c2', despues: 'c3' });
  assert.deepEqual(posesComparables(CHEQUEOS), ['FRONT', 'SIDE']);
});

test('DL-235 · elegir otra fecha la suma sin perder el orden «antes» y «después»; tocar una elegida no cambia nada', () => {
  const par = { antes: 'c2', despues: 'c3' };
  assert.deepEqual(elegirFecha(CHEQUEOS, 'FRONT', par, 'c1'), { antes: 'c1', despues: 'c3' });
  assert.deepEqual(elegirFecha(CHEQUEOS, 'FRONT', { antes: 'c1', despues: 'c2' }, 'c3'), { antes: 'c1', despues: 'c3' });
  assert.deepEqual(elegirFecha(CHEQUEOS, 'FRONT', par, 'c2'), par);
  // Una fecha sin esa pose no se elige.
  assert.deepEqual(elegirFecha(CHEQUEOS, 'BACK', { antes: null, despues: 'c3' }, 'c1'), { antes: null, despues: 'c3' });
  assert.deepEqual(elegirFecha(CHEQUEOS, 'FRONT', { antes: null, despues: 'c3' }, 'c1'), { antes: 'c1', despues: 'c3' });
  assert.equal(diasEntreChequeos('2026-11-06', '2026-12-04'), 28);
  assert.equal(diasEntreChequeos('2026-12-04', '2026-11-06'), 28);
});

test('DL-235 · la cortina se maneja con teclado, de 0 a 100: flechas de a 2, Re Pág y Av Pág de a 10, Inicio y Fin; otra tecla no la mueve', () => {
  assert.equal(moverLaCortina(50, 'ArrowRight'), 52);
  assert.equal(moverLaCortina(50, 'ArrowUp'), 52);
  assert.equal(moverLaCortina(50, 'ArrowLeft'), 48);
  assert.equal(moverLaCortina(50, 'ArrowDown'), 48);
  assert.equal(moverLaCortina(50, 'PageUp'), 60);
  assert.equal(moverLaCortina(50, 'PageDown'), 40);
  assert.equal(moverLaCortina(50, 'Home'), 0);
  assert.equal(moverLaCortina(50, 'End'), 100);
  assert.equal(moverLaCortina(99, 'PageUp'), 100);
  assert.equal(moverLaCortina(1, 'ArrowLeft'), 0);
  assert.equal(moverLaCortina(50, 'Enter'), null);
  assert.equal(moverLaCortina(Number.NaN, 'ArrowRight'), 52);
});

// ─── Un chequeo nuevo ───────────────────────────────────────────────────────────────────────────────────────────────

test('DL-235 · un chequeo lleva de una a tres fotos, una por pose y sin repetir la foto, con una fecha de hoy hasta un año atrás', () => {
  const m = (n: number) => `bbbbbbbb-0000-4000-8000-00000000000${n}`;
  assert.deepEqual(problemasDelChequeo({ takenOn: '2026-12-07', photos: [{ pose: 'FRONT', mediaId: m(1) }] }, '2026-12-07'), []);
  assert.deepEqual(problemasDelChequeo({ takenOn: '2026-12-08', photos: [{ pose: 'FRONT', mediaId: m(1) }] }, '2026-12-07'), [{ code: 'CHECK_IN_DATE_IN_THE_FUTURE', path: 'takenOn' }]);
  assert.deepEqual(problemasDelChequeo({ takenOn: '2025-12-06', photos: [{ pose: 'FRONT', mediaId: m(1) }] }, '2026-12-07'), [{ code: 'CHECK_IN_DATE_TOO_OLD', path: 'takenOn' }]);
  assert.deepEqual(problemasDelChequeo({ takenOn: '2025-12-07', photos: [{ pose: 'FRONT', mediaId: m(1) }] }, '2026-12-07'), []);
  assert.deepEqual(
    problemasDelChequeo({ takenOn: '2026-12-07', photos: [{ pose: 'FRONT', mediaId: m(1) }, { pose: 'FRONT', mediaId: m(1) }] }, '2026-12-07'),
    [
      { code: 'CHECK_IN_POSE_REPEATED', path: 'photos[1].pose' },
      { code: 'MEDIA_REFERENCE_REPEATED', path: 'photos[1].mediaId' },
    ],
  );
  assert.equal(GuardarChequeoRequestSchema.safeParse({ takenOn: '2026-12-07', photos: [] }).success, false);
  assert.equal(GuardarChequeoRequestSchema.safeParse({ takenOn: '2026-12-07', photos: POSES_DE_CHEQUEO.map((pose, i) => ({ pose, mediaId: m(i) })) }).success, true);
  assert.equal(LIMITES_DE_FOTOS_DE_CHEQUEO.fotosPorChequeo, 3);
  assert.equal(LIMITES_DE_FOTOS_DE_CHEQUEO.temporizadorSegundos, 5);
});

test('DL-235 · la foto se sube por los medios de siempre, aportada por la persona, y la retirada no trae ningún dato', () => {
  assert.ok(FinalidadDeMedioSchema.options.includes('CHECK_IN_PHOTO'));
  assert.ok(IntencionDeSubidaRequestSchema.safeParse({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/jpeg', byteSize: 1000, provenance: 'PERSON_PROVIDED', authorship: null }).success);
  const retirada = { data: { photos: [{ photoId: 'f1', status: 'WITHDRAWN' }], expiresAt: '2026-12-07T12:15:00.000Z' } };
  assert.ok(FotosParaElProfesionalResponseSchema.safeParse(retirada).success);
  // Una retirada con una ruta (o cualquier dato) no pasa: nunca se reemplaza por otra.
  assert.equal(FotosParaElProfesionalResponseSchema.safeParse({ data: { photos: [{ photoId: 'f1', status: 'WITHDRAWN', image: '/media/content/x.y' }], expiresAt: '2026-12-07T12:15:00.000Z' } }).success, false);
});

test('DL-235 · la familia FCH son siete operaciones (la 7, de la revisión del PR 381), cada una cita DL-235; las de leer son lecturas protegidas', () => {
  const fch = OPERACIONES.filter((o) => o.id.startsWith('API-FCH-'));
  assert.deepEqual(fch.map((o) => [o.id, o.metodo, o.ruta]), [
    ['API-FCH-01', 'get', '/me/check-in-photos'],
    ['API-FCH-02', 'post', '/me/check-in-photos'],
    ['API-FCH-03', 'delete', '/me/check-in-photos/{checkInId}'],
    ['API-FCH-04', 'delete', '/me/check-in-photos/{checkInId}/photos/{photoId}'],
    ['API-FCH-05', 'get', '/advisees/{adviseeId}/check-in-photos'],
    ['API-FCH-06', 'get', '/advisees/{adviseeId}/check-in-photos/access'],
    // Los bytes para el profesional, con su sesión: la ruta no es al portador.
    ['API-FCH-07', 'get', '/advisees/{adviseeId}/check-in-photos/content/{token}'],
  ]);
  assert.equal(fch.find((o) => o.id === 'API-FCH-07')!.autenticacion, 'SESSION');
  for (const o of fch) assert.ok(o.fuente.includes('DL-235'), o.id);
  for (const id of ['API-FCH-01', 'API-FCH-05', 'API-FCH-06', 'API-FCH-07']) assert.ok(fch.find((o) => o.id === id)!.errores[429]?.includes('RATE_LIMITED'), id);
});

// ─── Los textos ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('DL-235 · los textos de las fotos no dicen «cumplimiento», «adherencia» ni «volumen», y las poses se llaman Frente, Perfil y Espalda', () => {
  const textos = [...textosDeFotosDeChequeo(), COPY_COMPARTIR.linea.CHECK_IN_PHOTOS('Lic. Paz'), COPY_COMPARTIR.interruptorDeFotos, VERSION_VIGENTE.FOTOS_DE_CHEQUEO_COMPARTIDAS.texto];
  for (const t of textos) {
    assert.doesNotMatch(t, /cumplimiento|adherencia|volumen/i, t);
    assert.deepEqual(terminosProhibidosEn(t), [], t);
    assert.deepEqual(terminosProhibidosDeEntrenamientoEn(t), [], t);
  }
  assert.deepEqual(POSES_DE_CHEQUEO.map((p) => NOMBRE_DE_LA_POSE[p]), ['Frente', 'Perfil', 'Espalda']);
  assert.match(COPY_FOTOS_DE_CHEQUEO.comparar.fotoRetirada, /^Foto retirada$/);
});
