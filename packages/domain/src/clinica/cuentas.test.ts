import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as clinica from './index';
import {
  ANALISIS, CAMBIOS_DE_UNIDAD, CRUCES, DICHO_DEL_CAMBIO_REAL, OTROS_CODIGOS, CUENTAS_CLINICAS, CUENTAS_SIN_PASAR, FUENTES_CLINICAS,
  alPararse, azucarEnAyunas, cambiarDeUnidad, cambioDePeso, cambioDelFiltrado, cambioReal, casilleroDelRinon, colesterolCalculado, comoSeCuentaLaMirada, consultorioYCasa, crucesDeRemedios,
  edadEn, esLaMismaPersona, esViejo, filtrado, filtradoHabitual, fraccionDeEyeccion, glasgow, lugarEnElRango, news2, plazoDelPedido, presionEnCasa, promedioDeLaGlicosilada, qtCorregido, recibirResultado, redondear,
  remediosRepetidos, simetria, sirveElRango, subidaDePeso, sumarDias, valorCritico, veElCuidador,
  type Cuenta, type SignosDeNews2, type TomaEnCasa,
} from './index';

function bien<T>(c: Cuenta<T>): T {
  assert.ok(c.ok, c.ok ? '' : c.motivo);
  return c;
}
const falta = (c: Cuenta<unknown>): string => {
  assert.equal(c.ok, false);
  return c.ok ? '' : c.motivo;
};

