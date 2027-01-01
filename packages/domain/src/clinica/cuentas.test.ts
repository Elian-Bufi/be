import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as clinica from './index';
import {
  ANALISIS, CAMBIOS_DE_UNIDAD, CRUCES, CUENTAS_CLINICAS, CUENTAS_SIN_PASAR, FUENTES_CLINICAS,
  alPararse, azucarEnAyunas, cambiarDeUnidad, cambioDePeso, cambioDelFiltrado, cambioReal, casilleroDelRinon, colesterolCalculado, comoSeCuentaLaMirada, consultorioYCasa, crucesDeRemedios,
  edadEn, esLaMismaPersona, esViejo, filtrado, fraccionDeEyeccion, glasgow, lugarEnElRango, news2, plazoDelPedido, presionEnCasa, promedioDeLaGlicosilada, qtCorregido, recibirResultado, redondear,
  remediosRepetidos, simetria, sirveElRango, subidaDePeso, sumarDias, valorCritico, veElCuidador,
  type Cuenta, type SignosDeNews2,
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
    filtrado({ creatinina: 1, edad: 50, sexo: 'mujer', trazable: true }), casilleroDelRinon({ filtrado: 50, albumina: 10 }), azucarEnAyunas({ glucosa: 90, tieneFactores: null }), promedioDeLaGlicosilada(7),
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

test('fechas: lo que no existe no entra, y el 29 de febrero cumple', () => {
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

test('filtrado: los valores publicados de CKD-EPI 2021, y MDRD-4 con 186', () => {
  // 142 × (1,0/0,9)^−1,2 × 0,9938^55 = 88,9
  assert.equal(bien(filtrado({ creatinina: 1, edad: 55, sexo: 'varon', trazable: true })).filtrado, 89);
  // 142 × 0,9938^60 × 1,012 = 98,9: en κ las dos potencias valen 1
  assert.equal(bien(filtrado({ creatinina: 0.7, edad: 60, sexo: 'mujer', trazable: true })).filtrado, 99);
  // 186 × 50^−0,203 = 84,1
  const m = bien(filtrado({ creatinina: 1, edad: 50, sexo: 'varon', trazable: false }));
  assert.deepEqual([m.filtrado, m.formula], [84, 'mdrd-4']);
  assert.match(falta(filtrado({ creatinina: 1, edad: 50, sexo: 'varon', trazable: null })), /trazable/);
  for (const mal of [{ creatinina: 0 }, { creatinina: 88 }, { creatinina: NaN }, { edad: 17 }, { edad: 50.5 }]) falta(filtrado({ creatinina: 1, edad: 50, sexo: 'mujer', trazable: true, ...mal }));
});

test('el filtrado baja siempre que la creatinina sube', () => {
  for (const sexo of ['mujer', 'varon'] as const)
    for (const trazable of [true, false])
      for (let c = 0.3, antes = Infinity; c < 8; c += 0.05) {
        const f = bien(filtrado({ creatinina: c, edad: 60, sexo, trazable })).filtrado;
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
});

test('cambio del filtrado: cada análisis con la edad de ese día, la misma fórmula y sin estirar pocos días', () => {
  const e = { nacimiento: '1963-05-14', sexo: 'mujer' as const };
  const c = bien(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.78, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1.24, trazable: true } }));
  assert.deepEqual([c.antes, c.ahora, c.dias, c.pasaLaViaArgentina, c.pasaElVeintePorCiento], [87, 49, 1198, true, true]);
  const corto = bien(cambioDelFiltrado({ ...e, antes: { fecha: '2026-06-15', creatinina: 1.13, trazable: true }, ahora: { fecha: '2026-09-12', creatinina: 1.15, trazable: true } }));
  assert.equal(corto.dias, 89);
  assert.equal(corto.porAnio, null);
  assert.match(falta(cambioDelFiltrado({ ...e, antes: { fecha: '2023-08-14', creatinina: 0.78, trazable: false }, ahora: { fecha: '2026-11-24', creatinina: 1.24, trazable: true } })), /distinta manera/);
  falta(cambioDelFiltrado({ ...e, antes: { fecha: '2026-11-24', creatinina: 1, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1, trazable: true } }));
  falta(cambioDelFiltrado({ ...e, antes: { fecha: '1960-11-24', creatinina: 1, trazable: true }, ahora: { fecha: '2026-11-24', creatinina: 1, trazable: true } }));
});

test('azúcar: los cortes de la guía, sin nombrar una enfermedad', () => {
  const f = (glucosa: number, tieneFactores: boolean | null = null) => bien(azucarEnAyunas({ glucosa, tieneFactores }));
  assert.deepEqual([f(70).corresponde, f(71).corresponde, f(99).corresponde, f(125).corresponde, f(126).corresponde], ['bajo', 'debajo-del-corte', 'debajo-del-corte', 'completar', 'repetir']);
  assert.equal(f(104).corresponde, null, 'entre 100 y 109 depende de los factores, y no se elige por nadie');
  assert.equal(f(104, true).corresponde, 'completar');
  assert.equal(f(109, false).corresponde, 'debajo-del-corte');
  assert.equal(f(110, false).corresponde, 'completar');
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
  assert.equal(c(300, 30, 801).ldl, null);
  assert.equal(c(190, 38, 260).ldl, 107);
  falta(colesterolCalculado({ total: 50, hdl: 50, trigliceridos: 100 }));
  falta(colesterolCalculado({ total: 120, hdl: 60, trigliceridos: 799 }));
});

test('presión en casa: el primer día no cuenta, aunque venga desordenado', () => {
  const t = (fecha: string, alta: number, baja: number) => ({ fecha, alta, baja });
  const p = bien(presionEnCasa([t('2026-12-03', 134, 84), t('2026-12-01', 170, 100), t('2026-12-02', 134, 84)]));
  assert.deepEqual([p.promedio, p.llegaAlCorte, p.alcanzaParaElConsenso, p.alcanzaParaLaGuia], [{ alta: 134, baja: 84 }, false, true, false]);
  assert.equal(p.promedioConTodas.alta, 146);
  assert.equal(bien(presionEnCasa([t('2026-12-01', 120, 70), t('2026-12-02', 120, 85)])).llegaAlCorte, true);
  falta(presionEnCasa([t('2026-12-01', 120, 70), t('2026-12-01', 120, 70)]));
  falta(presionEnCasa([t('2026-12-01', 80, 120), t('2026-12-02', 120, 70)]));
  falta(presionEnCasa([]));
});

test('consultorio y casa tienen cortes distintos', () => {
  const d = (a: number, b: number, c: number, e: number) => bien(consultorioYCasa({ consultorio: { alta: a, baja: b }, casa: { alta: c, baja: e } })).donde;
  assert.deepEqual([d(139, 89, 134, 84), d(140, 80, 134, 84), d(139, 89, 135, 70), d(120, 90, 120, 85)], ['en-ninguno', 'solo-en-el-consultorio', 'solo-en-casa', 'en-los-dos']);
});

test('al pararse: las dos fuentes argentinas difieren justo en 20 y en 10', () => {
  const p = (a: number, b: number) => bien(alPararse({ acostada: { alta: 140, baja: 80 }, alMinuto: { alta: 139, baja: 80 }, aLosTres: { alta: 140 - a, baja: 80 - b } }));
  assert.deepEqual([p(19, 9).llegaAlConsenso, p(20, 0).llegaAlConsenso, p(20, 0).llegaALaGuia, p(21, 0).llegaALaGuia, p(0, 10).llegaAlConsenso, p(0, 10).llegaALaGuia], [false, true, false, true, true, false]);
});

test('corazón: QT, fracción de eyección y peso', () => {
  const q = (qt: number, sexo: 'mujer' | 'varon') => bien(qtCorregido({ qt, latidos: 60, sexo })).lugar;
  assert.deepEqual([q(450, 'varon'), q(451, 'varon'), q(460, 'mujer'), q(461, 'mujer'), q(500, 'mujer'), q(501, 'mujer')], ['dentro', 'largo', 'dentro', 'largo', 'largo', 'muy-largo']);
  const f = (n: number) => { const x = bien(fraccionDeEyeccion(n)); return [x.argentina, x.europa]; };
  assert.deepEqual([f(40), f(41), f(49), f(50)], [['reducida', 'reducida'], ['levemente reducida', 'reducida'], ['levemente reducida', 'reducida'], ['preservada', 'preservada']]);
  falta(fraccionDeEyeccion(40.5));
  const s = (...kg: readonly (readonly [string, number])[]) => subidaDePeso(kg.map(([fecha, k]) => ({ fecha, kg: k })));
  assert.equal(bien(s(['2026-12-01', 70], ['2026-12-03', 72])).avisar, true);
  assert.equal(bien(s(['2026-12-01', 70], ['2026-12-04', 72])).avisar, false);
  assert.equal(bien(s(['2026-12-08', 72.5], ['2026-12-01', 70])).avisar, true);
  falta(s(['2026-12-01', 70], ['2026-12-20', 80]));
});

test('un cambio de verdad: la creatinina de 0,82 a 0,99 sí; de 1,00 a 1,10 no', () => {
  assert.equal(bien(cambioReal({ analisis: 'creatinina', antes: 0.82, ahora: 0.99, errorDelLaboratorio: 1.1 })).esMasDeLoQueVariaSolo, true);
  const c = bien(cambioReal({ analisis: 'creatinina', antes: 1, ahora: 1.1 }));
  assert.equal(c.esMasDeLoQueVariaSolo, false);
  assert.equal(c.errorSupuesto, true);
  assert.ok(c.sube > -c.baja, 'para subir hace falta más que para bajar');
  assert.match(falta(cambioReal({ analisis: 'pcr', antes: 4, ahora: 14 })), /fuente/);
  falta(cambioReal({ analisis: 'tsh', antes: 0, ahora: 3 }));
});

test('laboratorio: el rango es el del informe, con los bordes adentro', () => {
  const r = { desde: 0.5, hasta: 1.1 };
  assert.deepEqual([0.49, 0.5, 1.1, 1.11].map((v) => lugarEnElRango(v, r)), ['por-debajo', 'dentro', 'dentro', 'por-encima']);
  assert.equal(lugarEnElRango(1, null), 'sin-rango');
  assert.equal(lugarEnElRango(1, { desde: 2, hasta: 1 }), 'sin-rango', 'un rango al revés no se usa');
  assert.equal(lugarEnElRango(7, { desde: null, hasta: 5 }), 'por-encima');
});

test('laboratorio: cada análisis tiene unidad UCUM y un LOINC con su dígito de control bien', () => {
  const loincs = Object.values(ANALISIS).map((a) => a.loinc);
  assert.equal(new Set(loincs).size, loincs.length);
  for (const a of Object.values(ANALISIS)) {
    assert.ok(a.ucum && a.posible[0] < a.posible[1], a.nombre);
    // Módulo 10 de LOINC: de derecha a izquierda, uno sí y uno no se duplican.
    const [cuerpo, control] = a.loinc.split('-');
    const suma = [...cuerpo].reverse().map((d, i) => (i % 2 ? Number(d) : Number(d) * 2)).reduce((s, n) => s + Math.floor(n / 10) + (n % 10), 0);
    assert.equal((10 - (suma % 10)) % 10, Number(control), `${a.nombre} ${a.loinc}`);
    if (a.argentina) for (const f of a.argentina.fuentes) assert.equal(FUENTES_CLINICAS[f].argentina, true, a.nombre);
    if (a.afuera) assert.equal(FUENTES_CLINICAS[a.afuera.fuente].argentina, false, a.nombre);
  }
});

test('un valor que obliga a llamar: manda el corte del laboratorio', () => {
  const v = (valor: number, internado = false) => bien(valorCritico({ analisis: 'potasio', valor, internado }));
  assert.deepEqual([v(2.8).lado, v(2.9).lado, v(5.9).lado, v(6).lado], ['bajo', null, null, 'alto']);
  assert.deepEqual([v(6, true).minutos, v(6).minutos], [20, 60]);
  assert.equal(bien(valorCritico({ analisis: 'potasio', valor: 6.2, internado: false, cortesDelLaboratorio: { bajo: 2.5, alto: 6.5 } })).lado, null);
  falta(valorCritico({ analisis: 'creatinina', valor: 9, internado: false }));
});

test('unidades: ida y vuelta da lo mismo, y una unidad ajena no entra', () => {
  for (const [a, c] of Object.entries(CAMBIOS_DE_UNIDAD)) {
    const ida = bien(cambiarDeUnidad(a as 'glucosa', 123.4, c.de));
    assert.ok(Math.abs(bien(cambiarDeUnidad(a as 'glucosa', ida.valor, c.a)).valor - 123.4) < 1e-9);
  }
  assert.equal(bien(cambiarDeUnidad('creatinina', 1.2, 'mg/dL')).texto, '106,1 umol/L');
  falta(cambiarDeUnidad('creatinina', 1.2, 'mmol/L'));
});

test('la puerta de entrada: lo dudoso se frena', () => {
  const r = { estado: 'F', loinc: '2160-0', ucum: 'mg/dL', deQuien: 'confirmada' as const, yaHabiaUno: false };
  assert.equal(recibirResultado(r).destino, 'guardar');
  assert.equal(recibirResultado({ ...r, deQuien: 'dudosa' }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, loinc: null }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, loinc: '9999-9' }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, ucum: 'umol/L' }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, estado: 'Z' }).destino, 'frenar');
  assert.equal(recibirResultado({ ...r, estado: 'C', yaHabiaUno: true }).destino, 'corregir');
  assert.equal(recibirResultado({ ...r, estado: 'W', ucum: null }).destino, 'retirar');
  assert.equal(recibirResultado({ ...r, estado: 'P' }).destino, 'guardar-provisorio');
  assert.equal(recibirResultado({ ...r, estado: 'X', ucum: null }).destino, 'sin-valor');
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
  falta(news2({ ...SANA, edad: 15 }));
  falta(news2({ ...SANA, embarazada: true }));
  falta(news2({ ...SANA, temperatura: 99 }));
});

