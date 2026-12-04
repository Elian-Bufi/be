/**
 * La lógica pura del registro diario en la APK (`registro-diario-en-el-telefono.ts`; DL-209): las tres celdas de un día
 * (un faltante dice «Cargar», no 0), la línea de quién lo ve, el cuerpo de API-DIA-02 que cambia un solo dato y qué se
 * hace después de guardar. Los datos de ejemplo pasan por el esquema de API-DIA-01: son respuestas que la API podría dar.
 *
 * Uso: cd apps/mobile && npx jest src/registro-diario-en-el-telefono.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { COPY_REGISTRO_DIARIO as C, leerDato, MiRegistroDiarioResponseSchema } from '@be/domain';
import {
  cambioDeLaNota,
  celdasDelDia,
  COLOR_DEL_DATO,
  contadorDeLaNota,
  cuerpoDelDato,
  cuerpoParaBorrarLaNota,
  despuesDeGuardar,
  diaDe,
  diasConNota,
  LARGO_DE_LA_NOTA,
  lineaDeQuienLaVe,
  lineaDeQuienLoVe,
  nocheDelDia,
  notaDelDia,
  PISTA_DEL_DATO,
  pistaDelInicioDelSueno,
  sumarAlSueno,
  suenoParaEmpezar,
  suenoParaLeer,
  tiraDelDato,
} from './registro-diario-en-el-telefono';

const lectura = MiRegistroDiarioResponseSchema.parse({
  data: {
    today: '2026-12-02',
    days: [{ date: '2026-12-02', version: 'v2', steps: 8432, weightKg: null, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: '2026-12-02T11:00:00.000Z' }],
    sharing: { status: 'NOT_GIVEN', receivingProfessionals: 0 },
  },
}).data;

describe('DL-209 · la tarjeta «Hoy» y «Tus últimos 14 días»', () => {
  test('las tres celdas, en orden; lo que falta dice «Cargar» y no es un cero', () => {
    const hoy = diaDe(lectura, '2026-12-02');
    expect(celdasDelDia(hoy).map((c) => [c.nombre, c.texto])).toEqual([
      [C.pasos, '8.432'],
      [C.peso, null],
      [C.sueno, '7 h 30 min'],
    ]);
    expect(celdasDelDia(hoy)[1]!.paraLeer).toBe('Peso: sin dato. Tocá para cargarlo.');
    expect(celdasDelDia(diaDe(lectura, '2026-12-01')).every((c) => c.texto === null)).toBe(true);
  });

  test('quién lo ve: con la autorización activa y alguien que la recibe, los profesionales con los que comparte', () => {
    expect(lineaDeQuienLoVe(lectura.sharing)).toBe(C.quienLoVe);
    expect(lineaDeQuienLoVe({ status: 'ACTIVE', receivingProfessionals: 2 })).toBe(C.quienLoVeCompartido);
    expect(lineaDeQuienLoVe({ status: 'ACTIVE', receivingProfessionals: 0 })).toBe(C.quienLoVe);
    expect(lineaDeQuienLoVe({ status: 'WITHDRAWN', receivingProfessionals: 0 })).toBe(C.quienLoVe);
  });

  test('cargar el peso no toca los pasos ni el sueño, y lleva la versión vista', () => {
    expect(cuerpoDelDato(diaDe(lectura, '2026-12-02'), 'peso', 72.4)).toEqual({ expectedVersion: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5 });
    expect(cuerpoDelDato(null, 'pasos', 100)).toEqual({ expectedVersion: null, steps: 100, weightKg: null, sleepHours: null });
  });

  test('después de guardar: un 409 vuelve a leer y lo dice una vez; sin el A3, lo dice; otro fallo se queda en el campo', () => {
    expect(despuesDeGuardar({ ok: true, datos: null })).toEqual({ tipo: 'guardado' });
    expect(despuesDeGuardar({ ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] })).toEqual({ tipo: 'releer', texto: C.cambioEnOtroLado });
    expect(despuesDeGuardar({ ok: false, tipo: 'API', status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] })).toEqual({ tipo: 'sin-a3', texto: C.necesitaA3 });
    expect(despuesDeGuardar({ ok: false, tipo: 'RED' })).toEqual({ tipo: 'error', texto: C.noSeGuardo });
  });
});

/** Una semana con huecos, del jueves 26 de noviembre al miércoles 2 de diciembre, y un día viejo con sueño. */
const semana = MiRegistroDiarioResponseSchema.parse({
  data: {
    today: '2026-12-02',
    days: [
      { date: '2026-11-20', version: 'v1', steps: null, weightKg: null, sleepHours: 6.5, provenance: 'SELF_REPORTED', recordedAt: '2026-11-20T11:00:00.000Z' },
      { date: '2026-11-26', version: 'v1', steps: 6570, weightKg: 64.6, sleepHours: 7.25, provenance: 'SELF_REPORTED', recordedAt: '2026-11-26T11:00:00.000Z' },
      { date: '2026-11-27', version: 'v1', steps: 9450, weightKg: null, sleepHours: 7, provenance: 'SELF_REPORTED', recordedAt: '2026-11-27T11:00:00.000Z' },
      { date: '2026-11-28', version: 'v1', steps: 0, weightKg: 64.9, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: '2026-11-28T11:00:00.000Z' },
      { date: '2026-11-30', version: 'v1', steps: 7980, weightKg: null, sleepHours: null, provenance: 'SELF_REPORTED', recordedAt: '2026-11-30T11:00:00.000Z' },
      { date: '2026-12-01', version: 'v1', steps: null, weightKg: 64.7, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: '2026-12-01T11:00:00.000Z' },
      { date: '2026-12-02', version: 'v1', steps: 6240, weightKg: null, sleepHours: 7.25, provenance: 'SELF_REPORTED', recordedAt: '2026-12-02T11:00:00.000Z' },
    ],
    sharing: { status: 'NOT_GIVEN', receivingProfessionals: 0 },
  },
}).data;