test('cada fuente tiene quién, año, dirección y una cita que no está vacía', () => {
  for (const [id, f] of Object.entries(FUENTES_CLINICAS)) {
    assert.ok(f.quien.length > 2 && f.titulo.length > 3 && f.cita.length > 5, id);
    assert.match(f.url, /^https:\/\//, id);
    assert.ok(f.anio >= 2000 && f.anio <= 2026, id);
  }
});

test('ninguna cuenta se queda afuera sin motivo: las 104 de la maqueta están de un lado o del otro, una vez', () => {
  const pasadas = Object.values(CUENTAS_CLINICAS).flatMap((c) => (c.deLaMaqueta ? [c.deLaMaqueta] : []));
  const todas = [...pasadas, ...Object.values(CUENTAS_SIN_PASAR).flat()];
  assert.equal(todas.length, 104);
  assert.equal(new Set(todas).size, 104);
});

test('cada cuenta del registro existe como función, y las que calculan traen su fuente y lo que no dicen', () => {
  for (const id of Object.keys(CUENTAS_CLINICAS)) assert.equal(typeof (clinica as Record<string, unknown>)[id], 'function', id);
  const ejemplos: readonly Cuenta<unknown>[] = [
    filtrado({ creatinina: 1, edad: 50, sexo: 'mujer', trazable: true }), casilleroDelRinon({ filtrado: 50, albumina: 10 }), azucarEnAyunas({ glucosa: 90, tieneFactores: null, seTrataPorDiabetes: null }), filtradoHabitual(60), promedioDeLaGlicosilada(7),
    colesterolCalculado({ total: 200, hdl: 50, trigliceridos: 100 }), consultorioYCasa({ consultorio: { alta: 120, baja: 80 }, casa: { alta: 120, baja: 80 } }), fraccionDeEyeccion(60), qtCorregido({ qt: 390, latidos: 72, sexo: 'mujer' }),
    cambioReal({ analisis: 'creatinina', antes: 1, ahora: 1.2 }), sirveElRango('tsh'), valorCritico({ analisis: 'potasio', valor: 5, internado: false }), simetria({ operado: 9, otro: 10, contraReloj: false }),
  ];
  for (const c of ejemplos) assert.ok(c.ok && c.fuentes.length > 0 && c.noDice.length > 20);
});

test('redondea la mitad para arriba sin el error de la coma flotante', () => {
  assert.equal(redondear(1.005, 2), 1.01);
  assert.equal(redondear(5.085, 2), 5.09);
  assert.equal(redondear(-2.5), -3);
  assert.equal(Object.is(redondear(-0.2), -0), false);
  assert.equal(redondear(1e-9, 2), 0);
});

test('redondea también lo que la computadora escribe con potencias', () => {
  assert.deepEqual([redondear(2.5e-7, 7), redondear(1e-9, 2)], [3e-7, 0]);
});

test('fechas: lo que no existe no entra, y el 29 de febrero cumple', () => {
  assert.deepEqual([edadEn('2026-05-14', '2026-05-14'), edadEn('2026-05-14', '2026-05-13')], [0, null], 'el día que nace tiene cero');
  assert.equal(edadEn('1963-05-14', '2026-05-13'), 62);
  assert.equal(edadEn('1963-05-14', '2026-05-14'), 63);
  assert.equal(edadEn('2004-02-29', '2025-02-28'), 20);
  assert.equal(edadEn('2004-02-29', '2025-03-01'), 21);
  assert.equal(edadEn('2027-01-01', '2026-01-01'), null);
  assert.equal(sumarDias('2024-02-28', 1), '2024-02-29');
  assert.equal(sumarDias('2024-02-30', 1), null);
  assert.equal(esViejo('2025-12-31', '2026-12-31'), false);
  assert.equal(esViejo('2025-12-30', '2026-12-31'), true);
  assert.equal(esViejo('2026', '2026-12-31'), true, 'sin día exacto se avisa');
});

/** Lo que se informa, en una línea: el número o el texto de la norma. */
const fg = (creatinina: number, edad: number, sexo: 'mujer' | 'varon', trazable: boolean) => { const f = bien(filtrado({ creatinina, edad, sexo, trazable })); return f.filtrado ?? f.texto; };
test('filtrado con CKD-EPI 2021: mujer y varón, a los dos lados del corte de la creatinina', () => {
  // Calculado aparte, con logaritmos, desde el texto de la NIDDK. Corte: 0,7 en mujeres y 0,9 en varones.
  assert.deepEqual([fg(0.3, 110, 'mujer', true), fg(0.5, 90, 'mujer', true), fg(0.7, 80, 'mujer', true), fg(0.9, 60, 'mujer', true), fg(1.24, 63, 'mujer', true), fg(2.5, 40, 'mujer', true), fg(6, 25, 'mujer', true)], [89, 89, 87, 73, 49, 24, 9]);
  assert.deepEqual([fg(0.45, 110, 'varon', true), fg(0.6, 95, 'varon', true), fg(0.9, 80, 'varon', true), fg(1.2, 60, 'varon', true), fg(1.5, 18, 'varon', true), fg(3, 45, 'varon', true), fg(8, 30, 'varon', true)], [88, 89, 86, 69, 69, 25, 9]);
});
test('filtrado con MDRD-4 y factor 186: mujer y varón', () => {
  assert.deepEqual([fg(1.1, 50, 'mujer', false), fg(1.5, 70, 'mujer', false), fg(3, 30, 'mujer', false)], [56, 36, 19]);
  assert.deepEqual([fg(1.4, 60, 'varon', false), fg(2, 40, 'varon', false), fg(5, 80, 'varon', false)], [55, 40, 12]);
  assert.equal(bien(filtrado({ creatinina: 2, edad: 50, sexo: 'varon', trazable: false })).formula, 'mdrd-4');
});
test('filtrado: se informa como manda el Ministerio, y nada más que eso', () => {
  // Calculado aparte: 60,1 y 59,6. El 60 justo ya es «mayor o igual a 60».
  assert.deepEqual([bien(filtrado({ creatinina: 1, edad: 60, sexo: 'mujer', trazable: false })).texto, bien(filtrado({ creatinina: 1.04, edad: 50, sexo: 'mujer', trazable: false })).texto], ['mayor o igual a 60', 'mayor o igual a 60']);
  assert.equal(bien(filtrado({ creatinina: 1.02, edad: 65, sexo: 'mujer', trazable: false })).texto, '58');
  assert.deepEqual([fg(1, 65, 'mujer', false), fg(1.3, 55, 'varon', false), fg(0.6, 30, 'mujer', false)], [59, 'mayor o igual a 60', 'mayor o igual a 60']);
  const borde = bien(filtrado({ creatinina: 1.3, edad: 55, sexo: 'varon', trazable: false }));
  assert.deepEqual(borde.informado, { valor: 60, comparador: '>=' });
  const alto = bien(filtrado({ creatinina: 0.7, edad: 60, sexo: 'mujer', trazable: true }));
  assert.deepEqual([alto.filtrado, alto.texto, alto.informado], [null, 'mayor a 90', { valor: 90, comparador: '>' }], 'daba 99');
  // Justo en el borde: mujer de 75 con 0,7 da 90,1, y de 74, 90,7.
  assert.deepEqual([fg(0.7, 75, 'mujer', true), fg(0.7, 74, 'mujer', true)], [90, 'mayor a 90']);
});
test('filtrado: lo que no entra', () => {
  for (const trazable of [null, undefined]) assert.match(falta(filtrado({ creatinina: 1, edad: 50, sexo: 'varon', trazable: trazable as null })), /trazable/);
  for (const sexo of [null, undefined, 'x']) assert.match(falta(filtrado({ creatinina: 1, edad: 50, sexo: sexo as null, trazable: true })), /sexo registrado/);
  for (const mal of [{ creatinina: 0 }, { creatinina: 0.09 }, { creatinina: 25.1 }, { creatinina: 88 }, { creatinina: NaN }, { creatinina: { valor: 0.2, comparador: '<' as const } }, { edad: 17 }, { edad: 111 }, { edad: 50.5 }]) falta(filtrado({ creatinina: 1, edad: 50, sexo: 'mujer', trazable: true, ...mal }));
  for (const entra of [{ creatinina: 0.1 }, { creatinina: 25 }, { edad: 18 }, { edad: 110 }]) bien(filtrado({ creatinina: 1, edad: 50, sexo: 'mujer', trazable: true, ...entra }));
});
test('filtrado promedio a cada edad: la tabla de la NKF, borde por borde', () => {
  const de = (e: number) => bien(filtradoHabitual(e)).promedio;
  assert.deepEqual([20, 29, 30, 39, 40, 49, 50, 59, 60, 69, 70, 110].map(de), [116, 116, 107, 107, 99, 99, 93, 93, 85, 85, 75, 75]);
  assert.deepEqual([bien(filtradoHabitual(63)).edades, bien(filtradoHabitual(88)).edades], ['60 a 69 años', '70 años o más']);
  for (const e of [19, 111, 63.5, NaN]) falta(filtradoHabitual(e));
});

test('el filtrado baja siempre que la creatinina sube', () => {
  for (const sexo of ['mujer', 'varon'] as const)
    for (const trazable of [true, false])
      for (let c = 0.3, antes = Infinity; c < 8; c += 0.05) {
        const f = bien(filtrado({ creatinina: c, edad: 60, sexo, trazable })).informado.valor;
        assert.ok(f <= antes);
        antes = f;
      }
});

test('casillero del riñón: los bordes', () => {
  const de = (f: number, a: number) => { const c = bien(casilleroDelRinon({ filtrado: f, albumina: a })); return [c.g, c.a, c.color, c.enArgentina, c.pideNefrologia]; };
  assert.deepEqual(de(90, 29), ['G1', 'A1', 'verde', null, false]);
  assert.deepEqual(de(59, 30), ['G3a', 'A2', 'naranja', 'cada 6 meses', false]);
  assert.deepEqual(de(45, 0), ['G3a', 'A1', 'amarillo', 'cada 6 meses', false]);
  assert.deepEqual(de(44, 0), ['G3b', 'A1', 'naranja', 'cada 3 meses', true]);
  assert.deepEqual(de(60, 300), ['G2', 'A2', 'amarillo', 'cada 6 meses', false]);
  assert.deepEqual(de(60, 301), ['G2', 'A3', 'naranja', 'cada 3 meses', true]);
  assert.deepEqual(de(14, 0), ['G5', 'A1', 'rojo', 'cada 3 meses', true]);
  assert.deepEqual([de(89, 0)[0], de(30, 0)[0], de(29, 0)[0], de(15, 0)[0]], ['G2', 'G3b', 'G4', 'G4']);
});
test('casillero del riñón: cuántas veces por año dice KDIGO, los dieciocho', () => {
  const v = (f: number) => [10, 100, 400].map((a) => bien(casilleroDelRinon({ filtrado: f, albumina: a })).vecesPorAnio);
  assert.deepEqual([95, 70, 50, 35, 20, 10].map(v), [['1', '1', '3'], ['1', '1', '3'], ['1', '2', '3'], ['2', '3', '3'], ['3', '3', '4 o más'], ['4 o más', '4 o más', '4 o más']]);
  const c = (f: number) => [10, 100, 400].map((a) => bien(casilleroDelRinon({ filtrado: f, albumina: a })).color);
  assert.deepEqual([95, 70, 50, 35, 20, 10].map(c), [['verde', 'amarillo', 'naranja'], ['verde', 'amarillo', 'naranja'], ['amarillo', 'naranja', 'rojo'], ['naranja', 'rojo', 'rojo'], ['rojo', 'rojo', 'rojo'], ['rojo', 'rojo', 'rojo']]);
});
test('casillero del riñón: «mayor a 90» alcanza y «mayor o igual a 60» no', () => {
  const con = (valor: number, comparador: '>' | '>=' | '<') => casilleroDelRinon({ filtrado: { valor, comparador }, albumina: 10 });
  assert.equal(bien(con(90, '>')).g, 'G1');
  assert.equal(bien(con(90, '>=')).g, 'G1');
  for (const c of [con(60, '>='), con(89, '>'), con(95, '<')]) assert.match(falta(c), /número exacto/);
  for (const mal of [{ filtrado: 0, albumina: 1 }, { filtrado: 201, albumina: 1 }, { filtrado: 50, albumina: -1 }, { filtrado: 50, albumina: 30_001 }]) falta(casilleroDelRinon(mal));
  for (const entra of [{ filtrado: 1, albumina: 0 }, { filtrado: 200, albumina: 30_000 }]) bien(casilleroDelRinon(entra));
});

test('cambio del filtrado: cada análisis con la edad de ese día, la misma fórmula y sin estirar pocos días', () => {
  const e = { nacimiento: '1963-05-14', sexo: 'mujer' as const };
  const c = bien(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.78, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1.24, trazable: true } }));
  assert.deepEqual([c.antes, c.ahora, c.dias, c.pasaLaViaArgentina, c.pasaElVeintePorCiento], [87, 49, 1198, true, true]);
  assert.deepEqual([c.porcentaje, c.porAnio, c.esMasDeLoQueVariaSolo], [-44, -11.6, true]);
  const de = (f1: string, c1: number, f2: string, c2: number) => bien(cambioDelFiltrado({ ...e, antes: { fecha: f1, creatinina: c1, trazable: true }, ahora: { fecha: f2, creatinina: c2, trazable: true } }));
  // El caso del auditor: 0,80 y 0,82 en 90 días daba −9,9 por año y avisaba.
  const ruido = de('2026-01-01', 0.8, '2026-04-01', 0.82);
  assert.deepEqual([ruido.porAnio, ruido.esMasDeLoQueVariaSolo, ruido.pasaLaViaArgentina], [null, false, false]);
  const unAnio = [de('2025-01-01', 0.9, '2025-12-31', 1.1), de('2025-01-01', 0.9, '2026-01-01', 1.1)];
  assert.deepEqual(unAnio.map((x) => [x.dias, x.porAnio === null]), [[364, true], [365, false]], '«interanual» es de un año al otro');
  assert.deepEqual([unAnio[0].pasaLaViaArgentina, unAnio[1].pasaLaViaArgentina], [true, true], 'de G2 a G3a avisa igual, sin esperar el año');
  // De 1,02 a 1,08 pasa de 62 a 57, de G2 a G3a, pero la creatinina se movió un 6 %: es lo que se mueve sola.
  const grado = de('2025-01-01', 1.02, '2025-06-01', 1.08);
  assert.deepEqual([grado.antes, grado.ahora, grado.pasaLaViaArgentina], [63, 58, false]);
  const mismoGrado = de('2023-01-01', 1.3, '2026-01-01', 1.55);
  assert.deepEqual([mismoGrado.antes, mismoGrado.ahora, mismoGrado.porAnio, mismoGrado.pasaLaViaArgentina], [47, 38, -3.2, true]);
  const lenta = de('2016-01-01', 1.35, '2026-01-01', 1.6);
  assert.deepEqual([lenta.antes, lenta.ahora, lenta.pasaLaViaArgentina, lenta.pasaElVeintePorCiento], [47, 36, true, true]);
  const dentroDelGrado = de('2020-01-01', 0.8, '2026-01-01', 0.95);
  assert.deepEqual([dentroDelGrado.antes, dentroDelGrado.ahora, dentroDelGrado.esMasDeLoQueVariaSolo, dentroDelGrado.pasaLaViaArgentina, dentroDelGrado.pasaElVeintePorCiento], [86, 68, true, false, true], 'bajó, pero menos de 5 por año y en el mismo grado');
  // Calculado aparte: de 84,8 a 68,6 en 1096 días son 5,4 por año, sin cambiar de grado.
  const rapida = de('2023-01-01', 0.8, '2026-01-01', 0.94);
  assert.deepEqual([rapida.antes, rapida.ahora, rapida.porAnio, rapida.pasaLaViaArgentina], [85, 69, -5.4, true]);
  const sube = de('2024-01-01', 1.3, '2026-01-01', 0.9);
  assert.deepEqual([sube.pasaLaViaArgentina, sube.pasaElVeintePorCiento], [false, false], 'si mejora no avisa');
  const sinNumero = falta(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.6, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1.24, trazable: true } }));
  assert.match(sinNumero, /era mayor a 90 y ahora es 49.*uno no se informa/);
  assert.match(falta(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.7, trazable: false }, ahora: { fecha: '2026-11-24', creatinina: 0.8, trazable: false } })), /ninguno se informa/);
  assert.match(falta(cambioDelFiltrado({ ...e, sexo: null, antes: { fecha: '2023-08-14', creatinina: 1, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1, trazable: true } })), /sexo/);
  assert.match(falta(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.78, trazable: false }, ahora: { fecha: '2026-11-24', creatinina: 1.24, trazable: true } })), /distinta manera/);
  falta(cambioDelFiltrado({ ...e, antes: { fecha: '2026-11-24', creatinina: 1, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1, trazable: true } }));
  for (const [antes, ahora] of [['1960-11-24', '2026-11-24'], ['2023-02-30', '2026-11-24'], ['2023-02-20', '2026-11'], ['1960-11-24', '1961-11-24']])
    assert.match(falta(cambioDelFiltrado({ ...e, antes: { fecha: antes, creatinina: 1, trazable: true }, ahora: { fecha: ahora, creatinina: 1, trazable: true } })), /Falta una fecha, o es anterior al nacimiento/);
});

