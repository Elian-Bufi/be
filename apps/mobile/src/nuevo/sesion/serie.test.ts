import { describe, expect, test } from '@jest/globals';
import type { EjecucionDeEntrenamiento, ObjetivoDeSerie, PrescripcionConObjetivos, SerieEjecutadaApi } from '@be/domain';
import { FILA_VACIA, serieAlTildar, type FilaDeLaTabla, type FilaEscrita } from '../../series-de-la-sesion';
import { comoSeEstaHaciendo, laSerieQueCorre } from './cambiados';
import {
  cargaALaVista,
  cargaPorEscribir,
  conQueSeHace,
  filaDelEsfuerzo,
  loQuePideElPlan,
  loQueTePide,
  loQueTePideParaLeer,
  conSuBase,
  loRegistrado,
  moverLaCarga,
  moverLasRepeticiones,
  nombreDeLaSerie,
  opcionesDelEsfuerzo,
  pasoDeLaCarga,
  renglonesJuntos,
  repeticionesALaVista,
  repeticionesDeReferencia,
  seriesDeLaVezPasada,
  textoDeHecha,
  vaPorTiempo,
  type SerieDeAntes,
} from './serie';

const objetivo = (o: { kg?: number; lb?: number; reps?: number | [number, number]; rir?: number; descanso?: number } = {}): ObjetivoDeSerie =>
  ({
    repetitions: o.reps === undefined ? null : Array.isArray(o.reps) ? { min: o.reps[0], max: o.reps[1] } : { value: o.reps },
    rir: o.rir ?? null,
    suggestedLoad: o.kg !== undefined ? { value: o.kg, unit: 'kg' } : o.lb !== undefined ? { value: o.lb, unit: 'lb' } : null,
    restSeconds: o.descanso ?? null,
  }) as ObjetivoDeSerie;

const hecha = (setIndex: number, kg: number | null, reps: number | null, extra: Partial<SerieEjecutadaApi> = {}): SerieEjecutadaApi =>
  ({ setIndex, load: kg === null ? null : { value: kg, unit: 'kg' }, completedRepetitions: reps, rir: null, perceivedExertion: null, ...extra }) as SerieEjecutadaApi;

const fila = (setIndex: number, o: ObjetivoDeSerie | null, registrada: SerieEjecutadaApi | null = null, tipo: 'WORKING' | 'WARM_UP' = 'WORKING'): FilaDeLaTabla => ({
  setIndex,
  objetivo: o,
  nota: null,
  planificada: o !== null,
  tipo,
  numero: tipo === 'WARM_UP' ? null : setIndex,
  estado: registrada ? 'guardada' : 'sin-registrar',
  proteccion: null,
  registrada,
});

const antes = (series: readonly (readonly [number | null, number | null])[], tipo: 'WORKING' | 'WARM_UP' = 'WORKING'): SerieDeAntes[] =>
  series.map(([kg, reps], i) => ({ tipo, orden: i + 1, carga: kg === null ? null : { value: kg, unit: 'kg' as const }, repeticiones: reps, segundos: null }));

const carga = (filas: FilaDeLaTabla[], i: number, deAntes: SerieDeAntes[] = [], escrita: FilaEscrita = FILA_VACIA, unidad: 'kg' | 'lb' = 'kg') => cargaALaVista({ fila: filas[i]!, filas, escrita, antes: deAntes, unidad });

