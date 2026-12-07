/**
 * Claridad de la ficha (crítica externa del 2026-12-07; DL-232, a ratificar). La lógica, sin React; las pantallas,
 * leyendo el componente, como el resto de las pruebas del website:
 * - CF-01: los números de la Vista general dicen su base: las calorías (la tarjeta no cuenta los subtotales; el indicador
 *   sí, y lo dice al lado del número), las sesiones (realizadas y no realizadas, iguales en la tarjeta y en «Actividad
 *   reciente») y cada suma de pliegues con su nombre;
 * - CF-02: mientras se lee lo nuevo desde la revisión va el esqueleto, no «nada nuevo registrado todavía»;
 * - CF-03: la toma nueva: una vacía no se guarda y dice por qué, cada método dice qué le falta, la edad se propone desde la
 *   toma anterior (con un toque, nunca sola) y el título no promete la figura cuando va en lista;
 * - CF-04: la pista de las pestañas va abajo y se cierra al tocar o al cambiar de vista;
 * - CF-05: «Te toca a vos» con «Vencidas» aparte, con su marca discreta y sus días;
 * - CF-06: «Plantillas» en el editor, y los textos chicos (la pista del Resumen de Antropometría, el singular).
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const d = await import('@be/domain');
const M = await import('../src/app/pro/mesa.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const TARJETAS = leer('app/pro/advisees/seguimiento/resumen-area.tsx');
const RESUMEN = leer('app/pro/advisees/seguimiento/resumen.tsx');
const INDICADORES = leer('app/pro/advisees/seguimiento/resumen-indicadores.tsx');
const PREPARACION = leer('app/pro/advisees/anthropometry/preparacion.tsx');
const METODOS = leer('app/pro/advisees/anthropometry/eleccion-de-metodos.tsx');
const FIGURA = leer('app/pro/advisees/anthropometry/figura-de-la-carga.tsx');
const PISTA = leer('components/pista.tsx');
const PESTANAS = leer('components/pestanas.tsx');
const MESA = leer('app/pro/te-toca-a-vos.tsx');

test('CF-01 · las calorías: la tarjeta dice los subtotales que no cuenta y el indicador, los que cuenta, al lado del número', () => {
  assert.match(TARJETAS, /regla: baseDeLaMediaDeLaTarjeta\(datos\.media\.dias, datos\.subtotales\),/);
  // Los subtotales de la tarjeta son los mismos días que el indicador cuenta como subtotales: cerrados, con valor y a medias.
  assert.match(TARJETAS, /subtotales: subtotalesDelPeriodo\(serie\.points, eje\.desde, eje\.hasta, hoy\),/);
  // Revisión del PR 377: la misma regla que el indicador (PARTIAL), no «todo lo que no es COMPLETE»: un día UNKNOWN no es
  // un subtotal en ninguno de los dos lados, y hoy (en curso) tampoco.
  const p = (date, quality, value = 1000, extra = {}) => ({ date, dateEnd: null, value, quality, partialBucket: false, ...extra });
  const puntos = [p('2026-12-01', 'COMPLETE'), p('2026-12-02', 'PARTIAL'), p('2026-12-03', 'UNKNOWN', null), p('2026-12-04', 'UNKNOWN'), p('2026-12-05', 'PARTIAL'), p('2026-12-07', 'PARTIAL', 300, { partialBucket: true })];
  assert.equal(d.subtotalesDelPeriodo(puntos, '2026-12-01', '2026-12-07', '2026-12-07'), 2);
  assert.equal(d.subtotalesDelPeriodo(puntos, '2026-12-03', '2026-12-07', '2026-12-07'), 1, 'solo los del período');
  assert.match(INDICADORES, /definicion\.resumenDePeriodo === 'MEDIA_DE_DIAS_CON_DATOS' && r\.dias !== null\s*\? baseDeLaMediaDelIndicador\(r\.n, r\.parciales\)/);
  // La regla de la métrica no cambió: sigue siendo `resumirPeriodo` (sus oráculos, en el dominio).
  assert.match(INDICADORES, /const r = resumirPeriodo\(serie, definicion, desde, hasta, hoy\);/);
});

test('CF-01 · las sesiones: realizadas y «no realizadas», de las mismas sesiones, en la tarjeta y en «Actividad reciente»', () => {
  assert.match(TARJETAS, /const \{ realizadas: hechas, noRealizadas \} = cuentaDeLasSesiones\(datos\.sessions\);/);
  assert.match(TARJETAS, /regla: `\$\{hechas === 1 \? 'realizada' : 'realizadas'\} en el período\$\{noRealizadas > 0 \? ` · \$\{noRealizadasEnPalabras\(noRealizadas\)\}` : ''\}`/);
  assert.match(RESUMEN, /const \{ lectura: deEntrenamiento \} = useEntrenamientoDeLaVistaGeneral\(conSesiones\);/);
  assert.match(RESUMEN, /const valor = sesiones \? `\$\{sesionesRealizadasEnPalabras\(sesiones\)\} en el período` : cuenta\(e\.registeredExecutions, 'registrada', 'registradas'\);/);
  assert.doesNotMatch(RESUMEN, /cuenta\(e\.registeredExecutions, 'sesión', 'sesiones'\)/, 'ya no dice «33 sesiones» al lado de una tarjeta que dice 32');
});

test('CF-01 · cada suma de pliegues dice cuál es', () => {
  assert.equal(d.nombreDeLaSumaDePliegues(d.PLIEGUES_ISAK_8), 'Suma de 8 pliegues (ISAK)');
  assert.equal(d.nombreDeLaSumaDePliegues([...d.PLIEGUES_ISAK_6].reverse()), 'Suma de 6 pliegues (ISAK)', 'el orden no importa');
  assert.equal(d.nombreDeLaSumaDePliegues(['pliegue-triceps', 'pliegue-subescapular', 'pliegue-pectoral']), 'Suma de los 3 pliegues medidos');
  assert.equal(d.nombreDeLaSumaDePliegues(['pliegue-triceps']), 'El único pliegue medido');
  assert.match(leer('app/pro/advisees/resumen-del-area/antropometria.tsx'), /rotulo: deLaUltima\.length > 0 \? nombreDeLaSumaDePliegues\(deLaUltima\) : 'Suma de pliegues'/);
  assert.match(leer('app/pro/advisees/seguimiento/evolucion-de-las-tomas.ts'), /\{ metrica: 'suma-6-pliegues-isak', nombre: 'Suma de 6 pliegues \(ISAK\)' \}/);
});

test('CF-02 · mientras se lee lo nuevo desde la revisión, el esqueleto; «nada nuevo» solo con todo leído', () => {
  assert.match(TARJETAS, /\{cargando \? \(\s*<span className="vg-ciclo__cargando" data-cargando-lo-nuevo>/);
  assert.match(TARJETAS, /<span className="esqueleto__barra vg-ciclo__esqueleto" aria-hidden="true" \/>/);
  assert.match(TARJETAS, /cargando=\{observaciones === null \|\| !lectura \|\| !energia \|\| energia\.tipo === 'cargando'\}/, 'Nutrición: la síntesis y los días');
  assert.match(TARJETAS, /antes=\{null\} cargando=\{observaciones === null\} \/>/, 'Entrenamiento: la síntesis');
  // «nada nuevo» quedó adentro de la rama ya leída.
  const rama = TARJETAS.slice(TARJETAS.indexOf('{cargando ? ('), TARJETAS.indexOf("' nada nuevo registrado todavía'"));
  assert.ok(rama.includes(') : ('), 'el texto va en la rama de lo ya leído');
});

test('CF-03 · la toma nueva: vacía no se guarda, cada método dice qué le falta, la edad se propone y el título no promete la figura', () => {
  // Lo escrito, no lo que se pudo leer: «7,,5» no es una toma vacía, y `revisar()` marca el campo (revisión del PR 377).
  assert.match(PREPARACION, /const algoEscritoEnLosCampos = universo\.some\(\(m\) => escritoDe\(m\)\.valor\.trim\(\) !== ''\);\n\s*const sinNadaParaGuardar = !algoEscritoEnLosCampos && libres\.length === 0;/);
  assert.match(PREPARACION, /if \(texto\.trim\(\) !== '' && leerNumero\(texto\) === null\) problemas\[idDelValor\(m\.clave\)\] = motivoDeNumeroIlegible\(texto\);/);
  // Sin ninguna medición escrita, lo cambiado no se puede guardar: salir no pregunta por eso (revisión del PR 377).
  assert.match(PREPARACION, /useCambiosSinGuardar\(hayCambios && !sinMedicionesEscritas, 'la toma en preparación'\);/);
  // La fecha de la toma anterior, en la misma hora local que el momento de esta (el campo `datetime-local`).
  assert.match(PREPARACION, /setAnterior\(\{ edad, fecha: paraElCampo\(detalle\.datos\.data\.occurredAt\)\.slice\(0, 10\) \}\)/);
  assert.doesNotMatch(PREPARACION, /America\/Argentina\/Buenos_Aires/);
  assert.match(PREPARACION, /aria-disabled=\{sinNadaParaGuardar \? true : undefined\}/);
  assert.match(PREPARACION, /aria-describedby=\{sinNadaParaGuardar \? 'estado-de-la-toma' : undefined\}/);
  assert.match(PREPARACION, /if \(!sinNadaParaGuardar\) void guardar\(\);/);
  assert.equal(d.COPY_ANTROPOMETRIA.sinMedicionesParaGuardar, 'Para guardar la toma, escribí al menos una medición.');
  assert.match(PREPARACION, /conDato=\{conDato\}/);
  assert.match(METODOS, /const falta = loQueFaltaParaCalcular\(pide, conDato\);/);
  // La edad: de la última toma registrada que la tenga, con un botón; nunca se escribe sola.
  assert.match(PREPARACION, /if \(!ultima \|\| !ultima\.summary\.metrics\.includes\('edad'\)\) return;/);
  assert.match(PREPARACION, /onClick=\{\(\) => escribir\('edad', \{ valor: String\(propuestaDeEdad\.edad\) \}\)\}/);
  assert.doesNotMatch(sinComentarios(PREPARACION), /useEffect\([^)]*escribir\('edad'/, 'no se escribe sola');
  assert.match(d.COPY_ANTROPOMETRIA.edadPropuesta(35, 33, '10 mar 2025', 2), /^Propuesta: 35 años, la edad de la toma del 10 mar 2025 \(33\) más 2 años completos desde entonces\. BE no guarda la fecha de nacimiento: confirmala antes de usarla\.$/);
  // Una edad anterior con decimales se dice con coma, no como el número crudo («33.5»); la propuesta va en años cumplidos.
  assert.match(d.COPY_ANTROPOMETRIA.edadPropuesta(d.edadPropuesta({ edad: 33.5, fecha: '2025-03-10' }, '2027-04-01').edad, 33.5, '10 mar 2025', 2), /^Propuesta: 35 años, la edad de la toma del 10 mar 2025 \(33,5\) más/);
  assert.equal(d.COPY_ANTROPOMETRIA.usarLaEdadPropuesta(35), 'Usar 35 años');
  // En lista, otro título.
  assert.match(FIGURA, /useLayoutEffect\(\(\) => \{\s*onEnLista\?\.\(enLista\);\s*\}, \[enLista, onEnLista\]\);/);
  assert.match(PREPARACION, /\{figuraEnLista \? COPY_ANTROPOMETRIA\.medidasPorSitio : COPY_ANTROPOMETRIA\.medidasDeLaFigura\}/);
  assert.doesNotMatch(d.COPY_ANTROPOMETRIA.medidasPorSitio, /figura/i);
});

test('CF-04 · la pista de una pestaña va abajo y se cierra al tocarla o al cambiar de vista', () => {
  assert.match(PESTANAS, /<Pista texto=\{v\.pista\} lado="abajo" cerrarAlTocar cerrarCon=\{actual\}>/);
  assert.match(PISTA, /top: lado === 'abajo' \? \(entraAbajo \|\| arriba < MARGEN \? abajo : arriba\) : arriba >= MARGEN \? arriba : abajo/);
  assert.match(PISTA, /onClick=\{cerrarAlTocar \? \(\) => ocultar\(0\) : undefined\}/);
  assert.match(PISTA, /if \(Object\.is\(cierreAnterior\.current, cerrarCon\)\) return;/);
  // Las demás pistas siguen como estaban: arriba, y el toque no las cierra.
  assert.match(PISTA, /lado = 'arriba',\n\s*cerrarAlTocar = false,/);
});

test('CF-05 · «Te toca a vos»: «Vencidas» aparte, con cuántas y la más atrasada; después «El resto»', () => {
  assert.equal(M.estaVencido({ kind: 'REVIEW_OVERDUE' }), true);
  assert.equal(M.estaVencido({ kind: 'REVIEW_DUE_SOON' }), false);
  assert.equal(M.encabezadoDeVencidas([{ daysOverdue: 3 }]), '1 revisión, hace 3 días');
  assert.equal(M.encabezadoDeVencidas([{ daysOverdue: 2 }, { daysOverdue: 9 }]), '2 revisiones, la más atrasada hace 9 días');
  assert.equal(M.encabezadoDeVencidas([{ daysOverdue: 1 }]), '1 revisión, hace 1 día');
  assert.equal(M.COPY_MESA.vencidas, 'Vencidas');
  // El segundo grupo junta también lo que no tiene fecha: un título neutro (revisión del PR 377).
  assert.equal(M.COPY_MESA.elResto, 'El resto');
  // Con páginas sin leer, «al menos» y la más atrasada de las leídas.
  assert.equal(M.encabezadoDeVencidas([{ daysOverdue: 2 }, { daysOverdue: 9 }], false), 'al menos 2 revisiones, la más atrasada de las leídas hace 9 días');
  assert.equal(M.encabezadoDeVencidas([{ daysOverdue: 3 }], false), 'al menos 1 revisión, la más atrasada de las leídas hace 3 días');
  assert.match(MESA, /encabezadoDeVencidas\(vencidas, listo\?\.completa \?\? true\)/);
  for (const t of [M.COPY_MESA.vencidas, M.COPY_MESA.elResto, M.encabezadoDeVencidas([{ daysOverdue: 4 }]), M.encabezadoDeVencidas([{ daysOverdue: 4 }], false)]) assert.deepEqual(d.terminosProhibidosDeCarteraEn(t), [], t);
  // Por persona: una persona con una vencida va entera en «Vencidas»; las demás, en «El resto».
  assert.match(MESA, /const conVencidas = personas\.filter\(\(x\) => x\.pendientes\.some\(estaVencido\)\);/);
  assert.match(MESA, /<section className="mesa-grupo" data-grupo="vencidas" aria-labelledby=\{`\$\{id\}-vencidas`\}>/);
  assert.match(MESA, /<section className="mesa-grupo" data-grupo="resto" aria-labelledby=\{`\$\{id\}-resto`\}>/);
  // Por pendiente: la misma tabla, en dos grupos.
  assert.match(MESA, /<tbody data-grupo="vencidas">/);
  assert.match(MESA, /<th colSpan=\{4\} scope="rowgroup" className="mesa-grupo__titulo">/);
  // La marca es discreta: un punto en el color del texto, nunca un color de alarma.
  const css = leer('app/globals.css');
  assert.match(css, /\.pendiente\[data-tipo='REVIEW_OVERDUE'\] \.pendiente__texto::before \{\n\s*content: '';/);
  const marca = css.slice(css.indexOf('.mesa-grupo__marca,'), css.indexOf('.tabla-de-pendientes__grupo th'));
  assert.match(marca, /background: currentColor;/);
  assert.doesNotMatch(marca, /--peligro|--error/);
  // El orden por persona es el de siempre: la cola del cajón no cambia.
  const fila = (persona, kind, daysOverdue = null) => ({ kind, domain: 'nutrition', since: null, daysOverdue, daysUntil: null, advisee: { identityId: `p${persona}`, displayName: '' } });
  const filas = [fila(1, 'PLAN_DRAFT_PENDING'), fila(2, 'REVIEW_OVERDUE', 4), fila(3, 'REVIEW_DUE_SOON'), fila(2, 'NO_ACTIVE_PLAN')];
  const personas = M.porPersona(filas);
  const conVencidas = personas.filter((x) => x.pendientes.some(M.estaVencido));
  assert.deepEqual(personas.slice(0, conVencidas.length), conVencidas, 'las personas con una vencida son las primeras');
});

test('CF-06 · «Plantillas» en el editor, y los textos chicos', () => {
  const galeria = leer('app/pro/advisees/galeria-de-presets.tsx');
  // Las dos pestañas, con nombres que se distinguen (revisión del PR 377); el enlace dice adónde lleva.
  assert.match(galeria, /presets: 'De fase, sesión y series',\n\s*plantillas: 'Planes enteros',/);
  assert.match(galeria, /<Enlace href="\/pro\/templates" [^>]*data-ir-a-plantillas>\s*\{COPY_GALERIA_POR_NIVEL\.irAPlantillas\}/);
  assert.match(galeria, /irAPlantillas: 'Ver «Plantillas y habituales»',/);
  assert.match(galeria, /`Plantillas de series para \$\{sesion\}`/);
  assert.equal(d.COPY_PRESETS.galeria, 'Plantillas');
  assert.match(leer('app/pro/advisees/estacion/estacion.ts'), /presets: 'Plantillas',/);
  // Ningún «modelo» de la galería o del editor en pantalla.
  for (const archivo of ['app/pro/advisees/galeria-de-presets.tsx', 'app/pro/advisees/estacion/estacion.ts', 'app/pro/advisees/training/guardar-como-preset.tsx', 'app/pro/advisees/training/prescripcion-habitual.tsx', 'app/pro/advisees/training/ayudas-del-editor.tsx', 'app/pro/advisees/training/deshacer-del-editor.ts', 'app/pro/advisees/asistente/paso-que-sigue.ts']) {
    assert.doesNotMatch(sinComentarios(leer(archivo)), /['`«][^'`»\n]*\b[Mm]odelos?\b/, archivo);
  }
  assert.doesNotMatch(JSON.stringify(d.COPY_PRESETS), /\b[Mm]odelos?\b/);
  // La pista del Resumen de Antropometría dice lo que hay: sin objetivo ni plan.
  assert.match(leer('app/pro/advisees/anthropometry/antropometria.tsx'), /pista: COPY_PISTAS\.secciones\.resumenDeAntropometria \}/);
  assert.doesNotMatch(d.COPY_PISTAS.secciones.resumenDeAntropometria, /objetivo|plan/i);
  // «1 registrada como no realizada», en singular.
  assert.match(leer('app/pro/advisees/seguimiento/informacion.tsx'), /contar\(conCalidad\('SESSION_NOT_COMPLETED'\), 'registrada como no realizada', 'registradas como no realizadas'\)/);
});

test('CF-07 · revisión del PR 377: el editor abierto sobre un borrador que otra pestaña reemplazó lo dice y ofrece abrir el actual', () => {
  assert.match(d.COPY_GUARDADO.reemplazado, /^Este borrador se reemplazó en otra pestaña/);
  assert.equal(d.COPY_GUARDADO.abrirElActual, 'Abrir el actual');
  for (const archivo of ['app/pro/advisees/nutrition/editor.tsx', 'app/pro/advisees/training/editor.tsx']) {
    const editor = leer(archivo);
    // Un 404 al guardar no se reintenta ni se toma por un fallo de red: se dice, y el autoguardado se detiene.
    assert.match(editor, /if \(r\.tipo === 'API' && r\.codigo === 'RESOURCE_NOT_FOUND'\) \{\n\s*setGuardando\(false\);\n\s*setReemplazado\(true\);/, archivo);
    assert.match(editor, /!conflicto && !reemplazado &&/, archivo);
    // «Abrir el actual» vuelve a leer el plan (el borrador que quedó).
    assert.match(editor, /<p data-borrador-reemplazado>\{COPY_GUARDADO\.reemplazado\}<\/p>[\s\S]{0,200}onDescartado\(\);[\s\S]{0,80}\{COPY_GUARDADO\.abrirElActual\}/, archivo);
  }
});

test('CF · los textos nuevos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const archivo of ['app/pro/advisees/seguimiento/resumen-area.tsx', 'app/pro/advisees/seguimiento/resumen.tsx', 'app/pro/advisees/anthropometry/preparacion.tsx', 'app/pro/advisees/anthropometry/eleccion-de-metodos.tsx', 'app/pro/te-toca-a-vos.tsx', 'app/pro/mesa.ts']) {
    assert.doesNotMatch(sinComentarios(leer(archivo)), /cumplimiento|adherencia|volumen/i, archivo);
  }
});
