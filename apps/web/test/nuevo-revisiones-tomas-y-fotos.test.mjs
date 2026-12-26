/**
 * Lo que se vio en dos tomas o en dos fotos (`app/nuevo/personas/ficha/revisiones/mesa/dos-tomas-y-dos-fotos.ts`): con cuáles empieza,
 * qué pasa al cambiarlas y que lo que se arma lo acepte el contrato de verdad.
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

const T = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/dos-tomas-y-dos-fotos.ts');
const R = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/reglas.ts');
const D = await import('../../../packages/domain/dist/index.js');

const HOY = '2026-12-26';
const id = (n) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;
const [VIEJA, MEDIA, NUEVA, CORTA] = [1, 2, 3, 4].map(id);
const DIAS = { [VIEJA]: '2026-08-10', [MEDIA]: '2026-10-30', [NUEVA]: '2026-12-14', [CORTA]: '2026-12-20' };
const tomas = (...ids) => ids.map((i) => ({ id: i, dia: DIAS[i], en: `${DIAS[i]}T15:00:00.000Z`, autor: 'Lic.', metricas: new Set() }));
/** Una medida con lo que dio en cada toma. */
const medida = (clave, valores, familia = 'perimetros') => {
  const puntos = Object.entries(valores)
    .map(([toma, valor]) => ({ toma, dia: DIAS[toma], en: `${DIAS[toma]}T15:00:00.000Z`, valor, corregido: false, reportado: false }))
    .sort((a, b) => a.dia.localeCompare(b.dia));
  return { clave, familia, nombre: clave, completo: clave, metodo: null, unidad: 'cm', decimales: 1, puntos, manera: '', deOtraManera: [], todas: [], maneras: new Map(), sinValor: new Map() };
};
const PESO = medida('peso', { [VIEJA]: 70, [MEDIA]: 68, [NUEVA]: 66, [CORTA]: 65.5 }, 'basicas');
const CINTURA = medida('perimetro-cintura', { [VIEJA]: 80, [NUEVA]: 75 });
const CADERA = medida('perimetro-cadera', { [VIEJA]: 100, [MEDIA]: 99, [NUEVA]: 98 });
const TALLA = medida('talla', { [VIEJA]: 165, [CORTA]: 165 }, 'basicas');
const GRASA = medida('porcentaje-de-grasa', { [VIEJA]: 30, [NUEVA]: 28 }, 'calculos');
const MEDIDAS = [PESO, TALLA, CINTURA, CADERA, GRASA];
const escrito = (v) => ({ ...v, title: 'Bajó la cintura', explanation: 'Cinco centímetros menos.' });
const informe = (v) => D.InformeDeRevisionSchema.parse(D.informeParaGuardar({ findings: [v], recap: D.RECAP_POR_DEFECTO }));
const sinProblemas = (v) => assert.deepEqual(D.problemasDelInforme(informe(v), 'REGISTRO'), []);

test('dos tomas: la última y la anterior con la que hay qué restar, con las medidas que se comparan', () => {
  const v = T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), MEDIDAS, HOY);
  assert.deepEqual(v.evidence, { kind: 'FIGURE', currentTakeId: NUEVA, comparedTakeId: MEDIA, measures: ['peso', 'perimetro-cadera'] });
  sinProblemas(escrito(v));
  // Sin nada en común con la anterior, se busca una más atrás. La talla sola no cuenta.
  const sueltas = [medida('perimetro-cintura', { [VIEJA]: 80, [NUEVA]: 75 }), medida('perimetro-muslo', { [MEDIA]: 55 }), medida('talla', { [MEDIA]: 165, [NUEVA]: 165 }, 'basicas')];
  assert.equal(T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), sueltas, HOY).evidence.comparedTakeId, VIEJA);
});

