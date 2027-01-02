/**
 * Las imágenes para compartir: llevan solo lo que eligió el profesional, nada se sale ni se encima, y en la historia lo que
 * importa queda fuera de lo que tapa la red.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/compartir --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { claveDelGraficoDelInforme, valoresDeLosPuntos, type InformeParaLasSalidas } from '@be/domain';
import type { PaletaNueva } from '../../tema';
import { anchoDe } from './anchos-de-letra';
import { archivoDeLaLamina, ejerciciosSinNombrar, enRenglones, laminasDeLaRevision, queEntre, type Lamina, type Pieza } from './lamina';

/** Cada color, con su nombre: acá importa cuál se usa, no cómo se ve. */
const C = new Proxy({}, { get: (_, nombre) => String(nombre) }) as PaletaNueva;
const P = { start: '2026-11-09', end: '2026-12-09' };
const GRAFICO = { kind: 'CUSTOM', title: 'Calorías y proteínas', series: ['nutricion.energia', 'nutricion.proteinas'] } as unknown as Parameters<typeof claveDelGraficoDelInforme>[0];
const LARGA = 'Las cenas de los días de semana quedaron cortas en proteínas y en calorías tot';

function informe(cambios: Record<string, unknown> = {}): InformeParaLasSalidas {
  const puntos: [string, number][] = [['2026-11-10', 1900], ['2026-11-11', 1850], ['2026-11-12', 2010], ['2026-12-01', 1500], ['2026-12-02', 1480], ['2026-12-08', 1990]];
  return {
    reviewId: 'r1',
    area: 'NUTRITION',
    adviseeId: 'p1',
    version: { number: 1, recordedAt: '2026-12-10T12:00:00.000Z', reason: null, previousNumber: null },
    period: { ...P, timeZone: 'America/Argentina/Buenos_Aires' },
    author: { name: 'Julieta Arce', license: null },
    decision: { result: 'ADJUST', rationale: 'Porque sí.', nextAction: { description: 'Sumar una colación después de entrenar y mover la cena una hora antes.', nextReviewAt: '2026-12-30' } },
    findings: [
      {
        number: 1,
        title: 'Las cenas quedaron cortas',
        explanation: 'De lunes a jueves.',
        evidence: { kind: 'CHARTS', period: P, charts: [{ graph: GRAFICO, availability: 'AVAILABLE' }] },
        signals: [{ kind: 'RANGE', letter: 'A', start: '2026-12-01', end: '2026-12-04', label: 'Semana de exámenes' }],
      },
      { number: 2, title: 'Otra cosa', explanation: '', evidence: { kind: 'CHARTS', period: P, charts: [] }, signals: [{ kind: 'POINT', letter: 'B', at: { kind: 'DAY', date: '2026-12-08' }, siteKey: null, label: null }] },
    ],
    recap: { format: 'STORY_9_16', items: [{ finding: 1, phrase: LARGA }], includeMeasures: false, includePhotos: false, progress: {} },
    progress: {
      physical: {
        availability: 'AVAILABLE',
        against: 'PREVIOUS',
        currentTake: { date: '2026-12-08' },
        comparedTake: { date: '2026-11-10' },
        measures: ['weight', 'waist', 'hip', 'chest'].map((key, i) => ({ key, desired: 'DOWN', current: { value: 70 - i, unit: 'kg' }, compared: { value: 71.2, unit: 'kg' }, achievement: true })),
      },
      strength: {
        availability: 'AVAILABLE',
        metric: 'LOAD',
        exercises: [1, 2, 3, 4].map((n) => ({ exerciseId: `e${n}`, name: `Peso muerto rumano con mancuernas a una pierna ${n}`, first: { date: '2026-11-10', load: 40, estimated1rm: 50, unit: 'kg' }, last: { date: '2026-12-08', load: 46.25, estimated1rm: 58, unit: 'kg' }, achievement: true })),
      },
      consistency: { availability: 'AVAILABLE', unit: 'DAYS', count: 26, base: 31, previous: { count: 22, base: 31 }, achievement: true },
    },
    dataAsOf: '2026-12-09',
    chartData: { dataAsOf: '2026-12-09', charts: [{ key: claveDelGraficoDelInforme(GRAFICO), title: 'Calorías y proteínas', period: P, series: [{ metricId: 'nutricion.energia', label: 'calorías', unit: 'kcal', values: valoresDeLosPuntos(puntos, P) }] }] },
    ...cambios,
  } as unknown as InformeParaLasSalidas;
}

