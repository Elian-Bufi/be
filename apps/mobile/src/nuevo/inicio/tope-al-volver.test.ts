import { describe, expect, test } from '@jest/globals';
import type { SesionEnCurso, TiemposDeSesion } from '@be/domain';
import { queHacerConLaRecordada, type LecturasDelTope } from './tope-al-volver';

const enCurso = (draftId: string | null): LecturasDelTope['enCurso'] => async () => ({ ok: true, datos: { data: { inProgress: draftId ? ({ draftId } as SesionEnCurso) : null } } });
const tiempos = (state: TiemposDeSesion['state'], cierre?: string): LecturasDelTope['tiempos'] => async () => ({
  ok: true,
  datos: { data: { state, events: cierre ? [{ event: { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE', eventId: cierre } }] : [] } as unknown as TiemposDeSesion },
});
const falla = (status: number) => async () => ({ ok: false, tipo: 'API', status }) as never;

describe('el tope de 12 horas, al volver a entrar', () => {
  test('quedó abierta y el servidor ya no la cuenta en curso: se avisa', async () => {
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: tiempos('IN_PROGRESS') })).toBe('avisar');
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso('otra'), tiempos: tiempos('PAUSED') })).toBe('avisar');
  });
  test('ya trae el cierre por el tope: se avisa; si la dejó incompleta la persona, no', async () => {
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: tiempos('LEFT_INCOMPLETE', 'cierre-por-tope-1') })).toBe('avisar');
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: tiempos('LEFT_INCOMPLETE', 'otro-1') })).toBe('olvidar');
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: tiempos('FINISHED') })).toBe('olvidar');
  });
  test('sigue en curso, o no se pudo saber: no se dice nada', async () => {
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso('a'), tiempos: tiempos('IN_PROGRESS') })).toBe('esperar');
    expect(await queHacerConLaRecordada('a', { enCurso: falla(503), tiempos: tiempos('IN_PROGRESS') })).toBe('esperar');
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: falla(503) })).toBe('esperar');
  });
  test('es de otra persona: se olvida', async () => {
    expect(await queHacerConLaRecordada('a', { enCurso: enCurso(null), tiempos: falla(404) })).toBe('olvidar');
  });
});