describe('la carga que se ve es la que queda registrada', () => {
  test('la del plan; no hay nada que escribir: la completa la regla de siempre', () => {
    const c = carga([fila(1, objetivo({ kg: 70, reps: 8 }))], 0, antes([[67.5, 8]]));
    expect(c).toMatchObject({ texto: '70', valor: 70, unidad: 'kg', deDonde: 'plan', deAntes: null });
    expect(cargaPorEscribir(c)).toBeNull();
  });

  test('si el plan decía 70 y se hizo con 65, la próxima ofrece 65', () => {
    const filas = [fila(1, objetivo({ kg: 70, reps: 8 }), hecha(1, 65, 8)), fila(2, objetivo({ kg: 70, reps: 8 }))];
    const c = carga(filas, 1, antes([[67.5, 8], [67.5, 8]]));
    expect(c).toMatchObject({ texto: '65', deDonde: 'sesion', deAntes: null });
    expect(cargaPorEscribir(c)).toBe('65');
    // Escrita, queda dicha por la persona y no por el plan.
    const s = serieAlTildar({ ...FILA_VACIA, carga: cargaPorEscribir(c)! }, filas[1]!.objetivo, 2, 'kg');
    expect(s.ok && s.serie).toMatchObject({ load: { value: 65, unit: 'kg' }, completedRepetitions: 8, recordedAs: 'TYPED', fieldOrigins: { load: 'PERSON', completedRepetitions: 'PLAN' } });
  });

  test('hecha como decía el plan, la próxima sigue con su propio plan', () => {
    const filas = [fila(1, objetivo({ kg: 60, reps: 8 }), hecha(1, 60, 8)), fila(2, objetivo({ kg: 70, reps: 6 }))];
    expect(carga(filas, 1)).toMatchObject({ texto: '70', deDonde: 'plan' });
  });

  test('en una pirámide del plan no se arrastra: cada serie tiene lo suyo', () => {
    const conPlan = [fila(1, objetivo({ kg: 60, reps: 8 }), hecha(1, 55, 8)), fila(2, objetivo({ kg: 70, reps: 6 }))];
    expect(carga(conPlan, 1)).toMatchObject({ texto: '70', deDonde: 'plan' });
  });

  test('sin carga en el plan no se pone sola la de la vez pasada: se ofrece aparte, y registrar no la guarda', () => {
    const filas = [fila(1, objetivo({ reps: 8 })), fila(2, objetivo({ reps: 8 }))];
    const deAntes = antes([[67.5, 8], [67.5, 7]]);
    const primera = carga(filas, 0, deAntes);
    expect(primera).toMatchObject({ texto: '—', valor: null, deDonde: 'nada', deAntes: 67.5 });
    expect(cargaPorEscribir(primera)).toBeNull();
    const s = serieAlTildar(FILA_VACIA, filas[0]!.objetivo, 1, 'kg');
    expect(s.ok && s.serie).toMatchObject({ load: null, completedRepetitions: 8 });
    // El primer + la trae; el − no hace nada.
    expect([moverLaCarga(primera, 1, 'kg', 'barra'), moverLaCarga(primera, -1, 'kg', 'barra')]).toEqual(['67,5', null]);
    // Con una carga elegida hoy, la que sigue es esa.
    const conHoy = [fila(1, objetivo({ reps: 8 }), hecha(1, 70, 8)), fila(2, objetivo({ reps: 8 }))];
    expect(carga(conHoy, 1, deAntes)).toMatchObject({ texto: '70', deDonde: 'sesion', deAntes: null });
  });

  test('sin plan ni vez pasada: la primera no tiene número, y las siguientes siguen con la de recién', () => {
    const filas = [fila(1, objetivo({ reps: 8 })), fila(2, objetivo({ reps: 8 }))];
    const primera = carga(filas, 0);
    expect(primera).toMatchObject({ texto: '—', valor: null, deDonde: 'nada', deAntes: null });
    expect(cargaPorEscribir(primera)).toBeNull();
    const despues = [fila(1, objetivo({ reps: 8 }), hecha(1, 40, 8)), fila(2, objetivo({ reps: 8 }))];
    expect(carga(despues, 1)).toMatchObject({ texto: '40', deDonde: 'sesion' });
  });

  test('el calentamiento no le presta su carga a las efectivas, ni la vez pasada se cruza de tipo', () => {
    const filas = [fila(1, objetivo({ reps: 10 }), hecha(1, 20, 10, { setKind: 'WARM_UP' }), 'WARM_UP'), fila(2, objetivo({ reps: 8 }))];
    expect(carga(filas, 1)).toMatchObject({ texto: '—', deDonde: 'nada' });
    expect(carga(filas, 1, [...antes([[20, 10]], 'WARM_UP'), ...antes([[60, 8]])])).toMatchObject({ texto: '—', deAntes: 60 });
  });

  test('lo escrito manda', () => {
    const f = [fila(1, objetivo({ kg: 70, reps: 8 }))];
    expect(carga(f, 0, [], { ...FILA_VACIA, carga: '72,5' })).toMatchObject({ texto: '72,5', valor: 72.5, deDonde: 'escrito' });
    // Algo ilegible queda a la vista: el error lo dice la fila al registrar, no se borra.
    expect(carga(f, 0, [], { ...FILA_VACIA, carga: '7a' })).toMatchObject({ texto: '7a', valor: null });
  });

  test('con otra unidad no se mezcla: la vez pasada en kg no se ofrece en una columna en lb', () => {
    expect(carga([fila(1, objetivo({ reps: 8 }))], 0, antes([[60, 8]]), FILA_VACIA, 'lb')).toMatchObject({ texto: '—', deDonde: 'nada', deAntes: null });
    expect(carga([fila(1, objetivo({ kg: 70, reps: 8 }))], 0, [], FILA_VACIA, 'lb')).toMatchObject({ texto: '70', unidad: 'kg', deDonde: 'plan' });
  });
});

