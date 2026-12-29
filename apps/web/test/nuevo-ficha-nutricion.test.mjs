/**
 * Nutrición en la ficha nueva (`app/nuevo/personas/ficha/nutricion/`): un día de su plan contra su objetivo, cómo quedó cada comida de
 * cada día, las cuentas que se dicen y lo que va en la dirección.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const DOMINIO = pathToFileURL(resolve(aqui, '../../../packages/domain/dist/index.js')).href;
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const DOMINIO = ${JSON.stringify(DOMINIO)};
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
const F = '../src/app/nuevo/personas/ficha/nutricion';
const u = await import(`${F}/un-dia.ts`);
const r = await import(`${F}/registros.ts`);
const m = await import(`${F}/mirando.ts`);

const HOY = '2026-12-26';
const ID = '11111111-1111-4111-8111-111111111111';
const junto = (trozos) => trozos.map((t) => t.texto).join('').replaceAll('\u00a0', ' ');

// ─── Un día de su plan ────────────────────────────────────────────────────────────────────────

const NUTRIENTES = ['energyKcal', 'proteinG', 'carbohydrateG', 'fatG'];
const opcion = (clave, ...valores) => ({ clave, nombre: `Opción ${clave}`, total: Object.fromEntries(NUTRIENTES.map((n, i) => [n, { exacto: valores[i] === null ? null : String(valores[i] ?? 0) }])) });
const comida = (clave, opciones) => ({ clave, nombre: `Comida ${clave}`, opciones });
const DIA = { comidas: [comida('d', [opcion('d1', 400, 20, 50, 10), opcion('d2', 300, 30, 20, 8)]), comida('a', [opcion('a1', 700, 40, 80, 20), opcion('a2', 900.4, 35, 120, 30)]), comida('n', [opcion('n1', 600, 45, 50, 22), opcion('n2', 800, 50, 90, 25)])] };
const objetivo = (energyKcal, proteinG = 0, carbohydrateG = 0, fatG = 0) => ({ energyKcal, proteinG, carbohydrateG, fatG });

/** Todos los días posibles, a mano: contra esto se comparan las cuentas. */
const todos = (dia) => dia.comidas.filter((c) => c.opciones.length > 0).reduce((dias, c) => dias.flatMap((d) => c.opciones.map((o) => ({ ...d, [c.clave]: o }))), [{}]);
const total = (dia, n) => Object.values(dia).reduce((s, o) => s + Number(o.total[n].exacto), 0);

