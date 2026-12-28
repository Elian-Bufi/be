import { describe, expect, test } from '@jest/globals';
import { duracionEstimadaDeLaSesion } from '@be/domain';
import {
  arcoConAire,
  calendarioParaElegir,
  deCuando,
  deLaSemana,
  fraseDeLaSesion,
  cargaQuePideElPlan,
  laUltimaVez,
  minutosDeLaSesion,
  musculoParaLeer,
  numerosDelAro,
  previstasPorSemana,
  rayasDeLosMinutos,
  repartoDelAro,
  rotuloDeLaSemana,
  semanasEnBloques,
  seriesDeTrabajo,
  seriesPorMusculo,
  sesionALaVista,
  textoDeLaMarca,
  textoDeLaSemana,
  textoDelPorQue,
  tiempoEnPalabras,
  vueltaDelMinuto,
  type SesionDelPlan,
} from './dia';

const serie = (reps: number | { min: number; max: number } | null, restSeconds: number | null) => ({
  setIndex: 1,
  note: null,
  target: { repetitions: reps === null ? null : typeof reps === 'number' ? { value: reps } : reps, restSeconds },
});
const ejercicio = (prescriptionId: string, sets: readonly ReturnType<typeof serie>[], mas: object = {}) => ({ prescriptionId, sets, suggestedLoad: null, professionalParameters: [], ...mas });

// Tres series de 10 con dos minutos de descanso: 150 s de series y 360 de descanso.
const CADERA = ejercicio('a', [serie(10, 120), serie(10, 120), serie(10, 120)]);
// Dos series de 8 a 12 con un minuto: 100 s y 120 s.
const ELEVACION = ejercicio('b', [serie({ min: 8, max: 12 }, 60), serie({ min: 8, max: 12 }, 60)]);
const SIN_NADA = ejercicio('c', [serie(null, null)]);

describe('los minutos de cada ejercicio', () => {
  test('suman el total de la duración estimada y empiezan donde termina el anterior', () => {
    const sesion = { prescriptions: [CADERA, ELEVACION] };
    const m = minutosDeLaSesion(sesion)!;
    expect(m.total).toBe(duracionEstimadaDeLaSesion(sesion)!.totalMinutos);
    expect(m.tramos[0]!.minutos + m.tramos[1]!.minutos).toBeCloseTo(m.total, 6);
    expect(m.tramos[0]).toMatchObject({ prescriptionId: 'a', desde: 0 });
    expect(m.tramos[1]!.desde).toBeCloseTo(m.tramos[0]!.minutos, 6);
    // 510 segundos contra 220: la proporción es la de lo indicado.
    expect(m.tramos[0]!.minutos / m.tramos[1]!.minutos).toBeCloseTo(510 / 220, 6);
  });

  test('lo que va por lado ocupa el doble de tiempo de trabajo, con un solo descanso', () => {
    const sesion = { prescriptions: [ejercicio('a', [serie(10, 60)], { repetitionBasis: 'PER_SIDE' as const }), ejercicio('b', [serie(10, 60)])] };
    const m = minutosDeLaSesion(sesion)!;
    expect(m.total).toBe(duracionEstimadaDeLaSesion(sesion)!.totalMinutos);
    expect(m.tramos[0]!.minutos / m.tramos[1]!.minutos).toBeCloseTo(160 / 110, 6);
  });

  test('el descanso entre vueltas de un bloque se reparte entre sus ejercicios', () => {
    const enBloque = { exerciseGroupId: 'g' };
    const sesion = {
      prescriptions: [ejercicio('a', [serie(10, null)], enBloque), ejercicio('b', [serie(10, null)], enBloque)],
      exerciseGroups: [{ groupId: 'g', label: 'A', order: 1, kind: 'ROUNDS' as const, rounds: 3, restAfterRoundSeconds: 60 }],
    };
    const m = minutosDeLaSesion(sesion)!;
    expect(m.total).toBe(duracionEstimadaDeLaSesion(sesion)!.totalMinutos);
    expect(m.tramos[0]!.minutos).toBeCloseTo(m.tramos[1]!.minutos, 6);
  });

  test('sin nada con qué estimar no hay minutos', () => {
    expect(minutosDeLaSesion({ prescriptions: [SIN_NADA] })).toBeNull();
  });
});

