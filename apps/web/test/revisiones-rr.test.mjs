/**
 * WP-RESUMEN-Y-REVISIONES · la parte de Revisiones (RR-10, RR-12, RR-13, RR-14, RR-20, RR-21 y RR-41), leyendo el
 * código, sin React, y con la lógica pura del dominio:
 *  - TEST-RR-10: una revisión aplicada dice lo que dejó, en las dos áreas, con una sola pieza: el borrador en la pestaña
 *    Plan; una versión activada por su id, con el lector histórico; el objetivo por su id; el cierre se dice. Las
 *    versiones del plan se leen una vez para toda la lista y se vuelven a leer después de aplicar.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const { COPY_LO_QUE_DEJO } = await import('@be/domain');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
const sinComentarios = (c) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');
const LO_QUE_DEJO = leer('lo-que-dejo-la-revision.tsx');
const REV = { nutrition: leer('nutrition/revisiones.tsx'), training: leer('training/revisiones.tsx') };
const AREA = { nutrition: 'NUTRICION', training: 'ENTRENAMIENTO' };

test('TEST-RR-10: lo que dejó una revisión aplicada, una sola pieza en las dos áreas, con un destino que no se confunde', () => {
  for (const [area, fuente] of Object.entries(REV)) {
    // Debajo de «Aplicada el …», la pieza común, con el borrador en la pestaña Plan.
    assert.match(fuente, /<p className="nota">Aplicada el \{fecha\(revision\.application\.appliedAt\)\}\.<\/p>\s*\{\/\*[^]*?\*\/\}\s*<LoQueDejoLaRevision\s+area="/, area);
    assert.match(fuente, new RegExp(`<LoQueDejoLaRevision\\s+area="${AREA[area]}"`), area);
    assert.match(fuente, /onAbrirElBorrador=\{\(\) => irA\('plan'\)\}/, area);
    // Una sola lectura de las versiones para toda la lista, y otra vez después de aplicar.
    assert.equal(fuente.match(/useVersionesDelPlan\(/g)?.length, 1, area);
    assert.match(fuente, /onAplicada\(texto, alPlan\);\s*void cargar\(\);\s*planes\.recargar\(\);/, area);
    // Aplicar sigue siendo el de siempre: la misma operación, con la clave del intento (no hay otra forma de aplicar).
    assert.equal(fuente.match(/api\.aplicarRevision(DeEntrenamiento)?\(/g)?.length, 1, area);
  }
  // El lector histórico de cada área, por su id; el objetivo, por su id.
  assert.match(REV.nutrition, /versionDelPlan=\{\(planId, numero\) => <VersionDeLaEvidencia planId=\{planId\} numero=\{numero\}/);
  assert.match(REV.training, /versionDelPlan=\{\(planId, numero\) => <VersionDelPlanQueDejo planId=\{planId\} numero=\{numero\} \/>\}/);
  assert.match(REV.training, /api\.planConObjetivos\(token, planId\)/);
  for (const fuente of Object.values(REV)) assert.match(fuente, /const o = r\.datos\.data\.find\(\(x\) => x\.versionId === versionId\);\s*if \(!o\) return <p className="nota">Esta versión del objetivo no está disponible con tu acceso actual\.<\/p>;/);
  // Un borrador va a Plan; una versión activada, al panel; si no figura, no hay enlace.
  assert.match(LO_QUE_DEJO, /if \(destino\.tipo === 'NO_FIGURA'\) return <p data-dejo="plan">\{T\.planQueNoFigura\}<\/p>;/);
  assert.match(LO_QUE_DEJO, /destino\.tipo === 'BORRADOR'[^]*?onClick=\{onAbrirElBorrador\}/);
  assert.match(LO_QUE_DEJO, /onClick=\{\(\) => onVer\(destino\.numero\)\}/);
  // Una lectura que falla se dice y se reintenta: nunca «no figura».
  assert.match(LO_QUE_DEJO, /versiones\.tipo === 'falla'[^]*?\{T\.noSeLeyoElPlan\}[^]*?onClick=\{versiones\.reintentar\}/);
  // Mantener y Reprogramar no dejan nada: la pieza no dibuja nada.
  assert.match(LO_QUE_DEJO, /if \(!createdPlanId && !createdObjectiveVersionId && !cierre\) return null;/);
  assert.match(LO_QUE_DEJO, /\{cierre \? <p data-dejo="cierre">\{T\.cierre\}<\/p> : null\}/);
});

test('TEST-RR-10: los textos de lo que dejó, en pasado y sin calificar', () => {
  const textos = [
    COPY_LO_QUE_DEJO.planEnBorrador,
    COPY_LO_QUE_DEJO.planVigente(4, '12 nov'),
    COPY_LO_QUE_DEJO.planReemplazado(3, '2 sept'),
    COPY_LO_QUE_DEJO.planQueNoFigura,
    COPY_LO_QUE_DEJO.noSeLeyoElPlan,
    COPY_LO_QUE_DEJO.objetivo,
    COPY_LO_QUE_DEJO.cierre,
  ];
  for (const t of textos) assert.doesNotMatch(t, /cumplimiento|adherencia|%|\bbien\b|correct/i, t);
  for (const t of [COPY_LO_QUE_DEJO.planEnBorrador, COPY_LO_QUE_DEJO.objetivo, COPY_LO_QUE_DEJO.cierre]) assert.match(t, /^Al aplicarla se /, t);
  assert.doesNotMatch(sinComentarios(LO_QUE_DEJO), /insignia--si|--exito/, 'sin verde de «bien»');
});

test('TEST-RR-14: «¿Qué cambió entre dos etapas?» solo con dos etapas identificables, y Analizar las lee tal cual', async () => {
  // Las dos etapas salen del dominio (las dos versiones activadas); si no, no hay enlace.
  assert.match(LO_QUE_DEJO, /const etapas = etapasDeLaRevision\(planId, versiones\.versiones\);/);
  assert.match(LO_QUE_DEJO, /\{etapas \? \(\s*<p data-dejo="etapas">\s*<Enlace [^>]*href=\{hrefDeLasDosEtapas\(asesoradoId, area, etapas\.antes\.planId, etapas\.despues\.planId\)\}>\s*\{T\.queCambio\}/);
  assert.equal(COPY_LO_QUE_DEJO.queCambio, '¿Qué cambió entre dos etapas?');
  // La dirección que arma es la que Analizar ya entiende: la pregunta, el área y las dos etapas.
  const cuerpo = LO_QUE_DEJO.slice(LO_QUE_DEJO.indexOf('export function hrefDeLasDosEtapas'));
  assert.match(cuerpo, /new URLSearchParams\(\{ id: asesoradoId, vista: 'analizar', pregunta: 'comparar-etapas', area, etapaA: antes, etapaB: despues \}\)/);
  const { leerPregunta } = await import('../src/app/pro/advisees/seguimiento/estado.ts');
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';
  const p = new URLSearchParams({ id: 'x', vista: 'analizar', pregunta: 'comparar-etapas', area: 'NUTRICION', etapaA: A, etapaB: B });
  assert.deepEqual(leerPregunta(p), { id: 'comparar-etapas', params: { area: 'NUTRICION', stageA: A, stageB: B } });
  // Acá no se resta nada: ni lo registrado ni el objetivo (DL-153).
  assert.doesNotMatch(sinComentarios(LO_QUE_DEJO), /\s-\s|−|diferencia/);
});
