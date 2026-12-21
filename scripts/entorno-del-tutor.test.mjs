/**
 * WP-ENTORNO-DEL-TUTOR (DL-184) · las pruebas del generador de la muestra del tutor y de su verificador.
 *
 * - TEST-TUT-01 · la misma semilla y el mismo día dan la misma huella (REQ-TUT-61).
 * - TEST-TUT-02 · otro «hoy» da la misma forma, corrida en el tiempo (REQ-TUT-63).
 * - TEST-TUT-03 · ponerse al día contiene lo anterior sin cambiarlo (REQ-TUT-62, TUT-D05).
 * - TEST-TUT-04 · el verificador da todo bien con varios orígenes (REQ-TUT-71).
 * - TEST-TUT-05 · el verificador falla con los casos que tienen que fallar: un descanso de 17 minutos, un RIR imposible y
 *   macros que no cierran (REQ-TUT-71).
 * - TEST-TUT-06 · el generador no tiene fechas fijas (REQ-TUT-63) y la lista de los seis con barra es la del dominio.
 * - TEST-TUT-07 · las cuentas son de example.invalid y ningún nombre es de la lista que no va (REQ-TUT-45 y 46).
 * - TEST-TUT-08 · las guardias: la base y la API del mismo ambiente, la confirmación de test, ningún error con la URL de
 *   la base, y las opciones y la generación bien escritas (REQ-TUT-43 y 49).
 * - TEST-TUT-09 · un corte entre el POST y el PATCH del borrador no deja una versión con el contenido de su base (REQ-TUT-62).
 * - TEST-TUT-10 · el verificador falla con lo que encontró la auditoría del 29/11: una respuesta en la pregunta equivocada,
 *   formularios del día de la carga o con una respuesta, notas de coordinación iguales y de hoy, objetivos mezclados o en
 *   primera persona, revisiones que no dicen lo que pasó o que se repiten, una sesión antes del plan, vacaciones de invierno
 *   en enero, «Plan 2» y una plantilla «4 días» con dos sesiones (TUT-D15 a D22).
 * - TEST-TUT-11 · los formularios de inicio responden por el código exacto de cada pregunta, en el formato de la plantilla
 *   vigente del dominio (TUT-D15).
 * - TEST-TUT-14 · con el Recetario de BE en la base, las recetas de Julieta y las del plan son copias del recetario: cada
 *   nombre está en la semilla, tal cual; la de Carolina no lleva carne, pescado ni caldo (13/12).
 * - TEST-TUT-16 · el plan con recetas del Recetario: la receta de cada opción por la clasificación de la comida, la de
 *   energía más cercana con la porción adaptada (de 0,75 a 1,5), sin repetir y siempre la misma; la energía del día, como
 *   la del plan anterior y la proteína sin caer más del 10 %; lo comido desde su activación va contra esa versión (15/12).
 * - TEST-TUT-17 · la revisión con informe de Valeria (15/12): cada número sale de lo registrado, pasa el contrato y lo que
 *   exige registrar, respeta las reglas de los textos, no se repite en el mismo día y se carga solo por la API.
 *
 * Uso: node --test scripts/entorno-del-tutor.test.mjs (con el dominio compilado: `npm run build:domain`).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { generar, huellaDe, constantes } from './entorno-del-tutor/historia.mjs';
import { verificar } from './entorno-del-tutor/reglas.mjs';
import { verificarMatriz } from './entorno-del-tutor/matriz.mjs';
import { SEIS_CON_BARRA } from './entorno-del-tutor/catalogo.mjs';
import { NOMBRES_QUE_NO_VAN, PERSONAS, DOMINIO_DE_CORREO } from './entorno-del-tutor/personas.mjs';
import { hechosDeEntrenamiento } from './entorno-del-tutor/periodo.mjs';
import { pedidoPorOmision, respuestasV2, textosDe } from './entorno-del-tutor/formularios.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const dominio = createRequire(import.meta.url)(path.join(AQUI, '../packages/domain/dist/index.js'));
const ORIGEN = '2026-11-19';
const h = generar({ origen: ORIGEN });
const fallasDe = (historia, regla) => verificar(historia, { dominio }).resultado.filter((x) => x.regla === regla && x.fallas.length);

test('TEST-TUT-01 · la misma semilla y el mismo día dan la misma huella', () => {
  assert.equal(huellaDe(generar({ origen: ORIGEN })), huellaDe(h));
  assert.notEqual(huellaDe(generar({ origen: '2026-11-20' })), huellaDe(h));
});

test('TEST-TUT-02 · otro día da la misma forma, corrida en el tiempo', () => {
  const otra = generar({ origen: '2027-02-03' });
  for (const p of h.personas) {
    const q = otra.personas.find((x) => x.clave === p.clave);
    assert.equal(q.trn.versiones.length, p.trn.versiones.length, p.nombre);
    assert.equal(q.nut.versiones.length, p.nut.versiones.length, p.nombre);
    assert.equal(q.tomas.length, p.tomas.length, p.nombre);
    assert.equal(constantes.masDias(q.inicio, 0) > p.inicio, true, `${p.nombre} empieza después`);
    assert.ok(Math.abs(q.trn.sesiones.length - p.trn.sesiones.length) <= Math.max(3, p.trn.sesiones.length * 0.06), `${p.nombre}: sesiones ${p.trn.sesiones.length} y ${q.trn.sesiones.length}`);
  }
});

test('TEST-TUT-03 · ponerse al día contiene lo anterior sin cambiarlo', () => {
  const despues = generar({ origen: ORIGEN, hoy: constantes.masDias(ORIGEN, 10) });
  let nuevas = 0;
  for (const p of h.personas) {
    const q = despues.personas.find((x) => x.clave === p.clave);
    for (const lista of ['sesiones', 'comidas']) {
      const a = lista === 'sesiones' ? p.trn.sesiones : p.nut.comidas;
      const b = new Map((lista === 'sesiones' ? q.trn.sesiones : q.nut.comidas).map((x) => [x.clave, JSON.stringify(x)]));
      for (const x of a) assert.equal(b.get(x.clave), JSON.stringify(x), `${p.nombre}: ${x.clave} cambió`);
      nuevas += b.size - a.length;
    }
    assert.deepEqual(JSON.stringify(q.tomas), JSON.stringify(p.tomas), `${p.nombre}: las tomas no cambian`);
    assert.deepEqual(JSON.stringify(q.revisiones), JSON.stringify(p.revisiones), `${p.nombre}: las revisiones no cambian`);
  }
  assert.ok(nuevas > 100, `ponerse al día agrega registros (${nuevas})`);
  assert.ok(verificar(despues, { dominio }).ok, 'la historia puesta al día sigue cumpliendo');
});

test('TEST-TUT-04 · el verificador da todo bien con varios orígenes', () => {
  for (const origen of [ORIGEN, '2026-12-24', '2027-03-02', '2027-07-20']) {
    const x = generar({ origen });
    const v = verificar(x, { dominio });
    const fallas = v.resultado.filter((r) => r.fallas.length).map((r) => `${r.regla} ${r.persona}: ${r.fallas[0]}`);
    assert.deepEqual(fallas, [], `origen ${origen}`);
    const m = verificarMatriz(x);
    assert.deepEqual(m.celdas.filter((c) => !c.ok).map((c) => `${c.id} ${c.persona}`), [], `matriz, origen ${origen}`);
  }
});

test('TEST-TUT-05 · el verificador falla con un descanso de 17 minutos, un RIR imposible y macros que no cierran', () => {
  const descanso = structuredClone(h);
  const s = descanso.personas[0].trn.sesiones.find((x) => x.tiempos);
  s.tiempos.descansos[0].segundos = 17 * 60;
  assert.ok(fallasDe(descanso, 'R-TRN-07').length, 'el descanso de 17 minutos');

  const rir = structuredClone(h);
  const sesion = rir.personas[0].trn.sesiones.filter((x) => x.granularidad === 'SERIE' && x.ejercicios.some((e) => e.ejercicio === SEIS_CON_BARRA[0])).at(-1);
  const serie = sesion.ejercicios.find((e) => e.ejercicio === SEIS_CON_BARRA[0]).sets.find((x) => x.setKind !== 'WARM_UP');
  serie.rir = 9;
  assert.ok(fallasDe(rir, 'R-TRN-04').length, 'el RIR imposible para la carga');

  const macros = structuredClone(h);
  macros.personas.find((p) => p.clave === 'valeria').nut.versiones[0].macros.c += 60;
  assert.ok(fallasDe(macros, 'R-NUT-01').length, 'los macros que no cierran');

  const carne = structuredClone(h);
  carne.personas.find((p) => p.clave === 'carolina').nut.versiones[0].plan[0].comidas[1].opciones[0].items.push(['pollo', 120]);
  assert.ok(fallasDe(carne, 'R-NUT-06').length, 'el pollo en el plan de Carolina');

  const texto = structuredClone(h);
  texto.personas[0].notas.push({ clave: 'x', texto: 'Excelente cumplimiento del asesorado.', fecha: ORIGEN });
  assert.ok(fallasDe(texto, 'R-TXT-01').length, 'el vocabulario prohibido');
});

test('TEST-TUT-06 · sin fechas fijas en el generador, y los seis con barra son los del dominio', () => {
  for (const archivo of ['historia.mjs', 'personas.mjs', 'herramientas.mjs', 'textos.mjs', 'reglas.mjs', 'matriz.mjs', 'cargar.mjs', 'formularios.mjs', 'periodo.mjs', 'extras.mjs']) {
    const texto = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', archivo), 'utf8');
    assert.deepEqual(texto.match(/\b20\d\d-\d\d-\d\d\b/g) ?? [], [], archivo);
  }
  assert.deepEqual([...SEIS_CON_BARRA].sort(), dominio.EJERCICIOS_DE_LA_ESTIMACION_V1.map((e) => e.nombre).sort());
});

test('TEST-TUT-07 · las cuentas son de example.invalid y ningún nombre es de la lista que no va', () => {
  assert.equal(DOMINIO_DE_CORREO, 'example.invalid');
  const nombres = PERSONAS.map((p) => p.nombre);
  for (const n of nombres) assert.ok(!NOMBRES_QUE_NO_VAN.some((x) => x.split(' ')[0] === n.split(' ')[0] && x.split(' ')[1]?.[0] === n.split(' ')[1]?.[0]), n);
  assert.equal(new Set(nombres).size, nombres.length);
  assert.equal(PERSONAS.filter((p) => !p.liviana).length, 5);
  assert.equal(PERSONAS.filter((p) => p.liviana).length, 10);
  assert.ok(fallasDe(h, 'R-PRV-01').length === 0);
});

test('TEST-TUT-08 · las guardias: la base y la API del mismo ambiente, sin mostrar la URL de la base', async () => {
  const { destinoDesde, opcionesDesde, generacionDesde, API_DE_TEST } = await import('./entorno-del-tutor/guardias.mjs');
  const clave = 'x'.repeat(24);
  const local = { BE_TUTOR_DESTINO: 'local', BE_TUTOR_API: 'http://localhost:3001', BE_TUTOR_BASE: 'postgresql://u:p@localhost:5432/be_test_tutor', BE_TUTOR_CLAVE: clave };
  const test_ = { BE_TUTOR_DESTINO: 'test', BE_TUTOR_API: API_DE_TEST, BE_TUTOR_BASE: 'postgresql://be_test:secreta@dpg-x-a.oregon-postgres.render.com/be_test', BE_TUTOR_CLAVE: clave, BE_TUTOR_CONFIRMO_TEST: 'si' };
  assert.equal(destinoDesde(local).api, 'http://localhost:3001');
  assert.match(destinoDesde(test_).base, /sslmode=require/);
  // En local, la API de test (o cualquier otra que no sea localhost) se rechaza: crearía cuentas en test sin confirmar.
  assert.throws(() => destinoDesde({ ...local, BE_TUTOR_API: API_DE_TEST }), /la API tiene que ser la de localhost/);
  // En test, la API tiene que ser la de test.
  assert.throws(() => destinoDesde({ ...test_, BE_TUTOR_API: 'http://localhost:3001' }), /la API tiene que ser/);
  assert.throws(() => destinoDesde({ ...test_, BE_TUTOR_API: 'https://otra.onrender.com' }), /la API tiene que ser/);
  assert.throws(() => destinoDesde({ ...test_, BE_TUTOR_CONFIRMO_TEST: 'sí' }), /BE_TUTOR_CONFIRMO_TEST=si/);
  assert.throws(() => destinoDesde({ ...test_, BE_TUTOR_BASE: test_.BE_TUTOR_BASE.replace(/\/be_test$/, '/otra') }), /solo la base be_test/);
  // Un parámetro que cambia el servidor de verdad (host) no pasa.
  assert.throws(() => destinoDesde({ ...local, BE_TUTOR_BASE: `${local.BE_TUTOR_BASE}?host=otra.render.com` }), /parámetro host/);
  // Una URL mal escrita no deja la contraseña en el error (el TypeError de Node la trae entera en `input`).
  let error = null;
  try {
    destinoDesde({ ...test_, BE_TUTOR_BASE: 'postgresql://be_test:secreta@[mal/be_test' });
  } catch (e) {
    error = e;
  }
  assert.ok(error, 'una URL inválida se rechaza');
  assert.ok(!JSON.stringify({ ...error, mensaje: error.message, pila: error.stack }).includes('secreta'), 'el error no repite la contraseña');
  // Las opciones: una mal escrita frena, y la generación es un entero.
  assert.deepEqual(opcionesDesde(['--origen', '2026-11-12', '--hasta', '2026-11-12']), { origen: '2026-11-12', hasta: '2026-11-12' });
  assert.throws(() => opcionesDesde(['--generation', '2']), /Opción desconocida/);
  assert.throws(() => opcionesDesde(['--origen']), /fecha/);
  assert.equal(generacionDesde(undefined), 1);
  assert.equal(generacionDesde('2'), 2);
  for (const x of ['abc', '0', '-1', '1.5', '']) assert.throws(() => generacionDesde(x), /entero/, x);
});

test('TEST-TUT-10 · el verificador falla con lo que encontró la auditoría del 29/11: formularios, notas de coordinación, objetivos, revisiones y el orden de las cosas', () => {
  const persona = (x, clave) => x.personas.find((p) => p.clave === clave);
  const enLaCarga = (minuto) => new Date(`${ORIGEN}T22:${minuto}:00-03:00`);

  // La respuesta en la pregunta equivocada: lo que no come, en «¿Qué actividades disfrutás y cuáles preferís evitar?»; el
  // objetivo de fuerza, en «Cómo comés hoy · Contalo con tus palabras».
  const evitar = structuredClone(h);
  persona(evitar, 'carolina').formularios.find((f) => f.area === 'ENTRENAMIENTO').respuestas.trn_preferencias = 'Carne, pollo y pescado (ovolactovegetariana).';
  assert.ok(fallasDe(evitar, 'R-FRM-03').length, 'lo que no come, en lo que prefiere evitar');
  const objetivo = structuredClone(h);
  persona(objetivo, 'valeria').formularios.find((f) => f.area === 'NUTRICION').respuestas.nut_objetivo_propio = 'Seguir progresando en fuerza: subir el press de banca y la sentadilla.';
  assert.ok(fallasDe(objetivo, 'R-FRM-03').length, 'el objetivo de fuerza, en «Contalo con tus palabras»');

  // Los formularios pedidos y respondidos el día de la carga, y uno con una sola respuesta de las 18 requeridas.
  const hoy = structuredClone(h);
  Object.assign(persona(hoy, 'tomas').formularios[0], { pedido: enLaCarga(38), respondido: enLaCarga(39) });
  assert.ok(fallasDe(hoy, 'R-FRM-02').length, 'pedido y respondido el día de la carga');
  const una = structuredClone(h);
  persona(una, 'gustavo').formularios.find((f) => f.area === 'ENTRENAMIENTO').respuestas = { trn_experiencia: 'Nunca entrené.' };
  assert.ok(fallasDe(una, 'R-FRM-01').length, 'una sola respuesta');

  // Las notas de coordinación, todas el día de la carga, a la misma hora, con el mismo texto y la misma finalidad.
  const notas = structuredClone(h);
  for (const n of persona(notas, 'silvia').coordinacion) Object.assign(n, { momento: enLaCarga(38), texto: 'Cambio en mi área que conviene que sepas', finalidad: 'CHANGE_IN_MY_AREA' });
  assert.ok(fallasDe(notas, 'R-CRD-01').length, 'las notas del día de la carga');

  // El objetivo de Entrenamiento de Carolina con lo de Nutrición, y el de Tomás en primera persona.
  const mezcla = structuredClone(h);
  persona(mezcla, 'carolina').objetivos.ENTRENAMIENTO.enunciado = 'Bajar grasa sin perder fuerza. Soy ovolactovegetariana.';
  assert.ok(fallasDe(mezcla, 'R-OBJ-01').length, 'el objetivo de Carolina');
  const primera = structuredClone(h);
  persona(primera, 'tomas').objetivos.ENTRENAMIENTO.enunciado = 'Ganar fuerza y algo de masa muscular; nunca entrené en serio.';
  assert.ok(fallasDe(primera, 'R-OBJ-01').length, 'el objetivo de Tomás');

  // La revisión de Silvia con las frases de antes: la versión anterior con una sola versión, el RIR «cerca del indicado»
  // con 5 contra 3 y «revisar en cuatro semanas» con la próxima a diez días.
  const viejas = structuredClone(h);
  const r = persona(viejas, 'silvia').revisiones.find((x) => x.area === 'ENTRENAMIENTO');
  Object.assign(r, { interpretacion: 'Registró la mayoría de las sesiones del período. Las cargas de los básicos siguen subiendo de a poco y el RIR anotado está cerca del indicado.', fundamento: 'Las series registradas del período y las de la versión anterior.', accion: 'Seguir con el plan y revisar en cuatro semanas.', proxima: constantes.masDias(r.fecha, 10) });
  const fallas = fallasDe(viejas, 'R-TXT-02').flatMap((x) => x.fallas);
  for (const [que, patron] of [['la versión anterior', /versión anterior/], ['el RIR', /RIR cerca del indicado/], ['la próxima revisión', /revisar en cuatro semanas/]]) assert.ok(fallas.some((x) => patron.test(x)), que);
  // «Las cargas siguen subiendo» donde la mayoría de los principales no subió, y una carga que el registro no dice.
  const suben = structuredClone(h);
  const quieta = suben.personas.flatMap((p) => p.revisiones.filter((x) => x.area === 'ENTRENAMIENTO').map((x) => ({ p, x, b: hechosDeEntrenamiento(p, x).basicos }))).find(({ b }) => b.length >= 2 && b.filter((y) => y.tendencia === 'SUBE').length * 2 < b.length);
  quieta.x.interpretacion = `${quieta.x.interpretacion} Las cargas de los básicos siguen subiendo de a poco.`;
  assert.ok(fallasDe(suben, 'R-TXT-02').length, `las cargas que no suben (${quieta.p.nombre}, ${quieta.x.fecha})`);
  const inventada = structuredClone(h);
  const t = persona(inventada, 'tomas').revisiones.find((x) => x.area === 'ENTRENAMIENTO' && x.version === null);
  t.interpretacion = t.interpretacion.replace(/pasó de ([\d,]+) a ([\d,]+) kg/, 'pasó de $1 a 150 kg');
  assert.ok(fallasDe(inventada, 'R-TXT-02').length, 'una carga que el registro no dice');

  // Dos revisiones de Nutrición con el mismo texto.
  const iguales = structuredClone(h);
  const [a, b] = persona(iguales, 'valeria').revisiones.filter((x) => x.area === 'NUTRICION');
  Object.assign(b, { interpretacion: a.interpretacion, fundamento: a.fundamento, accion: a.accion });
  assert.ok(fallasDe(iguales, 'R-TXT-03').length, 'dos revisiones iguales');

  // La sesión de Silvia a las 9.21, antes de que se activara el plan a las 10.
  const antes = structuredClone(h);
  const silvia = persona(antes, 'silvia');
  silvia.trn.sesiones[0].ocurrio = new Date(new Date(silvia.trn.versiones[0].activada).getTime() - 39 * 60_000);
  assert.ok(fallasDe(antes, 'R-SEC-01').length, 'la sesión antes del plan');

  // «Vacaciones de invierno» en enero.
  const enero = structuredClone(h);
  Object.assign(persona(enero, 'valeria').pausas[0], { desde: `${ORIGEN.slice(0, 4)}-01-12`, motivo: 'Vacaciones de invierno' });
  assert.ok(fallasDe(enero, 'R-CAL-01').length, 'vacaciones de invierno en enero');

  // El borrador «Plan 2» de Silvia, que propone sumar un tercer día con dos sesiones, y «Torso y pierna · 4 días» con dos.
  const plan2 = structuredClone(h);
  const s = persona(plan2, 'silvia');
  Object.assign(s.trn.borrador, { nombre: 'Plan 2', proposito: 'Sumar un tercer día con equilibrio', estructura: s.trn.versiones[0].estructura });
  const delBorrador = fallasDe(plan2, 'R-PLN-01').flatMap((x) => x.fallas);
  for (const patron of [/no es un nombre/, /ya entrena 3 días/, /tiene 2 sesiones/]) assert.ok(delBorrador.some((x) => patron.test(x)), String(patron));
  const plantilla = structuredClone(h);
  const tp = plantilla.herramientas.plantillasDeEntrenamiento.torsoPierna;
  tp.versiones[0].sesiones = tp.versiones[0].sesiones.slice(0, 2);
  assert.ok(fallasDe(plantilla, 'R-PLN-02').length, '«Torso y pierna · 4 días» con dos sesiones');
});

test('TEST-TUT-11 · los formularios de inicio: cada respuesta por el código exacto de su pregunta, en el formato de la plantilla vigente', () => {
  for (const p of h.personas.filter((x) => !x.liviana)) {
    for (const f of p.formularios) {
      const pl = dominio.PLANTILLAS_DE_AREA_VIGENTES.find((x) => x.clave === f.plantilla.clave && x.version === f.plantilla.version);
      assert.ok(pl, `${p.nombre} ${f.area}: la plantilla vigente`);
      const respuestas = respuestasV2(pl.sections, f.respuestas);
      assert.deepEqual(dominio.validarRespuestasV2(pl.sections, pedidoPorOmision(pl.sections), respuestas), [], `${p.nombre} ${f.area}`);
      assert.ok(respuestas.length >= 20, `${p.nombre} ${f.area}: ${respuestas.length} respuestas`);
    }
  }
  // Un código que no existe, o un valor que no es del tipo de su pregunta, no se carga en ninguna otra.
  const pl = dominio.PLANTILLAS_DE_AREA_VIGENTES.find((x) => x.clave === 'FRM-ENTRENAMIENTO');
  assert.throws(() => respuestasV2(pl.sections, { evitar: 'Carne' }), /no tiene la pregunta evitar/);
  assert.throws(() => respuestasV2(pl.sections, { trn_preferencias: ['carne'] }), /no tiene la forma/);
  assert.deepEqual(persona5(), ['tomas', 'valeria', 'gustavo', 'carolina', 'silvia', 'mariana', 'rosa', 'nicolas', 'paula', 'ramiro', 'ines', 'facundo', 'daniela']);
});
const persona5 = () => h.personas.filter((x) => x.formularios.length).map((x) => x.clave);

test('TEST-TUT-13 · las livianas también tienen sus formularios de inicio; Joaquín y Hugo quedan sin formulario a propósito (TUT-D23)', () => {
  for (const p of h.personas.filter((x) => x.liviana && !['joaquin', 'hugo'].includes(x.clave))) {
    // Uno por cada área que sigue Julieta y que tiene formulario de inicio (Antropometría no tiene).
    const conFormulario = ['ENTRENAMIENTO', 'NUTRICION'].filter((a) => p.areas[a] === 'J');
    assert.deepEqual(p.formularios.map((f) => f.area).sort(), conFormulario.sort(), p.nombre);
    for (const f of p.formularios) {
      const pl = dominio.PLANTILLAS_DE_AREA_VIGENTES.find((x) => x.clave === f.plantilla.clave && x.version === f.plantilla.version);
      const respuestas = respuestasV2(pl.sections, f.respuestas);
      assert.deepEqual(dominio.validarRespuestasV2(pl.sections, pedidoPorOmision(pl.sections), respuestas), [], `${p.nombre} ${f.area}`);
      assert.ok(respuestas.length >= 20, `${p.nombre} ${f.area}: ${respuestas.length} respuestas`);
    }
  }
  // Los dos sin formulario: Hugo, con el vínculo finalizado, nunca lo tuvo; Joaquín tiene «Antes de entrenar» pedido y sin responder.
  const [joaquin, hugo] = ['joaquin', 'hugo'].map((k) => h.personas.find((x) => x.clave === k));
  assert.deepEqual([joaquin.formularios, hugo.formularios, hugo.pedidoPendiente], [[], [], null]);
  assert.deepEqual([joaquin.pedidoPendiente.area, joaquin.pedidoPendiente.plantilla.clave], ['ENTRENAMIENTO', 'FRM-ENTRENAMIENTO']);
  assert.ok(fechaDe(joaquin.pedidoPendiente.pedido) >= joaquin.inicio, 'el pedido de Joaquín es posterior al inicio del plan');
});
/** Las preguntas que ve la persona con sus respuestas: las pedidas por omisión y, si dependen de otra, solo si esa respuesta las activa. */
function preguntasVisibles(secciones, cortas) {
  const campos = secciones.flatMap((s) => s.fields);
  const activa = (c) => {
    const cond = c.showIf ?? c.visibleIf;
    if (!cond) return true;
    const v = cortas[cond.fieldCode];
    const dadas = Array.isArray(v) ? v : v && typeof v === 'object' && 'opcion' in v ? [v.opcion] : [v];
    return dadas.some((x) => cond.anyOf.includes(x));
  };
  return campos.filter((c) => c.requestedByDefault !== false && activa(c));
}

