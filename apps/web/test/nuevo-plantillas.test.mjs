/**
 * La versión nueva del espacio profesional: las plantillas de entrenamiento, sin pantalla (`app/nuevo/plantillas`), y lo que
 * comparten sus tres páginas: el estante de lo ya leído, los filtros, las listas que se manejan con el teclado y las reglas de
 * todo lo que hay en `app/nuevo`.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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

const { PLANTILLAS_DE_BE, plantillaDeBeParaLaApi, vistasDeZona, ZONAS_MUSCULARES } = await import('@be/domain');
const { crearEstante, crearEstantePorLotes } = await import('../src/app/nuevo/datos/estante.ts');
const { favoritasGuardadas } = await import('../src/app/nuevo/datos/favoritas.ts');
const { aQueOpcionVa } = await import('../src/app/nuevo/piezas/moverse-en-la-lista.ts');
const { copiaDeBe } = await import('../src/app/nuevo/plantillas/copia-de-be.ts');
const F = await import('../src/app/nuevo/plantillas/filtros.ts');
const L = await import('../src/app/nuevo/plantillas/lectura.ts');
const C = await import('../src/app/nuevo/plantillas/comparacion.ts');
const R = await import('../src/app/nuevo/plantillas/rotulos.ts');
const P = await import('../src/app/nuevo/plantillas/desde-un-plan.ts');
const { deUnToque } = await import('../src/components/tocar-afuera.ts');

const deCorrido = (texto) => texto.replaceAll(' ', ' ');

// ─── Una plantilla de ejemplo ─────────────────────────────────────────────────────────────────

const NOMBRES = { banca: 'Press de banca', sentadilla: 'Sentadilla', curl: 'Curl', soga: 'Extensión con soga', bici: 'Bicicleta', plancha: 'Plancha', perro: 'Bird dog', remo: 'Remo', jalon: 'Jalón', face: 'Face pull', prensa: 'Prensa', muerto: 'Peso muerto', puente: 'Puente' };
const CATALOGO = Object.fromEntries(Object.entries(NOMBRES).map(([id, exerciseName]) => [`v-${id}`, { exerciseId: id, exerciseName, available: true }]));
const ZONAS = new Map(
  Object.entries({
    banca: { pectoral: 'PRIMARY', triceps: 'SECONDARY', deltoides: 'SECONDARY' },
    sentadilla: { cuadriceps: 'PRIMARY', gluteos: 'PRIMARY', isquios: 'SECONDARY' },
    curl: { biceps: 'PRIMARY' },
    soga: { triceps: 'PRIMARY' },
    plancha: { 'recto-abdominal': 'PRIMARY' },
  }).map(([id, zonas]) => [id, Object.entries(zonas).map(([zoneId, role]) => ({ zoneId, role }))]),
);
const RIR = (value) => ({ criterion: 'RIR', target: { value } });
const de = (min, max = min, mas = {}) => ({ repetitions: { min, max }, ...mas });
const veces = (n, serie) => Array.from({ length: n }, () => serie);
const ej = (id, sets, mas = {}) => ({ exerciseVersionId: `v-${id}`, sets, intensity: null, ...mas });
const BANCA = ej('banca', [de(10, 10, { setKind: 'WARM_UP', restSeconds: 60 }), ...veces(3, de(8, 10))], { intensity: RIR(2), restSeconds: 120 });
const EN_VUELTAS = [ej('curl', veces(3, de(12)), { exerciseGroupId: 'g' }), ej('soga', veces(3, de(12)), { exerciseGroupId: 'g' })];
const BICI = ej('bici', [{ repetitions: null }], { professionalParameters: [{ label: 'Duración', value: 15, unit: 'min' }] });
const sesion = (label, prescriptions, mas = {}) => ({ label, prescriptions, ...mas });
const BLOQUE = [{ groupId: 'g', kind: 'ROUNDS', label: 'Brazos', rounds: 3, restAfterRoundSeconds: 90 }];
const plantilla = (...blocks) => L.leerPlantilla({ name: 'De prueba', description: ' ', structure: { blocks }, exercises: CATALOGO, planning: null });
const fase = (label, sessions, mas = {}) => ({ blockId: label, label, sessions, ...mas });
const leerUna = (prescriptions, mas) => plantilla(fase('Base', [sesion('Día 1', prescriptions, mas)])).semanas[0].sesiones[0];

test('lo que una serie no dice lo hereda del ejercicio, y lo que dice vale más', () => {
  const [e] = leerUna([ej('banca', [de(8), de(8, 8, { rir: 0, restSeconds: 0 }), de(8, 8, { restSeconds: null })], { intensity: RIR(2), restSeconds: 120, suggestedLoad: { value: 62.5, unit: 'kg' } })]).ejercicios;
  assert.deepEqual(e.series.map((s) => [s.rir, s.descanso]), [[2, 120], [0, 0], [2, null]], '«sin indicar» no es lo mismo que «sin pausa»');
  assert.equal(e.series[0].carga, '62,5 kg');
});

test('las aproximaciones se ven y no se cuentan, y no llevan repeticiones en reserva', () => {
  const [e] = leerUna([BANCA]).ejercicios;
  assert.equal(e.series.length, 4);
  assert.equal(e.efectivas, 3);
  assert.equal(e.series[0].rir, null);
});

test('un cardio no tiene series: tiene lo que se indicó', () => {
  const [e] = leerUna([BICI]).ejercicios;
  assert.deepEqual([e.series, e.efectivas, e.minutosDeCardio], [[], 0, 15]);
  assert.match(deCorrido(e.cardio), /^15 min/);
  assert.deepEqual(e.aparte, [], 'su duración ya está dicha');
});

test('un ejercicio que todavía no tiene series no es cero: lo contado es de ahí para arriba', () => {
  const sinSeries = ej('curl', []);
  assert.equal(leerUna([sinSeries]).ejercicios[0].efectivas, null);
  const cuantas = (...p) => {
    const c = L.cuantasSeries(leerUna(p).ejercicios);
    return c && deCorrido(c);
  };
  assert.deepEqual([cuantas(BANCA), cuantas(BANCA, sinSeries), cuantas(sinSeries, BICI), cuantas(BICI)], ['3 series', 'más de 3 series', 'sin series indicadas', null]);
  const tapa = (...p) => deCorrido(L.renglonDeLaTapa(plantilla(fase('Base', [sesion('A', p)]))));
  assert.match(tapa(BANCA, sinSeries), /^1 sesión · más de 3 series · /);
  assert.equal(tapa(), '1 sesión · todavía sin ejercicios');
  assert.doesNotMatch(tapa(BICI), /serie/, 'un cardio no las lleva');
});

test('un ejercicio que ya no está en el catálogo se dice, no desaparece', () => {
  const [e] = leerUna([ej('borrado', veces(3, de(10)))]).ejercicios;
  assert.deepEqual([e.nombre, e.disponible, e.exerciseId, e.efectivas], ['Ejercicio que ya no está', false, null, 3]);
});

test('una fase es una semana, y si va en microciclos, cada uno lo es: no se suman todas', () => {
  const p = plantilla(fase('Base', [sesion('A', [BANCA])]), { blockId: 'm', label: 'Pesada', microcycles: [{ label: 'Semana 1', sessions: [sesion('A', [BANCA])] }, { label: 'Descarga', sessions: [] }] });
  assert.deepEqual(p.semanas.map((s) => s.nombre), ['Base', 'Pesada · Semana 1', 'Pesada · Descarga']);
  assert.equal(new Set(p.semanas.flatMap((s) => s.sesiones.flatMap((x) => x.ejercicios.map((e) => e.clave)))).size, 2, 'cada ejercicio, con su clave');
  assert.equal(p.descripcion, null, 'una descripción en blanco no es una descripción');
});

test('se presenta con la primera semana que tiene sesiones', () => {
  assert.equal(L.semanaDeLaTapa(plantilla(fase('Vacía', []), fase('Base', [sesion('A', [BANCA])]))).nombre, 'Base');
  assert.equal(L.renglonDeLaTapa(plantilla(fase('Vacía', []))), 'Todavía sin sesiones');
  assert.equal(L.semanaDeLaTapa({ semanas: [] }), null);
});

// ─── Qué trabaja ──────────────────────────────────────────────────────────────────────────────

test('los ocho grupos cubren los 17 músculos, cada uno una sola vez', () => {
  const enGrupos = L.GRUPOS.flatMap((g) => g.zonas);
  assert.deepEqual([...enGrupos].sort(), ZONAS_MUSCULARES.map((z) => z.zoneId).sort());
});

test('una serie cuenta entera en lo principal y media en lo que acompaña; dentro de un grupo, una sola vez', () => {
  const semana = plantilla(fase('Base', [sesion('A', [BANCA]), sesion('B', [ej('sentadilla', veces(4, de(8)))])])).semanas[0];
  const fila = (clave) => L.matrizDeLaSemana(semana, ZONAS).find((f) => f.clave === clave);
  assert.deepEqual([fila('pecho').porDia, fila('pecho').total], [[3, 0], 3]);
  assert.equal(fila('brazos').total, 1.5);
  assert.equal(fila('muslos').total, 4, 'cuádriceps e isquiotibiales son del mismo grupo: la serie no se cuenta dos veces');
  assert.equal(fila('espalda').total, 0);
});

test('las barras dicen el número que va al lado: las series en las que acompaña se cuentan aparte, y cada una vale media', () => {
  const semana = plantilla(fase('Base', [sesion('A', [BANCA, ej('soga', veces(2, de(12)))]), sesion('B', [BANCA])])).semanas[0];
  const brazos = L.matrizDeLaSemana(semana, ZONAS).find((f) => f.clave === 'brazos');
  assert.deepEqual([brazos.porDia, brazos.mediasPorDia], [[3.5, 1.5], [3, 3]], 'el tríceps acompaña en tres de banca y es el principal en dos de soga');
  for (const f of L.matrizDeLaSemana(semana, ZONAS)) f.porDia.forEach((n, i) => assert.ok(Number.isInteger(n - f.mediasPorDia[i] / 2), `${f.nombre}, día ${i + 1}: enteras y medias dan el número justo`));
  const deLosDos = C.seriesPorGrupo(semana, semana, ZONAS).find((f) => f.clave === 'brazos');
  assert.deepEqual([deLosDos.a, deLosDos.mediasA, deLosDos.b, deLosDos.mediasB], [5, 6, 5, 6]);
});

test('un ejercicio sin músculos cargados no suma nada, y si son todos se dice', () => {
  const semana = plantilla(fase('Base', [sesion('A', [ej('perro', veces(3, de(8)))])])).semanas[0];
  assert.ok(L.matrizDeLaSemana(semana, ZONAS).every((f) => f.total === 0));
  assert.equal(L.trabajoEnPalabras(semana, ZONAS), 'Sus ejercicios no tienen músculos cargados.');
});

test('de un ejercicio sin músculos cargados no se sabe qué trabaja: se nombra, y no se afirma que un músculo no se trabaja', () => {
  const semanaDe = (...p) => plantilla(fase('Base', [sesion('A', p)])).semanas[0];
  const perro = ej('perro', veces(3, de(8)));
  const semana = semanaDe(BANCA, perro, perro, BICI);
  assert.deepEqual(L.sinMusculos(semana.sesiones[0].ejercicios, ZONAS), ['bird dog'], 'una vez, y el cardio no cuenta');
  assert.equal(L.loQueNoSeSabe(['bird dog']), 'No se sabe qué trabaja bird dog: no tiene músculos cargados.');
  assert.equal(L.loQueNoSeSabe(['bird dog', 'puente']), 'No se sabe qué trabajan bird dog y puente: no tienen músculos cargados.');
  assert.equal(L.loQueNoSeSabe([]), null);
  const dice = (s) => deCorrido(L.trabajoEnPalabras(s, ZONAS));
  assert.match(dice(semana), /Sin series contadas: .*espalda.*\. No se sabe qué trabaja bird dog/);
  assert.match(dice(semanaDe(BANCA)), /Sin series: /, 'si todos los tienen, se sabe');
  assert.deepEqual([dice(semanaDe()), dice(semanaDe(BICI)), dice(semanaDe(ej('curl', [])))], ['Todavía no tiene ejercicios.', 'No lleva series: es cardio.', 'No dice cuántas series lleva.']);
});

test('el color tiene cortes fijos: la misma cantidad se pinta igual en todas', () => {
  assert.deepEqual([0, 0.5, 4.5, 5, 10, 15, 40].map(L.nivelDeLaSemana), [0, 1, 1, 2, 3, 4, 4]);
  assert.deepEqual([0, 1, 4, 7, 10].map(L.nivelDelDia), [0, 1, 2, 3, 4]);
  assert.match(L.QUE_DICE_EL_COLOR.noDice, /no cuánto conviene/);
});

// ─── Lo que se hace, dicho ────────────────────────────────────────────────────────────────────

const dicho = (p) => {
  const d = L.loQueSeHace(leerUna([p]).ejercicios[0]);
  return d && [d.cuanto, d.como].map((x) => (x === null ? null : deCorrido(x)));
};

test('lo que se hace se dice corto, y lo que cambia de serie a serie se dice una por una', () => {
  assert.deepEqual(dicho(BANCA), ['3 × 8–10', 'RIR 2']);
  const con = (kg) => ({ suggestedLoad: { value: kg, unit: 'kg' }, rir: 2 });
  assert.deepEqual(dicho(ej('banca', veces(3, de(8, 10, con(20))))), ['3 × 8–10', '20 kg, RIR 2'], 'los kilos guardados se ven');
  assert.deepEqual(dicho(ej('banca', [de(8, 8, con(20)), de(8, 8, con(25))])), ['2 × 8', 'carga por serie, RIR 2']);
  assert.deepEqual(dicho(ej('banca', [de(8), de(8), de(6), de(6)])), ['4 series', '8-8-6-6']);
  assert.deepEqual(dicho(ej('banca', [de(8, 10), de(6, 8)])), ['2 series', 'repeticiones por serie']);
  assert.deepEqual(dicho(ej('banca', [de(8, 8, { rir: 2 }), de(8, 8, { rir: 0 })])), ['2 × 8', 'RIR por serie']);
  assert.deepEqual(dicho(ej('banca', veces(3, de(5)), { intensity: { criterion: 'PERCENT_RM', target: { value: 82.5 } } })), ['3 × 5', '82,5 % del 1RM']);
  assert.deepEqual(dicho(ej('banca', veces(2, de(5, 5, { setKind: 'WARM_UP' })))), ['2 aproximaciones', null]);
  assert.equal(dicho(ej('banca', [])), null, 'sin series no se inventa nada');
});

test('la planilla junta las series iguales que van seguidas, y una columna que nadie usa no está', () => {
  const s = leerUna([ej('banca', [de(8, 8, { rir: 2 }), de(8, 8, { rir: 2 }), de(6, 6, { rir: 1 }), de(8, 8, { rir: 2 })])]);
  assert.deepEqual(L.filasDeSeries(s.ejercicios[0]).map((f) => [f.cuantas, f.repeticiones, f.rir]), [[2, '8', '2'], [1, '6', '1'], [1, '8', '2']]);
  assert.deepEqual(L.columnasDe(s).map((c) => c.clave), ['repeticiones', 'rir']);
  const [, sinPausa] = L.filasDeSeries(leerUna([ej('banca', [de(8), de(8, 8, { restSeconds: 0 })])]).ejercicios[0]);
  assert.equal(sinPausa.descanso, 'sin pausa', 'cero no es una raya');
  assert.ok(L.COLUMNAS.every((c) => (c.corto ?? c.titulo).length <= 9), 'en un teléfono cada título entra en su columna');
});

test('las aproximaciones van en un renglón y se dicen una por una; si cambia el descanso, en dos', () => {
  const previa = (reps, kg, restSeconds = 60) => de(reps, reps, { setKind: 'WARM_UP', restSeconds, suggestedLoad: kg && { value: kg, unit: 'kg' } });
  const filas = (...previas) =>
    L.filasDeSeries(leerUna([ej('banca', [...previas, ...veces(3, de(8, 10))], { restSeconds: 120, suggestedLoad: { value: 80, unit: 'kg' } })]).ejercicios[0]).map((f) => [f.cuantas, f.repeticiones, f.carga && deCorrido(f.carga), deCorrido(f.descanso)]);
  const EFECTIVAS = [3, '8–10', '80 kg', '2 min'];
  assert.deepEqual(filas(previa(8, 20), previa(5, 40), previa(3, 60)), [[3, '8, 5 y 3', '20, 40 y 60 kg', '1 min'], EFECTIVAS]);
  assert.deepEqual(filas(previa(8, 20), previa(8, 40)), [[2, '8', '20 y 40 kg', '1 min'], EFECTIVAS], 'lo que no cambia se dice una vez');
  assert.deepEqual(filas(previa(8, 20), previa(5, 40, 90)), [[1, '8', '20 kg', '1 min'], [1, '5', '40 kg', '90 s'], EFECTIVAS]);
  assert.deepEqual(filas(previa(8, 20), previa(5, null)), [[1, '8', '20 kg', '1 min'], [1, '5', null, '1 min'], EFECTIVAS], 'a la que le falta la carga no se le pone la de otra');
});

// ─── La sesión en su tiempo ───────────────────────────────────────────────────────────────────

test('la sesión dibujada dura lo mismo que la estimada de BE', () => {
  const conAproximacion = [ej('curl', [de(10, 10, { setKind: 'WARM_UP', restSeconds: 45 }), ...veces(3, de(12))], { exerciseGroupId: 'g' }), EN_VUELTAS[1]];
  const deLasDeBe = PLANTILLAS_DE_BE.flatMap((p) => L.leerPlantillaDeBe(comoLaDaLaApi(p)).semanas.flatMap((s) => s.sesiones));
  for (const s of [leerUna([BANCA, BICI]), leerUna([BANCA, ...EN_VUELTAS], { exerciseGroups: BLOQUE }), leerUna(conAproximacion, { exerciseGroups: BLOQUE }), ...deLasDeBe]) {
    const minutos = L.enSuTiempo(s).segundos / 60;
    // La cuenta de BE redondea por separado el trabajo, los descansos y el cardio.
    assert.ok(Math.abs(minutos - s.duracion.totalMinutos) <= 1.5, `${minutos} y ${s.duracion.totalMinutos}`);
  }
});

test('los de un bloque en vueltas se alternan, y el resto va uno detrás del otro', () => {
  const s = L.enSuTiempo(leerUna([BANCA, ...EN_VUELTAS], { exerciseGroups: BLOQUE }));
  assert.equal(s.tramos.length, 2);
  const [banca] = s.tramos[0].ejercicios;
  assert.deepEqual([banca.turno, banca.desde, s.tramos[0].desde], [null, 0, 0]);
  const [curl, soga] = s.tramos[1].ejercicios;
  assert.deepEqual([curl.turno, soga.turno], [0, 1]);
  assert.equal(curl.desde, s.tramos[0].segundos);
  const enQueOrden = [...curl.series.map((x) => ['curl', x.desde]), ...soga.series.map((x) => ['soga', x.desde])].sort((a, b) => a[1] - b[1]).map(([quien]) => quien);
  assert.deepEqual(enQueOrden, ['curl', 'soga', 'curl', 'soga', 'curl', 'soga']);
  assert.equal(curl.segundos + soga.segundos + 3 * 90, s.tramos[1].segundos, 'y al terminar cada vuelta, su descanso');
  assert.equal(s.tramos[1].desde + s.tramos[1].segundos, s.segundos);
});

test('en vueltas, el que tiene menos series termina antes y no deja un hueco', () => {
  const s = L.enSuTiempo(leerUna([ej('curl', veces(3, de(12, 12, { restSeconds: 30 })), { exerciseGroupId: 'g' }), ej('soga', [de(12)], { exerciseGroupId: 'g' })], { exerciseGroups: BLOQUE }));
  const series = s.tramos[0].ejercicios.flatMap((e) => e.series.map((x) => x.desde)).sort((a, b) => a - b);
  assert.deepEqual(series, [0, 90, 240, 420]);
});

test('las aproximaciones de uno que va en vueltas van antes: después de ellas no se descansa una vuelta', () => {
  const curl = ej('curl', [de(10, 10, { setKind: 'WARM_UP', restSeconds: 45 }), ...veces(3, de(12))], { exerciseGroupId: 'g' });
  const s = L.enSuTiempo(leerUna([curl], { exerciseGroups: BLOQUE }));
  assert.deepEqual(s.tramos[0].ejercicios[0].series.map((x) => x.desde), [0, 95, 245, 395], '50 s de trabajo y 45 de descanso; después, 60 y los 90 de cada vuelta');
  assert.equal(s.segundos, 95 + 3 * 150);
});

test('el tiempo se dice si hay algún descanso o un cardio con minutos: con las repeticiones solas saldría corto', () => {
  const dura = (...a) => leerUna(...a).duracion?.totalMinutos ?? null;
  assert.equal(dura([ej('banca', veces(4, de(8)))]), null);
  assert.ok(dura([ej('banca', veces(4, de(8)), { restSeconds: 60 })]) > 0);
  assert.ok(dura([BICI]) === 15);
  assert.ok(dura(EN_VUELTAS, { exerciseGroups: BLOQUE }) > 0, 'el de las vueltas también es un descanso');
});

test('lo que hay que saber para leer los minutos está dicho: cómo van las vueltas y qué no suma', () => {
  const sin = ej('plancha', [{ repetitions: null, restSeconds: 45 }, { repetitions: null, restSeconds: 45 }]);
  const s = leerUna([ej('banca', veces(3, de(8))), sin, ...EN_VUELTAS], { exerciseGroups: BLOQUE });
  assert.deepEqual(L.sobreSuTiempo(s).map(deCorrido), [
    '«Brazos» va en vueltas: sus ejercicios se alternan, con 90 s de descanso al terminar cada una.',
    'Sin descanso indicado: press de banca. Su tiempo sale más corto.',
    'De 2 series sin repeticiones se cuenta solo el descanso.',
  ]);
  assert.equal(deCorrido(L.loQueElTiempoNoCuenta([s])), 'De 2 series sin repeticiones se cuenta solo el descanso.');
  assert.equal(L.loQueElTiempoNoCuenta([leerUna([BANCA])]), null);
});

test('la leyenda dice solo lo que en el dibujo hay', () => {
  const dice = (conTiempo, ...p) => L.queDicenLasBarras([leerUna(p)], conTiempo);
  assert.equal(dice(true, BANCA), 'Cada barra es una serie; el aire, el descanso; el alto, qué tan cerca del límite. Hueca, la aproximación.');
  const sinNada = ej('curl', veces(3, de(12)));
  assert.equal(dice(false, sinNada), 'Cada barra es una serie. Más suave, sin intensidad indicada. Los descansos no están indicados: no se puede estimar cuánto lleva.');
});

test('sin descansos no hay tiempo que dibujar: van las series, parejas', () => {
  const s = leerUna([ej('banca', veces(4, de(8))), ej('curl', [])]);
  assert.equal(L.enSuTiempo(s), null);
  const [banca, curl] = L.enFila(s).tramos;
  assert.equal(new Set(banca.ejercicios[0].series.map((x) => x.segundos)).size, 1);
  assert.deepEqual([curl.ejercicios[0].series, curl.segundos > 0], [[], true], 'uno sin series conserva su lugar');
});

test('la que llega más cerca del límite se dibuja más alta', () => {
  const alto = (rir, porcentaje = null, aproximacion = false) => L.altoDeLaSerie({ aproximacion, rir, repeticiones: null, descanso: null, carga: null }, porcentaje);
  assert.ok(alto(0) > alto(2) && alto(2) > alto(4) && alto(4) > alto(null, null, true));
  assert.ok(alto(null, 90) > alto(null, 60));
  assert.ok(alto(0) <= 1 && alto(null, 200) <= 1, 'nunca se sale de su lugar');
  assert.ok(alto(null) <= alto(4) && alto(null) <= alto(null, 50), 'la que no lo dice no se ve más exigente que ninguna que sí');
  const series = (p) => L.enFila(leerUna([p])).tramos[0].ejercicios[0].series.map((x) => x.sinIntensidad);
  assert.deepEqual([series(BANCA), series(ej('curl', veces(2, de(12))))], [[false, false, false, false], [true, true]]);
});

test('la duración se dice en horas y minutos, y un rango de iguales es un solo número', () => {
  assert.deepEqual([148, 45, 120, 0].map((m) => deCorrido(L.enHoras(m))), ['2 h 28 min', '45 min', '2 h', '0 min']);
  assert.equal(deCorrido(L.rangoDeMinutos({ min: 30, max: 43 })), '30 a 43 min');
  assert.equal(deCorrido(L.rangoDeMinutos({ min: 30, max: 30 })), '30 min');
});

test('si una sesión no se puede estimar, la semana tampoco: no se suma lo que se sabe como si fuera todo', () => {
  const semana = (...sesiones) => L.resumenDeLaSemana(plantilla(fase('Base', sesiones)).semanas[0]).minutos;
  assert.ok(semana(sesion('A', [BANCA]), sesion('B', [BANCA])).total > 0);
  assert.equal(semana(sesion('A', [BANCA]), sesion('B', [ej('plancha', [{ repetitions: null }])])), null);
  assert.ok(semana(sesion('A', [BANCA]), sesion('Vacía', [])), 'una sin ejercicios no la tapa');
});

// ─── Una de BE ────────────────────────────────────────────────────────────────────────────────

const DE_BE = PLANTILLAS_DE_BE[0];
const DEL_CATALOGO = new Map(PLANTILLAS_DE_BE.flatMap((p) => p.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios.map((e) => [e.wger, { exerciseId: `e-${e.wger}`, exerciseVersionId: `v-${e.wger}`, nombre: e.nombre }])))));
const comoLaDaLaApi = (p, catalogo = DEL_CATALOGO) => plantillaDeBeParaLaApi(p, catalogo, 'AVAILABLE');
const versionDe = (exerciseId) => exerciseId.replace('e-', 'v-');

test('la indicación de una de BE dice cuántas series lleva; si no empieza así, no se sabe', () => {
  assert.deepEqual(L.seriesDeLaIndicacion('3 × 10 · 65 % RM'), { series: 3, repeticiones: { min: 10, max: 10 } });
  assert.deepEqual(L.seriesDeLaIndicacion(' 4 × 8–10'), { series: 4, repeticiones: { min: 8, max: 10 } });
  assert.equal(L.seriesDeLaIndicacion('Hasta el fallo'), null);
});

test('las cuatro de BE se leen enteras: con sus series, sus descansos y las aproximaciones que faltan armar', () => {
  for (const p of PLANTILLAS_DE_BE) {
    const leida = L.leerPlantillaDeBe(comoLaDaLaApi(p));
    assert.equal(leida.semanas.length, p.fases.length, p.clave);
    leida.semanas.forEach((s, i) => assert.equal(L.resumenDeLaSemana(s).series, p.fases[i].sesiones.flatMap((x) => x.ejercicios).reduce((n, e) => n + e.series, 0), `${p.clave}, fase ${i + 1}`));
    const [leidos, definidos] = [leida.semanas.flatMap((s) => s.sesiones.flatMap((x) => x.ejercicios)), p.fases.flatMap((f) => f.sesiones.flatMap((x) => x.ejercicios))];
    assert.deepEqual(leidos.map((e) => [e.series[0].descanso, e.porArmar]), definidos.map((e) => [e.descanso, e.aproximaciones ?? 0]), p.clave);
    assert.match(deCorrido(L.renglonDeLaTapa(leida)), /^\d sesiones · \d+ series · \d+(?: a \d+)? min$/, p.clave);
    assert.match(L.loQueElTiempoNoCuenta(leida.semanas[0].sesiones), /Faltan las aproximaciones/, 'se arman con la carga de cada persona: el tiempo no las cuenta, y se dice');
  }
});

test('la primera sesión de «Cuerpo completo» dura lo que da la cuenta a mano', () => {
  const [ejercicios, { duracion }] = [DE_BE.fases[0].sesiones[0].ejercicios, L.leerPlantillaDeBe(comoLaDaLaApi(DE_BE)).semanas[0].sesiones[0]];
  const repeticiones = (r) => (typeof r === 'number' ? r : (r.min + r.max) / 2);
  const segundos = ejercicios.reduce((n, e) => n + e.series * (repeticiones(e.repeticiones) * 5 + e.descanso), 0);
  assert.ok(Math.abs(duracion.totalMinutos - segundos / 60) <= 1, `${duracion.totalMinutos} y ${segundos / 60}`);
});

test('si Administración la cambió, sus descansos no se saben: dice cuántas semanas dura, no un tiempo inventado', () => {
  const leida = L.leerPlantillaDeBe({ ...comoLaDaLaApi(DE_BE), version: 99 });
  assert.equal(L.resumenDeLaSemana(leida.semanas[0]).minutos, null);
  assert.ok(leida.semanas[0].sesiones.every((s) => s.ejercicios.every((e) => e.series[0].descanso === null && e.porArmar === 0)));
  assert.match(deCorrido(L.renglonDeLaTapa(leida)), /^\d sesiones · \d+ series · \d+ semanas$/);
});

test('una plantilla tuya dice cómo avanza cada fase, y cuántas aproximaciones faltan armar', () => {
  const copia = copiaDeBe(comoLaDaLaApi(DE_BE), versionDe);
  const exercises = Object.fromEntries([...DEL_CATALOGO.values()].map((e) => [e.exerciseVersionId, { exerciseId: e.exerciseId, exerciseName: e.nombre, available: true }]));
  const leida = L.leerPlantilla({ name: 'Mi copia', description: null, structure: copia.estructura, exercises, planning: copia.planificacion });
  assert.ok(leida.semanas.every((s) => /por semana/.test(s.progresion)), leida.semanas.map((s) => s.progresion).join(' | '));
  const deBe = L.leerPlantillaDeBe(comoLaDaLaApi(DE_BE));
  const porArmar = (l) => l.semanas.map((s) => s.sesiones.map((x) => x.ejercicios.map((e) => e.porArmar)));
  assert.deepEqual(porArmar(leida), porArmar(deBe), 'las mismas que dice la de BE');
  assert.deepEqual(leida.semanas.map((s) => L.resumenDeLaSemana(s).minutos), deBe.semanas.map((s) => L.resumenDeLaSemana(s).minutos), 'y dura lo mismo');
});

test('la copia de una de BE sale entera: con los descansos, las aproximaciones y la progresión', () => {
  for (const p of PLANTILLAS_DE_BE) {
    const copia = copiaDeBe(comoLaDaLaApi(p), versionDe);
    assert.deepEqual([copia.entera, copia.noEntran], [true, []], p.clave);
    const ejercicios = copia.estructura.blocks.flatMap((b) => b.sessions.flatMap((s) => s.prescriptions));
    assert.equal(ejercicios.length, p.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios)).length);
    assert.ok(ejercicios.every((e) => e.restSeconds > 0));
    assert.ok(copia.planificacion.warmUps.length > 0 && copia.planificacion.progressions.length > 0);
  }
});

test('si Administración la cambió, se copia lo que se lee y se dice que no va entera', () => {
  const t = comoLaDaLaApi(DE_BE);
  const cambiada = JSON.parse(JSON.stringify(t));
  cambiada.phases[0].sessions[0].exercises[0].prescription = '4 × 6–8 · 75 % RM';
  cambiada.phases[0].sessions[0].exercises[0].oneRepMaxShare = 75;
  const copia = copiaDeBe(cambiada, versionDe);
  assert.equal(copia.entera, false);
  const [primero] = copia.estructura.blocks[0].sessions[0].prescriptions;
  assert.deepEqual(primero.sets, veces(4, { repetitions: { min: 6, max: 8 } }));
  assert.equal(primero.intensity.target.value, 75);
  assert.ok(copia.estructura.blocks.flatMap((b) => b.sessions.flatMap((s) => s.prescriptions)).every((e) => e.restSeconds === undefined), 'ningún descanso inventado');
  assert.equal(copiaDeBe({ ...t, version: 99 }, versionDe).entera, false);
});

test('un ejercicio que no está en tu catálogo no entra en la copia, y se dice cuál es', () => {
  const [primero] = DE_BE.fases[0].sesiones[0].ejercicios;
  const sinEse = new Map([...DEL_CATALOGO].filter(([wger]) => wger !== primero.wger));
  const copia = copiaDeBe(comoLaDaLaApi(DE_BE, sinEse), versionDe);
  assert.deepEqual(copia.noEntran, [primero.nombre]);
  assert.ok(!JSON.stringify(copia.estructura).includes(`"v-${primero.wger}"`));
});

// ─── El plan de una persona ───────────────────────────────────────────────────────────────────

const serieDelPlan = (min, max, mas = {}) => ({ target: { repetitions: min === null ? null : { min, max }, rir: 2, restSeconds: 90, suggestedLoad: null, ...mas }, note: null });
const delPlan = (id, sets, mas = {}) => ({ prescriptionId: `p-${id}`, exerciseId: id, exerciseVersionId: `v-${id}`, exerciseName: NOMBRES[id], sets, intensity: null, suggestedLoad: null, restSeconds: null, loadBasis: null, repetitionBasis: null, professionalParameters: [], note: null, ...mas });
const PLAN = {
  planning: { startDate: '2026-12-01', weeks: 4, goal: null, phases: [{ blockId: 'a', weeks: 2 }, { blockId: 'b', weeks: 2 }] },
  agenda: { sessions: [{ sessionId: 's1', weekdays: ['THURSDAY', 'MONDAY'] }, { sessionId: 's2', weekdays: ['THURSDAY'] }, { sessionId: 'otra', weekdays: ['SATURDAY'] }] },
  blocks: [
    {
      blockId: 'a',
      label: 'Fase 1',
      purpose: 'Que Ana vuelva a correr',
      microcycles: [],
      sessions: [
        { sessionId: 's1', label: 'Rodilla de Ana', instructions: null, prescriptions: [delPlan('sentadilla', [serieDelPlan(8, 10), serieDelPlan(8, 10)], { note: 'Hasta donde Ana no sienta molestia', professionalParameters: [{ label: 'Rodilla de Ana', value: 90, unit: '°' }, { label: 'Apoyo', value: 'la almohadilla de Ana', unit: null }, { label: 'Tempo', value: '3-1-1', unit: null }] }), delPlan('bici', [serieDelPlan(null)], { professionalParameters: [{ label: 'Duración', value: 15, unit: 'min' }, { label: 'Intensidad', value: 'Zona 2', unit: null }] })] },
        { sessionId: 's2', label: 'Día 2', instructions: null, prescriptions: [delPlan('plancha', [serieDelPlan(null), serieDelPlan(null)], { professionalParameters: [{ label: 'Tiempo', value: 30, unit: 's' }] })] },
      ],
    },
    { blockId: 'b', label: 'Fase 2', purpose: null, microcycles: [], sessions: [{ sessionId: 's3', label: 'Día 1', instructions: null, prescriptions: [delPlan('banca', [serieDelPlan(5, 5)])] }] },
  ],
};

test('del plan de una persona se mira la fase de hoy, y sus días salen de la agenda', () => {
  const leido = L.leerPlan(PLAN);
  assert.equal(L.semanaDeHoy(PLAN, leido, '2026-12-03').nombre, 'Fase 1');
  assert.equal(L.semanaDeHoy(PLAN, leido, '2026-12-20').nombre, 'Fase 2');
  assert.equal(L.semanaDeHoy(PLAN, leido, '2027-03-01').nombre, 'Fase 1', 'fuera de sus fechas, la primera');
  assert.equal(leido.semanas[0].dias, 2, 'lunes y jueves, aunque sean tres sesiones');
  assert.equal(leido.semanas[1].dias, null, 'sin agenda no se dice');
});

test('una sesión que se hace dos días está dos veces en su semana, en el orden de los días y con sus series', () => {
  const conAgenda = (sessions) => L.leerPlan({ ...PLAN, agenda: { sessions } }).semanas[0];
  const semana = conAgenda([{ sessionId: 's1', weekdays: ['THURSDAY', 'MONDAY'] }, { sessionId: 's2', weekdays: ['TUESDAY'] }]);
  assert.deepEqual(semana.sesiones.map((s) => s.nombre), ['Rodilla de Ana', 'Día 2', 'Rodilla de Ana'], 'lunes, martes y jueves');
  assert.equal(semana.dias, 3);
  const claves = semana.sesiones.flatMap((s) => [s.clave, ...s.ejercicios.map((e) => e.clave)]);
  assert.equal(new Set(claves).size, claves.length, 'cada vez, con su clave');
  const [una, dos] = [L.resumenDeLaSemana(conAgenda([])), L.resumenDeLaSemana(semana)];
  assert.deepEqual([una.sesiones, dos.sesiones, una.series, dos.series], [2, 3, 4, 6]);
  assert.ok(dos.minutos.total > una.minutos.total);
  const sinUna = conAgenda([{ sessionId: 's2', weekdays: ['FRIDAY'] }]);
  assert.deepEqual(sinUna.sesiones.map((s) => s.nombre), ['Día 2', 'Rodilla de Ana'], 'la que no tiene día no se pierde: va al final, una vez');
});

test('una medida no nombra a nadie; un rótulo o un texto libre, puede', () => {
  const es = (label, value, unit) => P.esUnaMedida({ label, value, unit });
  assert.ok(es('Duración', 15, 'min') && es('Tempo', '3-1-1') && es('Duración', 'Sin indicar') && es('Intensidad', 'Zona 2') && es('Inclinación', 4, '%'));
  assert.ok(!es('Rodilla de Ana', 90, '°') && !es('Intensidad', 'como el martes con Ana') && !es('Tiempo', 30, 's, como pidió Ana') && !es('Tiempo', 'lo que aguante'));
});

test('desde un plan de varias fases, cada texto dice de cuál es y no se cuenta una semana como si fuera todo', () => {
  const dos = { ...PLAN, blocks: [{ ...PLAN.blocks[0], label: 'Base' }, { ...PLAN.blocks[0], blockId: 'otra', label: 'Fuerza' }] };
  const rotulos = P.textosDelPlan(dos).map((t) => t.rotulo);
  assert.equal(new Set(rotulos).size, rotulos.length, 'ninguno repetido');
  assert.ok(rotulos.some((r) => r.endsWith(', de la fase «Fuerza»')));
  assert.equal(P.textosDelPlan(PLAN).some((t) => t.rotulo.includes(', de la fase')), PLAN.blocks.length > 1, 'con una sola no hace falta');
  assert.match(P.loQuePasaSiempre(dos), /^Pasan sus 2 fases, /);
});

test('al pasar a una plantilla, lo que escribiste se ve de a uno y solo las medidas vienen marcadas', () => {
  const textos = P.textosDelPlan(PLAN);
  const marcados = textos.filter((t) => t.medida).map((t) => t.texto);
  assert.equal(marcados.length, 4, marcados.join(' | '));
  assert.ok(textos.some((t) => t.texto === 'Rodilla de Ana' && !t.medida));
  assert.ok(textos.filter((t) => /Ana/.test(t.texto)).every((t) => !t.medida));
  assert.ok(textos.every((t) => !/ejercicio \d|prescripción \d/.test(t.rotulo)), 'dice qué ejercicio es, no su número');
});

test('lo que no se marca no pasa: queda la estructura, sin la persona, y el plan no se toca', () => {
  const antes = JSON.stringify(PLAN);
  const entera = P.estructuraDelPlan(PLAN);
  const medidas = new Set(P.textosDelPlan(PLAN).filter((t) => t.medida).map((t) => t.lugar));
  const queda = P.sinLosTextos(entera, medidas);
  assert.doesNotMatch(JSON.stringify(queda), /Ana/);
  const [uno, dos] = queda.blocks[0].sessions;
  assert.deepEqual([uno.prescriptions[0].sets.length, uno.prescriptions[1].professionalParameters.length, dos.prescriptions[0].professionalParameters.length], [2, 2, 1]);
  assert.deepEqual(uno.prescriptions[0].professionalParameters.map((q) => q.label), ['Tempo'], 'se sacan los dos que la nombran, y queda la medida');
  assert.notEqual(uno.label, dos.label, 'dos sesiones nunca quedan con el mismo nombre');
  assert.equal(JSON.stringify(PLAN), antes);
  assert.match(JSON.stringify(P.sinLosTextos(entera, new Set(P.textosDelPlan(PLAN).map((t) => t.lugar)))), /Que Ana vuelva a correr/, 'lo que sí se marca, pasa');
});

// ─── Una al lado de la otra ───────────────────────────────────────────────────────────────────

test('la flecha dice quién tiene más, y cuánto: verde si es bastante, amarilla si es un poco', () => {
  assert.deepEqual(C.quienTieneMas(10, 12), { lado: 'b', cuanto: 'bastante' }, 'un 20 % justo ya es bastante');
  assert.deepEqual(C.quienTieneMas(105, 100), { lado: 'a', cuanto: 'un-poco' });
  assert.equal(C.quienTieneMas(100, 104), null);
  assert.deepEqual(C.quienTieneMas(0, 1), { lado: 'b', cuanto: 'bastante' });
  assert.equal(C.quienTieneMas(null, 3), null, 'lo que no se sabe no pierde');
});

test('cara a cara: lo que una no dice es una raya, y lo que ninguna dice no está', () => {
  const tuya = plantilla(fase('Base', [sesion('A', [BANCA]), sesion('B', [ej('sentadilla', veces(4, de(8)), { restSeconds: 90 })])])).semanas[0];
  // Una que cambió Administración: sus descansos no se saben.
  const be = L.leerPlantillaDeBe({ ...comoLaDaLaApi(DE_BE), version: 99 }).semanas[0];
  const filas = C.caraACara(C.loQueTiene(tuya, ZONAS), C.loQueTiene(be, ZONAS));
  const una = (clave) => filas.find((f) => f.clave === clave);
  assert.deepEqual([una('tiempo').b, una('tiempo').mas], [C.RAYA, null]);
  assert.notEqual(una('tiempo').a, C.RAYA);
  assert.deepEqual([una('dias').a, una('dias').b, una('dias').mas?.lado], ['2', '3', 'b']);
  const [base, pesada] = L.leerPlantillaDeBe(comoLaDaLaApi(DE_BE)).semanas.map((s) => C.loQueTiene(s, ZONAS));
  const maximo = C.caraACara(base, pesada).find((f) => f.clave === 'maximo');
  assert.ok(maximo.a !== maximo.b && maximo.a !== C.RAYA && maximo.b !== C.RAYA);
  assert.equal(maximo.mas, null, 'cómo se indica la intensidad no es tener más');
  const sinMaximo = C.caraACara(C.loQueTiene(tuya, ZONAS), C.loQueTiene(tuya, ZONAS));
  assert.ok(!sinMaximo.some((f) => f.clave === 'maximo'));
  assert.equal(sinMaximo.at(-1).a, 'espalda, core, pantorrillas');
});

test('cara a cara, lo que se sabe a medias no gana ni pierde: «más de» no lleva flecha, y un ejercicio sin músculos se nombra', () => {
  const semana = (...p) => plantilla(fase('Base', [sesion('A', p)])).semanas[0];
  const filas = (a, b) => C.caraACara(C.loQueTiene(a, ZONAS), C.loQueTiene(b, ZONAS));
  const una = (l, clave) => l.find((f) => f.clave === clave);
  const aMedias = filas(semana(BANCA, ej('curl', [])), semana(BANCA));
  assert.deepEqual([una(aMedias, 'series').a, una(aMedias, 'series').b, una(aMedias, 'series').mas], ['más de 3', '3', null]);
  assert.equal(una(filas(semana(ej('curl', [])), semana(BANCA)), 'series').a, C.RAYA, 'ninguna dicha no es cero');
  assert.equal(una(filas(semana(BANCA), semana(BANCA, BANCA)), 'series').mas.lado, 'b');
  assert.equal(una(aMedias, 'sin-musculos'), undefined);
  assert.equal(una(aMedias, 'sin-trabajar').que, 'Sin trabajar');
  const conUno = filas(semana(BANCA, ej('perro', veces(3, de(8)))), semana(BANCA));
  assert.deepEqual([una(conUno, 'sin-trabajar').que, una(conUno, 'sin-musculos').a, una(conUno, 'sin-musculos').b], ['Sin series contadas', 'bird dog', 'ninguno']);
});

test('un descanso en promedio se dice en minutos y segundos', () => {
  assert.deepEqual([108, 120, 45, 62].map(C.enMinutosYSegundos), ['1:50', '2:00', '0:45', '1:00']);
});

test('las series se reparten por repeticiones una sola vez, con el punto medio del rango', () => {
  const semana = plantilla(fase('Base', [sesion('A', [ej('banca', [de(5), de(6, 8), de(8, 12), de(10, 15), de(15, 20), { repetitions: null }, de(3, 3, { setKind: 'WARM_UP' })])])])).semanas[0];
  const nada = plantilla(fase('Base', [])).semanas[0];
  const filas = C.seriesPorRepeticiones(semana, nada);
  assert.deepEqual(filas.map((f) => [f.nombre, f.a]), [['Hasta 5', 1], ['De 6 a 8', 1], ['De 9 a 12', 2], ['13 o más', 1], ['Sin repeticiones', 1]]);
  assert.ok(filas.every((f) => f.b === 0));
});

// ─── Series por tiempo (DL-263) ────────────────────────────────────────────────────────────────

const por = (seconds, mas = {}) => ({ repetitions: { seconds }, ...mas });

test('una serie por tiempo dice cuánto dura, y no que le faltan las repeticiones', () => {
  assert.deepEqual(dicho(ej('plancha', veces(3, por(40)))), ['3 × 40 s', null]);
  assert.deepEqual(dicho(ej('plancha', veces(3, por(40)), { repetitionBasis: 'PER_SIDE' })), ['3 × 40 s por lado', null]);
  assert.deepEqual(dicho(ej('plancha', [por(60), por(40), por(40)])), ['3 series', '1 min/40 s/40 s']);
  assert.deepEqual(dicho(ej('plancha', [por(40), de(8, 12)])), ['2 series', 'cada serie, distinta']);
  const [e] = leerUna([ej('plancha', [por(40)])]).ejercicios;
  assert.deepEqual([e.series[0].repeticiones, e.series[0].tiempo, L.segundosDeLaSerie(e.series[0])], [null, 40, 40]);
});

test('en la planilla la columna se llama como lo que lleva, y en la sesión el tiempo suma lo que dura', () => {
  const plancha = ej('plancha', [por(90), por(150)], { restSeconds: 60 });
  const titulo = (s) => { const [c] = L.columnasDe(s); return [c.clave, c.titulo, c.corto]; };
  const sola = leerUna([plancha]);
  assert.deepEqual(titulo(sola), ['repeticiones', 'Tiempo', null]);
  assert.deepEqual(titulo(leerUna([plancha, BANCA])), ['repeticiones', 'Reps o tiempo', 'Cuánto']);
  assert.deepEqual(titulo(leerUna([BANCA])), ['repeticiones', 'Repeticiones', 'Reps']);
  assert.deepEqual(L.filasDeSeries(sola.ejercicios[0]).map((f) => deCorrido(f.repeticiones)), ['1:30 min', '2:30 min']);
  // Las aproximaciones van juntas: los minutos y los segundos de un tiempo no se separan.
  const antes = leerUna([ej('plancha', [por(90, { setKind: 'WARM_UP' }), por(150, { setKind: 'WARM_UP' })])]);
  assert.equal(deCorrido(L.filasDeSeries(antes.ejercicios[0])[0].repeticiones), '1:30 min y 2:30 min');
  assert.equal(sola.duracion.seriesSinRepeticiones, 0);
  assert.equal(L.enSuTiempo(sola).segundos, 90 + 60 + 150 + 60);
});

test('al comparar, las series por tiempo se cuentan aparte de las que no dicen nada', () => {
  const semana = plantilla(fase('Base', [sesion('A', [ej('plancha', [por(40), por(40), { repetitions: null }]), ej('banca', [de(5)])])])).semanas[0];
  const nada = plantilla(fase('Base', [])).semanas[0];
  assert.deepEqual(C.seriesPorRepeticiones(semana, nada).map((f) => [f.nombre, f.a]), [['Hasta 5', 1], ['Por tiempo', 2], ['Sin repeticiones', 1]]);
});

test('las series por movimiento salen del catálogo; lo que no está clasificado va en «Otros»', () => {
  const semana = plantilla(fase('Base', [sesion('A', [BANCA, ej('sentadilla', veces(4, de(8))), ej('perro', veces(2, de(8)))])])).semanas[0];
  const filas = C.seriesPorMovimiento(semana, semana, new Map([['banca', 'PUSH'], ['sentadilla', 'SQUAT']]));
  assert.deepEqual(filas.map((f) => [f.nombre, f.a]), [['Empuje', 3], ['Rodilla', 4], ['Otros', 2]]);
});

test('los ejercicios de las dos se separan en los de una, los de otra y los que comparten', () => {
  const semana = (...ids) => plantilla(fase('Base', [sesion('A', ids.map((id) => ej(id, [de(8)])))])).semanas[0];
  const nombres = (l) => l.map((e) => e.nombre);
  const r = C.ejerciciosDeLasDos(semana('banca', 'curl', 'banca'), semana('soga', 'curl'));
  assert.deepEqual([nombres(r.soloA), nombres(r.enLasDos), nombres(r.soloB)], [['Press de banca'], ['Curl'], ['Extensión con soga']]);
});

// ─── La lámina ────────────────────────────────────────────────────────────────────────────────

test('los 17 músculos tienen dónde colgar su rótulo, en cada figura en la que se ven, de varón y de mujer', () => {
  for (const anclas of [R.ANCLAS, R.ANCLAS_DE_MUJER]) for (const { zoneId } of ZONAS_MUSCULARES) for (const vista of vistasDeZona(zoneId)) assert.ok(anclas[vista][zoneId], `${zoneId}, ${vista}`);
});

test('en una sesión, cada ejercicio cuelga de uno solo de sus músculos y los otros lo nombran', () => {
  const rotulos = R.rotulosDeLaSesion(leerUna([BANCA, ej('sentadilla', veces(4, de(8)))]), ZONAS);
  const cuelgan = rotulos.flatMap((r) => r.ejercicios.map((e) => [e.nombre, r.zona]));
  assert.deepEqual(cuelgan.sort(), [['Press de banca', 'pectoral'], ['Sentadilla', 'cuadriceps']]);
  assert.deepEqual(rotulos.find((r) => r.zona === 'gluteos').tambien.map((e) => e.nombre), ['Sentadilla']);
  assert.ok(!rotulos.some((r) => r.zona === 'triceps'), 'los que acompañan no llevan rótulo');
});

const todosPrincipales = (...zonas) => zonas.map((zoneId) => ({ zoneId, role: 'PRIMARY' }));
const DE_VARIOS = new Map([
  ['remo', todosPrincipales('dorsal', 'trapecio', 'romboides')],
  ['jalon', todosPrincipales('dorsal', 'trapecio', 'romboides')],
  ['face', todosPrincipales('deltoides', 'romboides')],
  ['sentadilla', todosPrincipales('cuadriceps', 'gluteos')],
  ['prensa', todosPrincipales('cuadriceps', 'gluteos')],
  ['curl', todosPrincipales('biceps')],
  ['muerto', todosPrincipales('dorsal', 'isquios')],
  ['puente', todosPrincipales('gluteos', 'erectores')],
]);
const lazosDe = (...ids) => R.lazosDe(R.rotulosDeLaSesion(leerUna(ids.map((id) => ej(id, [de(8)]))), DE_VARIOS));

test('el mismo ejercicio en otro músculo se une con una línea: de su lado, un corchete; en la otra figura, un arco', () => {
  const { corchetes, arcos } = lazosDe('remo', 'sentadilla', 'prensa', 'curl');
  assert.deepEqual(
    corchetes.map((c) => [c.vista, c.musculos.map((m) => m.zona), c.ejercicios.map((e) => [e.ejercicio.nombre, e.casa.zona])]),
    [['POSTERIOR', ['trapecio', 'romboides'], [['Remo', 'dorsal']]]],
  );
  assert.deepEqual(arcos.map((a) => [a.musculos.map((m) => m.zona), a.ejercicios.map((e) => e.nombre)]), [[['cuadriceps', 'gluteos'], ['Sentadilla', 'Prensa']]], 'aunque los unan dos ejercicios, es uno solo');
});

test('los que trabajan los mismos músculos comparten el corchete, y el que abarca a otro va por afuera', () => {
  const carriles = (...ids) => lazosDe(...ids).corchetes.map((c) => [c.ejercicios.map((e) => e.ejercicio.nombre), c.carril]);
  assert.deepEqual(carriles('remo', 'face', 'jalon'), [[['Face pull'], 0], [['Remo', 'Jalón'], 1]]);
  assert.deepEqual(carriles('muerto', 'puente'), [[['Puente'], 0], [['Peso muerto'], 1]], 'aunque el largo venga antes');
  const semana = plantilla(fase('Base', [sesion('A', [ej('remo', [de(8)])])])).semanas[0];
  assert.deepEqual(R.lazosDe(R.rotulosDeLaSemana(semana, DE_VARIOS, () => '')), { corchetes: [], arcos: [] }, 'en la semana no cuelgan ejercicios');
});

test('un corchete llega a todas sus puntas, y mientras falte medir una no se dibuja', () => {
  const trazo = R.trazoDelCorchete([[300, 40], [280, 90], [310, 10]], 350);
  assert.ok(trazo.startsWith('M310.0 10.0H') && trazo.endsWith('M300.0 40.0H350.0') && trazo.includes('90.0H280.0'), trazo);
  assert.match(R.trazoDelCorchete([[-300, 40], [-280, 90]], -350), /^M-300\.0 40\.0H-343\.0Q-350\.0 /, 'del otro lado, dobla para el otro lado');
  assert.equal(R.trazoDelCorchete([[300, 40], [280, 90], null], 350), '');
  assert.equal(R.trazoDelCorchete([[300, 40]], 350), '');
});

test('en la semana, cada músculo dice cuántas series lleva y qué días', () => {
  const semana = plantilla(fase('Base', [sesion('A', [BANCA]), sesion('B', [ej('curl', veces(2, de(8)))]), sesion('C', [BANCA])])).semanas[0];
  const rotulos = R.rotulosDeLaSemana(semana, ZONAS, (series, dias) => `${series} en ${dias.join(' y ')}`);
  assert.equal(rotulos.find((r) => r.zona === 'pectoral').dice, '6 en 1 y 3');
  assert.equal(rotulos.find((r) => r.zona === 'biceps').dice, '2 en 2');
});

test('quiénes trabajan un músculo: primero los principales, y el que se repite, una vez y sumado', () => {
  const semana = plantilla(fase('Base', [sesion('A', [BANCA, ej('soga', veces(2, de(12)))]), sesion('B', [BANCA])])).semanas[0];
  assert.deepEqual(R.quienesTrabajan(semana.sesiones, ZONAS, 'triceps'), [{ nombre: 'Extensión con soga', series: 2, principal: true }, { nombre: 'Press de banca', series: 6, principal: false }]);
});

test('los rótulos no se tocan ni se salen, y el que tiene lugar no se mueve', () => {
  assert.deepEqual(R.acomodar([0, 100, 200], [20, 20, 20], 300), [0, 100, 200]);
  const apretados = R.acomodar([90, 92, 94], [30, 30, 30], 200);
  apretados.slice(1).forEach((y, i) => assert.ok(y - apretados[i] >= 30 - 1e-9));
  assert.ok(Math.abs(apretados[1] - 92) < 1e-9, 'se corren lo mismo para cada lado');
  const alFondo = R.acomodar([280, 290], [40, 40], 300);
  assert.deepEqual(alFondo, [220, 260]);
});

// ─── La lista ─────────────────────────────────────────────────────────────────────────────────

const enLista = (clave, mas = {}) => ({ clave, de: 'TUYA', nombre: clave, retirada: false, ...mas });
const LISTA = [enLista('t:1'), enLista('t:2', { retirada: true }), enLista('be:A', { de: 'BE' }), enLista('t:3')];
const claves = (l) => l.map((p) => p.clave);

test('se filtra por de quién es y por si está en uso, y las favoritas van primero', () => {
  const nada = new Set();
  assert.deepEqual(claves(F.lasQueSeVen(LISTA, 'en-uso', 'todas', nada)), ['t:1', 'be:A', 't:3']);
  assert.deepEqual(claves(F.lasQueSeVen(LISTA, 'en-uso', 'todas', new Set(['t:3']))), ['t:3', 't:1', 'be:A']);
  assert.deepEqual(claves(F.lasQueSeVen(LISTA, 'retiradas', 'tuyas', nada)), ['t:2']);
  assert.deepEqual(claves(F.lasQueSeVen(LISTA, 'cualquiera', 'be', nada)), ['be:A']);
  assert.deepEqual(claves(F.lasQueSeVen(LISTA, 'en-uso', 'favoritas', new Set(['t:2', 'be:A']))), ['be:A']);
});

test('los filtros van en la dirección: se pueden guardar, y uno que no existe no rompe nada', () => {
  assert.equal(F.hrefDeLaLista('/x', 'todas', 'en-uso'), '/x');
  assert.equal(F.hrefDeLaLista('/x', 'be', 'retiradas'), '/x?de=be&ver=retiradas');
  assert.equal(F.unoDe(F.DE_QUIEN, 'be'), 'be');
  assert.equal(F.unoDe(F.DE_QUIEN, 'cualquier cosa'), 'todas');
  assert.equal(F.unoDe(F.EN_QUE_ESTADO, null), 'en-uso');
});

test('de lo guardado en el navegador solo se toma lo que tiene la forma de una favorita', () => {
  assert.deepEqual(favoritasGuardadas('["t:abc-1","be:BE-TORSO","c:9","x:1","t:<b>",4,null]'), ['t:abc-1', 'be:BE-TORSO', 'c:9']);
  for (const roto of ['', '{', '{"t:1":true}', 'null']) assert.deepEqual(favoritasGuardadas(roto), []);
  assert.equal(favoritasGuardadas(JSON.stringify(veces(500, 't:1'))).length, 200);
});

// ─── Una lista con el teclado ─────────────────────────────────────────────────────────────────

const VACIO = { texto: '', en: 0 };
const PERSONAS = ['Ángela', 'Bruno', 'Berta', 'Beatriz', 'Carla'];
const va = (tecla, desde, escrito = VACIO, ahora = 10_000) => aQueOpcionVa(tecla, PERSONAS, desde, escrito, ahora);

test('las flechas no dan la vuelta, e Inicio y Fin van a las puntas', () => {
  assert.deepEqual([va('ArrowDown', 0).a, va('ArrowDown', 4).a, va('ArrowUp', 0).a, va('Home', 3).a, va('End', 0).a, va('PageDown', 1).a, va('PageUp', 3).a], [1, 4, 0, 0, 4, 4, 0]);
  assert.equal(aQueOpcionVa('ArrowDown', [], 0, VACIO, 0), null);
  assert.equal(va('Tab', 2), null, 'las demás teclas hacen lo suyo');
});

test('al escribir va a la que empieza así, sin pedir tildes; la misma letra pasa por todas', () => {
  assert.equal(va('a', 2).a, 0);
  const b = va('b', 0);
  assert.equal(PERSONAS[b.a], 'Bruno');
  assert.equal(PERSONAS[va('e', b.a, b.escrito, 10_300).a], 'Berta', '«be» seguido es un comienzo');
  const otra = va('b', b.a, b.escrito, 10_300);
  assert.equal(PERSONAS[otra.a], 'Berta', '«b» y «b» pasa a la siguiente');
  assert.equal(PERSONAS[va('c', b.a, b.escrito, 12_000).a], 'Carla', 'después de una pausa se empieza de nuevo');
  assert.equal(va('z', 3).a, 3, 'si ninguna empieza así, se queda');
});

// ─── El estante ───────────────────────────────────────────────────────────────────────────────

const respiro = () => new Promise((r) => setImmediate(r));
/** Una lectura que termina cuando se le dice, y cuenta cuántas veces se la pidió. */
function lectura() {
  const pedidas = [];
  return { leer: (clave) => () => new Promise((resolver) => pedidas.push({ clave, resolver })), pedidas, cuales: () => pedidas.map((p) => p.clave) };
}
const lista = (valor) => ({ tipo: 'lista', valor });
const falla = (motivo) => ({ tipo: 'falla', motivo });

