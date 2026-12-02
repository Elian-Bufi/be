/**
 * Lo dudoso (`lo-dudoso.ts`): una sola regla para el Resumen de Entrenamiento, «Analizar» (la estimación de fuerza) y el
 * 1RM de referencia del editor. Se prueba la regla con sus bordes y que las tres piezas la apliquen igual: una carga de
 * 800 kg no entra en ninguna, así el mismo ejercicio no da un 1RM distinto en dos pantallas.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  esCargaDudosa,
  esDescansoDudoso,
  esDiaDeNutricionDudoso,
  esSaltoDePesoDudoso,
  esSerieDudosa,
  esSesionDudosa,
  LIMITES_CREIBLES,
  LIMITES_DE_ANTROPOMETRIA,
  LIMITES_DE_NUTRICION,
  porQueEsDudosa,
  textoDeLosDudosos,
  VERSION_DE_LO_DUDOSO,
} from './lo-dudoso';
import { COPY_FUERZA, estimarLaSerie, motivoEnPalabras, seriesElegidasDeLaSesion, terminosProhibidosDeFuerzaEn, type SerieParaEstimar } from './estimacion-de-fuerza';
import { calibrar, COPY_UNO_RM, entraEnElRegistro } from './repeticion-maxima';
import { MotivoFueraDeLaEstimacionApiSchema } from './contratos-fuerza';

const BANCA = 'b5a3ddca-2d35-5d67-833b-cedfe0f6b1d7';
const kg = (value: number) => ({ value, unit: 'kg' as const });
const lb = (value: number) => ({ value, unit: 'lb' as const });

/** Una serie escrita por la persona en la app, con la procedencia de cada valor (ED-70). */
const escrita = (carga: number, repeticiones: number, rir: number, unidad: 'kg' | 'lb' = 'kg'): SerieParaEstimar => ({
  exerciseId: BANCA,
  fuente: 'PERSONA',
  recordedAs: 'TYPED',
  fieldOrigins: { load: 'PERSON', completedRepetitions: 'PERSON', rir: 'PERSON' },
  load: { value: carga, unit: unidad },
  completedRepetitions: repeticiones,
  rir,
  fechaCivil: '2026-12-01',
});

test('Los límites de Entrenamiento son los de Dirección (18/11), y la regla tiene versión', () => {
  assert.deepEqual(LIMITES_CREIBLES.cargaMaxima, { kg: 500, lb: 1100 });
  assert.equal(LIMITES_CREIBLES.descansoMaximoMs, 600_000);
  assert.equal(LIMITES_CREIBLES.sesionMaximaMinutos, 240);
  assert.equal(VERSION_DE_LO_DUDOSO, 1);
});

test('Una serie: el tope todavía es creíble, un gramo más no; 0 repeticiones es dudosa, sin carga no', () => {
  assert.equal(esCargaDudosa(kg(500)), false);
  assert.equal(esCargaDudosa(kg(500.5)), true);
  assert.equal(esCargaDudosa(lb(1100)), false);
  assert.equal(esCargaDudosa(lb(1101)), true);
  assert.equal(esCargaDudosa(lb(600)), false, '600 lb no son 600 kg: cada unidad con su tope');
  assert.equal(esCargaDudosa(null), false);
  assert.equal(esSerieDudosa({ completedRepetitions: 0, load: kg(80) }), true);
  assert.equal(esSerieDudosa({ completedRepetitions: 0, load: null }), true);
  assert.equal(esSerieDudosa({ completedRepetitions: null, load: kg(80) }), false, 'sin repeticiones escritas no es 0');
  assert.equal(esSerieDudosa({ completedRepetitions: 8, load: null }), false);
  assert.equal(porQueEsDudosa({ completedRepetitions: 0, load: kg(800) }), 'load', 'la carga se dice primero');
  assert.equal(porQueEsDudosa({ completedRepetitions: 0, load: kg(80) }), 'completedRepetitions');
  assert.equal(porQueEsDudosa({ completedRepetitions: 8, load: kg(80) }), null);
});

test('Descansos y sesiones: 10 min y 4 h todavía son creíbles', () => {
  assert.equal(esDescansoDudoso(600_000), false);
  assert.equal(esDescansoDudoso(600_001), true);
  assert.equal(esSesionDudosa(240), false);
  assert.equal(esSesionDudosa(241), true);
  assert.equal(esSesionDudosa(null), false);
  assert.equal(esSesionDudosa(undefined), false);
});

test('El texto es el mismo en todas las pantallas, y sin dudosos no dice nada (nunca «0 datos dudosos»)', () => {
  assert.equal(textoDeLosDudosos(0), null);
  assert.equal(textoDeLosDudosos(-1), null);
  assert.equal(textoDeLosDudosos(1), '1 dato dudoso sin contar');
  assert.equal(textoDeLosDudosos(3), '3 datos dudosos sin contar');
  assert.equal(textoDeLosDudosos(1200), '1.200 datos dudosos sin contar');
});

