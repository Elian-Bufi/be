/**
 * Quién ve qué: la tabla sale de lo que la API informa, y nunca dice que algo se ve si hoy no se ve. Los casos son los de la
 * muestra: quien tiene un solo profesional en las tres áreas, quien tiene dos y a uno todavía no le dio permiso, un vínculo
 * en pausa, uno terminado y quien retiró el permiso de datos de salud.
 */
import { describe, expect, test } from '@jest/globals';
import type { ConsentimientoPropio, Vinculo } from '@be/domain';
import type { Cosa, Propuesta } from '../../compartir-en-el-telefono';
import { areasEnUnaFrase, caminoPara, cuantasVe, deACuatro, filasDeLaTabla, iniciales, loQueFalta, nombreDePila, nombresDeLasColumnas, quienVe, rutaDeLoQueFalta, type LecturasDeQuienVe } from './quien-ve';

const JULIETA = { identityId: 'p-julieta', displayName: 'Lic. Julieta Arce' };
const ESTEBAN = { identityId: 'p-esteban', displayName: 'Prof. Esteban I.' };
const YO = { identityId: 'yo', displayName: 'Inés' };
const dia = (iso: string) => iso.slice(0, 10);
const ETIQUETA = { NUTRICION: 'Nutrición', ENTRENAMIENTO: 'Entrenamiento', ANTROPOMETRIA: 'Antropometría' } as const;
type Area = keyof typeof ETIQUETA;

const vinculo = (id: string, professional: typeof JULIETA, area: Area, x: Partial<Vinculo> = {}): Vinculo =>
  ({ relationshipId: id, version: '1', professional, advisee: YO, scope: { code: area, label: ETIQUETA[area] }, purpose: 'x', relationshipState: 'ACEPTADO', consentState: 'ACTIVE', accessMode: 'CONTEXTUAL', acceptedAt: '2026-09-02T12:00:00Z', pausedBy: null, ...x }) as unknown as Vinculo;
const cosa = (x: Record<string, unknown>): Cosa => ({ given: true, since: '2026-09-02T12:00:00Z', offered: false, preselected: false, textId: 't', ...x }) as unknown as Cosa;
const salud = (given = true) => cosa({ kind: 'HEALTH_DATA', key: 'HEALTH_DATA', given, offered: !given, since: given ? '2026-09-02T12:00:00Z' : null });
const area = (v: Vinculo, given = true) => cosa({ kind: 'AREA_CONSENT', key: `AREA_CONSENT:${v.relationshipId}`, relationshipId: v.relationshipId, professional: v.professional, scope: v.scope, given, offered: !given, since: given ? '2026-09-02T12:00:00Z' : null });
const resumen = (para: typeof JULIETA, de: Area, x: Record<string, unknown> = {}) => cosa({ kind: 'SUMMARY', key: `SUMMARY:${para.identityId}:${de}`, recipient: para, area: de, from: [], level: 'SUMMARY_AND_PLAN', givenLevel: 'SUMMARY_AND_PLAN', ...x });
const habitos = (para: typeof JULIETA, given: boolean) => cosa({ kind: 'HABITS', key: `HABITS:${para.identityId}`, recipient: para, given, offered: !given, since: given ? '2026-09-02T12:00:00Z' : null });
const comidas = (v: Vinculo, given: boolean) => cosa({ kind: 'VISUAL_EVIDENCE', key: `VISUAL_EVIDENCE:${v.relationshipId}`, professional: v.professional, relationshipId: v.relationshipId, given, offered: !given, since: null });
const permiso = (v: Vinculo): ConsentimientoPropio => ({ consentId: `c-${v.relationshipId}`, relationshipId: v.relationshipId, state: 'ACTIVE' }) as unknown as ConsentimientoPropio;
const lecturas = (vinculos: Vinculo[], items: Cosa[], consentimientos: ConsentimientoPropio[] = []): LecturasDeQuienVe => ({ propuesta: { relationshipId: null, version: 'v', items, texts: [] } as unknown as Propuesta, vinculos, consentimientos, historia: null });