test('Glasgow: sin una respuesta no se suma', () => {
  assert.deepEqual([bien(glasgow({ ojos: 4, palabra: 4, movimiento: 6 }, 15)).total, bien(glasgow({ ojos: 4, palabra: 4, movimiento: 6 }, 15)).bajo], [14, 1]);
  assert.equal(bien(glasgow({ ojos: 1, palabra: 1, movimiento: 1 })).total, 3);
  falta(glasgow({ ojos: 4, palabra: null, movimiento: 6 }));
});

test('remedios: la tabla solo tiene cruces con cita, y lo que no está se dice', () => {
  for (const c of CRUCES) assert.ok(FUENTES_CLINICAS[c.fuente].cita.length > 20, c.id);
  const nora = bien(crucesDeRemedios(['Metotrexato', 'Ácido fólico', 'Prednisona', 'Losartán', 'Levotiroxina', 'Ibuprofeno']));
  assert.deepEqual(nora.cruces.map((c) => c.cruce.id).sort(), ['ara-antiinflamatorio', 'metotrexato-antiinflamatorio']);
  assert.equal(nora.paresSinFila, 13);
  assert.match(nora.dicho, /13 pares no están en la tabla: no quiere decir que no haya un cruce/);
  assert.deepEqual([...nora.noLosConoce], ['Ácido fólico', 'Prednisona', 'Levotiroxina']);
  const ninguno = bien(crucesDeRemedios(['paracetamol', 'levotiroxina']));
  assert.match(ninguno.dicho, /^Ningún par está en la tabla de cruces\. No quiere decir que no haya un cruce\.$/);
  assert.equal(bien(crucesDeRemedios(['TRAMADOL ', 'Escitalopram'])).cruces.length, 1, 'da igual el orden y cómo esté escrito');
  falta(crucesDeRemedios(['ibuprofeno', 'Ibuprofeno']));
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
  falta(plazoDelPedido({ pedido: 'copia', desde: '2027-01-04 10:00', ahora: '2027-01-06T10:01' }));
});

