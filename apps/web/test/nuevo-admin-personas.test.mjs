/** Administración: lo que se manda con la conexión cortada, la cola de Hoy y las decisiones sobre un área. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { register } from 'node:module';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const { unEnvioPorVez } = await import('../src/app/nuevo/administracion/envio.ts');
const { armarLaCola, cuandoVence, enCifra, haceCuanto, queDiceLaClave } = await import('../src/app/nuevo/administracion/cola.ts');
const { enOrden, pasoQueSigue, queVaAPasar, seHabilitaJunto } = await import('../src/app/nuevo/administracion/profesionales/decisiones.ts');
const { pedirRutasNuevas } = await import('../src/app/nuevo/piezas/rutas-que-vencen.ts');

/** Una API de mentira: guarda por clave, y `viajes` dice qué le pasa a cada respuesta. */
function conViajes(viajes, puedeCambiar = false) {
  const guardado = new Map();
  let n = 0;
  const envio = unEnvioPorVez({
    nuevaClave: () => `clave-${++n}`,
    pedir: (hacer) => hacer('token'),
    esIncierto: (r) => r === 'CORTE',
    noAclara: (r) => r === 503,
    puedeCambiar,
    esperar: async () => undefined,
  });
  const mandar = (lo) =>
    envio.mandar(lo, async (_token, clave) => {
      const pasa = viajes.shift() ?? 'llega';
      if (pasa === 503) return 503;
      if (!guardado.has(clave)) guardado.set(clave, lo);
      return pasa === 'se corta' ? 'CORTE' : guardado.get(clave);
    });
  return { mandar, guardado };
}

test('Si se cortó, reintentar manda lo mismo con la misma clave: no quedan dos, aunque se haya cambiado algo', async () => {
  const { mandar, guardado } = conViajes(['se corta', 'se corta']);
  assert.deepEqual(await mandar('Milanesa'), { r: 'CORTE', enDuda: true });
  assert.deepEqual(await mandar('Milanesa cocida'), { r: 'Milanesa', enDuda: false });
  assert.deepEqual([...guardado.values()], ['Milanesa']);
  // Ya se aclaró: lo que sigue es otro pedido.
  assert.deepEqual(await mandar('Milanesa cocida'), { r: 'Milanesa cocida', enDuda: false });
});

test('Un «no se pudo» del servicio después de un corte no aclara nada: la duda sigue y la clave también', async () => {
  const { mandar, guardado } = conViajes(['se corta', 503]);
  assert.equal((await mandar('Borrar y responder')).enDuda, true);
  assert.deepEqual(await mandar('Borrar y responder'), { r: 'Borrar y responder', enDuda: false });
  assert.equal(guardado.size, 1);
});

test('Sin corte, un «no se pudo» es definitivo; y otra imagen es otra subida aunque la anterior haya quedado en duda', async () => {
  assert.deepEqual(await conViajes([503]).mandar('x'), { r: 503, enDuda: false });
  const { mandar } = conViajes(['se corta', 'se corta'], true);
  await mandar('una');
  assert.deepEqual(await mandar('otra'), { r: 'otra', enDuda: false });
});

test('Las rutas vencidas se piden una vez por ruta, y muchas juntas son una sola lectura', () => {
  let lecturas = 0;
  const releer = () => lecturas++;
  pedirRutasNuevas('/a?1', releer, 100_000);
  pedirRutasNuevas('/a?1', releer, 200_000);
  assert.equal(lecturas, 1);
  pedirRutasNuevas('/b?1', releer, 300_000);
  pedirRutasNuevas('/c?1', releer, 301_000);
  assert.equal(lecturas, 2);
  // La que sigue sin poder leerse con su ruta nueva no lo pide sin parar.
  pedirRutasNuevas('/b?2', releer, 302_000);
  assert.equal(lecturas, 2);
});

test('En la cola va primero lo que tiene plazo, por vencimiento; el catálogo, al final y junto', () => {
  const persona = { email: 'x@ejemplo.test' };
  const cola = armarLaCola(
    {
      datos: [
        { requestId: 'd2', type: 'ACCESS', note: null, subject: persona, deadline: '2026-12-30', createdAt: '2026-12-01T12:00:00.000Z' },
        { requestId: 'd1', type: 'SUPPRESSION', note: null, subject: persona, deadline: '2026-12-27', createdAt: '2026-12-20T12:00:00.000Z' },
      ],
      quierenSerlo: [],
      areas: [],
      incidencias: [{ incidentId: 'i1', state: 'OPEN', category: 'ACCESS', description: 'No puedo entrar', assignee: null, reporter: persona, createdAt: '2026-11-01T12:00:00.000Z' }],
      alimentos: { n: 200, alMenos: true },
      recetas: { n: 0, alMenos: false },
    },
    '2026-12-28',
  );
  assert.deepEqual(cola.map((c) => c.clave), ['datos.d1', 'datos.d2', 'incidencia.i1', 'alimentos.alimentos']);
  assert.equal(cola[0].apuro, 'vencido');
  assert.equal(cola[3].titulo, '200+ alimentos sin revisar');
  assert.equal(enCifra({ n: 200, alMenos: true }), '200+');
});

test('Los días se cuentan en BE y se dicen en palabras', () => {
  assert.deepEqual(cuandoVence('2026-12-28', '2026-12-28'), { dice: 'vence hoy', apuro: 'pronto' });
  assert.deepEqual(cuandoVence('2026-12-27', '2026-12-28'), { dice: 'venció ayer', apuro: 'vencido' });
  assert.deepEqual(cuandoVence('2027-01-05', '2026-12-28'), { dice: 'vence en 8 días', apuro: null });
  // Las 23:30 del 27 en Buenos Aires ya son el 28 en UTC.
  assert.equal(haceCuanto('2026-12-28T02:30:00.000Z', '2026-12-28'), 'ayer');
  assert.deepEqual(queDiceLaClave('pedido.7'), { tipo: 'quiere-serlo', id: '7' });
  assert.equal(queDiceLaClave('otra.7'), null);
});

test('El paso que sigue va primero, lo que corta al final, y verificar puede habilitar en el mismo paso', () => {
  assert.equal(pasoQueSigue(['REJECT', 'VERIFY']), 'VERIFY');
  assert.deepEqual(enOrden(['REJECT', 'VERIFY']), ['VERIFY', 'REJECT']);
  const estado = { verificacion: 'PENDIENTE', habilitacion: null };
  const area = { scope: 'NUTRICION', situation: 'PENDING_REVIEW', verification: { state: 'PENDIENTE' }, enablement: { state: null }, linkedPeople: 0 };
  assert.equal(seHabilitaJunto(estado, 'VERIFY'), true);
  assert.equal(seHabilitaJunto(estado, 'REJECT'), false);
  assert.equal(seHabilitaJunto({ ...estado, habilitacion: 'CONCEDIDA' }, 'VERIFY'), false);
  const efecto = queVaAPasar({ area, decision: 'VERIFY', profesional: 'Ana', juntas: true });
  assert.equal(efecto.confirmar, 'Verificar y habilitar');
  assert.ok(efecto.avisos[0].includes('dos novedades'));
});