test('lo que ya está no se pide otra vez, y dos que piden lo mismo esperan la misma lectura', async () => {
  const estante = crearEstante(3);
  const { leer, pedidas } = lectura();
  estante.pedir('a', leer('a'));
  estante.pedir('a', leer('a'));
  assert.equal(pedidas.length, 1);
  assert.equal(estante.ver('a').tipo, 'cargando');
  pedidas[0].resolver(lista(1));
  await respiro();
  assert.deepEqual(estante.ver('a'), lista(1));
  estante.pedir('a', leer('a'));
  assert.equal(pedidas.length, 1);
  estante.pedir('a', leer('a'), 'de-nuevo');
  assert.equal(pedidas.length, 2);
  assert.deepEqual(estante.ver('a'), lista(1), 'mientras se vuelve a leer, sigue a la vista');
});

test('lo que se pide de cero no se muestra viejo ni un instante, aunque ya se estuviera leyendo', async () => {
  const estante = crearEstante(2);
  const { leer, pedidas } = lectura();
  estante.pedir('a', leer('a'));
  pedidas[0].resolver(lista('el plan de ayer'));
  await respiro();
  estante.pedir('a', leer('a'), 'de-nuevo');
  estante.pedir('a', leer('a'), 'de-cero');
  assert.equal(estante.ver('a').tipo, 'cargando');
  assert.equal(pedidas.length, 2, 'esperan la misma lectura');
  pedidas[1].resolver(falla('sin conexión'));
  await respiro();
  assert.deepEqual(estante.ver('a'), falla('sin conexión'), 'si no se pudo, se dice: no vuelve el de ayer');
});

