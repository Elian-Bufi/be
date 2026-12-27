/** DL-259 · Lo que la persona tiene que evitar frente a los alimentos, con todo el catálogo verificado. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import type { GrupoDeAlimento } from './alimentos-del-catalogo';
import type { FormularioEnElContexto } from './contratos-contexto-de-la-persona';
import type { ValorDeRespuestaV2 } from './contratos-formularios-v2';
import { avisosDelAlimento, COPY_LO_QUE_EVITA, leerLoQueEvita, loQueEvitaSegunElFormulario, loQueFaltaResponder, resumenDeAvisos } from './lo-que-la-persona-evita';

const CATALOGO = ['alimentos', 'alimentos-del-recetario'].flatMap((n) =>
  (JSON.parse(readFileSync(join(__dirname, `../../../prisma/datos/catalogo-base/${n}.json`), 'utf8')) as { alimentos: { nombre: string; grupo: string }[] }).alimentos,
);
const grado = (escrito: string, name: string, group: GrupoDeAlimento | null = null) => avisosDelAlimento({ name, group }, [leerLoQueEvita(escrito, 'ALERGIA')])[0]?.grado ?? null;
const formulario = (respuestas: Record<string, ValorDeRespuestaV2>, answeredAt = '2026-12-01T12:00:00.000Z') =>
  ({ scope: 'NUTRICION', answeredAt, sections: [{ sectionCode: 's', title: 'S', answers: Object.entries(respuestas).map(([fieldCode, answer]) => ({ fieldCode, answer })) }] }) as unknown as FormularioEnElContexto;

test('los grupos del catálogo: ningún queso, pescado, huevo ni fruto seco queda sin aviso', () => {
  const de = (grupo: string) => CATALOGO.filter((a) => a.grupo === grupo).map((a) => a.nombre);
  for (const [grupo, escrito, cuantos] of [['Quesos', 'leche', 16], ['Huevos', 'huevo', 9]] as const) {
    assert.ok(de(grupo).length >= cuantos);
    for (const n of de(grupo)) assert.equal(grado(escrito, n), 'TIENE', n);
  }
  for (const n of de('Pescados y mariscos')) assert.ok(grado('pescado', n) === 'TIENE' || grado('mariscos', n) === 'TIENE', n);
  for (const n of de('Frutos secos y semillas').filter((x) => !/semillas|tahini/i.test(x))) assert.ok(grado('frutos secos', n), n);
  for (const n of de('Leches, yogures y postres')) assert.ok(grado('leche', n), n);
  for (const n of CATALOGO.map((a) => a.nombre).filter((x) => /trigo|\bpan\b|avena|centeno|galletit|fideos/i.test(x))) assert.equal(grado('celiaca', n), 'TIENE', n);
});

test('lo fresco sin procesar no tiene avisos: si todo avisa, no avisa nada', () => {
  for (const n of ['Manzana con cáscara, cruda', 'Papa hervida sin cáscara, sin sal', 'Pechuga de pollo sin piel ni hueso, cruda', 'Bife de chorizo, magro, crudo', 'Arroz blanco de grano largo, crudo', 'Aceite de girasol', 'Lentejas secas, crudas', 'Nuez moscada molida']) {
    for (const e of ['gluten', 'leche', 'huevo', 'maní', 'nueces', 'soja', 'pescado', 'mariscos', 'sésamo']) assert.equal(grado(e, n), null, `${n} · ${e}`);
  }
});

test('los que engañan por el nombre', () => {
  assert.equal(grado('leche', 'Leche de almendras', 'DAIRY'), null);
  assert.equal(grado('nueces', 'Leche de almendras'), 'TIENE');
  assert.equal(grado('leche', 'Pasta de maní cremosa, sin sal'), null);
  assert.equal(grado('soja', 'Aceite de soja'), 'PUEDE_TENER');
  assert.equal(grado('gluten', 'Pan de arroz sin TACC'), 'PUEDE_TENER');
  assert.equal(grado('leche', 'Pan blanco de molde (lactal)'), 'PUEDE_TENER');
  assert.equal(grado('leche', 'Yogur bebible Marca', 'DAIRY'), 'TIENE');
  const lactosa = [leerLoQueEvita('lactosa', 'CONDICION')];
  assert.equal(avisosDelAlimento({ name: 'Leche deslactosada' }, lactosa)[0]?.grado, 'PUEDE_TENER');
});

test('lo que escribió: con síntomas, plurales y alimentos que no son de un grupo', () => {
  assert.deepEqual(leerLoQueEvita('Al maní y las nueces, se me hincha la lengua', 'ALERGIA').familias, ['MANI', 'FRUTOS_SECOS']);
  assert.equal(grado('Al maní, se me hincha la lengua', 'Lengua vacuna hervida'), null);
  assert.equal(grado('mariscos, me cierra el pecho', 'Pecho vacuno, magro, braseado'), null);
  assert.equal(grado('Frutillas: ronchas', 'Frutillas crudas'), 'TIENE');
  assert.equal(grado('kiwi', 'Kiwi crudo'), 'TIENE');
  const raro = leerLoQueEvita('algo de una comida china', 'ALERGIA');
  assert.equal(raro.sinGrupo, true);
  assert.equal(raro.enSusPalabras, 'algo de una comida china');
});

test('el formulario: la respuesta más nueva; sin responder no es lo mismo que nada', () => {
  const si: ValorDeRespuestaV2 = { type: 'BOOLEAN', yes: true };
  const mani: ValorDeRespuestaV2 = { type: 'TEXT', text: 'Al maní' };
  const ninguna: ValorDeRespuestaV2 = { type: 'MULTI_CHOICE', options: ['ninguna'], otherText: null };
  assert.equal(loQueEvitaSegunElFormulario([]), null);
  assert.equal(loQueEvitaSegunElFormulario([formulario({ nut_estilo: mani })]), null);
  assert.deepEqual(loQueEvitaSegunElFormulario([formulario({ nut_alergias: { type: 'BOOLEAN', yes: false }, nut_intolerancias: ninguna })]), []);
  const evita = loQueEvitaSegunElFormulario([
    formulario({ nut_alergias: { type: 'BOOLEAN', yes: false } }, '2026-01-01T00:00:00.000Z'),
    formulario({ nut_alergias: si, nut_alergias_cuales: mani, nut_intolerancias: { type: 'MULTI_CHOICE', options: ['celiaquia', 'otra'], otherText: 'picantes' } }),
  ])!;
  assert.deepEqual(evita.map((e) => [e.motivo, e.familias, e.sinGrupo]), [['ALERGIA', ['MANI'], false], ['CONDICION', ['GLUTEN'], false], ['CONDICION', [], true]]);
  // DL-260: en dos pedidos, la más nueva de cada pregunta; un formulario nuevo que no las trae no borra nada.
  const enDos = loQueEvitaSegunElFormulario([
    formulario({ nut_estilo: mani }, '2026-12-20T00:00:00.000Z'),
    formulario({ nut_intolerancias: { type: 'MULTI_CHOICE', options: ['celiaquia'] } as ValorDeRespuestaV2 }, '2026-12-10T00:00:00.000Z'),
    formulario({ nut_alergias: si, nut_alergias_cuales: mani, nut_intolerancias: ninguna }, '2026-12-01T00:00:00.000Z'),
  ])!;
  assert.deepEqual(enDos.map((e) => [e.motivo, e.familias]), [['ALERGIA', ['MANI']], ['CONDICION', ['GLUTEN']]]);
  // Con una sola respondida, la otra no se da por contestada.
  const no: ValorDeRespuestaV2 = { type: 'BOOLEAN', yes: false };
  const faltan = (...f: Parameters<typeof formulario>[0][]) => loQueFaltaResponder(f.map((x) => formulario(x)));
  assert.deepEqual([faltan(), faltan({ nut_alergias: no }), faltan({ nut_intolerancias: ninguna }), faltan({ nut_alergias: no }, { nut_intolerancias: ninguna })], [['ALERGIA', 'CONDICION'], ['CONDICION'], ['ALERGIA'], []]);
  assert.equal(COPY_LO_QUE_EVITA.nada(['CONDICION']), 'Respondió que no tiene alergias.');
  assert.doesNotMatch(COPY_LO_QUE_EVITA.nada(['ALERGIA']), /alergia/);
  // Dijo que sí y no dijo a qué: no se pierde.
  assert.deepEqual(loQueEvitaSegunElFormulario([formulario({ nut_alergias: si })])!.map((e) => [e.sinGrupo, e.enSusPalabras]), [[true, null]]);
});

test('los textos: dicen lo que hay y nunca aprueban', () => {
  const avisos = avisosDelAlimento({ name: 'Galletitas de manteca' }, [leerLoQueEvita('leche y huevo', 'ALERGIA')]);
  assert.equal(COPY_LO_QUE_EVITA.enLaFila(avisos), 'Tiene leche · puede tener huevo');
  assert.equal(COPY_LO_QUE_EVITA.enElPlan(resumenDeAvisos([avisos, []])), '1 alimento del plan lo tiene.');
  assert.equal(COPY_LO_QUE_EVITA.enElPlan({ tienen: 2, pueden: 1 }), '2 alimentos del plan lo tienen; 1 más puede tenerlo.');
  const todo = Object.values(COPY_LO_QUE_EVITA).filter((x) => typeof x === 'string').join(' ');
  assert.doesNotMatch(todo, /\bapto|segur[oa]\b|sin riesgo/i);
});
