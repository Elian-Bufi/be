import { describe, expect, test } from '@jest/globals';
import type { BorradorDeEjecucion, ClasificacionDeEjercicio, PrescripcionConObjetivos } from '@be/domain';
import { sinLaCargaDeLosSustituidos, sinLosSustituidosQueNoSeHicieron } from '../../sustitucion-de-ejercicio';
import {
  apoyoSinBanco,
  cambiosDelBorrador,
  cambiosParaOtroLado,
  dejarElDelPlan,
  elegirElLugar,
  elegirOtro,
  leFalta,
  loQueFaltaEnPalabras,
  loQueHay,
  losQueNoSeSaben,
  marcarLaCosa,
  motivoDeOtroLado,
  OTRO_LADO_NUEVO,
  otroLadoGuardado,
  TEXTOS_DE_OTRO_LADO as T,
  volverACambiarlo,
  type DelCatalogo,
  type Elegidos,
  type OtroLado,
  losDelMismoMusculo,
} from './otro-lado';

type Clase = Partial<ClasificacionDeEjercicio>;
const ej = (name: string, principal: string, equipment: ClasificacionDeEjercicio['equipment'], movementPattern: ClasificacionDeEjercicio['movementPattern'], mas: Clase & { available?: boolean } = {}): DelCatalogo => ({
  exerciseId: name,
  versionId: `v:${name}`,
  name,
  available: mas.available ?? true,
  muscleZones: principal ? [{ zoneId: principal, role: 'PRIMARY' }] : [],
  classification: { muscleGroup: mas.muscleGroup ?? null, equipment, movementPattern, joints: mas.joints ?? 'MULTI' },
}) as DelCatalogo;

const CATALOGO: readonly DelCatalogo[] = [
  ej('Prensa de piernas', 'cuadriceps', ['MACHINE'], 'SQUAT'),
  ej('Sentadilla trasera con barra', 'cuadriceps', ['BARBELL'], 'SQUAT'),
  ej('Sentadilla goblet con mancuerna', 'cuadriceps', ['DUMBBELL'], 'SQUAT'),
  ej('Sentadilla con salto', 'cuadriceps', ['BODYWEIGHT'], 'SQUAT'),
  ej('Sentadilla con peso corporal', 'cuadriceps', ['BODYWEIGHT'], 'SQUAT'),
  ej('Zancadas con peso corporal', 'cuadriceps', ['BODYWEIGHT'], 'LUNGE'),
  ej('Press de banca con barra', 'pectoral', ['BARBELL', 'BENCH'], 'PUSH'),
  ej('Press de pecho en el piso con mancuernas', 'pectoral', ['DUMBBELL'], 'PUSH'),
  ej('Fondos en paralelas', 'pectoral', ['BODYWEIGHT'], 'PUSH'),
  ej('Flexiones de brazos', 'pectoral', ['BODYWEIGHT'], 'PUSH'),
  ej('Flexiones diamante', 'pectoral', ['BODYWEIGHT'], 'PUSH', { available: false }),
  ej('Jalón al pecho', 'dorsal', ['CABLE'], 'PULL'),
  ej('Remo con mancuerna', 'dorsal', ['DUMBBELL', 'BENCH'], 'PULL'),
  ej('Plancha', 'recto-abdominal', ['MAT'], 'CORE'),
  ej('Plancha en polea', 'recto-abdominal', ['CABLE'], 'CORE'),
  ej('Abdominales crunch', 'recto-abdominal', ['MAT'], 'CORE'),
  ej('Bicicleta fija', '', ['MACHINE'], 'CARDIO', { muscleGroup: 'CARDIO' }),
  ej('Burpees', '', ['BODYWEIGHT'], 'CARDIO', { muscleGroup: 'CARDIO' }),
  ej('Caminata', '', ['BODYWEIGHT'], 'CARDIO', { muscleGroup: 'CARDIO' }),
  ej('Rueda abdominal', 'recto-abdominal', ['OTHER'], 'CORE'),
];
const del = (name: string): DelCatalogo => CATALOGO.find((e) => e.name === name)!;
const plan = (name: string, targets: object[] = [{ repetitions: { min: 8, max: 10 } }], parametros: object[] = []) =>
  ({ prescriptionId: `p:${name}`, exerciseId: name, exerciseVersionId: `v:${name}`, exerciseName: name, professionalParameters: parametros, suggestedLoad: null, sets: targets.map((target, i) => ({ setIndex: i + 1, note: null, target })) }) as unknown as PrescripcionConObjetivos;