test('si al volver a leer dice que ya no está, lo que se tenía deja de valer', async () => {
  const estante = crearEstante(1, (motivo) => motivo === 'NO_ESTA');
  const { leer, pedidas } = lectura();
  estante.pedir('a', leer('a'));
  pedidas[0].resolver(lista(1));
  await respiro();
  estante.pedir('a', leer('a'), 'de-nuevo');
  pedidas[1].resolver(falla('NO_ESTA'));
  await respiro();
  assert.deepEqual(estante.ver('a'), falla('NO_ESTA'));
});

test('se piden de a pocas, en el orden en que se pidieron', async () => {
  const estante = crearEstante(2);
  const { leer, pedidas, cuales } = lectura();
  for (const c of ['a', 'b', 'c', 'd']) estante.pedir(c, leer(c));
  assert.deepEqual(cuales(), ['a', 'b']);
  pedidas[1].resolver(lista(2));
  await respiro();
  assert.deepEqual(cuales(), ['a', 'b', 'c']);
  pedidas[0].resolver(lista(1));
  pedidas[2].resolver(lista(3));
  await respiro();
  assert.deepEqual(cuales(), ['a', 'b', 'c', 'd']);
});

test('una falla se puede volver a pedir, y si falla releer algo, queda lo que había y dice que es de antes', async () => {
  const estante = crearEstante(2);
  const { leer, pedidas } = lectura();
  estante.pedir('a', leer('a'));
  pedidas[0].resolver(falla('sin conexión'));
  await respiro();
  assert.deepEqual(estante.ver('a'), falla('sin conexión'));
  estante.pedir('a', leer('a'));
  pedidas[1].resolver(lista(1));
  await respiro();
  estante.pedir('a', leer('a'), 'de-nuevo');
  pedidas[2].resolver(falla('sin conexión'));
  await respiro();
  assert.deepEqual(estante.ver('a'), { ...lista(1), sinActualizar: 'sin conexión' });
  estante.retocar('a', () => 2);
  assert.deepEqual(estante.ver('a'), { ...lista(2), sinActualizar: 'sin conexión' }, 'sumarle algo no la pone al día');
  estante.pedir('a', leer('a'), 'de-nuevo');
  pedidas[3].resolver(lista(3));
  await respiro();
  assert.deepEqual(estante.ver('a'), lista(3));
});

