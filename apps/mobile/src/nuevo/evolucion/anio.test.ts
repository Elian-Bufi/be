import { describe, expect, test } from '@jest/globals';
import { tomasDelPeriodo } from '@be/domain';
import { serieDeLaMedida } from '../../serie-de-la-medida';
import { leerMiAnio, tramosAnteriores, unirTramos, type ApiDelAnio, type DatosDeEvolucion } from './anio';

type Serie = DatosDeEvolucion['metrics'][number];
const PROTOCOLO = { a: 'isak-1', b: 'isak-2' };

function punto(dia: string, value: number, grupo = 'cmp-1', id = dia): Serie['series'][number] {
  return {
    occurredAt: `${dia}T12:00:00.000Z`,
    recordedAt: `${dia}T13:00:00.000Z`,
    value,
    unit: 'cm',
    sourceEvaluationId: `ev-${id}`,
    sourceId: `m-${id}`,
    dataClass: 'MEASURED',
    comparabilityGroup: grupo,
    correctionState: 'EFFECTIVE',
    incomparableWithPrevious: [],
  };
}
const grupo = (nombre: string, protocolo = PROTOCOLO.a, unit = 'cm') => ({ comparabilityGroup: nombre, protocolVersionId: protocolo, protocolName: protocolo, methodVersionId: null, unit });
const hueco = (from: string, to: string, days: number) => ({ from, to, state: 'NO_DATA' as const, days });
const tramo = (start: string, end: string, metrics: Serie[] = [], partialView = false): DatosDeEvolucion => ({
  adviseeId: 'p-1',
  period: { start, end, timeZone: 'America/Argentina/Buenos_Aires' },
  metrics,
  partialView,
  honesty: { interpolated: false, imputed: false, carriedForward: false },
});
const cintura = (series: Serie['series'], groups: Serie['comparability']['groups'], gaps: Serie['gaps'] = []): Serie => ({ metricCode: 'perimetro-cintura', series, gaps, comparability: { groups } });

describe('Los tramos del año', () => {
  test('tres tramos de 92 días, seguidos y sin pisarse, hasta completar un año', () => {
    const t = tramosAnteriores('2026-09-27');
    expect(t).toEqual([
      { periodStart: '2026-06-27', periodEnd: '2026-09-26' },
      { periodStart: '2026-03-27', periodEnd: '2026-06-26' },
      { periodStart: '2025-12-25', periodEnd: '2026-03-26' },
    ]);
  });
});

describe('Unir los tramos', () => {
  test('el período va del primer día al último y las tomas quedan en orden, vengan como vengan', () => {
    const u = unirTramos([
      tramo('2026-07-01', '2026-09-30', [cintura([punto('2026-08-10', 79)], [grupo('cmp-1')])]),
      tramo('2026-04-01', '2026-06-30', [cintura([punto('2026-05-10', 81)], [grupo('cmp-1')])]),
    ]);
    expect(u.period).toEqual({ start: '2026-04-01', end: '2026-09-30', timeZone: 'America/Argentina/Buenos_Aires' });
    expect(tomasDelPeriodo(u).map((t) => t.fecha)).toEqual(['2026-05-10', '2026-08-10']);
    expect(serieDeLaMedida(u, 'perimetro-cintura', null).observaciones.map((o) => o.punto.value)).toEqual([81, 79]);
  });

  test('el mismo número de grupo en dos tramos no los hace comparables: manda el protocolo, el método y la unidad', () => {
    const u = unirTramos([
      tramo('2026-04-01', '2026-06-30', [cintura([punto('2026-05-10', 81, 'cmp-1')], [grupo('cmp-1', PROTOCOLO.a)])]),
      tramo('2026-07-01', '2026-09-30', [cintura([punto('2026-08-10', 79, 'cmp-1')], [grupo('cmp-1', PROTOCOLO.b)])]),
    ]);
    const [antes, despues] = u.metrics[0]!.series;
    expect(antes!.comparabilityGroup).not.toBe(despues!.comparabilityGroup);
    expect(despues!.incomparableWithPrevious).toEqual(['PROTOCOL']);
    const s = serieDeLaMedida(u, 'perimetro-cintura', null);
    expect(s.observaciones).toHaveLength(1);
    expect(s.enOtrosGrupos).toBe(1);
  });

  test('el mismo grupo con otro número en cada tramo sigue siendo el mismo', () => {
    const u = unirTramos([
      tramo('2026-04-01', '2026-06-30', [cintura([punto('2026-05-10', 81, 'cmp-4')], [grupo('cmp-4')])]),
      tramo('2026-07-01', '2026-09-30', [cintura([punto('2026-08-10', 79, 'cmp-1')], [grupo('cmp-1')])]),
    ]);
    expect(new Set(u.metrics[0]!.series.map((p) => p.comparabilityGroup)).size).toBe(1);
    expect(u.metrics[0]!.comparability.groups).toHaveLength(1);
    expect(u.metrics[0]!.series[1]!.incomparableWithPrevious).toEqual([]);
  });

  test('un tramo sin la medida es un hueco entero, y dos huecos pegados son uno solo', () => {
    const u = unirTramos([
      tramo('2026-04-01', '2026-06-30'),
      tramo('2026-07-01', '2026-09-30', [cintura([punto('2026-08-10', 79)], [grupo('cmp-1')], [hueco('2026-07-01', '2026-08-09', 40), hueco('2026-08-11', '2026-09-30', 51)])]),
    ]);
    expect(u.metrics[0]!.gaps).toEqual([hueco('2026-04-01', '2026-08-09', 131), hueco('2026-08-11', '2026-09-30', 51)]);
  });

  test('si un tramo es una vista parcial, el año también lo es', () => {
    expect(unirTramos([tramo('2026-04-01', '2026-06-30', [], true), tramo('2026-07-01', '2026-09-30')]).partialView).toBe(true);
  });
});

describe('Leer el año', () => {
  const ok = (data: DatosDeEvolucion) => ({ ok: true as const, datos: { data } });

  test('pide los últimos 90 días y tres tramos más, y los une', async () => {
    const pedidos: unknown[] = [];
    const api: ApiDelAnio = {
      miEvolucionAntropometrica: async (_t, p) => {
        pedidos.push(p);
        return ok(p ? tramo(p.periodStart, p.periodEnd) : tramo('2026-09-27', '2026-12-25'));
      },
    };
    const r = await leerMiAnio(api, 't');
    expect(pedidos).toHaveLength(4);
    expect(r.ok && r.datos.period).toEqual({ start: '2025-12-25', end: '2026-12-25', timeZone: 'America/Argentina/Buenos_Aires' });
  });

  test('sin acceso no pide nada más', async () => {
    let pedidos = 0;
    const negado = { ok: false as const, tipo: 'API' as const, status: 403, codigo: 'ACTION_FORBIDDEN', issues: [] };
    const api: ApiDelAnio = {
      miEvolucionAntropometrica: async () => {
        pedidos++;
        return negado as never;
      },
    };
    expect(await leerMiAnio(api, 't')).toBe(negado);
    expect(pedidos).toBe(1);
  });

  test('si falla un tramo, falla la lectura: no se muestra un año con un agujero', async () => {
    const caida = { ok: false as const, tipo: 'RED' as const };
    const api: ApiDelAnio = {
      miEvolucionAntropometrica: async (_t, p) => (p?.periodEnd === '2026-06-26' ? (caida as never) : ok(p ? tramo(p.periodStart, p.periodEnd) : tramo('2026-09-27', '2026-12-25'))),
    };
    expect(await leerMiAnio(api, 't')).toBe(caida);
  });
});