test('azúcar: los cortes de la guía, sin nombrar una enfermedad', () => {
  const f = (glucosa: number, tieneFactores: boolean | null = null, seTrataPorDiabetes: boolean | null = false) => bien(azucarEnAyunas({ glucosa, tieneFactores, seTrataPorDiabetes }));
  assert.deepEqual([f(71).corresponde, f(99).corresponde, f(110).corresponde, f(125).corresponde, f(126).corresponde], ['debajo-del-corte', 'debajo-del-corte', 'completar', 'completar', 'repetir']);
  assert.deepEqual([f(70, null, true).corresponde, f(71, null, true).corresponde, f(70).corresponde, f(70, null, null).corresponde, f(71, null, null).corresponde], ['bajo', 'debajo-del-corte', 'debajo-del-corte', null, 'debajo-del-corte'], '70 es «bajo» solo para quien se trata');
  assert.deepEqual([f(100).conFactores, f(100).sinFactores, f(109).sinFactores], ['completar', 'debajo-del-corte', 'debajo-del-corte']);
  assert.equal(f(104).corresponde, null, 'entre 100 y 109 depende de los factores, y no se elige por nadie');
  assert.equal(f(104, true).corresponde, 'completar');
  assert.equal(f(109, false).corresponde, 'debajo-del-corte');
  assert.equal(f(110, false).corresponde, 'completar');
  for (const glucosa of [9, 1501, { valor: 20, comparador: '<' as const }]) falta(azucarEnAyunas({ glucosa, tieneFactores: null, seTrataPorDiabetes: null }));
  for (const glucosa of [10, 1500]) bien(azucarEnAyunas({ glucosa, tieneFactores: null, seTrataPorDiabetes: null }));
  assert.deepEqual([bien(promedioDeLaGlicosilada(5)).promedio, bien(promedioDeLaGlicosilada(12)).promedio], [97, 298]);
  assert.equal(bien(promedioDeLaGlicosilada(7)).promedio, 154);
  falta(promedioDeLaGlicosilada(4.9));
  falta(promedioDeLaGlicosilada(12.1));
});

test('colesterol: qué fórmula, y cuándo ninguna', () => {
  const c = (total: number, hdl: number, trigliceridos: number) => bien(colesterolCalculado({ total, hdl, trigliceridos }));
  assert.deepEqual([c(200, 50, 100).ldl, c(200, 50, 100).formula], [130, 'friedewald']);
  assert.equal(c(200, 50, 175).formula, 'friedewald');
  assert.equal(c(200, 50, 176).formula, 'sampson');
  assert.equal(c(140, 50, 105).formula, 'sampson', 'un LDL de menos de 70 tampoco va con Friedewald');
  assert.equal(c(140, 50, 100).ldl, 70);
  assert.deepEqual([c(300, 30, 900).formula, c(300, 30, 901).ldl, c(300, 30, 901).formula, c(300, 30, 901).noHdl], ['sampson', null, null, 270], 'Sampson llega hasta 900');
  // Sampson, calculado aparte: 190/0,948 − 38/0,971 − (260/8,56 + 260·152/2140 − 260²/16100) − 9,44 = 107,3; con 300, 30 y 900, 107,7; con 140, 50 y 105, 70,7.
  assert.deepEqual([c(190, 38, 260).ldl, c(300, 30, 900).ldl, c(140, 50, 105).ldl], [107, 108, 71]);
  for (const mal of [{ total: 19 }, { total: 1501 }, { hdl: 2 }, { hdl: 201 }, { trigliceridos: 9 }, { trigliceridos: 20_001 }, { trigliceridos: { valor: 50, comparador: '<' as const } }]) falta(colesterolCalculado({ total: 300, hdl: 50, trigliceridos: 100, ...mal }));
  for (const entra of [{ total: 1500 }, { hdl: 3 }, { hdl: 200 }, { trigliceridos: 10 }, { trigliceridos: 20_000 }]) bien(colesterolCalculado({ total: 300, hdl: 50, trigliceridos: 100, ...entra }));
  assert.match(falta(colesterolCalculado({ total: 50, hdl: 50, trigliceridos: 100 })), /igual ni mayor que el total/);
  // Calculado aparte con Sampson: 0,57, que redondeado es 1, y 7,3.
  assert.deepEqual([c(64, 50, 50).ldl, c(20, 3, 10).ldl], [1, 7]);
  assert.match(falta(colesterolCalculado({ total: 60, hdl: 50, trigliceridos: 300 })), /no puede ser/);
});

/** Un día de tomas en casa: por omisión completo, con dos a la mañana y dos a la noche. */
const dia = (fecha: string, alta: number, baja: number, manana = 2, noche = 2): TomaEnCasa[] => [...Array(manana).fill('manana'), ...Array(noche).fill('noche')].map((momento) => ({ fecha, alta, baja, momento }));
test('presión en casa: el primer día no cuenta, aunque venga desordenado', () => {
  const p = bien(presionEnCasa([...dia('2026-12-03', 134, 84), ...dia('2026-12-01', 170, 100), ...dia('2026-12-02', 134, 84)]));
  assert.deepEqual([p.promedio, p.llegaAlCorte, p.dias, p.diasCompletos, p.tomas, p.deAntes], [{ alta: 134, baja: 84 }, false, 3, 3, 8, 0]);
  assert.equal(p.promedioConTodas.alta, 146);
});
test('presión en casa: los cortes son 135 y 85, cualquiera de los dos', () => {
  const llega = (alta: number, baja: number) => bien(presionEnCasa([...dia('2026-12-01', 120, 70), ...dia('2026-12-02', alta, baja)])).llegaAlCorte;
  assert.deepEqual([llega(134, 84), llega(135, 84), llega(134, 85), llega(135, 85)], [false, true, true, true]);
});
test('presión en casa: cuántos días alcanzan, y solo los completos', () => {
  const con = (...d: TomaEnCasa[][]) => { const p = bien(presionEnCasa(d.flat())); return [p.diasCompletos, p.alcanzaParaElConsenso, p.alcanzaParaLaGuia]; };
  const d = (n: number, m?: number, t?: number) => dia(`2026-12-0${n}`, 120, 70, m, t);
  assert.deepEqual(con(d(1), d(2)), [2, false, false]);
  assert.deepEqual(con(d(1), d(2), d(3)), [3, true, false]);
  assert.deepEqual(con(d(1), d(2), d(3), d(4)), [4, true, true]);
  assert.deepEqual(con(d(1, 1, 2), d(2, 2, 1), d(3, 4, 0), d(4)), [1, false, false], 'dos y dos, no cuatro a la mañana');
  assert.deepEqual(con(d(1, 1, 0), d(2, 1, 0), d(3, 1, 0), d(4, 1, 0)), [0, false, false]);
});
test('presión en casa: tomas sueltas de otros años no son un monitoreo', () => {
  falta(presionEnCasa([...dia('2020-01-01', 150, 95), ...dia('2022-06-01', 120, 70), ...dia('2024-06-01', 120, 70), ...dia('2026-06-01', 120, 70)]));
  const p = bien(presionEnCasa([...dia('2026-11-30', 190, 110), ...dia('2026-12-01', 120, 70), ...dia('2026-12-07', 120, 70)]));
  assert.deepEqual([p.dias, p.deAntes, p.promedioConTodas.alta], [2, 4, 120], 'siete días contando el último');
});
test('presión en casa: lo que no entra', () => {
  falta(presionEnCasa(dia('2026-12-01', 120, 70)));
  falta(presionEnCasa([...dia('2026-12-01', 80, 120), ...dia('2026-12-02', 120, 70)]));
  falta(presionEnCasa([...dia('2026-12-01', 80, 80), ...dia('2026-12-02', 120, 70)]));
  falta(presionEnCasa([...dia('2026-02-30', 120, 70), ...dia('2026-12-02', 120, 70)]));
  falta(presionEnCasa([{ fecha: '2026-12-01', alta: 120, baja: 70, momento: 'tarde' as 'noche' }]));
  falta(presionEnCasa([]));
  for (const [alta, baja, entra] of [[50, 20, true], [49, 20, false], [300, 200, true], [301, 100, false], [250, 201, false], [60, 19, false]] as const) assert.equal(presionEnCasa([...dia('2026-12-01', alta, baja), ...dia('2026-12-02', 120, 70)]).ok, entra, `${alta}/${baja}`);
});

test('consultorio y casa tienen cortes distintos', () => {
  const d = (a: number, b: number, c: number, e: number) => bien(consultorioYCasa({ consultorio: { alta: a, baja: b }, casa: { alta: c, baja: e } })).donde;
  assert.deepEqual([d(139, 89, 134, 84), d(140, 80, 134, 84), d(139, 89, 135, 70), d(120, 90, 120, 85)], ['en-ninguno', 'solo-en-el-consultorio', 'solo-en-casa', 'en-los-dos']);
});