describe('el aro de la sesión', () => {
  const m = minutosDeLaSesion({ prescriptions: [CADERA, SIN_NADA, ELEVACION] })!;
  const reparto = repartoDelAro(m, 3);

  test('los tramos llenan la vuelta, y el que no se puede estimar ocupa un mínimo', () => {
    expect(reparto[0]!.desde).toBe(0);
    expect(reparto[2]!.hasta).toBeCloseTo(1, 6);
    expect(reparto[1]!.hasta - reparto[1]!.desde).toBeCloseTo(0.035, 6);
    expect(m.tramos[1]!.minutos).toBe(0);
  });

  test('un minuto cae adentro del ejercicio que se está haciendo', () => {
    expect(vueltaDelMinuto(0, m, reparto)).toBe(0);
    const enElTercero = vueltaDelMinuto(m.tramos[2]!.desde, m, reparto);
    expect(enElTercero).toBeCloseTo(reparto[2]!.desde, 6);
    expect(rayasDeLosMinutos(m, reparto)).toHaveLength(m.total);
    expect(rayasDeLosMinutos(m, reparto).filter((r) => r.mayor)).toHaveLength(Math.ceil(m.total / 5));
  });

  test('sin minutos, todos ocupan lo mismo, sin rayas ni números', () => {
    expect(repartoDelAro(null, 4).map((a) => a.hasta - a.desde)).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect(rayasDeLosMinutos(null, [])).toEqual([]);
    expect(numerosDelAro(null, [], 0)).toEqual([]);
    expect(textoDeLaMarca(null, 1, 4)).toBe('2 de 4');
  });

  test('la marca dice cuándo empieza el elegido, y su número no se repite afuera', () => {
    expect(textoDeLaMarca(m, 0, 3)).toBe('arranca');
    expect(textoDeLaMarca(m, 1, 3)).toBe('2 de 3');
    expect(textoDeLaMarca(m, 2, 3)).toBe(`min ${Math.round(m.tramos[2]!.desde)}`);
    expect(numerosDelAro(m, reparto, 2).map((n) => n.texto)).toEqual(['0']);
    expect(numerosDelAro(m, reparto, 0).map((n) => n.texto)).toEqual([String(Math.round(m.tramos[2]!.desde))]);
  });

  test('dos números que se pisarían no van los dos', () => {
    const cortos = { total: 100, tramos: [0, 1, 2, 3].map((i) => ({ prescriptionId: String(i), desde: i, minutos: i === 3 ? 97 : 1 })) };
    expect(numerosDelAro(cortos, repartoDelAro(cortos, 4), 3).map((n) => n.texto)).toEqual(['0']);
  });

  test('el aire no deja un arco al revés, ni en el tramo más chico', () => {
    for (const a of reparto) {
      const r = arcoConAire(a, 60, true);
      expect(r.desde).toBeGreaterThan(a.desde);
      expect(r.hasta).toBeGreaterThan(r.desde);
      expect(r.hasta).toBeLessThan(a.hasta);
    }
  });
});

