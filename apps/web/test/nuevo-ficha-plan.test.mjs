/**
 * El plan de comidas en la ficha nueva (`app/nuevo/personas/ficha/nutricion/plan/`): cuál rige, cuál se prepara y lo que da un día
 * frente al objetivo.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const v = await import('../src/app/nuevo/personas/ficha/nutricion/plan/versiones.ts');
const leer = (r) => readFileSync(resolve(aqui, '../src/app', r), 'utf8').replace(/\r\n/g, '\n');
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} no es ${b}`);

const version = (planId, activatedAt, mas = {}) => ({ planId, activatedAt, state: activatedAt ? 'ACTIVATED' : 'DRAFT', isEffective: false, version: `marca-${planId}`, ...mas });

describe('qué versiones hay', () => {
  it('la que rige la dice la API, y el número es el orden en que se activaron', () => {
    const e = v.comoEstan([version('b', '2026-10-01T12:00:00.000Z', { isEffective: true }), version('a', '2026-06-01T12:00:00.000Z')]);
    assert.deepEqual(e.historial.map((x) => [x.planId, x.numero]), [['b', 2], ['a', 1]]);
    assert.equal(e.vigente.planId, 'b');
    assert.equal(e.enPreparacion, null);
  });
  it('la que se prepara lleva el número que va a tener, y la marca con que se descarta', () => {
    const e = v.comoEstan([version('c', null), version('b', '2026-10-01T12:00:00.000Z', { isEffective: true }), version('a', '2026-06-01T12:00:00.000Z')]);
    assert.deepEqual(e.enPreparacion, { planId: 'c', numero: 3, version: 'marca-c' });
    assert.equal(e.historial.length, 2, 'la que no se activó no es parte del historial');
  });
  it('sin ninguna activada, la primera va a ser la 1; si terminó, no rige ninguna', () => {
    assert.equal(v.comoEstan([version('a', null)]).enPreparacion.numero, 1);
    assert.equal(v.comoEstan([version('a', '2026-06-01T12:00:00.000Z')]).vigente, null);
    assert.deepEqual(v.comoEstan([]), { historial: [], vigente: null, enPreparacion: null });
  });
});

describe('lo que da un día, frente a su objetivo', () => {
  const rango = (min, max) => ({ tipo: 'rango', min: String(min), max: String(max) });
  const dia = (energyKcal, mas = {}) => ({ combinaciones: 4, comidas: [], promedio: { energyKcal: '1900', proteinG: '100', carbohydrateG: '200', fatG: '60' }, rango: { energyKcal, proteinG: rango(80, 120), carbohydrateG: rango(150, 250), fatG: rango(50, 50), ...mas } });
  const OBJETIVO = { energyKcal: 2000, proteinG: 150, carbohydrateG: 220, fatG: 60 };
  const de = (filas, n) => filas.find((x) => x.n === n);
  const limpio = (t) => t?.replaceAll('\u00a0', ' ') ?? null;
  it('dice de cuánto a cuánto, y si es siempre lo mismo, una vez', () => {
    const filas = v.elDiaFrenteAlObjetivo(dia(rango(1397, 2374)), OBJETIVO);
    assert.equal(filas.length, 4);
    assert.equal(limpio(de(filas, 'energyKcal').da), '1.397 a 2.374 kcal');
    assert.equal(limpio(de(filas, 'energyKcal').objetivo), '2.000 kcal');
    assert.equal(limpio(de(filas, 'fatG').da), '50 g');
  });
  it('la barra empieza en cero, y ni ella ni la marca se salen', () => {
    for (const f of v.elDiaFrenteAlObjetivo(dia(rango(1397, 2374)), OBJETIVO)) {
      assert.ok(0 <= f.desde && f.desde <= f.hasta && f.hasta < 1 && 0 < f.marca && f.marca < 1, f.n);
    }
    const kcal = de(v.elDiaFrenteAlObjetivo(dia(rango(1000, 2000)), OBJETIVO), 'energyKcal');
    cerca(kcal.desde / kcal.hasta, 0.5);
    cerca(kcal.marca, kcal.hasta);
  });
  it('sin objetivo no hay marca; si no se puede sumar, no hay número', () => {
    const sin = de(v.elDiaFrenteAlObjetivo(dia(rango(1397, 2374)), null), 'energyKcal');
    assert.deepEqual([sin.objetivo, sin.marca], [null, null]);
    const roto = de(v.elDiaFrenteAlObjetivo(dia({ tipo: 'falta', faltan: [] }), OBJETIVO), 'energyKcal');
    assert.deepEqual([roto.da, roto.desde, roto.hasta], [null, 0, 0]);
  });
  it('un ingrediente, dos ingredientes', () => {
    assert.deepEqual([1, 2].map((n) => limpio(v.enIngredientes(n))), ['1 ingrediente', '2 ingredientes']);
  });
});

describe('lo que la pantalla no puede hacer', () => {
  const pantalla = leer('nuevo/personas/ficha/nutricion/plan/el-plan.tsx');
  const nueva = leer('nuevo/personas/ficha/nutricion/plan/una-version-nueva.tsx');
  const laQueSePrepara = leer('nuevo/personas/ficha/versiones/la-que-se-prepara.tsx');
  it('no cambia ni activa la que rige: solo empieza otra', () => {
    assert.doesNotMatch(pantalla + nueva + laQueSePrepara, /activarPlan|actualizarBorradorDePlan/);
  });
  it('un segundo intento lleva la misma clave, y se descarta la versión que se vio', () => {
    assert.match(nueva, /crearBorradorDePlan\(token, id, cuerpo, intento\.actual\(JSON\.stringify\(cuerpo\)\)\)/);
    assert.match(laQueSePrepara, /nutricion: \{[^}]*api\.descartarBorradorDePlanNutricional\(\.\.\.que\)/);
    assert.match(laQueSePrepara, /\.descartar\(token, enPreparacion\.planId, enPreparacion\.version, intento\.actual\(/);
  });
});

describe('lo que come hoy, para decidirlo en la charla', async () => {
  const { decidir, paraLlevar } = await import('../src/app/nuevo/personas/ficha/nutricion/plan/para-charlar.ts');
  const comidas = [
    { numero: 1, momento: 'Almuerzo', que: 'Milanesa con puré', detalle: '', texto: 'Almuerzo · Milanesa con puré' },
    { numero: 2, momento: 'Cena', que: 'Empanadas', detalle: '', texto: 'Cena · Empanadas' },
  ];
  it('nada viene elegido, y tocar la elegida la deja sin decidir', () => {
    const uno = decidir(new Map(), 1, 'porcion');
    assert.deepEqual([...uno], [[1, 'porcion']]);
    assert.deepEqual([...decidir(uno, 1, 'cambiar')], [[1, 'cambiar']]);
    assert.deepEqual([...decidir(uno, 1, 'porcion')], []);
    assert.deepEqual([...uno], [[1, 'porcion']], 'no cambia lo que había');
  });
  it('se copia una por renglón, y la que falta decidir va sin nada', () => {
    assert.equal(paraLlevar(comidas, new Map([[1, 'porcion']])), 'Almuerzo · Milanesa con puré: ajustar la porción\nCena · Empanadas');
  });
});