describe('un día de su plan contra su objetivo', () => {
  it('cuántos días posibles quedan cerca, igual que contándolos uno por uno', () => {
    for (const cerca of [1000, 1500, 1700, 1900, 2050, 2101, 5000]) {
      const aMano = todos(DIA).filter((d) => Math.abs(Math.round(total(d, 'energyKcal') * 10) / 10 - cerca) < u.CERCA.energyKcal).length;
      assert.equal(u.cuantosCerca(DIA, 'energyKcal', cerca), aMano, `cerca de ${cerca}`);
    }
  });
  it('si a una opción le falta el dato no se cuenta, y sin comidas tampoco', () => {
    const conFalta = { comidas: [comida('d', [opcion('d1', 400), opcion('d2', null)])] };
    assert.equal(u.cuantosCerca(conFalta, 'energyKcal', 400), null);
    assert.equal(u.elMasCercano(conFalta, 'kcal', objetivo(400)), null);
    assert.equal(u.cuantosCerca({ comidas: [] }, 'energyKcal', 400), null);
    assert.equal(u.cuantosCerca({ comidas: [comida('d', [])] }, 'energyKcal', 0), null);
  });
  it('muchísimos días posibles se cuentan igual', () => {
    const grande = { comidas: Array.from({ length: 12 }, (_, i) => comida(`c${i}`, Array.from({ length: 6 }, (__, j) => opcion(`c${i}o${j}`, 100 + j * 10)))) };
    assert.equal(u.cuantosCerca(grande, 'energyKcal', 1500) > 1e9, true);
    assert.equal(u.cuantosCerca(grande, 'energyKcal', 99999), 0);
  });
  it('el más cercano de un nutriente es el mejor de todos', () => {
    for (const [mira, n] of [['kcal', 'energyKcal'], ['proteinas', 'proteinG'], ['carbohidratos', 'carbohydrateG'], ['grasas', 'fatG']]) {
      for (const meta of [0, 70, 115, 180, 1650, 1999, 2050, 9000]) {
        const elegidas = u.elMasCercano(DIA, mira, { energyKcal: meta, proteinG: meta, carbohydrateG: meta, fatG: meta });
        const suyo = Object.fromEntries(DIA.comidas.map((c) => [c.clave, c.opciones.find((o) => o.clave === elegidas[c.clave])]));
        const mejor = Math.min(...todos(DIA).map((d) => Math.abs(total(d, n) - meta)));
        assert.ok(Math.abs(Math.abs(total(suyo, n) - meta) - mejor) < 0.11, `${mira} cerca de ${meta}`);
      }
    }
  });
  it('con los tres macros, no queda ningún cambio de una comida que acerque más', () => {
    const o = objetivo(2000, 120, 180, 60);
    const lejos = (d) => ['proteinG', 'carbohydrateG', 'fatG'].reduce((s, n) => s + Math.abs(total(d, n) - o[n]) / o[n], 0);
    const elegidas = u.elMasCercano(DIA, 'macros', o);
    const suyo = Object.fromEntries(DIA.comidas.map((c) => [c.clave, c.opciones.find((x) => x.clave === elegidas[c.clave])]));
    for (const c of DIA.comidas) for (const x of c.opciones) assert.ok(lejos({ ...suyo, [c.clave]: x }) >= lejos(suyo) - 1e-9);
  });
  it('lo que más elige: la que más registró; donde no registró ninguna, la primera, y dice en cuáles', () => {
    const veces = (c, o) => (c === 'Comida a' && o === 'Opción a2' ? 3 : 0);
    assert.deepEqual(u.loQueMasElige(DIA, veces), { elegidas: { d: 'd1', a: 'a2', n: 'n1' }, sinRegistrar: ['Comida d', 'Comida n'] });
    const conUnaSola = { comidas: [DIA.comidas[1], comida('m', [opcion('m1', 100)])] };
    assert.deepEqual(u.loQueMasElige(conUnaSola, veces).sinRegistrar, [], 'con una sola opción no hay otra que pudiera elegir');
  });
  it('sin ningún registro de las opciones de ese día no hay lo que más elige', () => {
    assert.equal(u.loQueMasElige(DIA, () => 0), null);
    assert.equal(u.loQueMasElige({ comidas: [] }, () => 3), null);
  });
  it('entre cuánto y cuánto da el plan: con todos sus días, no con el primero', () => {
    const con = (min, max, combinaciones = 4) => ({ comidas: [], combinaciones, rango: { energyKcal: { tipo: 'rango', min, max } } });
    assert.deepEqual(u.entreCuanto([con('1397.2', '2374')], 'energyKcal'), { min: '1397.2', max: '2374' });
    assert.deepEqual(u.entreCuanto([con('1397.2', '2374'), con('980', '2100'), con('1500', '2600.5')], 'energyKcal'), { min: '980', max: '2600.5' });
    assert.equal(u.entreCuanto([con('1397.2', '2374'), { comidas: [], combinaciones: 2, rango: { energyKcal: { tipo: 'falta', faltan: 1 } } }], 'energyKcal'), null);
    assert.equal(u.entreCuanto([con('1', '2', 0)], 'energyKcal'), null);
    assert.equal(u.entreCuanto([], 'energyKcal'), null);
  });
  it('dos días con las mismas opciones son el mismo; sin elegir vale la primera', () => {
    assert.equal(u.sonLasMismas(DIA, {}, { d: 'd1' }), true);
    assert.equal(u.sonLasMismas(DIA, {}, { d: 'd2' }), false);
  });
  it('las calorías van siempre con los tres macros, y sin objetivo se dice que no hay', () => {
    const con = u.frenteAlObjetivo({ energyKcal: '1700', proteinG: '105', carbohydrateG: '180', fatG: null }, objetivo(1950, 110, 200, 60));
    assert.deepEqual(con.map((x) => [x.n, x.suma, x.objetivo]), [['energyKcal', 1700, 1950], ['proteinG', 105, 110], ['carbohydrateG', 180, 200], ['fatG', null, 60]]);
    assert.ok(u.frenteAlObjetivo({ energyKcal: '1', proteinG: '1', carbohydrateG: '1', fatG: '1' }, null).every((x) => x.objetivo === null));
  });
});

