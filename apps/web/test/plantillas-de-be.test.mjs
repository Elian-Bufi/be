/**
 * WP-EDITOR-ENTRENAMIENTO-TANDA-3 (DL-199) · sin React: las Plantillas de BE en el website (TEST-ET3-30 a TEST-ET3-34).
 * Las cuentas viven en el dominio (`packages/domain/src/plantillas-de-be.test.ts`) y la API en su prueba de integración.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const DIALOGO = leer('app/pro/advisees/empezar-desde-plantilla.tsx');
const PLAN = leer('app/pro/advisees/training/plan.tsx');
const NUTRICION = leer('app/pro/advisees/nutrition/plan.tsx');
const ADMIN = leer('app/admin/training-templates/plantillas-de-be.tsx');
const PAGINA = leer('app/admin/training-templates/page.tsx');
// Desde el 30/11 las secciones de la consola están en la navegación de la barra (secciones.ts), no en el menú de la cuenta.
const SECCIONES = leer('app/admin/secciones.ts');
const MENU = leer('app/admin/menu-administrativo.tsx');
const CSS = leer('app/globals.css');

test('TEST-ET3-30 · el selector de origen «Mis plantillas · Plantillas de BE» va solo en Entrenamiento, como el del Recetario', () => {
  assert.match(DIALOGO, /className="selector-de-origen" role="group" aria-label=\{COPY_PLANTILLAS_DE_BE\.deDonde\}/);
  assert.match(DIALOGO, /aria-pressed=\{origen === 'mias'\}/);
  assert.match(DIALOGO, /aria-pressed=\{origen === 'be'\}/);
  assert.equal(D.COPY_PLANTILLAS_DE_BE.mias, 'Mis plantillas');
  assert.equal(D.COPY_PLANTILLAS_DE_BE.deBe, 'Plantillas de BE');
  assert.match(PLAN, /deBe=\{\{ leer: leerPlantillasDeBe, onAplicar: \(clave, version\) => void aplicarDeBe\(clave, version\) \}\}/);
  assert.doesNotMatch(NUTRICION, /deBe=/, 'Nutrición sigue con sus plantillas propias');
});

test('TEST-ET3-31 · las de BE se leen la primera vez que se eligen, con su falla y su reintento; la elegida muestra sus fases', () => {
  assert.match(DIALOGO, /if \(abierto && origen === 'be' && lecturaDeBe === null\) void cargarDeBe\(\);/);
  assert.match(DIALOGO, /titulo=\{COPY_PLANTILLAS_DE_BE\.noCargaron\} onReintentar=\{onReintentar\}/);
  assert.match(DIALOGO, /data-vista-de-la-plantilla-de-be/);
  // Pasada final A2: ninguna insignia de estado ni nombre propio mientras sean PROPOSAL.
  assert.doesNotMatch(DIALOGO, /COPY_PLANTILLAS_DE_BE\.propuesta/);
  assert.equal(D.COPY_PLANTILLAS_DE_BE.propuesta, undefined);
  assert.match(DIALOGO, /confirmarDeshabilitado=\{enBe \? !laDeBe : !elegida\}/);
  // La vista tiene un alto reservado y la lista no se corre al elegir (RP-19).
  // Un alto fijo: con un mínimo y un tope, elegir agrandaba el diálogo (centrado) y la lista subía.
  const vista = CSS.slice(CSS.indexOf('.plantilla-de-be__vista {'), CSS.indexOf('}', CSS.indexOf('.plantilla-de-be__vista {')));
  assert.match(vista, /\n\s*block-size: min\(60vh, 34rem\);/);
  assert.doesNotMatch(vista, /min-block-size|max-block-size/);
});

test('TEST-ET3-32 · aplicarla usa API-TPB-02 con la versión que se vio, y el aviso dice lo resuelto, lo que falta y lo que no entró', () => {
  assert.match(PLAN, /api\.crearPlanDesdePlantillaDeBe\(token, asesoradoId, \{ objectiveVersionId: objetivo, templateKey: clave, templateVersion: version \}/);
  assert.match(PLAN, /COPY_PLANTILLAS_DE_BE\.paraCompletarCuenta\(sinUnoRM\.length\)/);
  assert.equal(D.COPY_PLANTILLAS_DE_BE.paraCompletarCuenta(6), '6 ejercicios en % RM sin 1RM: las cargas quedan para completar.');
  assert.match(PLAN, /COPY_PLANTILLAS_DE_BE\.noEntraron\(unavailableExercises\)/);
  assert.equal(D.resumenDeLasCargas([{ estado: 'RESUELTA' }, { estado: 'SIN_UNO_RM' }]), '1 de 2 cargas en % RM salen del 1RM de la persona; las otras quedan para completar.');
  assert.equal(D.COPY_PLANTILLAS_DE_BE.paraCompletar(['Press de banca plano con barra']), 'Sin 1RM, para completar: Press de banca plano con barra.');
});

test('TEST-ET3-33 · Administración: /admin/training-templates, en la navegación, para ofrecerlas o retirarlas con su historia', () => {
  assert.match(PAGINA, /<PuertaAdministrativa>/);
  assert.match(SECCIONES, /href: '\/admin\/training-templates', texto: COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION\.menu, nota: COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION\.menuNota/);
  assert.doesNotMatch(MENU, /\/admin\/training-templates/, 'una sola entrada: la de la navegación');
  assert.match(ADMIN, /apiAdministrativa\.plantillasDeBe\(token, \{ state: filtro, \.\.\.\(buscado \? \{ q: buscado \} : \{\}\) \}\)/);
  assert.match(ADMIN, /apiAdministrativa\.decidirSobrePlantillaDeBe\(token, p\.key/);
  // DL-212: la historia, con el componente común del catálogo (que lleva `data-historia`).
  assert.match(ADMIN, /<HistoriaDelCatalogo /);
  assert.match(leer('app/admin/catalogo/barra-del-catalogo.tsx'), /data-historia/);
  // El renglón del aviso, reservado (RP-19), y las acciones como botón (sin subrayado).
  assert.match(ADMIN, /recetario__lugar-del-aviso" role="alert"/);
  assert.doesNotMatch(ADMIN, /<a /);
});

test('TEST-ET3-34 · los textos: sin las palabras que BE no usa, y todo «%» con su base', () => {
  const textos = JSON.stringify([D.COPY_PLANTILLAS_DE_BE.queTraen, D.COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION, D.PLANTILLAS_DE_BE]).toLowerCase();
  for (const w of ['cumplimiento', 'adherencia', 'racha', 'puntaje', 'asesorado', 'estación', 'volumen']) assert.equal(textos.includes(w), false, w);
  assert.match(D.COPY_PLANTILLAS_DE_BE.queTraen, /% RM salen del 1RM/);
});

// ─── DL-212 · el ABM de las Plantillas de BE ────────────────────────────────────────────────────────
const F = await import('../src/app/admin/training-templates/formulario.ts');
const EDITOR = leer('app/admin/training-templates/editor-de-la-plantilla-de-be.tsx');
const CA = D.COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION;
const idDe = (campo) => `f-${campo}`;

/** Una plantilla como la responde API-TPB-03, armada desde la semilla (todos sus ejercicios en el catálogo). */
const comoLaApi = (p) => {
  const catalogo = new Map(p.fases.flatMap((f) => f.sesiones.flatMap((s) => s.ejercicios.map((e) => [e.wger, { exerciseId: `00000000-0000-4000-8000-${e.wger.padStart(12, '0')}`, exerciseVersionId: 'v', nombre: e.nombre }]))));
  return { ...D.plantillaDeBeParaLaApi(p, catalogo, 'PUBLISHED'), history: [], content: D.contenidoDeLaPlantillaDeBe(p), versions: [{ version: 1, name: p.nombre, recordedAt: '2026-12-03T12:00:00.000Z', author: 'BE', administratorName: null }] };
};