test('quien cuida: cada condición, sola, alcanza para no ver', () => {
  const p = { firmado: true, retirado: false, vence: '2027-06-30', partes: ['turnos'] };
  assert.equal(veElCuidador(p, 'turnos', '2027-06-30').ve, true);
  for (const [cambio, parte, hoy] of [[{ firmado: false }, 'turnos', '2027-01-01'], [{ retirado: true }, 'turnos', '2027-01-01'], [{}, 'turnos', '2027-07-01'], [{}, 'notas', '2027-01-01'], [{ vence: '' }, 'turnos', '2027-01-01']] as const) assert.equal(veElCuidador({ ...p, ...cambio }, parte, hoy).ve, false);
  assert.equal(veElCuidador(null, 'turnos', '2027-01-01').ve, false);
});

test('quién miró: lo que no tiene motivo se avisa', () => {
  const m = { conPermiso: false, conTurnoCerca: false, porUnPase: false, porEmergencia: false };
  assert.deepEqual(comoSeCuentaLaMirada({ ...m, quien: 'profesional' }), { grupo: 'Sin motivo registrado', avisar: true });
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'profesional', conTurnoCerca: true }).avisar, false);
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'profesional', conTurnoCerca: true, porEmergencia: true }).avisar, true);
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'administracion', porEmergencia: true }).grupo, 'Sin motivo registrado');
  assert.equal(comoSeCuentaLaMirada({ ...m, quien: 'cuidador', porEmergencia: true }).avisar, true);
});

