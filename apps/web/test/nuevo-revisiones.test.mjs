/**
 * Las revisiones de una persona, en la versión nueva: qué se sabe de cada una, cómo está la próxima y qué dejó
 * (`app/nuevo/personas/ficha/revisiones/lectura.ts`), a dónde se va desde una (`caminos.ts`), y lo que la pantalla no puede perder.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ANA, COMIDAS, conRevisiones, ENTRENAMIENTO, HOY, id, LA, OBJETIVOS, PLANES, RIGIO, U, ZONA } from './muestra-de-revisiones.mjs';

const L = await import('../src/app/nuevo/personas/ficha/revisiones/lectura.ts');
const C = await import('../src/app/nuevo/personas/ficha/revisiones/caminos.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const CARPETA = 'app/nuevo/personas/ficha/revisiones';
const PANTALLA = readdirSync(new URL(`../src/${CARPETA}/`, import.meta.url)).filter((a) => /\.tsx?$/.test(a)).map((a) => ({ archivo: a, codigo: sinComentarios(leer(`${CARPETA}/${a}`)) }));
const codigoDe = (archivo) => PANTALLA.find((p) => p.archivo === archivo).codigo;
const dice = (...estados) => L.sinNegrita(L.enFrase(estados, HOY));
const esta = (area, que, dia = null) => ({ area, que, dia, revisionId: null });

test('las revisiones van de la más nueva a la más vieja, y las de las dos áreas se juntan', () => {
  assert.deepEqual(COMIDAS.revisiones.map((r) => r.dia), ['2026-12-14', '2026-08-08', '2026-05-16']);
  assert.deepEqual(L.juntas([COMIDAS, ENTRENAMIENTO]).map((r) => [r.dia, r.area]), [
    ['2026-12-14', 'nutricion'],
    ['2026-08-08', 'nutricion'],
    ['2026-06-15', 'entrenamiento'],
    ['2026-05-16', 'nutricion'],
  ]);
});

test('con informe, lo que se vio son sus hallazgos; sin él, el texto como se escribió', () => {
  assert.deepEqual(L.loQueVio(LA[403]).hallazgos.map((h) => [h.titulo, h.explicacion]), [
    ['Come menos los domingos', 'Cuatro de cuatro.'],
    ['El peso se quedó quieto', ''],
  ]);
  assert.equal(L.enCorto(LA[403]), 'Come menos los domingos. El peso se quedó quieto.');
  assert.deepEqual(L.loQueVio(LA[402]), { parrafos: ['Registró casi todos los días.'] });
  assert.deepEqual(L.loQueVio({ vio: 'Otra cosa escrita a mano', informe: { version: 1, hallazgos: 2 } }), { parrafos: ['Otra cosa escrita a mano'] }, 'si el texto no tiene esa forma no se parte a medias');
});

test('lo que dejó sale de lo que quedó guardado al aplicarla, por su identificador', () => {
  const dejo = L.loQueDejo(LA[401], RIGIO);
  assert.deepEqual([dejo.objetivo.version.id, dejo.objetivo.antes.kcal, dejo.plan.destino.tipo, dejo.plan.destino.numero], [id(212), 2050, 'VIGENTE', 2]);
  assert.equal(L.dejoEnCorto(dejo), `1.600${U}kcal por día y la versión 2 del plan`);
  assert.equal(L.loQueDejo(LA[402], RIGIO), null, 'siguió igual');
  assert.equal(L.loQueDejo(LA[403], RIGIO), null, 'sin aplicar no dejó nada todavía');
  assert.equal(L.dejoEnCorto(L.loQueDejo(LA[401], null)), 'un objetivo nuevo y una versión nueva del plan', 'sin las versiones se sabe que dejó algo, y no en qué quedó');
});

test('las versiones del plan se numeran por su orden de activación; un borrador no tiene número', () => {
  assert.deepEqual(PLANES.map((p) => [p.numero, p.dia]), [[null, null], [2, '2026-05-17'], [1, '2026-01-10']]);
  assert.deepEqual(OBJETIVOS[0].reparto, [{ nombre: 'Proteínas', dice: `125${U}g` }, { nombre: 'Carbohidratos', dice: `167${U}g` }, { nombre: 'Grasas', dice: `48${U}g` }]);
});

test('un macro que se indicó como parte de las kcal dice de cuántas, y no se pasa a gramos', () => {
  const parte = (value) => ({ unit: 'energy_share', value });
  const [o] = L.deLosObjetivosDeComidas([{ versionId: id(1), predecessorVersionId: null, effectiveFrom: '2026-01-10T15:00:00.000Z', isEffective: true, estimatedEnergyRequirement: { unit: 'kcal/day', value: 2050 }, macronutrientDistribution: { protein: parte(0.25), carbohydrate: parte(0.45), fat: parte(0.3) }, rationale: 'x' }], ZONA);
  assert.equal(o.reparto[0].dice, '25 % de las 2.050 kcal');
});

test('una hecha que falta aplicar no va como vencida; cerrada, no hay nada por hacer', () => {
  assert.deepEqual(L.comoEsta(COMIDAS, '2026-12-01', HOY), { area: 'nutricion', que: 'sin-aplicar', dia: '2026-12-14', revisionId: id(403), rige: '2026-12-01' });
  const como = (acordada) => L.comoEsta(ENTRENAMIENTO, acordada, HOY).que;
  assert.deepEqual([como('2026-12-24'), como(HOY), como('2026-12-26'), como(null)], ['vencida', 'hoy', 'acordada', 'sin-fecha']);
  assert.equal(L.comoEsta(conRevisiones('nutricion', [], 'CERRADO'), '2026-12-01', HOY).que, 'cerrado');
  assert.equal(L.comoEsta(conRevisiones('nutricion', [], null), null, HOY).que, 'sin-empezar');
});

test('lo que propone una sin aplicar y lo que rige mientras tanto se dicen juntos', () => {
  const propone = { proxima: '2026-12-28' };
  assert.equal(L.proximaSinAplicar(propone, '2026-12-17', HOY), `Próxima: 28${U}dic, cuando la apliques. Hoy rige la del 17${U}dic.`);
  assert.equal(L.proximaSinAplicar(propone, null, HOY), `Próxima: 28${U}dic, cuando la apliques. Hoy no hay ninguna acordada.`);
  assert.equal(L.proximaSinAplicar(propone, '2026-12-28', HOY), `Próxima: 28${U}dic, cuando la apliques.`);
  assert.equal(L.proximaSinAplicar({ proxima: null }, '2026-12-17', HOY), '');
  // La última que se aplicó no acordó ninguna: la que trae el tablero es de antes.
  const aplicada = (proxima) => ({ aplicada: { dia: '2026-12-01' }, proxima });
  assert.equal(L.laQueRige({ revisiones: [{ aplicada: null, proxima: '2026-12-28' }, aplicada(null)] }, '2026-12-17'), null);
  assert.equal(L.laQueRige({ revisiones: [{ aplicada: null, proxima: '2026-12-28' }, aplicada('2026-12-17')] }, '2026-12-17'), '2026-12-17');
  assert.equal(L.laQueRige({ revisiones: [{ aplicada: null, proxima: '2026-12-28' }] }, '2026-12-17'), '2026-12-17');
});

test('la frase empieza por lo que espera y nombra las dos juntas si están igual', () => {
  assert.equal(dice(esta('nutricion', 'acordada', '2026-12-30'), esta('entrenamiento', 'vencida', '2026-12-18')), `La de Entrenamiento venció el 18${U}de${U}diciembre. La próxima de Nutrición es el 30${U}de${U}diciembre.`);
  assert.equal(dice(esta('nutricion', 'sin-aplicar', '2026-12-14'), esta('entrenamiento', 'sin-aplicar', '2026-12-14')), `Las dos revisiones del 14${U}de${U}diciembre están hechas y falta aplicarlas.`);
  assert.equal(dice(esta('nutricion', 'sin-aplicar', '2026-12-14')), `La de Nutrición del 14${U}de${U}diciembre está hecha y falta aplicarla.`);
  assert.equal(dice(esta('nutricion', 'sin-empezar')), 'Las de Nutrición empiezan al activar el primer plan.');
  for (const que of ['vencida', 'sin-aplicar', 'hoy', 'acordada', 'sin-fecha', 'sin-empezar', 'cerrado']) for (const frase of [dice(esta('nutricion', que, HOY)), dice(esta('nutricion', que, HOY), esta('entrenamiento', que, HOY))]) assert.match(frase, /^\S.*\S\.$/, que);
});

test('una marca del dibujo se dice entera a quien no lo ve', () => {
  assert.equal(L.marcaEnPalabras(LA[403], HOY), `Nutrición, 14${U}dic: Ajustar, sin aplicar. Miró del 16${U}nov al 13${U}dic`);
});

test('lo que se mira va en la dirección y vuelve igual; lo que no se reconoce se ignora', () => {
  const leida = (href) => L.leerLaDireccion(new URL(href, 'https://be.invalid').searchParams);
  const nada = { persona: ANA, vista: 'revisiones', area: null, tramo: 0, ejercicio: null, medida: null, todas: false, decision: null };
  const revisiones = { ...nada, area: 'nutricion', tramo: 1, ejercicio: `e:${id(9)}` };
  const bitacora = { ...nada, vista: 'bitacora', ejercicio: `e:${id(9)}`, medida: 'kcal', todas: true, decision: id(401) };
  for (const m of [nada, revisiones, bitacora]) assert.deepEqual(leida(L.hrefDeLoQueSeMira(m)), m);
  assert.equal(new URL(L.hrefDeLoQueSeMira(bitacora, id(401)), 'https://be.invalid').searchParams.get('revision'), id(401));
  assert.deepEqual(leida(`/x?id=${ANA}&vista=otra&area=antropometria&tramo=-3&ejercicio=<b>&medida=grasa&todas=si`), { ...nada });
  assert.doesNotMatch(L.hrefDeLoQueSeMira({ ...revisiones, vista: 'bitacora' }), /area=/, 'la bitácora mira siempre las dos áreas');
});

test('desde una revisión se llega a ver sus gráficos y su informe', async () => {
  const url = (href) => new URL(href, 'https://be.invalid');
  const graficos = C.paraVerSusGraficos(ANA, LA[403]);
  assert.equal(url(graficos.href).searchParams.get('revision'), id(403));
  assert.equal(graficos.enLaAnterior, true, 'mientras se abra en la anterior, el botón lo dice');
  assert.equal(url(C.paraVerSusGraficos(ANA, { area: 'entrenamiento', id: id(501) }).href).pathname, '/pro/advisees/training');
  const salidas = C.SALIDAS_DEL_INFORME.map((s) => C.hrefDelInforme(ANA, LA[403], s.cual));
  assert.equal(new Set(salidas).size, 3);
  for (const s of salidas) assert.ok(s.includes(id(403)));
  // Se abren en la pantalla de siempre, y de ahí se vuelve a esta revisión acá, no a la versión anterior.
  const A = await import('../src/app/pro/advisees/informe/aviso-de-la-salida-reglas.ts');
  const R = await import('../src/app/nuevo/personas/ficha/rutas.ts');
  for (const s of salidas) assert.equal(A.vieneDeLaVersionNueva(url(s).searchParams.get('de')), true);
  const vuelta = A.vueltaDeLaSalida(ANA, 'nutrition', { reviewId: id(403) });
  assert.equal(vuelta.texto, 'Volver a la revisión');
  assert.deepEqual([url(vuelta.href).pathname, url(vuelta.href).search], [url(R.hrefDeLaRevision(ANA, id(403))).pathname, url(R.hrefDeLaRevision(ANA, id(403))).search], 'la misma dirección que arma la ficha');
  assert.equal(A.vieneDeLaVersionNueva(null), false);
  assert.equal(A.vieneDeLaVersionNueva('otra-cosa'), false);
  assert.equal(A.vueltaDeLaSalida(ANA, 'nutrition').href, `/pro/advisees/nutrition?id=${ANA}&vista=revisiones`, 'sin eso, como siempre');
});

// ─── Lo que la pantalla no puede perder ───────────────────────────────────────────────────────

test('lo que se leyó de una persona se olvida al salir de la sesión', () => {
  const datos = sinComentarios(leer('app/nuevo/datos/revisiones.ts'));
  const estantes = [...datos.matchAll(/^const (\w+) = estanteDeLaApi/gm)].map((m) => m[1]);
  const olvida = /for \(const e of \[([^\]]+)\]\) e\.olvidar\(\)/.exec(datos)[1].split(/,\s*/);
  assert.deepEqual([...estantes].sort(), [...olvida].sort());
});