const casa = (...cosas: ('mancuernas' | 'barra' | 'banco')[]): OtroLado => ({ lugar: 'casa', tengo: { casa: cosas } });
const cambios = (donde: OtroLado, nombres: readonly PrescripcionConObjetivos[], elegidos: Elegidos = {}, yaHechos: readonly string[] = []) =>
  cambiosParaOtroLado({ ejercicios: nombres, catalogo: CATALOGO, hay: loQueHay(donde), elegidos, yaHechos: new Set(yaHechos) });

describe('con qué cuenta', () => {
  test('sin marcar nada, solo el propio cuerpo; cada lugar guarda lo suyo', () => {
    expect([...loQueHay(OTRO_LADO_NUEVO)]).toEqual([]);
    const conMancuernas = marcarLaCosa(OTRO_LADO_NUEVO, 'mancuernas');
    expect([...loQueHay(conMancuernas)]).toEqual(['DUMBBELL']);
    const afuera = elegirElLugar(conMancuernas, 'aire');
    expect([...loQueHay(afuera)]).toEqual([]);
    expect([...loQueHay(elegirElLugar(afuera, 'casa'))]).toEqual(['DUMBBELL']);
    expect([...loQueHay(marcarLaCosa(conMancuernas, 'mancuernas'))]).toEqual([]);
  });

  test('un gimnasio tiene máquinas y poleas; un box, no', () => {
    const box = loQueHay(elegirElLugar(OTRO_LADO_NUEVO, 'box'));
    expect(box.has('BARBELL')).toBe(true);
    expect(box.has('MACHINE') || box.has('CABLE')).toBe(false);
    expect(loQueHay(elegirElLugar(OTRO_LADO_NUEVO, 'gimnasio')).has('CABLE')).toBe(true);
  });

  test('lo guardado en el teléfono se lee con cuidado', () => {
    const guardado = marcarLaCosa(elegirElLugar(OTRO_LADO_NUEVO, 'aire'), 'dominadas');
    expect(otroLadoGuardado(JSON.stringify(guardado))).toEqual(guardado);
    expect(otroLadoGuardado(null)).toEqual(OTRO_LADO_NUEVO);
    expect(otroLadoGuardado('{roto')).toEqual(OTRO_LADO_NUEVO);
    expect(otroLadoGuardado('{"lugar":"la luna","tengo":{"casa":["banco","trineo"],"box":["barra"]}}')).toEqual({ lugar: 'casa', tengo: { casa: ['banco'] } });
  });
});

describe('qué se puede hacer', () => {
  const falta = (equipment: ClasificacionDeEjercicio['equipment'], ...hay: ClasificacionDeEjercicio['equipment']) => leFalta({ name: 'x', classification: { muscleGroup: null, equipment, movementPattern: null, joints: null } }, new Set(hay));

  test('entre pesos libres alcanza con uno; el banco se suma', () => {
    expect(falta(['BARBELL', 'DUMBBELL'], 'DUMBBELL')).toEqual([]);
    expect(falta(['BARBELL', 'BENCH'], 'BARBELL')).toEqual([['BENCH']]);
    expect(falta(['MACHINE', 'BARBELL'], 'BARBELL')).toEqual([['MACHINE']]);
  });

  test('la colchoneta y el propio peso no hacen falta; la barra de dominadas, sí', () => {
    expect(falta(['MAT', 'BODYWEIGHT'])).toEqual([]);
    expect(falta(['BODYWEIGHT', 'BARBELL'])).toEqual([['BARBELL']]);
    expect(falta(['BAND', 'PULL_UP_BAR'], 'BAND')).toEqual([['PULL_UP_BAR']]);
  });

  test('sin clasificar, o con algo que el catálogo no nombra, no se sabe', () => {
    expect(falta([])).toBeNull();
    expect(falta(['BODYWEIGHT', 'OTHER'])).toBeNull();
    expect(leFalta({ name: 'x', classification: undefined }, new Set())).toBeNull();
    expect(losQueNoSeSaben([plan('Rueda abdominal'), plan('Prensa de piernas'), plan('Uno que ya no está')], CATALOGO)).toEqual(['Rueda abdominal', 'Uno que ya no está']);
  });

  test('en palabras', () => {
    expect(loQueFaltaEnPalabras([['BARBELL', 'DUMBBELL'], ['BENCH']])).toBe('una barra o mancuernas y un banco');
  });
});

