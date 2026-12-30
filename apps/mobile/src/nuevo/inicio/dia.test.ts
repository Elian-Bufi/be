import { describe, expect, test } from '@jest/globals';
import type { RegistroDeComida } from '@be/domain';
import {
  articuloDe,
  conSuRegistro,
  diasConLaComida,
  centroDeHoy,
  centroDeOtroDia,
  CLAVE_DE_LA_SESION,
  claveDeLaComida,
  claveDelRegistro,
  cualDia,
  diasEntre,
  enElOrdenDelDia,
  enHora,
  esParaDespues,
  fraseDeHoy,
  fraseDeOtroDia,
  HORA_DE_DESCANSO,
  horaDeArribaDe,
  horaEscritaDe,
  horaDecimal,
  horaDelMedio,
  horaDeReparto,
  horaHabitualDeEntrenar,
  horasHabituales,
  huecoMasGrande,
  instanteDe,
  paraLeerElDia,
  paraLeerLaParada,
  paradasDeHoy,
  paradasDeOtroDia,
  sinAdornos,
  sumarDias,
  ultimosSieteDias,
  vecinas,
  type ComidaDelPlan,
  type HoraHabitual,
  type ParadaDeComida,
  type SesionDelDia,
  laQueSeHizoHoy,
} from './dia';

