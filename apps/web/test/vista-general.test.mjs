/**
 * La Vista general de la ficha (rediseño del 2026-12-03; DL-217) · lo que el website promete, leído en el código:
 *  1. las tres tarjetas comparten filas (subgrid) y cada una tiene sus siete filas en el mismo orden;
 *  2. los anillos son repartos y lo dicen; ningún «cumplimiento», «adherencia» ni «volumen»; la pastilla de la revisión
 *     no cambia de color por la cercanía;
 *  3. cada gráfico se lee sin el globo: su lectura en texto, su tabla para el lector de pantalla y, en los gráficos por semana,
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
  const usos = [...TARJETAS.matchAll(/<(GraficoPorSemana|AnilloDeComposicion|BarrasPareadas|LineasDeFuerza|CicloDeRevision|TomasSobreElEje)\b/g)].map((m) => {
    const resto = TARJETAS.slice(m.index);
    const cierre = resto.search(/\n\s*\/?>|\s\/>/);
    return resto.slice(0, cierre < 0 ? 3000 : cierre + 3);
  });
  assert.ok(usos.length >= 9, `${usos.length} gráficos`);
  for (const u of usos) assert.match(u, /lectura=/, u.slice(0, 60));
  assert.ok((TARJETAS.match(/<NumerosParaElLector/g) ?? []).length >= 4, 'Nutrición, Entrenamiento, el 1RM y la toma a toma');
  // Las tablas quedan para el lector de pantalla, fuera de la vista: ya no hay «Ver los números» (2026-12-03).
  assert.match(GRAFICOS, /<table className="visualmente-oculto" id=\{id\}>\s*<caption>\{titulo\}<\/caption>/);
  assert.doesNotMatch(sinComentarios(TARJETAS + GRAFICOS), /Ver los números|<details className="vg-numeros"/);
  // La letra mínima de los gráficos es de 10 px (crítica 3, punto 7).
  for (const m of CSS.matchAll(/\.vg-grafico[^{]*\{[^}]*font-size: (\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 10, m[0]);
});

test('4 · un faltante no es un cero: contorno, «—», la línea cortada y la sesión en otro día con su marca', () => {
  assert.match(CSS, /\.vg-semana-sin \{\s*fill: var\(--pista\);\s*stroke: var\(--grafico-hueco\);/);
  assert.match(TARJETAS, /case 'OTRO_DIA':\s*return <path key=\{d\.fecha\} d=\{`M\$\{cx\} \$\{yy - 3\.4\}/, 'el rombo lleno');
  // Con seis o siete días por semana, los rombos de días seguidos no se tocan: filas de 11 y rombos de 6,8 de alto.
  assert.equal((TARJETAS.match(/const pasoDia = 11;/g) ?? []).length, 2, 'Nutrición y Entrenamiento, con las mismas filas');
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

test('8 · segunda pasada (Elián, 2026-12-03): la tarjeta se toca entera, el título es el enlace y los controles no navegan', () => {
  const tarjeta = TARJETAS.slice(TARJETAS.indexOf('function Tarjeta('), TARJETAS.indexOf('function AccionDeRevisar('));
  assert.match(tarjeta, /<section className="area area--tocable" data-area=\{area\} aria-labelledby=\{`\$\{id\}-titulo`\} onClick=\{alTocar\}>/);
  // Con teclado, el único enlace es el título: no se anidan controles ni queda «Abrir <área>» arriba.
  assert.match(tarjeta, /<h2 id=\{`\$\{id\}-titulo`\}>\s*<Enlace ref=\{enlace\} className="area__titulo-enlace" href=\{abrir\}>/);
  assert.doesNotMatch(sinComentarios(TARJETAS), /area__abrir|Abrir \{NOMBRE_DEL_AREA/);
  // Un clic en un control (los botones, los plegables, las semanas de los gráficos, el panel) hace lo suyo.
  assert.match(TARJETAS, /const CONTROLES_DE_LA_TARJETA = 'a, button, summary, details, input, select, textarea, label, dialog, \[role="button"\], \[tabindex\]';/);
  assert.match(tarjeta, /if \(destino\.closest\(CONTROLES_DE_LA_TARJETA\)\) return;/);
  assert.match(tarjeta, /!e\.currentTarget\.contains\(destino\)/, 'un portal no navega');
  assert.match(tarjeta, /window\.getSelection\(\)/, 'seleccionar texto no navega');
  // El resto repite el enlace: la misma guardia de salida y Ctrl o Cmd para una pestaña nueva.
  assert.match(tarjeta, /enlace\.current\?\.dispatchEvent\(new window\.MouseEvent\('click', \{ bubbles: true, cancelable: true, ctrlKey: e\.ctrlKey, metaKey: e\.metaKey, shiftKey: e\.shiftKey \}\)\);/);
  // Al pasar: sube 2 px con sombra (sin transform: el globo es fixed), la mano, los dos temas y el movimiento reducido.
  assert.match(CSS, /\.vista-general > \.area--tocable:hover \{\s*top: -2px;[\s\S]*?box-shadow: var\(--vg-elevacion\);/);
  assert.match(CSS, /\.vista-general > \.area--tocable \{\s*position: relative;\s*top: 0;\s*cursor: pointer;/);
  assert.match(CSS, /\[data-tema='azul-noche'\] \.vista-general \{\s*--vg-elevacion:/);
  assert.match(CSS, /\.area--tocable:has\(:is\(button, summary, a:not\(\.area__titulo-enlace\), \.vg-grafico, \.vg-semana\):hover\) \{\s*top: 0;/);
  assert.match(CSS, /@media \(prefers-reduced-motion: reduce\) \{\s*\.vista-general > \.area--tocable \{/);
  assert.doesNotMatch(CSS.slice(CSS.indexOf('.vista-general > .area--tocable {'), CSS.indexOf('/* El título es el enlace del área')), /transform/);
  // Al pie, «Preparar la revisión de <área>» es el botón principal, con el período de los gráficos (DL-220).
  assert.match(TARJETAS, /<Enlace className="boton boton--primario area__accion-principal" href=\{href\}>/);
  assert.match(TARJETAS, /const conLosGraficos = \(eje: EjeDeLasSemanas\) => `&preparar=1&graficos-desde=\$\{eje\.desde\}&graficos-hasta=\$\{eje\.hasta\}`;/);
});

test('9 · Antropometría: las medidas en tabla con el cambio, la toma en el cuerpo y los rótulos de cada parte sin pisarse', () => {
  const medidas = TARJETAS.slice(TARJETAS.indexOf('<table className="vg-tabla vg-tabla--medidas">'));
  assert.match(medidas, /<th scope="col">Medida<\/th>\s*<th scope="col">\{fecha\(evolucion\.columnas\[0\]!\.fecha\)\}<\/th>\s*<th scope="col">\{fecha\(evolucion\.columnas\[1\]!\.fecha\)\}<\/th>\s*<th scope="col">Cambio<\/th>/);
  assert.match(medidas, /<td>\{numeroConPrecision\(m\.anterior, 1\)\}<\/td>\s*<td>\{numeroConPrecision\(m\.ultima, 1\)\}<\/td>\s*<td>\{cambioDeLaMedida\(m\.anterior, m\.ultima, m\.unidad\)\}<\/td>/);
  assert.doesNotMatch(sinComentarios(TARJETAS + GRAFICOS), /Mancuernas|escalaDeLaMancuerna/);
  // Sin colores que califiquen: la columna del cambio va con el color del texto, a la derecha como las demás.
  assert.match(CSS, /\.vg-tabla--medidas tbody td:last-child \{\s*color: var\(--texto\);\s*\}/);
  // «Toma a toma»: cada parte con sus kilos y su %, al costado, corridos sin pisarse y con guía si hace falta.
  assert.match(TARJETAS, /rotulosSinPisarse\(tramos\.map\(\(s\) => \(s\.y1 \+ s\.y2\) \/ 2\), 11, y\(r\.peso\) \+ 4, base - 3\)/);
  assert.match(TARJETAS, /\{`\$\{numero\(p\.kg, 1\)\} kg · \$\{numero\(p\.porcentaje, 0\)\} %`\}/);
  assert.match(TARJETAS, /<polyline points=\{[^\n]*className=\{r0\.corrido \? 'vg-guia' : 'vg-guia vg-guia--corta'\} \/>/, 'cada rótulo, unido a su barra');
  assert.match(TARJETAS, /Toma a toma <small>composición en kg y % del peso de cada toma<\/small>/, 'el % con su base');
});

test('10 · Entrenamiento: cada grupo con su detalle por músculo y la fuerza de los tres ejercicios con más sesiones', () => {
  const zonas = TARJETAS.slice(TARJETAS.indexOf('function AnilloDeLasZonas('), TARJETAS.indexOf('/** «Semana a semana» de Entrenamiento'));
  assert.match(zonas, /const detalle = detalleDeLosGrupos\(datos\.setsByZone\);/);
  assert.match(zonas, /<details className="vg-grupo">\s*<summary className="vg-grupos__fila">\{fila\}<\/summary>/);
  assert.match(zonas, /<th scope="row">Sin detalle por músculo<\/th>/);
  assert.match(zonas, /suma 100 %: muestra el reparto, no un avance\./);
  // Los tres con más sesiones, también los que no tienen 1RM: su mejor serie, con su leyenda, y el nombre entero.
  assert.match(LECTURAS, /e\.exerciseKey\.startsWith\('e:'\) && e\.sessions > 0 \? \[\{ exerciseId: e\.exerciseKey\.slice\(2\), nombre: e\.name, sesiones: e\.sessions, estimable: entraEnLaEstimacion\(e\.exerciseKey\.slice\(2\)\) \}\]/);
  const fuerza = TARJETAS.slice(TARJETAS.indexOf('function FuerzaEstimada('), TARJETAS.indexOf('// ─── Antropometría'));
  assert.match(fuerza, /const mejores = mejorSerieDeCadaSemana\(eje, comparador\.ejecuciones, f\.exerciseId\);/);
  // La carga rápida (Dirección, 2026-12-09): el comparador se lee de entrada, en paralelo con la fuerza, y no en cascada.
  assert.match(fuerza, /useComparador\(lectura, delGrafico, comparadorDeLaTarjeta === null\)/, 'la fila lo lee solo si la tarjeta no se lo pasa');
  assert.match(TARJETAS, /const comparador = useComparador\(lecturaDelComparador, periodoDelComparador, lectura\.tipo !== 'sin-acceso'\);/, 'la tarjeta lo lee de entrada, salvo sin acceso');
  assert.match(TARJETAS, /<FuerzaEstimada fuerza=\{fuerza\} eje=\{eje\} onReintentar=\{recargarFuerza\} comparadorDeLaTarjeta=\{comparador\} \/>/);
  assert.match(GRAFICOS, /\{f\.tipo === '1RM' \? '1RM estimado' : 'mejor serie de cada semana'\}/);
  assert.doesNotMatch(GRAFICOS, /slice\(0, 19\)\}…/, 'sin «…»: el nombre salta de renglón');
  assert.match(CSS, /\.vg-fuerza__nombre \{\s*display: grid;\s*font-weight: 500;\s*overflow-wrap: anywhere;/);
});

test('11 · DL-220: preparar la revisión con gráficos de la tarjeta (hasta ocho desde el 2026-12-04), cada uno con su nota, y verlos después', () => {
  const ADJUNTOS = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  for (const [area, archivo, id] of [
    ['NUTRICION', 'app/pro/advisees/nutrition/revisiones.tsx', 'revision-graficos'],
    ['ENTRENAMIENTO', 'app/pro/advisees/training/revisiones.tsx', 'trn-revision-graficos'],
  ]) {
    const r = leer(archivo);
    assert.match(r, new RegExp(`<EleccionDeGraficos id="${id}" area="${area}" periodo=\\{periodoDeGraficos\\} valor=\\{graficos\\}`), archivo);
    assert.match(r, /\.\.\.\(graficos\.length > 0 \? \{ attachedCharts: graficos\.map\(\(g\) => \(\{ \.\.\.g, note: g\.note\.trim\(\) \}\)\) \} : \{\}\),/, archivo);
    assert.match(r, new RegExp(`problemas\\.push\\(\\.\\.\\.loQueFaltaEnLosGraficos\\(graficos, '${id}', \\{ asesoradoId, area: '${area}' \\}\\)\\);`), archivo);
    assert.match(r, new RegExp(`<GraficosAdjuntos area="${area}" graficos=\\{revision\\.attachedCharts\\}`), archivo);
  }
  // Hasta el tope; uno más no se puede marcar. El período, el de la tarjeta de la que se vino.
  assert.match(ADJUNTOS, /disabled=\{!elegido && lleno\}/);
  assert.match(ADJUNTOS, /parametros\.get\('graficos-desde'\)/);
  // Se dibujan con las mismas piezas de la tarjeta y el acceso de hoy.
  assert.match(ADJUNTOS, /<ProveedorDeUnGrafico token=\{lectura\.token\}[^>]*desde=\{periodo\.start\} hasta=\{periodo\.end\}>/);
  assert.match(ADJUNTOS, /<GraficoDeLaTarjetaEnPantalla chart=\{chart\} \/>/);
  assert.doesNotMatch(sinComentarios(ADJUNTOS), /cumplimiento|adherencia|volumen/i);
});