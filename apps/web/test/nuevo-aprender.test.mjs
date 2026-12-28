/** Aprender: que los 74 temas estén enteros, que cada dibujo tenga su pieza y que la pantalla no diga de más. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { register } from 'node:module';
import { describe, it } from 'node:test';
import vm from 'node:vm';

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
const L = await import('../src/app/nuevo/aprender/lectura.ts');
const EN = new URL('../public/aprender/', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, EN), 'utf8');
const indice = JSON.parse(leer('indice.json'));
const temas = indice.bloques.flatMap((b) => b.temas.map((t) => JSON.parse(leer(`temas/${t.id}.json`))));

/** El motor, sin pantalla: alcanza para revisar los datos con las reglas de cada pieza. */
const window = {};
vm.runInNewContext(leer('motor.js').replaceAll('(() => {\n  const AP = window.AP', '(() => {\n  const AP = window.AP'), Object.assign(window, { window, document: {}, matchMedia: () => ({ matches: true }), console }));
const { AP } = window;

describe('los temas', () => {
  it('son 74, y la lista dice lo mismo que cada uno', () => {
    assert.equal(temas.length, 74);
    assert.equal(readdirSync(new URL('temas/', EN)).length, 74);
    for (const [i, t] of indice.bloques.flatMap((b) => b.temas).entries()) assert.deepEqual([t.id, t.n, t.pregunta, t.certeza], [temas[i].id, temas[i].n, temas[i].pregunta, temas[i].certeza]);
  });
  it('cada dibujo pasa la revisión de su pieza', () => {
    let cuantos = 0;
    for (const t of temas)
      for (const p of t.partes.filter((x) => x.datos)) {
        assert.deepEqual([...AP.revisa(p.datos)], [], `${t.id} · ${p.n}`);
        cuantos += 1;
      }
    assert.equal(cuantos, 295);
  });
  it('cada uno dice cuándo consultar y de dónde sale', () => {
    for (const t of temas) assert.ok(t.cuidado && t.fuentes.length > 0 && t.partes.length > 0, t.id);
  });
  it('las fuentes son enlaces seguros, y las fotos están', () => {
    const todo = `${leer('motor.js')}${JSON.stringify(temas)}`;
    for (const t of temas) for (const f of t.fuentes) if (f.url) assert.match(f.url, /^https?:\/\//, `${t.id}: ${f.url}`);
    const fotos = new Set(readdirSync(new URL('platos/', EN)));
    for (const [, f] of todo.matchAll(/platos\/([\w-]+\.webp)/g)) assert.ok(fotos.has(f), f);
  });
  it('sin las palabras que BE no usa, ni notas nuestras', () => {
    for (const t of temas) assert.doesNotMatch(JSON.stringify(t), /cumplimiento|adherencia|antes de publicar|\bglifo\b|\bNo (pude|revisé)\b|en BE el/i, t.id);
    assert.doesNotMatch(leer('motor.js').match(/AP\.USAR[\s\S]*/)?.[0] ?? '', /cumplimiento|adherencia/i);
  });
  it('un ejemplo sin control no pide mover nada', () => {
    for (const t of temas) for (const e of t.ejemplos) if (!e.calcula && e.toca) assert.doesNotMatch(e.toca, /^(Mov[ée]s|Corr[ée]s|Prend[ée]s|Pon[ée]s|Cambiás|Sub[íi]s|Eleg[íi]s|Tocás|Pasás|Sumás|Sacás|Llenás|Estirás|Vas)\b| y ves /, `${t.id} · ${e.n}`);
  });
  it('lo que no se sabe no lleva el sello de «sin respaldo»', () => {
    for (const t of temas) for (const { datos: d } of t.partes) if (d?.respuesta === 'no-se-sabe' && t.id !== 'ayuno-intermitente') assert.notEqual(d.certeza, 'flojo', t.id);
  });
  it('la advertencia de un dibujo queda a la vista, afuera de lo que se despliega', () => {
    const motor = leer('motor.js');
    assert.ok(motor.indexOf('class="ap__cui"') < motor.indexOf('class="ap__fu"'));
  });
  it('los temas delicados dicen quién los tiene que leer', () => {
    for (const id of ['obesidad-tca', 'ayuno-intermitente', 'estetica', 'problematicas-complejas', 'nutraceutica']) assert.ok(temas.find((t) => t.id === id).espera, id);
  });
});

describe('las lecciones', () => {
  it('son cinco, y lo que toman de un tema existe', () => {
    const lecciones = L.lasLecciones(AP);
    assert.deepEqual(lecciones.slice(0, 4).map((l) => l.id), ['kcal', 'macros', 'rir', 'rpe']);
    for (const l of lecciones)
      for (const p of l.partes) {
        const dato = p.dato.delTemario ? temas.find((t) => t.id === p.dato.delTemario[0])?.partes[p.dato.delTemario[1]]?.datos : p.dato;
        assert.ok(dato, `${l.n} · ${p.n}`);
        assert.deepEqual([...AP.revisa(dato)], [], `${l.n} · ${p.n}`);
      }
    for (const l of lecciones) assert.equal(typeof AP.PORTADAS[l === AP.LECCION ? 'bocado' : l.id], 'function', l.id);
  });
});

describe('la lista', () => {
  it('se busca sin tildes ni mayúsculas, en el nombre y en la pregunta', () => {
    const nombres = (texto, bloque = 'todos') => L.losQueVan(indice, bloque, texto).flatMap((b) => b.temas.map((t) => t.id));
    assert.equal(nombres('').length, 74);
    assert.ok(nombres('metabolica').includes('flexibilidad'));
    assert.deepEqual(nombres('zzzz'), []);
    assert.ok(nombres('', 'nutricion').length < 74);
  });
  it('sigue el próximo, y después del último ninguno', () => {
    const todos = indice.bloques.flatMap((b) => b.temas);
    assert.equal(L.elQueSigue(indice, todos[0].id).id, todos[1].id);
    assert.equal(L.elQueSigue(indice, todos.at(-1).id), null);
    assert.equal(L.elQueSigue(indice, 'no-esta'), null);
  });
  it('lo destacado de una pregunta sale en su tramo', () => {
    assert.deepEqual(L.enTramos('¿Qué le falta *al arroz*?').map((t) => [t.texto, t.destacado]), [['¿Qué le falta ', false], ['al arroz', true], ['?', false]]);
  });
});