describe('la última vez', () => {
  const de = (date: string, sets: object[], nombre = 'Hip thrust', version = 'v1') => ({ date, exercises: [{ performedExerciseVersionId: version, performedExerciseName: nombre, sets: sets as never }] });
  const HIP = { exerciseVersionId: 'v1', exerciseName: 'Hip thrust' };

  test('es la serie más pesada de la sesión más nueva, sin el calentamiento', () => {
    const registros = [
      de('2026-12-10', [{ load: { value: 80, unit: 'kg' }, completedRepetitions: 5 }]),
      de('2026-12-20', [
        { load: { value: 90, unit: 'kg' }, completedRepetitions: 3, setKind: 'WARM_UP' },
        { load: { value: 65, unit: 'kg' }, completedRepetitions: 10 },
        { load: { value: 67.5, unit: 'kg' }, completedRepetitions: 6 },
        { load: { value: 67.5, unit: 'kg' }, completedRepetitions: 8 },
      ]),
    ];
    expect(laUltimaVez(HIP, registros)).toEqual({ fecha: '2026-12-20', texto: 'hasta 67,5 kg × 8' });
    expect(laUltimaVez(HIP, [...registros].reverse())).toEqual({ fecha: '2026-12-20', texto: 'hasta 67,5 kg × 8' });
  });

  test('vale con otra versión del mismo ejercicio; sin carga dice las repeticiones y, si no, el tiempo', () => {
    expect(laUltimaVez(HIP, [de('2026-12-20', [{ load: null, completedRepetitions: 12 }], ' hip THRUST ', 'v9')])?.texto).toBe('12 repeticiones');
    expect(laUltimaVez(HIP, [de('2026-12-20', [{ load: null, completedRepetitions: null, durationSeconds: 45 }])])?.texto).toBe('45 s');
    // Una caminata: «15:00» se leería como una hora.
    expect(laUltimaVez(HIP, [de('2026-12-20', [{ load: null, completedRepetitions: null, durationSeconds: 900 }])])?.texto).toBe('15 min');
    expect(laUltimaVez(HIP, [de('2026-12-20', [{ load: null, completedRepetitions: null }])])).toBeNull();
    expect(laUltimaVez(HIP, [de('2026-12-20', [{ load: null, completedRepetitions: 4 }], 'Otro', 'v3')])).toBeNull();
  });
});

test('cuánto duró, en palabras', () => {
  expect([45, 60, 70, 900, 3600, 3905].map(tiempoEnPalabras)).toEqual(['45 s', '1 min', '1 min 10 s', '15 min', '1 h', '1 h 5 min']);
});

describe('las series de cada músculo', () => {
  const fichas = new Map([
    ['hip', { muscleZones: [{ zoneId: 'gluteos', role: 'PRIMARY' as const }, { zoneId: 'isquios', role: 'SECONDARY' as const }] }],
    ['rumano', { muscleZones: [{ zoneId: 'isquios', role: 'PRIMARY' as const }, { zoneId: 'gluteos', role: 'SECONDARY' as const }, { zoneId: 'gluteos', role: 'SECONDARY' as const }, { zoneId: 'no-existe', role: 'PRIMARY' as const }] }],
  ]);
  const p = (exerciseId: string, series: number, calentamiento = 0) => ({ exerciseId, sets: [...Array(calentamiento).fill({ setKind: 'WARM_UP' }), ...Array(series).fill({})] });

  test('separan lo que es del principal de lo que acompaña, sin calentamiento ni zonas repetidas', () => {
    const r = seriesPorMusculo([p('hip', 4, 2), p('rumano', 3), p('sin-ficha', 5)], fichas);
    expect(r.map((m) => [m.zoneId, m.principal, m.acompana])).toEqual([
      ['gluteos', 4, 3],
      ['isquios', 3, 4],
    ]);
    // Una caminata se hace por tiempo: no suma una serie.
    const caminata = { exerciseId: 'hip', sets: [{}], professionalParameters: [{ label: 'Duración', value: 20, unit: 'min' }] };
    expect(seriesDeTrabajo(caminata)).toBe(0);
    expect(seriesPorMusculo([p('hip', 4, 2), p('rumano', 3), caminata], fichas)[0]!.principal).toBe(4);
    expect(musculoParaLeer(r[0]!)).toBe('Glúteos: 4 series, y 3 más en las que acompaña');
    expect(musculoParaLeer({ zoneId: 'isquios', nombre: 'Isquiotibiales', principal: 0, acompana: 1 })).toBe('Isquiotibiales: acompaña en 1 serie');
  });
});

