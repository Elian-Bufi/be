/**
 * WP-UX-AUDITORIA-01 (auditoría UX 01: el dashboard, la ficha integral y Nutrición) · lo que se puede probar sin el
 * navegador. Lo que se mide en pantalla (que nada se encime, que ninguna tarjeta cambie de alto, que la página no se
 * ensanche y que «Cuerpo» entre en el panel) está en el recorrido de navegador `auditoriaUx` (test/navegador).
 *  1. TEST-UX-01 · UX-F03: el botón lleno de las tarjetas sigue la misma regla que la acción de la cabecera.
 *  2. TEST-UX-02 · UX-D01, UX-D05 y UX-F01: el marcado de «Esperan respuesta», las filas de «Te toca a vos» y la vuelta.
 *  3. TEST-UX-03 · UX-N01, UX-N02 y UX-F04: las reglas de estilo que sostienen los arreglos.
 *  4. TEST-UX-04 · sin el lema que Dirección sacó el 28/11 en los textos que se tocaron.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { accionDeLaFicha, areaDelBotonLleno } = await import('../src/app/pro/advisees/accion-de-la-ficha.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8');
const HOY = '2026-11-29';

/** Un área con lo mínimo que mira la cadena de TB-09. */
const area = ({ proxima = null, revision = null, borrador = false, plan = true } = {}) => ({
  available: true,
  summary: {
    activePlan: plan ? { planVersionId: 'p', activatedAt: '2026-11-01T12:00:00.000Z', nextReviewAt: proxima } : null,
    lastReview: revision,
    draftPlan: borrador ? { planId: 'b' } : null,
  },
});
const sinAplicar = { reviewId: 'r1', recordedAt: '2026-11-20T12:00:00.000Z', application: null };
const dominios = (nutrition, training) => ({ nutrition, training, anthropometry: { available: false, summary: null } });

test('TEST-UX-01 · UX-F03: el botón lleno de la tarjeta es el de la acción de la cabecera, o ninguno', () => {
  // La revisión acordada de Entrenamiento (en un día) va antes que la de Nutrición (en tres): las dos dicen Entrenamiento.
  const d1 = dominios(area({ proxima: '2026-12-02' }), area({ proxima: '2026-11-30' }));
  assert.equal(accionDeLaFicha(d1, HOY)?.area, 'ENTRENAMIENTO');
  assert.equal(areaDelBotonLleno(d1, HOY), 'ENTRENAMIENTO');
  // Con una revisión de Entrenamiento registrada y sin aplicar, la cabecera pide aplicarla: ninguna tarjeta va llena
  // (antes, «Preparar la revisión de Nutrición» iba llena al lado de «Aplicar la revisión de Entrenamiento»).
  const d2 = dominios(area({ proxima: '2026-12-02' }), area({ revision: sinAplicar }));
  assert.equal(accionDeLaFicha(d2, HOY)?.tipo, 'aplicar');
  assert.equal(areaDelBotonLleno(d2, HOY), null);
  // Una revisión acordada a más de siete días no es urgente: ni la cabecera ni la tarjeta la empujan (antes iba llena).
  const d3 = dominios(area({ proxima: '2026-12-20' }), area({ plan: false }));
  assert.equal(accionDeLaFicha(d3, HOY)?.tipo, 'empezar');
  assert.equal(areaDelBotonLleno(d3, HOY), null);
  // Sin nada que hacer, ninguna.
  assert.equal(areaDelBotonLleno(dominios(area(), area()), HOY), null);
  // Las tarjetas usan esa regla y no otra.
  const tarjetas = leer('app/pro/advisees/seguimiento/resumen-area.tsx');
  assert.match(tarjetas, /const llena = areaDelBotonLleno\(d, hoy\);/);
  assert.doesNotMatch(tarjetas, /areaDeLaProximaRevision/);
});

