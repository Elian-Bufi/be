/**
 * El Resumen de cada área (la maqueta aprobada por Elián el 2026-12-03: «Está aprobada. Veamos cómo se pasa a la
 * realidad»), sin React: la estructura y los textos que fijan las cinco decisiones y las reglas de BE.
 * - Decisión 1: el período de la ficha (4, 8 o 12 semanas y la actual), en la dirección.
 * - Decisión 2: cada pieza lee al entrar en pantalla, compartiendo en vuelo; ninguna lectura compuesta nueva.
 * - Decisión 3: «Para la revisión» reutiliza DL-220: hasta tres, con su nota, y la revisión empieza con la bandeja.
 * - Decisión 4: «Proteínas por comida» con lo registrado por comida (DL-221, `grain=MEAL`).
 * - Decisión 5: los datos de Entrenamiento en Nutrición, solo con acceso a las dos áreas, diciendo de dónde salen.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../src/app/pro/advisees');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
const BASE = leer('resumen-del-area/base.tsx');
const MARCO = leer('resumen-del-area/marco-del-resumen.tsx');
const BANDEJA = leer('resumen-del-area/bandeja.ts');
const NUT = leer('resumen-del-area/nutricion.tsx');
const ENT = leer('resumen-del-area/entrenamiento.tsx');
const ANT = leer('resumen-del-area/antropometria.tsx');
const CICLO = leer('resumen-del-area/ciclo.tsx');
const PENDIENTE = leer('resumen-del-area/pendiente.tsx');
const ADJUNTO = leer('resumen-del-area/adjunto.tsx');
const RES_NUT = leer('nutrition/resumen.tsx');
const RES_ENT = leer('training/resumen.tsx');
const CSS = readFileSync(join(RAIZ, 'graficos/estilos/resumen-del-area.css'), 'utf8');
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('RA-W01 · el período de la ficha: 4, 8 o 12 semanas y la actual, en la dirección, en las tres áreas', () => {
  assert.match(MARCO, /SEMANAS_DE_LA_VISTA_GENERAL\.find\(\(n\) => pedido === `s\$\{n\}`\) \?\? SEMANAS_POR_OMISION/);
  assert.match(MARCO, /periodoEnSemanasDeLaFicha\(semanas, hoy\)/);
  for (const area of ['nutrition/nutricion.tsx', 'training/entrenamiento.tsx', 'anthropometry/antropometria.tsx']) {
    const f = leer(area);
    assert.match(f, /<SelectorDelPeriodoDelResumen periodo=\{periodoDelResumen\} onElegir=\{\(n\) => ir\(\{ p: `s\$\{n\}` \}\)\} \/>/, area);
  }
  // Antropometría suma su Resumen, la primera sección y la que abre sin otra indicación.
  const antropometria = leer('anthropometry/antropometria.tsx');
  assert.match(antropometria, /\{ clave: 'resumen', texto: 'Resumen', icono: 'resumen'/);
  assert.match(antropometria, /: 'resumen';\n/);
  // El contexto de revisión de Nutrición y de Entrenamiento se lee con ese período (hasta 13 semanas: entra en 92 días).
  assert.match(RES_NUT, /api\.contextoDeRevision\(token, asesoradoId, \{ periodStart: periodo\.desde, periodEnd: periodo\.hasta \}\)/);
  assert.match(RES_ENT, /api\.contextoDeRevisionDeEntrenamiento\(token, asesoradoId, \{ periodStart: periodo\.desde, periodEnd: periodo\.hasta \}\)/);
});

test('RA-W02 · cada pieza lee al entrar en pantalla y comparte en vuelo; ninguna lectura compuesta nueva', () => {
  assert.match(BASE, /new IntersectionObserver\(/);
  assert.match(BASE, /rootMargin: '240px 0px'/);
  // Las lecturas viven una vez en la raíz y se piden por nombre: una pedida no se deja de pedir.
  for (const clave of ['nut', 'por-comida', 'tomas', 'balanza', 'sesiones', 'nombres']) assert.match(NUT, new RegExp(`pedidas\\.has\\('${clave}'\\)`), clave);
  for (const clave of ['trn', 'series', 'plan', 'fuerza', 'esfuerzo', 'notas', 'tomas']) assert.match(ENT, new RegExp(`pedidas\\.has\\('${clave}'\\)`), clave);
  // Las proyecciones se comparten mientras están en vuelo con la ficha y la Vista general.
  assert.match(NUT, /leerProyeccionCompartida\(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED'/);
  assert.match(NUT, /useNutricionDeLaVistaGeneral\(pedidas\.has\('nut'\)\)/);
  assert.match(ENT, /useEntrenamientoDeLaVistaGeneral\(pedidas\.has\('trn'\)\)/);
  assert.match(ENT, /compartirLecturaEnCurso\(`objetivos\|\$\{vigente!\.planId\}`/);
  // Cada pieza con datos pide lo suyo con `usePedido`.
  assert.ok((NUT.match(/usePedido\(\[/g) ?? []).length >= 5);
  assert.ok((ENT.match(/usePedido\(\[/g) ?? []).length >= 6);
  for (const f of [NUT, ENT, ANT, BASE, MARCO]) assert.doesNotMatch(f, /api\.resumenDelArea|\/area-summary/);
});

test('RA-W03 · la pieza se toca entera y lleva a su sección; los controles de adentro no navegan', () => {
  assert.match(BASE, /<Enlace ref=\{enlace\} className="ra-pieza__enlace" href=\{destino\.href\}>/);
  assert.match(BASE, /<span className="visualmente-oculto">: abrir \{destino\.texto\}<\/span>/);
  assert.match(BASE, /const CONTROLES_DE_LA_PIEZA = 'a, button, summary, details, input, select, textarea, label, dialog, \[role="button"\], \[tabindex\]';/);
  assert.match(BASE, /enlace\.current\?\.dispatchEvent\(new window\.MouseEvent\('click', \{ bubbles: true, cancelable: true, ctrlKey: e\.ctrlKey, metaKey: e\.metaKey, shiftKey: e\.shiftKey \}\)\)/);
  // Sobre un control, la tarjeta no se eleva: se resalta el control.
  assert.match(CSS, /\.ra-pieza--tocable:has\(:is\(button, summary, input, a:not\(\.ra-pieza__enlace\), \.ra-segmentos\):hover\) \{\n\s*top: 0;/);
  // Cada pieza lleva a una solapa del área (Registros, Plan, Revisiones…), con el mismo patrón.
  for (const [archivo, destinos] of [
    [NUT, ["destino('registros')", "destino('evolucion-antropometria')"]],
    [ENT, ["destino('ejecuciones')", "destino('plan')"]],
    [ANT, ["destino('evaluaciones')", "destino('composicion')", "destino('evolucion')"]],
  ])
    for (const d of destinos) assert.ok(archivo.includes(d), d);
  // Adentro de una revisión (DL-220), la pieza no lleva a ningún lado ni ofrece el clip.
  assert.match(BASE, /const tocable = destino !== null && !adjunto;/);
  assert.match(BASE, /\{clip && !adjunto \? <ClipDeLaRevision chart=\{clip\} \/> : null\}/);
});

test('RA-W04 · «Ver los números» no está a la vista; la tabla gemela, siempre para el lector de pantalla', () => {
  // Oculta en un bloque (una tabla no se achica a 1 px y ensanchaba la página), y a la vista con «Ver los números».
  assert.match(BASE, /<div className=\{abierta \? 'ra-numeros__marco' : 'visualmente-oculto'\}>\n\s*<table id=\{id\} className="ra-numeros__tabla">/);
  assert.match(CSS, /\.ra-numeros__boton:not\(:focus-visible\):not\(\[aria-expanded='true'\]\) \{\n\s*position: absolute;/);
  // Cada gráfico con su tabla.
  for (const [nombre, f, n] of [
    ['Nutrición', NUT, 6],
    ['Entrenamiento', ENT, 4],
    ['Antropometría', ANT, 2],
  ])
    assert.ok((f.match(/numeros=\{/g) ?? []).length >= n, nombre);
  assert.match(CICLO, /export function numerosDelCiclo/);
  // Los gráficos se dibujan a su ancho real: la letra de la página en cualquier ancho (crítica 3, punto 7), de 12,5.
  assert.match(BASE, /new ResizeObserver\(medir\)/);
  assert.match(CSS, /\.ra-grafico text \{\n\s*fill: var\(--tenue\);\n\s*font-family: inherit;\n\s*font-size: 12\.5px;/);
});

test('RA-W05 · los estados: el esqueleto mientras lee, la falla con «Reintentar» y el vacío honesto', () => {
  assert.match(BASE, /<BloqueDeEstado tipo="error" icono=\{ICONO_DE_FALLA\[motivo\]\} titulo=\{`No pudimos leer \$\{que\}`\} onReintentar=\{onReintentar\}/);
  assert.match(BASE, /return <Cargando forma=\{forma\} filas=\{3\} que=\{que\} \/>;/);
  for (const f of [NUT, ENT, ANT]) {
    assert.match(f, /<PiezaCargando /);
    assert.match(f, /<PiezaConFalla /);
    assert.match(f, /<PiezaVacia>/);
  }
  // DL-211: el ejemplo del vacío del área, solo si el vacío está confirmado.
  assert.match(RES_NUT, /\{contexto\?\.ok && !contexto\.datos\.process && planes\?\.ok && planes\.datos\.length === 0 \? <EjemploDelResumenDelArea area="NUTRICION" \/> : null\}/);
  assert.match(RES_ENT, /\{contexto\?\.ok && !contexto\.datos\.process && planes\?\.ok && planes\.datos\.length === 0 \? <EjemploDelResumenDelArea area="ENTRENAMIENTO" \/> : null\}/);
});

test('RA-W06 · las reglas: sin calificar, un faltante no es un cero, nunca «volumen», tinta neutra y lado a lado', () => {
  for (const [nombre, f] of [
    ['base', BASE],
    ['Nutrición', NUT],
    ['Entrenamiento', ENT],
    ['Antropometría', ANT],
    ['ciclo', CICLO],
    ['pendiente', PENDIENTE],
    ['marco', MARCO],
  ]) {
    const codigo = sinComentarios(f);
    assert.doesNotMatch(codigo, /cumplimiento|adherencia|puntaje|[Vv]olumen|mejoró|empeoró|\bbien\b|\bmal\b/, nombre);
  }
  assert.match(NUT, /registros sin cantidades \(no es un cero\)/);
  assert.match(ENT, /Sin sesiones registradas: no quiere decir que no entrenó\./);
  // Lo indicado (hueco) y lo registrado (lleno), lado a lado.
  assert.match(NUT, /rotulo: 'Objetivo', marca: 'hueco'/);
  assert.match(NUT, /rotulo: 'Registrado', marca: 'lleno'/);
  assert.match(ENT, /rotulo: 'Indicado en el plan', marca: 'hueco'/);
  assert.match(ENT, /rotulo: 'Registradas', marca: 'lleno'/);
  // Tinta neutra: los datos con `--grafico-dato`; el color del área, para el ciclo y la franja.
  assert.match(CSS, /\.ra-dato \{\n\s*fill: var\(--grafico-dato\);/);
  assert.match(CSS, /\.ra-franja__borde \{\n\s*stroke: var\(--ra-acento\);/);
  // Coincidir no es causar: los días con sesión solo se marcan, y solo con acceso a Entrenamiento (decisión 5).
  assert.match(NUT, /const sesiones = useEntrenamientoDeLaVistaGeneral\(pedidas\.has\('sesiones'\) && conEntrenamiento\);/);
  assert.match(NUT, /sesiones: conEntrenamiento \? sesiones : null,/);
  assert.match(NUT, /'día con sesión registrada, de su área de Entrenamiento'/);
  assert.match(RES_NUT, /conEntrenamiento=\{marco\?\.training\.available \?\? false\}/);
});

test('RA-W07 · «Proteínas por comida» con lo registrado por comida (DL-221)', () => {
  assert.match(NUT, /\{ periodStart: periodo\.desde, periodEnd: periodo\.hasta, metric: 'PROTEIN', grain: 'MEAL' \}/);
  assert.match(NUT, /leido\.datos\.recordedByMeal\?\.meals/);
  // Sin el marco «a sumar» de la maqueta: es real.
  assert.doesNotMatch(NUT, /a sumar/);
  // Lo indicado en la opción y la media de lo registrado, cada uno con sus días en la tabla.
  assert.match(NUT, /cabecera: \['Comida', 'Indicado en la opción', 'Días', 'Registrado, media', 'Días', 'Días sin el dato'\]/);
});

test('RA-W08 · «Para la revisión» reutiliza DL-220: hasta tres, con su nota, sin guardar nada en el navegador', () => {
  assert.match(BANDEJA, /if \(b\.elegidos\.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS\) return;/);
  assert.doesNotMatch(sinComentarios(BANDEJA), /localStorage|sessionStorage|indexedDB/);
  assert.match(MARCO, /maxLength=\{LARGO_DE_LA_NOTA_DEL_GRAFICO\}/);
  assert.match(MARCO, /Usar en la revisión/);
  // La revisión empieza con lo de la bandeja y la vacía al registrarse.
  for (const [f, area] of [
    [leer('nutrition/revisiones.tsx'), 'NUTRICION'],
    [leer('training/revisiones.tsx'), 'ENTRENAMIENTO'],
  ]) {
    assert.match(f, new RegExp(`useState<GraficoAdjunto\\[\\]>\\(\\(\\) => graficosDeLaBandeja\\(asesoradoId, '${area}'\\)\\)`));
    // Se vacía al registrarse, antes de abrir el plan o volver a la lista (DL-242: con «Registrar y preparar…» puede abrir el plan).
    assert.match(f, new RegExp(`vaciarLaBandeja\\(asesoradoId, '${area}'\\);[^]*?onRegistrada\\(r\\.datos\\.data\\.reviewId, noSePreparo \\?\\? undefined\\);`));
  }
  // Y la revisión dibuja los gráficos del Resumen con su pieza, con el período con que se adjuntaron.
  const adjuntos = leer('seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /\{esDelResumenDelArea\(chart\) \? <GraficoDelResumenDelArea chart=\{chart\} \/> : <GraficoDeLaTarjetaEnPantalla chart=\{chart\} \/>\}/);
  assert.match(ADJUNTO, /adjunto: true/);
  // «Preparar la revisión» lleva el período de los gráficos (DL-220).
  for (const f of [RES_NUT, RES_ENT]) assert.match(f, /preparar: '1', 'graficos-desde': periodo\.desde, 'graficos-hasta': periodo\.hasta/);
});

test('RA-W09 · los anchos: 1024 con las dos piezas de la columna lado a lado y el peso en la fila entera; 1200 en dos columnas', () => {
  assert.match(CSS, /@media \(min-width: 64rem\) \{\n\s*\.ra-columna \{\n\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(CSS, /\.ra-fila--tres > :last-child \{\n\s*grid-column: 1 \/ -1;/);
  assert.match(CSS, /@media \(min-width: 75rem\) \{\n\s*\.ra-fila--principal \{\n\s*grid-template-columns: minmax\(0, 7fr\) minmax\(0, 5fr\);/);
  // Los gráficos no se agrandan: se dibujan al ancho de su tarjeta.
  assert.match(CSS, /\.ra-grafico \{\n\s*display: block;\n\s*max-width: 100%;/);
});