// ─── Lo que registró ──────────────────────────────────────────────────────────────────────────

const entrada = (id, nombre) => ({ source: { type: 'INTAKE', id }, state: 'ACTIVE', details: [{ label: 'Opción', value: nombre }] });
const fila = (fecha, comida, estado, registros = []) => ({ clave: `${fecha}-${comida}-${registros.map((x) => x.id).join()}`, fecha, comida, estado, registros, diferencias: [] });
const conOpcion = (fecha, comida, id, nombre) => fila(fecha, comida, 'REGISTRADA', [{ clase: 'OPCION_DEL_PLAN', id, descripcion: null, entrada: nombre ? entrada(id, nombre) : null }]);
const conOtra = (fecha, comida, id, descripcion) => fila(fecha, comida, 'COMIDA_DIFERENTE', [{ clase: 'COMIDA_DIFERENTE', id, descripcion, entrada: null }]);
const sin = (fecha, comida) => fila(fecha, comida, 'SIN_REGISTRO');
const dia = (fecha, filas) => ({ fecha, filas, sinComidasDelPlan: filas.length === 0 ? 'SIN_PLAN' : null, sinRegistros: filas.every((x) => x.registros.length === 0) });
/** Del más nuevo al más viejo. El 21/12/2026 fue lunes. */
const DIAS = [
  dia('2026-12-26', [conOpcion('2026-12-26', 'Desayuno', 'e1', 'Avena'), sin('2026-12-26', 'Cena')]),
  dia('2026-12-25', [conOpcion('2026-12-25', 'Desayuno', 'e2', 'Tostadas'), conOtra('2026-12-25', 'Cena', 'e3', 'Asado'), conOtra('2026-12-25', null, 'e4', 'Helado')]),
  dia('2026-12-21', [conOpcion('2026-12-21', 'Desayuno', 'e5', 'Avena'), sin('2026-12-21', 'Cena'), conOpcion('2026-12-21', 'Merienda', 'e6', 'Yogur')]),
  dia('2026-12-20', [sin('2026-12-20', 'Desayuno'), sin('2026-12-20', 'Cena')]),
];

describe('el calendario de lo que registró', () => {
  it('del más viejo al más nuevo, con las comidas del plan de ahora primero', () => {
    const c = r.elCalendario(DIAS, 'TODAS', HOY);
    assert.deepEqual(c.comidas, ['Desayuno', 'Cena', 'Merienda']);
    assert.deepEqual(c.dias.map((d) => d.dia.fecha), ['2026-12-20', '2026-12-21', '2026-12-25', '2026-12-26']);
    assert.deepEqual(c.dias.map((d) => d.lunes), [false, true, false, false]);
  });
  it('cada comida: del plan, otra cosa, sin anotar, por ahora o que ese día no iba', () => {
    const c = r.elCalendario(DIAS, 'TODAS', HOY);
    assert.deepEqual(c.dias.map((d) => d.celdas.map((x) => x.como)), [
      ['sin-anotar', 'sin-anotar', 'no-va'],
      ['opcion', 'sin-anotar', 'opcion'],
      ['opcion', 'otra-cosa', 'no-va'],
      ['opcion', 'por-ahora', 'no-va'],
    ]);
  });
  it('lo que anotó aparte tiene su lugar', () => {
    const c = r.elCalendario(DIAS, 'COMIDA_DIFERENTE', HOY);
    assert.equal(c.conAparte, true);
    assert.deepEqual(c.dias.map((d) => d.aparte), [0, 0, 1, 0]);
    assert.equal(c.dias[2].aparteSeVe, true);
    assert.equal(r.elCalendario([DIAS[0]], 'TODAS', HOY).conAparte, false);
  });
  it('lo que hoy todavía no anotó no quedó sin registro', () => {
    const lista = r.lasDe(DIAS, 'SIN_REGISTRO', HOY);
    assert.ok(lista.length > 0);
    assert.ok(lista.every((f) => f.fecha !== HOY));
    const deHoy = r.elCalendario(DIAS, 'SIN_REGISTRO', HOY).dias.at(-1);
    assert.ok(deHoy.celdas.every((x) => !x.seVe));
  });
  it('las diferentes, de la más nueva a la más vieja y con lo que escribió', () => {
    assert.deepEqual(r.lasDe(DIAS, 'COMIDA_DIFERENTE', HOY).map(r.queFue), ['Asado', 'Helado']);
  });
  it('de una sin leer no se inventa qué fue', () => {
    assert.equal(r.queFue(conOpcion('2026-12-25', 'Cena', 'x', null)), null);
    assert.equal(r.queFue(sin('2026-12-25', 'Cena')), null);
  });
});