test('TEST-TUT-14 · ninguna respuesta de formulario se repite textual en dos preguntas de la misma persona, y Carolina contesta todas las preguntas que ve (30/11, prueba del tutor)', () => {
  // El mecanismo anterior (un mapeo por palabras del enunciado, extras.mjs hasta b20c92a0) ponía el mismo texto en preguntas que
  // no tenían nada que ver, p. ej. «lo que no come» en «qué preferís evitar» o el objetivo en cualquier primer texto.
  for (const p of h.personas.filter((x) => x.formularios.length)) {
    const vistos = new Map();
    for (const f of p.formularios) {
      const pl = dominio.PLANTILLAS_DE_AREA_VIGENTES.find((x) => x.clave === f.plantilla.clave && x.version === f.plantilla.version);
      for (const [codigo, texto] of textosDe(pl.sections, f.respuestas)) {
        const clave = texto.trim().toLowerCase().replace(/[.\s]+$/g, '');
        const otro = vistos.get(clave);
        // Una misma pregunta en varios renglones de una lista (la bebida de cada comida) puede repetirse: es la misma pregunta.
        assert.ok(!otro || otro === codigo, `${p.nombre}: «${texto}» está en ${otro} y en ${codigo}`);
        vistos.set(clave, codigo);
      }
    }
  }
  const carolina = h.personas.find((x) => x.clave === 'carolina');
  assert.deepEqual(carolina.formularios.map((f) => f.area).sort(), ['ENTRENAMIENTO', 'NUTRICION']);
  for (const f of carolina.formularios) {
    const pl = dominio.PLANTILLAS_DE_AREA_VIGENTES.find((x) => x.clave === f.plantilla.clave && x.version === f.plantilla.version);
    const sinResponder = preguntasVisibles(pl.sections, f.respuestas).filter((c) => !(c.fieldCode in f.respuestas)).map((c) => c.fieldCode);
    assert.deepEqual(sinResponder, [], `Carolina ${f.area}: preguntas sin responder`);
    // Y no responde preguntas que no ve: cada respuesta tiene su pregunta activa.
    const vistas = new Set(preguntasVisibles(pl.sections, f.respuestas).map((c) => c.fieldCode));
    assert.deepEqual(Object.keys(f.respuestas).filter((k) => !vistas.has(k)), [], `Carolina ${f.area}: respuestas a preguntas que no ve`);
  }
  // Carolina es ovolactovegetariana en todo: estilo, lo que no come y lo que come (ni carne ni pescado en lo que cuenta).
  const nut = carolina.formularios.find((f) => f.area === 'NUTRICION').respuestas;
  assert.equal(nut.nut_estilo, 'vegetariano');
  const come = JSON.stringify([nut.nut_comidas_habituales, nut.nut_alimentos_si, nut.nut_afuera_que_elegis, nut.nut_picoteo_que]).toLowerCase();
  assert.ok(!/carne|pollo|pescado|milanesa|jam[oó]n|at[uú]n|salm[oó]n/.test(come), 'lo que come no tiene carne ni pescado');
});
const fechaDe = (instante) => new Date(Date.parse(instante) - 3 * 3_600_000).toISOString().slice(0, 10);

