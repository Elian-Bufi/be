/**
 * Los ejemplos de los vacíos (DL-211, `ejemplos.ts`): tienen la forma de las respuestas de la API (sus mismos esquemas),
 * sus nombres llevan «(ejemplo)», sus identificadores no pueden ser los de una cuenta, sus fechas salen de «hoy» y ningún
 * texto califica. La web de la persona solo recibe vínculos y novedades.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  carteraDeEjemplo,
  CarteraResponseSchema,
  COPY_EJEMPLOS,
  CUANDO_DEL_EJEMPLO,
  esDeEjemplo,
  ListaDeNovedadesResponseSchema,
  ListaDeVinculosResponseSchema,
  novedadesDeEjemploDeLaPersona,
  PERSONAS_DE_EJEMPLO,
  PROFESIONAL_DE_EJEMPLO,
  sumarDiasAlDiaCivil,
  terminosProhibidosDeCarteraEn,
  terminosProhibidosEn,
  vinculosDeEjemplo,
  vinculosDeEjemploDeLaPersona,
} from './index';

const HOY = '2026-12-02';
const YO = { identityId: '0b6a7f52-3c1d-4e8f-9a2b-5c6d7e8f9a01', displayName: 'Sofía' };

test('cada ejemplo pasa por el esquema de su respuesta, con cualquier «hoy»', () => {
  for (const hoy of [HOY, '2026-12-31', '2027-02-27']) {
    assert.doesNotThrow(() => CarteraResponseSchema.parse(carteraDeEjemplo(hoy)), hoy);
    assert.doesNotThrow(() => ListaDeVinculosResponseSchema.parse(vinculosDeEjemplo(YO, hoy)), hoy);
    assert.doesNotThrow(() => ListaDeVinculosResponseSchema.parse(vinculosDeEjemploDeLaPersona(YO, hoy)), hoy);
    assert.doesNotThrow(() => ListaDeNovedadesResponseSchema.parse(novedadesDeEjemploDeLaPersona(hoy)), hoy);
  }
});

test('los nombres llevan «(ejemplo)» y los identificadores no pueden ser los de una cuenta', () => {
  for (const actor of [...Object.values(PERSONAS_DE_EJEMPLO), PROFESIONAL_DE_EJEMPLO]) {
    assert.match(actor.displayName, /\(ejemplo\)$/);
    assert.ok(esDeEjemplo(actor.identityId));
  }
  const cartera = carteraDeEjemplo(HOY).data.items;
  assert.ok(cartera.every((p) => esDeEjemplo(p.advisee.identityId)));
  // Los vínculos llevan a la cuenta que mira (el directorio la necesita), pero el vínculo y la persona son de ejemplo.
  for (const v of vinculosDeEjemplo(YO, HOY).data) {
    assert.ok(esDeEjemplo(v.relationshipId) && esDeEjemplo(v.advisee.identityId));
    assert.equal(v.professional.identityId, YO.identityId);
  }
  assert.ok(novedadesDeEjemploDeLaPersona(HOY).data.every((n) => esDeEjemplo(n.newsId) && n.title.includes('(ejemplo)')));
  // Nunca un nombre de la cohorte de test.
  const todo = JSON.stringify([carteraDeEjemplo(HOY), vinculosDeEjemplo(YO, HOY), novedadesDeEjemploDeLaPersona(HOY)]);
  for (const nombre of ['Diego', 'Sosa', 'Julieta', 'Arce', 'Carolina', 'Camila']) assert.doesNotMatch(todo, new RegExp(nombre));
});

test('las fechas salen de «hoy»: Tu semana tiene una revisión mañana, otra en cinco días y una vencida', () => {
  assert.equal(sumarDiasAlDiaCivil('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDiasAlDiaCivil('2026-03-01', -1), '2026-02-28');
  const { data } = carteraDeEjemplo(HOY);
  assert.equal(data.today, HOY);
  const revisiones = data.items.filter((p) => p.kind.startsWith('REVIEW_')).map((p) => [p.kind, p.since]);
  assert.deepEqual(revisiones, [
    ['REVIEW_OVERDUE', '2026-11-30'],
    ['REVIEW_DUE_SOON', '2026-12-03'],
    ['REVIEW_DUE_SOON', '2026-12-07'],
  ]);
  // Un formulario que espera respuesta, para «Esperan respuesta».
  assert.ok(data.items.some((p) => p.kind === 'FORM_REQUEST_OPEN'));
});

test('ningún texto de los ejemplos califica ni usa palabras prohibidas', () => {
  const textos = [
    ...Object.values(CUANDO_DEL_EJEMPLO),
    COPY_EJEMPLOS.asiSeVa(CUANDO_DEL_EJEMPLO.personas),
    COPY_EJEMPLOS.ocultar,
    COPY_EJEMPLOS.mostrar,
    ...novedadesDeEjemploDeLaPersona(HOY).data.flatMap((n) => [n.title, n.body]),
  ];
  for (const t of textos) {
    assert.deepEqual(terminosProhibidosDeCarteraEn(t), [], t);
    assert.deepEqual(terminosProhibidosEn(t), [], t);
    assert.doesNotMatch(t, /%|cumplimiento|adherencia/i, t);
  }
});

test('la web de la persona no recibe datos de salud de ejemplo: solo un vínculo y novedades sin contenido', () => {
  const [v] = vinculosDeEjemploDeLaPersona(YO, HOY).data;
  assert.deepEqual(Object.keys(v).sort(), ['acceptedAt', 'accessMode', 'advisee', 'consentState', 'pausedBy', 'professional', 'purpose', 'relationshipId', 'relationshipState', 'scope', 'version']);
  for (const n of novedadesDeEjemploDeLaPersona(HOY).data) assert.doesNotMatch(`${n.title} ${n.body}`, /\d+\s?(kg|kcal|g\b|cm)|peso|calor/i);
});