describe('qué sesión se muestra y por qué', () => {
  const HOY = '2026-12-25';
  const sesion = (n: number, state = 'NOT_STARTED', sessionCondition: string | null = null): SesionDelPlan => ({ occurrenceId: `o${n}`, plannedSession: { sessionId: `s${n}`, label: `Día ${n}` }, execution: { state, sessionCondition } });
  const PLAN = [sesion(1), sesion(2), sesion(3)];
  const hecha = (n: number, date: string, realizada = true) => ({ sessionId: `s${n}`, date, occurredAt: `${date}T15:00:00.000Z`, realizada });
  const base = { plan: PLAN, enCurso: null, elegida: null, agenda: null, registradas: [], hoy: HOY } as const;

  test('primero la que está en curso, después la elegida', () => {
    expect(sesionALaVista({ ...base, enCurso: 'o3', elegida: 's1' })).toEqual({ indice: 2, porQue: { tipo: 'en-curso' } });
    expect(sesionALaVista({ ...base, elegida: 's2' })).toEqual({ indice: 1, porQue: { tipo: 'elegida' } });
    // Una elegida que ya no está en el plan no cuenta.
    expect(sesionALaVista({ ...base, elegida: 'x' })?.porQue.tipo).toBe('primera');
  });

  test('sin días, la que sigue en el orden del plan, y dice a cuál y de cuándo', () => {
    const v = sesionALaVista({ ...base, registradas: [hecha(1, '2026-12-18'), hecha(2, '2026-12-23'), hecha(3, '2026-12-24', false)] })!;
    expect(v).toEqual({ indice: 2, porQue: { tipo: 'sigue', despuesDe: 'Día 2', fecha: '2026-12-23' } });
    expect(textoDelPorQue(v.porQue, HOY)).toBe('Sigue a Día 2, del miércoles 23');
    // Después de la última, vuelve a la primera.
    expect(sesionALaVista({ ...base, registradas: [hecha(3, HOY)] })).toEqual({ indice: 0, porQue: { tipo: 'sigue', despuesDe: 'Día 3', fecha: HOY } });
  });

  test('mientras no se leyó lo registrado no se elige; si no se pudo leer, la primera, sin decir que sigue', () => {
    expect(sesionALaVista({ ...base, registradas: undefined })).toBeNull();
    const v = sesionALaVista({ ...base, registradas: null })!;
    expect(v.porQue.tipo).toBe('sin-historial');
    expect(textoDelPorQue(v.porQue, HOY)).toBe('No pudimos leer lo que registraste: puede que hoy te toque otra');
    expect(fraseDeLaSesion({ sesion: PLAN[v.indice]!, porQue: v.porQue, enPausa: false, hizoOtra: false }).antes).toBe('De tu plan,');
    expect(sesionALaVista({ ...base, plan: [] })).toBeNull();
    expect(sesionALaVista({ ...base, plan: [sesion(1)], registradas: undefined })).toEqual({ indice: 0, porQue: { tipo: 'la-unica' } });
  });

  test('sin red, vale la que ya se sabía que seguía: no propone otra sin decirlo', () => {
    const laQueSeguia = { sessionId: 's3', porQue: { tipo: 'sigue', despuesDe: 'Día 2', fecha: '2026-12-23' } } as const;
    expect(sesionALaVista({ ...base, registradas: null, laQueSeguia })).toEqual({ indice: 2, porQue: laQueSeguia.porQue });
    // Con lo registrado a mano manda eso; y si esa sesión ya no está en el plan, no cuenta.
    expect(sesionALaVista({ ...base, registradas: [hecha(3, HOY)], laQueSeguia })!.indice).toBe(0);
    expect(sesionALaVista({ ...base, registradas: null, laQueSeguia: { ...laQueSeguia, sessionId: 'x' } })!.porQue.tipo).toBe('sin-historial');
  });

  test('con días, la de hoy; ya registrada, la próxima con su día', () => {
    const agenda = { today: [{ sessionId: 's2' }], upcoming: [{ sessionId: 's3', plannedDate: '2026-12-28' }] };
    expect(sesionALaVista({ ...base, agenda })).toEqual({ indice: 1, porQue: { tipo: 'toca-hoy' } });
    const plan = [sesion(1), sesion(2, 'REGISTERED', 'COMPLETED'), sesion(3)];
    const v = sesionALaVista({ ...base, plan, agenda })!;
    expect(v).toEqual({ indice: 2, porQue: { tipo: 'proxima', fecha: '2026-12-28' } });
    expect(textoDelPorQue(v.porQue, HOY)).toBe('El lunes 28, según tu plan');
  });

  test('la frase', () => {
    const frase = (s: SesionDelPlan, porQue: Parameters<typeof fraseDeLaSesion>[0]['porQue'], enPausa = false, hizoOtra = false) => {
      const f = fraseDeLaSesion({ sesion: s, porQue, enPausa, hizoOtra });
      return `${f.antes} ${f.realce}`;
    };
    expect(frase(PLAN[1]!, { tipo: 'primera' })).toBe('Hoy, Día 2.');
    expect(frase(PLAN[1]!, { tipo: 'sigue', despuesDe: 'Día 1', fecha: HOY }, false, true)).toBe('La próxima, Día 2.');
    expect(frase(PLAN[1]!, { tipo: 'elegida' }, false, true)).toBe('Hoy, Día 2.');
    expect(frase(PLAN[1]!, { tipo: 'en-curso' })).toBe('En curso, Día 2.');
    expect(frase(PLAN[1]!, { tipo: 'en-curso' }, true)).toBe('En pausa, Día 2.');
    expect(frase(sesion(2, 'REGISTERED', 'COMPLETED'), { tipo: 'elegida' })).toBe('Hoy hiciste Día 2.');
    expect(frase({ ...PLAN[0]!, plannedSession: { sessionId: 's1', label: '¿Piernas?' } }, { tipo: 'primera' })).toBe('Hoy, ¿Piernas?');
  });

  test('cuándo fue y cuántas van en la semana', () => {
    expect(['2026-12-25', '2026-12-24', '2026-12-20', '2026-12-18'].map((f) => deCuando(f, HOY))).toEqual(['de hoy', 'de ayer', 'del domingo 20', 'del 18 de diciembre']);
    const registradas = [hecha(1, '2026-12-20'), hecha(2, '2026-12-21'), hecha(3, '2026-12-23'), hecha(1, '2026-12-24', false)];
    expect(textoDeLaSemana(registradas, null, HOY)).toBe('2 sesiones esta semana');
    expect(textoDeLaSemana(registradas, 3, HOY)).toBe('2 de 3 de esta semana');
    expect(textoDeLaSemana(registradas, 1, HOY)).toBe('2 sesiones esta semana');
    expect(textoDeLaSemana([], null, HOY)).toBeNull();
    expect(textoDeLaSemana(null, 3, HOY)).toBeNull();
    expect(previstasPorSemana(null)).toBeNull();
    expect(previstasPorSemana({ desde: '2026-12-01', porDia: [1, 0, 1, 0, 1, 0, 0] })).toBe(3);
  });
});

