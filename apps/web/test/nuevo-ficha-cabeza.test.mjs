/**
 * La cabeza de la ficha nueva (`app/nuevo/personas/ficha/cabeza`): qué ofrece el botón del momento y adónde lleva, cuándo se dice que
 * hay datos nuevos, con qué mensaje se empieza a escribirle por WhatsApp y qué trae el recorrido.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const DOMINIO = ${JSON.stringify(pathToFileURL(resolve(aqui, '../../../packages/domain/dist/index.js')).href)};
      export async function resolve(s, c, n) {
        if (s === '@be/domain') return { url: DOMINIO, shortCircuit: true };
        try {
          return await n(s, c);
        } catch (e) {
          if (s.startsWith('.') && !s.endsWith('.ts')) return n(s + '.ts', c);
          throw e;
        }
      }`),
);
const FICHA = '../src/app/nuevo/personas/ficha';
const { botonDelMomento, yaEstaAhi } = await import(`${FICHA}/cabeza/momento.ts`);
const { adondeVer, dandoPorVisto, diceLoNuevo, diceLoQueNoSeVe, enUnaLista, lasQueSiguen, loNuevo, marcasDe } = await import(`${FICHA}/cabeza/lo-nuevo.ts`);
const { mensajesParaEscribirle, nombreDePila } = await import(`${FICHA}/cabeza/mensajes.ts`);
const { comoEsta, diceQuePuede, loQuePasa, porQueNoSeVe, quedoAsi, quePuedeHacer, yaQuedo } = await import(`${FICHA}/cabeza/permisos.ts`);
const { esVistaDelContexto } = await import(`${FICHA}/cabeza/que-abrir.ts`);
const { RECORRIDO_DE_LA_FICHA_NUEVA } = await import(`${FICHA}/cabeza/recorrido.ts`);

const YO = '00000000-0000-4000-8000-0000000000aa';
const OTRO = '00000000-0000-4000-8000-0000000000bb';
const HOY = '2026-12-14';
const parametros = (texto) => new URLSearchParams(texto);

const nutricion = (mas = {}) => ({ available: true, summary: { registeredIntakes: 10, lastIntakeAt: '2026-12-13T15:00:00.000Z', objective: null, lastReview: null, activePlan: null, ...mas } });
const dominios = (mas = {}) => ({ nutrition: { available: false }, training: { available: false }, anthropometry: { available: false }, ...mas });
const leido = (domains) => ({ domains, period: { start: '2026-11-15', end: '2026-12-14' } });

describe('El botón del momento', () => {
  it('sin ningún área a la vista, ninguno', () => {
    assert.equal(botonDelMomento(dominios(), HOY, 'p1'), null);
  });
  it('sin plan en un área, ofrece empezarlo y lleva a su plan', () => {
    const b = botonDelMomento(dominios({ nutrition: nutricion() }), HOY, 'p1');
    assert.match(b.texto, /plan/i);
    assert.equal(b.href, '/nuevo/personas/ficha/nutricion?id=p1&vista=plan');
  });
  it('no va si ya se está ahí, aunque la dirección traiga algo más', () => {
    const href = '/nuevo/personas/ficha/revisiones?id=p1&preparar=nutricion';
    assert.equal(yaEstaAhi(href, '/nuevo/personas/ficha/revisiones/', parametros('id=p1&preparar=nutricion&dia=2026-12-01')), true);
    assert.equal(yaEstaAhi(href, '/nuevo/personas/ficha/revisiones', parametros('id=p1')), false);
    assert.equal(yaEstaAhi(href, '/nuevo/personas/ficha', parametros('id=p1&preparar=nutricion')), false);
  });
});

describe('Lo que comparte', () => {
  const vinculo = (code, mas = {}) => ({ scope: { code, label: code === 'NUTRICION' ? 'Nutrición' : 'Entrenamiento' }, relationshipState: 'ACEPTADO', consentState: 'ACTIVE', accessMode: 'CONTEXTUAL', ...mas });
  it('cada área, en pocas palabras; si no se sabe por qué no se ve, no se supone', () => {
    assert.equal(comoEsta(vinculo('NUTRICION'), true), 'La comparte con vos');
    assert.equal(comoEsta(vinculo('NUTRICION'), false), 'Hoy no la ves');
    assert.equal(comoEsta(vinculo('NUTRICION', { consentState: 'REVOKED' }), false), 'Ya no la comparte');
    assert.equal(comoEsta(vinculo('NUTRICION', { consentState: 'REQUIRED' }), false), 'Falta su permiso');
    assert.equal(comoEsta(vinculo('NUTRICION', { relationshipState: 'PAUSADO' }), false), 'En pausa');
    assert.equal(comoEsta(vinculo('NUTRICION', { relationshipState: 'FINALIZADO' }), false), 'Terminó');
  });
  it('mirando un área que se dejó de ver, habla de esa y no de toda la persona', () => {
    const dos = [vinculo('NUTRICION', { consentState: 'REVOKED' }), vinculo('ENTRENAMIENTO')];
    assert.deepEqual(porQueNoSeVe(dos, 'nutricion'), ['La persona dejó de compartir con vos sus datos de Nutrición.']);
    assert.match(porQueNoSeVe([vinculo('NUTRICION', { relationshipState: 'PAUSADO' })], 'nutricion')[0], /^Nutrición está en pausa/);
    assert.deepEqual(porQueNoSeVe(dos, 'antropometria'), ['Hoy no acompañás a esta persona en Antropometría.']);
  });
  it('sin ninguna, dice qué falta, con las áreas en el orden de siempre', () => {
    const todas = [vinculo('ENTRENAMIENTO', { consentState: 'REVOKED' }), vinculo('NUTRICION', { consentState: 'REVOKED' })];
    assert.deepEqual(porQueNoSeVe(todas, null), ['La persona dejó de compartir con vos sus datos de Nutrición y Entrenamiento.']);
    assert.match(porQueNoSeVe([vinculo('NUTRICION', { consentState: 'REQUIRED' })], null).join(' '), /Falta que la persona comparta/);
    assert.match(porQueNoSeVe([vinculo('NUTRICION', { relationshipState: 'PAUSADO' })], null)[0], /en pausa/);
    assert.match(porQueNoSeVe([vinculo('NUTRICION', { relationshipState: 'FINALIZADO' })], null)[0], /terminó/);
  });
});

describe('Pausar, reanudar o terminar', () => {
  const puede = (relationshipState, pausedBy = null) => quePuedeHacer({ relationshipState, pausedBy });
  it('reanuda quien pausó, y lo que terminó no se toca', () => {
    assert.deepEqual(puede('ACEPTADO'), ['pausar', 'terminar']);
    assert.deepEqual(puede('PAUSADO', 'PROFESSIONAL'), ['reanudar', 'terminar']);
    assert.deepEqual(puede('PAUSADO', 'ADVISEE'), ['terminar']);
    assert.deepEqual(puede('FINALIZADO'), []);
  });
  it('el botón dice solo lo que se puede', () => {
    assert.equal(diceQuePuede(puede('ACEPTADO')), 'Pausar o terminar');
    assert.equal(diceQuePuede(puede('PAUSADO', 'PROFESSIONAL')), 'Reanudar o terminar');
    assert.equal(diceQuePuede(puede('PAUSADO', 'ADVISEE')), 'Terminar');
  });
  it('si la pausó la persona, no le pide a quien mira que la reanude', () => {
    const suya = [{ scope: { code: 'NUTRICION' }, relationshipState: 'PAUSADO', pausedBy: 'ADVISEE' }];
    assert.match(porQueNoSeVe(suya, 'nutricion')[0], /^La persona puso Nutrición en pausa/);
    assert.doesNotMatch(porQueNoSeVe(suya, null)[0], /reanudes/);
  });
  it('antes de terminar se lee que no se deshace, y que lo guardado queda', () => {
    const t = loQuePasa('terminar', 'Nutrición', 'Ana').join(' ');
    assert.match(t, /No se deshace/);
    assert.match(t, /no se borra/);
    assert.doesNotMatch(loQuePasa('pausar', 'Nutrición', 'Ana').join(' '), /No se deshace/);
    assert.match(t, /fotos de chequeo/);
    // Después de un corte, si había quedado lo dice el vínculo. Una pausa de la persona no es la que se pidió.
    const v = (relationshipState, pausedBy = null) => ({ relationshipState, pausedBy });
    assert.deepEqual([yaQuedo('pausar', v('PAUSADO', 'PROFESSIONAL')), yaQuedo('pausar', v('PAUSADO', 'ADVISEE')), yaQuedo('pausar', v('ACEPTADO'))], [true, false, false]);
    assert.deepEqual([yaQuedo('reanudar', v('ACEPTADO')), yaQuedo('reanudar', v('PAUSADO', 'PROFESSIONAL')), yaQuedo('terminar', v('FINALIZADO')), yaQuedo('terminar', v('PAUSADO', 'PROFESSIONAL'))], [true, false, true, false]);
    assert.equal(quedoAsi('terminar', 'Nutrición', 'Ana'), 'Terminó el acompañamiento en Nutrición con Ana.');
  });
});

describe('Hay datos nuevos', () => {
  const antes = marcasDe(leido(dominios({ nutrition: nutricion() })), YO);
  it('la misma lectura dos veces no trae nada nuevo', () => {
    assert.deepEqual(loNuevo(antes, marcasDe(leido(dominios({ nutrition: nutricion() })), YO)), { conDatos: [], dejaronDeVerse: [] });
  });
  it('una comida más sí', () => {
    const ahora = marcasDe(leido(dominios({ nutrition: nutricion({ registeredIntakes: 11, lastIntakeAt: '2026-12-14T12:00:00.000Z' }) })), YO);
    assert.deepEqual(loNuevo(antes, ahora).conDatos, ['nutricion']);
  });
  it('un objetivo que escribió quien mira no es nuevo para él; el de otro, sí', () => {
    const con = (quien) => marcasDe(leido(dominios({ nutrition: nutricion({ objective: { objectiveVersionId: 'o2', authoredBy: { identityId: quien } } }) })), YO);
    assert.deepEqual(loNuevo(antes, con(YO)).conDatos, []);
    assert.deepEqual(loNuevo(antes, con(OTRO)).conDatos, ['nutricion']);
  });
  it('un área que se dejó de ver se dice aparte, sin decir quién lo decidió', () => {
    const cambio = loNuevo(antes, marcasDe(leido(dominios()), YO));
    assert.deepEqual(cambio, { conDatos: [], dejaronDeVerse: ['nutricion'] });
    assert.equal(diceLoQueNoSeVe(cambio.dejaronDeVerse), 'Ahora no podés ver Nutrición: puede haber cambiado su permiso.');
  });
  it('lo que pausó o reanudó quien mira ya lo sabe: ni se deja de ver ni es nuevo', () => {
    const sin = marcasDe(leido(dominios()), YO);
    const suya = new Set(['nutricion']);
    assert.deepEqual(loNuevo(dandoPorVisto(antes, sin, suya), sin), { conDatos: [], dejaronDeVerse: [] });
    assert.deepEqual(loNuevo(dandoPorVisto(sin, antes, suya), antes), { conDatos: [], dejaronDeVerse: [] });
    // Si no lo hizo quien mira, se dice como siempre.
    assert.deepEqual(loNuevo(dandoPorVisto(antes, sin, new Set(['entrenamiento'])), sin).dejaronDeVerse, ['nutricion']);
    // Con un corte no se sabe si quedó: vale para la lectura siguiente y nada más. Lo que quedó seguro espera a verse.
    const siguen = (enDuda, luego) => [...lasQueSiguen(antes, luego, new Map([['nutricion', enDuda]])).keys()];
    assert.deepEqual([siguen(true, antes), siguen(true, sin), siguen(false, antes), siguen(false, sin)], [[], [], ['nutricion'], []]);
  });
  it('una comida que llega mientras tanto se avisa igual: solo se da por visto que el área aparece o se va', () => {
    const ahora = marcasDe(leido(dominios({ nutrition: nutricion({ registeredIntakes: 11, lastIntakeAt: '2026-12-14T12:00:00.000Z' }) })), YO);
    assert.deepEqual(loNuevo(dandoPorVisto(antes, ahora, new Set(['nutricion'])), ahora).conDatos, ['nutricion']);
  });
  it('dice de qué áreas y lleva a la que no se está mirando', () => {
    assert.equal(diceLoNuevo(['nutricion', 'antropometria']), 'Hay datos nuevos en Nutrición y Antropometría.');
    assert.equal(adondeVer(['nutricion'], 'entrenamiento'), 'nutricion');
    assert.equal(adondeVer(['nutricion', 'entrenamiento'], 'entrenamiento'), null);
    assert.equal(adondeVer(['nutricion'], null), null, 'en General se ven las tres');
    assert.equal(enUnaLista(['a', 'b', 'c']), 'a, b y c');
  });
});

describe('Con qué mensaje empezar', () => {
  const base = { nombre: 'Carolina R.', pendientes: [], ultimos: { nutricion: HOY }, hoy: HOY, sitio: 'https://ejemplo.test' };
  it('al día, solo el saludo', () => {
    const m = mensajesParaEscribirle(base);
    assert.deepEqual(m.map((x) => x.clave), ['saludo']);
    assert.match(m[0].mensaje, /^Hola, Carolina: /);
  });
  it('ofrece lo que es verdad hoy: una revisión, un formulario sin responder, días sin registrar', () => {
    const m = mensajesParaEscribirle({ ...base, pendientes: [{ que: 'vencida', area: 'entrenamiento' }, { que: 'formulario', area: 'nutricion' }], ultimos: { nutricion: '2026-12-10', entrenamiento: '2026-12-13' } });
    assert.deepEqual(m.map((x) => x.clave), ['saludo', 'revision', 'formulario', 'registrar-nutricion']);
    assert.match(m[1].mensaje, /la revisión de Entrenamiento/);
  });
  it('a quien todavía no registró nada no se le reclama', () => {
    assert.deepEqual(mensajesParaEscribirle({ ...base, ultimos: { nutricion: null } }).map((x) => x.clave), ['saludo']);
  });
  it('con una referencia en lugar del nombre no se saluda a nadie', () => {
    assert.equal(nombreDePila('Persona · d21da6'), null);
    assert.match(mensajesParaEscribirle({ ...base, nombre: 'Persona · d21da6' })[0].mensaje, /^Hola: /);
  });
});

describe('Lo que se abre y el recorrido', () => {
  it('una parte del contexto que no existe, venida de la dirección, no abre nada', () => {
    assert.equal(esVistaDelContexto('pedidos'), true);
    assert.equal(esVistaDelContexto('cualquiera'), false);
    assert.equal(esVistaDelContexto(null), false);
  });
  it('cada paso del recorrido de la cabeza está marcado en alguna pantalla de la ficha', () => {
    const raiz = resolve(aqui, FICHA);
    const fuentes = readdirSync(raiz, { recursive: true })
      .filter((f) => String(f).endsWith('.tsx'))
      .map((f) => readFileSync(resolve(raiz, String(f)), 'utf8'))
      .join('\n');
    // «linea» es de la pestaña General: mientras no esté, ese paso se saltea.
    for (const paso of RECORRIDO_DE_LA_FICHA_NUEVA.pasos.filter((p) => p.id !== 'linea')) assert.ok(paso.anclas.some((a) => fuentes.includes(`data-recorrido="${a}"`)), `falta la marca de «${paso.titulo}»`);
  });
});
