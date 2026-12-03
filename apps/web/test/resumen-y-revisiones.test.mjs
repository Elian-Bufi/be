/**
 * WP-RESUMEN-Y-REVISIONES · TEST-RR-01 a 03 · el primer pedido (martes 1/12), leyendo el código, sin React:
 *  - TEST-RR-01 (RR-01): «Última revisión» en el Resumen de Nutrición y de Entrenamiento sale de un solo componente,
 *    dice si está aplicada o sin aplicar y abre esa revisión (`revision=`), no el principio de la lista;
 *  - TEST-RR-02 (RR-02 y C09, 2/12): el objetivo del Resumen de Nutrición dibuja los macros en un anillo con su leyenda
 *    (gramos y parte de las kcal): uno en proporción de las kcal nunca lleva «g»; la cuenta de los gramos del formulario
 *    del objetivo, en un renglón que se abre;
 *  - TEST-RR-03 (RR-11): desde la ficha («Desde la revisión del …») y desde la línea de tiempo («Ver en … · Revisiones»),
 *    el enlace lleva el id de esa revisión;
 *  - TEST-RR-04 (RR-03 y C06, 2/12): los registros de los últimos 7 días en el Resumen de Nutrición son un vistazo de la
 *    semana (una fila por comida del plan, una columna por día) que sale de la lectura del contexto que el Resumen ya hace
 *    (API-NUT-17, el mismo rango que «Últimos 7 días», `p=7`), cuenta como la ficha (DL-153) y no lee una falla como «Sin
 *    registros».
 *
 * Mutaciones verificadas: volver a `cantidad(..., 'g')` en el objetivo (TEST-RR-02), quitar `conElOrigen: 'revision'` de
 * un área (TEST-RR-03) y volver a «Ver revisiones» sin el id (TEST-RR-01) ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Los módulos del website importan sin extensión (como pide el website): el gancho prueba con `.ts`.
const gancho = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);
const VISTAZO = await import('../src/app/pro/advisees/nutrition/vistazo-de-la-semana.ts');
const MACROS = await import('../src/app/pro/advisees/nutrition/macros-del-objetivo.ts');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
const ULTIMA = leer('ultima-revision.tsx');
const RES_NUT = leer('nutrition/resumen.tsx');
const RES_ENT = leer('training/resumen.tsx');
const TIRA = leer('seguimiento/tira-del-objetivo.tsx');
const REGISTRO = leer('seguimiento/registro-original.tsx');
const RESUMEN_AREA = leer('seguimiento/resumen-area.tsx');

test('TEST-RR-01: «Última revisión», una sola pieza en los dos Resúmenes, que abre esa revisión', () => {
  for (const [nombre, fuente] of [
    ['Nutrición', RES_NUT],
    ['Entrenamiento', RES_ENT],
  ]) {
    // Desde el 2026-12-03 (el Resumen de cada área), la última revisión va en el renglón de lo pendiente, con su resultado,
    // de las revisiones del contexto (previousReviews).
    assert.match(fuente, /<LoPendiente/, `${nombre}: el renglón`);
    assert.match(fuente, /resultado: ETIQUETA_DE_RESULTADO\[ultima\.result\], aplicada: ultima\.application !== null/, `${nombre}: sale de previousReviews, con su resultado`);
    assert.match(fuente, /ir\(\{ vista: 'revisiones', revision: reviewId \}, \{ agregarAlHistorial: true \}\)/, `${nombre}: abre esa revisión`);
  }
  // Entrenamiento ya no arma su propio texto: el mismo de Nutrición.
  assert.doesNotMatch(RES_ENT, /ETIQUETA_DE_RESULTADO\[revision\.result\]/);
  assert.match(ULTIMA, /if \(!r\.application\) return 'sin aplicar';/);
  assert.match(ULTIMA, /cerró el seguimiento/);
  assert.match(ULTIMA, /accion="Ver la revisión" onIr=\{\(\) => onVer\(revision\.reviewId\)\}/);
  assert.match(ULTIMA, /Próxima acción: \{revision\.nextAction\.description\}/);
  // Ubicar, no calificar: ni «cumplimiento» ni «adherencia», tampoco en negación (B05).
  assert.doesNotMatch(ULTIMA, /cumplimiento|adherencia/i);
  const PENDIENTE = leer('resumen-del-area/pendiente.tsx');
  assert.match(PENDIENTE, /ultima\.aplicada \? ', aplicada' : ', sin aplicar'/);
  assert.doesNotMatch(PENDIENTE, /cumplimiento|adherencia/i);
});

test('TEST-RR-02 y C09: el objetivo de Nutrición, los macros dibujados con su unidad y la cuenta de los gramos', () => {
  // Desde el 2026-12-03 (el Resumen de cada área): los macros en una barra, con la misma cuenta (`repartoDelObjetivo`): cada
  // uno con sus gramos y su parte de las kcal con la base a la vista (ED-30), nunca un cumplimiento.
  const objetivo = RES_NUT.slice(RES_NUT.indexOf('<p className="ra-objetivo__grande">'), RES_NUT.indexOf('<b>Fundamento:</b>'));
  assert.ok(objetivo.length > 0);
  assert.match(RES_NUT, /const reparto = efectivo \? repartoDelObjetivo\(efectivo\) : null;/);
  assert.match(objetivo, /<b>\{p\.nombre\}<\/b> \{p\.gramos \?\? ''\}/);
  assert.match(objetivo, /<small>\{p\.porcentaje\}<\/small>/);
  assert.doesNotMatch(objetivo, /cumplimiento|adherencia/i);
  const PANTALLA = leer('nutrition/macros-del-objetivo-en-pantalla.tsx');
  // La cuenta, con las funciones del formulario del objetivo (NUP-07): en un renglón que se abre, sin perder nada; si los
  // gramos no coinciden con las kcal indicadas, el aviso queda a la vista.
  assert.match(PANTALLA, /const k = kcalDeLosGramos\(gramos, kcal\);/);
  assert.match(PANTALLA, /<details className="macros-del-objetivo__cuenta" data-kcal-del-objetivo>/);
  assert.match(PANTALLA, /<p>\{C\.kcalDeLosGramos\(k\)\}<\/p>/);
  assert.match(PANTALLA, /porcentajeDeLasKcal\(m, gramos\[m\], kcal\)/);
  assert.match(PANTALLA, /\{noCoinciden && k \? \(\s*<p className="kcal-del-objetivo__aviso/);
  assert.match(PANTALLA, /sinLasKcalDeLosGramos\(macrosEnProporcion\(objetivo\)\)/);
  // Los íconos de cada macro, los de la tira «Objetivo del día» de la ficha.
  assert.match(PANTALLA, /<Icono nombre=\{ICONO_DEL_MACRO\[p\.macro\]\} tamano=\{18\} \/>/);
  // Con gramos: la parte de las kcal indicadas, con 4, 4 y 9 kcal por gramo.
  const r = MACROS.repartoDelObjetivo({ estimatedEnergyRequirement: { value: 2150 }, macronutrientDistribution: { protein: { value: 139, unit: 'g/day' }, carbohydrate: { value: 250, unit: 'g/day' }, fat: { value: 66, unit: 'g/day' } } });
  assert.equal(r.kcal, '2.150');
  assert.deepEqual(
    r.partes.map((p) => [p.nombre, p.gramos, p.porcentaje]),
    [
      ['Proteínas', '139 g', '26 % de las 2.150 kcal'],
      ['Carbohidratos', '250 g', '47 % de las 2.150 kcal'],
      ['Grasas', '66 g', '28 % de las 2.150 kcal'],
    ],
  );
  assert.deepEqual(
    r.arcos.map((a) => [a.macro, Number(a.desde.toFixed(4)), Number(a.largo.toFixed(4))]),
    [
      ['protein', 0, 0.2586],
      ['carbohydrate', 0.2586, 0.4651],
      ['fat', 0.7237, 0.2763],
    ],
  );
  // En proporción de las kcal (objetivos viejos; «0,25» y «25» dicen lo mismo): se dibuja, sin gramos y diciéndolo.
  const viejo = MACROS.repartoDelObjetivo({ estimatedEnergyRequirement: { value: 2300 }, macronutrientDistribution: { protein: { value: 0.25, unit: 'energy_share' }, carbohydrate: { value: 240, unit: 'g/day' }, fat: { value: 30, unit: 'energy_share' } } });
  assert.deepEqual(
    viejo.partes.map((p) => [p.gramos, p.porcentaje]),
    [
      [null, '25 % de las 2.300 kcal (proporción)'],
      ['240 g', '42 % de las 2.300 kcal'],
      [null, '30 % de las 2.300 kcal (proporción)'],
    ],
  );
  // Si los gramos pasan las kcal indicadas, la vuelta se reparte: el anillo no se sale de sí.
  const pasado = MACROS.repartoDelObjetivo({ estimatedEnergyRequirement: { value: 2000 }, macronutrientDistribution: { protein: { value: 150, unit: 'g/day' }, carbohydrate: { value: 300, unit: 'g/day' }, fat: { value: 80, unit: 'g/day' } } });
  assert.ok(Math.abs(pasado.arcos.reduce((s, a) => s + a.largo, 0) - 1) < 1e-9);
  assert.equal(pasado.partes[0].porcentaje, '30 % de las 2.000 kcal', 'la leyenda dice la parte de las kcal indicadas, sin ajustar');
  // El «%» es la parte de las kcal, con su base (decisión del 18/11): nunca un cumplimiento.
  for (const fuente of [PANTALLA, leer('nutrition/macros-del-objetivo.ts')]) assert.doesNotMatch(fuente.replace(/\/\*[\s\S]*?\*\//g, ''), /cumplimiento|adherencia/i);
  // La unidad del texto de la tira de la ficha sigue igual: uno en proporción de las kcal no son gramos.
  assert.match(TIRA, /export const textoDelMacro = \(m: Macro\): string => \{\s*const v = valorDelMacro\(m\);/);
  assert.match(TIRA, /m\.unit === 'g\/day' \? \{ cifra: numero\(m\.value\), unidad: 'g' \} : \{ cifra: numero\(m\.value\), unidad: 'de las calorías \(proporción\)' \}/);
});

test('TEST-RR-03: la ficha y la línea de tiempo abren la revisión justa', () => {
  assert.match(REGISTRO, /NUTRITION_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(REGISTRO, /TRAINING_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(RESUMEN_AREA, /<Enlace href=\{`\$\{revisiones\}&revision=\$\{encodeURIComponent\(revision\.reviewId\)\}`\}>/);
});

test('TEST-RR-04 y C06: los registros de la semana, un vistazo comida por día con la lectura que el Resumen ya hace', () => {
  const SEMANA = leer('nutrition/registros-de-la-semana.tsx');
  const VISTAZO = leer('nutrition/vistazo-de-la-semana.ts');
  const INFORMACION = leer('seguimiento/informacion.tsx');
  // Desde el 2026-12-03, «Las comidas del plan, día por día» (las últimas cuatro semanas) reemplaza al vistazo de 7 días, con
  // la lectura del contexto de revisión que el Resumen ya hace, ahora del período de la ficha, sin otra operación.
  assert.match(RES_NUT, /<ComidasDelPlanDiaPorDia \/>/);
  assert.match(RES_NUT, /pedido\('contexto'\) \? api\.contextoDeRevision\(token, asesoradoId, \{ periodStart: periodo\.desde, periodEnd: periodo\.hasta \}\) : null/);
  const MATRIZ = leer('resumen-del-area/nutricion.tsx');
  const comidas = MATRIZ.slice(MATRIZ.indexOf('export function ComidasDelPlanDiaPorDia'), MATRIZ.indexOf('// ─── A qué hora come'));
  assert.doesNotMatch(comidas, /api\./);
  assert.match(comidas, /matrizDeLasComidas\(contexto\.descriptiveContrast\.days, desde, hasta, hoy\)/);
  assert.doesNotMatch(SEMANA, /api\./);
  assert.match(SEMANA, /export const DIAS_DE_LA_SEMANA_DEL_RESUMEN = 7;/);
  assert.match(SEMANA, /&p=\$\{DIAS_DE_LA_SEMANA_DEL_RESUMEN\}/);
  // Una tabla de verdad, y cada celda dice en palabras su comida, su día y lo que hay.
  assert.match(SEMANA, /<table className="vistazo-de-la-semana__tabla">/);
  assert.match(SEMANA, /<th scope="row">\s*<span className="vistazo-de-la-semana__comida">\{f\.comida\}<\/span>\s*<\/th>/);
  assert.match(SEMANA, /\{`\$\{f\.comida\}, \$\{d\.largo\}\$\{d\.hoy \? ' \(hoy, en curso\)' : ''\}: \$\{c\.estado\}`\}/);
  // La cuenta de la línea de abajo es la de la ficha y Analizar (DL-153), y la ficha sigue con su texto.
  assert.match(VISTAZO, /comidasDelPlanSumadas\(terminados\.map\(comidasDelPlanDelDia\)\)/);
  assert.match(INFORMACION, /textoDeLaCobertura\(c\)/);
  // Una falla no es «Sin registros»; sin porcentaje ni palabras que califiquen, y «completo» no se dice.
  assert.match(SEMANA, /contexto && !contexto\.ok \? <span className="tenue">No se pudo leer: no quiere decir que no haya\./);
  for (const fuente of [SEMANA, VISTAZO]) assert.doesNotMatch(fuente.replace(/\/\*[\s\S]*?\*\//g, ''), /%|porcentaje|cumplimiento|adherencia|complet/i);
});

/** La semana de Carolina R. en miniatura: del jueves 26/11 al miércoles 2/12 (hoy), con un plan de cuatro comidas. */
function semanaDePrueba() {
  const comidas = [
    ['m1', 'Desayuno'],
    ['m2', 'Almuerzo'],
    ['m3', 'Merienda'],
    ['m4', 'Cena'],
  ];
  const sin = (id, label, diferentes = []) => ({ mealId: id, label, state: 'NO_DATA', registeredOptionId: null, executionId: null, differentMealExecutionIds: diferentes, quantityDifferences: [] });
  const con = (id, label, ejecucion) => ({ mealId: id, label, state: 'REGISTERED', registeredOptionId: 'o1', executionId: ejecucion, differentMealExecutionIds: [], quantityDifferences: [] });
  const dia = (date, meals, extra = {}) => ({ date, planId: 'p1', dayTypeId: 'd1', dataState: 'NO_DATA', meals, outsidePrescription: [], ...extra });
  const vacias = () => comidas.map(([id, l]) => sin(id, l));
  const ingesta = (executionId, origin, conCantidades, localDate) => ({ executionId, origin, consumedItems: conCantidades ? [{ itemId: 'i1', quantity: { value: 100, unit: 'g' } }] : [], localDate });
  return {
    period: { start: '2026-11-26', end: '2026-12-02', timeZone: 'America/Argentina/Buenos_Aires' },
    descriptiveContrast: {
      days: [
        { date: '2026-11-26', planId: null, dayTypeId: null, dataState: 'NO_DATA', meals: [], outsidePrescription: [] },
        dia('2026-11-27', vacias()),
        dia('2026-11-28', vacias()),
        dia('2026-11-29', vacias()),
        dia('2026-11-30', [con('m1', 'Desayuno', 'e1'), con('m2', 'Almuerzo', 'e2'), sin('m3', 'Merienda', ['x1']), sin('m4', 'Cena')], {
          dataState: 'HAS_DATA',
          outsidePrescription: [
            { executionId: 'x1', description: 'Tostado' },
            { executionId: 'x2', description: 'Alfajor' },
          ],
        }),
        dia('2026-12-01', [con('m1', 'Desayuno', 'e3'), con('m2', 'Almuerzo', 'e4'), con('m3', 'Merienda', 'e5'), con('m4', 'Cena', 'e6')], { dataState: 'HAS_DATA' }),
        dia('2026-12-02', [con('m1', 'Desayuno', 'e7'), sin('m2', 'Almuerzo'), sin('m3', 'Merienda'), sin('m4', 'Cena')], { dataState: 'HAS_DATA' }),
      ],
    },
    registeredIntakes: [
      ingesta('e1', 'PRESCRIBED', true, '2026-11-30'),
      ingesta('e2', 'PRESCRIBED', false, '2026-11-30'),
      ingesta('x1', 'OUTSIDE_PRESCRIPTION', false, '2026-11-30'),
      ingesta('x2', 'OUTSIDE_PRESCRIPTION', false, '2026-11-30'),
      ...['e3', 'e4', 'e5', 'e6'].map((e) => ingesta(e, 'PRESCRIBED', true, '2026-12-01')),
      ingesta('e7', 'PRESCRIBED', true, '2026-12-02'),
    ],
  };
}