/** La hora de un instante en Buenos Aires (UTC−3, sin cambio de horario): lo que en la app hace `formato.ts`. */
const horaDe = (iso: string): number => {
  const d = new Date(Date.parse(iso) - 3 * 3_600_000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
};
/** Un instante de Buenos Aires: `a('2026-12-25', '13:10')`. */
const a = (fecha: string, hora: string): string => new Date(Date.parse(`${fecha}T${hora}:00Z`) + 3 * 3_600_000).toISOString();

const comida = (mealId: string, label: string, order: number, recordId: string | null = null): ComidaDelPlan => ({ mealId, label, order, options: [], recordId }) as ComidaDelPlan;

let cuenta = 0;
function registro(parcial: { fecha: string; hora: string; comida?: { mealId: string; label: string } | null; deshecho?: boolean; recordId?: string; descripcion?: string; opcion?: string; tipoDeDia?: string }): RegistroDeComida {
  cuenta += 1;
  return {
    recordId: parcial.recordId ?? `r${cuenta}`,
    version: 'v1',
    kind: parcial.opcion ? 'PLAN_OPTION' : 'DIFFERENT',
    planId: 'plan',
    localDate: parcial.fecha,
    timeZone: 'America/Argentina/Buenos_Aires',
    occurredAt: a(parcial.fecha, parcial.hora),
    recordedAt: a(parcial.fecha, parcial.hora),
    dayTypeId: parcial.tipoDeDia ?? 'dia',
    meal: parcial.comida === undefined ? null : parcial.comida,
    option: parcial.opcion ? { label: parcial.opcion } : null,
    consumption: null,
    consumed: null,
    observation: null,
    description: parcial.descripcion ?? null,
    approximateQuantity: null,
    evidence: [],
    annulment: parcial.deshecho ? { annulledAt: a(parcial.fecha, parcial.hora), reason: null } : null,
  } as unknown as RegistroDeComida;
}

const DESAYUNO = comida('m1', 'Desayuno', 1);
const ALMUERZO = comida('m2', 'Almuerzo', 2);
const MERIENDA = comida('m3', 'Merienda', 3);
const CENA = comida('m4', 'Cena', 4);
const PLAN = [DESAYUNO, ALMUERZO, MERIENDA, CENA];
const HOY = '2026-12-25';

const HABITUALES: ReadonlyMap<string, HoraHabitual> = new Map([
  ['desayuno', { hora: 7.75, veces: 10 }],
  ['almuerzo', { hora: 13.15, veces: 11 }],
  ['merienda', { hora: 17.3, veces: 9 }],
  ['cena', { hora: 21, veces: 11 }],
]);

const SESION: SesionDelDia = { estado: 'por-hacer', etiqueta: 'Inferior A', hora: null, habitual: null, hechas: 0 };

const comidaDe = (paradas: ReturnType<typeof paradasDeHoy>, mealId: string): ParadaDeComida => paradas.find((p): p is ParadaDeComida => p.tipo === 'comida' && p.comida.mealId === mealId) as ParadaDeComida;

describe('las horas', () => {
  test('una hora escrita pasa a decimales y vuelve', () => {
    expect(horaDecimal('13:15')).toBeCloseTo(13.25);
    expect(horaDecimal('07:05')).toBeCloseTo(7 + 5 / 60);
    expect(horaDecimal('no es una hora')).toBe(0);
    expect(enHora(13.25)).toBe('13:15');
    expect(enHora(7.0833)).toBe('07:05');
    expect(enHora(0)).toBe('00:00');
  });

  test('una hora nunca se escribe 24:00 ni 13:60', () => {
    expect(enHora(23.9999)).toBe('00:00');
    expect(enHora(12.9999)).toBe('13:00');
    expect(enHora(24.5)).toBe('00:30');
    expect(enHora(-0.5)).toBe('23:30');
  });

  test('los nombres se comparan sin mayúsculas, tildes ni espacios de más', () => {
    expect(sinAdornos('  Colación  de la  Mañana ')).toBe('colacion de la manana');
    expect(sinAdornos('CENA')).toBe(sinAdornos('cena'));
  });

  test('la mediana no se va con un día raro', () => {
    expect(horaDelMedio([13, 13.25, 13.5, 18])).toBeCloseTo(13.375);
    expect(horaDelMedio([7, 8, 9])).toBe(8);
    expect(horaDelMedio([])).toBeNull();
  });

  test('una cena pasada la medianoche sigue siendo de la noche', () => {
    // 23:30, 00:30 y 23:00: la del medio es 23:30, no las 12 del mediodía.
    expect(horaDelMedio([23.5, 0.5, 23])).toBeCloseTo(23.5);
    // Si la mayoría es de madrugada, la mediana da la vuelta y queda de madrugada.
    expect(horaDelMedio([0.5, 1, 23.5])).toBeCloseTo(0.5);
  });
});

describe('la hora habitual de cada comida', () => {
  test('sale de lo que la persona registró, por el nombre de la comida', () => {
    // Cada tipo de día tiene sus propias comidas, con otro identificador y el mismo nombre: cuentan juntas.
    const registros = [
      registro({ fecha: '2026-12-22', hora: '13:00', comida: { mealId: 'a', label: 'Almuerzo' } }),
      registro({ fecha: '2026-12-23', hora: '13:20', comida: { mealId: 'b', label: 'ALMUERZO' } }),
      registro({ fecha: '2026-12-24', hora: '14:00', comida: { mealId: 'a', label: 'almuerzo ' } }),
    ];
    const h = horasHabituales(registros, horaDe);
    expect(h.get('almuerzo')?.veces).toBe(3);
    expect(h.get('almuerzo')?.hora).toBeCloseTo(13 + 20 / 60);
  });

  test('con pocos registros no hay hora habitual: sería adivinar', () => {
    const registros = [registro({ fecha: '2026-12-23', hora: '13:20', comida: { mealId: 'b', label: 'Almuerzo' } }), registro({ fecha: '2026-12-24', hora: '14:00', comida: { mealId: 'a', label: 'Almuerzo' } })];
    expect(horasHabituales(registros, horaDe).has('almuerzo')).toBe(false);
    expect(horasHabituales(registros, horaDe, 2).has('almuerzo')).toBe(true);
  });

  test('lo deshecho y lo que no quedó en una comida no cuentan', () => {
    const registros = [
      registro({ fecha: '2026-12-21', hora: '13:00', comida: { mealId: 'a', label: 'Almuerzo' } }),
      registro({ fecha: '2026-12-22', hora: '13:00', comida: { mealId: 'a', label: 'Almuerzo' } }),
      registro({ fecha: '2026-12-23', hora: '20:00', comida: { mealId: 'a', label: 'Almuerzo' }, deshecho: true }),
      registro({ fecha: '2026-12-24', hora: '16:00', comida: null }),
    ];
    expect(horasHabituales(registros, horaDe).size).toBe(0);
  });

  test('la de entrenar sale de las sesiones realizadas', () => {
    const sesiones = [
      { occurredAt: a('2026-12-20', '19:00'), realizada: true },
      { occurredAt: a('2026-12-22', '19:30'), realizada: true },
      { occurredAt: a('2026-12-23', '08:00'), realizada: false },
      { occurredAt: a('2026-12-24', '20:00'), realizada: true },
    ];
    expect(horaHabitualDeEntrenar(sesiones, horaDe)).toBeCloseTo(19.5);
    expect(horaHabitualDeEntrenar(sesiones.slice(0, 2), horaDe)).toBeNull();
  });
});

describe('los días que ya tienen la comida', () => {
  const plan = [{ label: 'Almuerzo' }, { label: 'Cena' }];
  const cena = { mealId: 'c1', label: 'Cena' };

  test('por la comida del plan o por su nombre, si el nombre es de una sola', () => {
    const registros = [
      registro({ fecha: '2026-12-23', hora: '21:00', comida: { mealId: 'c1', label: 'Cena' } }),
      registro({ fecha: '2026-12-22', hora: '21:10', comida: { mealId: 'descanso', label: 'cena ' } }),
      registro({ fecha: '2026-12-21', hora: '13:10', comida: { mealId: 'a1', label: 'Almuerzo' } }),
    ];
    expect(diasConLaComida(registros, cena, plan)).toEqual(['2026-12-23', '2026-12-22']);
  });

  test('con dos comidas del mismo nombre, solo la misma comida', () => {
    const registros = [registro({ fecha: '2026-12-23', hora: '10:00', comida: { mealId: 'k1', label: 'Colación' } })];
    const dos = [{ label: 'Colación' }, { label: 'Colación' }];
    expect(diasConLaComida(registros, { mealId: 'k2', label: 'Colación' }, dos)).toEqual([]);
    expect(diasConLaComida(registros, { mealId: 'k1', label: 'Colación' }, dos)).toEqual(['2026-12-23']);
  });

  test('lo deshecho no cuenta, y cada día aparece una vez', () => {
    const r = registro({ fecha: '2026-12-23', hora: '21:00', comida: { mealId: 'c1', label: 'Cena' } });
    expect(diasConLaComida([{ ...r, annulment: { annulledAt: 'x', reason: null } }], cena, plan)).toEqual([]);
    expect(diasConLaComida([r, r], cena, plan)).toEqual(['2026-12-23']);
  });
});

describe('dónde va lo que no tiene hora', () => {
  test('las comidas sin hora habitual se reparten en el día, en el orden del plan', () => {
    expect([0, 1, 2, 3].map((i) => horaDeReparto(i, 4))).toEqual([8, 8 + 13 / 3, 8 + 26 / 3, 21]);
    expect(horaDeReparto(0, 1)).toBe(13);
    const horas = [0, 1, 2, 3, 4, 5].map((i) => horaDeReparto(i, 6));
    expect([...horas].sort((x, y) => x - y)).toEqual(horas);
  });

  test('la sesión sin hora va en el hueco más grande de lo que queda del día', () => {
    // Con platos a las 7:45, 13:10, 17:20 y 21:00 y siendo las 10: el hueco más grande es entre el desayuno y el almuerzo.
    const h = huecoMasGrande([7.75, 13.15, 17.3, 21], 10);
    expect(h).toBeGreaterThanOrEqual(11);
    // Nunca antes de dentro de una hora, ni fuera de las 8 a las 22.
    expect(huecoMasGrande([7.75, 13.15, 17.3, 21], 16)).toBeGreaterThanOrEqual(17);
    expect(huecoMasGrande([], 3)).toBe(8);
    expect(huecoMasGrande([9], 23)).toBe(19);
    for (const ahora of [0, 6.3, 11.9, 18.2, 21.5]) {
      const x = huecoMasGrande([7.75, 13.15, 17.3, 21], ahora);
      expect(x).toBeGreaterThanOrEqual(8);
      expect(x).toBeLessThanOrEqual(22);
    }
  });
});

describe('las paradas de hoy', () => {
  test('sin nada registrado, cada comida va a su hora habitual y sigue la primera del plan', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: null });
    expect(paradas.map((p) => p.clave)).toEqual(PLAN.map((c) => claveDeLaComida(c.mealId)));
    expect(comidaDe(paradas, 'm1')).toMatchObject({ estado: 'la-que-sigue', hora: 7.75, origen: 'habitual' });
    expect(comidaDe(paradas, 'm2')).toMatchObject({ estado: 'por-venir', hora: 13.15, origen: 'habitual' });
    // El centro es la que sigue en el plan, no la que está más cerca en el reloj (AV2-D1, paso 1).
    expect(centroDeHoy(paradas, null, PLAN, [])).toBe(claveDeLaComida('m1'));
  });

  test('la que sigue, si es la de esta hora, va en la hora de ahora', () => {
    const registros = [registro({ fecha: HOY, hora: '07:50', comida: { mealId: 'm1', label: 'Desayuno' } })];
    const paradas = paradasDeHoy({ comidas: PLAN, registros, habituales: HABITUALES, ahora: 13.5, horaDe, sesion: null });
    expect(comidaDe(paradas, 'm1')).toMatchObject({ estado: 'registrada', origen: 'registro' });
    expect(comidaDe(paradas, 'm1').hora).toBeCloseTo(7 + 50 / 60);
    expect(comidaDe(paradas, 'm2')).toMatchObject({ estado: 'la-que-sigue', hora: 13.5, origen: 'ahora' });
    // Las otras no se mueven aunque estén cerca: solo la que sigue toma la hora de ahora.
    expect(comidaDe(paradas, 'm3')).toMatchObject({ hora: 17.3, origen: 'habitual' });
  });

  test('si la que sigue no es de esta hora, queda en su hora habitual', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 13.5, horaDe, sesion: null });
    expect(comidaDe(paradas, 'm1')).toMatchObject({ estado: 'la-que-sigue', hora: 7.75, origen: 'habitual' });
  });

  test('sin hora habitual, la comida va repartida y sin hora', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: new Map(), ahora: 10, horaDe, sesion: null });
    expect(paradas.map((p) => p.origen)).toEqual(['sin-hora', 'sin-hora', 'sin-hora', 'sin-hora']);
    expect(paradas.map((p) => p.hora)).toEqual([0, 1, 2, 3].map((i) => horaDeReparto(i, 4)));
    expect(comidaDe(paradas, 'm1').habitual).toBeNull();
  });

  test('lo registrado fuera del plan tiene su parada, y lo deshecho no', () => {
    const suelto = registro({ fecha: HOY, hora: '16:10', comida: null, descripcion: 'Helado', recordId: 'suelto' });
    const deshecho = registro({ fecha: HOY, hora: '09:00', comida: null, deshecho: true, recordId: 'deshecho' });
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [suelto, deshecho], habituales: HABITUALES, ahora: 17, horaDe, sesion: null });
    expect(paradas.map((p) => p.clave)).toContain(claveDelRegistro('suelto'));
    expect(paradas.map((p) => p.clave)).not.toContain(claveDelRegistro('deshecho'));
    expect(paradas).toHaveLength(5);
  });

  test('un registro de una comida del plan no aparece dos veces', () => {
    const registros = [registro({ fecha: HOY, hora: '13:10', comida: { mealId: 'm2', label: 'Almuerzo' }, recordId: 'ra' })];
    const paradas = paradasDeHoy({ comidas: PLAN, registros, habituales: HABITUALES, ahora: 14, horaDe, sesion: null });
    expect(paradas).toHaveLength(4);
    expect(comidaDe(paradas, 'm2').registro?.recordId).toBe('ra');
    // Lo anterior sin registrar queda neutro, y sigue la que viene después de la última registrada.
    expect(comidaDe(paradas, 'm1').estado).toBe('sin-registrar');
    expect(comidaDe(paradas, 'm3').estado).toBe('la-que-sigue');
  });

  test('la sesión: hecha va a su hora; en curso, en ahora; por hacer, en su hora habitual o en el hueco', () => {
    const base = { comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe };
    const de = (sesion: SesionDelDia) => paradasDeHoy({ ...base, sesion }).find((p) => p.clave === CLAVE_DE_LA_SESION);
    expect(de({ ...SESION, estado: 'hecha', hora: 8.5, hechas: 1 })).toMatchObject({ hora: 8.5, origen: 'registro' });
    expect(de({ ...SESION, estado: 'en-curso' })).toMatchObject({ hora: 10, origen: 'ahora' });
    expect(de({ ...SESION, habitual: 19.5 })).toMatchObject({ hora: 19.5, origen: 'habitual' });
    expect(de(SESION)).toMatchObject({ origen: 'sin-hora' });
    expect(de(SESION)?.hora).toBe(huecoMasGrande([7.75, 13.15, 17.3, 21], 10));
    expect(paradasDeHoy({ ...base, sesion: null }).some((p) => p.tipo === 'sesion')).toBe(false);
  });

  test('las paradas se ordenan por el reloj sin perder ninguna', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: { ...SESION, habitual: 9 } });
    const enOrden = enElOrdenDelDia(paradas);
    expect(enOrden.map((p) => p.hora)).toEqual([7.75, 9, 13.15, 17.3, 21]);
    expect(enOrden).toHaveLength(paradas.length);
  });
});

