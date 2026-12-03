/**
 * La Vista general de la ficha (rediseño del 2026-12-03; DL-217) · lo que el website promete, leído en el código:
 *  1. las tres tarjetas comparten filas (subgrid) y cada una tiene sus siete filas en el mismo orden;
 *  2. los anillos son repartos y lo dicen; ningún «cumplimiento», «adherencia» ni «volumen»; la pastilla de la revisión
 *     no cambia de color por la cercanía;
 *  3. cada gráfico se lee sin el globo: su lectura en texto, su tabla «Ver los números» y, en los gráficos por semana,
 *     una sola marca tabulable que se recorre con las flechas; las marcas de un `role="img"` no reciben el foco;
 *  4. un faltante no es un cero: la semana sin datos va con contorno, lo posterior a hoy con «—», la sesión en otro día
 *     con su propia marca;
 *  5. el período en semanas (4, 8 y 12, por omisión 12) es el mismo período de la ficha;
 *  6. las lecturas: la clave nueva de Entrenamiento, las de Nutrición compartidas con los indicadores, la de
 *     Antropometría en la ventana del período.
 * Las cuentas (eje, grupos de zonas, mancuernas) las prueba el dominio (`vista-general-de-la-ficha.test.ts`).
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = (r) => readFileSync(new URL(`../src/${r}`, import.meta.url), 'utf8');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const TARJETAS = leer('app/pro/advisees/seguimiento/resumen-area.tsx');
const GRAFICOS = leer('app/pro/advisees/seguimiento/graficos-de-la-vista-general.tsx');
const LECTURAS = leer('app/pro/advisees/seguimiento/lecturas-de-la-vista-general.ts');
const RESUMEN = leer('app/pro/advisees/seguimiento/resumen.tsx');
const BARRA = leer('app/pro/advisees/seguimiento/barra.tsx');
const CSS = leer('app/pro/advisees/graficos/estilos/vista-general.css');
const TOKENS = leer('app/tokens.css');

const ESTADO = await import('../src/app/pro/advisees/seguimiento/estado.ts');

test('1 · las tres tarjetas comparten ocho filas (la cabecera y las siete de la maqueta) desde 1200 px', () => {
  assert.match(CSS, /@media \(min-width: 75rem\) \{[\s\S]*?grid-template-rows: repeat\(8, auto\);[\s\S]*?grid-row: span 8;\s*grid-template-rows: subgrid;/);
  // Las filas de cada tarjeta, en el orden de la maqueta: plan, ciclo, cifras, anillo, semanas, detalle y acción.
  for (const fila of ['area__fila--cabecera', 'area__fila--ciclo', 'area__fila--cifras', 'area__fila--anillo', 'area__fila--banda', 'area__fila--detalle']) {
    assert.ok(TARJETAS.includes(fila), fila);
  }
  assert.match(TARJETAS, /className="area__accion"/);
  // A 1024, una tarjeta por fila con dos columnas y las semanas a la derecha; los gráficos con su tope de ancho.
  assert.match(CSS, /'cifras banda'\s*'anillo banda'\s*'detalle banda'/);
  assert.match(CSS, /max-width: 440px;[\s\S]*max-width: 520px;/);
  // El botón lleno sigue siendo uno solo, con la regla de la cabecera de la ficha.
  assert.match(TARJETAS, /const llena = areaDelBotonLleno\(d, hoy\);/);
});

test('2 · los anillos son repartos y lo dicen; sin palabras que califiquen; la pastilla no se pinta por la cercanía', () => {
  const avisos = TARJETAS.match(/suma (100 %|el peso de la toma): muestra el reparto, no un avance/g) ?? [];
  assert.equal(avisos.length, 3, 'Nutrición, Entrenamiento y Antropometría');
  assert.match(TARJETAS, /Base: las kcal de los tres macros \(4, 4 y 9 por gramo\)/);
  // Cada «%» de las tablas va con su número real al lado (ED-30): los gramos, las series o los kilos.
  assert.match(TARJETAS, /\{g\(gramosDelObjetivo\[m\]\) \? <small>/);
  // Con un decimal fijo, como la maqueta: «29,0», no «29», al lado de «16,4».
  assert.match(TARJETAS, /<td>\{numeroConPrecision\(x\.kg, 1\)\}<\/td>\s*<td>\{numeroConPrecision\(x\.porcentaje, 1\)\} %<\/td>/);
  for (const [nombre, fuente] of [
    ['tarjetas', TARJETAS],
    ['gráficos', GRAFICOS],
    ['lecturas', LECTURAS],
    ['resumen', RESUMEN],
  ]) {
    assert.doesNotMatch(sinComentarios(fuente), /cumplimiento|adherencia|volumen|racha|te faltan/i, nombre);
  }
  // La pastilla: ícono y texto; su clase depende solo de si es la del botón lleno, nunca de cuántos días faltan.
  assert.match(TARJETAS, /<p className=\{llena \? 'vg-pastilla' : 'vg-pastilla vg-pastilla--tenue'\}>/);
  assert.doesNotMatch(CSS, /vg-pastilla--(urgente|cerca|vencida)/);
});

test('3 · cada gráfico se lee sin el globo: lectura, tabla y una sola marca tabulable por gráfico semanal', () => {
  // El grupo semanal: el dibujo oculto para el lector, una marca por semana con su texto, roving con flechas y Escape.
  assert.match(GRAFICOS, /<svg className="vg-grafico" viewBox=\{`0 0 \$\{ANCHO\} \$\{alto\}`\} role="group" aria-label=\{lectura\}>\s*<g aria-hidden="true">\{children\}<\/g>/);
  assert.match(GRAFICOS, /aria-label=\{textoDeLaSemana\(i\)\}\s*tabIndex=\{i === activa \? 0 : -1\}/);
  assert.match(GRAFICOS, /e\.key === 'ArrowRight'[\s\S]*e\.key === 'ArrowLeft'[\s\S]*e\.key === 'Home'[\s\S]*e\.key === 'End'/);
  assert.match(GRAFICOS, /if \(e\.key === 'Escape'\) \{\s*cerrar\(\);/);
  // Los gráficos de una frase: `role="img"` con su lectura y ninguna marca tabulable adentro (crítica 3, punto 5).
  const deUnaFrase = GRAFICOS.slice(GRAFICOS.indexOf('export function GraficoQueSeLee'), GRAFICOS.indexOf('// ─── Lo común a las bandas'));
  assert.match(deUnaFrase, /role="img" aria-label=\{lectura\}/);
  assert.doesNotMatch(GRAFICOS.slice(GRAFICOS.indexOf('// ─── Lo común a las bandas')), /tabIndex/);
  // Cada uso lleva su lectura, y las bandas y el 1RM su gemelo en tabla.
  // Cada uso, hasta el cierre de su etiqueta (`/>` o el `>` de las props, en su propio renglón).
  const usos = [...TARJETAS.matchAll(/<(GraficoPorSemana|AnilloDeComposicion|BarrasPareadas|LineasDeFuerza|Mancuernas|CicloDeRevision|TomasSobreElEje)\b/g)].map((m) => {
    const resto = TARJETAS.slice(m.index);
    const cierre = resto.search(/\n\s*\/?>|\s\/>/);
    return resto.slice(0, cierre < 0 ? 3000 : cierre + 3);
  });
  assert.ok(usos.length >= 10, `${usos.length} gráficos`);
  for (const u of usos) assert.match(u, /lectura=/, u.slice(0, 60));
  assert.ok((TARJETAS.match(/<VerLosNumeros/g) ?? []).length >= 4, 'Nutrición, Entrenamiento, el 1RM y la toma a toma');
  // La letra mínima de los gráficos es de 10 px (crítica 3, punto 7).
  for (const m of CSS.matchAll(/\.vg-grafico[^{]*\{[^}]*font-size: (\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 10, m[0]);
});

test('4 · un faltante no es un cero: contorno, «—», la línea cortada y la sesión en otro día con su marca', () => {
  assert.match(CSS, /\.vg-semana-sin \{\s*fill: var\(--pista\);\s*stroke: var\(--grafico-hueco\);/);
  assert.match(TARJETAS, /case 'OTRO_DIA':\s*return <path key=\{d\.fecha\} d=\{`M\$\{cx\} \$\{yy - 3\.8\}/, 'el rombo lleno');
  assert.match(TARJETAS, /case 'DESPUES':\s*return <line[^>]*className="vg-raya"/, 'después de hoy, «—»');
  assert.match(TARJETAS, /if \(f > eje\.hoy\) return <line[^>]*className="vg-raya"/, 'también en Nutrición');
  // La línea de la media se corta en la semana sin media, y la del 1RM en la semana sin el ejercicio.
  assert.match(TARJETAS, /if \(s\.media === null \|\| !s\.rango\) \{\s*if \(tramo\.length\) tramos\.push\(tramo\);/);
  assert.match(GRAFICOS, /if \(v === null\) \{\s*if \(tramo\.length\) tramos\.push\(tramo\);/);
  // «Sin registros» sin transparencia (crítica 3, punto 4) y la semana en curso punteada.
  assert.match(CSS, /\.vg-hueco \{\s*fill: var\(--grafico-hueco\);\s*\}/);
  assert.match(CSS, /\.vg-semana-en-curso \{[\s\S]*?stroke-dasharray: 3 3;/);
  // Los dos temas tienen la tinta de datos y el gris «otros».
  assert.equal((TOKENS.match(/--grafico-dato:/g) ?? []).length, 2);
  assert.equal((TOKENS.match(/--composicion-otros:/g) ?? []).length, 2);
});

test('5 · el período en semanas: 4, 8 y 12, por omisión 12 en la Vista general, y es el mismo período de la ficha', () => {
  const hoy = '2026-12-02';
  const doce = ESTADO.leerPeriodo(new URLSearchParams('p=s12'), hoy);
  assert.deepEqual([doce.desde, doce.hasta, doce.semanas, doce.preset], ['2026-09-07', hoy, 12, null]);
  assert.deepEqual(ESTADO.parametrosDePeriodo(doce), { p: 's12', desde: null, hasta: null, etapa: null });
  assert.equal(ESTADO.leerPeriodo(new URLSearchParams('p=s4'), hoy).desde, '2026-11-02');
  assert.equal(ESTADO.leerPeriodo(new URLSearchParams('p=s5'), hoy).preset, 90, 'lo que no vale vuelve al por omisión');
  // Sin nada en la dirección: 12 semanas en la Vista general; 90 días en las demás vistas, como siempre.
  assert.equal(ESTADO.periodoDeLaFicha(new URLSearchParams(''), null, hoy, true).semanas, 12);
  assert.equal(ESTADO.periodoDeLaFicha(new URLSearchParams(''), null, hoy).preset, 90);
  // TB-16: con un acompañamiento más corto, arranca el día del vínculo y lo dice.
  const corto = ESTADO.periodoDeLaFicha(new URLSearchParams(''), '2026-11-20', hoy, true);
  assert.deepEqual([corto.desde, corto.desdeElVinculo], ['2026-11-20', true]);
  // Lo elegido en la dirección manda también en la Vista general.
  assert.equal(ESTADO.periodoDeLaFicha(new URLSearchParams('p=30'), null, hoy, true).preset, 30);
  // El selector: botones con `aria-pressed`, el período aplicado dicho en vivo y el control de siempre al lado.
  assert.match(BARRA, /aria-pressed=\{periodo\.semanas === n\}/);
  assert.match(BARRA, /aria-live="polite">\s*Período aplicado: \{aplicado\}/);
  assert.match(BARRA, /\{n\} sem\./);
});

test('6 · las lecturas: la clave de DL-217, Nutrición compartida con los indicadores y Antropometría en el período', () => {
  assert.match(LECTURAS, /'TRAINING_PRESCRIBED_VS_RECORDED', \{ periodStart: periodo\.desde, periodEnd: periodo\.hasta \}/);
  assert.match(LECTURAS, /\['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'\]/);
  assert.match(LECTURAS, /leerProyeccionCompartida\(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED'/);
  assert.match(leer('app/pro/advisees/seguimiento/series.ts'), /leerProyeccionCompartida\(token, asesoradoId, pedido\.clave, pedido\.filtro\)/, 'los indicadores, por la misma lectura en vuelo');
  // El 1RM sin una lectura de índice: los ejercicios salen de lo disponible, solo los de la lista de la estimación.
  assert.match(LECTURAS, /entraEnLaEstimacion\(e\.exerciseKey\.slice\(2\)\)/);
  assert.match(LECTURAS, /includeOrientative: 'false'/);
  assert.match(TARJETAS, /useLecturaDeLaComposicion\(token, asesoradoId, eje\.desde, eje\.hasta, sesionPerdida, METRICAS_DE_LA_TARJETA\)/);
  // Un área sin acceso no tiene tarjeta; sin nada registrado, «Empezar el plan» como hasta ahora.
  assert.match(TARJETAS, /\{d\.training\.available \? \(/);
  assert.match(TARJETAS, /<EmpezarElPlan area="NUTRICION" href=\{ruta\('NUTRICION', 'plan'\)\} \/>/);
});

test('7 · arriba la próxima revisión y abajo la actividad reciente, con lo ya leído y renglones que se tocan enteros', () => {
  assert.match(RESUMEN, /function ProximaRevision\(\)/);
  assert.match(RESUMEN, /sort\(\(a, b\) => a\.t\.acordada\.localeCompare\(b\.t\.acordada\)\)\[0\]/, 'la más cercana');
  assert.match(RESUMEN, /Preparar revisión<span className="visualmente-oculto"> de \{NOMBRE_DEL_AREA\[primera\.area\]\}<\/span>/);
  assert.match(RESUMEN, /<AccesoDelRenglon rotulo=\{r\.rotulo\} valor=\{r\.valor\} accion=\{r\.accion\} onIr=\{r\.onIr\} \/>/);
  assert.match(RESUMEN, /\.slice\(0, 5\)/);
  // De lo ya leído: ninguna lectura nueva en estos dos bloques.
  const bloques = RESUMEN.slice(RESUMEN.indexOf('function ProximaRevision()'), RESUMEN.indexOf('// ─── Empezar por una pregunta'));
  assert.doesNotMatch(bloques, /api\.|useLectura\(/);
  assert.equal((RESUMEN.match(/\{proxima\}/g) ?? []).length, 3, 'con una, dos o tres áreas');
});
