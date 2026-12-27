/**
 * El borrador de una revisión (`app/nuevo/personas/ficha/revisiones/mesa/borrador.ts`): cuándo se guarda, qué pasa si se corta, si otra
 * pestaña guardó en el medio y si se registra. Con un BE de mentira que cuenta las versiones como el de verdad.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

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

const { BorradorDeUnaRevision, NO_SE_PUDO_ARMAR, NO_SE_PUDO_MIRAR } = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/borrador.ts');
const R = await import('../src/app/nuevo/personas/ficha/revisiones/mesa/reglas.ts');

const HOY = '2026-12-25';
const PERIODO = { desde: '2026-12-01', hasta: HOY };
const vacio = () => R.enBlanco(PERIODO);
const porQue = (texto) => (e) => ({ ...e, porQue: texto });
/** Lo que devuelve BE: lo mismo, con las claves en otro orden. */
const alReves = (x) => (Array.isArray(x) ? x.map(alReves) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, alReves(v)])) : x);

/** Un BE que guarda uno. `corta`: lo próximo no contesta. `llega`: aunque no conteste, lo guardó. */
function unBE(guardado = null) {
  const be = { guardado, version: guardado?.version ?? 0, mandados: [], corta: false, llega: true, espera: null };
  const contestar = async (r) => {
    if (be.espera) await be.espera;
    return r;
  };
  be.servidor = {
    leer: () => contestar({ ok: true, valor: be.guardado }),
    guardar: async (cuerpo, version) => {
      be.mandados.push({ cuerpo, version });
      const corta = be.corta;
      be.corta = false;
      if (corta && !be.llega) return { ok: false, porque: 'corte' };
      if (version !== be.version) return contestar(corta ? { ok: false, porque: 'corte' } : { ok: false, porque: 'choque' });
      be.version += 1;
      be.guardado = { ...alReves(cuerpo), version: be.version, savedAt: `2026-12-25T10:0${be.version}:00.000Z` };
      return contestar(corta ? { ok: false, porque: 'corte' } : { ok: true, valor: be.guardado });
    },
    descartar: async (version) => {
      if (version !== be.version) return { ok: false, porque: 'choque' };
      be.guardado = null;
      be.version = 0;
      return { ok: true, valor: null };
    },
  };
  return be;
}
/** Un reloj que se adelanta a mano. */
function unReloj() {
  let alarmas = [];
  const reloj = (hacer, ms) => {
    const una = { hacer, ms };
    alarmas.push(una);
    return () => {
      alarmas = alarmas.filter((x) => x !== una);
    };
  };
  const asentar = () => new Promise((listo) => setImmediate(listo));
  return {
    reloj,
    cuantas: () => alarmas.length,
    pasar: async () => {
      const suenan = alarmas;
      alarmas = [];
      for (const x of suenan) x.hacer();
      await asentar();
      return suenan.map((x) => x.ms);
    },
    asentar,
  };
}
async function abierto(be = unBE(), hora = unReloj()) {
  const b = new BorradorDeUnaRevision(be.servidor, () => HOY, hora.reloj);
  await b.abrir(vacio);
  return { b, be, hora };
}

test('abrir no guarda nada, y lo escrito se guarda solo un momento después, una vez', async () => {
  const { b, be, hora } = await abierto();
  assert.equal(b.ver().lectura.tipo, 'lista');
  assert.equal(hora.cuantas(), 0);
  b.cambiar(porQue('S'));
  b.cambiar(porQue('Se'));
  b.cambiar(porQue('Sentadilla'));
  assert.equal(b.ver().como, 'pendiente');
  assert.equal(hora.cuantas(), 1);
  await hora.pasar();
  assert.equal(be.mandados.length, 1);
  assert.equal(be.mandados[0].version, 0);
  assert.equal(be.mandados[0].cuerpo.decision.rationale, 'Sentadilla');
  assert.deepEqual([b.ver().como, b.ver().guardadoA], ['al-dia', '2026-12-25T10:01:00.000Z']);
  assert.equal(hora.cuantas(), 0);
});

test('volver a como estaba no manda nada', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  b.cambiar(porQue(''));
  assert.deepEqual([b.ver().como, hora.cuantas()], ['al-dia', 0]);
  assert.equal(be.mandados.length, 0);
});

test('lo que se marca y no viaja no pide guardar', async () => {
  const { b, hora } = await abierto();
  b.cambiar((e) => ({ ...e, marcados: new Set(['x']) }));
  assert.deepEqual([b.ver().como, hora.cuantas()], ['al-dia', 0]);
});