test('lo que no se pudo leer se dice, y no se cuenta como si no hubiera', () => {
  const comunes = codigoDe('comunes.tsx');
  for (const falla of ['leido.fallas', 'leido.sinActualizar', 'rigioSinLeer', 'kcalSinLeer', 'cargaSinLeer']) assert.ok(comunes.includes(falla), falla);
  const bitacora = codigoDe('bitacora.tsx');
  assert.match(bitacora, /if \(leido\.fallas\.length > 0 \|\| !enteras\) return null;/, 'sin leer todo no se dice que no hay ninguna');
  assert.match(bitacora, /enteras \? numerosDe\(decisiones\) : new Map/, 'ni se numeran');
  assert.match(bitacora, /leido\.parcial \?/, 'lo de otro profesional se dice');
});

test('los dibujos dicen lo mismo con palabras', () => {
  assert.match(codigoDe('carriles.tsx'), /aria-label=\{decisionEnPalabras\(/);
  assert.match(codigoDe('carril.tsx'), /marcaEnPalabras\(/);
  assert.match(codigoDe('bitacora.tsx'), /<PorFecha /);
});

test('los nombres salen de «Ocultar nombres»', () => {
  for (const { archivo, codigo } of PANTALLA) assert.doesNotMatch(codigo, /displayName/, archivo);
  assert.match(codigoDe('abierta.tsx'), /delProfesional\(r\.quien\)/);
});

test('lo que se dice al aplicarla: qué cambió ahora y qué no, sin nombrar nada por dentro', () => {
  const nada = { processStateAfter: 'ABIERTO', createdPlanId: null, createdObjectiveVersionId: null };
  assert.equal(L.loQueHizo(nada), 'Aplicada. El plan sigue como estaba.');
  assert.match(L.loQueHizo({ ...nada, createdPlanId: 'p' }), /quedó en borrador: hasta que lo actives, sigue el que estaba/);
  assert.match(L.loQueHizo({ ...nada, createdObjectiveVersionId: 'o' }), /objetivo nuevo; el plan sigue como estaba/);
  assert.match(L.loQueHizo({ ...nada, processStateAfter: 'CERRADO' }), /quedó cerrado/);
});
