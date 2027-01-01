/**
 * General, en la ficha nueva (`app/nuevo/personas/ficha/general`): qué fechas y qué bandas dice la dirección, las cuentas de los dibujos,
 * qué se lee de cada banda en esas fechas y en un día, y los hechos de la frase, del riel, de lo abierto y de lo último.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const DOMINIO = ${JSON.stringify(pathToFileURL(resolve(aqui, '../../../packages/domain/dist/index.js')).href)};
      export async function resolve(s, c, n) {
        if (s === '@be/domain') return { url: DOMINIO, shortCircuit: true };
        try {
          return await n(s, c);
        } catch (e) {
          if (s.startsWith('.') && !s.endsWith('.ts')) return n(s + '.ts', c);
          throw e;
        }
      }`),
);
const G = '../src/app/nuevo/personas/ficha/general';
const { bandasQueSeVen, claveDe, conUnaMas, elPrimerDia, conLaQueEstaba, elQueSeVe, enLaBandaDelArea, hrefDeLaMirada, lasDeSiempre, leerMirada, movida, muestraDe, paraLaDireccion, rangoDe, sinLaDe, sinUnLugar } = await import(`${G}/mirada.ts`);
const { altoDe, diaEn, ejeDe, elMasLibre, enX, enY, marcasDelTiempo, moverElDia, sinPisarse } = await import(`${G}/escala.ts`);
const { juntarLoComido, mediaDeCadaDia, objetivoDe, objetivosEn, resumenDe, semanasDe } = await import(`${G}/nutricion.ts`);
const entrenamiento = await import(`${G}/entrenamiento.ts`);
const { cambioDe, cambioEnPalabras, loQueMasSeMovio, medidasDelCuerpo, pesoEnPartes, tomasDe } = await import(`${G}/antropometria.ts`);
const hechos = await import(`${G}/hechos.ts`);
const leer = await import(`${G}/leer.ts`);
const { elLugarQueSigue, lugarDe, losQueLoTrabajan } = await import(`${G}/lugar.ts`);
const { buscarQueSumar, comoSeDibuja, conQueSeEmpieza, loQueSePuedeSumar } = await import(`${G}/que-sumar.ts`);
const { deSuBalanza, elPesoQueVale, juntarLoCargado, loQueEscribio, renglonesDeLoCargado } = await import(`${G}/registro.ts`);

const HOY = '2026-12-25'; // viernes
const UN_ID = '11111111-1111-4111-8111-111111111111';
const params = (texto) => new URLSearchParams(texto);
const sinEspacioDuro = (t) => t.replaceAll('\u00a0', ' ');

describe('General: qué se mira va en la dirección', () => {
  it('sin nada, son las doce semanas enteras de antes y la que va, con una banda por área', () => {
    const m = leerMirada(params(`id=${UN_ID}`));
    assert.deepEqual(rangoDe(m.periodo, HOY), { desde: '2026-09-28', hasta: HOY });
    assert.equal(m.bandas, null);
    assert.deepEqual(bandasQueSeVen(m.bandas, ['nutricion', 'antropometria']).map(claveDe), ['n.kcal', 'a.kilos']);
  });
  it('lo que se eligió vuelve igual', () => {
    const m = { id: UN_ID, periodo: { tipo: 'fechas', desde: '2026-07-01', hasta: '2026-09-30' }, bandas: [muestraDe('n.macros'), muestraDe(`e.rir.${UN_ID}`), muestraDe('e.m.cuadriceps'), muestraDe('a.m.perimetro-cintura')], dia: '2026-08-02' };
    assert.deepEqual(leerMirada(params(hrefDeLaMirada(m).split('?')[1])), m);
  });
  it('lo que no se entiende se ignora: la página abre igual', () => {
    const m = leerMirada(params(`id=${UN_ID}&sem=99&desde=2026-13-40&hasta=x&bandas=n.kcal,zzz,e.m.cola,a.m.<b>,e.carga.a.b&dia=ayer`));
    assert.deepEqual(m.periodo, { tipo: 'semanas', semanas: 12 });
    assert.deepEqual(m.bandas.map(claveDe), ['n.kcal']);
    assert.equal(m.dia, null);
  });
  it('unas fechas dadas vuelta, que no llegaron o de hace mucho, se acomodan', () => {
    assert.deepEqual(leerMirada(params('desde=2026-09-30&hasta=2026-07-01')).periodo, { tipo: 'semanas', semanas: 12 });
    assert.equal(rangoDe({ tipo: 'fechas', desde: '2026-12-01', hasta: '2027-03-01' }, HOY).hasta, HOY);
    assert.equal(rangoDe({ tipo: 'fechas', desde: '2001-01-01', hasta: HOY }, HOY).desde, elPrimerDia(HOY));
    assert.deepEqual(rangoDe({ tipo: 'fechas', desde: '2027-02-01', hasta: '2027-03-01' }, HOY), rangoDe({ tipo: 'semanas', semanas: 12 }, HOY));
    assert.deepEqual(elQueSeVe({ tipo: 'fechas', desde: '2024-02-01', hasta: '2024-03-01' }, HOY), { tipo: 'semanas', semanas: 12 }, 'y el botón que queda puesto es el de lo que se ve');
    assert.equal(elQueSeVe({ tipo: 'fechas', desde: '2026-02-01', hasta: '2027-03-01' }, HOY).tipo, 'fechas');
  });
  it('las bandas de un área que no se ve no van; si no queda ninguna, las de siempre', () => {
    assert.deepEqual(bandasQueSeVen([muestraDe('n.kcal'), muestraDe('e.todos')], ['entrenamiento']).map(claveDe), ['e.todos']);
    assert.deepEqual(bandasQueSeVen([muestraDe('n.kcal')], ['entrenamiento']).map(claveDe), ['e.carga']);
  });
  it('tocar un músculo lleva a él la primera banda de su área, y las demás quedan', () => {
    const otras = enLaBandaDelArea(lasDeSiempre(['nutricion', 'entrenamiento', 'antropometria']), muestraDe('e.m.gluteos'));
    assert.deepEqual(otras.map(claveDe), ['n.kcal', 'e.m.gluteos', 'a.kilos']);
  });
  it('con varias de un área, cambia la que ya mira algo así, o la que se dice', () => {
    const ahora = ['e.rir', 'e.m.gluteos', 'a.m.peso', 'a.m.perimetro-cintura'].map(muestraDe);
    const lleva = (a, de) => enLaBandaDelArea(ahora, muestraDe(a), de && muestraDe(de)).map(claveDe);
    assert.deepEqual(lleva('e.m.dorsal'), ['e.rir', 'e.m.dorsal', 'a.m.peso', 'a.m.perimetro-cintura']);
    assert.deepEqual(lleva('a.m.perimetro-cintura'), ahora.map(claveDe), 'ya se ve: no cambia ninguna');
    assert.deepEqual(lleva('a.kilos', 'a.m.perimetro-cintura'), ['e.rir', 'e.m.gluteos', 'a.m.peso', 'a.kilos'], 'se deja de mirar esa, no la primera');
    assert.deepEqual(lleva('e.rir', 'e.m.gluteos'), ['e.rir', 'a.m.peso', 'a.m.perimetro-cintura'], 'si otra ya lo muestra, no quedan dos iguales');
    assert.deepEqual(lleva('n.kcal'), ['n.kcal', ...ahora.map(claveDe)], 'sin ninguna de esa área, se suma');
  });
  it('una que se suma va después de las de su área, y no pasan de seis', () => {
    const suma = (ahora, nueva) => conUnaMas(ahora.map(muestraDe), muestraDe(nueva)).map(claveDe);
    assert.deepEqual(suma(['n.kcal', 'e.carga', 'a.kilos'], 'e.rir'), ['n.kcal', 'e.carga', 'e.rir', 'a.kilos']);
    assert.deepEqual(suma(['e.carga', 'a.kilos'], 'n.macros'), ['n.macros', 'e.carga', 'a.kilos']);
    assert.deepEqual(suma(['a.kilos', 'n.kcal'], 'e.rir'), ['a.kilos', 'n.kcal', 'e.rir'], 'si las ordenó de otra manera, su orden queda');
    const seis = ['n.kcal', 'n.macros', 'e.carga', 'e.rir', 'e.reps', 'a.kilos'];
    assert.deepEqual(suma(seis, 'a.pliegues'), seis);
  });
  it('se mueven de a un lugar, y la última que queda no se quita', () => {
    const tres = ['n.kcal', 'e.carga', 'a.kilos'].map(muestraDe);
    assert.deepEqual(movida(tres, 2, -1).map(claveDe), ['n.kcal', 'a.kilos', 'e.carga']);
    assert.deepEqual(movida(tres, 0, 1).map(claveDe), ['e.carga', 'n.kcal', 'a.kilos']);
    assert.deepEqual(movida(tres, 0, -1).map(claveDe), tres.map(claveDe));
    assert.deepEqual(movida(tres, 2, 1).map(claveDe), tres.map(claveDe));
    assert.deepEqual(sinLaDe(tres, 1).map(claveDe), ['n.kcal', 'a.kilos']);
    assert.deepEqual(sinLaDe([tres[0]], 0).map(claveDe), ['n.kcal']);
    // Deshacer repone esa, y lo que se cambió después queda.
    const despues = [...sinLaDe(tres, 1), muestraDe('n.macros')];
    assert.deepEqual(conLaQueEstaba(despues, tres[1], 1).map(claveDe), ['n.kcal', claveDe(tres[1]), 'a.kilos', 'n.macros']);
    assert.deepEqual(conLaQueEstaba(tres, tres[1], 1), tres, 'si ya volvió, no va dos veces');
  });
  it('las de siempre no ensucian la dirección', () => {
    const areas = ['nutricion', 'entrenamiento', 'antropometria'];
    assert.equal(paraLaDireccion(lasDeSiempre(areas), areas), null);
    assert.equal(paraLaDireccion([muestraDe('n.kcal')], areas).length, 1);
    assert.equal(paraLaDireccion([muestraDe('n.kcal')], ['nutricion']), null);
  });
});

describe('General: las cuentas de los dibujos', () => {
  const rango = { desde: '2026-12-01', hasta: HOY };
  it('el puntero cae en el día que está debajo, sin pasarse de lo que ya pasó', () => {
    const e = ejeDe(rango, HOY, 580, true);
    assert.equal(e.fin, '2026-12-29');
    for (const d of ['2026-12-01', '2026-12-14', HOY]) assert.equal(diaEn(e, enX(e, d)), d);
    assert.equal(diaEn(e, 579), HOY);
    assert.equal(diaEn(e, -20), rango.desde);
  });
  it('en unas fechas que terminaron no va nada después', () => assert.equal(ejeDe({ desde: '2026-07-01', hasta: '2026-07-31' }, HOY, 500, true).fin, '2026-07-31'));
  it('con el teclado se empieza por una punta y no se sale', () => {
    assert.equal(moverElDia(rango, null, -1), HOY);
    assert.equal(moverElDia(rango, null, 1), rango.desde);
    assert.equal(moverElDia(rango, HOY, 7), HOY);
    assert.equal(moverElDia(rango, '2026-12-10', -7), '2026-12-03');
  });
  it('las marcas no se pisan entre ellas ni pisan a hoy, y de lejos son los meses', () => {
    const cerca = ejeDe({ desde: '2026-09-28', hasta: HOY }, HOY, 560, true);
    const marcas = marcasDelTiempo(cerca, HOY, 12);
    for (const [i, m] of marcas.entries()) if (i > 0) assert.ok(enX(cerca, m.dia) - enX(cerca, marcas[i - 1].dia) > 55, m.texto);
    assert.ok(enX(cerca, HOY) - enX(cerca, marcas.at(-1).dia) > 55);
    const lejos = marcasDelTiempo(ejeDe({ desde: '2025-12-26', hasta: HOY }, HOY, 560, true), HOY, 12);
    assert.ok(lejos.every((m) => /^[a-z]+( 2026)?$/.test(m.texto)), JSON.stringify(lejos));
  });
  it('un valor solo va al medio, y con columnas se arranca en cero', () => {
    const uno = altoDe([50], 0, 100);
    assert.equal(enY(uno, 50), 50);
    const barras = altoDe([4, 8], 0, 100, true);
    assert.equal(enY(barras, 0), 100);
  });
  it('un cambio mínimo se dibuja chico, y uno grande usa todo el alto', () => {
    const casiIgual = altoDe([63.6, 63.5, 63.5], 0, 100);
    const cae = enY(casiIgual, 63.5) - enY(casiIgual, 63.6);
    assert.ok(cae > 0 && cae < 6, `100 g no pueden ocupar ${cae} de 100`);
    const grande = altoDe([70, 63.5], 0, 100);
    assert.ok(enY(grande, 63.5) - enY(grande, 70) > 80);
  });
  it('un número va donde tapa menos, y si empatan, en el primer lugar', () => {
    const caja = (x1, y1) => ({ x1, x2: x1 + 10, y1, y2: y1 + 10 });
    const [a, b, c] = [caja(0, 0), caja(20, 0), caja(40, 0)];
    assert.equal(elMasLibre([a, b, c], [{ caja: caja(5, 5), pesa: 1 }]), b);
    assert.equal(elMasLibre([a, b], [{ caja: caja(5, 5), pesa: 1 }, { caja: caja(22, 2), pesa: 3 }]), a);
    assert.equal(elMasLibre([a, b], []), a);
    assert.equal(elMasLibre([], []), null);
  });
  it('los rótulos que se pisan se separan sin salirse', () => {
    const [a, b, c] = sinPisarse([95, 96, 20], 14, 10, 100);
    assert.ok(Math.abs(a - b) >= 14 && b <= 100 && c === 20);
  });
});

const punto = (date, value, mas = {}) => ({ date, value, quality: 'COMPLETE', partialBucket: false, missing: [], coverage: null, ...mas });
const proyeccion = (points, objectiveSteps = [], planVersions = []) => ({ recorded: { points }, prescribed: { objectiveSteps }, planVersions });
const LA_SEMANA = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];

describe('General: lo que comió', () => {
  const pasos = [
    { objectiveVersionId: 'o1', from: '2026-06-01', to: '2026-12-16', amount: { value: 2000 } },
    { objectiveVersionId: 'o2', from: '2026-12-16', to: null, amount: { value: 1800 } },
  ];
  const lo = juntarLoComido([proyeccion([], [{ ...pasos[0], from: '2026-06-01' }]), null, proyeccion([...LA_SEMANA.map((d, i) => punto(d, 1900 + i * 10)), punto(HOY, 300, { quality: 'PARTIAL', partialBucket: true })], pasos)]);
  it('hoy no entra en la media: sigue en curso', () => {
    const r = resumenDe(lo, { desde: '2026-12-14', hasta: HOY }, HOY);
    assert.deepEqual(r, { media: 1920, enteros: 5, conRegistro: 5, dias: 11 });
  });
  it('antes del primer plan no se esperaba nada: esos días no se cuentan, salvo que haya anotado algo', () => {
    const plan = { planVersionId: 'p1', from: '2026-12-15', to: null, activatedAt: '2026-12-15T12:00:00.000Z' };
    const nuevo = juntarLoComido([proyeccion([punto('2026-12-10', 1800), punto('2026-12-16', 1900)], [], [plan])]);
    assert.deepEqual([resumenDe(nuevo, { desde: '2026-06-01', hasta: HOY }, HOY)].map((x) => [x.conRegistro, x.dias]), [[2, 11]]);
    assert.equal(resumenDe(nuevo, { desde: '2026-12-01', hasta: '2026-12-09' }, HOY).dias, 0);
  });
  it('la media de cada día de la semana: sin subtotales, sin hoy, y con cuántos días', () => {
    const varios = juntarLoComido([proyeccion([punto('2026-12-14', 1800), punto('2026-12-21', 2000), punto('2026-12-15', 900, { quality: 'PARTIAL', missing: [{ reason: 'COMIDA_DEL_PLAN_SIN_REGISTRO', count: 1 }] }), punto(HOY, 1500)])]);
    const [lunes, martes, ...otros] = mediaDeCadaDia(varios, { desde: '2026-12-01', hasta: HOY }, HOY);
    assert.deepEqual(lunes, { media: 1900, dias: 2 });
    assert.deepEqual(martes, { media: null, dias: 0 });
    assert.ok(otros.every((d) => d.dias === 0));
  });
  it('con menos de cuatro días no hay media, y se dice', () => {
    const pocas = juntarLoComido([proyeccion(LA_SEMANA.slice(0, 3).map((d) => punto(d, 1900)))]);
    assert.equal(semanasDe(pocas, 'kcal', { desde: '2026-12-14', hasta: '2026-12-20' }, HOY)[0].valor, null);
    const l = leer.leerLoComido(pocas, 'kcal', { desde: '2026-12-14', hasta: '2026-12-20' }, HOY, null);
    assert.equal(l.cifra, 'Sin media');
    assert.equal(l.nota, 'hacen falta 4 días completos; registró 3 de 7');
  });
  it('el día en que cambió el objetivo rige el nuevo, y los tramos no se pisan', () => {
    assert.equal(objetivoDe(lo, '2026-12-15'), 2000);
    assert.equal(objetivoDe(lo, '2026-12-16'), 1800);
    assert.deepEqual(objetivosEn(lo, { desde: '2026-12-01', hasta: HOY }).map((o) => [o.desde, o.hasta, o.valor]), [
      ['2026-12-01', '2026-12-16', 2000],
      ['2026-12-16', HOY, 1800],
    ]);
  });
  it('un subtotal dice qué falta y no entra en la media', () => {
    const conUno = juntarLoComido([proyeccion([punto('2026-12-14', 900, { quality: 'PARTIAL', missing: [{ reason: 'COMIDA_DEL_PLAN_SIN_REGISTRO', count: 1 }] })])]);
    assert.equal(leer.leerLoComido(conUno, 'kcal', { desde: '2026-12-14', hasta: HOY }, HOY, '2026-12-14').nota, 'subtotal: 1 comida del plan sin registro');
    assert.equal(resumenDe(conUno, { desde: '2026-12-14', hasta: HOY }, HOY).enteros, 0);
  });
  it('si lo único registrado es de hoy, no dice que no hay', () => {
    const deHoy = juntarLoComido([proyeccion([punto(HOY, 300, { quality: 'PARTIAL', partialBucket: true })])]);
    assert.equal(leer.leerLoComido(deHoy, 'kcal', { desde: '2026-12-14', hasta: HOY }, HOY, null).cifra, 'Solo hoy');
    assert.equal(leer.leerLoComido(deHoy, 'kcal', { desde: '2026-11-14', hasta: '2026-12-10' }, HOY, null).cifra, 'Sin comidas');
  });
  it('de lo que no se pudo leer no dice que no haya; un número leído se dice, pero no de cuántos días es', () => {
    const nada = leer.leerLoComido(lo, 'kcal', { desde: '2026-12-01', hasta: HOY }, HOY, '2026-12-20');
    assert.deepEqual([leer.siSeLeyo(nada, true, false).cifra, leer.siSeLeyo(nada, true, true).cifra, leer.siSeLeyo(nada, false, false).cifra], ['Sin leer', 'Leyendo…', 'Sin comidas']);
    const media = leer.leerLoComido(lo, 'kcal', { desde: '2026-12-14', hasta: HOY }, HOY, null);
    assert.deepEqual(leer.siSeLeyo(media, true, false), { ...media, nota: 'solo de lo que se pudo leer' });
    assert.equal(leer.siSeLeyo(media, false, false), media);
    const faltan = [{ desde: '2026-10-01', hasta: '2026-12-10' }];
    assert.deepEqual([leer.sinLeerEn(faltan, { desde: '2026-12-10', hasta: HOY }), leer.sinLeerEn(faltan, { desde: '2026-12-11', hasta: HOY })], [true, false]);
  });
  it('un día sin comidas lo dice con palabras, nunca con un cero', () => {
    const l = leer.leerLoComido(lo, 'kcal', { desde: '2026-12-01', hasta: HOY }, HOY, '2026-12-20');
    assert.deepEqual([l.cifra, l.esNumero], ['Sin comidas', false]);
    assert.equal(leer.leerLoComido(lo, 'kcal', { desde: '2026-12-01', hasta: HOY }, HOY, HOY).nota, 'hoy, hasta ahora; objetivo 1.800');
  });
});

const serie = (setIndex, valor, completedRepetitions, rir = null, unit = 'kg') => ({ setIndex, recordedAs: null, fieldOrigins: null, load: valor === null ? null : { value: valor, unit }, completedRepetitions, rir, restSeconds: null });
const indicada = (setIndex, repetitions) => ({ setIndex, type: 'EFFECTIVE', repetitions, load: null, restSeconds: null });
const ejecucion = (date, ejercicios, condicion = 'COMPLETED', label = 'Día 1') => ({
  executionId: `x-${date}-${label}`,
  date,
  effectiveView: { kind: 'ORIGINAL' },
  rectification: null,
  original: { sessionCondition: condicion, exercises: ejercicios.map((e, i) => ({ prescriptionId: `p${i}`, performedExerciseVersionId: `v-${e.id}`, performedExerciseName: e.nombre, substituted: false, sets: e.sets })) },
  plannedSession: { label, prescriptions: ejercicios.map((e, i) => ({ prescriptionId: `p${i}`, exerciseId: e.id, exerciseVersionId: `v-${e.id}`, intensity: { criterion: 'RIR', target: { value: 2 } }, professionalParameters: e.parametros ?? [], sets: e.indicadas ?? [] })) },
});
const sentadilla = (carga, reps = 8) => ({ id: 'sent', nombre: 'Sentadilla', sets: [serie(1, carga, reps, 2), serie(2, carga, reps, 1)], indicadas: [indicada(1, { min: 6, max: 10 }), indicada(2, { min: 6, max: 10 }), indicada(3, { min: 6, max: 10 })] });
const plancha = { id: 'plan', nombre: 'Plancha', sets: [serie(1, null, 12)], indicadas: [indicada(1, { value: 12 })] };

describe('General: lo que entrenó', () => {
  const { ejerciciosDe, sesionesDe } = entrenamiento;
  const zonas = new Map([
    ['sent', [{ zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }]],
    ['plan', [{ zoneId: 'recto-abdominal', role: 'PRIMARY' }]],
  ]);
  const sesiones = sesionesDe([ejecucion('2026-12-07', [sentadilla(50), plancha]), ejecucion('2026-12-14', [sentadilla(52.5)]), ejecucion('2026-12-16', [], 'NOT_COMPLETED', 'Día 2')]);
  const rango = { desde: '2026-12-07', hasta: HOY };
  const sinPlan = () => null;
  const trabajo = (q) => leer.elTrabajo(sesiones, rango, q, zonas, sinPlan);
  it('primero, los que llevan carga', () => assert.deepEqual(ejerciciosDe(sesiones).map((e) => [e.nombre, e.sesiones]), [['Sentadilla', 2], ['Plancha', 1]]));
  it('la carga dice la última, de dónde venía y en cuántas sesiones', () => {
    const q = { que: 'carga', ejercicio: 'sent' };
    const l = leer.leerElTrabajo(q, trabajo(q), zonas, null);
    assert.equal(leer.dicha(l), '52,5 kg, la última vez; empezó en 50 kg; en 2 sesiones');
    assert.match(leer.leerElTrabajo(q, trabajo(q), zonas, '2026-12-14').nota, /^Día 1; la de más carga, 52,5 kg × 8, RIR 2; 2 series$/);
  });
  it('una sesión que no se hizo se dice, y no cuenta como hecha', () => {
    const q = { que: 'todos' };
    assert.equal(leer.dicha(leer.leerElTrabajo(q, trabajo(q), zonas, '2026-12-16')), 'Día 2, no la realizó');
    assert.equal(leer.dicha(leer.leerElTrabajo(q, trabajo(q), zonas, null)), '5 series, 7 indicadas; en 2 sesiones');
    assert.equal(leer.dicha(leer.leerElTrabajo(q, trabajo(q), zonas, '2026-12-20')), 'Sin sesión, ese día no registró ninguna');
  });
  it('con dos sesiones en un día, se dice cuál no hizo', () => {
    const dos = sesionesDe([ejecucion('2026-12-16', [sentadilla(50)]), ejecucion('2026-12-16', [], 'NOT_COMPLETED', 'Día 2')]);
    const q = { que: 'todos' };
    const l = leer.leerElTrabajo(q, leer.elTrabajo(dos, rango, q, zonas, sinPlan), zonas, '2026-12-16');
    assert.match(leer.dicha(l), /Día 1 \(Día 2, sin realizar\)/);
    const ninguna = sesionesDe([ejecucion('2026-12-16', [], 'NOT_COMPLETED'), ejecucion('2026-12-16', [], 'NOT_COMPLETED', 'Día 2')]);
    assert.equal(leer.dicha(leer.leerElTrabajo(q, leer.elTrabajo(ninguna, rango, q, zonas, sinPlan), zonas, '2026-12-16')), 'Día 1 y Día 2, no las realizó');
  });
  it('lo que contó con palabras, lo que cambió y lo que hizo por tiempo llegan', () => {
    const e = ejecucion('2026-12-16', [
      { id: 'cam', nombre: 'Caminata', sets: [], parametros: [{ label: 'Duración', value: 15, unit: 'min' }] },
      { id: 'remo', nombre: 'Remo con mancuerna', sets: [serie(1, 20, 10)], indicadas: [indicada(1, { min: 8, max: 10 }), indicada(2, { min: 8, max: 10 })] },
      { id: 'pla', nombre: 'Plancha', sets: [{ ...serie(1, null, null), durationSeconds: 35 }], indicadas: [indicada(1, null)] },
    ]);
    e.original.exercises[0].executionSummary = { description: ' 15 min ' };
    Object.assign(e.original.exercises[1], { substituted: true, prescribedExerciseName: 'Remo con barra' });
    const [s] = sesionesDe([e]);
    assert.deepEqual(s.ejercicios.map((x) => [x.contado, x.enLugarDe]), [['15 min', null], [null, 'Remo con barra'], [null, null]]);
    assert.deepEqual([s.ejercicios[1].delPlan.series, s.ejercicios[1].delPlan.reps], [2, { min: 8, max: 10 }]);
    assert.equal(s.ejercicios[2].series[0].segundos, 35);
    assert.equal(entrenamiento.laConto(s), true);
  });
  it('una plancha indicada por tiempo dice cuánto dura cada serie (DL-263)', () => {
    const con = (...segundos) => sesionesDe([ejecucion('2026-12-16', [{ id: 'pla', nombre: 'Plancha', sets: [{ ...serie(1, null, null), durationSeconds: 40 }], indicadas: segundos.map((s, i) => indicada(i + 1, { seconds: s })) }])])[0].ejercicios[0];
    const { delPlan, series } = con(40, 40, 40);
    assert.deepEqual([delPlan.series, delPlan.reps, delPlan.segundos], [3, null, 40]);
    assert.equal(series[0].repsIndicadas, null);
    assert.equal(con(40, 60).delPlan.segundos, null, 'si no son iguales no se dice una como si fueran todas');
  });
  it('de un ejercicio que contó con palabras no se cuentan series indicadas sin hacer', () => {
    const e = ejecucion('2026-12-16', [{ ...sentadilla(50), sets: [] }]);
    const cuenta = (x) => leer.dicha(leer.leerElTrabajo({ que: 'todos' }, leer.elTrabajo(sesionesDe([x]), rango, { que: 'todos' }, zonas, sinPlan), zonas, '2026-12-16'));
    assert.match(cuenta(e), /sin series anotadas/);
    e.original.exercises[0].executionSummary = { description: '3 × 8' };
    assert.match(cuenta(e), /la contó con palabras, sin series/);
  });
  it('en un músculo que acompaña, cada serie vale media', () => {
    const q = { que: 'musculo', zona: 'gluteos' };
    assert.equal(leer.leerElTrabajo(q, trabajo(q), zonas, null).cifra, '1');
    assert.equal(leer.leerElTrabajo(q, trabajo(q), zonas, null).nota, 'promedio de 2 semanas con sesiones');
  });
  it('las repeticiones quedan adentro o afuera de lo indicado, sin calificar', () => {
    const q = { que: 'reps', ejercicio: 'sent' };
    const t = trabajo(q);
    assert.deepEqual(t.dibujo.puntos.map((p) => entrenamiento.dondeQuedo(p)), ['adentro', 'adentro', 'adentro', 'adentro']);
    assert.equal(leer.dicha(leer.leerElTrabajo(q, t, zonas, null)), '8 repeticiones, indicado, 6 a 10; 4 series');
  });
  it('de lo previsto que ya pasó, va al pie solo lo que no tiene registro', () => {
    const previstas = [{ date: '2026-12-14', resolvedBy: { executionId: 'x' } }, { date: '2026-12-18', resolvedBy: null }, { date: HOY, resolvedBy: null }];
    assert.deepEqual(leer.alPie(sesiones, previstas, rango, HOY).filter((p) => p.como === 'sin-registro'), [{ dia: '2026-12-18', como: 'sin-registro' }]);
  });
  it('las series que indica el plan para un músculo son las del plan de esa fecha', () => {
    const indica = leer.indicadasPorSemana([{ planVersions: [{ planVersionId: 'v1', label: 'v1', from: '2026-06-01', to: '2026-11-01', activatedAt: '' }, { planVersionId: 'v2', label: 'v2', from: '2026-11-01', to: null, activatedAt: '' }], setsByZone: { prescribed: { planVersionId: 'v2', zones: [{ zoneId: 'cuadriceps', sets: 12 }] } } }]);
    assert.equal(indica('2026-12-01', 'cuadriceps'), 12);
    assert.equal(indica('2026-12-01', 'gemelos'), 0);
    assert.equal(indica('2026-07-01', 'cuadriceps'), null);
  });
});

const observacion = (metricCode, unidad, valores) => ({
  metricCode,
  comparability: { groups: [{ comparabilityGroup: 'g', protocolVersionId: 'p', methodVersionId: 'm', unit: unidad }] },
  series: valores.map(([dia, value, grupo = 'g'], i) => ({ sourceId: `${metricCode}-${dia}`, sourceEvaluationId: `t-${dia}`, occurredAt: `${dia}T15:00:00.000Z`, recordedAt: `${dia}T15:00:00.000Z`, value, unit: unidad, dataClass: 'MEASURED', comparabilityGroup: grupo, correctionState: 'NONE', orden: i })),
});
const respuesta = (metrics) => ({ timeZone: 'America/Argentina/Buenos_Aires', period: { timeZone: 'America/Argentina/Buenos_Aires' }, metrics, partialView: false });

describe('General: sus tomas', () => {
  const tomas = tomasDe([
    respuesta([
      observacion('peso', 'kg', [['2026-10-18', 63.6], ['2026-12-11', 62.4]]),
      observacion('masa-grasa-durnin-womersley', 'kg', [['2026-10-18', 19], ['2026-12-11', 18.4]]),
      observacion('masa-muscular-cuatro-componentes', 'kg', [['2026-10-18', 22.8], ['2026-12-11', 22.6]]),
      observacion('perimetro-cintura', 'cm', [['2026-10-18', 80], ['2026-12-11', 74]]),
      observacion('perimetro-cadera', 'cm', [['2026-10-18', 98], ['2026-12-11', 98]]),
    ]),
  ]);
  it('el resto es lo que queda del peso', () => {
    const p = pesoEnPartes(tomas);
    assert.deepEqual(p.tomas.map((t) => Number(t.resto.toFixed(1))), [21.8, 21.4]);
    assert.equal(p.musculo, 'masa-muscular-cuatro-componentes');
  });
  it('sin con qué separar el peso, no se separa', () => assert.equal(pesoEnPartes(tomasDe([respuesta([observacion('peso', 'kg', [['2026-10-18', 63.6]])])])), null));
  it('el cambio va de la primera comparable a la última', () => {
    assert.equal(cambioDe(tomas, 'perimetro-cintura').cambio, -6);
    assert.equal(cambioEnPalabras(-6), '−6');
    assert.equal(cambioEnPalabras(0.04), 'igual');
    assert.equal(cambioDe(tomas.slice(1), 'peso'), null);
  });
  it('al costado del cuerpo van las de la última toma hasta ese día', () => {
    assert.deepEqual(medidasDelCuerpo(tomas, '2026-11-01', '2026-09-28').map((m) => [m.nombre, m.valor.valor, m.cambio]), [['Cintura', 80, null], ['Cadera', 98, null]]);
    assert.equal(medidasDelCuerpo(tomas, HOY, '2026-09-28')[0].cambio.cambio, -6);
    assert.equal(medidasDelCuerpo(tomas, HOY, '2026-12-01')[0].cambio, null, 'con una sola en esas fechas no hay cambio que decir');
    assert.deepEqual(medidasDelCuerpo(tomas, '2026-01-01', '2026-01-01'), []);
  });
  it('lo que más se movió es en proporción, y lo que quedó igual no va', () => assert.deepEqual(loQueMasSeMovio(tomas, { desde: '2026-09-28', hasta: HOY }, 5).map((m) => m.codigo), ['perimetro-cintura', 'peso']));
  it('en un día vale la última hasta ahí', () => {
    assert.equal(leer.leerUnaMedida(tomas, 'perimetro-cintura', HOY, '2026-12-01').lectura.cifra, '80');
    assert.equal(leer.leerUnaMedida(tomas, 'perimetro-cintura', HOY, '2026-10-01').lectura.cifra, 'Sin toma');
  });
});

describe('General: un lugar del cuerpo', () => {
  const zonas = new Map([
    ['sent', [{ zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }]],
    ['plan', [{ zoneId: 'recto-abdominal', role: 'PRIMARY' }]],
  ]);
  const de = (...claves) => claves.map(muestraDe);
  it('un músculo trae lo que se mide ahí, de lo que alguna toma tiene', () => {
    assert.deepEqual(lugarDe('m.cuadriceps', new Set(['perimetro-muslo', 'peso'])), { nombre: 'Cuádriceps', musculos: ['cuadriceps'], medidas: ['perimetro-muslo'] });
    assert.deepEqual(lugarDe('m.gluteos', new Set()).medidas, []);
  });
  it('una medida trae los músculos de ese lugar; el peso no es de ninguno', () => {
    const cintura = lugarDe('a.perimetro-cintura', new Set(['perimetro-cintura', 'pliegue-abdominal']));
    assert.equal(cintura.nombre, 'Cintura');
    assert.deepEqual(cintura.musculos, ['recto-abdominal', 'oblicuos', 'erectores']);
    assert.deepEqual(cintura.medidas, ['perimetro-cintura', 'pliegue-abdominal']);
    assert.equal(lugarDe('a.peso', new Set(['peso'])), null);
  });
  it('queda abierto el último que se tocó, y un ejercicio de ese músculo no lo cierra', () => {
    const [nada, gluteos, conCintura] = [de('n.kcal', 'e.carga', 'a.kilos'), de('n.kcal', 'e.m.gluteos', 'a.kilos'), de('n.kcal', 'e.m.gluteos', 'a.m.perimetro-cintura')];
    assert.equal(elLugarQueSigue(null, nada, gluteos, zonas), 'm.gluteos');
    assert.equal(elLugarQueSigue('m.gluteos', gluteos, conCintura, zonas), 'a.perimetro-cintura');
    assert.equal(elLugarQueSigue('a.perimetro-cintura', conCintura, gluteos, zonas), 'm.gluteos', 'se soltó la medida: vuelve al músculo');
    assert.equal(elLugarQueSigue('m.gluteos', gluteos, de('n.kcal', 'e.carga.sent', 'a.kilos'), zonas), 'm.gluteos');
    assert.equal(elLugarQueSigue('m.gluteos', gluteos, de('n.kcal', 'e.carga.plan', 'a.kilos'), zonas), null);
    assert.equal(elLugarQueSigue(null, nada, de('n.kcal', 'e.carga', 'a.m.peso'), zonas), null);
  });
  it('soltarlo devuelve la banda a todo lo de su área, y lo demás no se toca', () => {
    const suelta = (bandas, lugar) => sinUnLugar(de(...bandas), lugar).map(claveDe);
    const cadera = { musculos: ['gluteos'], medidas: ['perimetro-cadera'] };
    assert.deepEqual(suelta(['n.macros', 'e.m.gluteos', 'a.m.perimetro-cadera', 'e.rir'], cadera), ['n.macros', 'e.todos', 'a.kilos', 'e.rir']);
    assert.deepEqual(suelta(['e.m.gluteos', 'e.m.dorsal', 'a.m.perimetro-cintura'], cadera), ['e.todos', 'e.m.dorsal', 'a.m.perimetro-cintura'], 'las de otro lugar quedan');
    assert.deepEqual(suelta(['e.todos', 'e.m.gluteos', 'a.kilos'], cadera), ['e.todos', 'a.kilos'], 'si otra ya muestra todo, no quedan dos iguales');
  });
  it('uno que se cerró no se vuelve a abrir porque otra banda siga mirando otro', () => {
    assert.equal(elLugarQueSigue(null, de('e.m.gluteos', 'e.m.dorsal'), de('e.todos', 'e.m.dorsal'), zonas), null);
    assert.equal(elLugarQueSigue(null, de('e.todos', 'e.m.dorsal'), de('e.m.gluteos', 'e.m.dorsal'), zonas), 'm.gluteos', 'uno nuevo sí');
  });
  it('de los ejercicios va primero el que más lo trabaja; el que acompaña pesa la mitad, pero sus series son las que hizo', () => {
    const hipThrust = { id: 'hip', nombre: 'Hip thrust', sets: [serie(1, 60, 8), serie(2, 60, 8)] };
    const con = new Map([...zonas, ['hip', [{ zoneId: 'gluteos', role: 'PRIMARY' }]]]);
    const sesiones = entrenamiento.sesionesDe([ejecucion('2026-12-07', [sentadilla(50), hipThrust, plancha]), ejecucion('2026-12-09', [sentadilla(50)], 'NOT_COMPLETED', 'Día 2')]);
    assert.deepEqual(losQueLoTrabajan(sesiones, con, ['gluteos'], 5), [{ id: 'hip', nombre: 'Hip thrust', series: 2 }, { id: 'sent', nombre: 'Sentadilla', series: 2 }]);
  });
});

describe('General: qué se puede sumar', () => {
  const rango = { desde: '2026-12-01', hasta: HOY };
  const zonas = new Map([['sent', [{ zoneId: 'cuadriceps', role: 'PRIMARY' }]]]);
  const datos = {
    areas: ['nutricion', 'entrenamiento', 'antropometria'],
    rango,
    comido: juntarLoComido([proyeccion(LA_SEMANA.map((d) => punto(d, 1800)))]),
    sesiones: entrenamiento.sesionesDe([ejecucion('2026-10-05', [plancha]), ejecucion('2026-12-08', [sentadilla(60)]), ejecucion('2026-12-15', [sentadilla(62.5)])]),
    tomas: tomasDe([respuesta([observacion('perimetro-cintura', 'cm', [['2026-10-12', 78], ['2026-12-10', 76]])])]),
    zonas,
    bandas: ['n.kcal', 'e.carga.sent'].map(muestraDe),
  };
  const grupos = loQueSePuedeSumar(datos);
  const renglon = (nombre) => grupos.flatMap((g) => g.hay).find((r) => r.nombre === nombre);
  it('lo que tiene, con cuánto hay en esas fechas', () => {
    assert.deepEqual(grupos.map((g) => g.titulo), ['Lo que come', 'Ejercicios', 'Series de un músculo', 'Lo que se mide']);
    assert.equal(renglon('Calorías').detalle, '5 días registrados');
    assert.equal(renglon('Sentadilla').detalle, '2 sesiones');
    assert.equal(renglon('Plancha').detalle, 'ninguna sesión en estas fechas', 'lo que hizo antes también se ofrece');
    assert.equal(grupos.at(-1).hay[0].detalle, '1 toma');
  });
  it('de un ejercicio que ya se mira se ofrece otra cosa; lo que está igual se dice', () => {
    assert.equal(renglon('Calorías').esta, true);
    assert.deepEqual([claveDe(renglon('Sentadilla').muestra), renglon('Sentadilla').esta], ['e.reps.sent', false]);
    assert.equal(claveDe(conQueSeEmpieza(grupos, datos.bandas)), 'e.reps.plan', 'se abre en uno que todavía no se mira');
  });
  it('se busca sin tildes, y por el grupo', () => {
    const nombres = (texto) => buscarQueSumar(grupos, texto).flatMap((g) => g.hay.map((r) => r.nombre));
    assert.deepEqual(nombres('calorias'), ['Calorías']);
    assert.ok(nombres('musculo').includes('Glúteos'));
    assert.deepEqual(nombres('zzz'), []);
  });
  it('un área que no se ve, o de la que no hay nada, no se ofrece', () => {
    assert.deepEqual(loQueSePuedeSumar({ ...datos, areas: ['nutricion'] }).map((g) => g.clave), ['nutricion']);
    assert.deepEqual(loQueSePuedeSumar({ ...datos, tomas: [], zonas: new Map() }).map((g) => g.clave), ['nutricion', 'ejercicios']);
  });
  it('de lejos no se habla de los días, que no se dibujan', () => {
    assert.match(comoSeDibuja(muestraDe('n.kcal'), false), /Cada punto es un día/);
    assert.doesNotMatch(comoSeDibuja(muestraDe('n.kcal'), true), /un día/);
  });
});

const { ContenidoDelEnfoqueSchema } = await import('@be/domain');
const { bandasDe, contenidoDe, nombreDeLaBanda, sonLasMismas, vistasDeBe } = await import(`${G}/vistas.ts`);
describe('General: las vistas guardadas', () => {
  const E1 = '11111111-2222-4333-8444-555555555555';
  const E2 = '21111111-2222-4333-8444-555555555555';
  const E3 = '31111111-2222-4333-8444-555555555555';
  const llamado = (id) => ({ [E1]: 'Hip thrust con barra', [E2]: 'Sentadilla' })[id] ?? null;
  const todas = ['n.kcal', 'n.macros', 'n.proteinas', 'n.grasas', 'n.carbohidratos', 'e.carga', 'e.rm', 'e.reps', 'e.rir', 'e.series', ...['carga', 'rm', 'reps', 'rir', 'series'].map((q) => `e.${q}.${E1}`), 'e.todos', 'e.m.gluteos', 'a.kilos', 'a.porcentaje', 'a.pliegues', 'a.m.perimetro-cintura', 'a.m.peso'];
  it('cada banda, guardada y vuelta a abrir, es la misma; y el contrato la acepta', () => {
    for (const clave of todas) {
      const contenido = contenidoDe([muestraDe(clave)], llamado);
      assert.ok(ContenidoDelEnfoqueSchema.safeParse(contenido).success, clave);
      assert.deepEqual(bandasDe(contenido, []), { bandas: [muestraDe(clave)], sePierden: 0 }, clave);
    }
  });
  it('seis juntas quedan en su orden, sin repetir', () => {
    const seis = ['a.m.peso', 'n.kcal', 'e.todos', 'e.m.gluteos', 'a.kilos', 'n.proteinas'].map(muestraDe);
    assert.deepEqual(bandasDe(contenidoDe([...seis, seis[0]], llamado), []).bandas, seis);
  });
  it('lo que guarda la versión anterior se abre: el segundo que más hace, un cruce, y lo que acá no tiene banda se cuenta', () => {
    const g = (chartId, exercise = null, bodyMetric = null) => ({ kind: 'SUGGESTED', chartId, exercise, bodyMetric });
    const contenido = { schemaVersion: 1, charts: [g('entrenamiento.fuerza-estimada', { kind: 'MOST_RECORDED', rank: 2 }), g('cruce.energia-y-peso'), g('nutricion.macros-por-kilo'), g('antropometria.desde-el-inicio', null, 'antropometria.perimetro-cintura')] };
    assert.ok(ContenidoDelEnfoqueSchema.safeParse(contenido).success);
    const { bandas, sePierden } = bandasDe(contenido, [E1, E2, E3]);
    assert.deepEqual(bandas.map(claveDe), [`e.rm.${E2}`, 'n.kcal', 'a.m.peso', 'a.m.perimetro-cintura']);
    // Guardar encima perdería tres: «el segundo que más hace» quedaría en uno fijo, el cruce en dos bandas, y el que no tiene banda.
    assert.equal(sePierden, 3);
  });
  it('un gráfico con varias series da una banda por serie, y nunca más de seis', () => {
    const serie = (metricId, exerciseKey = null) => ({ metricId, exerciseKey, setIndex: null, unit: null });
    const grafico = { kind: 'CUSTOM', title: 'x', mode: 'OVERLAY', series: [serie('nutricion.energia'), serie('nutricion.fibra'), serie('entrenamiento.carga', `e:${E1}`), serie('registro-diario.pasos')] };
    assert.deepEqual(bandasDe({ schemaVersion: 1, charts: [grafico] }, []).bandas.map(claveDe), ['n.kcal', `e.carga.${E1}`]);
    const conUna = (mas) => bandasDe({ schemaVersion: 1, charts: [{ ...grafico, series: [{ ...serie('entrenamiento.carga', `e:${E1}`), ...mas }] }] }, []).sePierden;
    assert.deepEqual([conUna({}), conUna({ setIndex: 2 }), conUna({ unit: 'lb' })], [0, 1, 1], 'la segunda serie, o en libras, acá no se ve');
    const muchos = ['proteinas', 'carbohidratos', 'grasas', 'energia'].map((m) => serie(`nutricion.${m}`));
    const medidas = ['peso', 'talla', 'perimetro-cintura', 'perimetro-cadera'].map((m) => serie(`antropometria.${m}`));
    assert.equal(bandasDe({ schemaVersion: 1, charts: [{ ...grafico, series: muchos }, { ...grafico, series: medidas }] }, []).bandas.length, 6);
    const sueltas = [...muchos, ...medidas].map((s) => ({ ...grafico, series: [s] }));
    assert.equal(bandasDe({ schemaVersion: 1, charts: sueltas }, []).sePierden, 2, 'las que no entran también se perderían');
  });
  it('cómo se llama cada una', () => {
    assert.equal(nombreDeLaBanda(muestraDe(`e.rm.${E1}`), llamado), 'Hip thrust con barra: 1RM estimado');
    assert.equal(nombreDeLaBanda(muestraDe('e.carga'), llamado), 'El ejercicio que más hace: carga');
    assert.equal(nombreDeLaBanda(muestraDe(`e.reps.${E3}`), llamado), 'Un ejercicio: repeticiones');
    assert.equal(nombreDeLaBanda(muestraDe('e.m.gluteos'), llamado), 'Series de glúteos');
    assert.equal(nombreDeLaBanda(muestraDe('n.grasas'), llamado), 'Grasas');
  });
  it('las de BE salen de lo que se ve y de lo que hay', () => {
    const suyos = [E1, E2, E3].map((id) => ({ id, conCarga: id !== E3 }));
    const de = (cambio) => vistasDeBe({ areas: ['nutricion', 'entrenamiento', 'antropometria'], suyos, medidas: ['peso', 'perimetro-cintura'], ...cambio });
    assert.deepEqual(de({}).map((v) => v.clave), ['principales', 'peso-y-cintura', 'proteinas-y-carga']);
    assert.deepEqual(de({})[0].bandas.map(claveDe), [`e.carga.${E1}`, `e.carga.${E2}`], 'sin carga no hay carga que mirar');
    assert.deepEqual(de({ areas: ['nutricion'] }), [], 'con una sola banda no es una vista');
    assert.deepEqual(de({ medidas: [], suyos: [] }), []);
    assert.ok(sonLasMismas(de({})[1].bandas, ['n.kcal', 'a.m.peso', 'a.m.perimetro-cintura'].map(muestraDe)));
  });
  it('con una vista propia al abrir: sin nada en la dirección va esa, y la de siempre se escribe', () => {
    const areas = ['nutricion', 'entrenamiento'];
    const deEntrada = ['n.proteinas', 'e.todos'].map(muestraDe);
    assert.deepEqual(bandasQueSeVen(null, areas, deEntrada), deEntrada);
    assert.equal(paraLaDireccion(deEntrada, areas, deEntrada), null);
    assert.deepEqual(paraLaDireccion(lasDeSiempre(areas), areas, deEntrada).map(claveDe), ['n.kcal', 'e.carga']);
  });
});

const { adentroDe, enQueUnidad, entreDos, graficoParaLaRevision, loQueSePuedeLlevar, paraEsaRevision } = await import(`${G}/tramo.ts`);
const { problemasDelInforme, serieDisponible } = await import('@be/domain');
describe('General: un tramo para la revisión', () => {
  const E1 = '11111111-2222-4333-8444-555555555555';
  const E2 = '21111111-2222-4333-8444-555555555555';
  const de = { elDeSiempre: E1, unidadDe: () => 'kg', comoSeLlama: (id) => ({ [E1]: 'Hip thrust', [E2]: 'Sentadilla' })[id] ?? null, pliegues: 'suma-6-pliegues' };
  const llevar = (claves, lugar = 0, hasta = lugar) => loQueSePuedeLlevar(claves.map(muestraDe), [lugar, hasta], de);
  it('se marca de cualquiera de las dos puntas, y uno que se sale de las fechas no cuenta', () => {
    assert.deepEqual(entreDos('2026-12-09', '2026-12-02'), { desde: '2026-12-02', hasta: '2026-12-09' });
    const fechas = { desde: '2026-12-01', hasta: '2026-12-25' };
    assert.ok(adentroDe({ desde: '2026-12-01', hasta: '2026-12-25' }, fechas));
    assert.ok(!adentroDe({ desde: '2026-11-30', hasta: '2026-12-05' }, fechas));
  });
  it('cada gráfico que se lleva lo acepta BE en la revisión de su área', () => {
    const claves = ['n.kcal', 'n.macros', 'n.proteinas', 'n.grasas', 'n.carbohidratos', 'e.carga', 'e.rm', 'e.reps', 'e.rir', 'e.series', `e.rm.${E2}`, 'a.kilos', 'a.porcentaje', 'a.pliegues', 'a.m.perimetro-cintura', 'a.m.peso'];
    for (const clave of claves) {
      const suyo = graficoParaLaRevision(muestraDe(clave), de);
      assert.ok(suyo, clave);
      const area = clave.startsWith('e') ? 'TRAINING' : 'NUTRITION';
      const informe = { findings: [{ title: 'Algo', explanation: 'x', evidence: { kind: 'CHARTS', charts: [suyo.grafico], period: { start: '2026-12-02', end: '2026-12-09' } }, signals: [{ kind: 'RANGE', start: '2026-12-02', end: '2026-12-09', label: null }] }], recap: null };
      const problemas = problemasDelInforme(informe, 'BORRADOR', { area, serieConocida: (id) => serieDisponible(id) !== null }).filter((p) => !p.path.includes('recap'));
      assert.deepEqual(problemas, [], clave);
    }
  });
  it('lo que la revisión no dibuja se dice, y no se lleva otra cosa en su lugar', () => {
    const { van, noVan } = llevar(['e.todos', 'e.m.gluteos', 'n.kcal'], 0);
    assert.deepEqual(van.map((x) => x.nombre), ['Calorías']);
    assert.deepEqual(noVan, ['Series por semana', 'Series de glúteos']);
    assert.ok(!van[0].esEse, 'el de la banda donde se marcó no se puede llevar');
  });
  it('dos bandas del mismo gráfico van una sola vez, y sigue siendo el de la que se marcó', () => {
    const { van } = llevar(['e.carga', `e.rir.${E1}`, 'a.kilos', 'a.m.peso'], 1);
    assert.deepEqual(van.map((x) => [x.nombre, x.esEse]), [['Hip thrust: carga, repeticiones y RIR', true], ['Peso', false]]);
  });
  it('de una banda a otra van las dos y la del medio', () => {
    const { van } = llevar(['n.kcal', 'e.carga', 'a.m.peso', 'a.m.perimetro-cintura'], 0, 2);
    assert.deepEqual(van.map((x) => x.esEse), [true, true, true, false]);
    assert.deepEqual(paraEsaRevision(van, 'nutricion').filter((x) => x.esEse).map((x) => x.nombre), ['Calorías', 'Peso']);
  });
  it('a la revisión de un área no va el gráfico de la otra; lo de las tomas va en las dos', () => {
    const { van } = llevar(['n.proteinas', `e.rm.${E2}`, 'a.m.perimetro-cintura']);
    assert.deepEqual(paraEsaRevision(van, 'nutricion').map((x) => x.nombre), ['Proteínas', 'Cintura']);
    assert.deepEqual(paraEsaRevision(van, 'entrenamiento').map((x) => x.nombre), ['Sentadilla: 1RM estimado', 'Cintura']);
  });
  it('la unidad de la carga es la última en que la anotó', () => {
    const con = (...unidades) => ({ ejercicios: [{ id: E1, series: unidades.map((unidad) => ({ unidad })) }] });
    assert.equal(enQueUnidad([con('kg'), con('lb', null)], E1), 'lb');
    assert.equal(enQueUnidad([con(null)], E1), 'kg');
  });
});

const { columnasDe, cuantoHay, faltaLeer, juntarLoQueFalta, porDia, porSemana } = await import(`${G}/numeros.ts`);
describe('General: los números de «Cómo se lee»', () => {
  const HOY_ES = '2026-12-26';
  const DOS = { desde: '2026-12-07', hasta: HOY_ES };
  const E1 = '11111111-2222-4333-8444-555555555555';
  const punto = (date, value) => ({ date, value, state: value === null ? 'PARTIAL' : 'COMPLETE', coverage: null, issues: [] });
  const lo = (puntos) => ({ puntos, porDia: new Map(puntos.map((p) => [p.date, p])), objetivos: [], planes: [] });
  const nada = lo([]);
  const serie = (carga, unidad) => ({ carga, unidad, reps: 8, rir: 2, segundos: null, repsIndicadas: null });
  const sesion = (dia, como, ...series) => ({ id: dia, dia, nombre: 'Día 1', como, contado: null, ejercicios: series.length ? [{ id: E1, nombre: 'Hip thrust', enLugarDe: null, contado: null, delPlan: null, indicadas: series.length, series }] : [] });
  const TODO_LEIDO = { comido: { kcal: [], proteinas: [], carbohidratos: [], grasas: [] }, sesiones: [], tomas: [] };
  const obs = (valor, unidad = 'kg') => ({ valor, unidad, comparable: 'a', fecha: '2026-12-11' });
  const datos = (mas) => ({ comido: { kcal: nada, proteinas: nada, carbohidratos: nada, grasas: nada }, sesiones: [], zonas: new Map(), indicadas: () => null, tomas: [], sinLeer: TODO_LEIDO, ...mas });
  const sinNada = datos({});

  it('una semana sin nada lo dice con palabras, y ninguna celda es un cero ni un guion', () => {
    const columnas = columnasDe(['n.macros', 'e.todos', 'a.m.peso'].map(muestraDe), sinNada, DOS, HOY_ES);
    const filas = porSemana(columnas, sinNada, DOS, HOY_ES);
    assert.equal(filas.length, 3);
    for (const c of filas.flatMap((f) => f.celdas)) assert.ok(c.falta && !/^[0\-–—]/.test(c.dice), JSON.stringify(c));
    assert.deepEqual(porDia(columnas, sinNada, DOS, HOY_ES), []);
  });
  it('una semana que no se pudo leer dice «Sin leer», y ninguna que no haya nada ni un «0 de 7»', () => {
    const faltan = [{ desde: '2026-10-01', hasta: '2026-12-15' }];
    const d = datos({ sinLeer: { comido: { kcal: faltan, proteinas: [], carbohidratos: [], grasas: [] }, sesiones: faltan, tomas: [] } });
    const bandas = ['n.macros', 'e.todos', 'a.m.peso'].map(muestraDe);
    const columnas = columnasDe(bandas, d, DOS, HOY_ES);
    const [esta, pasada, vieja] = porSemana(columnas, d, DOS, HOY_ES);
    assert.deepEqual([esta.registro, pasada.registro, vieja.registro], ['0 de 5', 'Sin leer', 'Sin leer']);
    const dice = (fila) => Object.fromEntries(columnas.map((c, i) => [c.nombre, fila.celdas[i].dice]));
    assert.equal(dice(vieja).Sesiones, 'Sin leer');
    assert.equal(dice(vieja).Series, 'Sin leer');
    assert.notEqual(dice(esta).Series, 'Sin leer');
    assert.equal(dice(vieja).Peso, 'Sin toma', 'las tomas sí se leyeron');
    assert.deepEqual(bandas.map((m) => faltaLeer(m.area, bandas, d, DOS)), [true, true, false]);
    assert.equal(faltaLeer('nutricion', bandas, d, { desde: '2026-12-16', hasta: HOY_ES }), false);
  });
  it('con dos sesiones en un día, la celda dice cuál no hizo', () => {
    const d = datos({ sesiones: [sesion('2026-12-08', 'hecha', serie(60, 'kg')), { ...sesion('2026-12-08', 'no-realizada'), id: 'b', nombre: 'Día 2' }] });
    const [fila] = porDia(columnasDe([muestraDe('e.carga')], d, DOS, HOY_ES), d, DOS, HOY_ES);
    assert.deepEqual([fila.celdas[0].dice, fila.celdas[0].nota], ['Día 1 y Día 2', 'Día 2, sin realizar']);
  });
  it('las semanas van de la más nueva a la más vieja, y solo la de hoy sigue en curso', () => {
    const filas = porSemana(columnasDe([muestraDe('e.todos')], sinNada, DOS, HOY_ES), sinNada, DOS, HOY_ES);
    assert.deepEqual(filas.map((f) => [f.desde, f.hasta, f.enCurso]), [['2026-12-21', '2026-12-26', true], ['2026-12-14', '2026-12-20', false], ['2026-12-07', '2026-12-13', false]]);
  });
  it('una semana dice lo mismo que la banda con esas fechas', () => {
    const d = datos({ sesiones: [sesion('2026-12-08', 'hecha', serie(60, 'kg'), serie(65, 'kg')), sesion('2026-12-10', 'no-realizada')] });
    const columnas = columnasDe([muestraDe('e.carga')], d, DOS, HOY_ES);
    assert.deepEqual(columnas.map((c) => c.nombre), ['Sesiones', 'Hip thrust: carga']);
    const vieja = porSemana(columnas, d, DOS, HOY_ES).at(-1);
    const [sesiones, carga] = vieja.celdas;
    assert.deepEqual([sesiones.dice, sesiones.nota, carga.dice], ['1', 'y 1 sin realizar', '65']);
    assert.equal(cuantoHay('entrenamiento', d, DOS, HOY_ES), 'Registró 2 sesiones, 1 sin realizar.');
  });
  it('de una toma, la semana en que se la tomaron y ninguna más', () => {
    const d = datos({ tomas: [{ id: 't', dia: '2026-12-11', en: '2026-12-11T12:00:00Z', medidas: new Map([['peso', obs(63.5)]]) }] });
    const columnas = columnasDe([muestraDe('a.kilos')], d, DOS, HOY_ES);
    assert.deepEqual(columnas.map((c) => [c.nombre, c.unidad]), [['Peso', 'kg']], 'sin con qué separarlo, el peso');
    assert.deepEqual(porSemana(columnas, d, DOS, HOY_ES).map((f) => f.celdas[0].dice), ['Sin toma', 'Sin toma', '63,5']);
    assert.deepEqual(porDia(columnas, d, DOS, HOY_ES).map((f) => f.desde), ['2026-12-11']);
    assert.match(cuantoHay('antropometria', d, DOS, HOY_ES), /falta otra/);
  });
  it('un día con sesión y sin ese ejercicio no pone el nombre de la sesión en la carga', () => {
    const d = datos({ sesiones: [sesion('2026-12-08', 'hecha', serie(60, 'kg')), sesion('2026-12-10', 'hecha')] });
    const filas = porDia(columnasDe([muestraDe('e.carga')], d, DOS, HOY_ES), d, DOS, HOY_ES);
    assert.deepEqual(filas.map((f) => f.celdas.map((c) => c.dice)), [['Día 1', 'Sin registros'], ['Día 1', '60']]);
  });
  it('lo que falta en varias columnas seguidas de un área se dice una vez', () => {
    const columnas = columnasDe(['n.macros', 'e.todos', 'a.m.peso'].map(muestraDe), sinNada, DOS, HOY_ES);
    const [fila] = porSemana(columnas, sinNada, DOS, HOY_ES);
    const juntas = juntarLoQueFalta(columnas, fila.celdas);
    assert.deepEqual(juntas.map((j) => j.cuantas), [3, 2, 1]);
    assert.equal(juntas.reduce((n, j) => n + j.cuantas, 0), columnas.length);
    const con = { dice: '1', falta: false, nota: null };
    assert.deepEqual(juntarLoQueFalta(columnas, [con, con, fila.celdas[2], ...fila.celdas.slice(3)]).map((j) => j.cuantas), [1, 1, 1, 2, 1], 'dos números iguales no se juntan');
  });
  it('dos bandas de lo mismo son una columna, y las de un área van juntas', () => {
    const columnas = columnasDe(['n.kcal', 'e.todos', 'n.macros', 'n.proteinas'].map(muestraDe), sinNada, DOS, HOY_ES);
    assert.deepEqual(columnas.map((c) => c.nombre), ['Calorías', 'Proteínas', 'Carbohidratos', 'Grasas', 'Sesiones', 'Series']);
  });
});

describe('General: lo que carga cada día', () => {
  const cargo = (date, mas = {}) => ({ date, steps: null, weightKg: null, sleepHours: null, note: null, provenance: 'SELF_REPORTED', recordedAt: `${date}T12:00:00.000Z`, ...mas });
  const tramo = (days, visibleFrom = '2026-12-01') => ({ sharedSince: `${visibleFrom}T12:00:00.000Z`, visibleFrom, period: {}, days });
  const { dias, desde } = juntarLoCargado([null, tramo([cargo(HOY, { steps: 900, sleepHours: 7 }), cargo('2026-12-20', { steps: 8000, sleepHours: 6.5, weightKg: 63.4 }), cargo('2026-12-18', { steps: 0, weightKg: 63.8, note: ' Llegué cansada. ' })])]);
  const rango = { desde: '2026-12-14', hasta: HOY };
  it('van del más viejo al más nuevo, y se sabe desde cuándo se ven', () => assert.deepEqual([dias.map((d) => d.date), desde], [['2026-12-18', '2026-12-20', HOY], '2026-12-01']));
  it('la media es de los días con dato; un cero cuenta, un hueco no, y los pasos de hoy tampoco', () => {
    assert.deepEqual(renglonesDeLoCargado(dias, rango, HOY, null).map((r) => [r.nombre, sinEspacioDuro(r.valor), r.como]), [['Sueño', '6 h 45', 'de media, 2 noches con dato'], ['Pasos', '4.000', 'de media, 2 días con dato']]);
  });
  it('en un día dice lo de ese día, y si no cargó lo dice con palabras', () => {
    assert.deepEqual(renglonesDeLoCargado(dias, rango, HOY, '2026-12-18').map((r) => r.valor), ['Sin dato', '0']);
    assert.equal(renglonesDeLoCargado(dias, rango, HOY, HOY)[1].como, 'hoy, hasta ahora');
  });
  it('lo que no cargó nunca en esas fechas no va', () => assert.deepEqual(renglonesDeLoCargado(dias, { desde: '2026-12-01', hasta: '2026-12-10' }, HOY, null), []));
  it('el peso de su balanza va aparte: el último, o el de ese día, sin promediar', () => {
    const balanza = deSuBalanza(dias, rango);
    assert.deepEqual(balanza, [{ dia: '2026-12-18', valor: 63.8 }, { dia: '2026-12-20', valor: 63.4 }]);
    assert.equal(sinEspacioDuro(elPesoQueVale(balanza, HOY, null).valor), '63,4 kg');
    assert.equal(elPesoQueVale(balanza, HOY, '2026-12-19').valor, 'Sin dato');
    assert.equal(sinEspacioDuro(leer.leerSuBalanza(balanza, HOY, null)), '63,4 kg en su balanza el 20 dic');
    assert.equal(leer.leerSuBalanza(balanza, HOY, '2026-12-19'), 'Sin dato de su balanza ese día');
  });
  it('lo que escribió va junto, lo más nuevo primero y tal cual', () => {
    const notas = [{ noteId: 'n1', executionId: 'x', text: 'Me costó la última.', recordedAt: '', executionDate: '2026-12-19' }];
    assert.deepEqual(loQueEscribio(notas, dias).map((e) => [e.dia, e.donde, e.texto]), [['2026-12-19', 'sesion', 'Me costó la última.'], ['2026-12-18', 'dia', ' Llegué cansada. ']]);
  });
});

const entrada = (eventType, occurredDate, mas = {}) => ({ timelineEntryId: `${eventType}-${occurredDate}-${mas.title ?? ''}`, domain: eventType.startsWith('ANTHRO') ? 'ANTHROPOMETRY' : /^(TRAINING)/.test(eventType) ? 'TRAINING' : 'NUTRITION', eventType, state: 'EFFECTIVE', source: { type: 'x', id: `s-${occurredDate}` }, occurredDate, occurredAt: `${occurredDate}T12:00:00.000Z`, recordedAt: `${occurredDate}T12:00:00.000Z`, title: '', details: [], ...mas });
const pendiente = (que, area, dias = null) => ({ que, area, dia: null, dias, revisionId: que === 'sin-aplicar' ? `r-${area}` : null });

describe('General: los hechos', () => {
  const { comoEmpieza, desdeCuando, etapasDe, laFrase, laFraseDeQuienEmpieza, loAbierto, loUltimo, marcasDe, revisionesDe } = hechos;
  const revisiones = revisionesDe([entrada('NUTRITION_REVIEW_RECORDED', '2026-12-14', { title: 'b' }), entrada('NUTRITION_REVIEW_RECORDED', '2026-12-14', { title: 'a' }), entrada('TRAINING_REVIEW_RECORDED', '2026-12-14'), entrada('TRAINING_REVIEW_RECORDED', '2026-10-05'), entrada('NUTRITION_REVIEW_RECORDED', '2026-08-01', { state: 'ANNULLED' })]);
  const dicha = (p) => sinEspacioDuro(laFrase({ hoy: HOY, comidas: null, sesiones: null, toma: null, pendientes: [], proxima: null, ...p }).map((t) => t.texto).join(''));
  const n = desdeCuando('nutricion', HOY, revisiones, null);

  it('dos revisiones del mismo día se marcan una vez, y una anulada no se marca', () => assert.deepEqual(revisiones.map((r) => [r.area, r.dia]), [['nutricion', '2026-12-14'], ['entrenamiento', '2026-12-14'], ['entrenamiento', '2026-10-05']]));
  it('cuenta desde el día siguiente a la revisión; si fue ayer o hace mucho, las últimas cuatro semanas', () => {
    assert.deepEqual(n, { desde: '2026-12-15', como: 'revision', dia: '2026-12-14' });
    assert.equal(desdeCuando('nutricion', HOY, [{ id: 'x', area: 'nutricion', dia: '2026-12-24' }], null).como, 'semanas');
    assert.equal(desdeCuando('nutricion', HOY, [{ id: 'x', area: 'nutricion', dia: '2026-01-24' }], null).desde, '2026-11-27');
    assert.equal(desdeCuando('nutricion', HOY, [], '2026-12-10').como, 'empezo');
  });
  it('la frase cuenta hechos con su base', () => {
    assert.equal(dicha({ comidas: { desde: n, con: 5, de: 10 }, sesiones: { desde: n, hechas: 3 }, pendientes: [pendiente('vencida', 'entrenamiento', 4)] }), 'Desde la revisión del 14 de diciembre registró comidas 5 de 10 días e hizo 3 sesiones. La de Entrenamiento venció hace 4 días.');
    assert.equal(dicha({ comidas: { desde: n, con: 0, de: 10 }, sesiones: { desde: n, hechas: 0 }, pendientes: [pendiente('sin-aplicar', 'nutricion'), pendiente('sin-aplicar', 'entrenamiento')] }), 'Desde la revisión del 14 de diciembre no hay comidas ni sesiones registradas. Falta aplicar las dos revisiones.');
    assert.equal(dicha({ comidas: { desde: n, con: 0, de: 10, hoy: true }, sesiones: { desde: n, hechas: 1 } }), 'Desde la revisión del 14 de diciembre registró comidas solo hoy e hizo 1 sesión.');
    assert.equal(dicha({ comidas: { desde: n, con: 5, de: 10, hoy: true }, sesiones: { desde: n, hechas: 0 } }), 'Desde la revisión del 14 de diciembre registró comidas 5 de 10 días y hoy, y no hay sesiones registradas.');
    assert.equal(dicha({ comidas: { desde: n, con: 1, de: 10 }, pendientes: [pendiente('sin-aplicar', 'nutricion')] }), 'Desde la revisión del 14 de diciembre registró comidas 1 de 10 días. Falta aplicar la de Nutrición.');
    assert.equal(dicha({ comidas: { desde: n, con: 10, de: 10 }, sesiones: { desde: n, hechas: 0 } }), 'Desde la revisión del 14 de diciembre registró comidas los 10 días y no hay sesiones registradas.');
    assert.equal(dicha({ sesiones: { desde: desdeCuando('entrenamiento', HOY, [], null), hechas: 1 }, proxima: { area: 'entrenamiento', dia: '2027-01-08' } }), 'En las últimas cuatro semanas hizo 1 sesión. La próxima revisión, de Entrenamiento, es el 8 de enero de 2027.');
    assert.equal(dicha({ toma: '2026-12-11' }), 'La última toma es del 11 de diciembre.');
  });
  it('el primer día del plan no dice que faltó, pero la sesión que hizo se cuenta', () => {
    const desde = desdeCuando('entrenamiento', HOY, [], HOY);
    assert.equal(hechos.seCuentanLasSesiones(HOY, HOY, 0), false);
    assert.equal(hechos.seCuentanLasSesiones(HOY, HOY, 1), true);
    assert.equal(hechos.seCuentanLasSesiones('2026-12-24', HOY, 0), true);
    assert.equal(dicha({ sesiones: { desde, hechas: 1 } }), 'Desde que empezó su plan, hoy, hizo 1 sesión.');
    // Lo que anotó hoy tampoco se calla, y dos revisiones del mismo día se dicen juntas.
    assert.equal(
      dicha({ comidas: { desde, con: 0, de: 0, hoy: true }, sesiones: { desde, hechas: 1 }, proxima: { area: 'nutricion', dia: '2027-01-22', tambien: 'entrenamiento' } }),
      'Desde que empezó su plan, hoy, registró comidas e hizo 1 sesión. La próxima revisión, de Nutrición y Entrenamiento, es el 22 de enero de 2027.',
    );
    assert.equal(dicha({ comidas: { desde, con: 0, de: 0, hoy: false }, toma: '2026-12-11' }), 'La última toma es del 11 de diciembre.');
  });
  it('un área sin plan y sin nada registrado nunca no se nombra', () => {
    const con = (activePlan, registeredIntakes) => ({ domains: { nutrition: { available: true, summary: { activePlan, registeredIntakes } }, training: { available: true, summary: { activePlan: null, registeredExecutions: 3 } }, anthropometry: { available: false } } });
    assert.deepEqual([con(null, 0), con(null, 4), con({ planVersionId: 'v' }, 0)].map((t) => hechos.noSeEsperaNada('nutricion', t)), [true, false, false]);
    assert.equal(hechos.noSeEsperaNada('entrenamiento', con(null, 0)), false, 'sin plan, pero entrenó');
  });
  it('de quien recién empieza dice qué hay y qué falta', () => {
    const tablero = { domains: { nutrition: { available: true, summary: { activePlan: { planVersionId: 'v', activatedAt: '2026-12-20T15:00:00.000Z', nextReviewAt: null }, draftPlan: null, registeredIntakes: 0, objective: { estimatedEnergyRequirement: { value: 1900, unit: 'kcal/day' } } } }, training: { available: true, summary: { activePlan: null, draftPlan: { draftId: 'd' }, registeredExecutions: 0 } }, anthropometry: { available: false, reason: 'NOT_AVAILABLE_TO_VIEW' } } };
    assert.equal(hechos.sinNadaTodavia(tablero), true);
    assert.equal(sinEspacioDuro(laFraseDeQuienEmpieza(comoEmpieza(tablero, 'America/Argentina/Buenos_Aires'), HOY).map((t) => t.texto).join('')), 'Todavía no hay nada registrado. El plan de Nutrición empezó el 20 de diciembre, con un objetivo de 1.900 kcal por día. En Entrenamiento el plan está en borrador.');
  });
  it('arriba de la banda van sus revisiones, el plan que ya regía, el que empezó y la próxima', () => {
    const planes = [{ planVersionId: 'a', label: 'v1', from: '2026-02-01', to: '2026-11-02', activatedAt: '1' }, { planVersionId: 'b', label: 'v2', from: '2026-11-02', to: null, activatedAt: '2' }];
    assert.deepEqual(marcasDe('entrenamiento', { desde: '2026-10-01', hasta: HOY }, HOY, revisiones, planes, '2026-12-17').map((m) => [m.que, m.dia, m.nombre ?? m.paso ?? null]), [
      ['plan-de-antes', '2026-10-01', 'v1'],
      ['revision', '2026-10-05', null],
      ['plan', '2026-11-02', 'v2'],
      ['revision', '2026-12-14', null],
      ['proxima', '2026-12-17', true],
    ]);
    assert.deepEqual(etapasDe(HOY, '2025-12-26', { entrenamiento: planes }, revisiones).map((e) => [e.texto, e.rango.desde, e.rango.hasta]), [
      ['Desde la última revisión de Nutrición', '2026-12-14', HOY],
      ['Desde la última revisión de Entrenamiento', '2026-12-14', HOY],
      ['Desde que empezó este plan de Entrenamiento', '2026-11-02', HOY],
      ['Con el plan v1 de Entrenamiento', '2026-02-01', '2026-11-02'],
    ]);
  });
  it('lo abierto dice qué es, cómo está y adónde lleva; escribirle va una sola vez', () => {
    const abierto = loAbierto(UN_ID, HOY, [pendiente('sin-aplicar', 'nutricion'), pendiente('formulario', 'nutricion')], [{ area: 'nutricion', dia: '2026-12-12' }, { area: 'entrenamiento', dia: '2026-12-11' }], (d) => d);
    assert.deepEqual(abierto.map((a) => [a.que, a.como, a.boton]), [
      ['Revisión de Nutrición', 'Hecha, sin aplicar', 'Aplicar'],
      ['Formulario de Nutrición', 'Sin responder', 'Ver'],
      ['Sin comidas registradas', 'Desde el 2026-12-12, hace 13 días', 'Escribirle'],
      ['Sin sesiones registradas', 'Desde el 2026-12-11, hace 14 días', ''],
    ]);
    assert.equal(abierto[0].resolver.href, `/nuevo/personas/ficha/revisiones?id=${UN_ID}&revision=r-nutricion`);
    assert.deepEqual(loAbierto(UN_ID, HOY, [], [{ area: 'nutricion', dia: '2026-12-23' }], (d) => d), []);
  });
  it('dos revisiones de un área el mismo día van juntas, y se abre la última', () => {
    const una = (n) => entrada('NUTRITION_REVIEW_RECORDED', '2026-12-14', { title: `${n}`, source: { type: 'x', id: `r${n}` }, details: [{ label: 'Resultado', value: 'Ajustar' }] });
    // Completar las cantidades o corregir una sesión no la saca de lo último; anularla, sí.
    const dichas = (state) => loUltimo(UN_ID, [entrada('MEAL_RECORDED', '2026-12-12', { title: 'Comida registrada · Cena', state })], 5).length;
    assert.deepEqual(['RECTIFIED', 'CORRECTED', 'ANNULLED'].map(dichas), [1, 1, 0]);
    const cosas = loUltimo(UN_ID, [una(2), entrada('TRAINING_REVIEW_RECORDED', '2026-12-14'), una(1)], 5);
    assert.deepEqual(cosas.map((c) => [c.que, c.detalle]), [
      ['2 revisiones de Nutrición', 'La última: ajustar'],
      ['Revisión de Entrenamiento', null],
    ]);
    assert.match(cosas[0].href, /revision=r2$/);
  });
  it('las comidas de un día son una sola cosa en lo último', () => {
    const cosas = loUltimo(UN_ID, [entrada('MEAL_RECORDED', '2026-12-12', { title: 'Comida registrada · Cena' }), entrada('MEAL_RECORDED', '2026-12-12', { title: 'Comida registrada · Almuerzo' }), entrada('TRAINING_SESSION_RECORDED', '2026-12-11', { title: 'Sesión registrada · Día 3', details: [{ label: 'Condición', value: 'Realizada' }] }), entrada('MEAL_RECORDED', '2026-12-10', { title: 'Comida registrada · Cena' })], 5);
    assert.deepEqual(cosas.map((c) => [c.dia, c.que, c.detalle]), [
      ['2026-12-12', '2 comidas', 'Almuerzo y Cena'],
      ['2026-12-11', 'Día 3', 'Sesión realizada'],
      ['2026-12-10', 'Una comida', 'Cena'],
    ]);
  });
});