describe('dos profesionales, y a uno le falta el permiso', () => {
  const n = vinculo('v-n', JULIETA, 'NUTRICION');
  const e = vinculo('v-e', ESTEBAN, 'ENTRENAMIENTO', { consentState: 'REQUIRED', accessMode: 'BLOCKED', acceptedAt: '2026-12-25T12:00:00Z' });
  const items = [salud(), area(n), area(e, false), resumen(ESTEBAN, 'NUTRICION', { given: true }), habitos(JULIETA, true), habitos(ESTEBAN, false), comidas(n, false)];
  const lista = quienVe(lecturas([e, n], items, [permiso(n)]), dia);
  const [esteban, julieta] = [lista.find((p) => p.id === ESTEBAN.identityId)!, lista.find((p) => p.id === JULIETA.identityId)!];

  test('van en orden de nombre, y cada uno con lo suyo', () => {
    expect(lista.map((p) => p.nombre)).toEqual(['Lic. Julieta Arce', 'Prof. Esteban I.']);
    expect(julieta.cosas.map((c) => c.fila)).toEqual(['AREA:NUTRICION', 'HABITOS', 'COMIDAS']);
    expect(esteban.cosas.map((c) => c.fila)).toEqual(['AREA:NUTRICION', 'AREA:ENTRENAMIENTO', 'HABITOS']);
  });

  test('compartido no es visto: sin el permiso de su área, Esteban no ve el resumen que se le dio', () => {
    const r = esteban.cosas.find((c) => c.fila === 'AREA:NUTRICION')!;
    expect([r.compartido, r.loVe, r.porQueNoSeVe]).toEqual([true, false, 'area']);
    expect(r.estado).toBe('Compartido. Hasta que compartas tus datos de Entrenamiento, no ve esto.');
    expect(caminoPara(r, esteban, true)).toEqual({ a: 'permisos', vinculoId: 'v-e' });
    expect(cuantasVe(esteban)).toEqual({ ve: 0, de: 3 });
  });

  test('lo que ve dice desde cuándo, y cada cosa se retira con su operación', () => {
    const [suArea, susHabitos] = julieta.cosas;
    expect([suArea!.estado, suArea!.enCorto, suArea!.retiro]).toEqual(['Los ve desde el 2026-09-02', 'su área', { por: 'consentimiento', consentId: 'c-v-n' }]);
    expect(susHabitos!.retiro).toEqual({ por: 'clave', key: 'HABITS:p-julieta' });
    expect(cuantasVe(julieta)).toEqual({ ve: 2, de: 3 });
  });

  test('lo que falta para que pueda acompañar es el área, no las fotos', () => {
    expect(loQueFalta(esteban, true)).toMatchObject({ salud: false, areas: ['Entrenamiento'], enParte: false });
    expect(loQueFalta(julieta, true)).toBeNull();
    expect(loQueFalta(julieta, false)).toMatchObject({ salud: true, areas: [] });
  });

  test('si faltan dos áreas, se dicen las dos y se comparten en una sola pantalla', () => {
    const [n, e, a] = [vinculo('v-1', JULIETA, 'NUTRICION', { consentState: 'REQUIRED', accessMode: 'BLOCKED' }), vinculo('v-2', JULIETA, 'ENTRENAMIENTO'), vinculo('v-3', JULIETA, 'ANTROPOMETRIA', { consentState: 'REQUIRED', accessMode: 'BLOCKED' })];
    const [p] = quienVe(lecturas([n, e, a], [salud(), area(n, false), area(e), area(a, false)], [permiso(e)]), dia);
    const falta = loQueFalta(p!, true)!;
    expect(falta).toEqual({ salud: false, areas: ['Nutrición', 'Antropometría'], enParte: true, vinculos: ['v-1', 'v-3'] });
    expect(rutaDeLoQueFalta(falta)).toEqual({ nombre: 'consentimiento', vinculoId: 'v-1', vinculoIds: ['v-1', 'v-3'] });
    expect(loQueFalta(p!, false)).toMatchObject({ salud: true, enParte: false });
  });

  test('las filas de la tabla son las que tienen algo para alguien', () => {
    expect(filasDeLaTabla(lista)).toEqual(['AREA:NUTRICION', 'AREA:ENTRENAMIENTO', 'HABITOS', 'COMIDAS']);
  });
});

describe('un vínculo en pausa', () => {
  const v = vinculo('v-n', JULIETA, 'NUTRICION', { relationshipState: 'PAUSADO', accessMode: 'BLOCKED', pausedBy: 'ADVISEE' });

  test('lo compartido sigue compartido y hoy no se ve', () => {
    const [p] = quienVe(lecturas([v], [salud(), area(v), habitos(JULIETA, true)], [permiso(v)]), dia);
    expect(p!.cosas.map((c) => [c.fila, c.compartido, c.loVe, c.porQueNoSeVe])).toEqual([['AREA:NUTRICION', true, false, 'pausa'], ['HABITOS', true, false, 'pausa']]);
    expect(p!.cosas[0]!.accion).toBe('retirar');
    expect(caminoPara(p!.cosas[0]!, p!, true)).toEqual({ a: 'vinculo' });
    expect(areasEnUnaFrase(p!)).toBe('Nutrición (en pausa)');
  });

  test('en pausa y nunca autorizado: se dice, y no hay nada para prender', () => {
    const [p] = quienVe(lecturas([{ ...v, consentState: 'REQUIRED' } as Vinculo], [salud()]), dia);
    expect(p!.cosas).toHaveLength(1);
    expect(p!.cosas[0]).toMatchObject({ cosa: null, estado: 'En pausa: hoy no ve nada.', accion: null, retiro: null });
  });

  test('con otra área activa, lo general se ve por esa', () => {
    const e = vinculo('v-e', JULIETA, 'ENTRENAMIENTO');
    const [p] = quienVe(lecturas([v, e], [salud(), area(v), area(e), habitos(JULIETA, true)], [permiso(v), permiso(e)]), dia);
    expect(p!.cosas.map((c) => [c.fila, c.loVe])).toEqual([['AREA:NUTRICION', false], ['AREA:ENTRENAMIENTO', true], ['HABITOS', true]]);
  });
});