describe('las repeticiones', () => {
  const reps = (o: ObjetivoDeSerie | null, escrita: FilaEscrita = FILA_VACIA) => repeticionesALaVista({ fila: fila(1, o), escrita });

  test('un rango se ve como rango y nunca es un número', () => {
    expect(reps(objetivo({ reps: [6, 8] }))).toEqual({ texto: '6 a 8', valor: null, rango: { min: 6, max: 8 } });
    expect(reps(objetivo({ reps: [6, 8] }), { ...FILA_VACIA, repeticiones: '7' })).toEqual({ texto: '7', valor: 7, rango: null });
  });

  test('una cantidad del plan se ve; sin plan, no se inventa', () => {
    expect(reps(objetivo({ reps: 8 }))).toMatchObject({ texto: '8', valor: 8 });
    expect(reps(objetivo())).toMatchObject({ texto: '—', valor: null });
  });

  test('el primer + de un rango da el mayor y el primer −, el menor; después, de a uno', () => {
    const r = reps(objetivo({ reps: [6, 8] }));
    expect(moverLasRepeticiones(r, 1, null)).toBe('8');
    expect(moverLasRepeticiones(r, -1, null)).toBe('6');
    expect(moverLasRepeticiones(reps(objetivo({ reps: 8 })), 1, null)).toBe('9');
    expect(moverLasRepeticiones(reps(null, { ...FILA_VACIA, repeticiones: '0' }), -1, null)).toBeNull();
  });

  test('sin nada indicado, el primer toque trae lo último que se hizo', () => {
    const filas = [fila(1, objetivo(), hecha(1, 20, 12)), fila(2, objetivo())];
    const r = repeticionesALaVista({ fila: filas[1]!, escrita: FILA_VACIA });
    const desde = repeticionesDeReferencia({ fila: filas[1]!, filas, antes: antes([[20, 10], [20, 9]]) });
    expect(desde).toBe(12);
    expect(moverLasRepeticiones(r, 1, desde)).toBe('12');
    expect(moverLasRepeticiones(r, -1, null)).toBeNull();
    expect(moverLasRepeticiones(r, 1, null)).toBe('1');
  });
});

describe('de a cuánto se mueve la carga', () => {
  const c = (valor: number | null, unidad: 'kg' | 'lb' = 'kg') => ({ texto: valor === null ? '—' : String(valor), valor, unidad, deDonde: 'plan' as const, deAntes: null });

  test('según con qué se hace', () => {
    expect(conQueSeHace({ exerciseName: 'Press con mancuernas', loadBasis: null })).toBe('mancuerna');
    expect(conQueSeHace({ exerciseName: 'Jalón al pecho', loadBasis: null })).toBe('maquina');
    expect(conQueSeHace({ exerciseName: 'Sentadilla trasera con barra', loadBasis: null })).toBe('barra');
    expect(conQueSeHace({ exerciseName: 'Vuelos laterales', loadBasis: 'PER_IMPLEMENT' })).toBe('mancuerna');
    expect(conQueSeHace({ exerciseName: 'Plancha', loadBasis: null })).toBe('otro');
    expect([pasoDeLaCarga(8, 'kg', 'mancuerna'), pasoDeLaCarga(12, 'kg', 'mancuerna'), pasoDeLaCarga(30, 'kg', 'maquina'), pasoDeLaCarga(45, 'kg', 'maquina'), pasoDeLaCarga(30, 'kg', 'barra'), pasoDeLaCarga(70, 'kg', 'barra'), pasoDeLaCarga(70, 'lb', 'barra')]).toEqual([1, 2.5, 2.5, 5, 2.5, 2.5, 5]);
  });

  test('sube y baja, y al bajar manda el paso de abajo; nunca queda en menos de cero', () => {
    expect(moverLaCarga(c(70), 1, 'kg', 'barra')).toBe('72,5');
    expect(moverLaCarga(c(10), -1, 'kg', 'mancuerna')).toBe('9');
    expect(moverLaCarga(c(40), -1, 'kg', 'barra')).toBe('37,5');
    expect(moverLaCarga(c(0), -1, 'kg', 'barra')).toBeNull();
    expect(moverLaCarga(c(0.5), -1, 'kg', 'mancuerna')).toBe('0');
  });

  test('sin número: con barra arranca en la barra sola; con lo demás, en el primer paso', () => {
    expect(moverLaCarga(c(null), 1, 'kg', 'barra')).toBe('20');
    expect(moverLaCarga(c(null), 1, 'lb', 'barra')).toBe('45');
    expect(moverLaCarga(c(null), 1, 'kg', 'mancuerna')).toBe('1');
    expect(moverLaCarga(c(null), -1, 'kg', 'barra')).toBeNull();
  });

  test('una carga del plan en la otra unidad cae en el escalón de al lado', () => {
    expect(moverLaCarga(c(70, 'kg'), 1, 'lb', 'barra')).toBe('155');
    expect(moverLaCarga(c(70, 'kg'), -1, 'lb', 'barra')).toBe('150');
  });
});

