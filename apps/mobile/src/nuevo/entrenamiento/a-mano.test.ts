import { describe, expect, test } from '@jest/globals';
import type { PrescripcionConObjetivos } from '@be/domain';
import { armarRegistro, elegir, escribir, marcarSerie, respuestasIniciales, type Contexto, type Respuestas } from '../../registro-rapido';
import { cargaALaVista, repeticionesALaVista } from '../sesion/serie';
import {
  comoQuedaElEjercicio,
  dejarloComoElPlan,
  filaDeLaCorreccion,
  hayParaCopiar,
  igualEnLasQueSiguen,
  loQueQueda,
  losQueSeAnotan,
  planDeLaSerie,
  TEXTOS_A_MANO,
  tiempoEscrito,
  tiempoPedido,
  tildarEjercicio,
  volverAlPlan,
} from './a-mano';

const ejercicio = (id: string, targets: object[], mas: object = {}) =>
  ({
    prescriptionId: id,
    exerciseId: id,
    exerciseVersionId: `v${id}`,
    exerciseName: id,
    professionalParameters: [],
    suggestedLoad: null,
    sets: targets.map((target, i) => ({ setIndex: i + 1, note: null, target })),
    ...mas,
  }) as unknown as PrescripcionConObjetivos;
const pide = (kg: number | null, repetitions: object | null) => ({ suggestedLoad: kg === null ? null : { value: kg, unit: 'kg' }, repetitions, rir: 2, restSeconds: null });

const REMO = ejercicio('Remo', [pide(60, { value: 8 }), pide(60, { value: 8 }), pide(55, { value: 10 })]);
const RANGO = ejercicio('Curl', [pide(null, { min: 8, max: 12 })]);
const PLANCHA = ejercicio('Plancha', [pide(null, null)], { professionalParameters: [{ label: 'Tiempo', value: 45, unit: 's' }] });

const ctx = { sesion: { prescriptions: [REMO, RANGO, PLANCHA] }, fecha: '2026-12-25', hoy: '2026-12-25' } as unknown as Contexto;
const alAbrir = (): Respuestas => elegir(ctx, respuestasIniciales(ctx), 'todo');
const queda = (r: Respuestas, p: PrescripcionConObjetivos, n: number) => loQueQueda(p, n, r.ejercicios[p.prescriptionId]!.series[n]!, 'RIR', true);

describe('lo que queda en cada serie', () => {
  test('sin tocarla, lo que pide el plan; destildada, que no se hizo', () => {
    const r = alAbrir();
    expect(queda(r, REMO, 1)).toMatchObject({ comoElPlan: true, falta: false });
    expect(queda(r, REMO, 1).texto).toBe(planDeLaSerie(REMO, 1, 'RIR'));
    expect(queda(marcarSerie(r, 'Remo', 1, false), REMO, 1).texto).toBe(TEXTOS_A_MANO.noLaHiciste);
  });

  test('escrita, lo escrito y lo del plan en lo que quedó vacío', () => {
    expect(queda(escribir(alAbrir(), 'Remo', 1, 'carga', '62,5'), REMO, 1)).toEqual({ texto: '62,5 kg · 8 reps · RIR 2', comoElPlan: false, falta: false });
  });

  test('un rango no se convierte en un número: falta anotarlo', () => {
    expect(queda(alAbrir(), RANGO, 1)).toMatchObject({ comoElPlan: false, falta: true });
    expect(queda(escribir(alAbrir(), 'Curl', 1, 'repeticiones', '10'), RANGO, 1).texto).toBe('10 reps · RIR 2');
  });

  test('una serie por tiempo siempre se anota, en tiempo', () => {
    expect(queda(alAbrir(), PLANCHA, 1)).toMatchObject({ comoElPlan: false, falta: true });
    expect(tiempoPedido(PLANCHA, 1)).toBe('00:45');
    expect(tiempoPedido(REMO, 1)).toBe('');
    expect(queda(escribir(alAbrir(), 'Plancha', 1, 'tiempo', tiempoPedido(PLANCHA, 1)), PLANCHA, 1)).toEqual({ texto: '45 s', comoElPlan: false, falta: false });
    expect(queda(escribir(alAbrir(), 'Plancha', 1, 'tiempo', '1:10'), PLANCHA, 1).texto).toBe('1:10 min');
    expect(queda(escribir(alAbrir(), 'Plancha', 1, 'tiempo', 'un rato'), PLANCHA, 1).falta).toBe(true);
  });
});

describe('destildar un ejercicio y volver a tildarlo', () => {
  const registra = (r: Respuestas) => {
    const a = armarRegistro(ctx, tildarEjercicio(ctx, tildarEjercicio(ctx, r, 'Curl', false), 'Plancha', false), new Date());
    if (!a.ok) throw new Error(a.motivo);
    return (a.changes.exercises ?? []).flatMap((x) => ('sets' in x ? x.sets : []));
  };

  test('recupera lo que se había cambiado: lo que se ve es lo que se registra', () => {
    const cambiado = escribir(marcarSerie(alAbrir(), 'Remo', 3, false), 'Remo', 1, 'carga', '65');
    const vuelve = tildarEjercicio(ctx, tildarEjercicio(ctx, cambiado, 'Remo', false), 'Remo', true);
    expect(registra(vuelve).map((s) => [s.setIndex, s.load?.value])).toEqual([[1, 65], [2, 60]]);
    expect(queda(vuelve, REMO, 1).texto).toBe('65 kg · 8 reps · RIR 2');
  });

  test('si no quedaba ninguna serie hecha, vuelve como el plan', () => {
    const ninguna = [1, 2, 3].reduce((r, n) => marcarSerie(r, 'Remo', n, false), alAbrir());
    expect(registra(tildarEjercicio(ctx, ninguna, 'Remo', true)).map((s) => s.recordedAs)).toEqual(['AS_PLANNED', 'AS_PLANNED', 'AS_PLANNED']);
  });
});

