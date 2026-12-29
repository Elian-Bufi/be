/**
 * Antropometría, en la versión nueva: qué tomas arman el cuerpo en 3D y qué lleva cada una (`ficha/antropometria/a-medida.ts`).
 */
import assert from 'node:assert/strict';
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

const A = await import('../src/app/nuevo/personas/ficha/antropometria/a-medida.ts');

const toma = (id, dia, hora = '12:00') => ({ id, dia, en: `${dia}T${hora}:00.000Z`, autor: 'Alguien', metricas: new Set() });
const TOMAS = [toma('a', '2026-02-10'), toma('b', '2026-06-26'), toma('c', '2026-12-11')];
const medida = (clave, valores, deOtraManera = []) => ({ clave, puntos: Object.entries(valores).map(([t, valor]) => ({ toma: t, valor })), deOtraManera });
const MEDIDAS = [
  medida('talla', { a: 166, c: 166.2 }),
  medida('perimetro-cintura', { a: 84.3, b: 77.1, c: 74.7 }),
  medida('perimetro-cadera', { a: 104, c: 99.7 }),
  medida('perimetro-brazo-relajado', { a: 29 }),
  medida('perimetro-brazo-flexionado', { a: 31 }),
  medida('pliegue-cresta-iliaca', { a: 18 }),
  medida('diametro-torax-anteroposterior', { c: 19 }),
];
const sin = (clave) => MEDIDAS.filter((m) => m.clave !== clave);
const arma = (mas = {}) => A.cuerpoAMedida({ tomas: TOMAS, medidas: MEDIDAS, figura: 'MUJER', edades: [{ dia: '2026-12-11', valor: 31 }], ...mas });

test('cada toma lleva lo que se midió ese día y nada más', () => {
  assert.deepEqual(arma(), {
    tipo: 'cuerpo',
    sexo: 'm',
    // La de junio no tiene cadera ni abdomen. El brazo de diciembre no se completa con el de febrero, y el flexionado no es el relajado.
    tomas: [
      { toma: 'a', dia: '2026-02-10', talla: 166.2, tallaDeEseDia: 166, brazo: 29, cintura: 84.3, cadera: 104, otras: [], p: { cresta: 18 }, d: {} },
      { toma: 'c', dia: '2026-12-11', talla: 166.2, tallaDeEseDia: 166.2, cintura: 74.7, cadera: 99.7, otras: [], p: {}, d: { torax_fondo: 19 } },
    ],
    dias: 3,
    alcanzan: 2,
  });
  assert.equal(arma({ figura: 'HOMBRE' }).sexo, 'h');
});

test('lo que se tomó de otra manera no entra', () => {
  const medidas = [...sin('perimetro-cintura'), medida('perimetro-cintura', { c: 74.7 }, [{ toma: 'a', valor: 84.3 }])];
  assert.deepEqual(arma({ medidas }).tomas.map((t) => t.toma), ['c']);
});

test('lo que ese día se midió de otra manera no se da por no medido', () => {
  const medidas = [...sin('perimetro-brazo-relajado'), medida('perimetro-brazo-relajado', { a: 29 }, [{ toma: 'c', valor: 28 }])];
  assert.deepEqual(arma({ medidas }).tomas.map((t) => [t.brazo, t.otras]), [[29, []], [undefined, ['brazo']]]);
});

test('cuántas tomas van, sin decir que van todas ni desde la primera', () => {
  const dice = (van, alcanzan, dias) => A.cuantasVan({ tomas: Array(van).fill(0), alcanzan, dias });
  assert.equal(dice(5, 5, 5), '');
  assert.equal(dice(6, 14, 14), 'Van 6 de sus 14 tomas, repartidas en el tiempo.');
  assert.equal(dice(5, 5, 14), 'Van 5 de sus 14 tomas: en 9 falta algo para armar el cuerpo.');
  assert.equal(dice(6, 7, 14), 'Van 6 de sus 14 tomas, repartidas en el tiempo; en 7 falta algo para armar el cuerpo.');
  assert.equal(dice(1, 1, 2), 'Va una de sus 2 tomas: en una falta algo para armar el cuerpo.');
});

test('cuando no se puede armar, dice por qué', () => {
  const casos = [
    [{ figura: null }, 'figura'],
    [{ edades: [] }, 'edad'],
    [{ edades: [{ dia: '2026-12-11', valor: 17 }] }, 'menor'],
    [{ medidas: sin('talla') }, 'talla'],
    [{ medidas: [...sin('talla'), medida('talla', { a: 120 })] }, 'talla-afuera'],
    [{ medidas: sin('perimetro-cintura') }, 'medidas'],
    [{ medidas: sin('perimetro-cadera') }, 'medidas'],
    [{ tomas: [] }, 'medidas'],
  ];
  for (const [mas, por] of casos) assert.deepEqual(arma(mas), { tipo: 'no', por });
  for (const frase of Object.values(A.POR_QUE_NO)) assert.match(frase, /^\p{Lu}.+\.$/u);
});