describe('las cuentas de lo que registró', () => {
  it('se cuentan los días en que anotó algo, y lo de hoy sin anotar no', () => {
    assert.deepEqual(r.cuentasDe(DIAS, HOY), { conRegistro: 3, opcion: 4, otraCosa: 2, sinAnotar: 1, diasSinNada: 1 });
  });
  it('la frase, con sus singulares', () => {
    const f = (c) => junto(r.fraseDeLosRegistros(c));
    assert.equal(f({ conRegistro: 65, opcion: 237, otraCosa: 14, sinAnotar: 9, diasSinNada: 0 }), 'En los 65 días con registro, 237 comidas fueron una opción del plan, 14 otra cosa y 9 quedaron sin anotar.');
    assert.equal(f({ conRegistro: 64, opcion: 235, otraCosa: 12, sinAnotar: 9, diasSinNada: 25 }), 'En los 64 días con registro, 235 comidas fueron una opción del plan, 12 otra cosa y 9 quedaron sin anotar. De otros 25 días no anotó ninguna.');
    assert.equal(f({ conRegistro: 1, opcion: 1, otraCosa: 0, sinAnotar: 1, diasSinNada: 0 }), 'En el único día con registro, 1 comida fue una opción del plan y 1 quedó sin anotar.');
    assert.equal(f({ conRegistro: 2, opcion: 8, otraCosa: 0, sinAnotar: 0, diasSinNada: 0 }), 'En los 2 días con registro, 8 comidas fueron una opción del plan.');
    assert.equal(f({ conRegistro: 0, opcion: 0, otraCosa: 0, sinAnotar: 0, diasSinNada: 0 }), 'No hay comidas registradas en estas fechas.');
    assert.match(f({ conRegistro: 3, opcion: 0, otraCosa: 5, sinAnotar: 0, diasSinNada: 0 }), /ninguna comida fue una opción del plan/);
  });
  it('cómo viene: el registro y lo que puede dar el plan, lo que haya de los dos', () => {
    const plan = { menos: '1.397', mas: '2.374' };
    assert.equal(junto(r.fraseDeComoViene({ media: 1800.4, conRegistro: 65, dias: 86, enteros: 60 }, plan)), 'Registró 65 de 86 días, con una media de 1.800 kcal en los 60 con todas las cantidades. Con las opciones de hoy, el plan puede dar entre 1.397 y 2.374.');
    assert.equal(junto(r.fraseDeComoViene({ media: 1800.4, conRegistro: 5, dias: 6, enteros: 5 }, null)), 'Registró 5 de 6 días, con una media de 1.800 kcal.');
    assert.equal(junto(r.fraseDeComoViene({ media: null, conRegistro: 0, dias: 86, enteros: 0 }, null)), 'No hay comidas registradas en estas fechas.');
    assert.equal(junto(r.fraseDeComoViene({ media: null, conRegistro: 0, dias: 0, enteros: 0 }, { menos: '1.800', mas: '1.800' })), 'Elija lo que elija, el plan de hoy da 1.800 kcal.');
  });
  it('por día de la semana, sin contar hoy', () => {
    const [desayuno, cena] = r.porDiaDeLaSemana(DIAS, HOY);
    assert.equal(desayuno.comida, 'Desayuno');
    assert.deepEqual(desayuno.dias.map((d) => d.veces), [1, 0, 0, 0, 1, 0, 1]);
    assert.deepEqual(cena.dias[4], { veces: 1, opcion: 0, otraCosa: 1 });
  });
  it('de un plan de varios días, lo que va en todos le tocaba aunque no haya anotado nada', () => {
    const tipo = (...comidas) => ({ meals: comidas.map((label) => ({ label })) });
    const parejo = r.deTodosLosDias({ dayTypes: [tipo('Desayuno', 'Cena'), tipo('Desayuno', 'Cena')] });
    const conUnaMas = r.deTodosLosDias({ dayTypes: [tipo('Desayuno', 'Cena'), tipo('Desayuno', 'Merienda', 'Cena')] });
    assert.deepEqual(parejo, { comidas: ['Desayuno', 'Cena'], sonTodas: true });
    assert.deepEqual(conUnaMas, { comidas: ['Desayuno', 'Cena'], sonTodas: false });
    const vacio = (date, planId) => ({ date, planId, meals: [], outsidePrescription: [], dataState: 'NO_DATA' });
    const contexto = { descriptiveContrast: { days: [vacio('2026-12-21', 'p1'), vacio('2026-12-22', 'p2'), vacio('2026-12-23', null)] } };
    assert.deepEqual(r.planesConDiasSinSaber([contexto]), ['p1', 'p2']);
    const fechas = { desde: '2026-12-01', hasta: HOY };
    assert.ok(r.losDias([{ contexto, entradas: null }], fechas).every((d) => d.filas.length === 0), 'sin saberlo no se inventa');
    const [sinPlan, conDuda, seguro] = r.losDias([{ contexto, entradas: null }], fechas, new Map([['p1', parejo], ['p2', conUnaMas]]));
    assert.deepEqual([sinPlan.filas.length, sinPlan.sinComidasDelPlan], [0, 'SIN_PLAN']);
    assert.deepEqual([conDuda.filas.map((f) => f.comida), conDuda.sinComidasDelPlan], [['Desayuno', 'Cena'], 'SIN_DIA_TIPO']);
    assert.equal(seguro.sinComidasDelPlan, null);
    assert.equal(r.cuentasDe([conDuda, seguro], HOY).diasSinNada, 2);
    assert.deepEqual(r.porDiaDeLaSemana([seguro], HOY)[0].dias[0], { veces: 1, opcion: 0, otraCosa: 0 });
  });
  it('si cambió el tipo de día o el plan, lo que ya había anotado sigue en su comida', () => {
    const m = (mealId, label, executionId = null) => ({ mealId, label, state: executionId ? 'REGISTERED' : 'NO_DATA', registeredOptionId: null, executionId, differentMealExecutionIds: [], quantityDifferences: [] });
    const elDia = (meals, registeredIntakes) => {
      const contexto = { registeredIntakes, descriptiveContrast: { days: [{ date: '2026-12-22', planId: 'p2', dayTypeId: 'entreno', dataState: 'HAS_DATA', meals, outsidePrescription: [] }] } };
      return r.losDias([{ contexto, entradas: null }], { desde: '2026-12-01', hasta: HOY })[0];
    };
    const como = (d) => d.filas.map((f) => [f.comida, f.estado]);
    const almuerzo = { executionId: 'a', planId: 'p2', dayTypeId: 'entreno' };
    for (const antes of [{ planId: 'p1', dayTypeId: 'entreno' }, { planId: 'p2', dayTypeId: 'descanso' }]) {
      const d = elDia([m('d2', 'Desayuno'), m('a2', 'Almuerzo', 'a'), m('c2', 'Cena'), m('d1', ' desayuno', 'd')], [almuerzo, { executionId: 'd', ...antes }]);
      assert.deepEqual(como(d), [['Desayuno', 'REGISTRADA'], ['Almuerzo', 'REGISTRADA'], ['Cena', 'SIN_REGISTRO']]);
      assert.equal(d.filas[0].registros[0].id, 'd');
      assert.deepEqual(r.elCalendario([d], 'TODAS', HOY).dias[0].celdas.map((x) => x.como), ['opcion', 'opcion', 'sin-anotar']);
      assert.deepEqual(r.cuentasDe([d], HOY), { conRegistro: 1, opcion: 2, otraCosa: 0, sinAnotar: 1, diasSinNada: 0 });
    }
    // Con o sin tilde es la misma, como en la app.
    assert.deepEqual(como(elDia([m('c1', 'Colación'), m('c0', 'COLACION', 'd')], [{ executionId: 'd', planId: 'p1', dayTypeId: 'entreno' }])), [['Colación', 'REGISTRADA']]);
    // Dos del mismo plan que se llaman igual son dos, y con tres no se adivina cuál es.
    const dos = elDia([m('c1', 'Colación'), m('c2', 'Colación', 'a')], [almuerzo]);
    assert.deepEqual(como(dos), [['Colación', 'SIN_REGISTRO'], ['Colación', 'REGISTRADA']]);
    const tres = elDia([m('c1', 'Colación'), m('c2', 'Colación'), m('c0', 'Colación', 'd')], [{ executionId: 'd', planId: 'p1', dayTypeId: 'entreno' }]);
    assert.equal(tres.filas.length, 3);
  });
  it('lo que más elige, de la que más veces a la que menos', () => {
    const elegidas = r.loQueElige(DIAS);
    assert.deepEqual(elegidas[0], { nombre: 'Avena', comida: 'Desayuno', veces: 2, ultima: '2026-12-26' });
    assert.equal(elegidas.length, 3);
    const veces = r.vecesQueEligio(elegidas);
    assert.equal(veces('Desayuno', 'Avena'), 2);
    assert.equal(veces('Cena', 'Avena'), 0);
  });
  it('a qué hora, en la hora de la persona, y sin lo que anotó aparte', () => {
    const contexto = { registeredIntakes: [{ executionId: 'e1', occurredAt: '2026-12-26T11:30:00.000Z' }, { executionId: 'e2', occurredAt: '2026-12-25T12:00:00.000Z' }, { executionId: 'e4', occurredAt: '2026-12-25T02:00:00.000Z' }] };
    const horas = r.aQueHora(DIAS, [contexto], 'America/Argentina/Buenos_Aires', 10);
    assert.deepEqual(horas.map((h) => h.comida), ['Desayuno']);
    assert.deepEqual(horas[0].puntos.map((p) => p.minutos).sort((a, b) => a - b), [510, 540]);
    assert.equal(horas[0].conSesion, null, 'sin saber qué días entrenó no se dice nada');
    assert.deepEqual(r.aQueHora(DIAS, [contexto], 'America/Argentina/Buenos_Aires', 10, new Set(['2026-12-25']))[0].conSesion, { registros: 1, mediana: 540 });
    assert.deepEqual(r.entreQueHoras(horas), { de: 420, a: 1320 });
    assert.deepEqual(r.entreQueHoras([{ comida: 'x', puntos: [{ minutos: 30 }, { minutos: 1430 }] }]), { de: 0, a: 1440 });
  });
});

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

