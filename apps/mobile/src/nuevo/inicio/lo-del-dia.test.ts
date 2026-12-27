/** «Tu día»: lo que se manda al guardar, los toques de más y menos, y las tiras de los últimos días. */
import { LIMITES_DEL_REGISTRO_DIARIO, type DiaDelRegistro } from '@be/domain';
import { describe, expect, test } from '@jest/globals';
import { datoParaEscribir, hayCambios, juntar, loEscritoDe, loParaGuardar, loUltimo, moverElDato, partesDelValor, resumenDelDia, suenoParaEscribir, tiraLarga } from './lo-del-dia';

const HOY = '2026-12-26';
const dia = (date: string, d: { pasos?: number; peso?: number; sueno?: number; nota?: string } = {}, version = 'v1'): DiaDelRegistro =>
  ({ date, version, steps: d.pasos ?? null, weightKg: d.peso ?? null, sleepHours: d.sueno ?? null, ...(d.nota ? { note: d.nota } : null), provenance: 'PERSON_REPORTED', recordedAt: `${date}T12:00:00.000Z` }) as unknown as DiaDelRegistro;
const nada = loEscritoDe(null);

describe('lo que se manda al guardar', () => {
  test('sin tocar nada no se manda nada, ni en un día vacío ni en uno cargado', () => {
    expect(loParaGuardar(null, nada)).toEqual({ tipo: 'igual' });
    const d = dia(HOY, { pasos: 8432, peso: 72.4, sueno: 7.5, nota: 'Dormí mal.' });
    expect(loEscritoDe(d)).toEqual({ pasos: '8432', peso: '72,4', sueno: '7:30', nota: 'Dormí mal.' });
    expect(hayCambios(d, loEscritoDe(d))).toBe(false);
  });

  test('el sueño vuelve igual del reloj, en cada cuarto de hora: abrir la hoja nunca es un cambio', () => {
    const { minimo, maximo, paso } = LIMITES_DEL_REGISTRO_DIARIO.horasDeSueno;
    for (let horas = minimo; horas <= maximo; horas += paso) {
      const d = dia(HOY, { sueno: horas });
      expect([horas, loParaGuardar(d, loEscritoDe(d)).tipo]).toEqual([horas, 'igual']);
    }
  });

  test('un dato: van los otros dos como estaban, y la nota no se nombra', () => {
    const d = dia(HOY, { pasos: 8432, sueno: 7.5, nota: 'Dormí mal.' }, 'v3');
    expect(loParaGuardar(d, { ...loEscritoDe(d), peso: '72,4' })).toEqual({ tipo: 'guardar', cuerpo: { expectedVersion: 'v3', steps: 8432, weightKg: 72.4, sleepHours: 7.5 }, cambios: ['peso'] });
  });

  test('los cuatro juntos, en un día sin nada', () => {
    expect(loParaGuardar(null, { pasos: '8.432', peso: '72,4', sueno: '7:30', nota: ' Dormí mal. ' })).toEqual({
      tipo: 'guardar',
      cuerpo: { expectedVersion: null, steps: 8432, weightKg: 72.4, sleepHours: 7.5, note: 'Dormí mal.' },
      cambios: ['pasos', 'peso', 'sueno', 'nota'],
    });
  });

  test('vaciar un dato lo quita, y vaciar la nota la borra: null, nunca cero ni texto vacío', () => {
    const d = dia(HOY, { pasos: 8432, peso: 72.4, nota: 'Dormí mal.' });
    expect(loParaGuardar(d, { ...loEscritoDe(d), pasos: '', nota: '  ' })).toEqual({ tipo: 'guardar', cuerpo: { expectedVersion: 'v1', steps: null, weightKg: 72.4, sleepHours: null, note: null }, cambios: ['pasos', 'nota'] });
  });

  test('si algo no se entiende, se dice cuál y no se manda nada', () => {
    const r = loParaGuardar(null, { pasos: 'muchos', peso: '72,4', sueno: '30', nota: '' });
    expect(r.tipo).toBe('revisar');
    expect(r.tipo === 'revisar' ? Object.keys(r.motivos) : []).toEqual(['pasos', 'sueno']);
  });
});

describe('el día cambió en otro lado', () => {
  test('lo escrito se queda y lo que no se tocó se pone al día', () => {
    const antes = dia(HOY, { pasos: 5000, peso: 72.4 });
    const ahora = dia(HOY, { pasos: 9000, peso: 72.4, sueno: 8 }, 'v2');
    expect(juntar({ ...loEscritoDe(antes), peso: '72,1' }, antes, ahora)).toEqual({ pasos: '9000', peso: '72,1', sueno: '8:00', nota: '' });
  });
});