test('después de olvidar, una respuesta que llega tarde no vuelve a llenar nada', async () => {
  const estante = crearEstante(1);
  const { leer, pedidas, cuales } = lectura();
  estante.pedir('a', leer('a'));
  estante.pedir('b', leer('b'));
  estante.olvidar();
  pedidas[0].resolver(lista('de la cuenta anterior'));
  await respiro();
  assert.equal(estante.ver('a'), undefined);
  assert.deepEqual(cuales(), ['a'], 'ni se pide lo que esperaba su turno');
  estante.pedir('c', leer('c'));
  assert.deepEqual(cuales(), ['a', 'c'], 'y lo nuevo no espera a lo viejo');
});

test('lo que devolvió un cambio no lo pisa una lectura anterior', async () => {
  const estante = crearEstante(1);
  const { leer, pedidas } = lectura();
  let avisos = 0;
  const dejarDeMirar = estante.suscribir(() => (avisos += 1));
  estante.pedir('a', leer('a'));
  estante.paraDejar()('a', 'el nombre nuevo');
  pedidas[0].resolver(lista('el nombre viejo'));
  await respiro();
  assert.deepEqual(estante.ver('a'), lista('el nombre nuevo'));
  assert.ok(avisos >= 2 && estante.vuelta() === avisos);
  dejarDeMirar();
  estante.olvidar();
  assert.ok(estante.vuelta() > avisos);
});

