/**
 * WP-RESUMEN-Y-REVISIONES · TEST-RR-01 a 03 · el primer pedido (martes 1/12), leyendo el código, sin React:
 *  - TEST-RR-01 (RR-01): «Última revisión» en el Resumen de Nutrición y de Entrenamiento sale de un solo componente,
 *    dice si está aplicada o sin aplicar y abre esa revisión (`revision=`), no el principio de la lista;
 *  - TEST-RR-02 (RR-02): el objetivo del Resumen de Nutrición escribe cada macro con su unidad: uno en proporción de las
 *    kcal nunca lleva «g»; debajo, la cuenta de los gramos del formulario del objetivo;
 *  - TEST-RR-03 (RR-11): desde la ficha («Desde la revisión del …») y desde la línea de tiempo («Ver en … · Revisiones»),
 *    el enlace lleva el id de esa revisión;
 *  - TEST-RR-04 (RR-03): los registros de los últimos 7 días en el Resumen de Nutrición salen de la misma lectura que la
 *    ficha (API-PRJ-01, `coverage`), con el mismo texto (`textoDeLaCobertura`), el mismo rango que «Últimos 7 días»
 *    (`p=7`) y una falla que no se lee como «Sin registros».
 *
 * Mutaciones verificadas: volver a `cantidad(..., 'g')` en el objetivo (TEST-RR-02), quitar `conElOrigen: 'revision'` de
 * un área (TEST-RR-03) y volver a «Ver revisiones» sin el id (TEST-RR-01) ponen en rojo su prueba.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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
    assert.match(fuente, /<dt>Última revisión<\/dt>/, `${nombre}: la fila`);
    assert.match(fuente, /<UltimaRevision revision=\{c\.previousReviews\[0\] \?\? null\} onVer=\{onVerRevision\} \/>/, `${nombre}: sale de previousReviews, dentro de SegunLectura`);
    assert.match(fuente, /ir\(\{ vista: 'revisiones', revision: reviewId \}, \{ agregarAlHistorial: true \}\)/, `${nombre}: abre esa revisión`);
  }
  // Entrenamiento ya no arma su propio texto: el mismo de Nutrición.
  assert.doesNotMatch(RES_ENT, /ETIQUETA_DE_RESULTADO\[revision\.result\]/);
  assert.match(ULTIMA, /if \(!r\.application\) return 'sin aplicar';/);
  assert.match(ULTIMA, /cerró el seguimiento/);
  assert.match(ULTIMA, /onClick=\{\(\) => onVer\(revision\.reviewId\)\}>\s*Ver la revisión/);
  assert.match(ULTIMA, /Próxima acción: \{revision\.nextAction\.description\}/);
  // Ubicar, no calificar: ni «cumplimiento» ni «adherencia», tampoco en negación (B05).
  assert.doesNotMatch(ULTIMA, /cumplimiento|adherencia/i);
});

test('TEST-RR-02: el objetivo de Nutrición, cada macro con su unidad y la cuenta del editor', () => {
  const objetivo = RES_NUT.slice(RES_NUT.indexOf('<dt>Proteínas · carbohidratos · grasas</dt>'), RES_NUT.indexOf('<dt>Fundamento</dt>'));
  assert.ok(objetivo.length > 0);
  assert.doesNotMatch(objetivo, /cantidad\([^)]*'g'\)/, 'un macro en proporción de las kcal no son gramos');
  for (const m of ['protein', 'carbohydrate', 'fat']) assert.match(objetivo, new RegExp(`textoDelMacro\\(efectivo\\.macronutrientDistribution\\.${m}\\)`));
  assert.match(objetivo, /<KcalDelObjetivo kcal=\{efectivo\.estimatedEnergyRequirement\.value\} gramos=\{gramosDelObjetivo\(efectivo\)\} enProporcion=\{macrosEnProporcion\(efectivo\)\} enLectura \/>/);
  // La unidad sale de la misma función que la tira de la ficha.
  assert.match(TIRA, /export const textoDelMacro = \(m: Macro\): string => \{\s*const v = valorDelMacro\(m\);/);
  assert.match(TIRA, /m\.unit === 'g\/day' \? \{ cifra: numero\(m\.value\), unidad: 'g' \} : \{ cifra: numero\(m\.value\), unidad: 'de las calorías \(proporción\)' \}/);
});

test('TEST-RR-03: la ficha y la línea de tiempo abren la revisión justa', () => {
  assert.match(REGISTRO, /NUTRITION_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(REGISTRO, /TRAINING_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(RESUMEN_AREA, /<Enlace href=\{`\$\{revisiones\}&revision=\$\{encodeURIComponent\(revision\.reviewId\)\}`\}>/);
});

test('TEST-RR-04: la cobertura de la semana, la misma lectura y el mismo texto que la ficha', () => {
  const SEMANA = leer('nutrition/registros-de-la-semana.tsx');
  const INFORMACION = leer('seguimiento/informacion.tsx');
  const PALABRAS = leer('seguimiento/cobertura-en-palabras.ts');
  assert.match(RES_NUT, /<RegistrosDeLaSemana \/>/);
  // La misma lectura que la ficha (graficos/lecturas.ts) y el mismo rango que `p=7` (estado.ts: hoy menos 6 a hoy).
  assert.match(SEMANA, /api\.proyeccion\(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', \{ periodStart: desde, periodEnd: hasta, metric: 'RECORDS' \}\)/);
  assert.match(SEMANA, /const hasta = hoyEn\(\);\s*const desde = restarDias\(hasta, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1\);/);
  assert.match(SEMANA, /export const DIAS_DE_LA_SEMANA_DEL_RESUMEN = 7;/);
  assert.match(SEMANA, /&p=\$\{DIAS_DE_LA_SEMANA_DEL_RESUMEN\}/);
  // El mismo texto en las dos pantallas.
  assert.match(SEMANA, /textoDeLaCobertura\(cobertura\)/);
  assert.match(INFORMACION, /textoDeLaCobertura\(c\)/);
  assert.doesNotMatch(INFORMACION, /c\.recordsWithQuantities/, 'la ficha ya no arma su propio texto');
  // La barra partida es la de la tarjeta «Registros del período» de la ficha: la misma función.
  assert.match(SEMANA, /const r = losRegistrosDelPeriodo\(cobertura\);/);
  assert.match(SEMANA, /className="barra-partida" aria-hidden="true"/);
  // Una falla no es «Sin registros»; una cobertura no lleva porcentaje.
  assert.match(SEMANA, /estado\.tipo === 'falla' \? \(\s*<>\s*<span className="tenue">No se pudo leer: no quiere decir que no haya\.<\/span>/);
  for (const fuente of [SEMANA, PALABRAS]) assert.doesNotMatch(fuente.replace(/\/\*\*[\s\S]*?\*\//g, ''), /%|porcentaje|cumplimiento|adherencia/i);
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
  assert.match(RES_NUT, /<PendientesDelArea area="NUTRICION" acciones=\{acciones\} \/>/);
  assert.match(RES_ENT, /<PendientesDelArea\s+area="ENTRENAMIENTO"/);
});

test('TEST-RR-06 (RR-05 y RR-06): lo registrado al lado del objetivo, sin restar, y la semana día por día', () => {
  const FRENTE = leer('nutrition/lo-registrado-frente-al-objetivo.tsx');
  const SEMANA = leer('nutrition/la-semana-en-el-resumen.tsx');
  // GR-VC13 (2/12): la media semanal de los gráficos de Nutrición, la misma de «Qué cambió esta semana» (una sola cifra
  // para la misma semana), con sus días contados por motivo y el método a la vista.
  assert.match(FRENTE, /cifraDelTramo\(mediaDelTramo\(estado\.serie\?\.points \?\? \[\], 'ENERGY', rango\.desde, rango\.hasta, rango\.hoy\), 'ENERGY'\)/);
  assert.match(FRENTE, /\{cifra\.conCuantos\}[\s\S]*\{cifra\.deCuantos\}[\s\S]*\{METODO_DE_LOS_ULTIMOS_7_DIAS\}/);
  assert.match(FRENTE, /leerMetricaNutricional\(lectura, 'ENERGY', rango\.desde, rango\.hasta\)/);
  // Nunca una resta del objetivo (DL-153) ni un cero por falta de datos: sin registros, «no es un cero» (`cifraDelTramo`).
  const codigo = FRENTE.replace(/\/\*\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(codigo, /estimatedEnergyRequirement|−|diferencia/);
  assert.match(leer('graficos/nutricion/copy.ts'), /ningunoConRegistros: 'ningún día con registros: no es un cero'/);
  assert.match(RES_NUT, /<LoRegistradoFrenteAlObjetivo \/>/);
  // GR-14, el gráfico de «Patrones», con la tira por comida: el mismo componente, el mismo período de 7 días.
  assert.match(SEMANA, /<IndicadoYRegistradoPorDia lectura=\{lectura\} periodo=\{periodo\} densidad="COMPLETA"/);
  assert.match(SEMANA, /restarDias\(hoy, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1\)/);
  assert.match(RES_NUT, /<LaSemanaEnElResumen \/>/);
});
