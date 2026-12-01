/**
 * WP-RESUMEN-Y-REVISIONES · TEST-RR-01 a 03 · el primer pedido (martes 1/12), leyendo el código, sin React:
 *  - TEST-RR-01 (RR-01): «Última revisión» en el Resumen de Nutrición y de Entrenamiento sale de un solo componente,
 *    dice si está aplicada o sin aplicar y abre esa revisión (`revision=`), no el principio de la lista;
 *  - TEST-RR-02 (RR-02): el objetivo del Resumen de Nutrición escribe cada macro con su unidad: uno en proporción de las
 *    kcal nunca lleva «g»; debajo, la misma cuenta compacta del editor;
 *  - TEST-RR-03 (RR-11): desde la ficha («Desde la revisión del …») y desde la línea de tiempo («Ver en … · Revisiones»),
 *    el enlace lleva el id de esa revisión.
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
  assert.match(objetivo, /<KcalDelObjetivo kcal=\{efectivo\.estimatedEnergyRequirement\.value\} gramos=\{gramosDelObjetivo\(efectivo\)\} enProporcion=\{macrosEnProporcion\(efectivo\)\} compacto \/>/);
  // La unidad sale de la misma función que la tira de la ficha.
  assert.match(TIRA, /export const textoDelMacro = \(m: Macro\): string => \{\s*const v = valorDelMacro\(m\);/);
  assert.match(TIRA, /m\.unit === 'g\/day' \? \{ cifra: numero\(m\.value\), unidad: 'g' \} : \{ cifra: numero\(m\.value\), unidad: 'de las calorías \(proporción\)' \}/);
});

test('TEST-RR-03: la ficha y la línea de tiempo abren la revisión justa', () => {
  assert.match(REGISTRO, /NUTRITION_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(REGISTRO, /TRAINING_REVIEW: \{[^}]*conElOrigen: 'revision' \}/);
  assert.match(RESUMEN_AREA, /<Enlace href=\{`\$\{revisiones\}&revision=\$\{encodeURIComponent\(revision\.reviewId\)\}`\}>/);
});