test('TEST-TUT-09 · un corte entre el POST y el PATCH del borrador: la corrida siguiente le escribe la estructura', async () => {
  const { asegurarBorrador } = await import('./entorno-del-tutor/borradores.mjs');
  const llamadas = [];
  const c = {
    crear: async () => (llamadas.push('crear'), { planId: 'nuevo', version: 'v1' }),
    versionDe: async (id) => (llamadas.push(`version ${id}`), 'v1'),
    escribir: async (id, version) => llamadas.push(`escribir ${id} ${version}`),
  };
  assert.equal(await asegurarBorrador({ existente: null, ...c }), 'nuevo');
  assert.deepEqual(llamadas.splice(0), ['crear', 'escribir nuevo v1']);
  // El borrador que quedó del corte (sin su estructura): se reescribe con su versión vigente, sin crear otro.
  assert.equal(await asegurarBorrador({ existente: { id: 'cortado', estado: 'BORRADOR' }, ...c }), 'cortado');
  assert.deepEqual(llamadas.splice(0), ['version cortado', 'escribir cortado v1']);
  // Una versión activada no se toca.
  assert.equal(await asegurarBorrador({ existente: { id: 'activa', estado: 'ACTIVADA' }, ...c }), 'activa');
  assert.deepEqual(llamadas, []);
});