test('al pararse: el consenso mira cualquiera de las dos mediciones, y la guía pide que se sostenga', () => {
  const en = (alMinuto: readonly [number, number], aLosTres: readonly [number, number]) => { const x = bien(alPararse({ acostada: { alta: 140, baja: 80 }, alMinuto: { alta: 140 - alMinuto[0], baja: 80 - alMinuto[1] }, aLosTres: { alta: 140 - aLosTres[0], baja: 80 - aLosTres[1] } })); return [x.llegaAlConsenso, x.llegaALaGuia]; };
  const igual = (a: number, b: number) => en([a, b], [a, b]);
  assert.deepEqual([igual(19, 9), igual(20, 0), igual(21, 0), igual(0, 10), igual(0, 11)], [[false, false], [true, false], [true, true], [true, false], [true, true]], 'difieren justo en 20 y en 10');
  assert.deepEqual([en([25, 0], [1, 0]), en([0, 0], [25, 0]), en([0, 15], [0, 2])], [[true, false], [true, false], [true, false]], 'bajó y se recuperó: no es sostenido');
  assert.deepEqual(en([25, 0], [0, 15]), [true, false], 'una vez la alta y otra la baja tampoco');
  const peor = bien(alPararse({ acostada: { alta: 140, baja: 80 }, alMinuto: { alta: 115, baja: 79 }, aLosTres: { alta: 139, baja: 75 } }));
  assert.deepEqual([peor.bajaLaAlta, peor.bajaLaBaja], [25, 5]);
  falta(alPararse({ acostada: { alta: 140, baja: 80 }, alMinuto: { alta: 80, baja: 90 }, aLosTres: { alta: 130, baja: 80 } }));
});

test('corazón: QT, fracción de eyección y peso', () => {
  const q = (qt: number, sexo: 'mujer' | 'varon') => bien(qtCorregido({ qt, latidos: 60, sexo })).lugar;
  assert.deepEqual([q(450, 'varon'), q(451, 'varon'), q(460, 'mujer'), q(461, 'mujer'), q(500, 'mujer'), q(501, 'mujer')], ['dentro', 'largo', 'dentro', 'largo', 'largo', 'muy-largo']);
  for (const sexo of [null, undefined, 'x']) assert.match(falta(qtCorregido({ qt: 455, latidos: 60, sexo: sexo as null })), /sexo registrado/);
  const r = bien(qtCorregido({ qt: 390, latidos: 72, sexo: 'mujer' }));
  assert.deepEqual([r.fridericia, r.bazett], [414, 427], '390/∛(60/72) y 390/√(60/72)');
  for (const [qt, latidos, entra] of [[199, 60, false], [200, 60, true], [800, 60, true], [801, 60, false], [400, 29, false], [400, 30, true], [400, 200, true], [400, 201, false]] as const) assert.equal(qtCorregido({ qt, latidos, sexo: 'mujer' }).ok, entra, `${qt} ${latidos}`);
  for (const [n, entra] of [[4, false], [5, true], [90, true], [91, false]] as const) assert.equal(fraccionDeEyeccion(n).ok, entra, String(n));
  const f = (n: number) => { const x = bien(fraccionDeEyeccion(n)); return [x.argentina, x.europa]; };
  assert.deepEqual([f(40), f(41), f(49), f(50)], [['reducida', 'reducida'], ['levemente reducida', 'reducida'], ['levemente reducida', 'reducida'], ['preservada', 'preservada']]);
  falta(fraccionDeEyeccion(40.5));
  const s = (...kg: readonly (readonly [string, number])[]) => subidaDePeso(kg.map(([fecha, k]) => ({ fecha, kg: k })));
  assert.equal(bien(s(['2026-12-01', 70], ['2026-12-03', 72])).avisar, true);
  assert.equal(bien(s(['2026-12-01', 70], ['2026-12-04', 72])).avisar, false);
  assert.equal(bien(s(['2026-12-08', 72.5], ['2026-12-01', 70])).avisar, true);
  falta(s(['2026-12-01', 70], ['2026-12-20', 80]));
  assert.deepEqual([bien(s(['2026-12-01', 70], ['2026-12-03', 71.9])).avisar, bien(s(['2026-12-01', 70], ['2026-12-08', 72.4])).avisar, bien(s(['2026-12-01', 70], ['2026-12-03', 72])).enSieteDias], [false, false, 2]);
  falta(s(['2026-12-01', 70], ['2026-12-09', 72]));
  falta(s(['2026-12-01', 70], ['2026-12-01', 72]));
  for (const [kg, entra] of [[19, false], [20, true], [400, true], [401, false]] as const) assert.equal(s(['2026-12-01', kg], ['2026-12-02', 70]).ok, entra, String(kg));
});

test('un cambio de verdad: la creatinina de 0,82 a 0,99 sí; de 1,00 a 1,10 no', () => {
  assert.equal(bien(cambioReal({ analisis: 'creatinina', antes: 0.82, ahora: 0.99, errorDelLaboratorio: 1.1 })).esMasDeLoQueVariaSolo, true);
  const c = bien(cambioReal({ analisis: 'creatinina', antes: 1, ahora: 1.1 }));
  assert.equal(c.esMasDeLoQueVariaSolo, false);
  assert.equal(c.errorSupuesto, true);
  assert.ok(c.sube > -c.baja, 'para subir hace falta más que para bajar');
  assert.match(falta(cambioReal({ analisis: 'pcr', antes: 4, ahora: 14 })), /fuente/);
  assert.match(falta(cambioReal({ analisis: 'tsh', antes: 0, ahora: 3 })), /de 0,001 a 500/);
});

test('el cambio real es al 95 % y a dos lados: los números que da 1,96 y no los de 1,64', () => {
  // Calculado aparte: con 4,4 % propio y 2,2 % del laboratorio, s = 0,04917. Con 1,96, +14,6 y −12,7; con 1,64 serían +12,1 y −10,8.
  const c = cambioReal({ analisis: 'creatinina', antes: 1, ahora: 1 });
  assert.ok(c.ok);
  assert.deepEqual([c.sube, c.baja], [14.6, -12.7]);
  const va = (ahora: number) => bien(cambioReal({ analisis: 'creatinina', antes: 1, ahora })).esMasDeLoQueVariaSolo;
  assert.deepEqual([va(1.14), va(1.15), va(0.88), va(0.87)], [false, true, false, true], '1,13 y 0,88 avisarían con 1,64');
  const t = bien(cambioReal({ analisis: 'tsh', antes: 1, ahora: 1, errorDelLaboratorio: 0 }));
  assert.deepEqual([t.sube, t.baja, t.errorSupuesto], [63.6, -38.9, false]);
  for (const error of [-1, 51, NaN]) falta(cambioReal({ analisis: 'tsh', antes: 1, ahora: 2, errorDelLaboratorio: error }));
  assert.match(c.ok ? c.noDice : '', /dos lados.*95 %/);
  assert.match(DICHO_DEL_CAMBIO_REAL, /dos lados.*95 por ciento/);
});

test('laboratorio: el rango es el del informe, con los bordes adentro', () => {
  const r = { desde: 0.5, hasta: 1.1 };
  assert.deepEqual([0.49, 0.5, 1.1, 1.11].map((v) => lugarEnElRango(v, r)), ['por-debajo', 'dentro', 'dentro', 'por-encima']);
  assert.equal(lugarEnElRango(1, null), 'sin-rango');
  assert.equal(lugarEnElRango(1, { desde: 2, hasta: 1 }), 'sin-rango', 'un rango al revés no se usa');
  assert.equal(lugarEnElRango(7, { desde: null, hasta: 5 }), 'por-encima');
  assert.equal(lugarEnElRango(1, { desde: NaN, hasta: NaN }), 'sin-rango', 'un rango mal leído no dice que está bien');
  for (const malo of [{ desde: NaN, hasta: 5 }, { desde: 0.5, hasta: NaN }, { desde: -Infinity, hasta: 5 }]) assert.equal(lugarEnElRango(1, malo), 'sin-rango');
  for (const v of [NaN, Infinity]) assert.equal(lugarEnElRango(v, r), 'sin-rango');
  assert.deepEqual([4.9, 5, 5.1].map((v) => lugarEnElRango(v, { desde: 5, hasta: 5 })), ['por-debajo', 'dentro', 'por-encima']);
});

test('laboratorio: «<» y «>» dicen dónde cae solo cuando alcanza', () => {
  const r = { desde: 0.4, hasta: 4.2 };
  const de = (comparador: '<' | '<=' | '>=' | '>', valor: number, rango: { desde: number | null; hasta: number | null } = r) => lugarEnElRango({ valor, comparador }, rango);
  assert.deepEqual([de('<', 0.01), de('<', 0.4), de('<=', 0.4), de('<=', 0.39), de('<', 5), de('<', 4)], ['por-debajo', 'por-debajo', 'no-se-sabe', 'por-debajo', 'no-se-sabe', 'no-se-sabe']);
  assert.deepEqual([de('>', 100), de('>', 4.2), de('>=', 4.2), de('>=', 4.3), de('>', 1)], ['por-encima', 'por-encima', 'no-se-sabe', 'por-encima', 'no-se-sabe']);
  assert.deepEqual([de('<', 5, { desde: 0, hasta: 8 }), de('<', 8, { desde: null, hasta: 8 }), de('<', 9, { desde: null, hasta: 8 })], ['dentro', 'dentro', 'no-se-sabe']);
  assert.deepEqual([de('>=', 60, { desde: 60, hasta: null }), de('>', 60, { desde: 90, hasta: null })], ['dentro', 'no-se-sabe']);
  assert.equal(de('<', 1, { desde: null, hasta: null }), 'sin-rango');
});