describe('lo que se anotó con otro tipo de día, o antes de que cambiara el plan', () => {
  const horas = { habituales: HABITUALES, ahora: 13.88, horaDe, sesion: null };
  const desayuno = registro({ fecha: HOY, hora: '10:01', comida: { mealId: 'otro-1', label: 'Desayuno' }, recordId: 'des' });
  const almuerzo = registro({ fecha: HOY, hora: '13:12', comida: { mealId: 'otro-2', label: 'almuerzo ' }, recordId: 'alm' });

  test('ocupa su comida por el nombre, no queda repetido y sigue la merienda', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [desayuno, almuerzo], ...horas });
    expect(paradas).toHaveLength(4);
    expect(paradas.map((p) => (p.tipo === 'comida' ? [p.comida.label, p.registro?.recordId ?? null, p.estado] : p.tipo))).toEqual([
      ['Desayuno', 'des', 'registrada'],
      ['Almuerzo', 'alm', 'registrada'],
      ['Merienda', null, 'la-que-sigue'],
      ['Cena', null, 'por-venir'],
    ]);
    expect(centroDeHoy(paradas, null, PLAN, [desayuno, almuerzo])).toBe(claveDeLaComida('m3'));
  });

  test('manda la comida misma: el nombre solo cubre a la que no tiene registro', () => {
    const suyo = registro({ fecha: HOY, hora: '09:00', comida: { mealId: 'm1', label: 'Desayuno' }, recordId: 'suyo' });
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [suyo, desayuno], ...horas });
    expect(paradas.filter((p) => p.tipo === 'registro').map((p) => p.clave)).toEqual([claveDelRegistro('des')]);
    expect(conSuRegistro(PLAN, [suyo, desayuno])[0].recordId).toBeNull();
  });

  test('con dos comidas del mismo nombre, sin nombre o deshecho, no se adivina', () => {
    const dos = [comida('c1', 'Colación', 1), comida('c2', 'Colación', 2)];
    expect(conSuRegistro(dos, [registro({ fecha: HOY, hora: '10:00', comida: { mealId: 'x', label: 'Colación' } })])).toEqual(dos);
    expect(conSuRegistro(PLAN, [registro({ fecha: HOY, hora: '10:00', comida: { mealId: 'x', label: '' } }), registro({ fecha: HOY, hora: '10:00' })])).toEqual(PLAN);
    expect(conSuRegistro(PLAN, [registro({ fecha: HOY, hora: '10:00', comida: { mealId: 'x', label: 'Desayuno' }, deshecho: true })])).toEqual(PLAN);
  });
});

