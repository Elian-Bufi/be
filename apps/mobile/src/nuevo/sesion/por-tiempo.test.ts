/** DL-263 en la app: una serie que el plan pide por tiempo se ve con su tiempo, se cuenta para abajo y se registra con lo que duró. */
import { describe, expect, test } from '@jest/globals';
import { tiempoDeLaSerie, type ObjetivoDeSerie, type PrescripcionConObjetivos } from '@be/domain';
import { esquemaDeLaMiniatura, seriesEnRenglones } from '../../esquema-de-la-sesion';
import { armarRegistro, dejarComoElPlan, elegir, escribir, esPorTiempo, lineaDelPlan, respuestasIniciales, seRegistraConElPlan, serieDelPlan, type Contexto } from '../../registro-rapido';
import { renglonDelPlan } from '../../rutina-en-la-sesion';
import { FILA_VACIA, serieAlTildar, type FilaDeLaTabla } from '../../series-de-la-sesion';
import { comoQuedaElEjercicio, dejarloComoElPlan, loQueQueda, losQueSeAnotan, planDeLaSerie, tiempoPedido, volverAlPlan } from '../entrenamiento/a-mano';
import { relojDeLaSerie } from './escena';
import { loQuePideElPlan, loQueTePide, loRegistrado, vaPorTiempo } from './serie';

const pide = (repetitions: ObjetivoDeSerie['repetitions'], kg: number | null = null): ObjetivoDeSerie =>
  ({ repetitions, suggestedLoad: kg === null ? null : { value: kg, unit: 'kg' }, rir: null, restSeconds: 60 }) as unknown as ObjetivoDeSerie;
const ejercicio = (id: string, objetivos: readonly ObjetivoDeSerie[]): PrescripcionConObjetivos =>
  ({ prescriptionId: id, exerciseId: id, exerciseVersionId: `v-${id}`, exerciseName: id, intensity: null, professionalParameters: [], note: null, sets: objetivos.map((target, i) => ({ setIndex: i + 1, note: null, target })) }) as unknown as PrescripcionConObjetivos;
const fila = (objetivo: ObjetivoDeSerie): FilaDeLaTabla => ({ setIndex: 1, objetivo, planificada: true, tipo: 'WORKING', numero: 1, nota: null, estado: 'sin-registrar', proteccion: null, registrada: null }) as unknown as FilaDeLaTabla;

const PLANCHA = ejercicio('Plancha', [pide({ seconds: 60 }), pide({ seconds: 40 })]);
const PAREJA = ejercicio('Plancha', [pide({ seconds: 40 }), pide({ seconds: 40 })]);
const ctx = (p: PrescripcionConObjetivos) => ({ sesion: { prescriptions: [p] }, fecha: '2026-12-26', hoy: '2026-12-26' }) as unknown as Contexto;
const alAbrir = (p: PrescripcionConObjetivos) => elegir(ctx(p), respuestasIniciales(ctx(p)), 'todo');

describe('se lee con su tiempo', () => {
  test('en la línea del ejercicio, en la miniatura y en la rutina', () => {
    expect(lineaDelPlan(PAREJA).replace(/\s/g, ' ')).toBe('2 × 40 s');
    expect(lineaDelPlan(PLANCHA).replace(/\u2060/g, '').replace(/\s/g, ' ')).toBe('2 × 1 min/40 s');
    expect(esquemaDeLaMiniatura(PAREJA)).toEqual({ texto: '2×40 s', paraLeer: '2 series de 40 segundos' });
    expect(esquemaDeLaMiniatura(PLANCHA)).toEqual({ texto: '2×40 s–1 min', paraLeer: '2 series de 40 segundos a 1 minuto' });
    expect(esquemaDeLaMiniatura(ejercicio('Mixto', [pide({ seconds: 40 }), pide({ value: 8 })])).texto).toBe('2 series');
    expect(seriesEnRenglones(PLANCHA.sets).renglones).toEqual(['S1: 1 min', 'S2: 40 s']);
    expect(renglonDelPlan(pide({ seconds: 90 }))).toEqual({ texto: '1:30 min', paraLeer: '1 minuto y 30 segundos' });
  });
  test('en la serie de la sesión, con su carga si la lleva', () => {
    expect(loQuePideElPlan(fila(pide({ seconds: 40 })), 'RIR', true)).toBe('40 s');
    expect(loQuePideElPlan(fila(pide({ seconds: 40 }, 20)), 'RIR', false)).toBe('40 s · 20 kg');
    // Sin carga indicada no se la nombra: una plancha no la espera.
    expect(loQueTePide(fila(pide({ seconds: 40 })), 'RIR', false).map((d) => [d.rotulo, d.valor])).toEqual([['Tiempo', '40'], ['Descanso', '1']]);
    expect(loQueTePide(fila(pide({ seconds: 40 })), 'RIR', true).map((d) => d.rotulo)).toEqual(['Tiempo', 'Descanso']);
    expect(loQueTePide(fila(pide({ seconds: 40 }, 20)), 'RIR', false).map((d) => [d.rotulo, d.valor, d.unidad])).toEqual([['Carga', '20', 'kg'], ['Tiempo', '40', 's'], ['Descanso', '1', 'min']]);
    const hecha = { ...fila(pide({ seconds: 40 }, 20)), registrada: { load: { value: 20, unit: 'kg' }, completedRepetitions: null, durationSeconds: 45 } } as unknown as FilaDeLaTabla;
    expect(loRegistrado(hecha, tiempoDeLaSerie)).toBe('45 s · 20 kg');
    expect([vaPorTiempo(fila(pide({ seconds: 40 }))), vaPorTiempo(fila(pide({ seconds: 40 }, 20))), vaPorTiempo(fila(pide({ value: 8 })))]).toEqual([true, true, false]);
  });
});