test('una cuenta que recibe «<» o «>» dice que no puede', () => {
  const mal = { valor: 0.2, comparador: '<' } as const;
  assert.match(falta(cambioReal({ analisis: 'creatinina', antes: mal, ahora: 1 })), /«<0,2».*no es un número exacto/);
  assert.match(falta(cambioReal({ analisis: 'creatinina', antes: 1, ahora: { valor: 20, comparador: '>=' } })), /«≥20»/);
  assert.equal(bien(cambioReal({ analisis: 'creatinina', antes: { valor: 1 }, ahora: { valor: 1.5 } })).cambio, 50);
});

test('laboratorio: cada análisis tiene unidad UCUM y un LOINC con su dígito de control bien', () => {
  const loincs = [...Object.values(ANALISIS).map((a) => a.loinc), ...Object.keys(OTROS_CODIGOS)];
  assert.equal(new Set(loincs).size, loincs.length);
  for (const l of loincs) {
    // Módulo 10 de LOINC: de derecha a izquierda, uno sí y uno no se duplican.
    const [cuerpo, control] = l.split('-');
    const suma = [...cuerpo].reverse().map((d, i) => (i % 2 ? Number(d) : Number(d) * 2)).reduce((s, n) => s + Math.floor(n / 10) + (n % 10), 0);
    assert.equal((10 - (suma % 10)) % 10, Number(control), l);
  }
  for (const a of Object.values(ANALISIS)) {
    assert.ok(a.ucum && a.posible[0] < a.posible[1], a.nombre);
    if (a.argentina) for (const f of a.argentina.fuentes) assert.equal(FUENTES_CLINICAS[f].argentina, true, a.nombre);
    if (a.afuera) assert.equal(FUENTES_CLINICAS[a.afuera.fuente].argentina, false, a.nombre);
  }
});

// Publicado: Rimac y otros, 2025, tabla de variación biológica: la propia, la de entre personas y el índice que dan ellos.
const VARIACION = { creatinina: [4.4, 16.2, 0.27], hemoglobina: [2.7, 6.2, 0.44], tsh: [17.9, 36.1, 0.5], potasio: [3.9, 5.3, 0.74], sodio: [0.5, 0.7, 0.71], glucosa: [4.6, 8.1, 0.57], colesterol: [5.2, 15.3, 0.34] } as const;
test('cuánto varía solo cada análisis: la tabla publicada, y su índice', () => {
  for (const [k, a] of Object.entries(ANALISIS) as [keyof typeof ANALISIS, (typeof ANALISIS)[keyof typeof ANALISIS]][]) {
    const publicado = Object.hasOwn(VARIACION, k) ? VARIACION[k as keyof typeof VARIACION] : null;
    assert.deepEqual(a.variacion && [a.variacion.propia, a.variacion.entre], publicado && [publicado[0], publicado[1]], k);
    if (!publicado) assert.match(falta(sirveElRango(k)), /cuánto varía solo/);
    else assert.deepEqual([bien(sirveElRango(k)).indice, bien(sirveElRango(k)).miraSuHistorial], [publicado[2], publicado[2] < 0.6], k);
  }
});
test('lo que puede ser una persona viva: cada límite entra, y lo que sigue se frena', () => {
  const LIMITES: Record<keyof typeof ANALISIS, readonly [number, number]> = {
    creatinina: [0.1, 25], filtrado: [1, 200], hemoglobina: [2, 25], tsh: [0, 500], pcr: [0, 700], potasio: [1, 12], sodio: [90, 200], calcio: [2, 25], glucosa: [10, 1500],
    glicosilada: [2, 25], colesterol: [20, 1500], hdl: [3, 200], ldl: [1, 1000], trigliceridos: [10, 20000], plaquetas: [1, 5000], rin: [0.5, 20], albuminaEnOrina: [0, 30000],
  };
  for (const [k, a] of Object.entries(ANALISIS)) {
    const [menor, mayor] = LIMITES[k as keyof typeof ANALISIS];
    const va = (valor: number, comparador?: '<') => recibirResultado({ estado: 'F', loinc: a.loinc, ucum: a.ucum, valor, ...(comparador ? { comparador } : {}), rango: null, deQuien: 'confirmada', anterior: null }).destino;
    assert.deepEqual([va(menor - 0.01), va(menor), va(mayor), va(mayor + 0.01)], ['frenar', 'guardar', 'guardar', 'frenar'], k);
    assert.deepEqual([va(0, '<'), va(-0.01, '<')], ['guardar', 'frenar'], `${k}: con «<» el número es el límite del aparato`);
  }
});

test('un valor que obliga a llamar: manda el corte del laboratorio', () => {
  const v = (valor: number, internado = false) => bien(valorCritico({ analisis: 'potasio', valor, internado }));
  assert.deepEqual([v(2.8).lado, v(2.9).lado, v(5.9).lado, v(6).lado], ['bajo', null, null, 'alto']);
  assert.deepEqual([v(6, true).minutos, v(6).minutos], [20, 60]);
  assert.equal(bien(valorCritico({ analisis: 'potasio', valor: 6.2, internado: false, cortesDelLaboratorio: { bajo: 2.5, alto: 6.5 } })).lado, null);
  falta(valorCritico({ analisis: 'creatinina', valor: 9, internado: false }));
  falta(valorCritico({ analisis: 'potasio', valor: NaN, internado: false }));
  falta(valorCritico({ analisis: 'potasio', valor: 9, internado: false, cortesDelLaboratorio: { bajo: null, alto: null } }));
  assert.match(falta(valorCritico({ analisis: 'potasio', valor: 9, internado: false, cortesDelLaboratorio: { bajo: 2.5, alto: NaN } })), /mal cargado/);
  assert.match(falta(valorCritico({ analisis: 'potasio', valor: 4, internado: false, cortesDelLaboratorio: { bajo: 6, alto: 2.8 } })), /mal cargado/, 'al revés, todo daría bajo');
  assert.match(falta(valorCritico({ analisis: 'potasio', valor: 4, internado: false, cortesDelLaboratorio: { bajo: 6, alto: 6 } })), /mal cargado/);
});

test('cada corte de arranque, a los dos lados', () => {
  const de = (analisis: 'glucosa' | 'potasio' | 'sodio' | 'calcio' | 'hemoglobina' | 'plaquetas' | 'rin', valor: number) => { const v = bien(valorCritico({ analisis, valor, internado: false })); return [v.lado, v.corte]; };
  for (const [a, bajo, alto, paso] of [['glucosa', 50, 500, 1], ['potasio', 2.8, 6, 0.1], ['sodio', 120, 160, 1], ['calcio', 6, 13, 0.1], ['hemoglobina', 6, 20, 0.1], ['plaquetas', 20, 1000, 1]] as const) {
    assert.deepEqual([de(a, bajo), de(a, bajo + paso), de(a, alto - paso), de(a, alto)], [['bajo', bajo], [null, null], [null, null], ['alto', alto]], a);
  }
  assert.deepEqual([de('rin', 0.5), de('rin', 4.9), de('rin', 5)], [[null, null], [null, null], ['alto', 5]]);
});

test('un número imposible no dice «no entra»: dice que se llame al laboratorio ya', () => {
  const v = (analisis: 'potasio' | 'plaquetas' | 'creatinina', valor: number, comparador?: '<' | '>') => bien(valorCritico({ analisis, valor: { valor, comparador }, internado: false }));
  assert.deepEqual([v('potasio', 13).lado, v('plaquetas', 0).lado], ['alto', 'bajo']);
  for (const x of [v('potasio', 13), v('plaquetas', 0), v('creatinina', 400), v('potasio', -1)]) assert.match(x.confirmarYa!, /llamar al laboratorio ya/);
  for (const x of [v('potasio', 12), v('potasio', 1), v('plaquetas', 1), v('potasio', 5)]) assert.equal(x.confirmarYa, null);
  assert.deepEqual([v('potasio', 6, '>').lado, v('plaquetas', 20, '<').lado, v('plaquetas', 0.5, '<').confirmarYa], ['alto', 'bajo', null]);
  assert.match(v('plaquetas', 50, '<').confirmarYa!, /no se sabe si llega/);
  assert.match(v('potasio', 5, '>').confirmarYa!, /no se sabe si llega/);
  assert.equal(v('potasio', 5, '<').confirmarYa !== null, true, 'menos de 5 puede ser 2');
});

test('unidades: ida y vuelta da lo mismo, y una unidad ajena no entra', () => {
  for (const [a, c] of Object.entries(CAMBIOS_DE_UNIDAD)) {
    const ida = bien(cambiarDeUnidad(a as 'glucosa', 123.4, c.de));
    assert.ok(Math.abs(bien(cambiarDeUnidad(a as 'glucosa', ida.valor, c.a)).valor - 123.4) < 1e-9);
  }
  assert.equal(bien(cambiarDeUnidad('creatinina', 1.2, 'mg/dL')).texto, '106,1 umol/L');
  assert.deepEqual([8840, 8831.16, 0].map((v) => bien(cambiarDeUnidad('creatinina', v, 'umol/L')).texto), ['100,0 mg/dL', '99,90 mg/dL', '0,00 mg/dL']);
  falta(cambiarDeUnidad('creatinina', 1.2, 'mmol/L'));
  falta(cambiarDeUnidad('creatinina', -1, 'mg/dL'));
});

