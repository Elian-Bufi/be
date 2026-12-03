/**
 * DL-211 (Dirección, 2026-12-02) · los ejemplos de los vacíos en el website, el Inicio de la persona y los esqueletos:
 *  1. El ejemplo va solo ante un vacío confirmado (`lib/ejemplos-en-los-vacios.ts`): la lectura llegó, sin nada y sin una
 *     falla al actualizar. Nunca mientras carga ni con un error; en el escritorio, solo si no acompañás a nadie.
 *  2. Los datos de ejemplo son los del dominio: identificadores `ejemplo-`, nombres con «(ejemplo)».
 *  3. La pieza (`components/ejemplo.tsx`) es inerte, se llama «Ejemplo: …» para el lector, no recibe la sesión ni llama a
 *     la API, y «Ocultar ejemplos» se guarda con try/catch y se puede volver a mostrar.
 *  4. La web de la persona no muestra datos de salud de ejemplo (DL-025): ninguna pieza del website usa los ejemplos de la app.
 *  5. Los esqueletos no muestran ningún valor y el lector oye «Cargando…».
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const { carteraLeidaDeEjemplo, escritorioSinNadie, vacioConfirmado, vinculosLeidosDeEjemplo } = await import('../src/lib/ejemplos-en-los-vacios.ts');
const { esDeEjemplo } = await import('@be/domain');

const SRC = new URL('../src/', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, SRC), 'utf8');
function todos(dir = SRC.pathname.replace(/^\/([A-Za-z]:)/, '$1')) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? todos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

const listo = (items, extra = {}) => ({ tipo: 'listo', items, fallaAlActualizar: null, ...extra });

test('1 · solo un vacío confirmado lleva el ejemplo', () => {
  assert.equal(vacioConfirmado(listo([])), true);
  assert.equal(vacioConfirmado(listo([{}])), false);
  assert.equal(vacioConfirmado({ tipo: 'cargando' }), false);
  assert.equal(vacioConfirmado({ tipo: 'error', motivo: 'red' }), false);
  // Un «Actualizar» que falló deja lo anterior a la vista: no es un vacío confirmado.
  assert.equal(vacioConfirmado(listo([], { fallaAlActualizar: 'red' })), false);
});

test('1 · el escritorio sin nadie: las dos lecturas listas, la cartera vacía y ninguna persona', () => {
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([]), personas: 0 }), true);
  // Vínculos donde la cuenta es la asesorada no son personas que acompaña: siguen siendo «sin nadie».
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([{}]), personas: 0 }), true);
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([{}]), personas: 1 }), false);
  assert.equal(escritorioSinNadie({ cartera: listo([{}]), vinculos: listo([]), personas: 0 }), false);
  assert.equal(escritorioSinNadie({ cartera: { tipo: 'cargando' }, vinculos: listo([]), personas: 0 }), false);
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: { tipo: 'cargando' }, personas: null }), false);
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: { tipo: 'error' }, personas: null }), false);
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([], { fallaAlActualizar: 'red' }), personas: 0 }), false);
  // Con páginas sin leer, no se sabe que no hay nadie.
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([{}], { completa: false }), personas: 0 }), false);
  assert.equal(escritorioSinNadie({ cartera: listo([]), vinculos: listo([], { completa: true }), personas: 0 }), true);
});

test('2 · la cartera y las personas de ejemplo: identificadores de ejemplo y nombres con «(ejemplo)»', () => {
  const cartera = carteraLeidaDeEjemplo('2026-12-02');
  assert.equal(cartera.tipo, 'listo');
  assert.equal(cartera.primera.meta.today, '2026-12-02');
  assert.ok(cartera.items.length >= 4);
  for (const p of cartera.items) {
    assert.ok(esDeEjemplo(p.advisee.identityId), p.advisee.identityId);
    assert.match(p.advisee.displayName, /\(ejemplo\)$/);
  }
  const vinculos = vinculosLeidosDeEjemplo({ identityId: 'yo', displayName: '' }, '2026-12-02');
  for (const v of vinculos.items) {
    assert.ok(esDeEjemplo(v.relationshipId));
    assert.ok(esDeEjemplo(v.advisee.identityId));
    assert.equal(v.professional.identityId, 'yo');
  }
});

test('3 · la pieza del ejemplo: inerte, rotulada, sin sesión ni API, y «Ocultar ejemplos» con try/catch', () => {
  const pieza = leer('components/ejemplo.tsx');
  assert.match(pieza, /className="vista-de-ejemplo__contenido" inert>/);
  assert.match(pieza, /role="group" aria-label=\{COPY_EJEMPLOS\.rotulo\(cuando\)\}/);
  assert.match(pieza, /COPY_EJEMPLOS\.marca/);
  assert.match(pieza, /COPY_EJEMPLOS\.asiSeVa\(cuando\)/);
  assert.doesNotMatch(pieza, /token|from '\.\.\/lib\/api'|useSesion/);
  // Leer y guardar la preferencia, siempre dentro de un try.
  for (const llamada of ['localStorage.getItem', 'localStorage.setItem', 'localStorage.removeItem']) {
    const i = pieza.indexOf(llamada);
    assert.ok(i > 0, llamada);
    assert.match(pieza.slice(Math.max(0, i - 160), i), /try \{/, llamada);
  }
  assert.match(pieza, /COPY_EJEMPLOS\.mostrar/);
});

test('4 · ninguna pieza del website usa los ejemplos con datos de salud de la app (DL-025)', () => {
  const deLaApp = /\b(hoyDeNutricionDeEjemplo|sesionDeEjemplo|evolucionDeEjemplo|diaDelRegistroDeEjemplo|sesionesRegistradasDeEjemplo|diasConSesionDeEjemplo|PESO_DE_EJEMPLO)\b/;
  const archivos = todos();
  assert.ok(archivos.length > 100, `${archivos.length} archivos`);
  for (const archivo of archivos) assert.doesNotMatch(readFileSync(archivo, 'utf8'), deLaApp, archivo);
  // El Inicio de la persona: solo vínculos y novedades de ejemplo.
  const inicio = leer('app/account/home/inicio-de-la-persona.tsx');
  assert.match(inicio, /vinculosDeEjemploDeLaPersona/);
  assert.match(inicio, /novedadesDeEjemploDeLaPersona/);
  assert.doesNotMatch(inicio, /carteraDeEjemplo|vinculosDeEjemplo\(/);
});

test('6 · la ficha del profesional (la parte que faltó): Resumen del área, Plan sin plan, Registros, Sesiones y Revisiones, solo ante un vacío confirmado; «Analizar» y «Patrones», sin ejemplo (mutaciones: mostrarlo con un borrador, con una vista elegida, con un filtro que deja todo afuera, o en Analizar)', () => {
  const pieza = leer('app/pro/advisees/ejemplos-de-la-ficha.tsx');
  assert.doesNotMatch(pieza, /token|lib\/api|useSesion/);
  assert.equal((pieza.match(/<VistaDeEjemplo /g) ?? []).length, 6);
  const usos = [
    ['app/pro/advisees/nutrition/resumen.tsx', /\{contexto\?\.ok && !contexto\.datos\.process && planes\?\.ok && planes\.datos\.length === 0 \? <EjemploDelResumenDelArea area="NUTRICION" \/> : null\}/],
    ['app/pro/advisees/training/resumen.tsx', /\{contexto\?\.ok && !contexto\.datos\.process && planes\?\.ok && planes\.datos\.length === 0 \? <EjemploDelResumenDelArea area="ENTRENAMIENTO" \/> : null\}/],
    ['app/pro/advisees/nutrition/plan.tsx', /\{versiones\.length === 0 && !borrador \? <EjemploDelPlan area="NUTRICION" \/> : null\}/],
    ['app/pro/advisees/training/plan.tsx', /\{versiones\.length === 0 && !borrador \? <EjemploDelPlan area="ENTRENAMIENTO" \/> : null\}/],
    ['app/pro/advisees/nutrition/registros.tsx', /\{vista === 'TODAS' \? <EjemploDeRegistros \/> : null\}/],
    ['app/pro/advisees/training/ejecuciones.tsx', /\{todas\.length === 0 \? <EjemploDeSesiones \/> : null\}/],
    ['app/pro/advisees/nutrition/revisiones.tsx', /<p>Todavía no hay revisiones registradas\.<\/p>[\s\S]{0,140}<EjemploDeRevisiones area="NUTRICION" \/>/],
    ['app/pro/advisees/training/revisiones.tsx', /<p>Todavía no hay revisiones registradas\.<\/p>[\s\S]{0,140}<EjemploDeRevisiones area="ENTRENAMIENTO" \/>/],
  ];
  for (const [ruta, patron] of usos) assert.match(leer(ruta), patron, ruta);
  // Las revisiones, dentro de la lectura lista (`EstadoDeLectura`): nunca mientras carga ni con una falla.
  const rev = leer('app/pro/advisees/nutrition/revisiones.tsx');
  assert.ok(rev.indexOf('<EstadoDeLectura r={r}') < rev.indexOf('<EjemploDeRevisiones'));
  for (const ruta of ['app/pro/advisees/seguimiento/analizar.tsx', 'app/pro/advisees/graficos/patrones/patrones-de-la-ficha-en-pantalla.tsx', 'app/pro/advisees/graficos/patrones/cuerpo-de-patrones-en-pantalla.tsx']) {
    assert.doesNotMatch(leer(ruta), /VistaDeEjemplo|ejemplos-de-la-ficha/, ruta);
  }
});

test('5 · los esqueletos no muestran valores y el lector oye «Cargando…»', () => {
  const estados = leer('components/estados.tsx');
  const cuerpo = estados.slice(estados.indexOf('export function Cargando'), estados.indexOf('export function EstadoVacio'));
  assert.match(cuerpo, /role=\{mudo \? undefined : 'status'\}/);
  assert.match(cuerpo, /Cargando \$\{que\}…/);
  assert.match(cuerpo, /aria-hidden="true"/);
  // Solo bloques: ningún número ni texto dentro de la forma.
  const forma = cuerpo.slice(cuerpo.indexOf('esqueleto__forma'));
  assert.doesNotMatch(forma, />[^<{]*\d[^<{]*</);
});
