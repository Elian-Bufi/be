/**
 * La mesa de comidas: lo que se hace con los días, las comidas y las opciones (`app/nuevo/mesa/comidas/estructura.ts`), deshacerlo
 * (`historia.ts`), con qué opción se dibuja cada comida (`elegidas.ts`) y lo que contestó la persona (`lo-que-no-come.ts`).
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

const E = await import('../src/app/nuevo/mesa/comidas/estructura.ts');
const G = await import('../src/app/nuevo/mesa/comidas/elegidas.ts');
const H = await import('../src/app/nuevo/mesa/comidas/historia.ts');
const { loQueLleva, loQueNoCome } = await import('../src/app/nuevo/mesa/comidas/lo-que-no-come.ts');
const D = await import('../../../packages/domain/dist/index.js');

// ─── Un plan chico ────────────────────────────────────────────────────────────────────────────

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
let siguiente = 100;
const opcion = (label, con = true) => ({ optionId: id((siguiente += 1)), label, items: con ? [{ itemId: id((siguiente += 1)), catalogItemId: id(1), quantity: { value: 100, unit: 'g' }, preparationState: 'AS_PURCHASED' }] : [] });
const comida = (label, ...opciones) => ({ mealId: id((siguiente += 1)), label, prescriptionMode: 'DISH_OPTIONS', options: opciones.map((o) => (typeof o === 'string' ? opcion(o) : o)) });
const plan = () => [{ dayTypeId: id((siguiente += 1)), label: 'Todos los días', meals: [comida('Desayuno', 'Avena', 'Tostadas', 'Yogur'), comida('Almuerzo', 'Tarta', 'Guiso'), comida('Cena', 'Sopa')] }];
/** «Desayuno: Avena, Tostadas | Cena: Sopa», para comparar de un vistazo. */
const dicho = (e, i = 0) => e[i].meals.map((m) => `${m.label}: ${m.options.map((o) => o.label).join(', ')}`).join(' | ');
const ids = (e) => JSON.stringify(e).match(/"(?:dayTypeId|mealId|optionId|itemId)":"[^"]+"/g) ?? [];
const sirveParaMandar = (e) => D.EstructuraDePlanEntradaSchema.parse({ dayTypes: e });
const congelar = (x) => {
  if (x && typeof x === 'object') Object.values(x).forEach(congelar);
  return Object.freeze(x);
};

// ─── Cada acción ──────────────────────────────────────────────────────────────────────────────

test('mover una opción: en su comida, a otra y con lo que ya había en ese lugar', () => {
  const e = congelar(plan());
  const abajo = E.moverLaOpcion(e, { i: 0, j: 0, k: 0 }, { i: 0, j: 0, k: 3 });
  assert.equal(dicho(abajo.estructura), 'Desayuno: Tostadas, Yogur, Avena | Almuerzo: Tarta, Guiso | Cena: Sopa');
  assert.deepEqual(abajo.lugar, { i: 0, j: 0, k: 2 });
  const arriba = E.moverLaOpcion(e, { i: 0, j: 0, k: 2 }, { i: 0, j: 0, k: 0 });
  assert.equal(dicho(arriba.estructura), 'Desayuno: Yogur, Avena, Tostadas | Almuerzo: Tarta, Guiso | Cena: Sopa');
  const aOtra = E.moverLaOpcion(e, { i: 0, j: 0, k: 1 }, { i: 0, j: 1, k: 1 });
  assert.equal(dicho(aOtra.estructura), 'Desayuno: Avena, Yogur | Almuerzo: Tarta, Tostadas, Guiso | Cena: Sopa');
  assert.deepEqual(ids(aOtra.estructura).sort(), ids(e).sort(), 'es la misma opción: se muda con sus identificadores');
  assert.equal(E.moverLaOpcion(e, { i: 0, j: 0, k: 1 }, { i: 0, j: 0, k: 2 }).estructura, e, 'soltarla donde estaba no es un cambio');
  for (const h of [abajo, arriba, aOtra]) sirveParaMandar(h.estructura);
});