test('unidades: cada factor contra un par conocido', () => {
  const de = (a: 'glucosa' | 'creatinina' | 'colesterol' | 'hdl' | 'ldl' | 'trigliceridos' | 'calcio', v: number) => redondear(bien(cambiarDeUnidad(a, v, 'mg/dL')).valor, 2);
  // Por el peso de cada molécula: glucosa 180,16; creatinina 113,12; colesterol 386,65; triglicéridos 885; calcio 40,08.
  assert.deepEqual([de('glucosa', 100), de('creatinina', 1), de('colesterol', 200), de('hdl', 50), de('ldl', 100), de('trigliceridos', 200), de('calcio', 10)], [5.55, 88.4, 5.18, 1.3, 2.59, 2.26, 2.5]);
});

test('la puerta de entrada: lo dudoso se frena', () => {
  const r = { estado: 'F', loinc: '2160-0', ucum: 'mg/dL', valor: 1.2, rango: { desde: 0.5, hasta: 1.1 }, deQuien: 'confirmada' as const, anterior: null };
  const hay = (provisorio: boolean, valor = 1.2) => ({ provisorio, valor });
  assert.equal(recibirResultado(r).destino, 'guardar');
  assert.equal(recibirResultado({ ...r, deQuien: 'dudosa' }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, loinc: null }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, loinc: '9999-9' }).destino, 'frenar');
  for (const loinc of ['toString', '', '2160', '2160-0 ', null]) assert.match(recibirResultado({ ...r, loinc }).motivo, /sin código LOINC/, String(loinc));
  for (const ucum of ['mmol/L', 'toString', '', null]) assert.match(recibirResultado({ ...r, ucum }).motivo, /unidad/, String(ucum));
  for (const valor of [null, NaN]) assert.match(recibirResultado({ ...r, valor }).motivo, /número/);
  assert.match(recibirResultado({ ...r, valor: 106 }).motivo, /laboratorio ya/, 'un valor en µmol/l rotulado mg/dl');
  assert.equal(recibirResultado({ ...r, estado: 'Z' }).destino, 'frenar');
  const d = (estado: string, anterior: typeof r.anterior | ReturnType<typeof hay> = null) => recibirResultado({ ...r, estado, anterior }).destino;
  assert.deepEqual([d('C'), d('C', hay(false, 1)), d('C', hay(true, 1))], ['guardar', 'corregir', 'corregir']);
  assert.deepEqual([d('F', hay(true)), d('F', hay(true, 1)), d('F', hay(false)), d('F', hay(false, 1))], ['pasar-a-final', 'corregir', 'repetido', 'frenar']);
  assert.deepEqual([d('P', hay(true)), d('P', hay(true, 1)), d('P', hay(false)), d('R'), d('S')], ['repetido', 'guardar-provisorio', 'frenar', 'guardar-provisorio', 'guardar-provisorio']);
  assert.deepEqual([d('U', hay(true)), d('U', hay(false)), d('U')], ['pasar-a-final', 'frenar', 'frenar'], '«U»: el provisorio quedó como final');
  assert.deepEqual([d('W', hay(false)), d('D', hay(true)), d('W')], ['retirar', 'retirar', 'frenar']);
  assert.equal(recibirResultado({ ...r, comparador: '<', anterior: hay(false) }).destino, 'frenar', '«<1,2» no es lo mismo que 1,2');
  assert.equal(recibirResultado({ ...r, estado: 'W', ucum: null, valor: null, anterior: hay(false) }).destino, 'retirar');
  assert.equal(recibirResultado({ ...r, estado: 'P' }).destino, 'guardar-provisorio');
  assert.equal(recibirResultado({ ...r, estado: 'X', ucum: null }).destino, 'sin-valor');
});

test('la puerta de entrada: otras unidades y otros códigos, con el original guardado y el rango pasado igual', () => {
  const entra = (loinc: string, ucum: string, valor: number, hasta: number) => {
    const x = recibirResultado({ estado: 'F', loinc, ucum, valor, rango: { desde: null, hasta }, deQuien: 'confirmada', anterior: null });
    assert.equal(x.destino, 'guardar', `${loinc} ${ucum}: ${x.motivo}`);
    assert.deepEqual(x.medido!.original, { valor, ucum, loinc });
    return [x.analisis, redondear(x.medido!.valor, 2), redondear(x.medido!.rango!.hasta!, 2)];
  };
  assert.deepEqual(entra('2823-3', 'meq/L', 4.4, 5.1), ['potasio', 4.4, 5.1]);
  assert.deepEqual(entra('2951-2', 'meq/L', 140, 145), ['sodio', 140, 145]);
  assert.deepEqual(entra('3016-3', 'u[IU]/mL', 2.6, 4.2), ['tsh', 2.6, 4.2]);
  assert.deepEqual(entra('14682-9', 'umol/L', 88.4, 97.24), ['creatinina', 1, 1.1]);
  assert.deepEqual(entra('2160-0', 'umol/L', 176.8, 97.24), ['creatinina', 2, 1.1]);
  assert.deepEqual(entra('777-3', '10*9/L', 250, 450), ['plaquetas', 250, 450]);
  assert.deepEqual(entra('777-3', '/uL', 250000, 450000), ['plaquetas', 250, 450]);
  assert.deepEqual(entra('777-3', '/mm3', 250000, 450000), ['plaquetas', 250, 450]);
  assert.deepEqual(entra('14959-1', 'mg/g{creat}', 30, 30), ['albuminaEnOrina', 30, 30]);
  assert.deepEqual(entra('9318-7', 'ug/mg{creat}', 30, 30), ['albuminaEnOrina', 30, 30]);
  assert.deepEqual(entra('9318-7', 'ug/mg', 30, 30), ['albuminaEnOrina', 30, 30]);
  assert.deepEqual(entra('1558-6', 'mg/dL', 95, 99), ['glucosa', 95, 99]);
  assert.deepEqual(entra('14771-0', 'mmol/L', 5.55, 5.55), ['glucosa', 100, 100]);
  assert.deepEqual(entra('14749-6', 'mmol/L', 5.55, 5.55), ['glucosa', 100, 100]);
  assert.deepEqual(entra('718-7', 'g/L', 130, 160), ['hemoglobina', 13, 16]);
  assert.deepEqual(entra('1988-5', 'mg/dL', 1.4, 0.5), ['pcr', 14, 5]);
  assert.deepEqual(entra('77147-7', 'mL/min/{1.73_m2}', 49, 120), ['filtrado', 49, 120]);
  assert.deepEqual(entra('33914-3', 'mL/min/{1.73_m2}', 49, 120), ['filtrado', 49, 120]);
  const menor = recibirResultado({ estado: 'F', loinc: '3016-3', ucum: 'm[IU]/L', valor: 0.01, comparador: '<', rango: { desde: 0.4, hasta: 4.2 }, deQuien: 'confirmada', anterior: null });
  assert.deepEqual([menor.destino, menor.medido!.comparador, lugarEnElRango(menor.medido!, menor.medido!.rango)], ['guardar', '<', 'por-debajo']);
});

const SANA: SignosDeNews2 = { edad: 50, embarazada: false, respiraciones: 16, saturacion: 97, conOxigeno: false, escala2: false, presionAlta: 120, pulso: 70, alerta: true, temperatura: 36.8 };
test('NEWS2: la tabla, casillero por casillero', () => {
  const p = (e: Partial<SignosDeNews2>) => bien(news2({ ...SANA, ...e }));
  assert.equal(p({}).total, 0);
  assert.equal(p({}).control, 'cada 12 horas');
  const puntos = (k: keyof SignosDeNews2, de: 'respiraciones' | 'saturacion' | 'presion' | 'pulso' | 'temperatura', v: readonly number[], mas: Partial<SignosDeNews2> = {}) => v.map((x) => p({ ...mas, [k]: x }).puntos[de]);
  assert.deepEqual(puntos('respiraciones', 'respiraciones', [8, 9, 11, 12, 20, 21, 24, 25]), [3, 1, 1, 0, 0, 2, 2, 3]);
  assert.deepEqual(puntos('saturacion', 'saturacion', [91, 92, 93, 94, 95, 96]), [3, 2, 2, 1, 1, 0]);
  assert.deepEqual(puntos('saturacion', 'saturacion', [83, 84, 85, 86, 87, 88, 92, 93, 94, 95, 96, 97], { escala2: true, conOxigeno: true }), [3, 2, 2, 1, 1, 0, 0, 1, 1, 2, 2, 3]);
  assert.deepEqual(puntos('saturacion', 'saturacion', [93, 97, 100], { escala2: true }), [0, 0, 0], 'con aire, mucha saturación no suma');
  assert.deepEqual(puntos('presionAlta', 'presion', [90, 91, 100, 101, 110, 111, 219, 220]), [3, 2, 2, 1, 1, 0, 0, 3]);
  assert.deepEqual(puntos('pulso', 'pulso', [40, 41, 50, 51, 90, 91, 110, 111, 130, 131]), [3, 1, 1, 0, 0, 1, 1, 2, 2, 3]);
  assert.deepEqual(puntos('temperatura', 'temperatura', [35, 35.1, 36, 36.1, 38, 38.1, 39, 39.1]), [3, 1, 1, 0, 0, 1, 1, 2]);
  assert.equal(p({ alerta: false }).control, 'cada hora', 'uno solo en tres ya obliga');
  assert.equal(p({ respiraciones: 21 }).control, 'cada 4 a 6 horas');
  assert.equal(p({ respiraciones: 25, conOxigeno: true, pulso: 111 }).control, 'sin parar');
  // Los totales, justo en cada umbral y sin que ninguno solo llegue a tres: 1, 4, 5, 6 y 7.
  const suma = (e: Partial<SignosDeNews2>) => { const x = p(e); return [x.total, x.unoSoloEnTres, x.control]; };
  assert.deepEqual(suma({ temperatura: 38.1 }), [1, false, 'cada 4 a 6 horas']);
  assert.deepEqual(suma({ conOxigeno: true, respiraciones: 21 }), [4, false, 'cada 4 a 6 horas']);
  assert.deepEqual(suma({ conOxigeno: true, respiraciones: 21, temperatura: 38.1 }), [5, false, 'cada hora']);
  assert.deepEqual(suma({ conOxigeno: true, respiraciones: 21, pulso: 111 }), [6, false, 'cada hora']);
  assert.deepEqual(suma({ conOxigeno: true, respiraciones: 21, pulso: 111, temperatura: 38.1 }), [7, false, 'sin parar']);
  for (const [k, menor, mayor] of [['edad', 16, 115], ['respiraciones', 0, 80], ['saturacion', 40, 100], ['presionAlta', 30, 300], ['pulso', 0, 300], ['temperatura', 25, 45]] as const)
    assert.deepEqual([menor - 0.1, menor, mayor, mayor + 0.1].map((v) => news2({ ...SANA, [k]: v }).ok), [false, true, true, false], k);
  falta(news2({ ...SANA, edad: 15 }));
  falta(news2({ ...SANA, embarazada: true }));
  falta(news2({ ...SANA, temperatura: 99 }));
});