describe('cuándo el nombre no alcanza para unir lo que ya se anotó', () => {
  const TARDE = [comida('c-tarde', 'Colación', 1), comida('m4', 'Cena', 2)];
  const deLaManana = (tipoDeDia: string) => registro({ fecha: HOY, hora: '10:00', comida: { mealId: 'c-manana', label: 'Colación' }, recordId: 'man', opcion: 'Fruta', tipoDeDia });

  test('si se corrigió el plan y sacaron esa comida, lo anotado no pasa a la otra que se llama igual', () => {
    const registros = [deLaManana('entreno')];
    expect(conSuRegistro(TARDE, registros, 'entreno')).toEqual(TARDE);
    const paradas = paradasDeHoy({ comidas: TARDE, tipoDeDia: 'entreno', registros, habituales: HABITUALES, ahora: 13, horaDe, sesion: null });
    expect(paradas.map((p) => p.clave)).toEqual([claveDeLaComida('c-tarde'), claveDeLaComida('m4'), claveDelRegistro('man')]);
    expect(centroDeHoy(paradas, null, TARDE, registros, 'entreno')).toBe(claveDeLaComida('c-tarde'));
    // Con otro tipo de día u otro plan, el código cambia aunque sea la misma comida.
    expect(conSuRegistro(TARDE, registros, 'descanso')[0].recordId).toBe('man');
  });

  test('si lo anotado viene de dos comidas, tampoco; de una sola, la opción antes que lo diferente', () => {
    const otra = registro({ fecha: HOY, hora: '17:00', comida: { mealId: 'c-otra', label: 'Colación' }, opcion: 'Yogur', tipoDeDia: 'entreno' });
    expect(conSuRegistro(TARDE, [deLaManana('entreno'), otra], 'descanso')).toEqual(TARDE);
    const diferente = registro({ fecha: HOY, hora: '10:30', comida: { mealId: 'c-manana', label: 'Colación' }, descripcion: 'Medialunas', tipoDeDia: 'entreno' });
    expect(conSuRegistro(TARDE, [deLaManana('entreno'), diferente], 'descanso')[0].recordId).toBe('man');
  });

  test('la opción de antes no se pierde si en la comida de hoy ya anotó otra cosa: queda aparte', () => {
    const hoy = registro({ fecha: HOY, hora: '17:00', comida: { mealId: 'c-tarde', label: 'Colación' }, descripcion: 'Medialunas', recordId: 'dif', tipoDeDia: 'descanso' });
    const paradas = paradasDeHoy({ comidas: TARDE, tipoDeDia: 'descanso', registros: [deLaManana('entreno'), hoy], habituales: HABITUALES, ahora: 18, horaDe, sesion: null });
    expect(paradas.map((p) => [p.clave, p.tipo === 'sesion' ? null : (p.registro?.recordId ?? null)])).toEqual([[claveDeLaComida('c-tarde'), 'dif'], [claveDeLaComida('m4'), null], [claveDelRegistro('man'), 'man']]);
  });
});