test('copiar una opción: a otra comida va con su nombre; en la misma dice que es la copia. Nunca repite un identificador', () => {
  const e = congelar(plan());
  const aOtra = E.copiarLaOpcion(e, { i: 0, j: 0, k: 0 }, { i: 0, j: 2, k: 9 });
  assert.equal(dicho(aOtra.estructura), 'Desayuno: Avena, Tostadas, Yogur | Almuerzo: Tarta, Guiso | Cena: Sopa, Avena');
  assert.equal(ids(aOtra.estructura).length, new Set(ids(aOtra.estructura)).size);
  const enLaMisma = E.copiarLaOpcion(e, { i: 0, j: 1, k: 0 }, { i: 0, j: 1, k: 1 });
  assert.equal(dicho(enLaMisma.estructura), 'Desayuno: Avena, Tostadas, Yogur | Almuerzo: Tarta, Tarta (copia), Guiso | Cena: Sopa');
  const duplicada = E.duplicarLaOpcion(e, { i: 0, j: 1, k: 0 });
  assert.equal(dicho(duplicada.estructura), dicho(enLaMisma.estructura));
  for (const h of [aOtra, enLaMisma, duplicada]) sirveParaMandar(h.estructura);
});

test('la opción con la que nace una comida deja su lugar a la primera que llega', () => {
  let e = plan();
  const sumada = E.sumarUnaComida(e, 0, '  Colación ');
  e = sumada.estructura;
  assert.deepEqual(sumada.lugar, { i: 0, j: 3 });
  assert.equal(E.laComida(e, sumada.lugar).label, 'Colación');
  assert.equal(E.laComida(e, sumada.lugar).options.length, 1);
  assert.equal(dicho(E.moverLaOpcion(e, { i: 0, j: 0, k: 1 }, { i: 0, j: 3, k: 1 }).estructura), 'Desayuno: Avena, Yogur | Almuerzo: Tarta, Guiso | Cena: Sopa | Colación: Tostadas');
  assert.equal(dicho(E.sumarUnaOpcion(e, { i: 0, j: 3 }, 'Fruta').estructura), 'Desayuno: Avena, Tostadas, Yogur | Almuerzo: Tarta, Guiso | Cena: Sopa | Colación: Fruta');
});

test('las comidas: nombrar, duplicar al lado, mover y quitar', () => {
  const e = congelar(plan());
  assert.equal(E.nombrarLaComida(e, { i: 0, j: 1 }, ' Vianda ')[0].meals[1].label, 'Vianda');
  const doble = E.duplicarLaComida(e, { i: 0, j: 0 });
  assert.equal(dicho(doble.estructura), 'Desayuno: Avena, Tostadas, Yogur | Desayuno (copia): Avena, Tostadas, Yogur | Almuerzo: Tarta, Guiso | Cena: Sopa');
  assert.equal(ids(doble.estructura).length, new Set(ids(doble.estructura)).size);
  assert.equal(dicho(E.moverLaComida(e, { i: 0, j: 2 }, 0).estructura), 'Cena: Sopa | Desayuno: Avena, Tostadas, Yogur | Almuerzo: Tarta, Guiso');
  assert.ok('noSePuede' in E.moverLaComida(e, { i: 0, j: 0 }, -1));
  assert.ok('noSePuede' in E.moverLaComida(e, { i: 0, j: 2 }, 3));
  assert.equal(dicho(E.quitarLaComida(e, { i: 0, j: 1 })), 'Desayuno: Avena, Tostadas, Yogur | Cena: Sopa');
});

test('los días: copiar, sumar uno vacío con las mismas comidas, mover y quitar; el único no se quita', () => {
  const e = congelar(plan());
  assert.ok('noSePuede' in E.quitarElDia(e, 0));
  const dos = E.copiarElDia(e, 0);
  assert.equal(dos.lugar, 1);
  assert.equal(dicho(dos.estructura, 1), dicho(e));
  assert.equal(ids(dos.estructura).length, new Set(ids(dos.estructura)).size);
  const vacio = E.sumarUnDiaVacio(dos.estructura, 0);
  assert.equal(dicho(vacio.estructura, 1), 'Desayuno: Opción 1 | Almuerzo: Opción 1 | Cena: Opción 1');
  assert.deepEqual(vacio.estructura.map((d) => d.label), ['Todos los días', 'Día 3', 'Todos los días (copia)']);
  assert.deepEqual(E.moverElDia(vacio.estructura, 1, 2).estructura.map((d) => d.label), ['Todos los días', 'Todos los días (copia)', 'Día 3']);
  assert.deepEqual(E.quitarElDia(vacio.estructura, 2), { estructura: vacio.estructura.slice(0, 2), lugar: 1 });
  assert.equal(E.nombrarElDia(e, 0, ' Con entrenamiento ')[0].label, 'Con entrenamiento');
  for (const h of [dos, vacio]) sirveParaMandar(h.estructura);
});

