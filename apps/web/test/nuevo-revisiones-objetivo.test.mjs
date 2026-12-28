/** El objetivo nuevo de una revisión (`app/nuevo/personas/ficha/revisiones/mesa/objetivo.ts`): qué falta, las cuentas y lo que se manda. */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const O = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/objetivo.ts');
const R = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/reglas.ts');
const D = await import('@be/domain');

const HOY = '2026-12-26';
const VIEJA = { id: '11111111-1111-4111-8111-111111111111', dia: '2026-05-03', instante: '2026-05-03T15:00:00.000Z' };
const NUEVA = { id: '22222222-2222-4222-8222-222222222222', dia: '2026-11-02', instante: '2026-11-02T15:00:00.000Z' };
const LAS_DOS = [VIEJA, NUEVA];
const DE_COMIDAS = { ...O.SIN_OBJETIVO_NUEVO, kcal: '1950', proteinas: '120', carbohidratos: '228', grasas: '62' };
const PARA = { area: 'nutricion', evaluaciones: LAS_DOS, porQue: ' Bajar de a poco. ', hoy: HOY, zona: 'America/Argentina/Buenos_Aires', ahora: '2026-12-26T15:00:00.000Z' };
const g = (value, unit = 'g/day') => ({ value, unit });
const vigente = (macros) => ({ area: 'nutricion', es: { objective: { estimatedEnergyRequirement: { value: 1950, unit: 'kcal/day' }, macronutrientDistribution: macros } } });

test('en blanco pide cada dato en su lugar, y uno mal escrito dice cómo se escribe', () => {
  assert.deepEqual(O.loQueLeFaltaAlObjetivo(O.SIN_OBJETIVO_NUEVO, 'nutricion', LAS_DOS).map((f) => f.lugar), ['mesa-objetivo-kcal', 'mesa-objetivo-proteinas', 'mesa-objetivo-carbohidratos', 'mesa-objetivo-grasas']);
  assert.deepEqual(O.loQueLeFaltaAlObjetivo(O.SIN_OBJETIVO_NUEVO, 'entrenamiento', LAS_DOS).map((f) => f.lugar), ['mesa-objetivo-enunciado']);
  assert.deepEqual(O.loQueLeFaltaAlObjetivo(DE_COMIDAS, 'nutricion', LAS_DOS), []);
  assert.match(O.loQueLeFaltaAlObjetivo({ ...DE_COMIDAS, kcal: '1.950' }, 'nutricion', LAS_DOS)[0].texto, /sin punto de miles/);
  assert.match(O.loQueLeFaltaAlObjetivo({ ...DE_COMIDAS, kcal: '0' }, 'nutricion', LAS_DOS)[0].texto, /más de cero/);
  assert.match(O.loQueLeFaltaAlObjetivo({ ...DE_COMIDAS, kcal: '19500' }, 'nutricion', LAS_DOS)[0].texto, /hasta 10\.000 kcal por día/);
  assert.match(O.loQueLeFaltaAlObjetivo({ ...DE_COMIDAS, grasas: '6200' }, 'nutricion', LAS_DOS)[0].texto, /hasta 2\.000 g por día/);
  // Cero gramos de un macro es una indicación posible.
  assert.deepEqual(O.loQueLeFaltaAlObjetivo({ ...DE_COMIDAS, grasas: '0' }, 'nutricion', LAS_DOS), []);
});

test('sin saber las evaluaciones no se registra: no leídas y ninguna son cosas distintas', () => {
  assert.match(O.loQueLeFaltaAlObjetivo(DE_COMIDAS, 'nutricion', null)[0].texto, /Todavía no leímos/);
  assert.match(O.loQueLeFaltaAlObjetivo(DE_COMIDAS, 'nutricion', [])[0].texto, /todavía no tiene ninguna/);
  assert.equal(O.elObjetivoNuevo(DE_COMIDAS, { ...PARA, evaluaciones: [] }), null);
});

test('se apoya en la última evaluación, salvo que se elija otra', () => {
  assert.equal(O.laEvaluacion(DE_COMIDAS, LAS_DOS), NUEVA);
  assert.equal(O.laEvaluacion({ ...DE_COMIDAS, evaluacion: VIEJA.id }, LAS_DOS), VIEJA);
  assert.equal(O.laEvaluacion({ ...DE_COMIDAS, evaluacion: 'ya-no-esta' }, LAS_DOS), NUEVA);
  assert.equal(O.laEvaluacion(DE_COMIDAS, []), null);
});

