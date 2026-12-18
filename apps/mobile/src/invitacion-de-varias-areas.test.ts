/**
 * TEST-INVG-040 a 042 (DL-243, capa 3): la invitación de varias áreas en la APK. Se prueba la lógica pura
 * (`invitacion-de-varias-areas.ts`) contra una API de mentira que anota cada llamada y, leyendo el código, que las
 * pantallas la usan, con TalkBack y los dos temas.
 *
 * Mutaciones verificadas: volver a mandar a Vínculos la solicitud que ya estaba pendiente (TEST-INVG-040), mandar
 * `relationshipId: null` en lugar de `relationshipIds` (TEST-INVG-040), cambiar la clave de la aceptación sin respuesta o
 * volver a usar el grupo en el reintento (TEST-INVG-041) y nombrar el área donde ya trabajan juntos entre las que se suman
 * (TEST-INVG-041) ponen en rojo su prueba.
 *
 * Uso: cd apps/mobile && npx jest src/invitacion-de-varias-areas.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import {
  COPY,
  COPY_COMPARTIR,
  COPY_INVITACION,
  COPY_VINCULO,
  FINALIDAD_DE_ALCANCE,
  GrupoUsadoResponseSchema,
  LoQueSePuedeCompartirResponseSchema,
  VistaPreviaDelGrupoResponseSchema,
  type Alcance,
  type Resultado,
} from '@be/domain';
import { pedidoDelToque, pedidoDeUnaCosa } from './compartir-en-el-telefono';
import { aMedias, aceptados, loQueSeVe, motivoDe, rutaDeLosPermisos, todoAceptado, usarYAceptar, type ApiDelToque, type GrupoUsado, type IntentoDeUso } from './invitacion-de-varias-areas';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const leer = (archivo: string) => readFileSync(join(__dirname, archivo), 'utf8');

const ETIQUETA: Record<Alcance, string> = { NUTRICION: 'Nutrición', ENTRENAMIENTO: 'Entrenamiento', ANTROPOMETRIA: 'Antropometría' };
const alcance = (code: Alcance) => ({ code, label: ETIQUETA[code] });
const SECRETO = { code: 'ABCD-2345' };

type Estado = 'TO_REQUEST' | 'ALREADY_LINKED' | 'PENDING_REQUEST';
function vista(areas: readonly (readonly [Alcance, Estado])[], state: 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED' = 'PENDING', usedByYou = false) {
  return VistaPreviaDelGrupoResponseSchema.parse({
    data: {
      professional: { displayName: 'Lucía Gómez' },
      areas: areas.map(([code, status]) => ({ scope: alcance(code), purpose: FINALIDAD_DE_ALCANCE[code], status })),
      expiresAt: '2026-12-25T12:00:00.000Z',
      state,
      usedByYou,
    },
  }).data;
}

function grupoUsado(areas: readonly Alcance[], conVinculo: readonly Alcance[] = [], pendientes: readonly Alcance[] = []): GrupoUsado {
  return GrupoUsadoResponseSchema.parse({
    data: {
      requests: areas.map((code, i) => ({ scope: alcance(code), relationshipRequestId: `sol-${code}`, version: `v${i + 1}`, deduplicated: pendientes.includes(code) })),
      skipped: conVinculo.map((code) => ({ scope: alcance(code), reason: 'ALREADY_LINKED' })),
    },
  }).data;
}

const fallo = (codigo: string, status: number): Resultado<never> => ({ ok: false, tipo: 'API', status, codigo, issues: [] });
const sinRed: Resultado<never> = { ok: false, tipo: 'RED' } as unknown as Resultado<never>;

/** Una API de mentira: anota cada llamada y responde lo que le toca a cada solicitud, en orden. */
function apiDeMentira(usado: GrupoUsado | Resultado<never>, respuestas: Record<string, Resultado<never>[]> = {}) {
  const llamadas: string[] = [];
  const api: ApiDelToque = {
    async usarInvitacionOGrupo(_token, secreto, clave) {
      llamadas.push(`usar ${JSON.stringify(secreto)} ${clave}`);
      return 'requests' in usado ? { ok: true, datos: { data: usado } } : usado;
    },
    async aceptarSolicitud(_token, id, version, clave) {
      llamadas.push(`aceptar ${id} ${version} ${clave}`);
      const propia = respuestas[id]?.shift();
      return propia ?? { ok: true, datos: { data: { relationshipId: `vin-${id.slice(4)}` } } };
    },
  };
  return { api, llamadas };
}