test('los topes del contrato se dicen antes de mandar', () => {
  let e = plan();
  while (e.length < 7) e = E.copiarElDia(e, 0).estructura;
  assert.match(E.copiarElDia(e, 0).noSePuede, /hasta 7 días/);
  assert.match(E.sumarUnDiaVacio(e, 0).noSePuede, /hasta 7 días/);
  let f = plan();
  while (f[0].meals.length < 12) f = E.sumarUnaComida(f, 0, 'Otra').estructura;
  assert.match(E.sumarUnaComida(f, 0, 'Otra').noSePuede, /hasta 12 comidas/);
  assert.match(E.duplicarLaComida(f, { i: 0, j: 0 }).noSePuede, /hasta 12 comidas/);
  let g = plan();
  while (g[0].meals[1].options.length < 12) g = E.duplicarLaOpcion(g, { i: 0, j: 1, k: 0 }).estructura;
  assert.ok('noSePuede' in E.duplicarLaOpcion(g, { i: 0, j: 1, k: 0 }));
  assert.ok('noSePuede' in E.moverLaOpcion(g, { i: 0, j: 0, k: 0 }, { i: 0, j: 1, k: 0 }));
  assert.ok('noSePuede' in E.copiarLaOpcion(g, { i: 0, j: 0, k: 0 }, { i: 0, j: 1, k: 0 }));
  assert.equal(dicho(E.moverLaOpcion(g, { i: 0, j: 1, k: 0 }, { i: 0, j: 1, k: 12 }).estructura).split('Tarta (copia)').length > 1, true, 'ordenar adentro de una comida llena sí se puede');
});

test('con las flechas: un paso en su comida o a la de al lado; en el borde, a ningún lado', () => {
  const e = plan();
  const paso = (lugar, tecla) => {
    const hacia = E.unPaso(e, lugar, tecla);
    return hacia && dicho(E.moverLaOpcion(e, lugar, hacia).estructura);
  };
  assert.equal(paso({ i: 0, j: 0, k: 0 }, 'abajo'), 'Desayuno: Tostadas, Avena, Yogur | Almuerzo: Tarta, Guiso | Cena: Sopa');
  assert.equal(paso({ i: 0, j: 0, k: 2 }, 'arriba'), 'Desayuno: Avena, Yogur, Tostadas | Almuerzo: Tarta, Guiso | Cena: Sopa');
  assert.equal(paso({ i: 0, j: 0, k: 1 }, 'derecha'), 'Desayuno: Avena, Yogur | Almuerzo: Tarta, Tostadas, Guiso | Cena: Sopa');
  assert.equal(paso({ i: 0, j: 2, k: 0 }, 'izquierda'), 'Desayuno: Avena, Tostadas, Yogur | Almuerzo: Sopa, Tarta, Guiso | Cena: ');
  for (const [lugar, tecla] of [[{ i: 0, j: 0, k: 0 }, 'arriba'], [{ i: 0, j: 0, k: 2 }, 'abajo'], [{ i: 0, j: 0, k: 0 }, 'izquierda'], [{ i: 0, j: 2, k: 0 }, 'derecha']]) assert.equal(E.unPaso(e, lugar, tecla), null);
});

test('empezar: en blanco, cuatro comidas; desde otra versión, sin un solo identificador de aquella', () => {
  const blanco = E.enBlanco();
  assert.equal(dicho(blanco), 'Desayuno: Opción 1 | Almuerzo: Opción 1 | Merienda: Opción 1 | Cena: Opción 1');
  sirveParaMandar(blanco);
  const otra = E.sinIdentificadores(congelar(plan()));
  assert.deepEqual(ids(otra), []);
  assert.equal(dicho(otra), dicho(plan()));
  sirveParaMandar(otra);
  assert.deepEqual(E.nombresParaSumar(blanco[0]), ['Media mañana', 'Colación', 'Antes de entrenar', 'Después de entrenar']);
});