test('la suma de los gramos dice cuánto más o menos, y las partes son de las calorías escritas', () => {
  const c = O.laCuenta(DE_COMIDAS);
  assert.equal(c.texto, 'Los gramos suman 1.950 kcal, las que pusiste.');
  assert.equal(c.partesEnTexto.replaceAll('\u00a0', ' '), 'Proteínas 25, Carbohidratos 47 y Grasas 29 % de las 1.950 kcal.');
  assert.match(O.laCuenta({ ...DE_COMIDAS, kcal: '2000' }).texto, /1\.950 kcal: 50 menos que las que pusiste/);
  assert.match(O.laCuenta({ ...DE_COMIDAS, kcal: '1900' }).texto, /50 más que/);
  assert.equal(O.laCuenta({ ...DE_COMIDAS, grasas: '' }), null);
  assert.deepEqual([O.laCuenta({ ...DE_COMIDAS, kcal: '' }).partes, O.laCuenta({ ...DE_COMIDAS, kcal: '' }).partesEnTexto], [[], null]);
});

test('el de hoy se escribe en gramos, aunque un macro esté como parte de las calorías', () => {
  assert.deepEqual(O.elDeHoy(vigente({ protein: g(120), carbohydrate: g(228), fat: g(62.5) })), { kcal: '1950', proteinas: '120', carbohidratos: '228', grasas: '62,5', porComida: '' });
  assert.equal(O.elDeHoy(vigente({ protein: g(25, 'energy_share'), carbohydrate: g(0.5, 'energy_share'), fat: g(62) })).proteinas, '121,9');
  assert.equal(O.elDeHoy({ area: 'nutricion', es: { objective: null } }), null);
  assert.deepEqual(O.elDeHoy({ area: 'entrenamiento', es: { objective: { objective: { statement: 'Más fuerza.' } } } }), { enunciado: 'Más fuerza.' });
});

test('cómo se reparte entre las comidas pasa del de hoy al nuevo, y vacío no va', () => {
  const deHoy = vigente({ protein: g(120), carbohydrate: g(228), fat: g(62) });
  deHoy.es.objective.mealDistribution = 'Parejas en las cuatro comidas.';
  assert.equal(O.elDeHoy(deHoy).porComida, 'Parejas en las cuatro comidas.');
  assert.equal(O.elObjetivoNuevo({ ...DE_COMIDAS, porComida: ' Parejas. ' }, PARA).mealDistribution, 'Parejas.');
  assert.equal(O.elObjetivoNuevo({ ...DE_COMIDAS, porComida: '  ' }, PARA).mealDistribution, null);
});

test('un reparto habitual escribe los gramos y no toca las calorías', () => {
  const con = O.conElReparto({ ...DE_COMIDAS, metodo: 'ISAK' }, { distribution: { protein: g(150), carbohydrate: g(200), fat: g(60.5) } });
  assert.deepEqual([con.kcal, con.proteinas, con.carbohidratos, con.grasas, con.metodo], ['1950', '150', '200', '60,5', 'ISAK']);
});

test('lo que se manda entra en el contrato de cada área, con el porqué de la revisión', () => {
  const comidas = O.elObjetivoNuevo(DE_COMIDAS, PARA);
  D.CrearObjetivoRequestSchema.parse(comidas);
  assert.deepEqual([comidas.evaluationId, comidas.effectiveFrom, comidas.rationale, comidas.methodStatement], [NUEVA.id, PARA.ahora, 'Bajar de a poco.', null]);
  const entrena = O.elObjetivoNuevo({ ...O.SIN_OBJETIVO_NUEVO, enunciado: ' Más fuerza. ' }, { ...PARA, area: 'entrenamiento' });
  D.CrearObjetivoDeEntrenamientoRequestSchema.parse(entrena);
  assert.equal(entrena.objective.statement, 'Más fuerza.');
  // Con otro día, rige desde que empieza ese día donde vive la persona.
  assert.equal(O.elObjetivoNuevo({ ...DE_COMIDAS, desde: '2027-01-01' }, PARA).effectiveFrom, '2027-01-01T03:00:00.000Z');
});

test('el objetivo escrito no entra en el borrador, sigue al volver a leerlo y avisa que quedaría solo acá', () => {
  const e = { ...R.enBlanco({ desde: '2026-12-14', hasta: HOY }), resultado: 'CHANGE_OBJECTIVE', porQue: 'x', sigue: 'y', objetivo: DE_COMIDAS };
  assert.doesNotMatch(JSON.stringify(R.paraGuardar(e, HOY)), /1950/);
  const leido = R.deLoGuardado(JSON.parse(JSON.stringify(R.paraGuardar(e, HOY))), e);
  assert.equal(leido.objetivo, DE_COMIDAS);
  assert.equal(R.quedaSoloAca(e), true);
  assert.equal(R.quedaSoloAca({ ...e, objetivo: O.SIN_OBJETIVO_NUEVO }), false);
  // Con otra decisión, lo del objetivo no viaja ni frena.
  assert.equal(R.quedaSoloAca({ ...e, resultado: 'MAINTAIN' }), false);
});