describe('qué queda en el centro', () => {
  const todas = PLAN.map((c, i) => registro({ fecha: HOY, hora: ['07:50', '13:10', '17:20', '21:05'][i], comida: { mealId: c.mealId, label: c.label } }));

  test('lo que la persona eligió mirar manda, si sigue estando', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: SESION });
    expect(centroDeHoy(paradas, claveDeLaComida('m4'), PLAN, [])).toBe(claveDeLaComida('m4'));
    expect(centroDeHoy(paradas, CLAVE_DE_LA_SESION, PLAN, [])).toBe(CLAVE_DE_LA_SESION);
    expect(centroDeHoy(paradas, claveDeLaComida('ya-no-esta'), PLAN, [])).toBe(claveDeLaComida('m1'));
  });

  test('una sesión en curso pasa al centro', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: { ...SESION, estado: 'en-curso' } });
    expect(centroDeHoy(paradas, null, PLAN, [])).toBe(CLAVE_DE_LA_SESION);
    // Aun así, la persona puede mirar una comida.
    expect(centroDeHoy(paradas, claveDeLaComida('m2'), PLAN, [])).toBe(claveDeLaComida('m2'));
  });

  test('con todas las comidas registradas queda la sesión que falta; sin nada que falte, nada', () => {
    const conSesion = paradasDeHoy({ comidas: PLAN, registros: todas, habituales: HABITUALES, ahora: 22, horaDe, sesion: SESION });
    expect(centroDeHoy(conSesion, null, PLAN, todas)).toBe(CLAVE_DE_LA_SESION);
    const hecha = paradasDeHoy({ comidas: PLAN, registros: todas, habituales: HABITUALES, ahora: 22, horaDe, sesion: { ...SESION, estado: 'hecha', hora: 19, hechas: 1 } });
    expect(centroDeHoy(hecha, null, PLAN, todas)).toBeNull();
    expect(horaDeArribaDe(hecha, null)).toBe(HORA_DE_DESCANSO);
    expect(horaDeArribaDe(hecha, CLAVE_DE_LA_SESION)).toBe(19);
  });

  test('registrada la última, no sigue ninguna aunque haya quedado una atrás', () => {
    const soloLaCena = [todas[3]];
    const paradas = paradasDeHoy({ comidas: PLAN, registros: soloLaCena, habituales: HABITUALES, ahora: 22, horaDe, sesion: null });
    expect(centroDeHoy(paradas, null, PLAN, soloLaCena)).toBeNull();
    expect(comidaDe(paradas, 'm2').estado).toBe('sin-registrar');
  });

  test('las vecinas siguen el reloj y dan la vuelta', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: null });
    expect(vecinas(paradas, claveDeLaComida('m1'))).toEqual({ anterior: claveDeLaComida('m4'), siguiente: claveDeLaComida('m2') });
    expect(vecinas(paradas, claveDeLaComida('m4'))).toEqual({ anterior: claveDeLaComida('m3'), siguiente: claveDeLaComida('m1') });
    expect(vecinas(paradas, null)).toEqual({ anterior: claveDeLaComida('m4'), siguiente: claveDeLaComida('m1') });
    expect(vecinas([], null)).toEqual({ anterior: null, siguiente: null });
    expect(vecinas(paradas.slice(0, 1), claveDeLaComida('m1'))).toEqual({ anterior: null, siguiente: null });
  });
});

