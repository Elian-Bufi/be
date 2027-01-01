/**
 * Entrenamiento de una persona, en la versión nueva: qué hizo, cómo cambió cada ejercicio y qué trabajó (`ficha/entrenamiento/lectura.ts`),
 * y lo que guarda la dirección (`direccion.ts`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMINATA, PERSONA, PLANCHA, PRENSA, REMO, SENTADILLA, kg, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
const Dir = await import('../src/app/nuevo/personas/ficha/entrenamiento/direccion.ts');

const U = '\u00a0';
const HOY = '2026-12-25';
const de = (s, clave) => s.ejercicios.find((e) => e.clave === `e:${clave}`);

test('una corrección rige: sus series son las que cuentan, y lo que falta no es cero', () => {
  const [s] = L.loQueHizo([
    sesion('2026-12-02', [[SENTADILLA, [serie(kg(40), 8, 2), serie(kg(40), null)]], [REMO, null], [CAMINATA, '15 minutos de caminata']], {
      correccion: { motivo: 'Eran 50.', ejercicios: [[SENTADILLA, [serie(kg(50), 8, 2), serie(kg(50), null)]], [REMO, null], [CAMINATA, '15 minutos de caminata']] },
    }),
  ]);
  assert.equal(s.hecha, true);
  assert.deepEqual(de(s, SENTADILLA).series.map((x) => [x.carga.value, x.repeticiones, x.rir]), [[50, 8, 2], [50, null, null]]);
  assert.equal(de(s, REMO).registrado, false);
  assert.deepEqual([de(s, CAMINATA).series.length, de(s, CAMINATA).enUnaFrase], [0, '15 minutos de caminata']);
});

test('la que no pudo hacer se separa de la hecha, con su motivo; y de la más nueva a la más vieja', () => {
  const sesiones = L.loQueHizo([sesion('2026-12-02', [[SENTADILLA, [serie(kg(40), 8)]]]), sesion('2026-12-04', [[SENTADILLA, null]], { noPudo: 'Un viaje.' })]);
  assert.deepEqual(sesiones.map((s) => [s.fecha, s.hecha, s.noPudo, s.motivo]), [['2026-12-04', false, true, 'Un viaje.'], ['2026-12-02', true, false, null]]);
  assert.equal(L.comoCambioCadaUno(sesiones)[0].sesiones, 1, 'la que no hizo no es una sesión de ese ejercicio');
});

test('si hizo otro ejercicio, es ese el que se sigue, y dice en lugar de cuál', () => {
  const [s] = L.loQueHizo([sesion('2026-12-02', [[SENTADILLA, { otro: PRENSA, series: [serie(kg(100), 10)] }]])]);
  assert.deepEqual([s.ejercicios[0].nombre, s.ejercicios[0].enLugarDe], ['Prensa', 'Sentadilla trasera con barra']);
  assert.notEqual(s.ejercicios[0].clave, `e:${SENTADILLA}`);
});

test('la carga de una sesión es la de su serie más pesada; las aproximaciones no cuentan', () => {
  const sesiones = L.loQueHizo([
    sesion('2026-11-02', [[SENTADILLA, [serie(kg(60), 5, null, { setKind: 'WARM_UP' }), serie(kg(45), 8), serie(kg(50), 6)]]]),
    sesion('2026-12-02', [[SENTADILLA, [serie(kg(52.5), 6), serie(kg(47.5), 8)]]]),
  ]);
  const [c] = L.comoCambioCadaUno(sesiones);
  assert.deepEqual([c.medida, c.puntos.map((p) => p.valor), c.ultima], ['kg', [50, 52.5], '2026-12-02']);
  assert.deepEqual(L.hastaEl(c, '2026-11-20').ultimo.valor, 50);
  assert.equal(L.hastaEl(c, '2026-10-01'), null, 'antes de la primera no hay nada que decir');
});

test('a igual carga, habla la de más repeticiones, venga antes o después', () => {
  const de2 = (...series) => L.comoCambioCadaUno(L.loQueHizo([sesion('2026-12-02', [[SENTADILLA, series]])]))[0].puntos[0].repeticiones;
  assert.deepEqual([de2(serie(kg(50), 10), serie(kg(50), 8)), de2(serie(kg(50), 8), serie(kg(50), 10))], [10, 10]);
});

test('sin carga se sigue por el tiempo o por las repeticiones; anotado en una frase, por la frase', () => {
  const por = (...hizo) => L.comoCambioCadaUno(L.loQueHizo(hizo.map((h, i) => sesion(`2026-12-0${i + 1}`, [[PLANCHA, h]]))))[0];
  assert.deepEqual([por([serie(null, null, null, { durationSeconds: 35 })]).medida, por([serie(null, 12)]).medida], ['s', 'rep']);
  const frase = por('Tres vueltas', 'Cuatro vueltas');
  assert.deepEqual([frase.medida, frase.puntos.length, frase.enUnaFrase, frase.sesiones], [null, 0, 'Cuatro vueltas', 2]);
});

test('las series de un ejercicio, en una línea', () => {
  const linea = (...series) => L.enUnaLinea(L.loQueHizo([sesion('2026-12-02', [[SENTADILLA, series]])])[0].ejercicios[0]);
  assert.deepEqual(linea(serie(kg(67.5), 10), serie(kg(67.5), 9), serie(kg(67.5), 8)), { cuanto: `67,5${U}kg`, como: `×${U}10, 9, 8` });
  assert.deepEqual(linea(serie(kg(60), 10), serie(kg(65), null)), { cuanto: `60 a 65${U}kg`, como: `×${U}10, sin anotar` });
  assert.deepEqual(linea(serie(kg(60), null)), { cuanto: `60${U}kg`, como: 'sin las repeticiones' });
  assert.deepEqual(linea(serie(null, null, null, { durationSeconds: 35 }), serie(null, null, null, { durationSeconds: 30 })), { cuanto: null, como: `35, 30${U}s` });
  assert.deepEqual(linea(serie(null, 12)), { cuanto: null, como: `12${U}rep.` });
  assert.equal(L.enUnaLinea({ series: [] }), null);
});

test('qué cambió desde la vez anterior: la carga; con la misma, las repeticiones de todas juntas; y no se inventa', () => {
  const cambios = (...veces) => {
    const s = L.loQueHizo(veces.map((series, i) => sesion(`2026-12-0${i + 1}`, [[SENTADILLA, series]])));
    return L.losCambios(s).get(`${s[0].id}|p1`)?.texto ?? null;
  };
  assert.equal(cambios([serie(kg(50), 8)], [serie(kg(52.5), 6)]), `+2,5${U}kg`);
  assert.equal(cambios([serie(kg(50), 8)], [serie(kg(47.5), 8)]), `−2,5${U}kg`);
  assert.equal(cambios([serie(kg(50), 8), serie(kg(50), 8)], [serie(kg(50), 9), serie(kg(50), 9)]), `+2${U}rep.`);
  assert.equal(cambios([serie(kg(50), 8)], [serie(kg(50), 8), serie(kg(50), 8)]), null, 'con otra cantidad de series no se comparan las repeticiones');
  assert.equal(cambios([serie(kg(50), 8)], [serie(kg(50), null)]), null, 'una serie sin repeticiones no es una de cero');
  assert.equal(cambios([serie(kg(50), 8)]), null, 'la primera vez no hay con qué comparar');
});

test('la que no pudo en el medio no corta la comparación con la anterior', () => {
  const s = L.loQueHizo([sesion('2026-12-01', [[SENTADILLA, [serie(kg(50), 8)]]]), sesion('2026-12-03', [[SENTADILLA, null]], { noPudo: '' }), sesion('2026-12-05', [[SENTADILLA, [serie(kg(55), 8)]]])]);
  assert.deepEqual(L.losCambios(s).get(`${s[0].id}|p1`), { texto: `+5${U}kg`, desde: '2026-12-01' });
});

test('qué trabajó: las cuatro semanas hasta la fecha, una serie entera si es principal y media si acompaña', () => {
  const sesiones = L.loQueHizo([sesion('2026-11-27', [[SENTADILLA, [serie(kg(50), 8)]]]), sesion('2026-11-28', [[SENTADILLA, [serie(kg(50), 8), serie(kg(50), 8)]]]), sesion('2026-12-25', [[SENTADILLA, [serie(kg(50), 8)]]])]);
  const deLaFecha = L.hastaLaFecha(sesiones, HOY);
  assert.deepEqual(deLaFecha.map((s) => s.fecha), ['2026-12-25', '2026-11-28'], 'veintiocho días, con los dos extremos');
  const zonas = new Map([[SENTADILLA, [{ zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }]]]);
  const series = L.seriesPorMusculo(deLaFecha, zonas);
  assert.deepEqual([series.get('cuadriceps'), series.get('gluteos'), series.size], [3, 1.5, 2]);
  assert.deepEqual([...L.colorDeCadaMusculo(new Map([['cuadriceps', 24], ['gluteos', 4]]), 4)], [['cuadriceps', 2], ['gluteos', 1]], 'el color es por semana, como en un plan');
});

test('el recorrido del año: una fecha por semana hasta hoy; si hace mucho que no entrena, se abre en su última sesión', () => {
  const alDia = L.diasDelRecorrido(L.loQueHizo([sesion('2026-01-05', [[SENTADILLA, [serie(kg(50), 8)]]]), sesion('2026-12-20', [[SENTADILLA, [serie(kg(50), 8)]]])]), '2025-12-27', HOY);
  assert.equal(alDia.dias.at(-1), HOY);
  assert.equal(alDia.alAbrir, alDia.dias.length - 1);
  assert.ok(alDia.dias[0] <= '2026-01-05' && alDia.marcas.every((m) => m >= 0 && m <= 1) && alDia.marcas.length === 2);
  const viejo = L.diasDelRecorrido(L.loQueHizo([sesion('2026-06-01', [[SENTADILLA, [serie(kg(50), 8)]]])]), '2025-12-27', HOY);
  assert.ok(viejo.dias[viejo.alAbrir] >= '2026-06-01' && viejo.dias[viejo.alAbrir] < '2026-06-08');
  assert.ok(L.diasDelRecorrido(L.loQueHizo([sesion(HOY, [[SENTADILLA, [serie(kg(50), 8)]]])]), '2025-12-27', HOY).dias.length >= 5, 'con una sola sesión también hay por dónde moverse');
});

test('la frase: cuántas en doce semanas y los dos que más cambiaron de carga, también si bajaron', () => {
  const s = L.loQueHizo([
    sesion('2026-01-05', [[SENTADILLA, [serie(kg(40), 8)]], [REMO, [serie(kg(25), 8)]], [PRENSA, [serie(kg(100), 8)]]]),
    sesion('2026-12-05', [[SENTADILLA, [serie(kg(50), 8)]], [REMO, [serie(kg(27.5), 8)]], [PRENSA, [serie(kg(80), 8)]]]),
  ]);
  const f = L.enUnaFrase(s, L.comoCambioCadaUno(s), HOY);
  assert.deepEqual([f.hechas, f.semanas, f.ultima], [1, 12, '2026-12-05']);
  assert.deepEqual(f.cambios.map((c) => [c.nombre, c.de, c.a]), [['prensa', 100, 80], ['sentadilla trasera', 40, 50]]);
  assert.equal(f.desde, null, 'ya entrenaba antes de esas doce semanas');
  const nueva = L.loQueHizo([sesion('2026-12-05', [[SENTADILLA, [serie(kg(40), 8)]]])]);
  assert.equal(L.enUnaFrase(nueva, [], HOY).desde, '2026-12-05', 'empezó hace poco: se cuenta desde ahí');
});

test('el almanaque va de lunes a domingo, y cuenta las dos puntas', () => {
  const [una, otra] = L.semanasHasta(HOY, 2);
  assert.deepEqual([una.lunes, otra.lunes, otra.dias.at(-1)], ['2026-12-14', '2026-12-21', '2026-12-27']);
  assert.equal(L.lunesDe('2026-12-27'), '2026-12-21', 'el domingo es de la semana que termina');
  assert.deepEqual([L.semanasEntre(HOY, HOY), L.semanasEntre('2026-12-20', HOY)], [1, 2]);
});

const direccion = (texto) => Dir.leerLaDireccion(new URLSearchParams(texto));

test('la dirección guarda lo que se mira y no se rompe con un valor inventado', () => {
  const lo = direccion(`id=${PERSONA}&vista=registros&desde=2026-02-30&hasta=2026-12-01&que=cualquiera&cuerpo=ayer&con=%20`);
  assert.deepEqual([lo.desde, lo.hasta, lo.que, lo.cuerpo, lo.con], [null, '2026-12-01', null, null, null]);
  const ida = direccion(`id=${PERSONA}&vista=registros&desde=2026-02-01&hasta=2026-12-01&que=no-pudo&version=v&con=e:x`);
  const vuelta = new URL(Dir.EL_DIA.href(ida, '2026-12-01'), 'http://be');
  assert.deepEqual(Dir.leerLaDireccion(vuelta.searchParams), ida);
  assert.equal(vuelta.searchParams.get('dia'), '2026-12-01');
  assert.equal(Dir.cuantosFiltros(ida), 4, 'las dos fechas son un solo filtro');
});

test('un día y un ejercicio no quedan abiertos a la vez: abrir uno saca el otro de la dirección', () => {
  const lo = direccion(`id=${PERSONA}&dia=2026-12-01`);
  const p = new URL(Dir.EL_EJERCICIO.href(lo, `e:${SENTADILLA}`), 'http://be').searchParams;
  assert.deepEqual([p.get('dia'), p.get('ejercicio')], [null, `e:${SENTADILLA}`]);
});