test('las tomas de después del período no entran, salvo que sin ellas no haya dos', () => {
  assert.equal(T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA, CORTA), MEDIDAS, '2026-12-15').evidence.currentTakeId, NUEVA);
  assert.equal(T.vistoEnTomas(tomas(VIEJA, NUEVA), MEDIDAS, '2026-09-01').evidence.currentTakeId, NUEVA);
  assert.equal(T.vistoEnTomas(tomas(NUEVA), MEDIDAS, HOY), null);
  assert.equal(T.vistoEnTomas([], [], HOY), null);
});

test('lo que se calcula no se ofrece: la figura lleva lo que se midió', () => {
  const claves = T.lasQueSeOfrecen(MEDIDAS, { currentTakeId: NUEVA, comparedTakeId: VIEJA }).map((p) => p.medida.clave);
  assert.deepEqual(claves, ['peso', 'talla', 'perimetro-cintura', 'perimetro-cadera']);
});

test('al cambiar una toma, la más nueva sigue siendo la segunda; las medidas y lo señalado van con ella', () => {
  const todas = tomas(VIEJA, MEDIA, NUEVA);
  let v = T.vistoEnTomas(todas, MEDIDAS, HOY);
  v = T.senalar(v, 'perimetro-cadera');
  assert.deepEqual(v.signals, [{ kind: 'POINT', at: { kind: 'TAKE', takeId: NUEVA }, siteKey: 'perimetro-cadera', label: null }]);
  sinProblemas(escrito(v));
  // La segunda pasa a ser más vieja que la primera: se dan vuelta.
  const cruzada = T.conOtraToma(v, 'despues', VIEJA, todas, MEDIDAS);
  assert.deepEqual([cruzada.evidence.comparedTakeId, cruzada.evidence.currentTakeId], [VIEJA, MEDIA]);
  assert.equal(cruzada.signals[0].at.takeId, MEDIA);
  sinProblemas(escrito(cruzada));
  const derecha = T.conOtraToma(v, 'antes', VIEJA, todas, MEDIDAS);
  assert.deepEqual([derecha.evidence.comparedTakeId, derecha.evidence.currentTakeId], [VIEJA, NUEVA]);
  // La misma que ya está del otro lado: no cambia nada.
  assert.equal(T.conOtraToma(v, 'antes', NUEVA, todas, MEDIDAS), v);
});

test('cambiar una que ya no está pone la nueva en su lugar', () => {
  const v = { ...T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), MEDIDAS, HOY), evidence: { kind: 'FIGURE', currentTakeId: NUEVA, comparedTakeId: id(9), measures: ['peso'] } };
  assert.deepEqual(T.conOtraToma(v, 'antes', MEDIA, tomas(VIEJA, MEDIA, NUEVA), MEDIDAS).evidence, { kind: 'FIGURE', currentTakeId: NUEVA, comparedTakeId: MEDIA, measures: ['peso'] });
  const sinLaSegunda = { ...v, evidence: { ...v.evidence, currentTakeId: id(9), comparedTakeId: MEDIA } };
  assert.deepEqual(T.conOtraToma(sinLaSegunda, 'despues', NUEVA, tomas(MEDIA, NUEVA), MEDIDAS).evidence.currentTakeId, NUEVA);
});

test('las medidas: siempre queda una, no se repiten, y la que se saca se lleva su letra', () => {
  let v = T.senalar(T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), MEDIDAS, HOY), 'peso');
  assert.equal(T.letraDeLaMedida(v, ['C'], 'peso'), 'C');
  assert.equal(T.letraDeLaMedida(v, ['C'], 'perimetro-cadera'), null);
  v = T.conMedidas(v, ['perimetro-cadera', 'perimetro-cadera']);
  assert.deepEqual([v.evidence.measures, v.signals], [['perimetro-cadera'], []]);
  assert.equal(T.conMedidas(v, []), v);
  assert.equal(T.senalar(T.senalar(v, 'perimetro-cadera'), 'perimetro-cadera').signals.length, 0);
  assert.equal(T.senalar(v, 'peso'), v, 'una que no se muestra no se señala');
});

