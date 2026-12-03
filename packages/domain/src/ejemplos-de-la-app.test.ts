/**
 * Los ejemplos de la app (DL-211, `ejemplos-de-la-app.ts`): tienen la forma de las respuestas de la API (sus mismos
 * esquemas), sus identificadores no pueden ser los de una cuenta, lo inventado lleva «(ejemplo)», las opciones y los
 * ejercicios son los reales de BE, las fechas salen de «hoy» y ningún texto califica.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUANDO_EN_LA_APP,
  diaDelRegistroDeEjemplo,
  DiaDelRegistroSchema,
  diasConSesionDeEjemplo,
  esDeEjemplo,
  evolucionDeEjemplo,
  EvolucionResponseSchema,
  HoyConOpcionesResponseSchema,
  hoyDeNutricionDeEjemplo,
  PESO_DE_EJEMPLO,
  SesionDeOcurrenciaSchema,
  sesionDeEjemplo,
  sesionesRegistradasDeEjemplo,
  terminosProhibidosEn,
  ultimaToma,
} from './index';

const DIAS = ['2026-12-02', '2026-12-07', '2027-01-01', '2027-03-01'];

test('cada ejemplo pasa por el esquema de su respuesta, con cualquier «hoy»', () => {
  for (const hoy of DIAS) {
    assert.equal(HoyConOpcionesResponseSchema.safeParse(hoyDeNutricionDeEjemplo(hoy)).success, true, hoy);
    assert.equal(EvolucionResponseSchema.safeParse(evolucionDeEjemplo(hoy)).success, true, hoy);
    assert.equal(DiaDelRegistroSchema.safeParse(diaDelRegistroDeEjemplo(hoy)).success, true, hoy);
  }
  assert.equal(SesionDeOcurrenciaSchema.safeParse(sesionDeEjemplo()).success, true);
});

test('ningún identificador puede ser el de una cuenta: todos empiezan con «ejemplo-»', () => {
  const ids: string[] = [];
  const juntar = (valor: unknown, clave = ''): void => {
    if (typeof valor === 'string' && /(Id|^id)$/.test(clave)) ids.push(valor);
    else if (Array.isArray(valor)) valor.forEach((v) => juntar(v, clave));
    else if (valor && typeof valor === 'object') for (const [k, v] of Object.entries(valor)) juntar(v, k);
  };
  juntar(hoyDeNutricionDeEjemplo('2026-12-02'));
  juntar(evolucionDeEjemplo('2026-12-02'));
  juntar(sesionDeEjemplo());
  for (const s of sesionesRegistradasDeEjemplo('2026-12-02')) ids.push(s.id);
  assert.ok(ids.length > 20);
  for (const i of ids) assert.ok(esDeEjemplo(i), i);
});

test('el plan de Nutrición: cuatro comidas con opciones del Recetario de BE, desayuno y almuerzo registrados', () => {
  const { data } = hoyDeNutricionDeEjemplo('2026-12-02');
  assert.deepEqual(
    data.meals.map((m) => [m.label, m.options.length]),
    [
      ['Desayuno', 2],
      ['Almuerzo', 3],
      ['Merienda', 2],
      ['Cena', 3],
    ],
  );
  assert.equal(data.meals[0]!.options[0]!.label, 'Avena cocida con banana y canela');
  assert.deepEqual(
    data.meals.map((m) => m.recordId !== null),
    [true, true, false, false],
  );
  // Cada registro apunta a su comida y a una opción que esa comida tiene.
  for (const r of data.records) {
    const comida = data.meals.find((m) => m.mealId === r.meal?.mealId)!;
    assert.equal(comida.recordId, r.recordId);
    assert.ok(comida.options.some((o) => o.optionId === r.option?.optionId));
    assert.equal(r.localDate, '2026-12-02');
  }
});

test('la sesión «Piernas A (ejemplo)»: tres ejercicios del catálogo de BE', () => {
  const s = sesionDeEjemplo();
  assert.equal(s.label, 'Piernas A (ejemplo)');
  assert.deepEqual(
    s.prescriptions.map((p) => [p.exerciseName, p.sets.length]),
    [
      ['Sentadilla trasera con barra', 4],
      ['Peso muerto rumano con barra', 3],
      ['Sentadilla búlgara con mancuernas', 3],
    ],
  );
});

test('las sesiones realizadas: lunes, miércoles y viernes hasta hoy, nunca después; la más nueva primero', () => {
  // Miércoles 2/12/2026: el lunes 30/11 y hoy.
  assert.deepEqual(diasConSesionDeEjemplo('2026-12-02', 3), ['2026-11-30', '2026-12-02']);
  // En 30 días hay entre 12 y 13 lunes, miércoles y viernes.
  for (const hoy of DIAS) {
    const n = diasConSesionDeEjemplo(hoy, 30).length;
    assert.ok(n >= 12 && n <= 13, `${hoy}: ${n}`);
    for (const f of diasConSesionDeEjemplo(hoy, 30)) assert.ok(f <= hoy);
  }
  const ultimas = sesionesRegistradasDeEjemplo('2026-12-02');
  assert.deepEqual(
    ultimas.map((s) => s.fecha),
    ['2026-12-02', '2026-11-30', '2026-11-27'],
  );
  for (const s of ultimas) assert.match(s.sesion, /\(ejemplo\)$/);
});

test('el peso: tres tomas comparables que terminan en 67,4 kg, la última una semana antes de hoy', () => {
  const datos = evolucionDeEjemplo('2026-12-02').data;
  const toma = ultimaToma(datos);
  assert.ok(toma);
  assert.equal(toma.fecha, '2026-11-25');
  assert.deepEqual(
    datos.metrics[0]!.series.map((p) => p.value),
    PESO_DE_EJEMPLO.map((p) => p.kg),
  );
});

test('ningún texto califica', () => {
  const textos = [
    ...Object.values(CUANDO_EN_LA_APP),
    ...hoyDeNutricionDeEjemplo('2026-12-02').data.meals.flatMap((m) => [m.label, ...m.options.map((o) => o.label)]),
    sesionDeEjemplo().label,
    ...sesionDeEjemplo().prescriptions.map((p) => p.exerciseName),
  ];
  for (const t of textos) assert.deepEqual(terminosProhibidosEn(t), [], t);
});