describe('el esfuerzo', () => {
  test('el que pide el plan se marca, y no queda elegido', () => {
    const f = filaDelEsfuerzo(fila(1, objetivo({ reps: 8, rir: 2 })), FILA_VACIA, 'RIR', true)!;
    expect(f.opciones.map((o) => [o.valor, o.elegida, o.pedida])).toEqual([['0', false, false], ['1', false, false], ['2', false, true], ['3', false, false]]);
    expect(f.mas).toEqual({ texto: '4+', elegida: false, pedida: false });
  });

  test('un valor de la hoja se ve en el último botón', () => {
    expect(filaDelEsfuerzo(fila(1, objetivo({ rir: 5 })), { ...FILA_VACIA, rir: '6' }, 'RIR', true)!.mas).toEqual({ texto: '6', elegida: true, pedida: true });
    const rpe = filaDelEsfuerzo(fila(1, objetivo({ rir: 2 })), { ...FILA_VACIA, rir: '8,5' }, 'RPE', true)!;
    expect(rpe.opciones.find((o) => o.valor === '8')).toMatchObject({ pedida: true, elegida: false });
    expect(rpe.mas).toMatchObject({ texto: '8,5', elegida: true });
  });

  test('no se pregunta en el calentamiento ni si el plan no lo pide', () => {
    expect(filaDelEsfuerzo(fila(1, objetivo({ reps: 10 }), null, 'WARM_UP'), FILA_VACIA, 'RIR', true)).toBeNull();
    expect(filaDelEsfuerzo(fila(1, objetivo({ rir: 2 })), FILA_VACIA, 'RIR', false)).toBeNull();
  });

  test('la hoja trae todos los valores', () => {
    expect(opcionesDelEsfuerzo(fila(1, objetivo({ rir: 2 })), FILA_VACIA, 'RIR')).toHaveLength(11);
    expect(opcionesDelEsfuerzo(fila(1, objetivo({ rir: 2 })), FILA_VACIA, 'RPE').map((o) => o.valor)).toEqual(['10', '9,5', '9', '8,5', '8', '7,5', '7', '6,5', '6 o menos']);
  });
});