test('Glasgow: sin una respuesta no se suma', () => {
  assert.deepEqual([bien(glasgow({ ojos: 4, palabra: 4, movimiento: 6 }, 15)).total, bien(glasgow({ ojos: 4, palabra: 4, movimiento: 6 }, 15)).bajo], [14, 1]);
  assert.equal(bien(glasgow({ ojos: 1, palabra: 1, movimiento: 1 })).total, 3);
  for (const una of ['ojos', 'palabra', 'movimiento']) assert.match(falta(glasgow({ ...{ ojos: 4, palabra: 5, movimiento: 6 }, [una]: null } as Parameters<typeof glasgow>[0])), /^No se suma/, una);
  assert.equal(bien(glasgow({ ojos: 4, palabra: 5, movimiento: 6 })).total, 15);
  for (const mal of [{ ojos: 4.2 }, { ojos: 5 }, { ojos: 0 }, { palabra: 6 }, { palabra: 0 }, { movimiento: 7 }, { movimiento: 0 }]) falta(glasgow({ ...{ ojos: 4, palabra: 5, movimiento: 6 }, ...mal } as Parameters<typeof glasgow>[0]));
  for (const [anterior, entra] of [[2, false], [3, true], [15, true], [16, false], [10.5, false]] as const) assert.equal(glasgow({ ojos: 1, palabra: 1, movimiento: 1 }, anterior).ok, entra, String(anterior));
  for (const [r, limite] of [[{ ojos: 5 }, 'de 1 a 4'], [{ palabra: 6 }, 'de 1 a 5'], [{ movimiento: 7 }, 'de 1 a 6']] as const) assert.ok(falta(glasgow({ ...{ ojos: 4, palabra: 5, movimiento: 6 }, ...r } as unknown as Parameters<typeof glasgow>[0])).includes(limite));
  assert.match(falta(glasgow({ ojos: 1, palabra: 1, movimiento: 1 }, 16)), /de 3 a 15/);
});

test('remedios: la tabla solo tiene cruces con cita, y lo que no está se dice', () => {
  for (const c of CRUCES) assert.ok(FUENTES_CLINICAS[c.fuente].cita.length > 20, c.id);
  const nora = bien(crucesDeRemedios(['Metotrexato', 'Ácido fólico', 'Prednisona', 'Losartán', 'Levotiroxina', 'Ibuprofeno']));
  assert.deepEqual(nora.cruces.map((c) => c.cruce.id).sort(), ['antiinflamatorio-corticoide', 'ara-antiinflamatorio', 'levotiroxina-corticoide', 'metotrexato-antiinflamatorio', 'metotrexato-folico']);
  assert.equal(nora.paresSinFila, 10);
  assert.match(nora.dicho, /10 pares no están en la tabla: no quiere decir que no haya un cruce/);
  assert.deepEqual([...nora.noLosConoce], []);
  for (const f of ['ibuCorticoide', 'ibuMetotrexato', 'mtxConFolico', 'levoCorticoide'] as const) assert.ok(FUENTES_CLINICAS[f] && CRUCES.some((c) => c.fuente === f || c.ademas === f), f);
  const entera = crucesDeRemedios(['Metotrexato', 'Ibuprofeno']);
  assert.ok(entera.ok && entera.fuentes.includes('ibuMetotrexato') && entera.fuentes.includes('mtxAine'), 'las dos fichas van con la cuenta');
  assert.match(nora.cruces.find((c) => c.cruce.id === 'metotrexato-antiinflamatorio')!.cruce.pasa, /Desde 15 mg por semana, el prospecto argentino de ibuprofeno desaconseja juntarlos/);
  const ninguno = bien(crucesDeRemedios(['paracetamol', 'levotiroxina']));
  assert.match(ninguno.dicho, /^Ningún par está en la tabla de cruces\. No quiere decir que no haya un cruce\.$/);
  assert.equal(bien(crucesDeRemedios(['TRAMADOL ', 'Escitalopram'])).cruces.length, 1, 'da igual el orden y cómo esté escrito');
  falta(crucesDeRemedios(['ibuprofeno', 'Ibuprofeno 600 mg']));
  falta(crucesDeRemedios(['ibuprofeno', ' ']));
  falta(crucesDeRemedios(['ibuprofeno', 'Ibuprofeno']));
});

test('remedios: cada cruce nuevo, con el nivel que dice su texto', () => {
  const nivel = (...l: string[]) => bien(crucesDeRemedios(l)).cruces.map((c) => [c.cruce.id, c.cruce.nivel].join(' '));
  for (const [a, b, es] of [
    ['Acenocumarol', 'Aspirina', 'acenocumarol-antiagregante no-recomendado'],
    ['Acenocumarol', 'Heparina', 'acenocumarol-antiagregante no-recomendado'],
    ['Acenocumarol', 'Clopidogrel', 'acenocumarol-antiagregante no-recomendado'],
    ['Acenocumarol', 'Amoxicilina', 'acenocumarol-antibiotico con-control'],
    ['Acenocumarol', 'Cotrimoxazol', 'acenocumarol-antibiotico con-control'],
    ['Warfarina', 'Ibuprofeno', 'warfarina-antiinflamatorio con-control'],
    ['Apixabán', 'Ibuprofeno', 'apixaban-antiinflamatorio con-control'],
    ['Enalapril', 'Losartán', 'ieca-ara no-recomendado'],
    ['Losartán', 'Espironolactona', 'ara-espironolactona no-recomendado'],
    ['Digoxina', 'Verapamilo', 'digoxina-verapamilo con-control'],
    ['Metotrexato', 'Trimetoprima/sulfametoxazol', 'metotrexato-trimetoprima con-control'],
    ['Atenolol', 'Verapamilo', 'betabloqueante-verapamilo no-recomendado'],
    ['Ibuprofeno 600 mg', 'Prednisona 5 mg', 'antiinflamatorio-corticoide con-control'],
    ['Diclofenac', 'Meprednisona', 'antiinflamatorio-corticoide con-control'],
    ['Levotiroxina', 'Prednisona', 'levotiroxina-corticoide lo-nombra'],
    ['Metotrexato', 'Ácido fólico', 'metotrexato-folico lo-nombra'],
  ] as const) {
    assert.deepEqual(nivel(a, b), [es]);
    assert.deepEqual(nivel(b, a), [es]);
  }
  for (const c of CRUCES) {
    assert.ok(c.a.length && c.b.length && c.pasa.length > 10, c.id);
    if (c.fuente.startsWith('stopp')) assert.fail(`${c.id}: «la ficha» tiene que ser una ficha`);
  }
});
test('remedios: la droga se reconoce con la dosis al lado, y lo que no se conoce no se pierde', () => {
  const r = (...l: string[]) => { const x = bien(crucesDeRemedios(l)); return [x.cruces.map((c) => c.cruce.id), [...x.noLosConoce]]; };
  assert.deepEqual(r('Ibuprofeno 600 mg', 'Losartán 50'), [['ara-antiinflamatorio'], []]);
  assert.deepEqual(r('Losartán + hidroclorotiazida', 'ibuprofeno'), [['ara-antiinflamatorio'], ['hidroclorotiazida']]);
  assert.deepEqual(r('Losartán con amlodipina y ezetimibe', 'ibuprofeno')[1], ['amlodipina', 'ezetimibe']);
  assert.deepEqual(r('Ácido acetil salicílico 100 mg', 'Acenocumarol 4 mg')[0], ['acenocumarol-antiagregante']);
  assert.deepEqual(r('AAS', 'acenocumarol')[0], ['acenocumarol-antiagregante']);
  assert.deepEqual(r('Esomeprazol', 'Clopidogrel')[0], ['clopidogrel-omeprazol']);
  assert.deepEqual(r('Preibuprofeno', 'losartán'), [[], ['Preibuprofeno']], 'una palabra parecida no es la droga');
  assert.deepEqual(r('B12', 'losartán'), [[], ['B12']]);
  assert.deepEqual(r('Actron', 'losartán'), [[], ['Actron']], 'una marca no se adivina: se dice que no se conoce');
});