describe('«Tu día» · la tira de 7 días, con huecos', () => {
  test('siete días, del jueves 26 a hoy; el día sin dato es un hueco (null), nunca un cero, y un cero cargado es un cero', () => {
    const pasos = tiraDelDato(semana.today, semana.days, 'pasos');
    expect(pasos.dias.map((d) => d.fecha)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(pasos.dias.map((d) => d.valor)).toEqual([6570, 9450, 0, null, 7980, null, 6240]);
    // El domingo 29 no tiene ninguna versión y el martes 1 no tiene pasos: dos huecos, sin alto.
    expect(pasos.dias[3]!.altura).toBeNull();
    expect(pasos.dias[5]!.altura).toBeNull();
    // El sábado 28 tiene 0 pasos cargados: es un dato, con alto 0.
    expect(pasos.dias[2]!.altura).toBe(0);
    // Las barras, desde cero: la más alta, la del viernes 27.
    expect(pasos.forma).toBe('barra');
    expect(pasos.dias[1]!.altura).toBe(1);
    expect(pasos.dias[0]!.altura).toBeCloseTo(6570 / 9450, 10);
  });

  test('TalkBack: cada día con su texto («Pasos, martes 1: sin dato»), y la tira entera los dice en orden', () => {
    const pasos = tiraDelDato(semana.today, semana.days, 'pasos');
    expect(pasos.dias[5]!.paraLeer).toBe('Pasos, martes 1: sin dato');
    expect(pasos.dias[2]!.paraLeer).toBe('Pasos, sábado 28: 0');
    expect(pasos.dias[6]!.paraLeer).toBe('Pasos, miércoles 2: 6.240');
    expect(pasos.paraLeer.split('. ')).toEqual(pasos.dias.map((d) => d.paraLeer));
    expect(tiraDelDato(semana.today, semana.days, 'sueno').dias[4]!.paraLeer).toBe('Sueño, lunes 30: sin dato');
    expect(tiraDelDato(semana.today, semana.days, 'peso').dias[0]!.paraLeer).toBe('Peso, jueves 26: 64,6 kg');
  });

  test('el peso va en puntos entre el menor y el mayor de la semana; sin ningún dato, siete huecos', () => {
    const peso = tiraDelDato(semana.today, semana.days, 'peso');
    expect(peso.forma).toBe('punto');
    expect(peso.dias.map((d) => d.valor)).toEqual([64.6, null, 64.9, null, null, 64.7, null]);
    expect(peso.dias[0]!.altura).toBe(0);
    expect(peso.dias[2]!.altura).toBe(1);
    const vacia = tiraDelDato('2026-12-02', [], 'pasos');
    expect(vacia.dias).toHaveLength(7);
    expect(vacia.dias.every((d) => d.valor === null && d.altura === null)).toBe(true);
  });

  test('cada dato con el color de su métrica en el website: pasos, sueño y peso', () => {
    expect(COLOR_DEL_DATO).toEqual({ pasos: 'metrica1', sueno: 'metrica2', peso: 'metrica3' });
  });
});

describe('«Tu día» · el sueño de a 15 minutos y el nombre de la noche', () => {
  test('− y + suman o restan un cuarto de hora, entre 0 y 24 horas', () => {
    expect(sumarAlSueno(7.25, 1)).toBe(7.5);
    expect(sumarAlSueno(7.25, -1)).toBe(7);
    expect(sumarAlSueno(0, -1)).toBe(0);
    expect(sumarAlSueno(24, 1)).toBe(24);
    expect(sumarAlSueno(23.75, 1)).toBe(24);
    // Cuatro toques son una hora, sin errores de coma flotante.
    let horas = 6.75;
    for (let i = 0; i < 4; i++) horas = sumarAlSueno(horas, 1);
    expect(horas).toBe(7.75);
  });

  test('la noche de un día es la anterior: «del martes 1 al miércoles 2»; si cambia el mes, con los meses', () => {
    expect(nocheDelDia('2026-12-02')).toBe('del martes 1 al miércoles 2');
    expect(nocheDelDia('2026-12-01')).toBe('del lunes 30 de noviembre al martes 1 de diciembre');
    expect(nocheDelDia('2027-01-01')).toBe('del jueves 31 de diciembre al viernes 1 de enero');
  });

  test('empieza en lo cargado para esa noche; si no, en la última noche cargada; si nunca cargó, no propone ningún número', () => {
    expect(suenoParaEmpezar('2026-12-02', semana.days)).toEqual({ origen: 'ESE_DIA', horas: 7.25 });
    // El domingo 29 no tiene nada: arranca en la última cargada, la del miércoles 2.
    expect(suenoParaEmpezar('2026-11-29', semana.days)).toEqual({ origen: 'ULTIMA', horas: 7.25 });
    expect(suenoParaEmpezar('2026-12-02', [])).toEqual({ origen: 'NINGUNO', horas: null });
    expect(pistaDelInicioDelSueno({ origen: 'ULTIMA', horas: 7.5 })).toBe('Empieza en tu última noche cargada (7 h 30 min). De a 15 minutos.');
    expect(pistaDelInicioDelSueno({ origen: 'NINGUNO', horas: null })).toBeNull();
  });

  test('el lector dice las horas con palabras', () => {
    expect(suenoParaLeer(7.25)).toBe('7 horas 15 minutos');
    expect(suenoParaLeer(1)).toBe('1 hora');
    expect(suenoParaLeer(0.75)).toBe('45 minutos');
    expect(suenoParaLeer(8)).toBe('8 horas');
  });
});

describe('DL-225 · la nota para tu profesional', () => {
  const conNota = MiRegistroDiarioResponseSchema.parse({
    data: {
      today: '2026-12-04',
      days: [
        { date: '2026-12-04', version: 'v3', steps: 8000, weightKg: null, sleepHours: 7, note: 'Hoy me dolió la rodilla.', provenance: 'SELF_REPORTED', recordedAt: '2026-12-04T11:00:00.000Z' },
        { date: '2026-12-03', version: 'v1', steps: 5000, weightKg: null, sleepHours: null, note: null, provenance: 'SELF_REPORTED', recordedAt: '2026-12-03T11:00:00.000Z' },
        // Una API que todavía no la manda: sin la clave.
        { date: '2026-12-02', version: 'v1', steps: 4000, weightKg: null, sleepHours: null, provenance: 'SELF_REPORTED', recordedAt: '2026-12-02T11:00:00.000Z' },
        { date: '2026-12-01', version: 'v1', steps: null, weightKg: null, sleepHours: null, note: 'Viajo el finde.', provenance: 'SELF_REPORTED', recordedAt: '2026-12-01T11:00:00.000Z' },
      ],
      sharing: { status: 'ACTIVE', receivingProfessionals: 1 },
    },
  }).data;
  const hoy = diaDe(conNota, '2026-12-04');

  test('la nota del día, o null (sin nota, o sin la clave); los días con nota se marcan', () => {
    expect(notaDelDia(hoy)).toBe('Hoy me dolió la rodilla.');
    expect(notaDelDia(diaDe(conNota, '2026-12-03'))).toBeNull();
    expect(notaDelDia(diaDe(conNota, '2026-12-02'))).toBeNull();
    expect(notaDelDia(null)).toBeNull();
    expect([...diasConNota(conNota.days)].sort()).toEqual(['2026-12-01', '2026-12-04']);
  });

  test('guardar manda los tres datos que se vieron, la versión y la nota limpia; lo mismo no manda nada; vaciarla la borra con null (mutación: mandar "" o perder los pasos)', () => {
    expect(cambioDeLaNota(hoy, '  Hoy me dolió la rodilla.\n')).toEqual({ tipo: 'igual' });
    expect(cambioDeLaNota(null, '   ')).toEqual({ tipo: 'igual' });
    expect(cambioDeLaNota(hoy, 'Mejor hoy.')).toEqual({ tipo: 'guardar', cuerpo: { expectedVersion: 'v3', steps: 8000, weightKg: null, sleepHours: 7, note: 'Mejor hoy.' } });
    expect(cambioDeLaNota(hoy, '')).toEqual({ tipo: 'guardar', cuerpo: { expectedVersion: 'v3', steps: 8000, weightKg: null, sleepHours: 7, note: null } });
    expect(cambioDeLaNota(null, 'Primera')).toEqual({ tipo: 'guardar', cuerpo: { expectedVersion: null, steps: null, weightKg: null, sleepHours: null, note: 'Primera' } });
    expect(cuerpoParaBorrarLaNota(hoy)).toEqual({ expectedVersion: 'v3', steps: 8000, weightKg: null, sleepHours: 7, note: null });
    // Guardar un dato no manda la nota: la API no la toca.
    expect(cuerpoDelDato(hoy, 'pasos', 9000)).not.toHaveProperty('note');
  });

  test('el contador, el largo del campo y quién la ve, con la misma regla que los otros datos', () => {
    expect(LARGO_DE_LA_NOTA).toBe(500);
    expect(contadorDeLaNota('')).toBe('0 de 500');
    expect(contadorDeLaNota('Hola')).toBe('4 de 500');
    expect(lineaDeQuienLaVe(conNota.sharing)).toBe(C.notaQuienLaVeCompartido);
    expect(lineaDeQuienLaVe({ status: 'ACTIVE', receivingProfessionals: 0 })).toBe(C.notaQuienLaVe);
    expect(lineaDeQuienLaVe({ status: 'NOT_GIVEN', receivingProfessionals: 0 })).toBe(C.notaQuienLaVe);
    expect(C.notaParaLeer(null)).toBe('Nota para tu profesional: sin nota. Tocá para escribirla.');
  });
});

describe('«Tu día» · el peso con coma o punto', () => {
  test('64,8 y 64.8 son el mismo peso; la pista lo dice', () => {
    expect(leerDato('peso', '64,8')).toEqual({ ok: true, valor: 64.8 });
    expect(leerDato('peso', '64.8')).toEqual({ ok: true, valor: 64.8 });
    expect(leerDato('peso', ' 72,45 ')).toEqual({ ok: true, valor: 72.45 });
    expect(leerDato('peso', '64,8,1').ok).toBe(false);
    expect(PISTA_DEL_DATO.peso).toContain('Con coma o punto');
  });
});