// ─── Deshacer ─────────────────────────────────────────────────────────────────────────────────

test('deshacer y rehacer vuelven a lo mismo y dicen qué era; un cambio nuevo borra lo que se podía rehacer', () => {
  const e = plan();
  let h = H.empezarLaHistoria(e);
  assert.equal(H.deshacer(h), null);
  const sin = E.quitarLaComida(e, { i: 0, j: 1 });
  h = H.anotar(h, sin, 'Quitaste «Almuerzo»');
  const atras = H.deshacer(h);
  assert.equal(atras.que, 'Quitaste «Almuerzo»');
  assert.equal(atras.historia.ahora, e);
  const adelante = H.rehacer(atras.historia);
  assert.equal(adelante.que, 'Quitaste «Almuerzo»');
  assert.equal(adelante.historia.ahora, sin);
  assert.equal(H.rehacer(H.anotar(atras.historia, E.nombrarElDia(e, 0, 'X'), 'Cambiaste el nombre')), null);
  assert.equal(H.anotar(h, h.ahora, 'Nada'), h, 'lo que no cambia no es un paso');
});

test('lo que se escribe seguido en un mismo lugar es un solo paso', () => {
  const e = plan();
  let h = H.empezarLaHistoria(e);
  for (const t of ['1', '12', '120']) h = H.anotar(h, E.nombrarElDia(e, 0, t), 'Cambiaste los gramos', 'gramos-1');
  assert.equal(h.atras.length, 1);
  assert.equal(H.deshacer(h).historia.ahora, e);
  h = H.anotar(h, E.nombrarElDia(e, 0, 'z'), 'Cambiaste los gramos', 'gramos-2');
  assert.equal(h.atras.length, 2);
});

test('no recuerda sin fin', () => {
  let h = H.empezarLaHistoria(plan());
  for (let n = 0; n < 200; n += 1) h = H.anotar(h, E.nombrarElDia(h.ahora, 0, `Día ${n}`), 'Nombre');
  assert.equal(h.atras.length, 80);
});

// ─── La elegida de cada comida ────────────────────────────────────────────────────────────────

test('la elegida sigue a su opción cuando algo se mueve, se copia o se quita', () => {
  const e = plan();
  const elegidas = G.elegir(G.elegir({}, { i: 0, j: 0, k: 2 }), { i: 0, j: 1, k: 1 });
  const en = (f) => {
    const sigue = G.seguirLasElegidas(e, f, elegidas);
    return f[0].meals.map((m, j) => m.options[G.laElegida(sigue, { i: 0, j })]?.label ?? null);
  };
  assert.deepEqual(en(e), ['Yogur', 'Guiso', 'Sopa']);
  assert.deepEqual(en(E.moverLaOpcion(e, { i: 0, j: 0, k: 2 }, { i: 0, j: 0, k: 0 }).estructura), ['Yogur', 'Guiso', 'Sopa']);
  assert.deepEqual(en(E.quitarLaOpcion(e, { i: 0, j: 0, k: 0 })), ['Yogur', 'Guiso', 'Sopa']);
  assert.deepEqual(en(E.moverLaComida(e, { i: 0, j: 0 }, 2).estructura), ['Guiso', 'Sopa', 'Yogur']);
  assert.deepEqual(en(E.quitarLaComida(e, { i: 0, j: 0 })), ['Guiso', 'Sopa']);
  assert.deepEqual(en(E.nombrarLaOpcion(e, { i: 0, j: 0, k: 2 }, 'Yogur con frutas')), ['Yogur con frutas', 'Guiso', 'Sopa']);
  assert.deepEqual(en(E.moverLaOpcion(e, { i: 0, j: 0, k: 2 }, { i: 0, j: 1, k: 0 }).estructura), ['Avena', 'Guiso', 'Sopa'], 'que llegue otra elegida no cambia la de esa comida');
  assert.deepEqual(en(E.quitarLaOpcion(e, { i: 0, j: 0, k: 2 })), ['Avena', 'Guiso', 'Sopa'], 'si se quitó, la primera');
  // Después de un guardado son otros objetos, con los mismos identificadores.
  const guardada = JSON.parse(JSON.stringify(E.quitarLaOpcion(e, { i: 0, j: 0, k: 0 })));
  assert.deepEqual(en(guardada), ['Yogur', 'Guiso', 'Sopa']);
});