test('dos del mismo día: va la última que alcanza', () => {
  const tomas = [toma('a', '2026-02-10', '10:00'), toma('b', '2026-02-10', '15:00'), toma('c', '2026-02-10', '18:00')];
  const medidas = [medida('talla', { a: 170 }), medida('perimetro-cintura', { a: 80, b: 81, c: 82 }), medida('perimetro-abdomen', { a: 85, b: 86 })];
  assert.deepEqual(arma({ tomas, medidas }).tomas.map((t) => t.toma), ['b']);
});

test('si son muchas, quedan la primera, la última y las que reparten el tiempo', () => {
  const de = (...dias) => dias.map((dia) => ({ dia }));
  const elige = (tomas, cuantas) => A.lasQueEntran(tomas, cuantas).map((t) => t.dia);
  const anio = de('2026-01-01', '2026-01-08', '2026-01-15', '2026-01-22', '2026-05-01', '2026-06-20', '2026-09-01', '2026-10-20', '2026-12-31');
  // A un tercio y a dos tercios del año: 2 de mayo y 31 de agosto.
  assert.deepEqual(elige(anio, 4), ['2026-01-01', '2026-05-01', '2026-09-01', '2026-12-31']);
  assert.deepEqual(elige(anio.slice(0, 3), 4), ['2026-01-01', '2026-01-08', '2026-01-15']);
  const juntasAlFinal = de('2026-01-01', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31');
  const seis = elige(juntasAlFinal, 6);
  assert.equal(new Set(seis).size, 6, 'ninguna sale dos veces');
  assert.deepEqual([...seis].sort(), seis, 'en orden');
  assert.equal(seis[5], '2026-12-31');
});

test('las tomas de antes de los 18 no entran', () => {
  const dias = (edades) => arma({ edades }).tomas?.map((t) => t.dia) ?? arma({ edades }).por;
  assert.deepEqual(dias([{ dia: '2026-02-10', valor: 17 }, { dia: '2026-12-11', valor: 18 }]), ['2026-12-11']);
  // Con una sola edad, anotada al final: en febrero podía tener 17.
  assert.deepEqual(dias([{ dia: '2026-12-11', valor: 18 }]), ['2026-12-11']);
  // Se anotó hace tres años: ya creció.
  assert.deepEqual(dias([{ dia: '2023-12-01', valor: 16 }]), ['2026-02-10', '2026-12-11']);
  assert.equal(A.edadEn([], '2026-02-10'), null);
});

const punto = (date, value) => ({ date, value, quality: 'COMPLETE', partialBucket: false, missing: [], coverage: null });
const lo = (...puntos) => ({ puntos, porDia: new Map(puntos.map((p) => [p.date, p])), objetivos: [], planes: [] });
const sesion = (dia, como = 'hecha') => ({ id: dia + como, dia, como, nombre: 'Día 1', contado: '', ejercicios: [] });

test('sus hábitos: lo que no se sabe no es un cero, y hoy no entra en ningún promedio', () => {
  const comido = { kcal: lo(punto('2026-12-12', 2000), punto('2026-12-14', null), punto('2026-12-15', 900)), proteinas: lo(punto('2026-12-12', 120)), carbohidratos: lo(), grasas: lo() };
  const h = A.losHabitos({ desde: '2026-12-10', leidoDesde: '2026-12-10', hoy: '2026-12-15', comido, sesiones: [sesion('2026-12-13'), sesion('2026-12-13', 'con-cambios'), sesion('2026-12-11', 'no-realizada')] });
  assert.deepEqual(h, {
    dias: [
      { c: null, s: 0, no: true },
      // La que no se hizo no cuenta como que ya había empezado.
      { c: null, s: 0, no: true },
      { c: { kc: 2000, p: 120, h: null, g: null, todo: true }, s: 0, sinSaberS: true },
      { c: null, s: 2 },
      { c: { kc: null, p: null, h: null, g: null, todo: false }, s: 0 },
      { c: { kc: 900, p: null, h: null, g: null, todo: false }, s: 0 },
    ],
    comidas: true,
    sesiones: true,
    minimo: 4,
  });
});

test('sin nada compartido, o sin nada anotado, no hay hábitos', () => {
  const nada = { desde: '2026-12-10', leidoDesde: '2026-12-10', hoy: '2026-12-15' };
  assert.equal(A.losHabitos({ ...nada, comido: null, sesiones: null }), null);
  assert.equal(A.losHabitos({ ...nada, comido: { kcal: lo(), proteinas: lo(), carbohidratos: lo(), grasas: lo() }, sesiones: [] }), null);
  const solo = A.losHabitos({ ...nada, comido: null, sesiones: [sesion('2026-12-14')] });
  assert.deepEqual([solo.comidas, solo.sesiones, solo.dias.length], [false, true, 6]);
});