test('TEST-DL212-TPB-WEB-01 · el borrador de cada plantilla de la semilla vuelve al mismo contenido: abrirla y guardarla sin tocar no manda nada', () => {
  for (const p of D.PLANTILLAS_DE_BE) {
    const api = comoLaApi(p);
    assert.ok(D.PlantillaDeBeParaAdministrarSchema.safeParse(api).success, p.clave);
    const b = F.borradorDe(api);
    assert.deepEqual(F.problemasDelBorrador(b, idDe), [], p.clave);
    assert.equal(F.canonico(F.contenidoDelBorrador(b)), F.canonico(api.content), p.clave);
    assert.equal(F.pedidoDeVersion(api, b), null, `${p.clave}: sin cambios, sin pedido`);
  }
  const api = comoLaApi(D.PLANTILLAS_DE_BE[0]);
  const b = F.borradorDe(api);
  const cambiado = { ...b, nombre: 'Cuerpo completo · 3 días (v2)' };
  const pedido = F.pedidoDeVersion(api, cambiado);
  assert.equal(pedido.expectedVersion, 1);
  assert.equal(pedido.content.name, 'Cuerpo completo · 3 días (v2)');
  assert.ok(D.VersionarPlantillaDeBeRequestSchema.safeParse(pedido).success);
  assert.notEqual(F.claveDelEnvio('k-12345678', pedido), F.claveDelEnvio('k-12345678', { ...pedido, expectedVersion: 2 }));
  assert.equal(F.claveDelEnvio('k-12345678', pedido), F.claveDelEnvio('k-12345678', JSON.parse(JSON.stringify(pedido))));
});