function intentoDeUso(): IntentoDeUso & { registrados: Resultado<unknown>[] } {
  const registrados: Resultado<unknown>[] = [];
  return { registrados, actual: () => 'clave-uso', registrar: (r) => void registrados.push(r) };
}

function claves() {
  let n = 0;
  return () => `clave-${++n}`;
}

const noCorta = () => false;

describe('TEST-INVG-040 · un toque usa el grupo, acepta todo y abre una sola pantalla de permisos con los componentes', () => {
  test('lo que se ve: quién invita, todas sus áreas y lo que implica aceptar las que se suman', () => {
    const ve = loQueSeVe(vista([['NUTRICION', 'TO_REQUEST'], ['ENTRENAMIENTO', 'PENDING_REQUEST'], ['ANTROPOMETRIA', 'TO_REQUEST']]));
    expect(ve.teInvita).toBe('Lucía Gómez te invita a acompañarte en Nutrición, Entrenamiento y Antropometría.');
    expect(ve.confirmar).toBe(COPY_VINCULO.confirmarAceptacion('Lucía Gómez', 'Nutrición, Entrenamiento y Antropometría'));
    // La que ya estaba pendiente se dice y se acepta con el mismo botón (antes mandaba a Vínculos).
    expect(ve.yaHabiaSolicitud).toBe('En Entrenamiento ya tenías una solicitud suya pendiente: se acepta con este mismo botón.');
    expect([ve.yaTrabajanJuntos, ve.noSirve, ve.nadaParaAceptar]).toEqual([null, null, null]);
  });

  test('una invitación suelta se ve igual, con su área', () => {
    const ve = loQueSeVe(vista([['ANTROPOMETRIA', 'TO_REQUEST']]));
    expect(ve.teInvita).toBe(COPY_INVITACION.teInvita('Lucía Gómez', 'Antropometría'));
    expect(ve.confirmar).toBe(COPY_VINCULO.confirmarAceptacion('Lucía Gómez', 'Antropometría'));
    expect(loQueSeVe(vista([['NUTRICION', 'TO_REQUEST']], 'EXPIRED')).noSirve).toBe(COPY_INVITACION.vencida);
  });

  test('usa una vez y acepta cada solicitud con su versión y su propia clave, también la deduplicada', async () => {
    const { api, llamadas } = apiDeMentira(grupoUsado(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], [], ['ENTRENAMIENTO']));
    const uso = intentoDeUso();
    const r = await usarYAceptar({ api, token: 't', secreto: SECRETO, uso, nuevaClave: claves(), cortar: noCorta });
    expect(llamadas).toEqual([
      'usar {"code":"ABCD-2345"} clave-uso',
      'aceptar sol-NUTRICION v1 clave-1',
      'aceptar sol-ENTRENAMIENTO v2 clave-2',
      'aceptar sol-ANTROPOMETRIA v3 clave-3',
    ]);
    expect(uso.registrados).toHaveLength(1);
    if (r.tipo !== 'usado') throw new Error(r.tipo);
    expect(todoAceptado(r.toque)).toBe(true);
    expect(aceptados(r.toque)).toEqual(['vin-NUTRICION', 'vin-ENTRENAMIENTO', 'vin-ANTROPOMETRIA']);
    // Una sola pantalla de permisos, con todos los componentes; «Atrás» vuelve al primero.
    expect(rutaDeLosPermisos(aceptados(r.toque))).toEqual({ nombre: 'consentimiento', vinculoId: 'vin-NUTRICION', vinculoIds: ['vin-NUTRICION', 'vin-ENTRENAMIENTO', 'vin-ANTROPOMETRIA'], recienAceptado: true });
    // Con una sola área (una suelta), la de siempre: sin `vinculoIds`.
    expect(rutaDeLosPermisos(['vin-1'])).toEqual({ nombre: 'consentimiento', vinculoId: 'vin-1', recienAceptado: true });
    expect(rutaDeLosPermisos([])).toBeNull();
  });

  test('la pantalla de permisos lee y escribe con `relationshipIds` (API-CMP-01 y 02), no con `relationshipId: null`', () => {
    const ids = ['vin-NUTRICION', 'vin-ANTROPOMETRIA'];
    const p = LoQueSePuedeCompartirResponseSchema.parse({
      data: {
        relationshipId: null,
        relationshipIds: ids,
        version: 'pabc',
        items: [{ kind: 'HEALTH_DATA', key: 'HEALTH_DATA', given: false, since: null, offered: true, preselected: true, textId: 'a3' }],
        texts: [{ id: 'a3', kind: 'HEALTH_DATA', title: 'A3', text: 'A3', textHash: 'a'.repeat(64), effectiveFrom: '2026-11-01T00:00:00.000Z', approval: 'APPROVED' }],
      },
    }).data;
    expect(pedidoDelToque(p, new Set(['HEALTH_DATA']))).toEqual({ relationshipIds: ids, expectedVersion: 'pabc', acceptedTextIds: ['a3'], choices: ['HEALTH_DATA'] });
    expect(pedidoDeUnaCosa(p, p.items[0]!)).not.toHaveProperty('relationshipId');
    expect(COPY_COMPARTIR.introDeVariasAreas('Lucía Gómez', ['NUTRICION', 'ANTROPOMETRIA'])).toContain('te va a acompañar en Nutrición y Antropometría.');
  });

  test('las pantallas: la invitación usa API-INV-08 y 09 y abre los permisos con los componentes; la de permisos los pide todos', () => {
    const invitacion = leer('pantallas/invitacion.tsx');
    expect(invitacion).toContain('api.verInvitacionOGrupo(token, s)');
    expect(invitacion).toContain('usarYAceptar({ api, token, secreto, uso: usar, nuevaClave: nuevaClaveDeIdempotencia, cortar: sesionPerdida, previo })');
    expect(invitacion).toContain("ir({ nombre: 'consentimiento', vinculoId: permisos.vinculoId, vinculoIds: permisos.vinculoIds, recienAceptado: true }, 'reemplazar')");
    // Las operaciones de antes (API-INV-04 y 05) ya no se usan: la nueva lee también las sueltas.
    expect(invitacion).not.toMatch(/api\.(verInvitacion|usarInvitacion)\(/);
    // La deduplicada ya no manda a Vínculos sin aceptar.
    expect(invitacion).not.toContain("'version' in solicitud");
    const permisos = leer('pantallas/consentimiento.tsx');
    expect(permisos).toContain('api.loQueSePuedeCompartir(token, componentes)');
    expect(permisos).toContain('C.introDeVariasAreas(');
    expect(leer('../App.tsx')).toContain('vinculoIds={ruta.vinculoIds}');
    // «Atrás» desde la de varios componentes vuelve a Vínculos, donde están todos.
    expect(leer('navegacion.ts')).toContain("ruta.vinculoIds && ruta.vinculoIds.length > 1 ? { nombre: 'vinculos' }");
  });
});