describe('las semanas del historial', () => {
  test('DL-265: otra actividad se cuenta aparte, y no cubre una sesión prevista', () => {
    const agenda = { desde: '2026-12-21', porDia: [1, 0, 0, 0, 0, 0, 0] };
    const w = semanasEnBloques({ hoy: '2026-12-27', sesiones: [], agenda, otras: [{ date: '2026-12-21' }, { date: '2026-12-27' }, { date: '2026-12-20' }] });
    expect(w[11]).toMatchObject({ hechas: 0, sinRegistro: 1, otras: 2, paraLeer: 'Esta semana: 1 sin registro, 2 otras actividades' });
    expect(w[10]).toMatchObject({ otras: 1, paraLeer: expect.stringMatching(/: 1 otra actividad$/) });
  });

  const HOY = '2026-12-25';
  const s = (date: string, hecha = true) => ({ date, hecha });

  test('son doce, de lunes a domingo, y separan lo hecho de lo que no pudo ser', () => {
    const w = semanasEnBloques({ hoy: HOY, sesiones: [s('2026-12-21'), s('2026-12-23', false), s('2026-12-20'), s('2026-10-05')], agenda: null });
    expect(w).toHaveLength(12);
    expect(w[0]).toMatchObject({ lunes: '2026-10-05', hechas: 1, actual: false });
    expect(w[11]).toMatchObject({ lunes: '2026-12-21', hechas: 1, noSePudo: 1, sinRegistro: null, actual: true });
    expect(w[10]!.paraLeer).toBe('Semana del 14 de diciembre: 1 hecha');
    expect(w[11]!.paraLeer).toBe('Esta semana: 1 hecha, 1 que no pudo ser');
    expect(w[5]!.paraLeer).toMatch(/: sin registro$/);
    expect(w.map((x, i) => rotuloDeLaSemana(i, 12, x)).filter(Boolean)).toEqual(['5 oct', '16 nov', 'esta']);
  });

  test('con días en el plan dice lo que quedó sin registro, nunca lo que todavía puede pasar', () => {
    const agenda = { desde: '2026-12-16', porDia: [1, 0, 1, 0, 1, 0, 0] };
    const w = semanasEnBloques({ hoy: HOY, sesiones: [s('2026-12-21')], agenda });
    // Regía desde el miércoles 16: miércoles y viernes. Esta semana, lunes (hecha) y miércoles; el viernes es hoy.
    expect(w[10]!.sinRegistro).toBe(2);
    expect(w[11]!.sinRegistro).toBe(1);
    expect(w[9]!.sinRegistro).toBeNull();
  });

  test('lo registrado hoy no tapa lo que quedó sin registro otro día de la semana', () => {
    const agenda = { desde: '2026-12-14', porDia: [1, 0, 1, 0, 1, 0, 0] };
    const deEsta = (sesiones: readonly ReturnType<typeof s>[], a = agenda) => semanasEnBloques({ hoy: HOY, sesiones, agenda: a })[11]!.sinRegistro;
    // Lunes y miércoles pasaron. Hizo la del lunes y la de hoy, viernes: falta la del miércoles.
    expect(deEsta([s('2026-12-21'), s(HOY)])).toBe(1);
    // Dos hoy: una es la de hoy y la otra, la que había quedado.
    expect(deEsta([s('2026-12-21'), s(HOY), s(HOY)])).toBe(0);
    // Hoy no tocaba ninguna: la que hizo hoy es una pendiente.
    expect(deEsta([s('2026-12-21'), s(HOY)], { ...agenda, porDia: [1, 0, 1, 0, 0, 0, 0] })).toBe(0);
  });

  test('se filtra la lista por la semana elegida', () => {
    const lista = [s('2026-12-21'), s('2026-12-20'), s('2026-12-14')];
    expect(deLaSemana(lista, '2026-12-14').map((x) => x.date)).toEqual(['2026-12-20', '2026-12-14']);
    expect(deLaSemana(lista, null)).toHaveLength(3);
  });
});