test('TEST-TUT-12 · la historia anterior de Valeria se autoriza de verdad y «comprobar» lo controla (recorrido del tutor, 30/11)', () => {
  const cargar = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', 'cargar.mjs'), 'utf8');
  // `accessInEffect` es el acceso de la profesional hoy: con él, la autorización nunca se daba. La dice `authorization`.
  assert.match(cargar, /if \(deJulieta\.authorization\?\.state === 'GRANTED'\) return 'ya';/);
  assert.doesNotMatch(cargar, /deJulieta\.accessInEffect/);
  // «comprobar» la pide con la cuenta de Valeria y, si no está, cuenta una diferencia (salida 4).
  assert.match(cargar, /pedir\('GET', '\/me\/previous-history', \{ token: await sesion\('valeria', 'APK'\), superficie: 'APK' \}\)/);
  assert.match(cargar, /x\.professional\?\.displayName === PROFESIONAL\.nombre && x\.area === 'ENTRENAMIENTO'/);
  assert.match(cargar, /DIFERENCIA historia anterior de Valeria: no está autorizada a la profesional en Entrenamiento/);
});

test('TEST-TUT-14 · las recetas de la g3 son del Recetario de BE, por su nombre exacto, y la de Carolina es ovolactovegetariana (13/12)', async () => {
  const { HERRAMIENTAS } = await import('./entorno-del-tutor/herramientas.mjs');
  const carpeta = path.join(AQUI, '..', 'EVIDENCIA', 'DASHBOARD-PROFESIONAL', 'herramientas', 'datos', 'recetas');
  const leer = (ruta) => JSON.parse(fs.readFileSync(path.join(carpeta, ruta), 'utf8')).recetas;
  const semilla = [...leer('manifiesto.json'), ...leer(path.join('ampliacion-2026-10-28', 'manifiesto.json')), ...leer(path.join('recetario-2026-11-26', 'manifiesto.json'))];
  const porNombre = new Map(semilla.map((r) => [r.nombre, r]));
  const enElPlan = Object.values(HERRAMIENTAS.recetasEnElPlan).map(([, , nombre]) => nombre);
  for (const nombre of [...HERRAMIENTAS.recetasDelRecetario, ...enElPlan]) assert.ok(porNombre.has(nombre), `«${nombre}» no está en la semilla del recetario`);
  for (const nombre of enElPlan) assert.ok(HERRAMIENTAS.recetasDelRecetario.includes(nombre), `«${nombre}» va en el plan y no en Mis recetas`);
  assert.equal(new Set(HERRAMIENTAS.recetasDelRecetario).size, HERRAMIENTAS.recetasDelRecetario.length);
  // La de Carolina: ningún ingrediente con carne, pollo, pescado ni caldo (los nombres del catálogo, en la semilla).
  const deCarolina = porNombre.get(HERRAMIENTAS.recetasEnElPlan.carolina[2]);
  const textos = [...deCarolina.ingredientes.map((i) => i.nombre), ...deCarolina.pasos].join(' ').toLowerCase();
  for (const prohibido of ['pollo', 'carne', 'vacun', 'cerdo', 'merluza', 'atún', 'caldo', 'jamón', 'anchoa']) assert.ok(!textos.includes(prohibido), `la receta de Carolina menciona «${prohibido}»`);
});
test('TEST-TUT-15 · lo comido informado nunca deja un ítem sin cantidad, aunque la opción del plan sea una receta del Recetario (14/12, ficha de Tomás)', async () => {
  const { cantidadesDe, escalada } = await import('./entorno-del-tutor/cantidades.mjs');
  const { ALIMENTO } = await import('./entorno-del-tutor/catalogo.mjs');
  const item = (clave, value, unit = 'g') => ({ itemId: `i-${clave}`, catalogItemId: ALIMENTO[clave].id, quantity: { value, unit } });
  const delPlan = [['arroz', 80], ['avena', 40]];
  const informado = { status: 'REPORTED', items: [120, 60] };
  // La opción guardada tiene los mismos alimentos que el plan: las cantidades van una por una, como antes.
  const igual = cantidadesDe(informado, { label: 'Plato', items: [item('arroz', 80), item('avena', 40)] }, delPlan);
  assert.deepEqual(igual.items.map((x) => x.quantity.value), [120, 60]);
  // La opción nació de una receta (más ítems, otros alimentos): cada ítem de la receta, con la misma proporción (×1,5).
  const receta = cantidadesDe(informado, { label: 'Receta', items: [item('arroz', 100), item('granola', 30), item('arrozIntegral', 2, 'unit'), item('avena', 7)] }, delPlan);
  assert.deepEqual(receta.items.map((x) => x.quantity), [{ value: 150, unit: 'g' }, { value: 45, unit: 'g' }, { value: 3, unit: 'unit' }, { value: 10, unit: 'g' }]);
  for (const x of receta.items) assert.ok(Number.isFinite(x.quantity.value) && x.quantity.value > 0);
  // Mismo largo pero otros alimentos: también es una receta y se escala (no se cruzan gramos de un alimento a otro).
  const cruzada = cantidadesDe(informado, { label: 'Receta', items: [item('granola', 50), item('arrozIntegral', 50)] }, delPlan);
  assert.deepEqual(cruzada.items.map((x) => x.quantity.value), [75, 75]);
  // Sin el plan y con otro largo, falla en voz alta en lugar de guardar un ítem sin valor.
  assert.throws(() => cantidadesDe(informado, { label: 'Receta', items: [item('arroz', 80)] }), /quedaría sin cantidad/);
  // Los condimentos no se inflan: lo chico se redondea de a una décima, no a 5 g.
  assert.equal(escalada({ value: 0.3, unit: 'g' }, 0.75), 0.2);
  assert.equal(escalada({ value: 1.5, unit: 'g' }, 0.75), 1.1);
  assert.equal(escalada({ value: 1, unit: 'g' }, 0.01), 0.1);
  assert.equal(escalada({ value: 140, unit: 'g' }, 0.79), 110);
  assert.equal(escalada({ value: 1, unit: 'unit' }, 0.1), 0.5);
  // «comprobar» lo controla en la base: cuenta los ítems informados sin valor como una diferencia.
  const cargar = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', 'cargar.mjs'), 'utf8');
  assert.match(cargar, /DIFERENCIA cantidades informadas/);
  assert.match(cargar, /cantidadesDe\(c\.consumo, opcion, delPlan\)/);
});