describe('cómo queda un ejercicio en la lista', () => {
  const TRES = ejercicio('Tres', [pide(null, null), pide(null, null), pide(null, null)], { professionalParameters: [{ label: 'Tiempo', value: 45, unit: 's' }] });
  const conTres = { sesion: { prescriptions: [REMO, RANGO, TRES] }, fecha: '2026-12-25', hoy: '2026-12-25' } as unknown as Contexto;
  const abre = (): Respuestas => elegir(conTres, respuestasIniciales(conTres), 'todo');
  const como = (r: Respuestas, p: PrescripcionConObjetivos) => comoQuedaElEjercicio(p, r.ejercicios[p.prescriptionId]);
  const vuelve = (r: Respuestas, p: PrescripcionConObjetivos) => volverAlPlan(p, r.ejercicios[p.prescriptionId]);
  const dura = (r: Respuestas, n: number, t: string) => escribir(r, 'Tres', n, 'tiempo', t);

  test('uno por tiempo dice cuánto duró, no cuántas series «cambió»', () => {
    expect(como(abre(), TRES)).toEqual({ estado: 'falta-anotar', texto: 'Anotá cuánto duró.' });
    const todas = dejarloComoElPlan(conTres, dura(abre(), 1, '20'), TRES);
    expect(como(todas, TRES)).toEqual({ estado: 'como-el-plan', texto: 'Como el plan' });
    expect(como(dura(todas, 3, '1:10'), TRES)).toEqual({ estado: 'cambiado', texto: '45 s / 1 min 10 s' });
    expect(como(marcarSerie(todas, 'Tres', 3, false), TRES).texto).toBe('2 de 3 series · 45 s');
    expect(como(dura(todas, 3, 'un rato'), TRES)).toEqual({ estado: 'falta-anotar', texto: TEXTOS_A_MANO.revisar });
  });

  test('«como el plan» no aparece si no va a cambiar nada', () => {
    expect(vuelve(abre(), REMO)).toBeNull();
    expect(vuelve(escribir(abre(), 'Remo', 1, 'carga', '65'), REMO)).toBe('borrar');
    expect(vuelve(marcarSerie(abre(), 'Remo', 1, false), REMO)).toBe('borrar');
    // Con un rango no hay un plan que copiar: hay que decir qué se hizo.
    expect(vuelve(escribir(abre(), 'Curl', 1, 'repeticiones', '10'), RANGO)).toBeNull();
    expect(vuelve(abre(), TRES)).toBe('anotar');
    expect(vuelve(dejarloComoElPlan(conTres, abre(), TRES), TRES)).toBeNull();
    // Con una sola serie, el botón de la serie ya lo hace.
    expect(vuelve(alAbrir(), PLANCHA)).toBeNull();
  });

  test('se cuentan los que hay que anotar: los del rango y los que van por tiempo', () => {
    expect(losQueSeAnotan([REMO, RANGO, TRES]).map((p) => p.prescriptionId)).toEqual(['Curl', 'Tres']);
  });
});

describe('igual en las que siguen', () => {
  test('copia solo lo escrito, a las que se hicieron', () => {
    const r = marcarSerie(escribir(alAbrir(), 'Remo', 1, 'carga', '57,5'), 'Remo', 2, false);
    expect(hayParaCopiar(r, REMO, 1)).toBe(true);
    const copiada = igualEnLasQueSiguen(r, REMO, 1);
    expect(copiada.ejercicios.Remo!.series[2]!.hecha).toBe(false);
    expect(copiada.ejercicios.Remo!.series[3]!.escrita).toMatchObject({ carga: '57,5', repeticiones: '' });
    expect(queda(copiada, REMO, 3).texto).toBe('57,5 kg · 10 reps · RIR 2');
    expect(hayParaCopiar(copiada, REMO, 1)).toBe(false);
  });

  test('sin nada escrito, o en la última, no se ofrece', () => {
    expect(hayParaCopiar(alAbrir(), REMO, 1)).toBe(false);
    expect(hayParaCopiar(escribir(alAbrir(), 'Remo', 3, 'carga', '50'), REMO, 3)).toBe(false);
  });
});

test('una serie registrada sin la carga no muestra la del plan como si la hubiera hecho', () => {
  const objetivo = pide(60, { value: 8 }) as never;
  const base = { setIndex: 1, escrita: { carga: '', repeticiones: '8', rir: '' }, unidad: 'kg' as const, quitada: false, tildada: false, antes: null, objetivo };
  const ver = (origen: 'registrada' | 'planificada') => {
    const fila = filaDeLaCorreccion({ ...base, origen }, 1);
    const comun = { fila, filas: [fila], escrita: base.escrita, antes: [] };
    return [cargaALaVista({ ...comun, unidad: 'kg' }).texto, repeticionesALaVista(comun).texto];
  };
  expect(ver('registrada')).toEqual(['—', '8']);
  expect(ver('planificada')).toEqual(['60', '8']);
});

test('el tiempo de una serie sin tocar es el que se registró; vaciado, queda vacío', () => {
  const vacia = { carga: '', repeticiones: '', rir: '' };
  expect(tiempoEscrito(vacia, { durationSeconds: 70 })).toBe('01:10');
  expect(tiempoEscrito({ ...vacia, tiempo: '' }, { durationSeconds: 70 })).toBe('');
  expect(tiempoEscrito(vacia, null)).toBe('');
});