describe('cómo se nombra', () => {
  const filas = [fila(1, objetivo({ reps: 10 }), null, 'WARM_UP'), fila(2, objetivo({ reps: 8 }), null, 'WARM_UP'), fila(3, objetivo({ reps: [4, 6], rir: 2 }), hecha(3, 67.5, 6)), fila(4, objetivo({ reps: [4, 6], rir: 2 })), fila(5, null)];
  test('las efectivas y el calentamiento se cuentan por separado', () => {
    expect(filas.map((f) => nombreDeLaSerie(filas, f))).toEqual(['Calentamiento 1 de 2', 'Calentamiento 2 de 2', 'Serie 1 de 2', 'Serie 2 de 2', 'Serie 3, sin planificar']);
    expect(filas.map((f) => textoDeHecha(filas, f))).toEqual(['Calentamiento hecho', 'Calentamiento hecho', 'Serie 1 hecha', 'Serie 2 hecha', 'Serie 3 hecha']);
  });
  test('lo que pide el plan, y lo registrado', () => {
    expect(loQuePideElPlan(filas[3]!, 'RIR', true)).toBe('4 a 6 reps · RIR 2');
    expect(loQuePideElPlan(filas[3]!, 'RPE', true)).toBe('4 a 6 reps · RPE 8');
    expect(loQuePideElPlan(filas[3]!, 'RIR', false)).toBe('4 a 6 reps');
    expect(loQuePideElPlan(filas[4]!, 'RIR', true)).toBeNull();
    const reloj = (s: number) => `${s} s`;
    expect(loRegistrado(filas[2]!, reloj)).toBe('67,5 kg × 6');
    expect(loRegistrado(fila(1, null, hecha(1, null, 1)), reloj)).toBe('1 rep');
    expect(loRegistrado(fila(1, null, hecha(1, null, null, { durationSeconds: 45 })), reloj)).toBe('45 s');
  });
  test('lo que pide el entrenador va dato por dato, y lo que no indicó se dice', () => {
    const ver = (f: FilaDeLaTabla, conEsfuerzo = true) => loQueTePide(f, 'RIR', conEsfuerzo).map((d) => [d.rotulo, d.valor, d.unidad]);
    expect(ver(fila(1, objetivo({ kg: 60, reps: [8, 10], rir: 2, descanso: 90 })))).toEqual([['Carga', '60', 'kg'], ['Reps', '8 a 10', null], ['RIR', '2', null], ['Descanso', '1:30', 'min']]);
    expect(ver(fila(1, objetivo({ reps: [8, 10], rir: 2 })))).toEqual([['Carga', null, null], ['Reps', '8 a 10', null], ['RIR', '2', null]]);
    expect(loQueTePideParaLeer(loQueTePide(fila(1, objetivo({ reps: 8 })), 'RIR', true))).toBe('Carga, sin indicar. Reps, 8. RIR, sin indicar');
    // Donde no se anota el esfuerzo, no se nombra; una serie que sumó la persona no tiene pedido.
    expect(ver(fila(1, objetivo({ kg: 20, reps: 12 }), null, 'WARM_UP'))).toEqual([['Carga', '20', 'kg'], ['Reps', '12', null]]);
    expect(ver(fila(1, objetivo({ kg: 20, reps: 12 })), false)).toEqual([['Carga', '20', 'kg'], ['Reps', '12', null]]);
    expect(ver(fila(4, null))).toEqual([]);
    expect(loQuePideElPlan(fila(1, objetivo({ kg: 60, reps: [8, 10], rir: 2 })), 'RIR', true)).toBe('60 kg · 8 a 10 reps · RIR 2');
  });
  test('«Sin indicar» solo si es cierto: ni con el ejercicio cambiado ni con el plan sin leer', () => {
    const rotulos = (o: ObjetivoDeSerie, porQue: 'cambiado' | 'sin-leer') => loQueTePide(fila(1, o), 'RIR', true, porQue).map((d) => [d.rotulo, d.valor]);
    expect(rotulos(objetivo({ reps: 8, rir: 2 }), 'cambiado')).toEqual([['Reps', '8'], ['RIR', '2']]);
    expect(rotulos(objetivo({ reps: 8 }), 'cambiado')).toEqual([['Reps', '8'], ['RIR', null]]);
    expect(rotulos(objetivo({ reps: 8 }), 'sin-leer')).toEqual([['Reps', '8']]);
  });
  test('en Hoy, la carga del plan no pasa al ejercicio que se eligió en su lugar', () => {
    const p = { prescriptionId: 'p1', exerciseName: 'Remo', suggestedLoad: { value: 60, unit: 'kg' }, sets: [{ target: objetivo({ kg: 60, reps: 8 }) }] } as unknown as PrescripcionConObjetivos;
    const [otro] = comoSeEstaHaciendo([p], new Map([['p1', { versionId: 'v2', nombre: 'Jalón', exerciseId: 'e2' }]]));
    expect(otro).toMatchObject({ exerciseName: 'Jalón', suggestedLoad: null, sets: [{ target: { suggestedLoad: null, repetitions: { value: 8 } } }] });
    expect(comoSeEstaHaciendo([p], new Map())[0]).toBe(p);
    const local = { foco: { prescriptionId: 'p1', setIndex: 1 }, sesion: { prescriptions: [{ ...p, sets: [{ setIndex: 1 }] }] }, borrador: { exercises: [{ prescriptionId: 'p1', substituted: true, performedExerciseName: 'Jalón' }] } };
    expect(laSerieQueCorre(local as never)).toBe('Jalón · serie 1');
    expect(laSerieQueCorre({ ...local, borrador: null } as never)).toBe('Remo · serie 1');
  });
  test('en libras y en RPE se lee igual: el pedido con su unidad, y la vez pasada solo si está en libras', () => {
    expect(loQueTePide(fila(1, objetivo({ lb: 135, reps: 8, rir: 2 })), 'RPE', true).map((d) => [d.rotulo, d.valor, d.unidad])).toEqual([['Carga', '135', 'lb'], ['Reps', '8', null], ['RPE', '8', null]]);
    const enLibras: SerieDeAntes[] = antes([[60, 8]]).map((x) => ({ ...x, carga: { value: 135, unit: 'lb' as const } }));
    const c = carga([fila(1, objetivo({ reps: 8 }))], 0, enLibras, FILA_VACIA, 'lb');
    expect(c).toMatchObject({ texto: '—', valor: null, unidad: 'lb', deAntes: 135 });
    expect([cargaPorEscribir(c), moverLaCarga(c, 1, 'lb', 'barra')]).toEqual([null, '135']);
  });
  test('la unidad con su base, en pocas palabras', () => {
    expect([conSuBase('kg', 'por mancuerna o implemento'), conSuBase('reps', 'por lado; no se duplican'), conSuBase('kg', null)]).toEqual(['kg por mancuerna', 'reps por lado', 'kg']);
  });
  test('una serie por tiempo es la planificada sin repeticiones ni carga', () => {
    expect(vaPorTiempo(fila(1, objetivo()))).toBe(true);
    expect(vaPorTiempo(fila(1, objetivo({ reps: [6, 8] })))).toBe(false);
    expect(vaPorTiempo(fila(1, null))).toBe(false);
  });
});