describe('registrar otro día', () => {
  test('van los treinta días anteriores, en semanas de lunes a domingo', () => {
    const c = calendarioParaElegir('2026-12-25');
    expect(c.every((w) => w.length === 7)).toBe(true);
    expect(c[0]![0]!.fecha).toBe('2026-11-23');
    const dias = c.flat().filter((d) => d.seElige);
    expect(dias).toHaveLength(30);
    expect([dias[0]!.fecha, dias[29]!.fecha]).toEqual(['2026-11-25', '2026-12-24']);
    expect(c.flat().filter((d) => d.mes !== null).map((d) => [d.fecha, d.mes])).toEqual([
      ['2026-11-23', 'nov'],
      ['2026-12-01', 'dic'],
    ]);
  });
});

test('si avisó que hoy no podía, la frase lo dice y no la da por hecha', () => {
  const sesion = { occurrenceId: 'o', plannedSession: { sessionId: 's', label: 'Día 2' }, execution: { state: 'REGISTERED', sessionCondition: 'NOT_COMPLETED' } };
  expect(fraseDeLaSesion({ sesion, porQue: { tipo: 'la-unica' }, enPausa: false, hizoOtra: false })).toEqual({ antes: 'Hoy no pudiste con', realce: 'Día 2.' });
});

test('antes de empezar se dice la carga que pide el plan, sin contar el calentamiento', () => {
  const serie = (value: number | null, setKind = 'WORKING', unit = 'kg') => ({ setKind, target: { suggestedLoad: value === null ? null : { value, unit } } });
  expect(cargaQuePideElPlan({ sets: [serie(30, 'WARM_UP'), serie(60), serie(60)] })).toBe('60 kg');
  expect(cargaQuePideElPlan({ sets: [serie(60), serie(62.5)] })).toBe('60 a 62,5 kg');
  expect(cargaQuePideElPlan({ sets: [serie(30, 'WARM_UP'), serie(null)] })).toBeNull();
  expect(cargaQuePideElPlan({ sets: [serie(60), serie(130, 'WORKING', 'lb')] })).toBeNull();
});