describe('lo que se propone', () => {
  test('lo que se puede hacer ahí no cambia', () => {
    expect(cambios(casa(), [plan('Flexiones de brazos'), plan('Plancha')])).toEqual([]);
  });

  test('el mismo músculo, y todo lo propuesto se puede hacer con lo que hay', () => {
    const [c] = cambios(casa('mancuernas'), [plan('Press de banca con barra')]);
    expect(c!.falta).toBe('una barra y un banco');
    expect(c!.opciones.map((e) => e.name)).toEqual(['Press de pecho en el piso con mancuernas', 'Flexiones de brazos']);
  });

  test('ni lo que no está disponible, ni lo que pide algo más, ni lo que no se sabe', () => {
    const nombres = cambios(casa(), [plan('Press de banca con barra'), plan('Plancha en polea')]).flatMap((c) => c.opciones.map((e) => e.name));
    expect(nombres).not.toContain('Flexiones diamante');
    expect(nombres).not.toContain('Fondos en paralelas');
    expect(nombres).not.toContain('Rueda abdominal');
  });

  test('primero el mismo movimiento con carga; el que pide saltar, al final', () => {
    expect(cambios(casa('mancuernas'), [plan('Prensa de piernas')])[0]!.opciones.map((e) => e.name)).toEqual(['Sentadilla goblet con mancuerna', 'Sentadilla con peso corporal', 'Zancadas con peso corporal', 'Sentadilla con salto']);
  });

  test('el cardio que se sostiene va por otro que se sostiene', () => {
    expect(cambios(casa(), [plan('Bicicleta fija')])[0]!.por!.name).toBe('Caminata');
  });

  test('uno que se aguanta no se cambia por uno de repeticiones', () => {
    const porTiempo = plan('Plancha en polea', [{}], [{ label: 'Tiempo', value: 45, unit: 's' }]);
    expect(cambios(casa(), [porTiempo])[0]!.opciones.map((e) => e.name)).toEqual(['Plancha']);
  });

  test('sin los músculos cargados, vale el mismo movimiento del mismo grupo', () => {
    const sinMusculos = ej('Sentadilla hack', '', ['MACHINE'], 'SQUAT', { muscleGroup: 'LEGS' });
    const parecido = ej('Sentadilla isla', '', ['BODYWEIGHT'], 'SQUAT', { muscleGroup: 'LEGS' });
    const deOtroMovimiento = ej('Puente', '', ['BODYWEIGHT'], 'HINGE', { muscleGroup: 'LEGS' });
    const [c] = cambiosParaOtroLado({ ejercicios: [plan('Sentadilla hack')], catalogo: [sinMusculos, parecido, deOtroMovimiento], hay: new Set(), elegidos: {}, yaHechos: new Set() });
    expect(c!.opciones.map((e) => e.name)).toEqual(['Sentadilla isla']);
  });

  test('nunca uno que ya está en la sesión, ni dos veces el mismo', () => {
    const dos = cambios(casa(), [plan('Prensa de piernas'), plan('Sentadilla trasera con barra'), plan('Zancadas con peso corporal')]);
    const van = dos.map((c) => c.por!.name);
    expect(new Set(van).size).toBe(van.length);
    expect(van).not.toContain('Zancadas con peso corporal');
  });

  test('sin uno parecido, queda el del plan', () => {
    expect(cambios(casa(), [plan('Jalón al pecho')])[0]).toMatchObject({ por: null, opciones: [], falta: 'una polea' });
  });

  test('«Otro» sigue y da la vuelta; dejar el del plan, y volver', () => {
    const p = [plan('Prensa de piernas')];
    let e: Elegidos = {};
    const va = () => cambios(casa(), p, e)[0]!;
    const primero = va().por!.name;
    const vistos = va().opciones.map(() => {
      const n = va().por!.name;
      e = elegirOtro(e, va());
      return n;
    });
    expect(new Set(vistos).size).toBe(va().opciones.length);
    expect(va().por!.name).toBe(primero);
    e = dejarElDelPlan(e, va());
    expect(va().por).toBeNull();
    expect(va().opciones.length).toBeGreaterThan(0);
    e = volverACambiarlo(e, va());
    expect(va().por!.name).toBe(primero);
  });
});

