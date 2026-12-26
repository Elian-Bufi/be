import { describe, expect, test } from '@jest/globals';
import { cuandoDe, diasParaElegir, UNA_HORA, leerLaHora, lugarAlVolver, MINUTOS_QUE_VALE_EL_LUGAR, diaCorto, estaAlTope, moverLaHora, sinPasarDeAhora, textoDeCuando, todaviaNoEs, ULTIMA_HORA } from './cuando';

const HOY = '2026-12-24';
/** El nombre del día, como lo da `formato.ts`: en minúscula. */
const dia = (fecha: string): string => ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(`${fecha}T00:00:00Z`).getUTCDay()];

describe('los días que se ofrecen', () => {
  test('hoy y los seis de atrás, del más nuevo al más viejo', () => {
    expect(diasParaElegir(HOY, null)).toEqual(['2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21', '2026-12-20', '2026-12-19', '2026-12-18']);
    expect(diasParaElegir(HOY, '2026-11-01')).toHaveLength(7);
  });

  test('sin ir antes de que empezara el plan', () => {
    expect(diasParaElegir(HOY, '2026-12-22')).toEqual(['2026-12-24', '2026-12-23', '2026-12-22']);
    expect(diasParaElegir(HOY, HOY)).toEqual([HOY]);
  });

  test('hoy está siempre, aunque el reloj del teléfono y el del plan no coincidan', () => {
    expect(diasParaElegir(HOY, '2026-12-25')).toEqual([HOY]);
  });
});

describe('el día, en corto', () => {
  test('hoy y ayer se dicen por su nombre; los demás, con el día y el número', () => {
    expect(diaCorto(HOY, HOY, dia)).toBe('Hoy');
    expect(diaCorto('2026-12-23', HOY, dia)).toBe('Ayer');
    expect(diaCorto('2026-12-20', HOY, dia)).toBe('Dom 20');
    expect(diaCorto('2026-12-19', HOY, dia)).toBe('Sáb 19');
  });

  test('ayer cruza el mes', () => {
    expect(diaCorto('2026-11-30', '2026-12-01', dia)).toBe('Ayer');
    expect(diaCorto('2026-11-29', '2026-12-01', dia)).toBe('Dom 29');
  });
});

describe('lo que dice el botón del momento', () => {
  test('sin elegir, es ahora', () => {
    expect(textoDeCuando(null, HOY, 13.25, dia)).toBe('Ahora, 13:15');
  });

  test('con un momento elegido, el día y la hora', () => {
    // La hora va con dos cifras, como en el resto de la app.
    expect(textoDeCuando({ fecha: HOY, hora: 8 }, HOY, 13.25, dia)).toBe('Hoy, 08:00');
    expect(textoDeCuando({ fecha: '2026-12-23', hora: 21 }, HOY, 13.25, dia)).toBe('Ayer, 21:00');
    expect(textoDeCuando({ fecha: '2026-12-21', hora: 13.5 }, HOY, 13.25, dia)).toBe('Lun 21, 13:30');
  });
});

describe('nunca en el futuro', () => {
  test('hoy, una hora que todavía no llegó queda en ahora', () => {
    expect(sinPasarDeAhora({ fecha: HOY, hora: 20 }, HOY, 13.25)).toEqual({ fecha: HOY, hora: 13.25 });
  });

  test('hoy, una hora que ya pasó queda como está', () => {
    expect(sinPasarDeAhora({ fecha: HOY, hora: 8 }, HOY, 13.25)).toEqual({ fecha: HOY, hora: 8 });
  });

  test('otro día acepta cualquier hora', () => {
    expect(sinPasarDeAhora({ fecha: '2026-12-23', hora: 22 }, HOY, 13.25)).toEqual({ fecha: '2026-12-23', hora: 22 });
  });

  test('al volver de ayer a hoy, la hora que quedaba adelante se acomoda', () => {
    const ayerALaNoche = { fecha: '2026-12-23', hora: 22 };
    expect(sinPasarDeAhora({ ...ayerALaNoche, fecha: HOY }, HOY, 13.25).hora).toBe(13.25);
  });
});

describe('mover la hora', () => {
  test('de a un cuarto, y cae en el cuarto aunque arranque en una hora suelta', () => {
    expect(moverLaHora({ fecha: '2026-12-23', hora: 13 }, 1, HOY, 9).hora).toBe(13.25);
    expect(moverLaHora({ fecha: '2026-12-23', hora: 13 }, -1, HOY, 9).hora).toBe(12.75);
    expect(moverLaHora({ fecha: '2026-12-23', hora: 13.25 }, -UNA_HORA, HOY, 9).hora).toBe(12.25);
    // 13:09 (la hora de ahora, sin redondear) + un cuarto cae en el cuarto más cercano.
    expect(moverLaHora({ fecha: '2026-12-23', hora: 13.15 }, 1, HOY, 9).hora).toBe(13.5);
  });

  test('no baja de las 0:00 ni pasa de las 23:45', () => {
    expect(moverLaHora({ fecha: '2026-12-23', hora: 0 }, -1, HOY, 9).hora).toBe(0);
    expect(moverLaHora({ fecha: '2026-12-23', hora: ULTIMA_HORA }, 1, HOY, 9).hora).toBe(ULTIMA_HORA);
  });

  test('hoy no pasa de ahora', () => {
    expect(moverLaHora({ fecha: HOY, hora: 13 }, 1, HOY, 13.1).hora).toBe(13.1);
  });
});