test('C06: el vistazo de la semana, una fila por comida del plan y una columna por día, con sus marcas', () => {
  const v = VISTAZO.vistazoDeLaSemana(semanaDePrueba());
  assert.deepEqual(
    v.dias.map((d) => `${d.corto} ${d.numero}${d.hoy ? ' (hoy)' : ''}`),
    ['jue 26', 'vie 27', 'sáb 28', 'dom 29', 'lun 30', 'mar 1', 'mié 2 (hoy)'],
  );
  // En el orden del plan, y lo registrado fuera de las comidas del plan en su propia fila.
  assert.deepEqual(
    v.filas.map((f) => f.comida),
    ['Desayuno', 'Almuerzo', 'Merienda', 'Cena', 'Fuera del plan'],
  );
  const marcas = Object.fromEntries(v.filas.map((f) => [f.comida, f.celdas.map((c) => c.marca).join(' ')]));
  assert.equal(marcas.Desayuno, 'SIN_PLAN SIN_REGISTRO SIN_REGISTRO SIN_REGISTRO REGISTRADA REGISTRADA REGISTRADA');
  assert.equal(marcas.Almuerzo, 'SIN_PLAN SIN_REGISTRO SIN_REGISTRO SIN_REGISTRO SIN_CANTIDADES REGISTRADA SIN_REGISTRO');
  assert.equal(marcas.Merienda, 'SIN_PLAN SIN_REGISTRO SIN_REGISTRO SIN_REGISTRO COMIDA_DIFERENTE REGISTRADA SIN_REGISTRO');
  assert.equal(marcas['Fuera del plan'], 'NO_INDICADA NO_INDICADA NO_INDICADA NO_INDICADA COMIDA_DIFERENTE NO_INDICADA NO_INDICADA');
  // Lo que dice el lector de pantalla en cada celda: «Almuerzo, martes 1: registrado».
  const enPalabras = (comida, i) => {
    const f = v.filas.find((x) => x.comida === comida);
    return `${f.comida}, ${v.dias[i].largo}: ${f.celdas[i].estado}`;
  };
  assert.equal(enPalabras('Almuerzo', 5), 'Almuerzo, martes 1: registrado');
  assert.equal(enPalabras('Almuerzo', 4), 'Almuerzo, lunes 30: registrado sin cantidades');
  assert.equal(enPalabras('Merienda', 4), 'Merienda, lunes 30: comida diferente, fuera del plan');
  assert.equal(enPalabras('Cena', 6), 'Cena, miércoles 2: todavía sin registro', 'hoy sigue en curso');
  assert.equal(enPalabras('Cena', 0), 'Cena, jueves 26: sin plan vigente ese día');
  // La leyenda, solo con las marcas que aparecen y en una línea.
  assert.deepEqual(
    v.leyenda.map((l) => l.texto),
    ['registrado', 'sin cantidades', 'comida diferente', 'sin registro', 'sin plan vigente'],
  );
  // La línea de abajo: las comidas del plan de los días con registros, sin hoy (DL-153); una comida diferente tiene registro.
  assert.equal(v.resumen, '7 de 8 comidas del plan con registro en los 2 días con registros, sin contar hoy.');
});