describe('lo que se guarda', () => {
  const serie = { setIndex: 1, load: null, completedRepetitions: 10 };
  const registrado = (name: string, sets: object[], substituted = true) => ({ prescriptionId: `p:${name}`, prescribedExerciseVersionId: `v:${name}`, performedExerciseVersionId: `v:hecho-${name}`, prescribedExerciseName: name, performedExerciseName: name, substituted, sets, executionSummary: null });
  const borrador = (...exercises: object[]) => ({ exercises }) as unknown as BorradorDeEjecucion;
  const deHoy = () => cambios(casa(), [plan('Prensa de piernas'), plan('Press de banca con barra'), plan('Jalón al pecho')]);

  test('todos juntos, sin series, y el que queda como en el plan no viaja', () => {
    const c = cambiosDelBorrador(borrador(), deHoy())!;
    expect(c.granularity).toBe('SET');
    expect(c.exercises).toEqual([
      { prescriptionId: 'p:Prensa de piernas', performedExerciseVersionId: 'v:Sentadilla con peso corporal', sets: [] },
      { prescriptionId: 'p:Press de banca con barra', performedExerciseVersionId: 'v:Flexiones de brazos', sets: [] },
    ]);
    expect(cambiosDelBorrador(borrador(), [])).toBeNull();
  });

  test('lo que ya tiene series no se toca; un cambio que quedó sin empezar se reemplaza', () => {
    const c = cambiosDelBorrador(borrador(registrado('Prensa de piernas', [serie]), registrado('Press de banca con barra', [])), deHoy())!;
    expect(c.exercises.map((e) => e.performedExerciseVersionId)).toEqual(['v:hecho-Prensa de piernas', 'v:Flexiones de brazos']);
  });

  test('guardado de nuevo sin cambios, no viaja nada', () => {
    const c = cambiosDelBorrador(borrador(), deHoy())!;
    const guardado = c.exercises.map((e) => ({ ...registrado(e.prescriptionId.slice(2), []), performedExerciseVersionId: e.performedExerciseVersionId }));
    expect(cambiosDelBorrador(borrador(...guardado), deHoy())).toBeNull();
  });

  test('al terminar, sale el cambiado que no se hizo; si no se hizo ninguno, no se saca nada', () => {
    expect(sinLosSustituidosQueNoSeHicieron(borrador(registrado('A', [serie]), registrado('B', [])))!.map((e) => e.prescriptionId)).toEqual(['p:A']);
    expect(sinLosSustituidosQueNoSeHicieron(borrador(registrado('A', [])))).toBeNull();
    expect(sinLosSustituidosQueNoSeHicieron(borrador(registrado('A', [serie])))).toBeNull();
  });
});

test('un remo de espalda no se cambia primero por uno de hombros, y el de un brazo se hace con una silla', () => {
  const deEspalda = { muscleGroup: 'BACK' as const };
  const catalogo = [
    ej('Remo inclinado con barra', 'trapecio', ['BARBELL'], 'PULL', deEspalda),
    ej('Remo al mentón con mancuernas', 'trapecio', ['DUMBBELL'], 'PULL', { muscleGroup: 'SHOULDERS' }),
    ej('Remo renegado', 'trapecio', ['DUMBBELL'], 'PULL', deEspalda),
    ej('Remo con mancuerna a un brazo', 'trapecio', ['DUMBBELL', 'BENCH'], 'PULL', deEspalda),
    ej('Remo con mancuernas en banco inclinado', 'trapecio', ['DUMBBELL', 'INCLINE_BENCH'], 'PULL', deEspalda),
  ];
  const hay = loQueHay(casa('mancuernas'));
  const [c] = cambiosParaOtroLado({ ejercicios: [plan('Remo inclinado con barra')], catalogo, hay, elegidos: {}, yaHechos: new Set() });
  expect(c!.opciones.map((e) => e.name)).toEqual(['Remo con mancuerna a un brazo', 'Remo al mentón con mancuernas', 'Remo renegado']);
  expect(apoyoSinBanco(catalogo[3]!, hay)).toBe(true);
  expect(apoyoSinBanco(catalogo[3]!, loQueHay(casa('mancuernas', 'banco')))).toBe(false);
  expect(apoyoSinBanco(catalogo[2]!, hay)).toBe(false);
});