test('ningún texto de la clínica dice «sin cruces» ni manda a tomar, dejar o subir un remedio', () => {
  // Se lee el código: lo que aparece en la pantalla sale de acá.
  const carpeta = join(__dirname, '..', '..', 'src', 'clinica');
  assert.ok(existsSync(carpeta));
  for (const a of readdirSync(carpeta).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'fuentes.ts')) {
    const textos = [...readFileSync(join(carpeta, a), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').matchAll(/'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2]);
    for (const t of textos) assert.doesNotMatch(t, /\bsin cruces\b|\b(tomá|dejá de|dejar de tomar|suspend[eé]|sub[ií] la dosis|baj[aá] la dosis|empez[aá] a tomar)\b/i, `${a}: ${t}`);
  }
});

test('remedios repetidos: la misma droga en dos cajas y dos de la misma familia', () => {
  const r = bien(remediosRepetidos([{ nombre: 'Antigripal', drogas: ['Paracetamol', 'pseudoefedrina'] }, { nombre: 'Paracetamol 500', drogas: ['paracetamol'] }, { nombre: 'Ibuprofeno', drogas: ['ibuprofeno'] }, { nombre: 'Crema', drogas: ['diclofenac'] }]));
  assert.deepEqual(r.mismaDroga, [{ droga: 'Paracetamol', en: ['Antigripal', 'Paracetamol 500'] }]);
  assert.deepEqual(bien(remediosRepetidos([{ nombre: 'Crema', drogas: ['diclofenac'] }])).mismaFamilia, [], 'uno solo no se repite');
  assert.deepEqual(r.mismaFamilia, [{ familia: 'Antiinflamatorios', drogas: ['ibuprofeno', 'diclofenac'] }]);
});

test('plazos de ley: 48 horas, 10 días corridos y 5 hábiles', () => {
  const v = (pedido: 'copia' | 'acceso' | 'correccion', desde: string, feriados?: readonly string[]) => bien(plazoDelPedido({ pedido, desde, ahora: desde, feriados }));
  assert.equal(v('copia', '2027-01-04T10:00').vence, '2027-01-06T10:00');
  assert.equal(v('copia', '2024-02-28T23:30').vence, '2024-03-01T23:30');
  assert.equal(v('acceso', '2027-01-04T10:00').vence, '2027-01-14T23:59');
  assert.equal(v('correccion', '2027-01-08T10:00').vence, '2027-01-15T23:59', 'el viernes no cuenta, ni el fin de semana');
  assert.equal(v('correccion', '2027-02-04T10:00', ['2027-02-08', '2027-02-09']).vence, '2027-02-15T23:59');
  assert.equal(v('correccion', '2027-02-04T10:00').sinFeriados, true);
  assert.equal(bien(plazoDelPedido({ pedido: 'copia', desde: '2027-01-04T10:00', ahora: '2027-01-06T10:00' })).vencido, false);
  assert.equal(bien(plazoDelPedido({ pedido: 'copia', desde: '2027-01-04T10:00', ahora: '2027-01-06T10:01' })).vencido, true);
  for (const mal of ['2027-01-04 10:00', '2027-02-30T10:00', '2027-01-04T24:00', '2027-01-04T10:60', '']) assert.match(falta(plazoDelPedido({ pedido: 'copia', desde: mal, ahora: '2027-03-06T10:01' })), /Falta la fecha y la hora/, mal);
  assert.match(falta(plazoDelPedido({ pedido: 'copia', desde: '2027-01-04T10:00', ahora: '2027-01-04T09:59' })), /de después/);
  // Cada plazo con su ley: la 26.529 para la copia; la 25.326, artículos 14 y 16, para lo demás.
  assert.deepEqual((['copia', 'acceso', 'correccion'] as const).map((p) => ((x) => [x.ok && [...x.fuentes], x.ok && x.sinFeriados])(plazoDelPedido({ pedido: p, desde: '2027-01-04T10:00', ahora: '2027-01-04T10:00' }))), [[['l2652914'], false], [['l2532614'], false], [['l2532616'], true]]);
  assert.equal(v('correccion', '2027-01-04T10:00', []).sinFeriados, false);
});

test('quien cuida: cada condición, sola, alcanza para no ver', () => {
  const p = { firmado: true, retirado: false, vence: '2027-06-30', partes: ['turnos'] };
  assert.equal(veElCuidador(p, 'turnos', '2027-06-30').ve, true);
  for (const [cambio, parte, hoy] of [[{ firmado: false }, 'turnos', '2027-01-01'], [{ retirado: true }, 'turnos', '2027-01-01'], [{}, 'turnos', '2027-07-01'], [{}, 'notas', '2027-01-01'], [{ vence: '' }, 'turnos', '2027-01-01']] as const) assert.equal(veElCuidador({ ...p, ...cambio }, parte, hoy).ve, false);
  assert.equal(veElCuidador(null, 'turnos', '2027-01-01').ve, false);
  for (const [vence, hoy] of [['siempre', '2027-01-01'], ['2027-06-30', ''], ['2027-06-30', '1/1/2027']]) assert.match(veElCuidador({ ...p, vence }, 'turnos', hoy).motivo, /venció/, `${vence} ${hoy}`);
});

test('quién miró: lo que no tiene motivo se avisa', () => {
  const m = { conPermiso: false, conTurnoCerca: false, porUnPase: false, porEmergencia: false };
  assert.deepEqual(comoSeCuentaLaMirada({ ...m, quien: 'profesional' }), { grupo: 'Sin motivo registrado', avisar: true });
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'profesional', conTurnoCerca: true }).avisar, false);
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'profesional', conTurnoCerca: true, porEmergencia: true }).avisar, true);
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'administracion', porEmergencia: true }).grupo, 'Sin motivo registrado');
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'cuidador', porEmergencia: true }).avisar, true);
  const c = (quien: 'persona' | 'cuidador' | 'profesional' | 'administracion', mas: object = {}) => { const x = comoSeCuentaLaMirada({ ...m, quien, ...mas }); return [x.grupo, x.avisar]; };
  const SIN = ['Sin motivo registrado', true];
  assert.deepEqual([c('persona'), c('cuidador', { conPermiso: true }), c('cuidador')], [['Vos', false], ['Quien te cuida', false], SIN]);
  assert.deepEqual([c('profesional', { conTurnoCerca: true }), c('profesional', { porUnPase: true }), c('profesional', { porEmergencia: true }), c('profesional')], [['Tu equipo', false], ['Por un pase', false], ['Por una emergencia', true], SIN]);
  assert.deepEqual([c('administracion', { conTurnoCerca: true }), c('administracion'), c('administracion', { porUnPase: true })], [['Administración', false], SIN, SIN]);
});

test('la misma persona: solo se une con los cuatro datos', () => {
  const a = { dni: '99.999.999', nacimiento: '1980-05-14', apellido: 'Gómez', nombre: 'María Luz' };
  const con = (b: Partial<typeof a> | { dni: null }) => esLaMismaPersona(a, { ...a, ...b }).resultado;
  assert.equal(con({ dni: '99999999', apellido: 'GOMEZ' }), 'la-misma');
  assert.equal(con({ nombre: 'MARIA LUZ' }), 'la-misma');
  assert.equal(con({ nombre: 'Ana Luz' }), 'mirar', 'gemelas: mismo apellido, mismo día y un DNI mal cargado');
  assert.equal(con({ nombre: 'María' }), 'mirar');
  assert.equal(con({ nacimiento: '1980-05-15' }), 'mirar');
  assert.equal(con({ dni: '99999998' }), 'mirar');
  assert.equal(con({ dni: '99999998', apellido: 'Paz' }), 'otra');
  assert.equal(con({ dni: null }), 'pedir-dni');
  assert.equal(esLaMismaPersona({ ...a, apellido: '' }, { ...a, apellido: '' }).resultado, 'mirar', 'dos vacíos no son una coincidencia');
  assert.equal(esLaMismaPersona({ ...a, nombre: '' }, { ...a, nombre: '' }).resultado, 'mirar');
  assert.equal(esLaMismaPersona({ ...a, nacimiento: '' }, { ...a, nacimiento: '' }).resultado, 'mirar');
});

test('peso y simetría: la cuenta y nada más', () => {
  const p = bien(cambioDePeso([{ fecha: '2026-12-03', kg: 62.1 }, { fecha: '2023-08-28', kg: 68.4 }]));
  assert.deepEqual([p.kg, p.porcentaje, p.dias], [-6.3, -9.2, 1193]);
  for (const pocos of [[], [{ fecha: '2026-12-03', kg: 62.1 }], [{ fecha: '2026-12-03', kg: 62.1 }, { fecha: '2026-12-03', kg: 63 }]]) assert.match(falta(cambioDePeso(pocos)), /dos pesos de días distintos/);
  for (const [kg, entra] of [[19.9, false], [20, true], [400, true], [400.1, false]] as const) assert.equal(cambioDePeso([{ fecha: '2026-12-03', kg }, { fecha: '2026-12-04', kg: 70 }]).ok, entra, String(kg));
  assert.equal(bien(simetria({ operado: 134, otro: 161, contraReloj: false })).porcentaje, 83.2);
  assert.equal(bien(simetria({ operado: 2, otro: 1.8, contraReloj: true })).porcentaje, 90);
  for (const [operado, otro] of [[1, 0], [0, 1], [0, 0], [-1, -1], [NaN, 1], [1, NaN], [Infinity, 1], [1, Infinity]]) falta(simetria({ operado, otro, contraReloj: false }));
});