test('C06: el orden del plan con otro día tipo, y las semanas sin registros', () => {
  const s = semanaDePrueba();
  // El sábado fue otro día tipo, con una comida más entre el almuerzo y la merienda: se intercala en su lugar.
  s.descriptiveContrast.days[2] = { ...s.descriptiveContrast.days[2], dayTypeId: 'd2', meals: [...s.descriptiveContrast.days[2].meals.slice(0, 2), { mealId: 'm5', label: 'Antes de entrenar', state: 'NO_DATA', registeredOptionId: null, executionId: null, differentMealExecutionIds: [], quantityDifferences: [] }, ...s.descriptiveContrast.days[2].meals.slice(2)] };
  const v = VISTAZO.vistazoDeLaSemana(s);
  assert.deepEqual(
    v.filas.map((f) => f.comida),
    ['Desayuno', 'Almuerzo', 'Antes de entrenar', 'Merienda', 'Cena', 'Fuera del plan'],
  );
  assert.equal(v.filas[2].celdas.map((c) => c.marca).join(' '), 'SIN_PLAN NO_INDICADA SIN_REGISTRO NO_INDICADA NO_INDICADA NO_INDICADA NO_INDICADA');
  // Sin registros en los 7 días, o solo hoy: la línea lo dice, nunca «0 de 8».
  const vacia = semanaDePrueba();
  vacia.descriptiveContrast.days = vacia.descriptiveContrast.days.map((d) => ({ ...d, dataState: 'NO_DATA', outsidePrescription: [], meals: d.meals.map((m) => ({ ...m, state: 'NO_DATA', executionId: null, differentMealExecutionIds: [] })) }));
  assert.equal(VISTAZO.vistazoDeLaSemana(vacia).resumen, 'Sin registros en los últimos 7 días.');
  const soloHoy = semanaDePrueba();
  soloHoy.descriptiveContrast.days = soloHoy.descriptiveContrast.days.map((d) => (d.date === '2026-12-02' ? d : { ...d, dataState: 'NO_DATA', outsidePrescription: [], meals: d.meals.map((m) => ({ ...m, state: 'NO_DATA', executionId: null, differentMealExecutionIds: [] })) }));
  assert.equal(VISTAZO.vistazoDeLaSemana(soloHoy).resumen, 'Solo hay registros de hoy, que sigue en curso.');
});