test('la misma persona: solo se une con los tres datos', () => {
  const a = { dni: '99.999.999', nacimiento: '1980-05-14', apellido: 'Gómez' };
  const con = (b: Partial<typeof a> | { dni: null }) => esLaMismaPersona(a, { ...a, ...b }).resultado;
  assert.equal(con({ dni: '99999999', apellido: 'GOMEZ' }), 'la-misma');
  assert.equal(con({ nacimiento: '1980-05-15' }), 'mirar');
  assert.equal(con({ dni: '99999998' }), 'mirar');
  assert.equal(con({ dni: '99999998', apellido: 'Paz' }), 'otra');
  assert.equal(con({ dni: null }), 'pedir-dni');
  assert.equal(esLaMismaPersona({ ...a, apellido: '' }, { ...a, apellido: '' }).resultado, 'mirar', 'dos vacíos no son una coincidencia');
  assert.equal(esLaMismaPersona({ ...a, nacimiento: '' }, { ...a, nacimiento: '' }).resultado, 'mirar');
});

test('peso y simetría: la cuenta y nada más', () => {
  const p = bien(cambioDePeso([{ fecha: '2026-12-03', kg: 62.1 }, { fecha: '2023-08-28', kg: 68.4 }]));
  assert.deepEqual([p.kg, p.porcentaje, p.dias], [-6.3, -9.2, 1193]);
  falta(cambioDePeso([{ fecha: '2026-12-03', kg: 62.1 }]));
  assert.equal(bien(simetria({ operado: 134, otro: 161, contraReloj: false })).porcentaje, 83.2);
  assert.equal(bien(simetria({ operado: 2, otro: 1.8, contraReloj: true })).porcentaje, 90);
  falta(simetria({ operado: 1, otro: 0, contraReloj: false }));
});