test('sin el permiso de datos de salud nadie ve nada, y el camino es Privacidad', () => {
  const v = vinculo('v-n', JULIETA, 'NUTRICION', { accessMode: 'BLOCKED' });
  const [p] = quienVe(lecturas([v], [salud(false), area(v), habitos(JULIETA, false)], [permiso(v)]), dia);
  expect(cuantasVe(p!)).toEqual({ ve: 0, de: 2 });
  expect(p!.cosas[0]!.porQueNoSeVe).toBe('salud');
  expect(caminoPara(p!.cosas[0]!, p!, false)).toEqual({ a: 'salud' });
  // Los hábitos, sin compartir: no se pueden dar sin ese permiso, y se dice por qué.
  expect(p!.cosas[1]!.accion).toBeNull();
  expect(p!.cosas[1]!.porQueNo).toBe('Falta tu permiso de datos de salud.');
});

test('un vínculo terminado queda al final y sin nada para prender', () => {
  const viejo = vinculo('v-viejo', ESTEBAN, 'ENTRENAMIENTO', { relationshipState: 'FINALIZADO', accessMode: 'BLOCKED', acceptedAt: '2024-10-23T12:00:00Z' });
  const hoy = vinculo('v-hoy', JULIETA, 'ENTRENAMIENTO');
  const lista = quienVe(lecturas([viejo, hoy], [salud(), area(hoy)], [permiso(viejo), permiso(hoy)]), dia);
  expect(lista.map((p) => [p.nombre, p.terminado, p.cosas.length])).toEqual([['Lic. Julieta Arce', false, 1], ['Prof. Esteban I.', true, 0]]);
});

test('quien volvió a acompañar cuenta desde el vínculo que sigue, no desde el que terminó', () => {
  const viejo = vinculo('v-1', JULIETA, 'NUTRICION', { relationshipState: 'FINALIZADO', acceptedAt: '2024-01-01T12:00:00Z' });
  const nuevo = vinculo('v-2', JULIETA, 'NUTRICION');
  const [p] = quienVe(lecturas([viejo, nuevo], [salud(), area(nuevo)], [permiso(nuevo)]), dia);
  expect([p!.areas.length, dia(p!.desde)]).toEqual([1, '2026-09-02']);
});

test('con solo el resumen compartido, se puede sumar el plan', () => {
  const v = vinculo('v-e', JULIETA, 'ENTRENAMIENTO');
  const [p] = quienVe(lecturas([v], [salud(), area(v), resumen(JULIETA, 'NUTRICION', { givenLevel: 'SUMMARY', offered: true })], [permiso(v)]), dia);
  const r = p!.cosas.find((c) => c.fila === 'AREA:NUTRICION')!;
  expect([r.titulo, r.enCorto, r.sumar, r.accion]).toEqual(['El resumen de Nutrición', 'resumen', 'Sumar el plan', 'retirar']);
});

describe('los nombres', () => {
  test('en la columna va el de pila, sin el título; si se repite, con la inicial', () => {
    expect(nombreDePila('Lic. Julieta Arce')).toBe('Julieta');
    expect(nombresDeLasColumnas([{ nombre: 'Lic. Julieta Arce' }, { nombre: 'Prof. Julieta Paz' }, { nombre: 'Esteban' }])).toEqual(['Julieta A.', 'Julieta P.', 'Esteban']);
  });
  test('las iniciales', () => {
    expect(['Lic. Julieta Arce', 'Prof. Esteban I.', 'Inés'].map(iniciales)).toEqual(['JA', 'EI', 'I']);
  });
  test('más de cuatro van en otra tabla', () => {
    expect(deACuatro([1, 2, 3, 4, 5]).map((x) => x.length)).toEqual([4, 1]);
  });
});
