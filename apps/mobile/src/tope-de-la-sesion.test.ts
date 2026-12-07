import { describe, expect, test } from '@jest/globals';
import { calcularTiempos, esCierrePorTope, PREFIJO_DEL_CIERRE_POR_TOPE, SesionConObjetivosSchema, type EventoDeTiempo, type SesionConObjetivos } from '@be/domain';
import { crearAlmacenDeEntrenamiento, type AlmacenPlano, type ApiDelEntrenamiento } from './almacen-de-entrenamiento';
import { crearReloj } from './reloj-de-sesion';
import { TEXTOS_DE_LA_SESION } from './textos-de-la-sesion';

/**
 * DL-230 · el tope de 12 horas de una sesión de entrenamiento, en el teléfono y sin esperas reales: la app la cierra sola
 * (con la app abierta, al volver al frente o al abrirla después), sin inventar nada, y lo dice una vez. El reloj es el del
 * arranque, que sigue contando con la app cerrada; si el teléfono se reinicia, cuenta la hora del servidor desde que
 * recibió el inicio, nunca el civil del teléfono.
 */
const HORA = 3_600_000;
const INICIO_CIVIL = Date.parse('2026-12-07T08:00:00.000Z');

const SESION: SesionConObjetivos = SesionConObjetivosSchema.parse({
  sessionId: 'piernas-a',
  label: 'Piernas A',
  order: 1,
  instructions: null,
  prescriptions: [
    {
      prescriptionId: 'rx-a',
      order: 1,
      exerciseId: '6f1c1a4e-0000-4000-8000-0000000000e1',
      exerciseVersionId: '6f1c1a4e-0000-4000-8000-0000000000e2',
      exerciseName: 'Sentadilla goblet',
      image: null,
      sets: [],
      intensity: null,
      suggestedLoad: null,
      restSeconds: null,
      loadBasis: null,
      repetitionBasis: null,
      professionalParameters: [],
      note: null,
    },
  ],
});

/** El reloj desde el arranque de mentira: el monotónico y el civil avanzan cuando la prueba lo dice. */
function relojDePrueba(ancla = 'arranque-uno') {
  const r = { mono: 1_000_000, civil: INICIO_CIVIL, ancla };
  return {
    r,
    reloj: crearReloj({ base: 'ELAPSED_SINCE_BOOT', ancla: () => r.ancla, monotonico: () => r.mono, civil: () => r.civil }),
    avanzar(ms: number) {
      r.mono += ms;
      r.civil += ms;
    },
  };
}
type RelojDePrueba = ReturnType<typeof relojDePrueba>;

function plano(): AlmacenPlano & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return { datos, leer: async (k) => datos.get(k) ?? null, guardar: async (k, v) => void datos.set(k, v), borrar: async (k) => void datos.delete(k) };
}

/** Una API que no responde: lo del teléfono queda pendiente, como sin red. */
const SIN_RED = { ok: false as const, tipo: 'RED' as const };
const apiSinRed: ApiDelEntrenamiento = {
  consultarBorradorDeEjecucion: async () => SIN_RED,
  guardarBorradorDeEjecucion: async () => SIN_RED,
  registrarEventosDeTiempo: async () => SIN_RED,
  tiemposDelBorrador: async () => SIN_RED,
};

type Programada = { hacer: () => void; ms: number };

async function almacenAbierto(o: { datos: ReturnType<typeof plano>; reloj: RelojDePrueba; programadas?: Programada[]; horaDelServidor?: () => number | null }) {
  let n = 0;
  const almacen = crearAlmacenDeEntrenamiento({
    almacen: o.datos,
    api: apiSinRed,
    reloj: o.reloj.reloj,
    nuevoId: (p) => `${p}-${String(++n).padStart(6, '0')}`,
    programar: () => () => undefined,
    ...(o.horaDelServidor ? { horaDelServidor: o.horaDelServidor } : {}),
    ...(o.programadas
      ? {
          programarLaRevisionDelTope: (hacer: () => void, ms: number) => {
            o.programadas!.push({ hacer, ms });
            return () => undefined;
          },
        }
      : {}),
  });
  await almacen.abrirCuenta('cuenta-a', 'token-a');
  return almacen;
}

/** La sesión empezada en vivo, con su ejercicio activo. */
async function conLaSesionEmpezada(t: RelojDePrueba, datos = plano(), programadas?: Programada[]) {
  const almacen = await almacenAbierto({ datos, reloj: t, programadas });
  almacen.preparar({ draftId: 'borrador-1', occurrenceId: 'occ-1', fecha: '2026-12-07', modo: 'en-vivo', etiqueta: 'Piernas A', sesion: SESION });
  expect(almacen.accion('borrador-1', { tipo: 'iniciar', prescriptionId: 'rx-a' }).ok).toBe(true);
  return almacen;
}