describe('más y menos', () => {
  test('el primer toque escribe lo último que se cargó, tal cual; sin nada antes, no propone', () => {
    expect(moverElDato('peso', '', 1, 72.4)).toBe('72,4');
    expect(moverElDato('sueno', '', -1, 7.5)).toBe('7:30');
    expect(moverElDato('sueno', '', 1, null)).toBeNull();
    expect(moverElDato('peso', 'algo', 1, 72.4)).toBeNull();
  });

  test('después mueve cien gramos o quince minutos, sin arrastrar decimales ni salir del límite', () => {
    let peso = '72,4';
    for (let i = 0; i < 6; i += 1) peso = moverElDato('peso', peso, 1, null)!;
    expect(peso).toBe('73');
    expect(moverElDato('peso', '72,45', -1, null)).toBe('72,35');
    expect(moverElDato('sueno', '7:30', 1, null)).toBe('7:45');
    expect(moverElDato('sueno', '7:30', -1, null)).toBe('7:15');
    const tope = datoParaEscribir('peso', LIMITES_DEL_REGISTRO_DIARIO.pesoKg.maximo);
    expect(moverElDato('peso', tope, 1, null)).toBe(tope);
  });

  test('lo último es hasta esa fecha; si no hay nada antes, lo más cercano de después', () => {
    const dias = [dia('2026-12-25', { peso: 72 }), dia('2026-12-20', { peso: 73 }), dia('2026-12-22', { pasos: 100 })];
    expect(loUltimo(dias, 'peso', HOY)).toEqual({ fecha: '2026-12-25', valor: 72 });
    expect(loUltimo(dias, 'peso', '2026-12-23')).toEqual({ fecha: '2026-12-20', valor: 73 });
    expect(loUltimo(dias, 'peso', '2026-12-10')).toEqual({ fecha: '2026-12-20', valor: 73 });
    expect(loUltimo(dias, 'sueno', HOY)).toBeNull();
  });
});

describe('las tiras de los catorce días', () => {
  test('del más viejo a hoy, con los huecos en su lugar', () => {
    const t = tiraLarga(HOY, [dia(HOY, { pasos: 4000 }), dia('2026-12-24', { pasos: 8000 }), dia('2026-12-23', { peso: 70 })], 'pasos');
    expect(t.dias).toHaveLength(14);
    expect(t.dias[0]!.fecha).toBe('2026-12-13');
    expect(t.dias.at(-1)).toEqual({ fecha: HOY, valor: 4000, altura: 0.5 });
    expect(t.dias.at(-2)).toEqual({ fecha: '2026-12-25', valor: null, altura: null });
    expect(t.dias.at(-3)!.altura).toBe(1);
    expect(t.ultimo).toBe(HOY);
    expect(t.entre).toBe('De 4.000 a 8.000');
    expect(t.paraLeer).toMatch(/12 días sin dato$/);
  });

  test('el peso arranca un kilo por debajo del menor: cien gramos no ocupan todo el alto', () => {
    const t = tiraLarga(HOY, [dia(HOY, { peso: 72.5 }), dia('2026-12-25', { peso: 72.4 })], 'peso');
    expect(t.forma).toBe('punto');
    expect(t.dias.at(-1)!.altura).toBe(1);
    expect(t.dias.at(-2)!.altura).toBeCloseTo(1 / 1.1, 5);
  });

  test('un solo valor se dice una vez, y sin datos se dice que no hay', () => {
    expect(tiraLarga(HOY, [dia(HOY, { sueno: 7.5 })], 'sueno').entre).toBe('7 h 30 min');
    const sin = tiraLarga(HOY, [], 'peso');
    expect([sin.entre, sin.ultimo, sin.dias.every((d) => d.altura === null)]).toEqual(['Sin datos en estos días', null, true]);
  });
});

test('un día en una línea, y el número aparte de su unidad', () => {
  expect(resumenDelDia(dia(HOY, { pasos: 8432, peso: 72.4, sueno: 7.5 }))).toBe('8.432 pasos · 72,4 kg · 7 h 30 min');
  expect(resumenDelDia(dia(HOY, { pasos: 1 }))).toBe('1 paso');
  expect(resumenDelDia(dia(HOY, { nota: 'Hola' }))).toBeNull();
  expect(partesDelValor('7 h 30 min').filter((p) => p.esNumero).map((p) => p.texto)).toEqual(['7', '30']);
  expect(partesDelValor('72,4 kg').map((p) => p.texto).join('')).toBe('72,4 kg');
  expect(suenoParaEscribir(8)).toBe('8:00');
});