test('TEST-DL212-TPB-WEB-02 · el alta: lo que falta o está mal, con su campo y en voseo; el pedido pasa el contrato', () => {
  const vacio = F.borradorDe(null);
  const problemas = F.problemasDelBorrador(vacio, idDe);
  assert.ok(problemas.some((x) => x.campo === 'f-nombre' && x.texto === CA.problemas.faltaElNombre));
  const sesion = vacio.fases[0].sesiones[0];
  assert.ok(problemas.some((x) => x.campo === `f-${F.campoDeLaSesion(sesion, 'ejercicios')}` && x.texto === CA.problemas.sinEjercicios));
  const ej = F.ejercicioNuevo({ exerciseId: '00000000-0000-4000-8000-000000000001', nombre: 'Sentadilla de BE' });
  const b = { ...vacio, nombre: 'Fuerza básica · 2 días', fases: [{ ...vacio.fases[0], nombre: 'Base', sesiones: [{ ...sesion, ejercicios: [{ ...ej, repeticiones: '8-10', porcentaje: '70', aproximaciones: '2' }] }] }] };
  assert.deepEqual(F.problemasDelBorrador(b, idDe), []);
  const pedido = F.pedidoDeAlta(b);
  assert.ok(D.CrearPlantillaDeBeRequestSchema.safeParse(pedido).success);
  assert.deepEqual(pedido.content.phases[0].sessions[0].exercises[0], { exerciseId: ej.exerciseId, name: 'Sentadilla de BE', sets: 3, repetitions: { min: 8, max: 10 }, oneRepMaxShare: 70, restSeconds: 90, warmUpSets: 2 });
  assert.deepEqual(D.problemasDeLaPlantillaDeBe(pedido.content), []);
  // Las reglas de cada campo.
  const mal = (cambio) => F.problemasDelBorrador({ ...b, fases: [{ ...b.fases[0], ...cambio.fase, sesiones: [{ ...b.fases[0].sesiones[0], ejercicios: [{ ...b.fases[0].sesiones[0].ejercicios[0], ...cambio.ejercicio }] }] }], ...cambio.plantilla }, idDe).map((x) => x.texto);
  assert.deepEqual(mal({ ejercicio: { repeticiones: '10-8' } }), [CA.problemas.repeticiones]);
  assert.deepEqual(mal({ ejercicio: { porcentaje: '120' } }), [CA.problemas.porcentaje]);
  assert.deepEqual(mal({ ejercicio: { porcentaje: '', aproximaciones: '2' } }), [CA.problemas.aproximaciones]);
  assert.deepEqual(mal({ plantilla: { intensidad: 'NONE' } }), [CA.problemas.porcentajeSinIntensidad]);
  assert.deepEqual(mal({ fase: { semanas: '4', descarga: '5' } }), [CA.problemas.descarga]);
  assert.deepEqual(mal({ fase: { modelo: 'DOUBLE', rangoDesde: '10', rangoHasta: '8' } }), [CA.problemas.rango]);
  assert.deepEqual(mal({ ejercicio: { disponible: false } }), [CA.ejercicioNoDisponible]);
  assert.deepEqual(mal({ plantilla: { dias: '9' } }), [CA.problemas.dias]);
  assert.equal(F.leerRepeticiones('8 a 10').max, 10);
  assert.equal(F.leerNumero('2,5'), 2.5);
  for (const texto of Object.values(CA.problemas)) assert.doesNotMatch(texto, /\b(usted|puede|ingrese|debe)\b/i, `en voseo: ${texto}`);
});

test('TEST-DL212-TPB-WEB-03 · la pantalla: la barra común, «Retirar» con diálogo y motivo, el editor y la historia', () => {
  assert.match(ADMIN, /<BarraDelCatalogo[\s\S]*?opciones=\{OPCIONES\}/);
  assert.deepEqual(CA.filtro, { PUBLISHED: 'Ofrecidas', WITHDRAWN: 'Retiradas', ALL: 'Todas' });
  assert.match(ADMIN, /<DialogoDeConfirmacion[\s\S]*?titulo=\{C\.retirarPregunta\(p\.name\)\}[\s\S]*?peligro[\s\S]*?onConfirmar=\{\(\) => void decidir\('WITHDRAW'\)\}/);
  assert.doesNotMatch(ADMIN, /\b(window\.)?confirm\(/);
  assert.match(ADMIN, /<EstadoDeLaLista[\s\S]*?alReintentar=\{\(\) => void leer\(\)\}/);
  assert.match(ADMIN, /<span className="miniatura-administrativa" aria-hidden="true" data-miniatura-de-la-plantilla>/);
  assert.match(ADMIN, /<HistoriaDelCatalogo cambios=\{historiaDeLaPlantilla\(p\)\}/);
  assert.match(ADMIN, /i\.code === 'NAME_ALREADY_IN_CATALOG'\)\) return C\.nombreRepetidoAlOfrecer;/);
  // El editor: el alta y la versión nueva, contra la que se vio; los ejercicios del catálogo de todos (solo disponibles).
  assert.match(EDITOR, /apiAdministrativa\.crearPlantillaDeBe\(token, pedido, claveDelEnvio\(clave, pedido\)\)/);
  assert.match(EDITOR, /apiAdministrativa\.versionarPlantillaDeBe\(token, plantilla\.key, pedido, claveDelEnvio\(clave, pedido\)\)/);
  assert.match(EDITOR, /apiAdministrativa\.ejerciciosDeTodos\(token, \{ state: 'AVAILABLE'/);
  assert.match(EDITOR, /if \(!pedido\) return setFallo\(C\.sinCambios\);/);
  assert.match(EDITOR, /r\.codigo === 'VERSION_CONFLICT'\) \{\s*setConflicto\(true\);/);
  assert.match(PAGINA, /<PuertaAdministrativa>/);
});