describe('TEST-INVG-041 · el área donde ya trabajan juntos y la aceptación que falla a la mitad', () => {
  test('donde ya trabajan juntos se dice tal cual, y no entra entre las que se suman', () => {
    const ve = loQueSeVe(vista([['NUTRICION', 'TO_REQUEST'], ['ENTRENAMIENTO', 'ALREADY_LINKED'], ['ANTROPOMETRIA', 'TO_REQUEST']]));
    expect(ve.teInvita).toBe('Lucía Gómez te invita a acompañarte en Nutrición, Entrenamiento y Antropometría.');
    expect(ve.yaTrabajanJuntos).toBe('En Entrenamiento ya trabajan juntos.');
    expect(ve.confirmar).toBe(COPY_VINCULO.confirmarAceptacion('Lucía Gómez', 'Nutrición y Antropometría'));
    // En todas: sin el botón, y se dice por qué.
    const todas = loQueSeVe(vista([['NUTRICION', 'ALREADY_LINKED'], ['ANTROPOMETRIA', 'ALREADY_LINKED']]));
    expect([todas.confirmar, todas.yaTrabajanJuntos, todas.nadaParaAceptar]).toEqual([null, null, COPY_INVITACION.nadaParaAceptar]);
    expect(loQueSeVe(vista([['NUTRICION', 'ALREADY_LINKED']])).nadaParaAceptar).toBe(COPY_INVITACION.yaVinculados);
  });

  test('una que la API rechaza queda en Vínculos; las demás se aceptan y quedan; nada se deshace', async () => {
    const { api, llamadas } = apiDeMentira(grupoUsado(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']), { 'sol-ENTRENAMIENTO': [fallo('VERSION_CONFLICT', 409)] });
    const r = await usarYAceptar({ api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave: claves(), cortar: noCorta });
    if (r.tipo !== 'usado') throw new Error(r.tipo);
    expect(todoAceptado(r.toque)).toBe(false);
    // Solo se usó y se aceptó: ninguna llamada que deshaga lo aceptado.
    expect(llamadas.map((l) => l.split(' ')[0])).toEqual(['usar', 'aceptar', 'aceptar', 'aceptar']);
    const m = aMedias(r.toque);
    expect(m.lineas).toEqual([COPY_INVITACION.aMedias.hecho(['Nutrición', 'Antropometría']), COPY_INVITACION.aMedias.enVinculos(['Entrenamiento'])]);
    expect(m.lineas[1]).toBe('La solicitud de Entrenamiento quedó en Vínculos: si sigue pendiente, la aceptás ahí.');
    expect(m.reintentar).toBe(false);
    // «Seguir con los permisos», de lo que quedó aceptado.
    expect(rutaDeLosPermisos(m.permisos)?.vinculoIds).toEqual(['vin-NUTRICION', 'vin-ANTROPOMETRIA']);
  });

  test('sin respuesta: esa conserva su clave, las que siguen esperan, y el reintento no vuelve a usar el grupo', async () => {
    const { api, llamadas } = apiDeMentira(grupoUsado(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']), { 'sol-ENTRENAMIENTO': [sinRed] });
    const nuevaClave = claves();
    const r = await usarYAceptar({ api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave, cortar: noCorta });
    if (r.tipo !== 'usado') throw new Error(r.tipo);
    expect(llamadas).toEqual(['usar {"code":"ABCD-2345"} clave-uso', 'aceptar sol-NUTRICION v1 clave-1', 'aceptar sol-ENTRENAMIENTO v2 clave-2']);
    const m = aMedias(r.toque);
    expect(m.lineas).toEqual([COPY_INVITACION.aMedias.hecho(['Nutrición']), COPY_INVITACION.aMedias.porReintentar(['Entrenamiento', 'Antropometría'])]);
    expect(m.reintentar).toBe(true);
    // «Reintentar lo que falta»: la de Entrenamiento con la MISMA clave (no se sabe si pasó); la de Antropometría, la suya.
    llamadas.length = 0;
    const otra = await usarYAceptar({ api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave, cortar: noCorta, previo: r.toque });
    expect(llamadas).toEqual(['aceptar sol-ENTRENAMIENTO v2 clave-2', 'aceptar sol-ANTROPOMETRIA v3 clave-3']);
    if (otra.tipo !== 'usado') throw new Error(otra.tipo);
    expect(todoAceptado(otra.toque)).toBe(true);
    expect(aceptados(otra.toque)).toEqual(['vin-NUTRICION', 'vin-ENTRENAMIENTO', 'vin-ANTROPOMETRIA']);
  });

  test('un fallo del servicio se reintenta con otra clave; la sesión perdida corta; un uso rechazado no cambia nada', async () => {
    const pasajero = apiDeMentira(grupoUsado(['NUTRICION', 'ANTROPOMETRIA']), { 'sol-NUTRICION': [fallo('INTERNAL_ERROR', 500)] });
    const nuevaClave = claves();
    const r = await usarYAceptar({ api: pasajero.api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave, cortar: noCorta });
    if (r.tipo !== 'usado') throw new Error(r.tipo);
    expect(r.toque.solicitudes.map((x) => x.estado)).toEqual([{ tipo: 'por-aceptar', clave: 'clave-3' }, { tipo: 'aceptada', relationshipId: 'vin-ANTROPOMETRIA' }]);

    const sesion = apiDeMentira(grupoUsado(['NUTRICION', 'ANTROPOMETRIA']), { 'sol-NUTRICION': [fallo('SESSION_EXPIRED', 401)] });
    const cortado = await usarYAceptar({ api: sesion.api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave: claves(), cortar: (x) => !x.ok && x.tipo === 'API' && x.codigo === 'SESSION_EXPIRED' });
    expect(cortado).toEqual({ tipo: 'cortado' });
    expect(sesion.llamadas).toHaveLength(2);

    const conflicto = fallo('RESOURCE_CONFLICT', 409);
    const rechazado = apiDeMentira(conflicto);
    const uso = intentoDeUso();
    const sinUsar = await usarYAceptar({ api: rechazado.api, token: 't', secreto: SECRETO, uso, nuevaClave: claves(), cortar: noCorta });
    expect(sinUsar).toEqual({ tipo: 'sin-usar', resultado: conflicto });
    expect(uso.registrados).toEqual([conflicto]);
    expect(rechazado.llamadas).toHaveLength(1);
    // El mismo 404 para todo lo que no se revela; un 409 con varias áreas lo dice en plural.
    expect(motivoDe(fallo('RESOURCE_NOT_FOUND', 404))).toBe(COPY_INVITACION.noEncontrada);
    expect(motivoDe(conflicto, 3)).toBe(COPY_INVITACION.nadaParaAceptar);
    expect(motivoDe(conflicto)).toBe(COPY_INVITACION.yaVinculados);
    expect(motivoDe(sinRed)).toBe(COPY.resultadoIncierto);
  });

  test('las áreas salteadas al usar (ya trabajan juntos) se dicen en el resumen a medias', async () => {
    const { api } = apiDeMentira(grupoUsado(['NUTRICION', 'ANTROPOMETRIA'], ['ENTRENAMIENTO']), { 'sol-ANTROPOMETRIA': [fallo('INVALID_STATE_TRANSITION', 422)] });
    const r = await usarYAceptar({ api, token: 't', secreto: SECRETO, uso: intentoDeUso(), nuevaClave: claves(), cortar: noCorta });
    if (r.tipo !== 'usado') throw new Error(r.tipo);
    expect(aMedias(r.toque).lineas).toEqual([COPY_INVITACION.aMedias.hecho(['Nutrición']), COPY_INVITACION.aMedias.enVinculos(['Antropometría']), COPY_INVITACION.yaTrabajanJuntos(['Entrenamiento'])]);
  });

  test('los textos, en criollo y sin palabras prohibidas; toda acción es un botón, con los colores del tema', () => {
    const A = COPY_INVITACION.aMedias;
    const textos = [
      A.titulo,
      A.hecho(['Nutrición']),
      A.porReintentar(['Nutrición']),
      A.enVinculos(['Nutrición', 'Antropometría']),
      A.reintentar,
      A.seguirConLosPermisos,
      A.irAVinculos,
      COPY_INVITACION.yaHabiaSolicitud(['Nutrición']),
      COPY_INVITACION.nadaParaAceptar,
      COPY_COMPARTIR.introDeVariasAreas('Lucía', ['NUTRICION', 'ENTRENAMIENTO']),
    ];
    for (const t of textos) expect(t).not.toMatch(/cumplimiento|adherencia|volumen|asesorad|%/i);
    const pantalla = leer('pantallas/invitacion.tsx');
    // Toda acción es un botón (DL-246): ninguno como enlace, ningún Pressable suelto, ningún color propio.
    expect(pantalla).not.toContain('tipo="enlace"');
    expect(pantalla).not.toContain('<Pressable');
    expect(pantalla).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(pantalla).toContain('<Boton texto={COPY_INVITACION.aMedias.reintentar}');
    expect(pantalla).toContain('texto={COPY_INVITACION.aMedias.seguirConLosPermisos}');
    // El resumen a medias va en un aviso, que TalkBack anuncia por su título.
    expect(pantalla).toContain('<Aviso tipo="info" titulo={COPY_INVITACION.aMedias.titulo}>');
  });
});

describe('TEST-INVG-042 · la usó esta misma persona y cerró la app antes de aceptar todo: lo que falta, en Vínculos', () => {
  test('con USED y usedByYou, «Ya la usaste» y el botón a Vínculos; sin el botón de aceptar', () => {
    const ve = loQueSeVe(vista([['NUTRICION', 'PENDING_REQUEST'], ['ANTROPOMETRIA', 'PENDING_REQUEST']], 'USED', true));
    expect(ve.yaLaUsaste).toBe(true);
    expect(ve.noSirve).toBe(COPY_INVITACION.yaLaUsaste);
    expect(COPY_INVITACION.yaLaUsaste).toBe('Ya la usaste: lo que falta lo aceptás en Vínculos.');
  });
  test('usada por otra persona (usedByYou false): el mensaje de siempre, sin revelar quién', () => {
    const ve = loQueSeVe(vista([['NUTRICION', 'TO_REQUEST']], 'USED', false));
    expect(ve.yaLaUsaste).toBe(false);
    expect(ve.noSirve).toBe(COPY_INVITACION.usada);
    // Pendiente, usedByYou no cambia nada.
    expect(loQueSeVe(vista([['NUTRICION', 'TO_REQUEST']])).yaLaUsaste).toBe(false);
  });
  test('la pantalla: con yaLaUsaste, un aviso con «Ir a Vínculos» como botón, antes del aviso de error', () => {
    const pantalla = leer('pantallas/invitacion.tsx');
    const usada = pantalla.indexOf('{ve.yaLaUsaste ? (');
    expect(usada).toBeGreaterThan(-1);
    expect(pantalla.indexOf('<Boton texto={COPY_INVITACION.aMedias.irAVinculos} onPress={irAVinculos} />', usada)).toBeGreaterThan(usada);
    expect(pantalla.indexOf('<Aviso tipo="error" titulo={ve.noSirve} />')).toBeGreaterThan(usada);
  });
});