test('mientras viaja uno no sale otro, y lo escrito en el medio va después con la versión nueva', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('uno'));
  let soltar;
  be.espera = new Promise((listo) => (soltar = listo));
  await hora.pasar();
  assert.equal(b.ver().como, 'guardando');
  b.cambiar(porQue('dos'));
  await hora.pasar();
  assert.equal(be.mandados.length, 1);
  be.espera = null;
  soltar();
  await hora.asentar();
  assert.equal(b.ver().como, 'pendiente');
  await hora.pasar();
  assert.deepEqual(be.mandados.map((m) => m.version), [0, 1]);
  assert.equal(b.ver().como, 'al-dia');
  assert.equal(be.guardado.decision.rationale, 'dos');
});

test('retoma lo guardado, venga en el orden que venga, sin volver a guardarlo', async () => {
  const antes = await abierto();
  antes.b.cambiar((e) => ({ ...R.sumarVisto(e, R.vistoEn([{ kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null }], PERIODO, { desde: '2026-12-05', hasta: '2026-12-08' })), resultado: 'ADJUST', cuando: { tipo: 'EN_SEMANAS', semanas: 2 } }));
  await antes.hora.pasar();
  const { b, hora } = await abierto(antes.be);
  const { escrito, retomado, como } = b.ver();
  assert.deepEqual([retomado, como, escrito.resultado, escrito.vistos.length], [true, 'al-dia', 'ADJUST', 1]);
  // La fecha que se había elegido, y no «en 2 semanas» contadas de nuevo.
  assert.deepEqual(escrito.cuando, { tipo: 'FECHA', fecha: '2027-01-08' });
  b.cambiar((e) => ({ ...e }));
  assert.equal(hora.cuantas(), 0);
});

test('si no se pudo, lo dice y vuelve a intentar: a los 5 segundos y después cada 15', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  be.llega = false;
  be.corta = true;
  await hora.pasar();
  assert.equal(b.ver().como, 'no-se-pudo');
  be.corta = true;
  assert.deepEqual(await hora.pasar(), [5000]);
  be.corta = true;
  assert.deepEqual(await hora.pasar(), [15000]);
  assert.deepEqual(await hora.pasar(), [15000]);
  assert.equal(b.ver().como, 'al-dia');
});

test('lo que BE no acepta se dice y no se manda otra vez; al cambiarlo, sí', async () => {
  const { b, be, hora } = await abierto();
  const guardar = be.servidor.guardar;
  let mandados = 0;
  be.servidor.guardar = async () => {
    mandados += 1;
    return { ok: false, porque: 'no', motivo: 'OTRO', rechazo: 'Sacá lo último.' };
  };
  b.cambiar(porQue('algo'));
  await hora.pasar();
  assert.deepEqual([b.ver().como, b.ver().rechazo, hora.cuantas(), mandados], ['no-se-pudo', 'Sacá lo último.', 0, 1]);
  be.servidor.guardar = guardar;
  b.cambiar(porQue('otra cosa'));
  assert.equal(hora.cuantas(), 1);
  await hora.pasar();
  assert.deepEqual([b.ver().como, b.ver().rechazo], ['al-dia', null]);
});

test('se guardó y se perdió la respuesta: el reintento choca con lo propio y se sigue sin preguntar', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  be.corta = true;
  await hora.pasar();
  assert.equal(b.ver().como, 'no-se-pudo');
  await hora.pasar();
  assert.deepEqual([b.ver().como, b.ver().otro], ['al-dia', null]);
  b.cambiar(porQue('algo más'));
  await hora.pasar();
  assert.equal(be.mandados.at(-1).version, 1);
  assert.equal(be.guardado.decision.rationale, 'algo más');
});

test('otra pestaña guardó en el medio: se muestra lo otro, no se pisa nada, y se elige', async () => {
  const { b, be, hora } = await abierto();
  const otra = await abierto(be);
  otra.b.cambiar(porQue('de la otra'));
  await otra.hora.pasar();
  b.cambiar(porQue('de acá'));
  await hora.pasar();
  assert.equal(b.ver().como, 'choque');
  assert.equal(b.ver().otro.escrito.porQue, 'de la otra');
  assert.equal(be.guardado.decision.rationale, 'de la otra');
  // Con el choque a la vista se puede seguir escribiendo, y no se guarda solo.
  b.cambiar(porQue('de acá, más'));
  assert.equal(hora.cuantas(), 0);
  assert.equal(await b.guardarYa(), false);
  b.seguirConLoDeAca();
  await hora.asentar();
  assert.deepEqual([b.ver().como, be.guardado.decision.rationale], ['al-dia', 'de acá, más']);
  // Y la otra, al chocar, se queda con esta.
  otra.b.cambiar(porQue('de la otra, más'));
  await otra.hora.pasar();
  otra.b.seguirConLoOtro();
  assert.deepEqual([otra.b.ver().escrito.porQue, otra.b.ver().como], ['de acá, más', 'al-dia']);
  assert.equal(otra.hora.cuantas(), 0);
});