describe('qué dice', () => {
  test('el artículo sigue la regla del dominio para «registrado» y «registrada»', () => {
    expect(articuloDe('Desayuno')).toBe('El');
    expect(articuloDe('Almuerzo')).toBe('El');
    expect(articuloDe('Merienda')).toBe('La');
    expect(articuloDe('Cena')).toBe('La');
    expect(articuloDe('Colación de la tarde')).toBe('La');
    expect(articuloDe('Pre entreno')).toBe('El');
    expect(articuloDe('Día libre')).toBe('El');
  });

  test('una comida sin registrar dice ahora, después o sin anotar según el reloj', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 13.5, horaDe, sesion: null });
    expect(fraseDeHoy(comidaDe(paradas, 'm1'), 13.5)).toEqual({ antes: 'Sin anotar,', realce: 'desayuno' });
    expect(fraseDeHoy(comidaDe(paradas, 'm2'), 13.5)).toEqual({ antes: 'Ahora,', realce: 'almuerzo' });
    expect(fraseDeHoy(comidaDe(paradas, 'm3'), 13.5)).toEqual({ antes: 'Después,', realce: 'merienda' });
    expect(esParaDespues(comidaDe(paradas, 'm3'), 13.5)).toBe(true);
    expect(esParaDespues(comidaDe(paradas, 'm2'), 13.5)).toBe(false);
    expect(esParaDespues(comidaDe(paradas, 'm1'), 13.5)).toBe(false);
  });

  test('sin hora habitual manda el plan: sigue o después', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: new Map(), ahora: 13.5, horaDe, sesion: null });
    expect(fraseDeHoy(comidaDe(paradas, 'm1'), 13.5).antes).toBe('Sigue,');
    expect(fraseDeHoy(comidaDe(paradas, 'm3'), 13.5).antes).toBe('Después,');
  });

  test('sin hora habitual y con el día por terminar, lo que falta está sin anotar y se puede anotar', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: new Map(), ahora: 23.7, horaDe, sesion: null });
    for (const m of ['m1', 'm3']) {
      expect(fraseDeHoy(comidaDe(paradas, m), 23.7).antes).toBe('Sin anotar,');
      expect(esParaDespues(comidaDe(paradas, m), 23.7)).toBe(false);
    }
    expect(fraseDeHoy(comidaDe(paradas, 'm1'), 21.9).antes).toBe('Sigue,');
  });

  test('una comida que quedó atrás de lo registrado está sin anotar, diga lo que diga el reloj', () => {
    const registros = [registro({ fecha: HOY, hora: '08:00', comida: { mealId: 'm2', label: 'Almuerzo' } })];
    const paradas = paradasDeHoy({ comidas: PLAN, registros, habituales: new Map([['desayuno', { hora: 11, veces: 5 }]]), ahora: 9, horaDe, sesion: null });
    expect(fraseDeHoy(comidaDe(paradas, 'm1'), 9).antes).toBe('Sin anotar,');
  });

  test('lo registrado lleva su artículo, y lo que no quedó en una comida es «algo distinto»', () => {
    const registros = [registro({ fecha: HOY, hora: '17:20', comida: { mealId: 'm3', label: 'Merienda' } }), registro({ fecha: HOY, hora: '18:00', comida: null, recordId: 'x' })];
    const paradas = paradasDeHoy({ comidas: PLAN, registros, habituales: HABITUALES, ahora: 19, horaDe, sesion: null });
    expect(fraseDeHoy(comidaDe(paradas, 'm3'), 19)).toEqual({ antes: 'La', realce: 'merienda' });
    expect(fraseDeHoy(paradas.find((p) => p.clave === claveDelRegistro('x')) ?? null, 19)).toEqual({ antes: 'El', realce: 'algo distinto' });
  });

  test('la sesión y el día completo', () => {
    const de = (sesion: SesionDelDia) => paradasDeHoy({ comidas: [], registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion })[0];
    expect(fraseDeHoy(de(SESION), 10)).toEqual({ antes: 'Hoy,', realce: 'Inferior A' });
    expect(fraseDeHoy(de({ ...SESION, estado: 'en-curso' }), 10)).toEqual({ antes: 'Inferior A,', realce: 'en curso' });
    expect(fraseDeHoy(null, 10)).toEqual({ antes: 'Por hoy,', realce: 'listo' });
  });

  test('otro día: «Ayer, cena» o «El lunes, sin registros»', () => {
    const diaDeLaSemana = (f: string) => ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(`${f}T00:00:00Z`).getUTCDay()];
    expect(cualDia('2026-12-24', HOY, diaDeLaSemana)).toBe('Ayer');
    expect(cualDia('2026-12-21', HOY, diaDeLaSemana)).toBe('El lunes');
    const cena = registro({ fecha: '2026-12-24', hora: '21:00', comida: { mealId: 'z', label: 'Cena' } });
    const paradas = paradasDeOtroDia([cena], null, horaDe);
    expect(fraseDeOtroDia(paradas[0], 'Ayer')).toEqual({ antes: 'Ayer,', realce: 'cena' });
    expect(fraseDeOtroDia(null, 'El lunes')).toEqual({ antes: 'El lunes,', realce: 'sin registros' });
  });

  test('el lector dice qué es, si está y a qué hora; la hora habitual, como costumbre', () => {
    const registros = [registro({ fecha: HOY, hora: '13:10', comida: { mealId: 'm2', label: 'Almuerzo' }, opcion: 'Milanesa con ensalada' })];
    const paradas = paradasDeHoy({ comidas: PLAN, registros, habituales: HABITUALES, ahora: 14, horaDe, sesion: SESION });
    expect(paraLeerLaParada(comidaDe(paradas, 'm2'))).toBe('Almuerzo: Milanesa con ensalada, a las 13:10');
    expect(paraLeerLaParada(comidaDe(paradas, 'm4'))).toBe('Cena, sin anotar; suele ser a las 21:00');
    expect(paraLeerLaParada(paradas[paradas.length - 1])).toBe('Inferior A, la sesión de hoy, sin hacer');
    const sinHora = paradasDeHoy({ comidas: PLAN, registros: [], habituales: new Map(), ahora: 14, horaDe, sesion: null });
    expect(paraLeerLaParada(comidaDe(sinHora, 'm4'))).toBe('Cena, sin anotar');
  });
});