describe('escribir la hora', () => {
  test('vale como salga', () => {
    for (const texto of ['13:25', '13.25', '13,25', '1325', '13 25', '13h25', ' 13:25 ', '13:25 h', '13:25 hs']) expect(leerLaHora(texto)).toBeCloseTo(13 + 25 / 60, 6);
    expect(leerLaHora('825')).toBeCloseTo(8 + 25 / 60, 6);
    expect(leerLaHora('8')).toBe(8);
    expect(leerLaHora('08')).toBe(8);
    expect(leerLaHora('0:05')).toBeCloseTo(5 / 60, 6);
    expect(leerLaHora('23:59')).toBeCloseTo(23 + 59 / 60, 6);
  });

  test('lo que no es una hora no se adivina', () => {
    for (const texto of ['', '24:00', '13:60', '13:2', '99', '13:', 'a las 8', '12345', '-1']) expect(leerLaHora(texto)).toBeNull();
  });

  test('la hora que marca el reloj ya es; la que sigue, todavía no', () => {
    // 13:15 y 40 segundos.
    const ahora = 13 + 15 / 60 + 40 / 3600;
    expect(todaviaNoEs({ fecha: HOY, hora: 13.25 }, HOY, ahora)).toBe(false);
    expect(todaviaNoEs({ fecha: HOY, hora: 21 }, HOY, ahora)).toBe(true);
    expect(todaviaNoEs({ fecha: '2026-12-23', hora: 21 }, HOY, ahora)).toBe(false);
    // Una hora exacta de punto flotante (13:25) no se pasa sola.
    expect(todaviaNoEs({ fecha: HOY, hora: 13 + 25 / 60 }, HOY, 13 + 25 / 60)).toBe(false);
  });
});

describe('cuándo se apaga el botón de sumar', () => {
  test('hoy, si un cuarto más se pasa de ahora', () => {
    expect(estaAlTope({ fecha: HOY, hora: 13 }, HOY, 13.1)).toBe(true);
    expect(estaAlTope({ fecha: HOY, hora: 12 }, HOY, 13.1)).toBe(false);
  });

  test('otro día, solo en la última hora', () => {
    expect(estaAlTope({ fecha: '2026-12-23', hora: 22 }, HOY, 13.1)).toBe(false);
    expect(estaAlTope({ fecha: '2026-12-23', hora: ULTIMA_HORA }, HOY, 13.1)).toBe(true);
  });
});

describe('la hora elegida es de esa comida', () => {
  const elegido = { clave: 'comida:desayuno', cuando: { fecha: '2026-12-24', hora: 21 } };
  test('la comida para la que se eligió la conserva', () => {
    expect(cuandoDe(elegido, 'comida:desayuno')).toEqual({ fecha: '2026-12-24', hora: 21 });
  });
  test('al pasar a otra, vuelve a ser «ahora»: no se anota el almuerzo con la hora del desayuno', () => {
    expect(cuandoDe(elegido, 'comida:almuerzo')).toBeNull();
    expect(cuandoDe(elegido, null)).toBeNull();
    expect(cuandoDe(elegido, undefined)).toBeNull();
    expect(cuandoDe(null, 'comida:desayuno')).toBeNull();
  });
});

describe('volver de un detalle deja Inicio donde estaba', () => {
  const lugar = { dia: '2026-12-24', clave: 'comida:cena', cuando: null, guardado: 1_000_000 };
  const minutos = (n: number) => 1_000_000 + n * 60_000;
  test('al rato, el mismo lugar', () => {
    expect(lugarAlVolver(lugar, minutos(0))).toBe(lugar);
    expect(lugarAlVolver(lugar, minutos(MINUTOS_QUE_VALE_EL_LUGAR - 1))).toBe(lugar);
  });
  test('más tarde, Inicio abre en lo que sigue', () => {
    expect(lugarAlVolver(lugar, minutos(MINUTOS_QUE_VALE_EL_LUGAR))).toBeNull();
    expect(lugarAlVolver(lugar, minutos(-5))).toBeNull();
    expect(lugarAlVolver(null, minutos(1))).toBeNull();
  });
});