test('C06: sin saber el día tipo, «no hay registros» solo en un día sin registros; con solo comidas diferentes, lo dice (mutación: el mismo texto para los dos)', () => {
  const s = semanaDePrueba();
  // Un plan con dos días tipo: el viernes y el sábado no se sabe cuál correspondía. El viernes no hay nada; el sábado,
  // solo una comida diferente (ninguna opción del plan), que no dice qué día tipo era.
  s.descriptiveContrast.days[1] = { ...s.descriptiveContrast.days[1], dayTypeId: null, meals: [], dataState: 'NO_DATA' };
  s.descriptiveContrast.days[2] = { ...s.descriptiveContrast.days[2], dayTypeId: null, meals: [], dataState: 'HAS_DATA', outsidePrescription: [{ executionId: 'x3', description: 'Pizza' }] };
  s.registeredIntakes.push({ executionId: 'x3', origin: 'OUTSIDE_PRESCRIPTION', consumedItems: [], localDate: '2026-11-28' });
  const v = VISTAZO.vistazoDeLaSemana(s);
  const desayuno = v.filas.find((f) => f.comida === 'Desayuno');
  assert.equal(desayuno.celdas[1].marca, 'SIN_DIA_TIPO');
  assert.equal(desayuno.celdas[2].marca, 'SIN_DIA_TIPO');
  assert.equal(desayuno.celdas[1].estado, 'sin saber qué comidas indicaba el plan: tiene más de un día tipo y ese día no hay registros');
  assert.equal(desayuno.celdas[2].estado, 'sin saber qué comidas indicaba el plan: tiene más de un día tipo y ese día solo hay comidas diferentes');
  assert.doesNotMatch(desayuno.celdas[2].estado, /no hay registros/);
  // La comida diferente del sábado sigue a la vista, en su fila.
  assert.equal(v.filas.find((f) => f.comida === 'Fuera del plan').celdas[2].marca, 'COMIDA_DIFERENTE');
});