const chequeo = (n, fecha, ...poses) => ({ id: id(n), fecha, fotos: poses.map((pose) => ({ fotoId: `${n}-${pose}`, pose })) });
const CHEQUEOS = [chequeo(5, '2026-09-01', 'FRONT', 'SIDE'), chequeo(6, '2026-10-15', 'FRONT'), chequeo(7, '2026-12-10', 'FRONT', 'SIDE')];

test('dos fotos: la primera y la última de una pose que tenga dos', () => {
  const v = T.vistoEnFotos(CHEQUEOS);
  assert.deepEqual(v.evidence, { kind: 'PHOTOS', pose: 'FRONT', checkAId: id(5), checkBId: id(7), mode: 'SIDE_BY_SIDE' });
  sinProblemas(escrito(v));
  assert.equal(T.vistoEnFotos([]), null);
  assert.equal(T.vistoEnFotos([CHEQUEOS[0]]), null);
  assert.equal(T.vistoEnFotos([chequeo(5, '2026-09-01', 'FRONT'), chequeo(6, '2026-10-15', 'BACK')]), null, 'de poses distintas no se comparan');
  assert.deepEqual(T.posesDeADos(CHEQUEOS, ['FRONT', 'SIDE', 'BACK']), ['FRONT', 'SIDE']);
});

test('al cambiar de pose se quedan los días si se puede, y la manera no cambia', () => {
  let v = T.conManera(T.conOtrasFotos(T.vistoEnFotos(CHEQUEOS), CHEQUEOS, { antes: id(6) }), 'CURTAIN');
  assert.deepEqual([v.evidence.checkAId, v.evidence.checkBId], [id(6), id(7)]);
  v = T.conOtrasFotos(v, CHEQUEOS, { pose: 'SIDE' });
  assert.deepEqual(v.evidence, { kind: 'PHOTOS', pose: 'SIDE', checkAId: id(5), checkBId: id(7), mode: 'CURTAIN' });
  sinProblemas(escrito(v));
});

test('una foto retirada o una toma que ya no está se dicen, no se cambian solas, y no dejan registrar', () => {
  const v = escrito(T.vistoEnFotos(CHEQUEOS));
  const quedan = CHEQUEOS.slice(1);
  assert.deepEqual(T.losLados(v.evidence, quedan), [{ foto: null, dia: null }, { foto: '7-FRONT', dia: '2026-12-10' }]);
  assert.match(T.porQueYaNoEsta(v, { tomas: null, chequeos: quedan }), /fotos/);
  assert.match(T.porQueYaNoEsta(v, { tomas: null, chequeos: [] }), /fotos/);
  assert.equal(T.porQueYaNoEsta(v, { tomas: null, chequeos: CHEQUEOS }), null);
  assert.equal(T.porQueYaNoEsta(v, { tomas: null, chequeos: null }), null, 'sin haberlas leído no se sabe');
  const t = escrito(T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), MEDIDAS, HOY));
  assert.match(T.porQueYaNoEsta(t, { tomas: tomas(VIEJA, NUEVA), chequeos: null }), /tomas/);
  const e = R.sumarVisto(R.enBlanco({ desde: '2026-12-14', hasta: HOY }), v);
  const falta = (chequeos) => R.loQueFalta(e, { conInforme: true, delObjetivo: [], hoy: HOY, porQueYaNoEsta: (x) => T.porQueYaNoEsta(x, { tomas: null, chequeos }) }).filter((f) => f.lugar.endsWith('-evidencia')).length;
  assert.deepEqual([falta(CHEQUEOS), falta(quedan)], [0, 1]);
});