test('un cambio que empezó antes de cerrar la sesión no deja nada en la que sigue', () => {
  const estante = crearEstante(1);
  const dejar = estante.paraDejar();
  estante.olvidar();
  dejar('a', 'de la cuenta anterior');
  assert.equal(estante.ver('a'), undefined);
  estante.paraDejar()('a', 'de esta');
  assert.deepEqual(estante.ver('a'), lista('de esta'));
});

test('si se perdió la sesión, no queda nada esperando', async () => {
  const estante = crearEstante(1);
  const { leer, pedidas } = lectura();
  estante.pedir('a', leer('a'));
  pedidas[0].resolver(null);
  await respiro();
  assert.equal(estante.ver('a'), undefined);
});

test('lo que se pide casi junto viaja junto, en lotes, y lo que no vino es «no está»', async () => {
  const pedidos = [];
  let mandar = () => undefined;
  const estante = crearEstantePorLotes(2, (hacer) => (mandar = hacer));
  const leer = async (claves) => {
    pedidos.push(claves);
    return lista(new Map(claves.filter((c) => c !== 'b').map((c) => [c, c.toUpperCase()])));
  };
  estante.pedir(['a', 'b'], leer);
  estante.pedir(['b', 'c'], leer);
  assert.deepEqual(pedidos, []);
  mandar();
  await respiro();
  assert.deepEqual(pedidos, [['a', 'b'], ['c']]);
  assert.deepEqual([estante.ver('a'), estante.ver('b'), estante.ver('c')], [lista('A'), lista(null), lista('C')]);
  estante.pedir(['a', 'b', 'c'], leer);
  assert.equal(pedidos.length, 2, 'lo que no está tampoco se pide otra vez');
});