describe('otro día', () => {
  test('se ve lo registrado, a su hora, y de lo demás no se afirma nada', () => {
    const registros = [
      registro({ fecha: '2026-12-24', hora: '21:00', comida: { mealId: 'z', label: 'Cena' }, recordId: 'cena' }),
      registro({ fecha: '2026-12-24', hora: '08:00', comida: { mealId: 'y', label: 'Desayuno' }, recordId: 'desayuno' }),
      registro({ fecha: '2026-12-24', hora: '10:00', comida: null, deshecho: true }),
    ];
    const paradas = paradasDeOtroDia(registros, { estado: 'hecha', etiqueta: 'Superior B', hora: 19, habitual: null, hechas: 1 }, horaDe);
    expect(paradas.map((p) => p.clave)).toEqual([claveDelRegistro('cena'), claveDelRegistro('desayuno'), CLAVE_DE_LA_SESION]);
    // En el centro, lo último que comió ese día; la sesión se mira girando.
    expect(centroDeOtroDia(paradas, null)).toBe(claveDelRegistro('cena'));
    expect(centroDeOtroDia(paradas, CLAVE_DE_LA_SESION)).toBe(CLAVE_DE_LA_SESION);
    expect(centroDeOtroDia([], null)).toBeNull();
  });

  test('una sesión sin hacer de otro día no se dibuja: no se sabe si entrenó', () => {
    expect(paradasDeOtroDia([], SESION, horaDe)).toEqual([]);
  });
});