describe('lo que se mira va en la dirección', () => {
  const leer = (consulta) => m.leerMirando(new URLSearchParams(consulta));
  const ida = (href) => leer(href.slice(href.indexOf('?')));
  it('lo que no se reconoce se ignora', () => {
    assert.deepEqual(leer(`id=${ID}&vista=nada&ver=nada&mira=nada&banda=nada&sem=99`), leer(`id=${ID}`));
    assert.equal(leer(`id=${ID}`).ver, 'TODAS');
  });
  it('va y vuelve igual', () => {
    const base = leer(`id=${ID}`);
    for (const con of [
      { vista: 'como-viene', mira: 'macros', banda: 'grasas', periodo: { tipo: 'semanas', semanas: 4 } },
      { vista: 'registros', ver: 'COMIDA_DIFERENTE', periodo: { tipo: 'fechas', desde: '2026-10-01', hasta: '2026-11-15' } },
      { vista: 'registros', ver: 'SIN_REGISTRO', periodo: { tipo: 'anio' } },
    ]) assert.deepEqual(ida(m.hrefDeMirando({ ...base, ...con }, null)), { ...base, ...con });
  });
  it('el día abierto va aparte de lo demás', () => {
    const href = m.hrefDeMirando(leer(`id=${ID}&vista=registros`), '2026-12-25');
    assert.equal(new URLSearchParams(href.slice(href.indexOf('?'))).get('dia'), '2026-12-25');
  });
});