// ─── Lo que contestó ──────────────────────────────────────────────────────────────────────────

const respuesta = (fieldCode, answer, text = '') => ({ fieldCode, label: fieldCode, category: 'SALUD_Y_SEGURIDAD', dataType: 'TEXT', answer, text });
const formulario = (...answers) => [{ sections: [{ sectionCode: 'x', title: 'X', answers }] }];
const alergias = (yes) => respuesta('nut_alergias', { type: 'BOOLEAN', yes });
const comidas = (codigo, ...foods) => respuesta(codigo, { type: 'FOODS', foods: foods.map(([name, reason = null]) => ({ name, reason })) });
const estilo = (option, text = '') => respuesta('nut_estilo', { type: 'CHOICE', option, otherText: null }, text);
const evita = (text, ...options) => respuesta('nut_intolerancias', { type: 'MULTI_CHOICE', options, otherText: null }, text);

test('lo que no come va adelante y con su porqué; lo demás, después', () => {
  const r = loQueNoCome(formulario(alergias(false), evita('Ninguna', 'ninguna'), estilo('vegetariano'), comidas('nut_alimentos_no', ['Carne vacuna', 'por_eleccion'], ['Pollo', 'por_eleccion'], ['Cerdo', 'por_eleccion'], ['Pepino', 'me_cae_mal'], ['Hígado', 'no_me_gusta']), comidas('nut_alimentos_si', ['Lentejas'], ['Huevo'])));
  assert.equal(r.loPrimero, 'Dice que no tolera: pepino. No come carne vacuna, pollo ni cerdo. No le gusta: hígado.');
  assert.equal(r.despues, 'Sin alergias ni intolerancias. Sigue un estilo vegetariano. Le gustan: lentejas y huevo.');
  assert.deepEqual(r.afuera, ['MEAT', 'FISH']);
});

test('una alergia va primero, y no contestar nunca es «sin alergias»', () => {
  const con = loQueNoCome(formulario(alergias(true), respuesta('nut_alergias_cuales', { type: 'TEXT', text: 'Maní, se me cierra la garganta' }, 'Maní, se me cierra la garganta'), evita('Celiaquía (sin TACC)', 'celiaquia'), estilo('de_todo')));
  assert.equal(con.loPrimero, 'Alergia: maní, se me cierra la garganta. Tiene que evitar: celiaquía (sin TACC).');
  assert.equal(con.despues, 'Come de todo.');
  const sinContestar = loQueNoCome(formulario(estilo('de_todo')));
  assert.match(sinContestar.loPrimero, /No contestó si tiene alergias\./);
  assert.doesNotMatch(sinContestar.despues, /Sin alergias/);
  assert.equal(loQueNoCome([]), null);
  assert.equal(loQueNoCome(formulario(comidas('nut_alimentos_si', ['Huevo']))), null, 'lo que le gusta no dice nada de lo que no puede');
});

test('vale lo último que contestó, y una lista larga dice cuántos más', () => {
  const nueva = formulario(alergias(false));
  const vieja = formulario(alergias(true), comidas('nut_alimentos_no', ...Array.from({ length: 9 }, (_, n) => [`Alimento ${n + 1}`, 'por_eleccion'])));
  const r = loQueNoCome([...nueva, ...vieja]);
  assert.match(r.despues, /Sin alergias\./);
  assert.match(r.loPrimero, /^No come alimento 1, alimento 2, alimento 3, alimento 4, alimento 5 y 4 más\.$/);
});

test('una opción que lleva algo de lo que su estilo deja afuera lo dice, y nada más', () => {
  assert.equal(loQueLleva(['VEGETABLES', 'MEAT', null], ['MEAT', 'FISH']), 'tiene carne');
  assert.equal(loQueLleva(['DAIRY', 'EGGS'], ['MEAT', 'FISH', 'EGGS', 'DAIRY']), 'tiene huevo y lácteos');
  assert.equal(loQueLleva(['VEGETABLES'], ['MEAT']), null);
});