describe('la semana', () => {
  test('son los últimos siete días, con hoy al final', () => {
    const semana = ultimosSieteDias(HOY, [], []);
    expect(semana.map((d) => d.fecha)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
    expect(semana.map((d) => d.letra).join('')).toBe('SDLMMJV');
    expect(semana.map((d) => d.numero)).toEqual([19, 20, 21, 22, 23, 24, 25]);
    expect(semana.filter((d) => d.esHoy).map((d) => d.fecha)).toEqual([HOY]);
  });

  test('cuenta las comidas distintas de cada día y si hubo sesión', () => {
    const registros = [
      registro({ fecha: '2026-12-24', hora: '08:00', comida: { mealId: 'a', label: 'Desayuno' } }),
      registro({ fecha: '2026-12-24', hora: '13:00', comida: { mealId: 'b', label: 'Almuerzo' } }),
      // Dos registros de la misma comida cuentan una vez; lo que no quedó en una comida cuenta aparte; lo deshecho, no.
      registro({ fecha: '2026-12-24', hora: '13:30', comida: { mealId: 'c', label: 'almuerzo' } }),
      registro({ fecha: '2026-12-24', hora: '16:00', comida: null }),
      registro({ fecha: '2026-12-24', hora: '21:00', comida: { mealId: 'd', label: 'Cena' }, deshecho: true }),
      registro({ fecha: '2026-12-10', hora: '21:00', comida: { mealId: 'd', label: 'Cena' } }),
    ];
    const sesiones = [
      { date: '2026-12-24', realizada: true },
      { date: '2026-12-23', realizada: false },
    ];
    const semana = ultimosSieteDias(HOY, registros, sesiones);
    const de = (fecha: string) => semana.find((d) => d.fecha === fecha);
    expect(de('2026-12-24')).toMatchObject({ comidas: 3, conSesion: true });
    expect(de('2026-12-23')).toMatchObject({ comidas: 0, conSesion: false });
    expect(de(HOY)).toMatchObject({ comidas: 0, conSesion: false });
  });

  test('el lector cuenta lo que hay, sin «de cuántas»', () => {
    expect(paraLeerElDia({ comidas: 3, conSesion: true }, 'Jueves 24 de diciembre')).toBe('Jueves 24 de diciembre: 3 comidas registradas, con sesión');
    expect(paraLeerElDia({ comidas: 1, conSesion: false }, 'Lunes 21 de diciembre')).toBe('Lunes 21 de diciembre: 1 comida registrada');
    expect(paraLeerElDia({ comidas: 0, conSesion: false }, 'Martes 22 de diciembre')).toBe('Martes 22 de diciembre: sin comidas registradas');
  });

  test('las fechas se suman y se restan sin pasar por la zona del teléfono', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(diasEntre('2026-12-24', '2026-12-25')).toBe(1);
    expect(diasEntre('2026-12-25', '2026-12-25')).toBe(0);
    expect(diasEntre('2026-12-19', '2026-12-25')).toBe(6);
  });
});

describe('cargar algo para otra hora', () => {
  /** Buenos Aires: tres horas detrás de UTC, como lo informa `getTimezoneOffset`. */
  const enBuenosAires = () => 180;

  test('la fecha y la hora elegidas, en la zona de la persona', () => {
    const ahora = new Date(a(HOY, '15:00'));
    expect(instanteDe(HOY, 13.25, ahora, enBuenosAires)).toBe(a(HOY, '13:15'));
    expect(instanteDe('2026-12-24', 21, ahora, enBuenosAires)).toBe(a('2026-12-24', '21:00'));
    // A las 23:30 de Buenos Aires ya es el día siguiente en UTC: la fecha civil no se corre.
    expect(instanteDe('2026-12-24', 23.5, ahora, enBuenosAires)).toBe('2026-12-25T02:30:00.000Z');
  });

  test('nunca queda en el futuro', () => {
    const ahora = new Date(a(HOY, '15:00'));
    expect(instanteDe(HOY, 18, ahora, enBuenosAires)).toBe(ahora.toISOString());
    expect(instanteDe(HOY, 15, ahora, enBuenosAires)).toBe(ahora.toISOString());
  });
});

describe('lo que se escribe al lado de cada plato', () => {
  test('con una sesión en curso, «ahora» queda para la comida y la sesión dice «en curso»', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: HABITUALES, ahora: 10, horaDe, sesion: { ...SESION, estado: 'en-curso' } });
    const textos = paradas.map(horaEscritaDe);
    expect(textos.filter((x) => x === 'en curso')).toHaveLength(1);
    expect(textos.filter((x) => x === 'ahora').length).toBeLessThanOrEqual(1);
  });
  test('una hora que no se conoce no se escribe', () => {
    const paradas = paradasDeHoy({ comidas: PLAN, registros: [], habituales: new Map(), ahora: 10, horaDe, sesion: null });
    expect(paradas.map(horaEscritaDe).every((x) => x === null)).toBe(true);
  });
});

describe('un plan sin días fijos, el día que ya se entrenó', () => {
  const plan = ['inferior-a', 'superior-a', 'inferior-b'].map((sessionId) => ({ sessionId }));
  const s = (sessionId: string, date: string, hora: string, realizada = true) => ({ sessionId, date, occurredAt: `${date}T${hora}:00.000Z`, realizada });
  const HOY_ES = '2026-12-25';

  test('se muestra la que se hizo, no la que sigue', () => {
    expect(laQueSeHizoHoy(plan, [s('superior-a', '2026-12-24', '22:00'), s('inferior-a', HOY_ES, '10:00')], HOY_ES)).toBe(0);
  });
  test('con dos en el día, la última', () => {
    expect(laQueSeHizoHoy(plan, [s('inferior-b', HOY_ES, '21:00'), s('inferior-a', HOY_ES, '10:00')], HOY_ES)).toBe(2);
  });
  test('una que no se pudo hacer, una de otro plan o de ayer no cuentan; sin lectura, nada', () => {
    expect(laQueSeHizoHoy(plan, [s('inferior-a', HOY_ES, '10:00', false), s('otra', HOY_ES, '11:00'), s('superior-a', '2026-12-24', '22:00')], HOY_ES)).toBeNull();
    expect(laQueSeHizoHoy(plan, null, HOY_ES)).toBeNull();
  });
});