describe('el reloj de la serie', () => {
  test('dice lo que pide el plan, cuenta para abajo y al llegar dice lo que se lleva', () => {
    expect(relojDeLaSerie(null, 40)).toMatchObject({ texto: '0:40', prendidas: 0, debajo: 'lo que pide el plan' });
    expect(relojDeLaSerie(10_400, 40)).toMatchObject({ texto: '0:30', como: 'falta', prendidas: 15, debajo: 'de 40 s' });
    expect(relojDeLaSerie(40_000, 40)).toMatchObject({ texto: '0:40', como: 'se-paso', prendidas: 60, debajo: 'llegaste a 40 s' });
    expect(relojDeLaSerie(47_000, 40)).toMatchObject({ texto: '0:47', debajo: '0:07 más que el plan' });
  });
  test('sin un tiempo en el plan, cuenta como siempre', () => expect(relojDeLaSerie(5000, null)).toBeNull());
});

describe('lo que se registra', () => {
  const tildar = (escrita: object, objetivo: ObjetivoDeSerie) => {
    const r = serieAlTildar({ ...FILA_VACIA, ...escrita }, objetivo, 1, 'kg');
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    return r.serie;
  };
  test('sin medirla, el tiempo del plan y como del plan', () => {
    expect(tildar({}, pide({ seconds: 40 }))).toMatchObject({ recordedAs: 'AS_PLANNED', durationSeconds: 40, load: null, completedRepetitions: null });
    expect(serieDelPlan(PAREJA.sets[0]!)).toMatchObject({ recordedAs: 'AS_PLANNED', durationSeconds: 40 });
  });
  test('medida o escrita, lo que duró y como de la persona, también si dio justo', () => {
    expect(tildar({ tiempo: '0:52' }, pide({ seconds: 40 }))).toMatchObject({ recordedAs: 'TYPED', durationSeconds: 52 });
    expect(tildar({ tiempo: '40' }, pide({ seconds: 40 }))).toMatchObject({ recordedAs: 'TYPED', durationSeconds: 40 });
    const conCarga = tildar({ tiempo: '35' }, pide({ seconds: 40 }, 20));
    expect(conCarga).toMatchObject({ recordedAs: 'TYPED', durationSeconds: 35, load: { value: 20, unit: 'kg' }, fieldOrigins: { load: 'PLAN' } });
  });
  test('si contó repeticiones, no se le suma un tiempo que no dijo', () => {
    const s = tildar({ repeticiones: '12' }, pide({ seconds: 40 }));
    expect(s).toMatchObject({ recordedAs: 'TYPED', completedRepetitions: 12 });
    expect(s.durationSeconds).toBeUndefined();
  });
  test('una serie con repeticiones sigue igual: el tiempo medido no la cambia', () => {
    expect(tildar({ tiempo: '40' }, pide({ value: 8 }, 60))).toMatchObject({ recordedAs: 'AS_PLANNED', durationSeconds: 40, completedRepetitions: 8 });
  });
});

describe('«Ya la hice»', () => {
  test('como el plan alcanza: no hay nada que anotar', () => {
    expect([esPorTiempo(PLANCHA), seRegistraConElPlan(PLANCHA), losQueSeAnotan([PLANCHA]).length]).toEqual([true, true, 0]);
    const r = armarRegistro(ctx(PLANCHA), alAbrir(PLANCHA), new Date('2026-12-26T21:00:00Z'));
    if (!r.ok) throw new Error(r.motivo);
    expect((r.changes.exercises ?? []).flatMap((x) => ('sets' in x ? x.sets : [])).map((s) => [s.recordedAs, s.durationSeconds])).toEqual([['AS_PLANNED', 60], ['AS_PLANNED', 40]]);
  });
  test('cada serie muestra y ofrece su propio tiempo', () => {
    expect([planDeLaSerie(PLANCHA, 1, 'RIR'), planDeLaSerie(PLANCHA, 2, 'RIR'), tiempoPedido(PLANCHA, 1), tiempoPedido(PLANCHA, 2)]).toEqual(['1 min', '40 s', '01:00', '00:40']);
    const r = alAbrir(PLANCHA);
    expect(loQueQueda(PLANCHA, 2, r.ejercicios.Plancha!.series[2]!, 'RIR', true)).toEqual({ texto: '40 s', comoElPlan: true, falta: false });
  });
  test('cambiar una dice cuánto duraron, y se puede volver al plan', () => {
    const c = ctx(PLANCHA);
    const cambiada = escribir({ ...alAbrir(PLANCHA), ejercicios: { Plancha: { ...alAbrir(PLANCHA).ejercicios.Plancha!, cambio: true } } }, 'Plancha', 2, 'tiempo', '0:35');
    expect(comoQuedaElEjercicio(PLANCHA, cambiada.ejercicios.Plancha)).toEqual({ estado: 'cambiado', texto: '1 min / 35 s' });
    expect(volverAlPlan(PLANCHA, cambiada.ejercicios.Plancha)).toBe('borrar');
    const devuelta = dejarloComoElPlan(c, cambiada, PLANCHA);
    expect(devuelta).toEqual(dejarComoElPlan(c, cambiada, 'Plancha'));
    expect(volverAlPlan(PLANCHA, devuelta.ejercicios.Plancha)).toBeNull();
  });
});