test('el casi igual va primero aunque el catálogo no lo diga', () => {
  const catalogo = [
    ej('Hip thrust con barra', 'gluteos', ['BARBELL', 'BENCH'], 'HINGE'),
    ej('Patada de glúteo en cuadrupedia', 'gluteos', ['BODYWEIGHT'], 'HINGE'),
    ej('Puente de glúteos', 'gluteos', ['MAT'], 'HINGE'),
  ];
  const [c] = cambiosParaOtroLado({ ejercicios: [plan('Hip thrust con barra')], catalogo, hay: new Set(), elegidos: {}, yaHechos: new Set() });
  expect(c!.por?.name).toBe('Puente de glúteos');
});

test('el motivo que queda escrito para el profesional', () => {
  expect(motivoDeOtroLado(OTRO_LADO_NUEVO)).toBe('Entrené en casa, sin equipamiento.');
  expect(motivoDeOtroLado(casa('banco', 'mancuernas'))).toBe('Entrené en casa, con mancuernas y un banco.');
  expect(motivoDeOtroLado(elegirElLugar(OTRO_LADO_NUEVO, 'box'))).toBe('Entrené en un box.');
  expect(T.leQueda('Entrené en un box.')).toBe('Tu profe va a leer «Entrené en un box». Lo podés cambiar al terminar.');
});

test('la carga del plan no se propone en un ejercicio sustituido', () => {
  const p = plan('Prensa de piernas', [{ repetitions: { value: 8 }, suggestedLoad: { value: 80, unit: 'kg' } }]);
  const otro = plan('Plancha');
  const b = { exercises: [{ prescriptionId: p.prescriptionId, substituted: true }] } as unknown as BorradorDeEjecucion;
  const [sin, igual] = sinLaCargaDeLosSustituidos([p, otro], b);
  expect(sin!.sets[0]!.target).toEqual({ repetitions: { value: 8 }, suggestedLoad: null });
  expect(igual).toBe(otro);
  const lista = [p, otro];
  expect(sinLaCargaDeLosSustituidos(lista, null)).toBe(lista);
});

test('los textos, en singular y en plural', () => {
  expect(T.cuantosCambian(1)).toBe('Uno cambia');
  expect(T.cuantosCambian(3)).toBe('3 cambian');
  expect(T.noSabemos(['Rueda abdominal'])).toBe('No sabemos qué pide Rueda abdominal: fijate si ahí lo podés hacer.');
  expect(T.noSabemos(['A', 'B', 'C'])).toBe('No sabemos qué piden A, B y C: fijate si ahí los podés hacer.');
});

test('al cambiar uno en la sesión: solo los de su músculo principal, primero el mismo movimiento; sin músculos cargados, no va', () => {
  const secundario = { ...ej('Arrastre de trineo con soga', 'dorsal', ['OTHER'], 'PULL'), muscleZones: [{ zoneId: 'dorsal', role: 'PRIMARY' }, { zoneId: 'cuadriceps', role: 'SECONDARY' }] } as DelCatalogo;
  const nombres = losDelMismoMusculo('Sentadilla trasera con barra', [secundario, ej('Sentadilla sin datos', '', ['BARBELL'], 'SQUAT'), ...CATALOGO]).map((e) => e.name);
  expect(nombres).not.toContain('Arrastre de trineo con soga');
  expect(nombres).not.toContain('Sentadilla sin datos');
  expect(nombres).not.toContain('Sentadilla trasera con barra');
  expect(nombres[0]).toBe('Sentadilla goblet con mancuerna');
  expect(nombres.indexOf('Prensa de piernas')).toBeLessThan(nombres.indexOf('Zancadas con peso corporal'));
  expect(losDelMismoMusculo('no está', CATALOGO)).toEqual([]);
});