test('lo que es de después del período se dice, y no se saca', () => {
  const sinEspacios = (t) => t?.replaceAll('\u00a0', ' ') ?? null;
  const todas = tomas(VIEJA, MEDIA, NUEVA, CORTA);
  const hay = { tomas: todas, chequeos: CHEQUEOS };
  const t = T.vistoEnTomas(todas, MEDIDAS, '2026-12-15');
  assert.equal(T.porQueEsPosterior(t, hay, '2026-12-15', HOY), null, 'las dos entran');
  assert.equal(T.porQueEsPosterior(t, hay, '2026-12-14', HOY), null, 'el último día del período es del período');
  // Se eligió a mano una de después.
  const aMano = T.conOtraToma(t, 'despues', CORTA, todas, MEDIDAS);
  assert.equal(aMano.evidence.currentTakeId, CORTA, 'sigue elegida');
  assert.equal(sinEspacios(T.porQueEsPosterior(aMano, hay, '2026-12-15', HOY)), 'La toma del 20 dic es de después del período que revisás.');
  // Sin las de después no había dos: se comparan igual, y se dice.
  const solas = T.vistoEnTomas(tomas(VIEJA, NUEVA), MEDIDAS, '2026-09-01');
  assert.equal(sinEspacios(T.porQueEsPosterior(solas, { tomas: tomas(VIEJA, NUEVA), chequeos: null }, '2026-09-01', HOY)), 'La toma del 14 dic es de después del período que revisás.');
  assert.equal(sinEspacios(T.porQueEsPosterior(solas, { tomas: tomas(VIEJA, NUEVA), chequeos: null }, '2026-08-01', HOY)), 'Las dos tomas son de después del período que revisás.');
  assert.equal(T.porQueEsPosterior(solas, { tomas: null, chequeos: null }, '2026-08-01', HOY), null, 'sin haberlas leído no se sabe');
  assert.equal(T.porQueEsPosterior({ evidence: { ...solas.evidence, currentTakeId: id(9) } }, { tomas: tomas(VIEJA, NUEVA), chequeos: null }, '2026-09-01', HOY), null, 'la que ya no está se dice de otra manera');
  // Dos fotos.
  const f = T.vistoEnFotos(CHEQUEOS);
  assert.equal(T.porQueEsPosterior(f, hay, HOY, HOY), null);
  assert.equal(sinEspacios(T.porQueEsPosterior(f, hay, '2026-12-01', HOY)), 'La foto del 10 dic es de después del período que revisás.');
  assert.equal(sinEspacios(T.porQueEsPosterior(f, hay, '2026-08-01', HOY)), 'Las dos fotos son de después del período que revisás.');
  assert.equal(T.porQueEsPosterior(f, { tomas: null, chequeos: null }, '2026-08-01', HOY), null);
});

test('los dos días, dichos como en toda la ficha', () => {
  const t = T.vistoEnTomas(tomas(VIEJA, MEDIA, NUEVA), MEDIDAS, HOY);
  assert.equal(T.losDosDias(t, { tomas: tomas(VIEJA, MEDIA, NUEVA), chequeos: null }, HOY).replaceAll('\u00a0', ' '), '30 oct y 14 dic');
  assert.equal(T.losDosDias(t, { tomas: null, chequeos: null }, HOY), '');
  // Dos tomas el mismo día: se dicen con la hora.
  const [maniana, tarde] = [{ ...tomas(MEDIA)[0], hora: '9:10' }, { ...tomas(MEDIA)[0], id: CORTA, hora: '18:40' }];
  const delDia = { evidence: { kind: 'FIGURE', currentTakeId: CORTA, comparedTakeId: MEDIA, measures: ['peso'] } };
  assert.equal(T.losDosDias(delDia, { tomas: [maniana, tarde], chequeos: null }, HOY).replaceAll('\u00a0', ' '), '30 oct, 9:10 y 30 oct, 18:40');
  assert.equal(T.losDosDias(T.vistoEnFotos(CHEQUEOS), { tomas: null, chequeos: CHEQUEOS }, HOY).replaceAll('\u00a0', ' '), '1 sept y 10 dic');
});
