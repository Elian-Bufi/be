/**
 * WP-RESUMEN-Y-REVISIONES · la parte de Revisiones (RR-10, RR-12, RR-13, RR-14, RR-20, RR-21 y RR-41), leyendo el
 * código, sin React, y con la lógica pura del dominio:
 *  - TEST-RR-10: una revisión aplicada dice lo que dejó, en las dos áreas, con una sola pieza: el borrador en la pestaña
 *    Plan; una versión activada por su id, con el lector histórico; el objetivo por su id; el cierre se dice. Las
 *    versiones del plan se leen una vez para toda la lista y se vuelven a leer después de aplicar.
 *  - TEST-RR-12: «Hitos del período» sale de la Línea de tiempo del servidor (366 días, el rango a la vista), con las
 *    «Mantener» seguidas en un grupo que abre un enlace directo; una falla se dice.
 *  - TEST-RR-13: «La estrategia en el tiempo» es «Patrones» del plan que se revisa (su identidad, no una versión),
 *    plegado, y dice que coincidir no es causar.
 *  - TEST-RR-20: «Comparar con la anterior» en todos los historiales, con la función de «Antes de activar» y sin su tope.
 *  - TEST-RR-21: «Nueva revisión» con lo registrado en el período arriba, sin marcar nada; registrar vuelve a la lista
 *    con esa revisión pedida y aplicar sigue siendo uno solo.
 *  - TEST-RR-41: Entrenamiento con sus palabras, sin «volumen» ni porcentajes.
 *  - TEST-RR-14: «¿Qué cambió entre dos etapas?» solo con dos etapas identificables, con la dirección que Analizar lee.
 *
 * Mutaciones verificadas: quitar `planes.recargar()` (TEST-RR-10), leer los hitos con otra operación (TEST-RR-12),
 * volver a cortar la comparación en cinco (TEST-RR-20) y registrar sin el id de la revisión (TEST-RR-21) ponen en rojo su
 * prueba.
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
    // Aplicar sigue siendo el de siempre: la misma operación, con la clave del intento, desde la pieza común
    // (`aplicar-la-revision-ui.tsx`, crítica de Elián del 2026-12-10): no hay otra forma de aplicar.
    // Dos usos: el de cada revisión de la lista y el del formulario («Registrar y preparar…», DL-242).
    assert.equal(fuente.match(/useAplicarLaRevision\(/g)?.length, 2, area);
    assert.doesNotMatch(fuente, /api\.aplicarRevision(DeEntrenamiento)?\(/, area);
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

test('TEST-RR-12: «Hitos del período» desde la Línea de tiempo del servidor, una sola pieza, con el rango y el grupo pedido', () => {
  const HITOS = leer('hitos-del-periodo.tsx');
  const RETORNO = leer('retorno-y-preparacion.tsx');
  // La fuente es API-DSH-04, con el tope de 366 días y los tipos de hito del área: ninguna otra lectura.
  assert.deepEqual([...new Set([...HITOS.matchAll(/\bapi\.(\w+)\(/g)].map((m) => m[1]))], ['lineaDeTiempo']);
  assert.match(HITOS, /export const DIAS_DE_LOS_HITOS = 366;/);
  assert.match(HITOS, /const desde = restarDias\(hoy, DIAS_DE_LOS_HITOS - 1\);/);
  assert.match(HITOS, /type: TIPOS_DE_HITO_DE_LAS_REVISIONES\[area\]\.join\(','\)/);
  assert.match(HITOS, /\{T\.rango\(rangoCivil\(desde, hoy\)\)\}/, 'el rango se ve');
  // Los renglones y el grupo salen del dominio; un enlace directo abre su grupo.
  assert.match(HITOS, /hitosDelPeriodo\(lectura\.entradas, revisiones\)/);
  assert.match(HITOS, /const conLaPedida = pedida \? renglonDeLaRevision\(renglones, pedida\) : null;/);
  assert.match(HITOS, /<details className="hitos__grupo" open=\{abiertos\.has\(r\.clave\)\}/);
  // Una falla se dice y se reintenta; «sin hitos» solo con la lectura bien hecha.
  assert.match(HITOS, /lectura\.tipo === 'falla' \?[^]*?\{T\.noSeLeyo\}[^]*?onClick=\{\(\) => void leer\(\)\}/);
  assert.match(HITOS, /lectura\.tipo === 'lista' && renglones\.length === 0 \? <p className="nota">\{T\.sinHitos\}<\/p>/);
  for (const [area, fuente] of Object.entries(REV)) {
    assert.match(fuente, new RegExp(`<HitosDelPeriodo area="${AREA[area]}" token=\\{token\\} asesoradoId=\\{asesoradoId\\} sesionPerdida=\\{sesionPerdida\\} revisiones=\\{paraLosHitos\\} onVerRevision=\\{verRevision\\} />`), area);
    // Arriba de la lista unida, que conserva su forma y su `data-revision`.
    assert.ok(fuente.indexOf('<HitosDelPeriodo') < fuente.indexOf('<ul className="lista lista--unida">'), area);
    assert.match(fuente, /data-revision=\{revision\.reviewId\}/, area);
    assert.match(fuente, /parametros\.get\('revision'\) === reviewId \? enfocarLaRevision\(reviewId\) : ir\(\{ revision: reviewId \}\)/, area);
  }
  // La revisión pedida se abre aunque estuviera plegada, y recibe el foco.
  assert.match(RETORNO, /const detalle = li\.querySelector<HTMLDetailsElement>\(':scope > details'\);\s*if \(detalle && !detalle\.open\) detalle\.open = true;/);
  // Ubicar, no calificar: ningún color de «bien» en los hitos.
  assert.doesNotMatch(sinComentarios(HITOS), /insignia--si|--exito|cumplimiento|adherencia/);
});

test('TEST-RR-13: «La estrategia en el tiempo» es «Patrones» del plan que se revisa, plegada, con un rótulo honesto', async () => {
  const ESTRATEGIA = leer('estrategia-en-el-tiempo.tsx');
  // El mismo componente de los editores, no otro motor de gráficos; se monta solo al abrirla.
  assert.match(ESTRATEGIA, /import \{ PatronesDelPlan \} from '\.\/graficos\/patrones\/patrones-del-plan-en-pantalla';/);
  assert.match(ESTRATEGIA, /onToggle=\{\(e\) => setAbierta\(e\.currentTarget\.open\)\}/);
  assert.match(ESTRATEGIA, /\{abierta \? <PatronesDelPlan token=\{token\} asesoradoId=\{asesoradoId\} sesionPerdida=\{sesionPerdida\} area=\{area\} planId=\{planId\} \/> : null\}/);
  // El `planId` es la identidad del plan (lo que pide el componente), nunca una versión.
  assert.match(REV.nutrition, /<EstrategiaEnElTiempo area="NUTRICION" [^>]*planId=\{planes\.versiones\.tipo === 'lista' \? \(planes\.versiones\.versiones\[0\]\?\.nutritionPlanId \?\? null\) : null\} \/>/);
  assert.match(REV.training, /<EstrategiaEnElTiempo area="ENTRENAMIENTO" [^>]*planId=\{planes\.versiones\.tipo === 'lista' \? \(planes\.versiones\.versiones\[0\]\?\.trainingPlanId \?\? null\) : null\} \/>/);
  assert.match(leer('graficos/patrones/patrones-del-plan-en-pantalla.tsx'), /La identidad del plan que se edita \(`trainingPlanId` o `nutritionPlanId`\), nunca una versión/);
  // Coincidir no es causar; en Entrenamiento, de a un ejercicio.
  assert.match(ESTRATEGIA, /noPruebaCausas: 'Coinciden en el tiempo; esto no prueba que una cosa cause la otra\.'/);
  assert.match(ESTRATEGIA, /area === 'ENTRENAMIENTO' \? `\$\{COPY_ESTRATEGIA\.deCadaEjercicio\} `/);
  assert.doesNotMatch(sinComentarios(ESTRATEGIA), /volumen|%|cumplimiento|adherencia|causó|gracias a/i);
});

test('TEST-RR-20: «Comparar con la anterior» en el Historial, con la función de «Antes de activar» y sin su tope', async () => {
  const COMPARAR = leer('comparar-con-la-anterior.tsx');
  const HISTORIAL = leer('versiones-del-plan.tsx');
  const PLAN = { nutrition: leer('nutrition/plan.tsx'), training: leer('training/plan.tsx') };
  // El historial lo ofrece en cada versión que tiene una anterior (la que sigue: va de la más nueva a la más vieja).
  assert.match(HISTORIAL, /const anterior = historial\[n \+ 1\] \?\? null;/);
  assert.match(HISTORIAL, /\{comparar && anterior \? \(\s*<button [^>]*data-comparar-con-la-anterior=\{v\.numero\} onClick=\{\(\) => setComparando\(\{ actual: v, anterior \}\)\}>/);
  // Cada área, en todos sus historiales, con su lector histórico por id y su función de comparar.
  for (const [area, fuente] of Object.entries(PLAN)) {
    const usos = fuente.match(/<HistorialDelPlan /g)?.length ?? 0;
    assert.ok(usos > 0, area);
    assert.equal(fuente.match(/<HistorialDelPlan comparar=\{compararConLaAnterior\} /g)?.length, usos, `${area}: todos los historiales comparan`);
  }
  assert.match(PLAN.nutrition, /leer=\{\(\) => Promise\.all\(\[api\.consultarPlan\(token, anterior\.planId\), api\.consultarPlan\(token, actual\.planId\)\] as const\)\}/);
  assert.match(PLAN.nutrition, /comparar=\{\(a, b\) => compararNutricion\(aEntrada\(a\), aEntrada\(b\)\)\}/);
  assert.match(leer('nutrition/editor.tsx'), /export function aEntrada\(v: VersionDePlan\): Estructura \{/, 'la misma entrada que «Antes de activar»');
  assert.match(PLAN.training, /leer=\{\(\) => Promise\.all\(\[api\.planConObjetivos\(token, anterior\.planId\), api\.planConObjetivos\(token, actual\.planId\)\] as const\)\}/);
  assert.match(PLAN.training, /return compararEntrenamiento\(estructuraConObjetivosComoEntrada\(a\), estructuraConObjetivosComoEntrada\(b\), \{/);
  // Todas las diferencias: la lista entera, sin el tope de «Antes de activar», que sigue en cinco.
  assert.match(COMPARAR, /\{cambios\.lista\.map\(\(t, n\) => \(/);
  assert.doesNotMatch(COMPARAR, /CAMBIOS_A_LA_VISTA|slice\(/);
  assert.match(leer('antes-de-activar.ts'), /export const CAMBIOS_A_LA_VISTA = 5;/);
  // «Cambió el objetivo» o «Cambió el plan», sin juzgar.
  assert.match(COMPARAR, /const otroObjetivo = objetivoDe\(lectura\.anterior\) !== objetivoDe\(lectura\.actual\);/);
  const textos = [...COMPARAR.matchAll(/^\s+\w+: (?:\([^)]*\): string => )?[`'][^\n]*[`'],$/gm)].map((m) => m[0]);
  assert.ok(textos.length >= 6);
  for (const t of textos) assert.doesNotMatch(t, /estratégic|operativ|mejor|peor|cumplimiento|adherencia|%/i, t);
  // La comparación de Nutrición, en un caso: una opción que cambió y una comida nueva.
  const C = await import('../src/app/pro/advisees/comparar-versiones.ts');
  const antes = [{ dayTypeId: 'd1', label: 'Habitual', meals: [{ mealId: 'm1', label: 'Desayuno', options: [{ optionId: 'o1', label: 'Avena', items: [{ catalogItemId: 'a', quantity: { value: 40, unit: 'g' } }] }] }] }];
  const despues = [{ dayTypeId: 'd1', label: 'Habitual', meals: [{ mealId: 'm1', label: 'Desayuno', options: [{ optionId: 'o1', label: 'Avena', items: [{ catalogItemId: 'a', quantity: { value: 50, unit: 'g' } }] }] }, { label: 'Merienda', options: [] }] }];
  const c = C.compararNutricion(antes, despues);
  assert.deepEqual(c.lista, ['+ Merienda (Habitual)', 'Desayuno · Avena (Habitual): cambió lo que lleva']);
});

test('TEST-RR-21: «Nueva revisión» con lo registrado en el período arriba; registrar y aplicar siguen separados', () => {
  const PREPARACION = leer('revision-en-preparacion.tsx');
  // Una pieza común, que no marca ni elige nada.
  assert.match(PREPARACION, /export function EvidenciaDelPeriodo\(/);
  assert.doesNotMatch(PREPARACION.slice(PREPARACION.indexOf('export function EvidenciaDelPeriodo(')), /type="checkbox"|type="radio"|onCambiar|alElegir/);
  // Nutrición: la misma lectura y el mismo texto que la ficha y el Resumen, para el período de la revisión.
  assert.match(REV.nutrition, /api\.proyeccion\(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', \{ periodStart: desde, periodEnd: hasta, metric: 'RECORDS' \}\)/);
  assert.match(REV.nutrition, /`\$\{textoDeLaCobertura\(c\)\}\.`/);
  assert.match(REV.nutrition, /<EvidenciaDeNutricionDelPeriodo desde=\{contexto\.period\.start\} hasta=\{contexto\.period\.end\} \/>/);
  // Una falla se dice («No se pudo leer…»), no es «Sin registros».
  assert.match(REV.nutrition, /if \(!r\.ok\) return setEstado\(\{ tipo: r\.tipo === 'API' && r\.codigo === 'RESOURCE_NOT_FOUND' \? 'sin-acceso' : 'falla' \}\);/);
  assert.match(PREPARACION, /noSeLeyo: 'No se pudo leer lo registrado en el período: no quiere decir que no haya\.'/);
  // Entrenamiento (RR-41): sesiones y series, con las filas de Registros.
  assert.match(REV.training, /sesionesDelPeriodoEnPalabras\(componerLasSesiones\(contexto\.registeredExecutions, new Map\(\)\), 0\)/);
  assert.match(REV.training, /<EvidenciaDelPeriodo renglones=\{sesionesDelPeriodo\} \/>/);
  // DL-242: en la barra, «Solo registrar» va primero (es el que envía con Enter y no aplica nada) y el gesto único después.
  const barra = PREPARACION.slice(PREPARACION.indexOf('export function BarraDeLaRevision('));
  assert.ok(barra.indexOf('data-solo-registrar') > 0 && barra.indexOf('data-solo-registrar') < barra.indexOf('data-y-preparar'));
  assert.match(PREPARACION, /export const conPreparar = \(e: FormEvent\): boolean =>/);
  for (const [area, fuente] of Object.entries(REV)) {
    // En el paso 1, arriba de lo que se marca.
    const paso1 = fuente.slice(fuente.indexOf('titulo="Lo que miraste"'), fuente.indexOf('<SeleccionDeEvidencia'));
    assert.match(paso1, /EvidenciaDe|<EvidenciaDelPeriodo/, area);
    // Registrar vuelve a la lista con la revisión recién registrada pedida; aplicar sigue siendo el de siempre.
    assert.match(fuente, /ir\(\{ \.\.\.SALIR_DE_LA_REVISION, revision: reviewId \}\);/, area);
    assert.equal(fuente.match(/useAplicarLaRevision\(/g)?.length, 2, `${area}: una sola forma de aplicar, la pieza común`);
    // DL-242: el formulario sin informe ofrece lo mismo que el informe, opcional: registra y después aplica.
    assert.match(fuente, /preparar=\{resultado && PREPARAN_UN_BORRADOR\.has\(resultado\) \? queHaceElBoton\(resultado\)\.boton : null\}/, area);
    assert.match(fuente, /const yPreparar = conPreparar\(e\) && PREPARAN_UN_BORRADOR\.has\(resultado\);/, area);
    assert.match(fuente, /const noSePreparo = yPreparar \? await aplicacion\.aplicar\(false, r\.datos\.data\.reviewId\) : null;/, area);
    assert.match(fuente, /onRegistrada\(r\.datos\.data\.reviewId, noSePreparo \?\? undefined\);/, area);
    // El informe registra y prepara el plan en un gesto (crítica del 2026-12-10), con la misma pieza; abre el plan.
    assert.match(fuente, /onPlanPreparado=\{\(\) => irA\('plan'\)\}/, area);
    // Las seis decisiones siguen siendo las seis.
    assert.match(fuente, /const RESULTADOS = Object\.keys\(ETIQUETA_DE_RESULTADO\) as ResultadoApi\[\];/, area);
    // El atajo al borrador después de aplicar sigue en el aviso: no se duplica.
    assert.equal(fuente.match(/Abrir el borrador en Plan/g)?.length, 1, area);
  }
});

test('TEST-RR-41: Entrenamiento con sus palabras: sesiones y series, nunca «volumen» ni porcentajes', () => {
  for (const archivo of ['training/revisiones.tsx', 'lo-que-dejo-la-revision.tsx', 'hitos-del-periodo.tsx', 'estrategia-en-el-tiempo.tsx', 'comparar-con-la-anterior.tsx']) {
    const visible = sinComentarios(leer(archivo));
    assert.doesNotMatch(visible, /volumen|cumplimiento|adherencia|progresar/i, archivo);
    assert.doesNotMatch(visible.replace(/%\s*RM/g, ''), /['"`>][^'"`<]*\d\s*%/, `${archivo}: ningún porcentaje`);
  }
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