test('sin historia leída o con el ejercicio sustituido, no hay vez pasada', () => {
  expect(seriesDeLaVezPasada(null, 'x', '2026-12-25', null)).toEqual([]);
  expect(seriesDeLaVezPasada([] as EjecucionDeEntrenamiento[], 'x', '2026-12-25', null)).toEqual([]);
  expect(seriesDeLaVezPasada([] as EjecucionDeEntrenamiento[], 'x', '2026-12-25', 'v2')).toEqual([]);
});

test('sustituido hoy, la vez pasada es la del que se hace, no la del planificado', () => {
  const vez = (date: string, versionId: string, kg: number) =>
    ({ executionId: date, date, corrections: [], effectiveView: { kind: 'ORIGINAL' }, original: { exercises: [{ prescriptionId: 'p', performedExerciseVersionId: versionId, sets: [hecha(1, kg, 8)] }] } }) as unknown as EjecucionDeEntrenamiento;
  const historia = [vez('2026-12-20', 'plan', 80), vez('2026-12-10', 'mancuernas', 22), vez('2026-12-03', 'mancuernas', 20)];
  expect(seriesDeLaVezPasada(historia, 'x', '2026-12-25', 'mancuernas').map((s) => s.carga?.value)).toEqual([22]);
  expect(seriesDeLaVezPasada(historia, 'x', '2026-12-25', 'otro')).toEqual([]);
});

describe('las series de un ejercicio en la rutina', () => {
  const serie = (numero: number, plan: string, registrada = false, registradaDistinta: string | null = null) => ({ numero, plan, registrada, registradaDistinta, paraLeer: `Serie ${numero}` });
  const e = (efectivas: ReturnType<typeof serie>[]) => ({ efectivas }) as unknown as Parameters<typeof renglonesJuntos>[0];

  test('las iguales y seguidas van en un renglón; las distintas y las registradas, aparte', () => {
    expect(renglonesJuntos(e([serie(1, '8–10 reps', true), serie(2, '8–10 reps'), serie(3, '8–10 reps')])).map((r) => r.texto)).toEqual(['Serie 1 · 8–10 reps', 'Series 2 a 3 · 8–10 reps']);
    expect(renglonesJuntos(e([serie(1, '8 reps'), serie(2, '6 reps'), serie(3, '8 reps')])).map((r) => r.texto)).toEqual(['Serie 1 · 8 reps', 'Serie 2 · 6 reps', 'Serie 3 · 8 reps']);
  });

  test('una que salió distinta del plan dice lo que se hizo, y el lector las nombra todas', () => {
    const r = renglonesJuntos(e([serie(1, '8 reps', true, '7 reps · 80 kg'), serie(2, '8 reps', true), serie(3, '8 reps', true)]));
    expect(r.map((x) => x.texto)).toEqual(['Serie 1 · 7 reps · 80 kg', 'Series 2 a 3 · 8 reps']);
    expect(r[1].paraLeer).toBe('Serie 2. Serie 3');
  });
});