test('TEST-TUT-16 · el plan con recetas del Recetario: cada opción, una receta para esa comida, la de energía más cercana, sin repetir y siempre la misma (15/12)', async () => {
  const { CAIDA_MAXIMA_DE_PROTEINA, MARGEN_DEL_DIA, PORCIONES, ajustarElDia, cantidadEnPorciones, distanciaALaOpcion, elegirRecetas, energiaDelDia, esOvolactovegetariana, kcalDeLaPorcion, mejorPorcion, proteinaDeLaPorcion, proteinaDelDia, tipoDePlato, todasConReceta, versionDeLaComida } = await import('./entorno-del-tutor/recetario-en-el-plan.mjs');
  const r = (id, nombre, tipos, kcal, proteina) => ({ id, nombre, tipos, kcal, proteina });
  const recetas = [
    r('a1', 'Avena cocida con banana', ['BREAKFAST_OR_SNACK_MEAL'], 380),
    r('a2', 'Tostadas con ricota', ['BREAKFAST_OR_SNACK_MEAL', 'SNACK'], 300),
    r('a3', 'Yogur con granola', ['BREAKFAST_OR_SNACK_MEAL', 'SNACK'], 250),
    r('a4', 'Budín de banana', ['BREAKFAST_OR_SNACK_MEAL'], 420),
    r('s1', 'Barrita de cereal casera', ['SNACK'], 190),
    r('l1', 'Guiso de lentejas', ['LUNCH_OR_DINNER'], 520),
    r('l2', 'Tarta de acelga', ['LUNCH_OR_DINNER'], 480),
    r('l3', 'Fideos con ricota', ['LUNCH_OR_DINNER'], 610),
    r('l4', 'Bowl de quinoa', ['LUNCH_OR_DINNER'], 500),
    r('l5', 'Omelette con ensalada', ['LUNCH_OR_DINNER'], 400),
    r('l6', 'Pizza de verduras', ['LUNCH_OR_DINNER'], 700),
    r('l7', 'Arroz con verduras', ['LUNCH_OR_DINNER'], 480),
  ];
  const dias = [
    {
      label: 'Todos los días',
      meals: [
        { label: 'Desayuno', options: [{ kcal: 400 }, { kcal: 390 }, { kcal: 310 }] },
        { label: 'Colación', options: [{ kcal: 200 }, { kcal: 210 }] },
        { label: 'Almuerzo', options: [{ kcal: 600 }, { kcal: 500 }, { kcal: 490 }] },
        { label: 'Cena', options: [{ kcal: 600 }, { kcal: 500 }, { kcal: 490 }] },
      ],
    },
  ];
  const eleccion = elegirRecetas(dias, recetas);
  const [desayuno, colacion, almuerzo, cena] = eleccion[0].meals;
  const conPorciones = (m) => m.options.map((o) => [o.id, o.porciones]);
  // La de energía más cercana con la porción que más se acerca (DL-228: de 0,75 a 1,5, de a cuartos); después, el día se
  // corrige y, dentro del margen, las porciones vuelven a una donde se puede (adaptar solo lo necesario).
  assert.deepEqual(conPorciones(desayuno), [['a1', 1], ['a2', 1], ['a3', 1]]);
  // La colación es «Snack»: la barrita y, como las otras con Snack ya están en el día, las tostadas.
  assert.deepEqual(conPorciones(colacion), [['s1', 1], ['a2', 1]]);
  // Almuerzo y cena, «Almuerzo o cena», sin repetir dentro de la comida y, mientras haya otras, tampoco en el mismo día.
  assert.deepEqual(conPorciones(almuerzo), [['l7', 1], ['l4', 1], ['l2', 1]]);
  assert.deepEqual(conPorciones(cena), [['l5', 1.5], ['l1', 1], ['l3', 1]]);
  for (const m of eleccion[0].meals) assert.equal(new Set(m.options.map((o) => o.id)).size, m.options.length, `${m.label} repite`);
  // La energía del día queda como la del plan anterior (a menos del 2 %).
  assert.ok(Math.abs(energiaDelDia(eleccion[0]) - energiaDelDia(dias[0])) <= energiaDelDia(dias[0]) * MARGEN_DEL_DIA);
  for (const o of eleccion[0].meals.flatMap((m) => m.options)) assert.ok(PORCIONES.includes(o.porciones), `${o.id}: ${o.porciones} porciones`);
  // Cuando cada opción, sola, queda debajo, el día se corrige de a un cuarto: 3 × 500 kcal para 560 da −10,7 %; con una en
  // 1,25 queda en −3,3 %, y otra más lo pasaría (+4,2 %, más lejos).
  const corregido = elegirRecetas([{ label: 'D', meals: [{ label: 'Almuerzo', options: [{ kcal: 560 }, { kcal: 560 }, { kcal: 560 }] }] }], [
    r('b1', 'Bowl de arroz', ['LUNCH_OR_DINNER'], 500),
    r('c1', 'Canelones de verdura', ['LUNCH_OR_DINNER'], 500),
    r('g1', 'Guiso de garbanzos', ['LUNCH_OR_DINNER'], 500),
  ]);
  assert.deepEqual(conPorciones(corregido[0].meals[0]), [['b1', 1.25], ['c1', 1], ['g1', 1]]);
  assert.equal(Math.round(energiaDelDia(corregido[0])), 542);
  // Nunca fuera de 0,75 a 1,5: si ni así alcanza, queda en 1,5.
  const tope = elegirRecetas([{ label: 'D', meals: [{ label: 'Cena', options: [{ kcal: 1000 }] }] }], [r('b1', 'Bowl de arroz', ['LUNCH_OR_DINNER'], 500)]);
  assert.equal(tope[0].meals[0].options[0].porciones, 1.5);
  assert.deepEqual(mejorPorcion({ kcal: 500 }, { kcal: null }), { porciones: 1, distancia: 0 });
  // Las cantidades en porciones: gramos enteros (de a medio por debajo de diez), unidades de a cuartos, nunca cero.
  assert.deepEqual(cantidadEnPorciones({ value: 22.5, unit: 'g' }, 1.25), { value: 28, unit: 'g' });
  assert.deepEqual(cantidadEnPorciones({ value: 3.3, unit: 'ml' }, 0.75), { value: 2.5, unit: 'ml' });
  assert.deepEqual(cantidadEnPorciones({ value: 0.5, unit: 'unit' }, 1.5), { value: 0.75, unit: 'unit' });
  assert.deepEqual(cantidadEnPorciones({ value: 0.1, unit: 'g' }, 0.75), { value: 0.5, unit: 'g' });
  // Tres empanadas no son tres opciones: mientras haya otro tipo de plato, va otro, aunque quede más lejos en energía.
  const cena3 = elegirRecetas([{ label: 'Día', meals: [{ label: 'Cena', options: [{ kcal: 700 }, { kcal: 700 }, { kcal: 700 }] }] }], [
    r('e1', 'Empanadas de carne', ['LUNCH_OR_DINNER'], 700),
    r('e2', 'Empanadas de humita', ['LUNCH_OR_DINNER'], 690),
    r('e3', 'Empanadas de pollo', ['LUNCH_OR_DINNER'], 680),
    r('t1', 'Tarta de choclo', ['LUNCH_OR_DINNER'], 520),
    r('p1', 'Pollo con arroz', ['LUNCH_OR_DINNER'], 560),
  ]);
  assert.deepEqual(conPorciones(cena3[0].meals[0]), [['e1', 1.25], ['p1', 1], ['t1', 1.25]]);
  // La proteína (crítica de PCE, 15/12): a igual energía, la receta a la que no le falta proteína. Los fideos dan justo
  // 600 kcal pero les faltan 30 g; el pollo, 40 kcal menos y nada de proteína que falte.
  const conProteina = elegirRecetas([{ label: 'D', meals: [{ label: 'Almuerzo', options: [{ kcal: 600, proteina: 45 }] }] }], [
    r('f1', 'Fideos con manteca', ['LUNCH_OR_DINNER'], 600, 15),
    r('p2', 'Pollo al horno con papas', ['LUNCH_OR_DINNER'], 560, 48),
  ]);
  assert.deepEqual(conPorciones(conProteina[0].meals[0]), [['p2', 1]]);
  assert.equal(distanciaALaOpcion({ kcal: 600, proteina: 15 }, 1, { kcal: 600, proteina: 45 }), 240);
  // Y el día: sin salir del margen de energía, las porciones pasan de lo que tiene menos proteína a lo que tiene más.
  const dia = { label: 'D', meals: [{ label: 'Almuerzo', options: [{ id: 'x', kcal: 500, proteina: 10, porciones: 1 }] }, { label: 'Cena', options: [{ id: 'y', kcal: 500, proteina: 40, porciones: 1 }] }] };
  const ajustado = ajustarElDia(dia, { kcal: 1000, proteina: 60 });
  assert.deepEqual(ajustado.meals.map((m) => conPorciones(m)), [[['x', 0.75]], [['y', 1.25]]]);
  assert.equal(energiaDelDia(ajustado), 1000);
  assert.equal(proteinaDelDia(ajustado), 57.5);
  // Si la proteína ya alcanza, no se adapta nada.
  assert.deepEqual(ajustarElDia(dia, { kcal: 1000, proteina: 50 }).meals.map((m) => conPorciones(m)), [[['x', 1]], [['y', 1]]]);
  assert.equal(CAIDA_MAXIMA_DE_PROTEINA, 0.1);
  assert.equal(proteinaDeLaPorcion({ calculation: { perServing: { proteinG: { value: '31.50' } } } }), 31.5);
  assert.deepEqual(['Empanadas de carne', 'Sándwiches de miga', 'Sándwich de milanesa', 'Ñoquis con salsa', 'Tallarines con pesto'].map(tipoDePlato), ['empanada', 'sandwich', 'sandwich', 'noqui', 'tallarin']);
  // Siempre la misma elección, aunque las recetas lleguen en otro orden.
  assert.deepEqual(elegirRecetas(dias, [...recetas].reverse()), eleccion);
  // Si una comida no tiene recetas suficientes de su tipo, lo dice (no repite ni elige una de otra comida).
  assert.throws(() => elegirRecetas([{ label: 'Día', meals: [{ label: 'Almuerzo', options: [{ kcal: 500 }, { kcal: 500 }] }] }], [recetas[5]]), /hay 1 recetas para 2 opciones/);
  assert.throws(() => elegirRecetas([{ label: 'Día', meals: [{ label: 'Brunch', options: [{ kcal: 500 }] }] }], recetas), /no tiene tipos de receta asignados/);
  // Ovolactovegetariana: ni carne ni pescado por el grupo del alimento, ni pollo o caldo por el nombre; huevo y lácteos, sí.
  const grupos = new Map([['carne', 'MEAT'], ['merluza', 'FISH'], ['huevo', 'EGGS'], ['ricota', 'DAIRY']]);
  const receta = (nombre, ingredientes, pasos = []) => ({ name: nombre, ingredients: ingredientes.map(([catalogItemId, name]) => ({ catalogItemId, name })), steps: pasos });
  assert.equal(esOvolactovegetariana(receta('Tarta de ricota', [['huevo', 'Huevo'], ['ricota', 'Ricota']]), grupos), true);
  assert.equal(esOvolactovegetariana(receta('Peceto al horno', [['carne', 'Peceto, magro, crudo']]), grupos), false);
  assert.equal(esOvolactovegetariana(receta('Al horno', [['merluza', 'Filet']]), grupos), false);
  assert.equal(esOvolactovegetariana(receta('Risotto', [['x', 'Arroz']], ['Agregar el caldo de a poco.']), grupos), false);
  // La energía de una porción, del cálculo de la API (texto decimal); sin dato, null.
  assert.equal(kcalDeLaPorcion({ calculation: { perServing: { energyKcal: { value: '512.40' } } } }), 512.4);
  assert.equal(kcalDeLaPorcion({ calculation: { perServing: { energyKcal: { value: null } } } }), null);
  // «Ya está»: todas las opciones con receta, y alguna.
  assert.equal(todasConReceta({ dayTypes: [{ meals: [{ options: [{ recipeVersionId: 'v1' }, { recipeVersionId: 'v2' }] }] }] }), true);
  assert.equal(todasConReceta({ dayTypes: [{ meals: [{ options: [{ recipeVersionId: 'v1' }, { items: [] }] }] }] }), false);
  assert.equal(todasConReceta({ dayTypes: [] }), false);
  // Lo comido va contra la versión de la historia hasta que se activa la de las recetas; después, contra esa.
  const posteriores = [{ id: 'recetas', desde: new Date('2026-12-15T15:00:00Z') }];
  assert.equal(versionDeLaComida('2026-12-15T14:59:59Z', 'historia', posteriores), 'historia');
  assert.equal(versionDeLaComida('2026-12-15T15:00:00Z', 'historia', posteriores), 'recetas');
  assert.equal(versionDeLaComida('2026-12-16T12:00:00Z', 'historia', []), 'historia');
  // La carga la usa: el paso por la API después de las versiones de la historia, las comidas por su versión, y «comprobar».
  const cargar = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', 'cargar.mjs'), 'utf8');
  assert.match(cargar, /X\.planConRecetario\(p\)/);
  assert.match(cargar, /versionDeLaComida\(c\.ocurrio, versionesNut\[c\.version\], posteriores\)/);
  assert.match(cargar, /diferencias \+= await comprobarPlanConRecetario\(h\)/);
  const extras = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', 'extras.mjs'), 'utf8');
  assert.match(extras, /basedOnPlanId: plan\.efectiva\.id/);
  assert.match(extras, /\/nutrition\/plans\/\$\{borradorId\}\/activate/);
  assert.match(extras, /cantidadEnPorciones\(it\.quantity, o\.porciones\)/);
  // Solo recetas con foto (en test, una del recetario no tiene).
  assert.match(extras, /recetas\.filter\(\(r\) => r\.image && /);
  assert.doesNotMatch(extras, /INSERT INTO "version_de_plan_nutricional"/);
  // El comando propio, para una generación ya cargada (test): no crea cuentas ni completa días.
  assert.match(cargar, /comando === 'recetario-en-planes'/);
  assert.doesNotMatch(cargar.slice(cargar.indexOf('async function recetarioEnPlanes'), cargar.indexOf('async function origenDeLaBase')), /cuenta\(|cargar\(h\)|\/registrations/);
  assert.match(cargar, /MAXIMO_DEL_DIA/);
  assert.match(cargar, /pb < pa \* \(1 - CAIDA_MAXIMA_DE_PROTEINA\)/);
});

test('TEST-TUT-17 · la revisión con informe de Valeria: números de lo registrado, el contrato, las reglas de los textos, una por día y solo por la API (15/12)', async () => {
  const { armarLaRevisionConInforme, mejoresSeries, mesetaAntesDe, textosDe, yaHayUnaConInforme, PALABRAS_QUE_NO_VAN } = await import('./entorno-del-tutor/informe-de-la-revision.mjs');
  const BANCA = 'v-banca';
  const SENTADILLA = 'v-sentadilla';
  // Las sesiones como las devuelve API-TRN-21: el original, una corregida y una sin completar.
  const sesion = (fecha, ejercicios, extra = {}) => ({ executionId: `x-${fecha}`, date: fecha, effectiveView: { kind: 'ORIGINAL' }, corrections: [], original: { sessionCondition: 'COMPLETED', exercises: ejercicios }, ...extra });
  const series = (version, ...cargas) => ({ performedExerciseVersionId: version, sets: [{ setKind: 'WARM_UP', load: { value: 20, unit: 'kg' }, completedRepetitions: 5 }, ...cargas.map(([kg, reps], i) => ({ setIndex: i + 2, load: { value: kg, unit: 'kg' }, completedRepetitions: reps }))] });
  const meseta = ['2026-05-21', '2026-05-28', '2026-06-04', '2026-06-18', '2026-07-23'].map((f) => sesion(f, [series(BANCA, [41.25, 7], [41.25, 6])]));
  const ejecuciones = [
    sesion('2026-05-14', [series(BANCA, [40, 7])]),
    ...meseta,
    sesion('2026-08-06', [series(BANCA, [33.75, 7])]),
    sesion('2026-08-13', [series(BANCA, [43.75, 4])]),
    sesion('2026-10-01', [series(SENTADILLA, [60, 5])]),
    // Corregida: vale la corrección (45 × 6), no el original.
    sesion('2026-12-10', [series(BANCA, [42.5, 6])], { effectiveView: { kind: 'CORRECTED', correctionId: 'c1' }, corrections: [{ correctionId: 'c1', correction: { sessionCondition: 'COMPLETED', exercises: [series(BANCA, [45, 6]), series(SENTADILLA, [65, 4])] } }] }),
    sesion('2026-12-12', [series(BANCA, [50, 6])], { original: { sessionCondition: 'NOT_COMPLETED', exercises: [series(BANCA, [50, 6])] } }),
  ];
  const banca = mejoresSeries(ejecuciones, BANCA);
  assert.deepEqual(banca.map((s) => [s.fecha, s.carga, s.reps]).slice(-2), [['2026-08-13', 43.75, 4], ['2026-12-10', 45, 6]]);
  assert.deepEqual(mesetaAntesDe(banca, '2026-08-04'), { desde: '2026-05-21', hasta: '2026-07-23', carga: 41.25, reps: 7, sesiones: 5 });
  assert.equal(mesetaAntesDe(banca.slice(0, 3), '2026-08-04'), null);
  const toma = (id, fecha, peso, cintura) => ({ id, fecha, medidas: { peso, 'perimetro-cintura': cintura, 'perimetro-cadera': 97.5 } });
  const hechos = {
    hoy: '2026-12-15',
    periodo: { start: '2026-09-23', end: '2026-12-15', timeZone: 'America/Argentina/Buenos_Aires' },
    proxima: '2026-12-21',
    plan: 'Fuerza 4-6',
    descarga: { desde: '2026-08-04', hasta: '2026-08-10' },
    banca: { ejercicioId: '00000000-0000-4000-8000-000000000001', series: banca },
    sentadilla: { ejercicioId: '00000000-0000-4000-8000-000000000002', series: mejoresSeries(ejecuciones, SENTADILLA) },
    tomas: [toma('00000000-0000-4000-8000-0000000000a1', '2026-09-10', 62.2, 69.5), toma('00000000-0000-4000-8000-0000000000a2', '2026-10-13', 62.1, 69.4), toma('00000000-0000-4000-8000-0000000000a3', '2026-11-17', 62.2, null)],
  };
  const { cuerpo } = armarLaRevisionConInforme(hechos);
  // El contrato de API-TRN-22 y lo que exige registrar (RF-INF-10): sin un solo problema.
  dominio.RegistrarRevisionDeEntrenamientoRequestSchema.parse(cuerpo);
  assert.deepEqual(dominio.problemasDelInforme(cuerpo.report, 'REGISTRO', { area: 'TRAINING' }), []);
  assert.equal(cuerpo.interpretation, '');
  assert.equal(cuerpo.result, 'MAINTAIN');
  assert.equal(cuerpo.nextAction.nextReviewAt, '2026-12-21');
  // Los hallazgos: el gráfico del press con la meseta, la descarga y la última sesión; la sentadilla; la figura.
  const [h1, h2, h3] = cuerpo.report.findings;
  assert.deepEqual(cuerpo.report.findings.map((h) => h.evidence.kind), ['CHARTS', 'CHARTS', 'FIGURE']);
  assert.match(h1.explanation, /Del 21\/5 al 23\/7, tu mejor serie del press de banca quedó en 41,25 kg en 5 sesiones seguidas \(A\)\./);
  assert.match(h1.explanation, /la primera sesión registrada fue de 43,75 kg × 4, el 13\/8/);
  assert.match(h1.explanation, /el 10\/12, llegaste a 45 kg × 6 \(C\)/);
  assert.deepEqual(h1.signals.map((s) => s.label), ['Misma carga', 'Descarga', 'Última sesión']);
  assert.match(h2.explanation, /de 60 kg × 5 el 1\/10 a 65 kg × 4 el 10\/12/);
  // Las tomas del período (la de septiembre queda afuera) y el dato faltante dicho como tal, nunca cero.
  assert.equal(h3.evidence.currentTakeId, hechos.tomas[2].id);
  assert.equal(h3.evidence.comparedTakeId, hechos.tomas[1].id);
  assert.match(h3.explanation, /cintura 69,4 cm → sin dato/);
  assert.doesNotMatch(h3.explanation, /→ 0/);
  // El recap: frases cortas con los números de los hallazgos, sin fotos ni medidas, con la fuerza y las sesiones de la agenda.
  assert.deepEqual(cuerpo.report.recap.items.map((x) => x.phrase), ['Press de banca: de 41,25 kg a 45 kg', 'Sentadilla: de 60 kg a 65 kg']);
  assert.equal(cuerpo.report.recap.includeMeasures, false);
  assert.deepEqual(cuerpo.report.recap.progress.consistency, { unit: 'SESSIONS' });
  // Las reglas de los textos.
  for (const t of textosDe(cuerpo)) assert.doesNotMatch(t, PALABRAS_QUE_NO_VAN);
  assert.ok(PALABRAS_QUE_NO_VAN.test('el cumplimiento del plan') && PALABRAS_QUE_NO_VAN.test('Adherencia') && PALABRAS_QUE_NO_VAN.test('volumen semanal'));
  // Sin sesiones del press, no se inventa: falla antes de mandar nada.
  assert.throws(() => armarLaRevisionConInforme({ ...hechos, banca: { ...hechos.banca, series: [] } }), /press de banca/);
  // Una por día: «ya» si ese día (en Buenos Aires) ya tiene una con informe; una sin informe no cuenta.
  const previas = [{ reviewId: 'r1', recordedAt: '2026-12-16T02:30:00Z', report: { version: 1, findings: 3 } }, { reviewId: 'r0', recordedAt: '2026-12-15T12:00:00Z' }];
  assert.equal(yaHayUnaConInforme(previas, '2026-12-15')?.reviewId, 'r1');
  assert.equal(yaHayUnaConInforme(previas, '2026-12-16'), null);
  // El comando: escribe solo por la API (API-TRN-22 con la clave de la persona y el día), y «comprobar» lee API-INF-07.
  const cargar = fs.readFileSync(path.join(AQUI, 'entorno-del-tutor', 'cargar.mjs'), 'utf8');
  const comando = cargar.slice(cargar.indexOf('async function revisionConInforme'), cargar.indexOf('async function revisionesConInformeDeValeria'));
  assert.doesNotMatch(comando, /INSERT|UPDATE|\$executeRaw/);
  assert.match(comando, /pedir\('POST', `\/advisees\/\$\{aseId\}\/training\/reviews`, \{ token, cuerpo, clave: idCliente\(`revision-con-informe\|\$\{clave\}\|\$\{hoy\}`\) \}\)/);
  assert.match(comando, /'\/review-reports\/availability'/);
  assert.match(cargar, /`\/me\/reviews\/\$\{ultima\.reviewId\}\/report`/);
  assert.match(cargar, /diferencias \+= await comprobarRevisionConInforme\(conInformeDeValeria\)/);
  // Aplicar (API-TRN-24) solo con la próxima acordada por delante, con esa misma fecha.
  assert.match(comando, /pedir\('POST', `\/training\/reviews\/\$\{reviewId\}\/apply`/);
  assert.match(cargar, /comando === 'revision-con-informe'/);
});