test('si del otro lado ya no hay nada, se dice, y se puede seguir con lo de acá', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('uno'));
  await hora.pasar();
  await be.servidor.descartar(1);
  b.cambiar(porQue('dos'));
  await hora.pasar();
  assert.deepEqual([b.ver().como, b.ver().otro], ['choque', { escrito: null, guardadoA: null }]);
  b.seguirConLoDeAca();
  await hora.asentar();
  assert.equal(be.guardado.decision.rationale, 'dos');
});

test('descartar vuelve a empezar, y lo que ya no estaba queda igual de descartado', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  await hora.pasar();
  assert.equal(await b.descartar(), true);
  assert.deepEqual([be.guardado, b.ver().escrito.porQue, b.ver().guardadoA, b.ver().como], [null, '', null, 'al-dia']);
  b.cambiar(porQue('otra vez'));
  await hora.pasar();
  assert.equal(be.mandados.at(-1).version, 0);
  await be.servidor.descartar(1);
  assert.equal(await b.descartar(), true);
});

test('registrar espera al guardado que viaja y no deja salir otro', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  let soltar;
  be.espera = new Promise((listo) => (soltar = listo));
  await hora.pasar();
  const orden = [];
  const registro = b.registrar(
    async (e) => ({ dice: e.porQue }),
    async (cuerpo) => {
      orden.push(cuerpo.dice);
      return { como: 'registrada', id: 'r1' };
    },
  );
  await hora.asentar();
  assert.deepEqual([orden, b.ver().registrando], [[], 'mandando']);
  b.cambiar(porQue('tarde'));
  be.espera = null;
  soltar();
  assert.deepEqual(await registro, { como: 'registrada', id: 'r1' });
  assert.deepEqual(orden, ['algo']);
  assert.equal(hora.cuantas(), 0);
  assert.equal(be.mandados.length, 1);
});

/** Un «mandar» que cuenta las veces: si hay un choque, no tiene que salir ninguna. */
function unEnvio(...respuestas) {
  const salieron = [];
  return { salieron, mandar: async (cuerpo) => (salieron.push(cuerpo), respuestas.shift() ?? { como: 'registrada', id: 'r1' }) };
}
const armar = async (e) => ({ dice: e.porQue });

test('otra pestaña guardó mientras se esperaba: no se registra, y al elegir se puede', async () => {
  const { b, be, hora } = await abierto();
  const otra = await abierto(be);
  otra.b.cambiar(porQue('de la otra'));
  b.cambiar(porQue('de acá'));
  let soltar;
  be.espera = new Promise((listo) => (soltar = listo));
  await otra.hora.pasar();
  // El guardado de acá sale y queda viajando: va a chocar con el de la otra.
  await hora.pasar();
  const { salieron, mandar } = unEnvio();
  const registro = b.registrar(armar, mandar);
  await hora.asentar();
  assert.deepEqual([salieron.length, b.ver().registrando], [0, 'mandando']);
  be.espera = null;
  soltar();
  assert.deepEqual(await registro, { como: 'choque' });
  assert.deepEqual([salieron.length, b.ver().registrando, b.ver().como, b.ver().otro.escrito.porQue], [0, 'no', 'choque', 'de la otra']);
  // Con el choque a la vista, tocar otra vez tampoco la manda.
  assert.deepEqual(await b.registrar(armar, mandar), { como: 'choque' });
  assert.equal(salieron.length, 0);
  b.seguirConLoDeAca();
  await hora.asentar();
  assert.equal((await b.registrar(armar, mandar)).como, 'registrada');
  assert.deepEqual(salieron, [{ dice: 'de acá' }]);
});

test('ya registrada en la otra pestaña: acá no se registra otra vez aunque no haya nada sin guardar', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  await hora.pasar();
  // Al registrarla, BE descarta el borrador.
  await be.servidor.descartar(1);
  const { salieron, mandar } = unEnvio();
  assert.deepEqual(await b.registrar(armar, mandar), { como: 'choque' });
  assert.deepEqual([salieron.length, b.ver().otro], [0, { escrito: null, guardadoA: null }]);
});

test('si el último guardado perdió la respuesta y había quedado, se registra igual', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  be.corta = true;
  await hora.pasar();
  assert.equal(b.ver().como, 'no-se-pudo');
  const { salieron, mandar } = unEnvio();
  assert.equal((await b.registrar(armar, mandar)).como, 'registrada');
  assert.deepEqual(salieron, [{ dice: 'algo' }]);
});