test('Nutrición y Antropometría: el lugar está, sin límites inventados; mientras no los fije Dirección, nada es dudoso', () => {
  assert.equal(LIMITES_DE_NUTRICION, null);
  assert.equal(LIMITES_DE_ANTROPOMETRIA, null);
  assert.equal(esDiaDeNutricionDudoso(25_000), false);
  assert.equal(esSaltoDePesoDudoso({ fecha: '2026-12-01', kg: 70 }, { fecha: '2026-12-02', kg: 120 }), false);
  // Con límites declarados (los de una prueba, no los de BE), la regla funciona.
  const nutricion = { energiaDelDiaKcal: { minima: 300, maxima: 9000 } };
  assert.equal(esDiaDeNutricionDudoso(9001, nutricion), true);
  assert.equal(esDiaDeNutricionDudoso(9000, nutricion), false);
  assert.equal(esDiaDeNutricionDudoso(null, nutricion), false, 'sin valor no hay nada que dudar');
  const antropometria = { saltoDePesoKg: 5, diasEntreTomas: 7 };
  assert.equal(esSaltoDePesoDudoso({ fecha: '2026-12-01', kg: 70 }, { fecha: '2026-12-03', kg: 76 }, antropometria), true);
  assert.equal(esSaltoDePesoDudoso({ fecha: '2026-12-01', kg: 70 }, { fecha: '2026-12-30', kg: 76 }, antropometria), false, 'tomas lejanas: el cambio puede ser real');
});

test('Analizar: la estimación de fuerza deja afuera lo dudoso, dice por qué y lo cuenta como su propio motivo', () => {
  const r = estimarLaSerie(escrita(800, 5, 1));
  assert.equal(r.entra, false);
  assert.deepEqual(!r.entra && [r.motivo, r.campos], ['DATO_DUDOSO', ['load']]);
  assert.equal(!r.entra && motivoEnPalabras(r), COPY_FUERZA.datoDudosoPorLaCarga);
  const cero = estimarLaSerie(escrita(80, 0, 1));
  assert.deepEqual(!cero.entra && [cero.motivo, cero.campos], ['DATO_DUDOSO', ['completedRepetitions']]);
  assert.equal(!cero.entra && motivoEnPalabras(cero), COPY_FUERZA.datoDudosoPorLasRepeticiones);
  assert.equal(estimarLaSerie(escrita(1100, 5, 1, 'lb')).entra, true, '1100 lb todavía se estima');
  // El motivo viaja en la API: el contrato lo conoce.
  assert.equal(MotivoFueraDeLaEstimacionApiSchema.safeParse('DATO_DUDOSO').success, true);
  // La regla por sesión elige entre las creíbles: el tipeo de 800 no se lleva la sesión.
  const elegidas = seriesElegidasDeLaSesion([escrita(100, 5, 1), escrita(800, 5, 1)], { incluirOrientativas: false });
  assert.deepEqual(
    elegidas.map((e) => [e.posicion, e.estimacion.carga]),
    [[0, 100]],
  );
  for (const t of [COPY_FUERZA.datoDudosoPorLaCarga, COPY_FUERZA.datoDudosoPorLasRepeticiones, COPY_FUERZA.motivo.DATO_DUDOSO, COPY_FUERZA.cargaDudosa]) assert.deepEqual(terminosProhibidosDeFuerzaEn(t), [], t);
});

test('El 1RM del editor: lo dudoso no calibra ni es el registro, con la misma regla', () => {
  assert.deepEqual(calibrar({ carga: kg(600), repeticiones: 1, rir: 0 }), { ok: false, motivo: 'DATO_DUDOSO' });
  assert.deepEqual(calibrar({ carga: kg(500), repeticiones: 1, rir: 0 }), { ok: true, valor: kg(500) });
  assert.deepEqual(calibrar({ carga: kg(900), repeticiones: 12, rir: 2 }), { ok: false, motivo: 'FUERA_DE_ESCALA' }, 'la escala de la base se mira antes');
  const persona = { recordedAs: 'TYPED' as const, fieldOrigins: { load: 'PERSON' as const, completedRepetitions: 'PERSON' as const, rir: 'PERSON' as const } };
  assert.equal(entraEnElRegistro({ ...persona, load: kg(520), completedRepetitions: 8, rir: 1 }), false);
  assert.equal(entraEnElRegistro({ ...persona, load: kg(120), completedRepetitions: 8, rir: 1 }), true);
  assert.deepEqual(terminosProhibidosDeFuerzaEn(COPY_UNO_RM.motivo.DATO_DUDOSO), []);
});
