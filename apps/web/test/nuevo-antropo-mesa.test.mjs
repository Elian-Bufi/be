/**
 * Antropometría, en la versión nueva: la mesa de una toma nueva (`ficha/antropometria/mesa.ts`). Qué se mide, cuánto vale lo que se
 * escribió con sus repeticiones, cuándo se tomó, y que ni cambiar de protocolo ni seguirla después pierda algo.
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

const M = await import('../src/app/nuevo/personas/ficha/antropometria/mesa.ts');

const ZONA = 'America/Argentina/Buenos_Aires';
const metrica = (clave, familia, unidades) => ({ clave, nombre: clave, familia, unidades });
const COMPLETO = { metricas: [metrica('peso', 'MASA_Y_ESTATURA', ['kg']), metrica('talla', 'MASA_Y_ESTATURA', ['cm']), metrica('pliegue-triceps', 'PLIEGUES', ['mm']), metrica('perimetro-cintura', 'PERIMETROS', ['cm'])] };
const EN_METROS = { metricas: [metrica('peso', 'MASA_Y_ESTATURA', ['kg']), metrica('talla', 'MASA_Y_ESTATURA', ['m'])] };
const VACIA = { dia: '2026-12-25', hora: '14:30', protocolo: 'p1', origen: 'DIRECT_CAPTURE', contexto: '', elegidas: [], otras: [], unidades: {}, escritos: {} };
const mesa = (cambio) => ({ ...VACIA, ...cambio });
const guardada = (measurements, cambio = {}) => ({
  occurredAt: '2026-12-25T17:30:00.000Z',
  context: null,
  measurements: measurements.map(([metric, value, unit]) => ({ metric, magnitude: { value, unit }, origin: 'DIRECT_CAPTURE', protocol: { protocolVersionId: 'p1' } })),
  ...cambio,
});

test('de cada medida se guarda un valor: el que se midió, el promedio de dos o el del medio de tres', () => {
  assert.deepEqual(M.loQueVale(undefined, 'pliegues'), { valor: null, de: 'una', falta: null, difieren: null });
  assert.equal(M.loQueVale(['18,4'], 'pliegues').valor, 18.4);
  assert.deepEqual(M.loQueVale(['18,4', '18,8'], 'pliegues'), { valor: 18.6, de: 'promedio', falta: null, difieren: null });
  assert.equal(M.loQueVale(['18,4', ''], 'pliegues').de, 'una', 'la segunda sin escribir no cuenta');
  assert.deepEqual(M.loQueVale(['18', '22', '19'], 'pliegues'), { valor: 19, de: 'medio', falta: null, difieren: null });
  assert.equal(M.loQueVale(['74,65', '74,7'], 'perimetros').valor, 74.68, 'el promedio, con dos decimales');
});

test('si las dos difieren más de lo que tolera ISAK, se pide una tercera: 5 % en un pliegue, 1 % en lo demás', () => {
  assert.equal(M.loQueVale(['20', '21'], 'pliegues').difieren, null);
  assert.equal(M.loQueVale(['20', '22'], 'pliegues').difieren, 9.5);
  assert.equal(M.loQueVale(['80', '80,8'], 'perimetros').difieren, null);
  assert.equal(M.loQueVale(['80', '82'], 'perimetros').difieren, 2.5);
});

test('si alguna no se entiende, no se guarda ninguna, y se dice cuál', () => {
  const v = M.loQueVale(['18,4', '18,4,2'], 'pliegues');
  assert.equal(v.valor, null);
  assert.equal(v.falta.vez, 1);
  assert.equal(M.loQueVale(['0'], 'pliegues').falta.dice, 'Tiene que ser más que cero.');
});

test('los renglones van en el orden en que se toman, y elegir no esconde lo que ya se escribió', () => {
  const admite = M.loQueAdmite(COMPLETO);
  const claves = (m) => M.losRenglones(m, admite).map((r) => r.clave);
  assert.deepEqual(claves(mesa({ elegidas: ['perimetro-cintura', 'peso', 'pliegue-triceps'] })), ['peso', 'pliegue-triceps', 'perimetro-cintura']);
  assert.deepEqual(claves(mesa({ elegidas: ['peso'], escritos: { 'pliegue-triceps': ['18'], talla: [' '] } })), ['peso', 'pliegue-triceps']);
  assert.ok(admite.some((m) => m.clave === 'diametro-femur'), 'se puede medir algo que el protocolo no declara');
  const [triceps] = M.losRenglones(mesa({ elegidas: ['pliegue-triceps'] }), admite);
  assert.deepEqual([triceps.nombre, triceps.grupo], ['Tricipital', 'pliegues']);
  assert.equal(M.losRenglones(mesa({ otras: [{ nombre: 'Salto', unidad: 'cm' }] }), admite)[0].grupo, 'otras');
});

test('se empieza con lo de la toma anterior; si es la primera, con lo que piden los cálculos de siempre; si no, con el protocolo', () => {
  assert.deepEqual(M.conCualesEmpieza(['peso', 'algo-raro', 'perimetro-cintura'], ['imc'], ['talla'], 'MUJER'), ['peso', 'perimetro-cintura']);
  const pedidas = M.conCualesEmpieza([], ['indice-cintura-cadera'], ['talla'], 'MUJER');
  assert.ok(pedidas.includes('perimetro-cintura') && pedidas.includes('perimetro-cadera') && pedidas.includes('peso'));
  assert.deepEqual(M.conCualesEmpieza([], [], ['peso', 'talla'], 'HOMBRE'), ['peso', 'talla']);
});

test('una que se agregó con su nombre se vuelve a pedir la próxima, y no se repite si ya está en lo guardado', () => {
  const deAntes = [{ metric: 'peso', magnitude: { unit: 'kg' } }, { metric: 'Salto en largo', magnitude: { unit: 'cm' } }];
  assert.deepEqual(M.lasPropias(deAntes, M.loQueAdmite(COMPLETO)), [{ nombre: 'Salto en largo', unidad: 'cm' }]);
  assert.deepEqual(M.lasDelCatalogo(['peso', 'Salto en largo']), ['peso']);
  const nueva = mesa({ otras: [{ nombre: 'Salto en largo', unidad: 'cm' }, { nombre: 'Prensión', unidad: 'kg' }] });
  const vuelta = M.desdeLoGuardado(guardada([['Salto en largo', 185, 'cm']]), nueva, () => M.loQueAdmite(COMPLETO), ZONA);
  assert.deepEqual(vuelta.otras, [{ nombre: 'Salto en largo', unidad: 'cm' }, { nombre: 'Prensión', unidad: 'kg' }]);
  assert.deepEqual(vuelta.escritos, { 'otra:Salto en largo|cm': ['185'] });
});

test('un conjunto reemplaza lo elegido, y una ecuación suelta suma lo que pide y se lleva solo lo suyo', () => {
  const conjuntos = M.losConjuntos('MUJER');
  assert.deepEqual(conjuntos.map((c) => c.clave), ['basico', 'isak-6-pliegues', 'isak-8-pliegues', 'perfil-isak']);
  assert.equal(M.elConjunto([...conjuntos[1].medidas].reverse(), conjuntos), 'isak-6-pliegues');
  assert.equal(M.elConjunto(['peso'], conjuntos), null);
  const con = M.tocarUnaSuelta(['peso', 'talla', 'edad', 'pliegue-triceps'], 'durnin-womersley', 'MUJER');
  assert.ok(M.lasPrendidas(con, 'MUJER').includes('durnin-womersley'));
  assert.deepEqual(M.tocarUnaSuelta(con, 'durnin-womersley', 'MUJER').sort(), ['edad', 'peso', 'talla']);
  const dos = M.tocarUnaSuelta(con, 'jackson-pollock-3', 'MUJER');
  assert.ok(M.tocarUnaSuelta(dos, 'jackson-pollock-3', 'MUJER').includes('pliegue-triceps'), 'el tríceps lo sigue usando la otra');
});

test('dónde va: el aro, el punto o de atrás; y un diámetro no está en la figura', () => {
  const de = (clave, grupo, sitio) => M.dondeVa({ clave, grupo }, sitio);
  assert.equal(de('perimetro-cintura', 'perimetros', { posterior: false }), 'La cinta va donde está el aro.');
  assert.match(de('pliegue-triceps', 'pliegues', { posterior: true }), /de atrás/);
  assert.match(de('pliegue-cresta-iliaca', 'pliegues', { posterior: false }), /punto\. Inmediatamente por encima/);
  assert.match(de('diametro-femur', 'diametros', null), /la figura no lo marca/);
  assert.equal(de('peso', 'basicas', null), null);
});

test('se pasa la vuelta entera y después la segunda; la tercera aparece si las dos no coinciden, y no mientras se escribe', () => {
  const [peso, triceps, edad] = [{ clave: 'peso', grupo: 'basicas' }, { clave: 'pliegue-triceps', grupo: 'pliegues' }, { clave: 'edad', grupo: 'basicas' }];
  const m = { escritos: { 'pliegue-triceps': ['18', '22'], peso: ['63,5', '63,5'] } };
  assert.equal(M.cuantasVeces(m, triceps, 2, null), 3);
  assert.equal(M.cuantasVeces(m, triceps, 2, { clave: 'pliegue-triceps', vez: 1 }), 2);
  assert.equal(M.cuantasVeces(m, triceps, 2, { clave: 'peso', vez: 1 }), 3);
  assert.equal(M.cuantasVeces(m, peso, 2, null), 2);
  assert.equal(M.cuantasVeces(m, edad, 2, null), 1, 'la edad no se mide dos veces');
  assert.equal(M.cuantasVeces({ escritos: { peso: ['63,5', ''] } }, peso, 1, null), 2, 'la que se agregó a mano');
  assert.deepEqual(M.sinLosVacios({ peso: ['63,5', ''], talla: ['', '166'] }), { peso: ['63,5'], talla: ['', '166'] });
  const orden = M.elOrden([peso, triceps, edad], (c) => M.cuantasVeces(m, { peso, 'pliegue-triceps': triceps, edad }[c], 2, null));
  assert.deepEqual(orden.map((x) => `${x.clave} ${x.vez}`), ['peso 0', 'pliegue-triceps 0', 'edad 0', 'peso 1', 'pliegue-triceps 1', 'pliegue-triceps 2']);
});

test('la diferencia con la vez pasada lleva los decimales del que más tiene', () => {
  assert.equal(M.laDiferencia(62.8, 63.5), '−0,7');
  assert.equal(M.laDiferencia(64, 63.5), '+0,5');
  assert.equal(M.laDiferencia(63.5, 63.5), 'igual');
  assert.equal(M.laDiferencia(18.65, 18.4), '+0,25');
});

test('mientras se mide se ven las cuentas que se siguen, con cuánto tienen de lo que piden', () => {
  const e = { sexo: 'MUJER', conversion: 'SIRI' };
  const metodo = (key, metric) => ({ key, status: 'SELECTABLE', output: { metric } });
  const catalogo = [metodo('MET-IMC', 'imc'), metodo('MET-ICC', 'indice-cintura-cadera')];
  const suya = M.lasQueSeSiguen(['imc'], [{ ...catalogo[0], key: 'no-es-de-ninguna' }], e);
  assert.deepEqual(suya, []);
  const cuentas = M.lasCuentas(['imc', 'cintura-cadera'], { peso: 63.5, talla: 166.2, 'perimetro-cintura': 74.7 }, [], e);
  assert.deepEqual(cuentas.map((c) => [c.clave, c.valor?.replaceAll('\u00a0', ' ') ?? null, c.tiene, c.pide]), [['imc', '23,0 kg/m²', 2, 2], ['cintura-cadera', null, 1, 2]]);
  assert.deepEqual(M.lasCuentas([], {}, ['peso', 'talla'], e).map((c) => c.clave), ['imc'], 'sin nada que se siga, las que van a salir con lo elegido');
  assert.equal(M.conQueConversion([{ familia: 'calculos', manera: 'Durnin y Womersley, mujeres · Brožek' }]), 'BROZEK');
  assert.equal(M.conQueConversion([]), 'SIRI');
});

test('la vez pasada es la última antes de esta, en la misma unidad', () => {
  const o = (en, valor, unidad = 'kg') => ({ en, fecha: en.slice(0, 10), valor, unidad });
  const medidas = [{ clave: 'peso', todas: [o('2026-10-01T12:00:00Z', 64), o('2026-12-01T12:00:00Z', 63.5), o('2026-11-01T12:00:00Z', 140, 'lb')] }];
  assert.deepEqual(M.laVezPasada(medidas, 'peso', 'kg', '2026-12-25T12:00:00Z'), { valor: 63.5, dia: '2026-12-01' });
  assert.deepEqual(M.laVezPasada(medidas, 'peso', 'kg', '2026-11-15T12:00:00Z'), { valor: 64, dia: '2026-10-01' }, 'una toma con fecha vieja se mira contra las de antes');
  assert.equal(M.laVezPasada(medidas, 'talla', 'cm', '2026-12-25T12:00:00Z'), null);
});

test('la hora se lee como la escribe cada uno, y el momento va en el horario de BE', () => {
  assert.deepEqual(['14:30', '14.30', '1430', '9', '9 hs', '09:05'].map(M.leerHora), ['14:30', '14:30', '14:30', '09:00', '09:00', '09:05']);
  assert.deepEqual(['24:00', '14:75', 'tarde', ''].map(M.leerHora), [null, null, null, null]);
  assert.equal(M.elInstante('2026-12-25', '14:30', ZONA), '2026-12-25T17:30:00.000Z');
  assert.equal(M.elInstante('2026-12-25', '23:30', ZONA), '2026-12-26T02:30:00.000Z');
  assert.deepEqual(M.elMomentoDe('2026-12-26T02:30:00.000Z', ZONA), { dia: '2026-12-25', hora: '23:30' });
  assert.equal(M.esFutura(mesa({ hora: '14:31' }), ZONA, Date.parse('2026-12-25T17:30:59Z')), true);
  assert.equal(M.esFutura(mesa({}), ZONA, Date.parse('2026-12-25T17:30:59Z')), false);
});

test('el calendario empieza el lunes, y correrse de mes no inventa un 31', () => {
  const { titulo, semanas } = M.elMes('2026-12-25');
  assert.equal(titulo, 'diciembre de 2026');
  assert.equal(semanas.length, 5);
  assert.deepEqual(semanas[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.deepEqual(semanas[4].slice(0, 5), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null]);
  assert.equal(M.correrElMes('2026-03-31', -1), '2026-02-28');
  assert.equal(M.correrElMes('2026-12-31', 1), '2027-01-31');
  assert.equal(M.correrElDia('2026-12-31', 1), '2027-01-01');
});

test('se manda lo que se midió, con su unidad, y lo que falta no se manda', () => {
  const admite = M.loQueAdmite(COMPLETO);
  const m = mesa({ elegidas: ['peso', 'talla', 'pliegue-triceps'], otras: [{ nombre: 'Salto', unidad: 'cm' }], contexto: '  En ayunas ', escritos: { peso: ['63,5'], 'pliegue-triceps': ['18', '19'], 'otra:Salto|cm': ['31'] } });
  const c = M.elContenido(m, M.losRenglones(m, admite), ZONA);
  assert.deepEqual(c.directMeasurements, [
    { metricCode: 'peso', value: 63.5, unit: 'kg' },
    { metricCode: 'pliegue-triceps', value: 18.5, unit: 'mm' },
    { metricCode: 'Salto', value: 31, unit: 'cm' },
  ]);
  assert.equal(c.professionalNotes, 'En ayunas');
  assert.deepEqual(M.losValores(m, M.losRenglones(m, admite)), { peso: 63.5, 'pliegue-triceps': 18.5 });
});

test('seguirla después la trae como estaba, y lo que se vuelve a mandar es lo mismo', () => {
  const admite = () => M.loQueAdmite(COMPLETO);
  const g = guardada([['peso', 63.5, 'kg'], ['talla', 1.66, 'm'], ['Salto', 31, 'cm']], { context: 'En ayunas' });
  const vuelta = M.desdeLoGuardado(g, mesa({ elegidas: ['peso', 'perimetro-cintura'], dia: '2026-12-30' }), admite, ZONA);
  assert.deepEqual([vuelta.dia, vuelta.hora, vuelta.contexto], ['2026-12-25', '14:30', 'En ayunas']);
  assert.deepEqual(vuelta.escritos.peso, ['63,5']);
  assert.deepEqual(vuelta.otras, [{ nombre: 'talla', unidad: 'm' }, { nombre: 'Salto', unidad: 'cm' }], 'BE no convierte: en otra unidad es otra medida');
  const c = M.elContenido(vuelta, M.losRenglones(vuelta, admite()), ZONA);
  assert.equal(M.esLoMismo(g, c), true);
  assert.equal(M.esLoMismo(guardada([['peso', 63.4, 'kg']]), c), false);
});

test('cambiar de protocolo no pierde nada, ni a la ida ni a la vuelta', () => {
  const [de, a] = [M.loQueAdmite(COMPLETO), M.loQueAdmite(EN_METROS)];
  const m = mesa({ elegidas: ['peso', 'talla'], escritos: { peso: ['63,5'], talla: ['166'] } });
  const ida = M.conOtroProtocolo(m, 'p2', de, a);
  assert.deepEqual(ida.otras, [{ nombre: 'talla', unidad: 'cm' }]);
  assert.deepEqual(ida.escritos, { peso: ['63,5'], 'otra:talla|cm': ['166'] });
  const vuelta = M.conOtroProtocolo(ida, 'p1', a, de);
  assert.deepEqual(vuelta.escritos, { peso: ['63,5'], talla: ['166'] });
  assert.deepEqual(vuelta.otras, []);
});

test('hay algo sin guardar cuando cambia lo que se guarda, no cuando se elige qué medir', () => {
  const m = mesa({ escritos: { peso: ['63,5'] } });
  assert.equal(M.laFirma(m), M.laFirma(mesa({ elegidas: ['talla'], escritos: { talla: [''], peso: ['63,5'] } })));
  assert.notEqual(M.laFirma(m), M.laFirma(mesa({ escritos: { peso: ['63,6'] } })));
  assert.notEqual(M.laFirma(m), M.laFirma(mesa({ escritos: { peso: ['63,5'] }, hora: '15:00' })));
});

test('si la vez pasada se midió poco, se ofrece la más completa de los últimos seis meses', () => {
  const entera = ['peso', 'talla', 'edad', 'perimetro-cintura', 'perimetro-cadera', 'pliegue-triceps'];
  const toma = (dia, metricas) => ({ dia, metricas: new Set(metricas) });
  const tomas = [toma('2026-01-10', [...entera, 'perimetro-muslo']), toma('2026-09-10', entera), toma('2026-11-14', [...entera, 'Salto en largo']), toma('2026-12-11', ['peso', 'talla'])];
  const hay = M.laMasCompleta(tomas, ['peso', 'talla'], '2026-12-26');
  assert.equal(hay.toma.dia, '2026-11-14', 'entre dos iguales, la más nueva; la de enero ya es vieja');
  assert.deepEqual(hay.medidas, entera, 'solo las del catálogo');
  assert.equal(M.laMasCompleta(tomas, entera, '2026-12-26'), null, 'ya están todas');
  assert.equal(M.laMasCompleta(tomas, entera.slice(0, 3), '2026-12-26'), null, 'tres de más no alcanzan');
  assert.equal(M.laMasCompleta(tomas.slice(0, 3), ['peso'], '2026-12-26'), null, 'si es la última, lo que falta se sacó a propósito');
  assert.equal(M.laMasCompleta([], [], '2026-12-26'), null);
});

test('la edad de antes es la última que vale, aunque no sea de la última toma', () => {
  const punto = (n, dia, value) => ({ sourceId: `e${n}`, sourceEvaluationId: `t${n}`, occurredAt: `${dia}T15:00:00.000Z`, recordedAt: `${dia}T15:00:00.000Z`, value, unit: 'años', dataClass: 'MEASURED', comparabilityGroup: 'g', correctionState: 'EFFECTIVE' });
  const evolucion = (metricCode, ...series) => [{ period: { timeZone: ZONA }, partialView: false, metrics: [{ metricCode, series, comparability: { groups: [{ comparabilityGroup: 'g', protocolVersionId: 'p1', methodVersionId: null, unit: 'años' }] } }] }];
  const dos = evolucion('edad', punto(1, '2026-08-21', 30), punto(2, '2026-10-30', 31));
  assert.deepEqual(M.laUltimaEdad(dos, '2026-12-26T12:00:00.000Z'), { valor: 31, dia: '2026-10-30' });
  assert.deepEqual(M.laUltimaEdad(dos, '2026-09-10T12:00:00.000Z'), { valor: 30, dia: '2026-08-21' }, 'si se carga una de antes, la que había entonces');
  assert.equal(M.laUltimaEdad(evolucion('peso', punto(3, '2026-12-19', 70)), '2026-12-26T12:00:00.000Z'), null);
});

test('la unidad que se eligió para lo que todavía no se midió se conserva', () => {
  const sigue = M.desdeLoGuardado(guardada([['peso', 63.5, 'kg']]), mesa({ unidades: { talla: 'm' } }), () => COMPLETO.metricas, ZONA);
  assert.deepEqual(sigue.unidades, { talla: 'm', peso: 'kg' });
});

test('tras un corte al crear, una toma empezada desde otro lado no se pisa', async () => {
  const contenido = (medidas, cambio = {}) => ({ occurredAt: '2026-12-25T17:30:00.000Z', specificationVersionId: 'p1', source: { type: 'DIRECT_CAPTURE' }, directMeasurements: medidas.map(([metricCode, value, unit]) => ({ metricCode, value, unit })), professionalNotes: null, ...cambio });
  const mandado = contenido([['peso', 63.5, 'kg']]);
  // No apareció ninguna: la que se mandó no llegó, se crea.
  assert.equal(M.queAparecio(null, mandado, mandado), 'ninguna');
  // Apareció la que se mandó: es la de acá, y se sigue sobre esa aunque después se haya escrito algo más.
  assert.equal(M.queAparecio(guardada([['peso', 63.5, 'kg']]), mandado, mandado), 'la-de-aca');
  assert.equal(M.queAparecio(guardada([['peso', 63.5, 'kg']]), mandado, contenido([['peso', 63.5, 'kg'], ['talla', 166, 'cm']])), 'la-de-aca');
  // Apareció otra, distinta de lo que se mandó y de lo que hay acá: es de otro lado y no se pisa.
  assert.equal(M.queAparecio(guardada([['peso', 70, 'kg']]), mandado, mandado), 'de-otro-lado');
  assert.equal(M.queAparecio(guardada([['peso', 63.5, 'kg']], { context: 'En ayunas' }), mandado, mandado), 'de-otro-lado', 'la nota también cuenta');
  // Apareció otra que no es la que se mandó, pero dice lo mismo que hay acá ahora: ya está guardada.
  const ahora = contenido([['peso', 63.5, 'kg'], ['talla', 166, 'cm']]);
  assert.equal(M.queAparecio(guardada([['peso', 63.5, 'kg'], ['talla', 166, 'cm']]), mandado, ahora), 'ya-guardada');
  // Sin saber qué se mandó, ninguna se toma por propia.
  assert.equal(M.queAparecio(guardada([['peso', 63.5, 'kg']]), null, contenido([['peso', 70, 'kg']])), 'de-otro-lado');

  const { readFile } = await import('node:fs/promises');
  const codigo = await readFile(new URL('../src/app/nuevo/datos/toma-nueva.ts', import.meta.url), 'utf8');
  // Se guarda con qué se mandó a crear, y es eso lo que decide.
  assert.match(codigo, /enDuda\.set\(personaId, c\)/);
  assert.match(codigo, /queAparecio\(hay\.empezada, mandado \?\? null, c\)/);
});