// ─── Las reglas de toda la versión nueva ──────────────────────────────────────────────────────

const RAIZ = new URL('../src/app/nuevo/', import.meta.url);
const FUENTES = readdirSync(RAIZ, { recursive: true, encoding: 'utf8' })
  .map((a) => a.replaceAll('\\', '/'))
  .filter((a) => /\.tsx?$/.test(a))
  .map((archivo) => ({ archivo, codigo: readFileSync(new URL(archivo, RAIZ), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1') }));

/** Todas las hojas de estilo: la de siempre (`nuevo.css`) y la de cada parte, que va al lado de su página. */
const HOJAS = readdirSync(RAIZ, { recursive: true, encoding: 'utf8' })
  .map((a) => a.replaceAll('\\', '/'))
  .filter((a) => a.endsWith('.css'))
  .map((archivo) => ({ archivo, css: readFileSync(new URL(archivo, RAIZ), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));

test('nada del sistema operativo a la vista: ni sus listas, ni sus carteles, ni sus ventanas', () => {
  for (const { archivo, codigo } of FUENTES) assert.doesNotMatch(codigo, /\stitle=|<select\b|<abbr\b|<datalist\b|\b(?:alert|confirm|prompt)\(/, archivo);
});

test('el «?» dice qué abre con su nombre para el lector de pantalla, y no con el cartel del navegador', () => {
  for (const { archivo, codigo } of FUENTES) {
    for (const [abre] of codigo.matchAll(/<ExplicacionAPedido\b[^>]*>/g)) assert.match(abre, /\sconCartel=\{false\}/, archivo);
    assert.doesNotMatch(codigo, /<EncabezadoConAyuda\b/, `${archivo}: su «?» trae el cartel`);
  }
});

test('lo que se puede tocar se ve sin pasar por encima: con borde, y nada aparece recién con el puntero', () => {
  const css = readFileSync(new URL('nuevo.css', RAIZ), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const reglaDe = (selector) => css.split('}').map((r) => r.split('{')).find(([s]) => s.trim() === selector)?.[1] ?? '';
  for (const selector of ['.be-rotulo > button::before', '.be-plato', '.be-personas button', '.be-alimentos--para-elegir > li > button']) assert.match(reglaDe(selector), /border: 1px solid var\(--be-borde-tocable\)/, selector);
  assert.ok(reglaDe('.be-ejercicio__quitar.be-redondo') && !/opacity/.test(reglaDe('.be-ejercicio__quitar.be-redondo')), '«Quitar» está siempre');
});

test('en la lámina, las líneas salen del borde del rótulo: su medida es la misma en el dibujo y en el estilo', () => {
  const css = readFileSync(new URL('nuevo.css', RAIZ), 'utf8');
  const enElDibujo = /const BORDE = ([\d.]+);/.exec(readFileSync(new URL('plantillas/lamina.tsx', RAIZ), 'utf8'))?.[1];
  const enElEstilo = [...css.matchAll(/calc\(100% - var\(--letra, 100%\) - ([\d.]+)rem\)/g)].map((m) => m[1]);
  assert.ok(enElDibujo && enElEstilo.length === 2, 'el de cada lado');
  assert.deepEqual([...new Set(enElEstilo)], [enElDibujo]);
});

test('una ventana con algo escrito tiene «Cancelar», que pregunta igual que la cruz, y nadie cierra por otro lado', () => {
  const conAlgo = FUENTES.filter((f) => /\ssinGuardar=/.test(f.codigo) && !f.archivo.endsWith('ventana.tsx'));
  assert.ok(conAlgo.length >= 4, 'nueva, copia, nombre y la de comidas');
  for (const { archivo, codigo } of conAlgo) {
    assert.match(codigo, /<Cancelar \/>/, archivo);
    assert.doesNotMatch(codigo, /onClick=\{(?:alCerrar|\(\) => alCerrar\(\))\}/, `${archivo}: un botón que cierra sin preguntar`);
  }
});

test('«Seguir editando» no guarda: la pregunta y las acciones de una ventana no comparten botones', () => {
  // Sin una `key` distinta, React reusa el botón: en medio del clic pasa a ser el de guardar, y el navegador manda el formulario.
  const { codigo } = FUENTES.find((f) => f.archivo === 'piezas/ventana.tsx');
  const pies = [...codigo.matchAll(/<div ([^>]*)className="be-ventana__pie/g)].map(([, antes]) => /key="(\w+)"/.exec(antes)?.[1]);
  assert.equal(pies.length, 2);
  assert.ok(pies.every(Boolean) && pies[0] !== pies[1], JSON.stringify(pies));
});

test('con la pregunta a la vista, insistir no pierde nada: solo cierra «Cerrar sin guardar»', () => {
  const ventana = FUENTES.find((f) => f.archivo === 'piezas/ventana.tsx').codigo;
  const pedirCerrar = /const pedirCerrar = \(\) => \{([\s\S]*?)\n  \};/.exec(ventana)[1];
  assert.match(pedirCerrar, /if \(preguntando\) return seguirAca\(\);\s*if \(sinGuardar !== null\) return setPregunta\(true\);\s*alCerrar\(\);/, 'en ese orden');
  // Las salidas por descuido pasan todas por ahí: Escape, afuera, «atrás» y la cruz, que mientras pregunta se apaga.
  assert.match(ventana, /onCancel=\{\(e\) => \{\s*(?:\/\/.*\s*)?if \(e\.target !== e\.currentTarget\) return;\s*e\.preventDefault\(\);\s*pedirCerrar\(\);/);
  assert.match(ventana, /useTocarAfuera\(pedirCerrar, /);
  assert.match(ventana, /useAtras\(enLaDireccion \? null : pedirCerrar\)/);
  assert.match(ventana, /deUnToque\(pedirCerrar\)\} disabled=\{enviando \|\| preguntando\}/);
  assert.equal(ventana.match(/deUnToque\(alCerrar\)/g).length, 1, 'y cierra una sola');
});

test('un doble clic vale por uno: el segundo toque no cierra la ventana que abrió el primero, ni contesta su pregunta', () => {
  let veces = 0;
  const tocar = deUnToque(() => (veces += 1));
  for (const detail of [1, 2, 3]) tocar({ detail });
  assert.equal(veces, 1);
  tocar({ detail: 0 });
  assert.equal(veces, 2, 'con el teclado también se puede');
  const { codigo } = FUENTES.find((f) => f.archivo === 'piezas/ventana.tsx');
  assert.equal([...codigo.matchAll(/onClick=\{deUnToque\(/g)].length, 5, 'la cruz, «Cancelar», «Listo» y las dos respuestas');
  assert.doesNotMatch(codigo, /onClick=\{(?!deUnToque\()/);
  assert.match(codigo, /if \(e\.key === 'Escape' && e\.repeat\) e\.preventDefault\(\);/, 'una tecla apretada no contesta la pregunta');
  assert.match(readFileSync(new URL('../src/components/tocar-afuera.ts', import.meta.url), 'utf8'), /if \(afuera && activo && !esElSegundoToque\(e\)\) alTocarAfuera\(\);/);
});

test('mientras se manda algo, el botón que se tocó no se apaga: el foco se queda donde estaba', () => {
  for (const { archivo, codigo } of FUENTES) assert.doesNotMatch(codigo, /type="submit"[^>]*\sdisabled=\{(?:guardando|cambiando|creando|editor\.abriendo)/, archivo);
});

test('el foco no se pierde cuando algo de la página se va con él: lo cuida el marco, en la hoja de todas las pantallas', () => {
  const marco = FUENTES.find((f) => f.archivo === 'marco/marco.tsx').codigo;
  assert.match(marco, /useNoPerderElFoco\(hoja\);/);
  assert.match(marco, /<main ref=\{hoja\} id="contenido"[^>]*>\s*\{children\}\s*<\/main>/);
  assert.deepEqual(FUENTES.filter((f) => /useNoPerderElFoco\(/.test(f.codigo)).map((f) => f.archivo).sort(), ['marco/marco.tsx', 'marco/usar-no-perder-el-foco.ts'], 'una sola vez: dos se pelearían por el foco');
});

test('la tapa por la que se entró se reconoce a la vuelta: cada una dice que lo es y tiene su enlace', () => {
  for (const archivo of ['plantillas/tapa.tsx', 'plantillas/comidas/tapa.tsx']) {
    const { codigo } = FUENTES.find((f) => f.archivo === archivo);
    assert.match(codigo, /<li [^>]*\sdata-tapa>/, archivo);
    assert.match(codigo, /className="be-tapa__enlace"/, archivo);
  }
});

test('el editor se abre desde la página: si se corta la red, cerrar la ventana y volver a tocar es el mismo intento', () => {
  const quienes = FUENTES.filter((f) => /=\s*useAbrirElEditor\(/.test(f.codigo)).map((f) => f.archivo);
  assert.deepEqual(quienes.sort(), ['plantillas/acciones.tsx', 'plantillas/lista.tsx']);
});

test('cada clase que se usa tiene su estilo, y ningún estilo quedó sin uso', () => {
  const css = HOJAS.map((h) => h.css).join('\n');
  const conEstilo = new Set([...css.matchAll(/\.(be-[a-z0-9_-]+)/g)].map((m) => m[1]));
  // Con qué nombre se guarda algo en el navegador no es una clase.
  const pantallas = FUENTES.filter((f) => f.archivo.endsWith('.tsx')).map((f) => f.codigo.replace(/const CLAVE_\w+ = '[^']*';/g, ''));
  const queDice = (que) => [...new Set(pantallas.flatMap((codigo) => [...codigo.matchAll(que)].map((m) => m[1])))];
  const usadas = new Set(queDice(/(?<![\w/-])(be-[a-z0-9]+(?:(?:__|--|-)[a-z0-9]+)*)/g));
  // «be-ventana--${ancho}»: la variante se elige al usarla.
  const conVariante = queDice(/(?<![\w/-])(be-[a-z0-9_-]+--)\$\{/g);
  assert.deepEqual([...conEstilo].filter((c) => !usadas.has(c) && !conVariante.some((v) => c.startsWith(v))), [], 'estilos sin uso');
  assert.deepEqual([...usadas].filter((c) => !conEstilo.has(c)), [], 'clases sin estilo');
});

test('cada parte tiene su hoja de estilo: la importa ella, no escribe colores y no toca las clases de las demás', () => {
  const bloqueDe = (c) => /^be-[a-z0-9]+/.exec(c)[0];
  const deLaBase = new Set([...HOJAS.find((h) => h.archivo === 'nuevo.css').css.matchAll(/\.(be-[a-z0-9_-]+)/g)].map((m) => bloqueDe(m[1])));
  const deQuien = new Map();
  for (const { archivo, css } of HOJAS) {
    if (archivo === 'nuevo.css') continue;
    const [, carpeta, nombre] = /^(.*\/)([^/]+)$/.exec(archivo);
    assert.ok(FUENTES.some((f) => f.archivo.startsWith(carpeta) && f.codigo.includes(`import './${nombre}';`)), `${archivo}: nadie la importa al lado`);
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, `${archivo}: los colores van en tokens.css`);
    // Lo que define una hoja: la primera clase de cada selector. Lo de la base se puede acomodar adentro de lo propio, no cambiar suelto.
    for (const [, selectores] of css.matchAll(/(?:^|[{};])\s*([^{};@]*\.be-[^{};@]*)\{/g)) {
      for (const s of selectores.split(',')) {
        const primera = /\.(be-[a-z0-9_-]+)/.exec(s)?.[1];
        if (!primera) continue;
        const bloque = bloqueDe(primera);
        assert.ok(!deLaBase.has(bloque), `${archivo}: «${s.trim()}» es de nuevo.css`);
        if (!deQuien.has(bloque)) deQuien.set(bloque, archivo);
        assert.equal(deQuien.get(bloque), archivo, `«${bloque}» está en dos hojas`);
      }
    }
  }
});