test('si no se pudo mirar qué hay del otro lado, o armarla, no se manda, se dice y se sigue guardando', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  const { salieron, mandar } = unEnvio();
  const { leer } = be.servidor;
  be.servidor.leer = async () => ({ ok: false, porque: 'corte' });
  assert.deepEqual(await b.registrar(armar, mandar), { como: 'no', texto: NO_SE_PUDO_MIRAR });
  be.servidor.leer = leer;
  const falla = async () => {
    throw new Error('no se armó');
  };
  assert.deepEqual(await b.registrar(falla, mandar), { como: 'no', texto: NO_SE_PUDO_ARMAR });
  assert.deepEqual([salieron.length, b.ver().registrando, hora.cuantas()], [0, 'no', 1]);
  b.cambiar(porQue('algo más'));
  await hora.pasar();
  assert.equal(be.guardado.decision.rationale, 'algo más');
});

test('un error al mandar es una duda: no se sabe si llegó, y se repite lo mismo', async () => {
  const { b } = await abierto();
  b.cambiar(porQue('algo'));
  const falla = async () => {
    throw new Error('se cayó');
  };
  assert.deepEqual(await b.registrar(armar, falla), { como: 'en-duda' });
  assert.equal(b.ver().registrando, 'en-duda');
  const { salieron, mandar } = unEnvio();
  assert.equal((await b.registrar(async () => ({ dice: 'otra' }), mandar)).como, 'registrada');
  assert.deepEqual(salieron, [{ dice: 'algo' }]);
});

test('si no se sabe si quedó registrada, no se cambia nada y se repite lo mismo con el mismo intento', async () => {
  const { b, hora } = await abierto();
  b.cambiar(porQue('algo'));
  const mandados = [];
  let armados = 0;
  const armar = async (e) => ({ dice: e.porQue, n: ++armados });
  const mandar = (como) => async (cuerpo, intento) => {
    mandados.push([cuerpo, intento]);
    return como;
  };
  assert.equal((await b.registrar(armar, mandar({ como: 'en-duda' }))).como, 'en-duda');
  assert.equal(b.ver().registrando, 'en-duda');
  b.cambiar(porQue('otra cosa'));
  assert.equal(b.ver().escrito.porQue, 'algo');
  assert.equal(hora.cuantas(), 0);
  await b.registrar(armar, mandar({ como: 'registrada', id: 'r1' }));
  assert.deepEqual(mandados[0], mandados[1]);
  assert.equal(armados, 1);
});

test('si BE dice que no, se vuelve a escribir y a guardar, y el próximo intento es otro', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('algo'));
  const intentos = [];
  const mandar = async (_c, intento) => {
    intentos.push(intento);
    return { como: 'no', texto: 'El período no sirve.' };
  };
  assert.equal((await b.registrar(async () => ({}), mandar)).texto, 'El período no sirve.');
  assert.deepEqual([b.ver().registrando, hora.cuantas()], ['no', 1]);
  await hora.pasar();
  assert.equal(be.guardado.decision.rationale, 'algo');
  await b.registrar(async () => ({}), mandar);
  assert.notEqual(intentos[0], intentos[1]);
});

test('un doble clic en registrar manda una', async () => {
  const { b } = await abierto();
  let veces = 0;
  const mandar = async () => {
    veces++;
    return { como: 'registrada', id: 'r1' };
  };
  await Promise.all([b.registrar(async () => ({}), mandar), b.registrar(async () => ({}), mandar)]);
  assert.equal(veces, 1);
});

test('sin dónde guardarlo en BE, queda en la pestaña', async () => {
  const b = new BorradorDeUnaRevision(null, () => HOY, () => () => {});
  await b.abrir(vacio);
  b.cambiar(porQue('algo'));
  assert.deepEqual([b.ver().como, b.ver().escrito.porQue], ['aca', 'algo']);
  await b.abrir(vacio);
  assert.equal(b.ver().escrito.porQue, 'algo');
  assert.equal(await b.descartar(), true);
  assert.equal(b.ver().escrito.porQue, '');
});

test('volver a abrir la mesa: con algo sin guardar manda lo de acá; si no, lo último de BE', async () => {
  const { b, be, hora } = await abierto();
  b.cambiar(porQue('sin guardar'));
  await b.abrir(vacio);
  assert.equal(b.ver().escrito.porQue, 'sin guardar');
  await hora.pasar();
  const otra = await abierto(be);
  otra.b.cambiar(porQue('de la otra'));
  await otra.hora.pasar();
  await b.abrir(vacio);
  assert.equal(b.ver().escrito.porQue, 'de la otra');
});