type Texto = Extract<Pieza, { t: 'texto' }>;
const textos = (l: Lamina): Texto[] => l.piezas.filter((p): p is Texto => p.t === 'texto');
const caja = (t: Texto) => {
  const w = anchoDe(t.texto, t.letra, t.tamano, t.juntas);
  const x = t.desde === 'start' ? t.x : t.desde === 'end' ? t.x - w : t.x - w / 2;
  return { x0: x, x1: x + w, y0: t.y - t.tamano * 0.72, y1: t.y };
};
const conFormato = (format: string, cambios: Record<string, unknown> = {}) => {
  const base = informe(cambios);
  return laminasDeLaRevision({ ...base, recap: { ...base.recap, format } } as InformeParaLasSalidas, C);
};

describe('las imágenes para compartir', () => {
  test('van las que eligió el profesional, en su orden', () => {
    expect(laminasDeLaRevision(informe(), C).laminas.map((l) => l.nombre)).toEqual(['Portada', 'Lo que vimos, 1', 'Tu cuerpo', 'Tu fuerza', 'Tu constancia', 'Lo que sigue']);
    const sinNada = informe({ recap: { format: 'STORY_9_16', items: [], includeMeasures: false }, progress: { physical: null, strength: null, consistency: null } });
    expect(laminasDeLaRevision(sinNada, C).laminas).toEqual([]);
  });

  test.each(['STORY_9_16', 'CAROUSEL_4_5'])('%s: nada se sale, nada se encima y la letra más chica se lee', (formato) => {
    const { ancho, alto, historia, laminas } = conFormato(formato);
    for (const l of laminas) {
      const cajas = textos(l).map((t) => ({ t, ...caja(t) }));
      for (const c of cajas) {
        expect([l.nombre, c.t.texto, c.t.tamano >= 34]).toEqual([l.nombre, c.t.texto, true]);
        expect([l.nombre, c.t.texto, c.x0 >= 70 && c.x1 <= ancho - 70]).toEqual([l.nombre, c.t.texto, true]);
        const libre = historia ? 250 : 84;
        expect([l.nombre, c.t.texto, c.y0 >= libre && c.y1 <= alto - libre]).toEqual([l.nombre, c.t.texto, true]);
      }
      for (const [i, a] of cajas.entries())
        for (const b of cajas.slice(i + 1)) expect([l.nombre, a.t.texto, b.t.texto, a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1]).toEqual([l.nombre, a.t.texto, b.t.texto, false]);
    }
  });

  test.each([
    ['STORY_9_16', 'Calorías y proteínas'],
    ['CAROUSEL_4_5', 'Calorías y proteínas'],
    ['CAROUSEL_4_5', 'corto'],
    ['CAROUSEL_4_5', 'tres renglones grandes'],
  ])('%s, %s: los días sin registro no se pisan con las fechas', (formato, cual) => {
    // Hasta 14 días, el eje lleva dos renglones: la fecha y el día de la semana.
    const semana = { start: '2026-11-25', end: '2026-12-08' };
    const b = informe();
    const cambios = cual === 'corto' ? { findings: [{ ...b.findings[0]!, evidence: { kind: 'CHARTS', period: semana, charts: [{ graph: GRAFICO, availability: 'AVAILABLE' }] } }, b.findings[1]!] } : cual === 'tres renglones grandes' ? { recap: { ...b.recap, items: [{ finding: 1, phrase: 'Las cenas de esa semana quedaron cortas' }] } } : {};
    const l = conFormato(formato, cambios).laminas[1]!;
    const huecos = l.piezas.filter((p) => p.t === 'circulo' && p.borde !== undefined && p.relleno === undefined);
    const fechas = textos(l).filter((t) => /^\d{1,2}( [a-z]{3,4})?$/.test(t.texto) && t.letra === 'dato' && t.desde === 'middle');
    expect(huecos.length).toBeGreaterThan(0);
    expect(fechas.length).toBeGreaterThan(1);
    const masAbajo = Math.max(...huecos.map((p) => (p.t === 'circulo' ? p.y + p.r : 0)));
    expect(Math.min(...fechas.map((t) => caja(t).y0))).toBeGreaterThan(masAbajo);
  });

  test('la nota que el profesional le puso a una marca no se publica, ni la letra de un hallazgo que no eligió', () => {
    const todo = laminasDeLaRevision(informe(), C).laminas.flatMap((l) => [l.paraLeer, ...textos(l).map((t) => t.texto)]);
    expect(todo.join(' ')).not.toMatch(/exámenes/);
    expect(todo).toContain('A');
    expect(todo).not.toContain('B');
  });

  test('la portada no dice qué días faltó un registro: todos los días del aro son iguales', () => {
    const trazos = laminasDeLaRevision(informe(), C).laminas[0]!.piezas.filter((p): p is Extract<Pieza, { t: 'trazo' }> => p.t === 'trazo');
    // Una marca por día, y la pista encendida pareja en cada semana del período.
    expect(trazos.filter((p) => p.d.includes('L') && p.color !== C.senal)).toHaveLength(31);
    // Cinco semanas: los cinco arcos del mismo radio, del mismo color y del mismo grosor. Lo demás en arco es la raya del profesional.
    const arcos = trazos.filter((p) => p.d.includes('A'));
    const pista = arcos.filter((p) => p.color !== C.senal);
    expect(pista.map((p) => [p.color, p.grosor, p.d.split('A')[1]!.split(' ')[0]])).toEqual(Array.from({ length: 5 }, () => [C.nutricion2, pista[0]!.grosor, pista[0]!.d.split('A')[1]!.split(' ')[0]]));
    // Con otros registros, la misma portada.
    const base = informe();
    const otros = informe({ chartData: { ...base.chartData!, charts: [{ ...base.chartData!.charts[0]!, series: [{ ...base.chartData!.charts[0]!.series[0]!, values: valoresDeLosPuntos([['2026-11-30', 900]], P) }] }] }, progress: { ...base.progress, consistency: null } });
    expect(laminasDeLaRevision(otros, C).laminas[0]!.piezas).toEqual(laminasDeLaRevision(base, C).laminas[0]!.piezas);
  });

  test.each([
    ['2026-10-11', 3],
    ['2026-09-10', 4],
    ['2025-12-10', 13],
  ])('la portada desde el %s: la pista se ve partida en sus meses', (start, partes) => {
    const portada = laminasDeLaRevision(informe({ period: { start, end: P.end, timeZone: 'America/Argentina/Buenos_Aires' } }), C).laminas[0]!;
    const pista = portada.piezas.filter((p): p is Extract<Pieza, { t: 'trazo' }> => p.t === 'trazo' && p.color === C.nutricion2);
    expect(pista).toHaveLength(partes);
    const puntas = pista.map((p) => p.d.match(/-?[\d.]+/g)!.map(Number)).map((n) => ({ a: [n[0]!, n[1]!], b: [n[n.length - 2]!, n[n.length - 1]!] }));
    // Entre la punta redonda de una y la de la otra queda fondo a la vista.
    puntas.slice(1).forEach((s, i) => expect(Math.hypot(s.a[0]! - puntas[i]!.b[0]!, s.a[1]! - puntas[i]!.b[1]!) - pista[0]!.grosor).toBeGreaterThan(8));
  });

  test('en la portada, la raya del profesional no toca la pista ni la tapa su letra', () => {
    const { piezas } = laminasDeLaRevision(informe(), C).laminas[0]!;
    const radioDe = (p: Extract<Pieza, { t: 'trazo' }>) => Number(p.d.split('A')[1]!.split(' ')[0]);
    const arcos = piezas.filter((p): p is Extract<Pieza, { t: 'trazo' }> => p.t === 'trazo' && p.d.includes('A'));
    const [pista, raya] = [arcos.find((p) => p.color === C.nutricion2)!, arcos.find((p) => p.color === C.senal)!];
    const corona = piezas.find((p): p is Extract<Pieza, { t: 'circulo' }> => p.t === 'circulo' && p.borde === C.aroRaya)!;
    const letra = piezas.find((p): p is Extract<Pieza, { t: 'circulo' }> => p.t === 'circulo' && p.relleno === C.senal)!;
    expect(radioDe(pista) - radioDe(raya)).toBeGreaterThan((pista.grosor + raya.grosor) / 2);
    expect(radioDe(raya) - Math.hypot(letra.x - corona.x, letra.y - corona.y)).toBeGreaterThan(letra.r + raya.grosor / 2);
  });

  test('en la portada, las marcas de los días son finas y las fechas van por fuera de ellas', () => {
    const { piezas } = laminasDeLaRevision(informe(), C).laminas[0]!;
    const corona = piezas.find((p): p is Extract<Pieza, { t: 'circulo' }> => p.t === 'circulo' && p.borde === C.aroRaya)!;
    const lejos = (x: number, y: number) => Math.hypot(x - corona.x, y - corona.y);
    const marcas = piezas.filter((p): p is Extract<Pieza, { t: 'trazo' }> => p.t === 'trazo' && p.d.includes('L') && p.color !== C.senal);
    for (const m of marcas) expect(m.grosor).toBeLessThan(4);
    const punta = Math.max(...marcas.map((m) => lejos(...(m.d.split('L')[1]!.split(' ').map(Number) as [number, number]))));
    const fechas = piezas.filter((p): p is Texto => p.t === 'texto' && p.letra === 'dato' && /^\d{1,2}( [a-z]{3})?$/.test(p.texto));
    expect(fechas.length).toBeGreaterThan(2);
    for (const f of fechas) {
      const c = caja(f);
      const [x, y] = [Math.min(Math.max(corona.x, c.x0), c.x1), Math.min(Math.max(corona.y, c.y0), c.y1)];
      expect([f.texto, lejos(x, y) > punta]).toEqual([f.texto, true]);
    }
  });

  test('la constancia prende tantos tramos como hubo, sobre su base', () => {
    const l = laminasDeLaRevision(informe(), C).laminas.find((x) => x.nombre === 'Tu constancia')!;
    const tramos = l.piezas.filter((p) => p.t === 'trazo');
    expect(tramos).toHaveLength(31);
    expect(tramos.filter((p) => p.t === 'trazo' && p.color === C.nutricion2)).toHaveLength(26);
  });

  test('un texto largo se achica; si igual no entra, se corta en una palabra y se nota', () => {
    expect(queEntre('Corto', 'texto', [54, 38], 900, 2)).toEqual({ tamano: 54, renglones: ['Corto'] });
    const { tamano, renglones } = queEntre('una palabra y otra '.repeat(60), 'texto', [54, 38], 900, 3);
    expect(tamano).toBe(38);
    expect(renglones).toHaveLength(3);
    expect(renglones[2]).toMatch(/(una|palabra|y|otra)…$/);
    expect(enRenglones('a'.repeat(200), 'texto', 50, 900).every((r) => anchoDe(r, 'texto', 50) <= 910)).toBe(true);
  });

  test('un gráfico guardado sin su ejercicio toma el nombre del catálogo', () => {
    const ID = '11111111-1111-4111-8111-111111111111';
    const graph = { kind: 'CUSTOM', title: 'Carga, repeticiones y RIR', series: [{ metricId: 'entrenamiento.carga', exerciseKey: `e:${ID}`, setIndex: 1 }] } as unknown as Parameters<typeof claveDelGraficoDelInforme>[0];
    const base = informe();
    const suyo = informe({
      area: 'TRAINING',
      findings: [{ ...base.findings[0]!, evidence: { kind: 'CHARTS', period: P, charts: [{ graph, availability: 'AVAILABLE' }] } }],
      chartData: { dataAsOf: '2026-12-09', charts: [{ key: claveDelGraficoDelInforme(graph), title: 'Carga, repeticiones y RIR', period: P, series: [{ metricId: 'entrenamiento.carga', label: 'carga registrada en la serie', unit: 'kg', values: valoresDeLosPuntos([['2026-12-01', 60]], P) }] }] },
    });
    expect(ejerciciosSinNombrar(suyo)).toEqual([ID]);
    const dice = laminasDeLaRevision(suyo, C, (id) => (id === ID ? 'Sentadilla con barra' : null)).laminas[1]!;
    expect(textos(dice).map((t) => t.texto)).toContain('Sentadilla con barra');
    expect(dice.paraLeer).toMatch(/Sentadilla con barra, Carga registrada en la serie 1/);
  });

  test('el archivo no lleva el nombre de nadie', () => {
    expect(archivoDeLaLamina({ area: 'NUTRITION' }, 1)).toBe('revision-de-nutricion-2.png');
  });
});