test('TEST-RR-05 (RR-04 y RR-40): los pendientes del Resumen, con la regla de la ficha y sin «nada pendiente» a ciegas', () => {
  const PENDIENTES = leer('pendientes-del-area.tsx');
  const MARCO = leer('marco-del-area.tsx');
  assert.match(PENDIENTES, /const pendientes = pendientesDelArea\(area, dominio\.summary, hoy\);/);
  assert.match(PENDIENTES, /textoDeObservacion\(o, formato\)/);
  // Lo leído por el marco (API-DSH-03), sin otra lectura; sin saberlo, el bloque no aparece.
  assert.match(PENDIENTES, /if \(resumen === null \|\| resumen === 'nada'\) return null;/);
  assert.match(PENDIENTES, /if \(pendientes\.length === 0\) return null;/);
  assert.doesNotMatch(PENDIENTES, /api\./);
  assert.doesNotMatch(PENDIENTES.replace(/\/\*\*[\s\S]*?\*\//g, ''), /[Nn]ada pendiente/);
  assert.match(MARCO, /<ContextoDelResumenDelMarco\.Provider value=\{resumen\}>/);
  // Desde el 2026-12-03, en el renglón de lo pendiente, con la misma regla y la misma lectura del marco.
  const PENDIENTE = leer('resumen-del-area/pendiente.tsx');
  assert.match(PENDIENTE, /pendientesDelArea\(area, resumen, hoy\)/);
  assert.match(PENDIENTE, /textoDeObservacion\(o, formato\)/);
  assert.doesNotMatch(PENDIENTE, /api\./);
  assert.doesNotMatch(PENDIENTE.replace(/\/\*\*[\s\S]*?\*\//g, ''), /[Nn]ada pendiente/);
  assert.match(RES_NUT, /<LoPendiente\s+area="NUTRICION"/);
  assert.match(RES_ENT, /<LoPendiente area="ENTRENAMIENTO"/);
});

test('TEST-RR-06 (RR-05 y RR-06): lo registrado al lado del objetivo, sin restar, y la semana día por día', () => {
  const FRENTE = leer('nutrition/lo-registrado-frente-al-objetivo.tsx');
  const SEMANA = leer('nutrition/la-semana-en-el-resumen.tsx');
  // La media de Analizar y de la ficha: resumirPeriodo con la definición de la métrica, y su cobertura en palabras.
  assert.match(FRENTE, /const DEFINICION = definicionDeMetrica\('nutricion\.energia'\);/);
  assert.match(FRENTE, /resumirPeriodo\(estado\.serie, DEFINICION, rango\.desde, rango\.hasta, rango\.hoy\)/);
  assert.match(FRENTE, /coberturaBreve\(r\)\.principal/);
  assert.match(FRENTE, /leerMetricaNutricional\(lectura, 'ENERGY', rango\.desde, rango\.hasta\)/);
  // Nunca una resta del objetivo (DL-153) ni un cero por falta de datos.
  const codigo = FRENTE.replace(/\/\*\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(codigo, /estimatedEnergyRequirement|−|diferencia/);
  assert.match(codigo, /no es un cero/);
  // Desde el 2026-12-03: el objetivo y lo registrado, del mismo tamaño en las cifras del ciclo, sin restar y sin un cero.
  const PIEZAS = leer('resumen-del-area/nutricion.tsx');
  const cifras = PIEZAS.slice(PIEZAS.indexOf('export function useCifrasDeNutricion'), PIEZAS.indexOf('// ─── Calorías y macros por día'));
  assert.match(cifras, /rotulo: 'Objetivo', marca: 'hueco'/);
  assert.match(cifras, /rotulo: 'Registrado', marca: 'lleno'/);
  assert.doesNotMatch(cifras, /−|diferencia/);
  assert.match(PIEZAS, /registros sin cantidades \(no es un cero\)/);
  // GR-14, el gráfico de «Patrones», con la tira por comida: el mismo componente, el mismo período de 7 días.
  assert.match(SEMANA, /<IndicadoYRegistradoPorDia lectura=\{lectura\} periodo=\{periodo\} densidad="COMPLETA"/);
  assert.match(SEMANA, /restarDias\(hoy, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1\)/);
  // Y día por día, las calorías y un macro, con la media de la semana y el objetivo (la pieza que reemplaza a la semana).
  assert.match(RES_NUT, /<CaloriasYMacrosPorDia corte=/);
});

test('C10 (2/12): en «Estado del seguimiento», el renglón título-valor-acceso se toca entero, se resalta al pasar y muestra el foco; para el lector es un solo control con el renglón completo (mutaciones: volver al botón suelto, sacar el rótulo del nombre accesible, tapar la flecha con lo que cubre el renglón)', () => {
  const ACCESO = readFileSync(join(RAIZ, '../../../components/acceso-del-renglon.tsx'), 'utf8');
  assert.match(ACCESO, /aria-label=\{`\$\{rotulo\}: \$\{valor\}\. \$\{accion\}`\}/);
  // Desde el 2026-12-03, «Estado del seguimiento» se fue: cada pieza del Resumen se toca entera (`Pieza` con su destino: un
  // solo enlace, el título, y el clic redundante en el resto), sin botones sueltos.
  for (const [nombre, fuente] of [
    ['Nutrición', RES_NUT],
    ['Entrenamiento', RES_ENT],
  ]) {
    assert.match(fuente, /<Pieza titulo="El ciclo de [^"]+" ancla="ciclo-del-area" destino=\{\{ href: href\('/, `${nombre}: el ciclo lleva a su sección`);
    assert.doesNotMatch(fuente, /boton--con-flecha/, `${nombre}: sin botones sueltos`);
  }
  const BASE = leer('resumen-del-area/base.tsx');
  assert.match(BASE, /<Enlace ref=\{enlace\} className="ra-pieza__enlace" href=\{destino\.href\}>/);
  assert.match(BASE, /if \(destinoDelClic\.closest\(CONTROLES_DE_LA_PIEZA\)\) return;/);
  assert.match(ULTIMA, /<AccesoDelRenglon rotulo=\{rotulo\}/);
  const CSS = readFileSync(join(RAIZ, '../../globals.css'), 'utf8');
  assert.match(CSS, /\.acceso-del-renglon::before \{\s*content: '';\s*position: absolute;\s*inset: 0;/);
  assert.match(CSS, /\.datos > div:has\(> dd \.acceso-del-renglon\):hover \{/);
  assert.match(CSS, /\.datos > div:has\(> dd \.acceso-del-renglon:focus-visible\) \{\s*outline: 2px solid var\(--foco\);/);
});