test('TEST-UX-02 · UX-D01, UX-D05 y UX-F01: el marcado de las filas y de la vuelta', () => {
  // UX-D01: en la fila del formulario, el nombre con su monograma es UN hijo de la grilla, con la clase que ocupa el renglón.
  const esperan = leer('app/pro/esperan-respuesta.tsx');
  const formulario = esperan.slice(esperan.indexOf('data-tipo="formulario"'), esperan.indexOf("e.tipo === 'solicitud'"));
  assert.match(formulario, /<span className="con-retrato esperan__quien">\s*<Retrato nombre=\{quien\}(?: identidad=\{[^}]+\})? \/>\s*<span>\{quien\}<\/span>\s*<\/span>/);
  assert.match(leer('app/globals.css'), /\.esperan__quien \{\s*grid-column: 1 \/ -1;/);
  // UX-D05: los renglones de «Te toca a vos» se tocan enteros; el verbo sigue siendo el único enlace de la fila (con el
  // nombre, que lleva a la ficha con la vuelta al Espacio).
  const mesa = leer('app/pro/te-toca-a-vos.tsx');
  assert.match(mesa, /className="pendiente mesa-renglon fila-que-se-toca"/);
  assert.match(mesa, /className="pendiente fila-que-se-toca"/);
  assert.match(mesa, /const fichaDe = \(identityId: string\) => conOrigenEnElEspacio\(`\/pro\/advisees\?id=\$\{encodeURIComponent\(identityId\)\}`\);/);
  const css = leer('app/globals.css');
  assert.match(css, /\.fila-que-se-toca \.pendiente__enlace::after \{\s*content: '';\s*position: absolute;\s*inset: 0;/);
  assert.match(css, /\.fila-que-se-toca__persona \{\s*position: relative;\s*z-index: 1;/);
  assert.match(css, /\.fila-que-se-toca:has\(\.pendiente__enlace:focus-visible\) \{\s*outline: 3px solid var\(--foco\);/);
  // UX-F01: la ficha ofrece la vuelta al Espacio profesional, como el marco de cada área.
  const ficha = leer('app/pro/advisees/workspace.tsx');
  assert.match(ficha, /<Enlace className="boton boton--fantasma boton--compacto marco-del-area__volver" href="\/pro" data-volver-al-espacio>/);
  assert.match(ficha, /<span className="visualmente-oculto">Volver al <\/span>\s*\{COPY_LUGAR\.volver\}/);
});

test('TEST-UX-03 · UX-N01, UX-N02 y UX-F04: lo que sostiene los arreglos', () => {
  // UX-N01: el gráfico y «Día por día» no crecen con la tabla; la tabla se achica y se desplaza adentro.
  const base = leer('app/pro/advisees/graficos/estilos/base.css');
  assert.match(base, /\.grafico-base \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(base, /\.grafico-base__tabla \{\s*min-width: 0;\s*max-width: 100%;/);
  assert.match(base, /\.grafico-base__tabla td \{[^}]*white-space: nowrap;/, 'las celdas siguen sin partirse');
  assert.match(leer('app/pro/advisees/graficos/estilos/nutricion-y-cuerpo.css'), /\.dia-por-dia \{\s*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\);/);
  // UX-N02: la tabla de «Cuerpo» con su barra, y el «%» con su base partible solo antes de «de».
  const contexto = leer('app/pro/advisees/contexto/panel.tsx');
  assert.match(contexto, /<div className="desplazable-x desplazable-x--con-barra">\s*<table className="tabla panel-de-contexto__tabla">/);
  assert.match(contexto, /const corte = texto\.indexOf\(' de '\);/);
  const css = leer('app/globals.css');
  assert.match(css, /\.desplazable-x--con-barra \{\s*scrollbar-width: thin;/);
  assert.match(css, /\.panel-de-contexto \.desplazable-x \{\s*--tapa-izquierda: var\(--superficie\);/);
  // UX-F04: plegada, la pieza abre el panel (un botón, no un desplegable que estira la fila).
  const pieza = leer('app/pro/advisees/seguimiento/pieza-del-area.tsx');
  const plegada = pieza.slice(pieza.indexOf('if (plegada) {'), pieza.indexOf('return (\n    <section className="pieza-del-area"'));
  assert.match(plegada, /<button type="button" className="pieza-del-area__abrir" aria-haspopup="dialog" onClick=\{\(\) => setAbierta\(true\)\}>/);
  assert.match(plegada, /<Panel abierto=\{abierta\} titulo=\{titulo\} onCerrar=\{\(\) => setAbierta\(false\)\}>/);
  assert.doesNotMatch(plegada, /<details/);
  assert.doesNotMatch(css, /\.pieza-del-area--plegada > summary/);
});

test('TEST-UX-04 · sin «Ubica, no corrige» ni «Ubica cada dato: no califica» en los textos que se cambiaron (Dirección, 28/11)', () => {
  const textos = [
    'app/pro/advisees/nutrition/franjas-por-comida.ts',
    'app/pro/advisees/nutrition/planificacion.ts',
    'app/pro/advisees/seguimiento/como-se-lee.tsx',
    'app/pro/advisees/forms/ayuda-de-solicitudes.tsx',
  ].map(leer);
  for (const t of textos) {
    // Solo lo que se ve: las cadenas y el texto JSX, no los comentarios.
    const sinComentarios = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(sinComentarios, /Ubica(n)?[^.'"`<]*no (corrige|califica)/);
  }
  assert.match(textos[0], /esUnaReferencia: 'Es una referencia: podés dejarla así\.'/);
  assert.match(textos[1], /frenteAlRangoAyuda: 'Es una referencia: podés dejarla así\.'/);
});