const corridaDe = (almacen: Awaited<ReturnType<typeof almacenAbierto>>, draftId = 'borrador-1'): EventoDeTiempo[] => {
  const s = almacen.sesion(draftId)!;
  return [...s.corrida.registrados, ...s.corrida.pendientes].sort((a, b) => a.sequence - b.sequence);
};

describe('DL-230 · el tope de 12 horas en el teléfono', () => {
  test('una acción a las 12 horas no se marca: la sesión se cierra por el tope, sin afirmar cuándo terminó, y se avisa una vez', async () => {
    const t = relojDePrueba();
    const almacen = await conLaSesionEmpezada(t);
    t.avanzar(11 * HORA);
    expect(almacen.accion('borrador-1', { tipo: 'pausar' }).ok).toBe(true);
    expect(almacen.accion('borrador-1', { tipo: 'reanudar' }).ok).toBe(true);
    t.avanzar(HORA);
    expect(almacen.accion('borrador-1', { tipo: 'pausar' })).toEqual({ ok: false, motivo: 'TOPE_DE_LA_SESION' });
    const eventos = corridaDe(almacen);
    expect(eventos.map((e) => e.type)).toEqual(['SESSION_STARTED', 'EXERCISE_ACTIVATED', 'SESSION_PAUSED', 'SESSION_RESUMED', 'SESSION_FINISHED']);
    const cierre = eventos[eventos.length - 1]!;
    expect(esCierrePorTope(cierre)).toBe(true);
    expect(cierre.eventId.startsWith(`${PREFIJO_DEL_CIERRE_POR_TOPE}-`)).toBe(true);
    expect(cierre.at).toMatchObject({ monotonic: null, source: 'DECLARED' });
    // Nada se inventa: la sesión queda incompleta, sin un total ni un cero.
    expect(calcularTiempos(eventos, () => null)).toMatchObject({ state: 'LEFT_INCOMPLETE', finishedAt: null, session: { elapsed: { ms: null, quality: 'INCOMPLETE' } } });
    // Lo cerrado queda pendiente de mandar, como cualquier evento: sin red no se pierde.
    expect(almacen.sesion('borrador-1')!.corrida.pendientes.some(esCierrePorTope)).toBe(true);
    // Después del cierre no se marca nada más.
    expect(almacen.accion('borrador-1', { tipo: 'reanudar' }).ok).toBe(false);
    // El aviso, una vez.
    expect(almacen.cerradasPorElTopeSinAvisar().map((s) => s.draftId)).toEqual(['borrador-1']);
    almacen.marcarAvisoDelTope('borrador-1');
    expect(almacen.cerradasPorElTopeSinAvisar()).toEqual([]);
    expect(TEXTOS_DE_LA_SESION.cierrePorTope).toBe('Cerramos tu sesión de entrenamiento: una sesión dura como máximo 12 horas. Quedó guardado lo que registraste.');
  });

  test('con la app cerrada a las 12 horas: al abrirla, la cierra apenas lee lo guardado (mismo arranque o después de reiniciar)', async () => {
    for (const reinicio of [false, true]) {
      const t = relojDePrueba();
      const datos = plano();
      const antes = await conLaSesionEmpezada(t, datos);
      // La API confirmó el inicio un segundo después (su `receivedAt`).
      antes.fijarTiemposDelServidor('borrador-1', corridaDe(antes), INICIO_CIVIL + 1000);
      await antes.escrituras();
      // La app estuvo cerrada 13 horas. Si el teléfono se reinició, el ancla es otra: cuenta la hora del servidor desde
      // que recibió el inicio.
      t.avanzar(13 * HORA);
      if (reinicio) t.r.ancla = 'arranque-dos';
      const despues = await almacenAbierto({ datos, reloj: t, horaDelServidor: () => INICIO_CIVIL + 13 * HORA });
      const eventos = corridaDe(despues);
      expect(eventos.slice(0, 2).map((e) => e.type)).toEqual(['SESSION_STARTED', 'EXERCISE_ACTIVATED']);
      expect(esCierrePorTope(eventos[eventos.length - 1]!)).toBe(true);
      expect(despues.cerradasPorElTopeSinAvisar()).toHaveLength(1);
      // Lo cerrado queda guardado en el teléfono: si la app se vuelve a cerrar antes de verlo, el aviso sigue.
      await despues.escrituras();
      const otraVez = await almacenAbierto({ datos, reloj: t });
      expect(otraVez.cerradasPorElTopeSinAvisar()).toHaveLength(1);
      expect(corridaDe(otraVez).filter(esCierrePorTope)).toHaveLength(1);
    }
  });

  test('revisión del PR 378: después de reiniciar, el reloj civil adelantado no la cierra antes de tiempo; la hora del servidor sí, a las 12 horas', async () => {
    const t = relojDePrueba();
    const datos = plano();
    const antes = await conLaSesionEmpezada(t, datos);
    antes.fijarTiemposDelServidor('borrador-1', corridaDe(antes), INICIO_CIVIL + 1000);
    await antes.escrituras();
    // Pasaron 2 horas de verdad; el teléfono se reinició y su reloj civil quedó 11 horas adelantado.
    t.avanzar(2 * HORA);
    t.r.ancla = 'arranque-dos';
    t.r.civil += 11 * HORA;
    let horaDelServidor: number | null = null;
    const despues = await almacenAbierto({ datos, reloj: t, horaDelServidor: () => horaDelServidor });
    // Sin la hora del servidor todavía, no se afirma nada; con ella, van 2 horas: no se cierra.
    expect(despues.cerradasPorElTopeSinAvisar()).toEqual([]);
    horaDelServidor = INICIO_CIVIL + 2 * HORA;
    expect(despues.revisarElTope()).toEqual([]);
    expect(despues.accion('borrador-1', { tipo: 'pausar' }).ok).toBe(true);
    // A las 12 horas desde que la API recibió el inicio, sí.
    horaDelServidor = INICIO_CIVIL + 1000 + 12 * HORA;
    expect(despues.revisarElTope()).toEqual(['borrador-1']);
    const eventos = corridaDe(despues);
    expect(esCierrePorTope(eventos[eventos.length - 1]!)).toBe(true);
  });

  test('antes de las 12 horas no se cierra nada, y con la app abierta se revisa a lo sumo cada minuto', async () => {
    const t = relojDePrueba();
    const programadas: Programada[] = [];
    const almacen = await conLaSesionEmpezada(t, plano(), programadas);
    expect(programadas.length).toBeGreaterThan(0);
    expect(programadas[programadas.length - 1]!.ms).toBeLessThanOrEqual(60_000);
    t.avanzar(11 * HORA + 59 * 60_000);
    programadas[programadas.length - 1]!.hacer();
    expect(almacen.cerradasPorElTopeSinAvisar()).toEqual([]);
    expect(almacen.revisarElTope()).toEqual([]);
    t.avanzar(60_000);
    programadas[programadas.length - 1]!.hacer();
    expect(almacen.cerradasPorElTopeSinAvisar().map((s) => s.draftId)).toEqual(['borrador-1']);
  });

  test('revisión del PR 378: el teléfono aplica la misma regla que la API a lo que llega 12 h después de recibido el inicio', async () => {
    const t = relojDePrueba();
    let horaDelServidor: number | null = null;
    const almacen = await almacenAbierto({ datos: plano(), reloj: t, horaDelServidor: () => horaDelServidor });
    almacen.preparar({ draftId: 'borrador-1', occurrenceId: 'occ-1', fecha: '2026-12-07', modo: 'en-vivo', etiqueta: 'Piernas A', sesion: SESION });
    expect(almacen.accion('borrador-1', { tipo: 'iniciar', prescriptionId: 'rx-a' }).ok).toBe(true);
    const registrados = corridaDe(almacen);
    // El teléfono se reinició (otra ancla) y, sin saber todavía la hora del servidor, marcó una pausa: queda pendiente.
    t.avanzar(HORA);
    t.r.ancla = 'arranque-dos';
    expect(almacen.accion('borrador-1', { tipo: 'pausar' }).ok).toBe(true);
    // La API dice que el inicio le llegó hace 13 horas: esa pausa no prueba que fue antes del tope, como en la API.
    horaDelServidor = INICIO_CIVIL + 13 * HORA;
    almacen.fijarTiemposDelServidor('borrador-1', registrados, INICIO_CIVIL);
    expect(almacen.sesion('borrador-1')!.problema).toEqual({ tipo: 'conflicto', de: 'tiempos', motivo: 'SESSION_FINISHED' });
  });

  test('si otro dispositivo la cerró por el tope, también se avisa acá', async () => {
    const t = relojDePrueba();
    const almacen = await conLaSesionEmpezada(t);
    const propios = corridaDe(almacen);
    const delServidor: EventoDeTiempo[] = [
      ...propios,
      { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', eventId: `${PREFIJO_DEL_CIERRE_POR_TOPE}-del-servidor`, runId: propios[0]!.runId, sequence: propios.length + 1, compoundActionId: null, at: { civil: new Date(INICIO_CIVIL + 13 * HORA).toISOString(), monotonic: null, source: 'DECLARED' } },
    ];
    almacen.fijarTiemposDelServidor('borrador-1', delServidor);
    expect(almacen.cerradasPorElTopeSinAvisar().map((s) => s.draftId)).toEqual(['borrador-1']);
    // «Dejarla incompleta» a mano no es un cierre por el tope: no avisa.
    const otra = await conLaSesionEmpezada(relojDePrueba());
    expect(otra.accion('borrador-1', { tipo: 'dejar-incompleta' }).ok).toBe(true);
    expect(otra.cerradasPorElTopeSinAvisar()).toEqual([]);
  });
});
