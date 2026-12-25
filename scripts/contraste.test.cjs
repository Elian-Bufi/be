/**
 * RNF-ACC-001 (TEST-RNF-ACC-001): «contraste suficiente», con WCAG 2.2 AA como marco. B10-10 §7 deja los tokens al
 * sistema visual; esta prueba es la que impide que el sistema visual elija un color que no se lee.
 *
 * Lee los tokens de donde viven —`apps/web/src/app/tokens.css` («Claro» en `:root`, «Azul noche» en
 * `[data-tema='azul-noche']`; la persona elige, Dirección 2026-09-30) y
 * `apps/mobile/src/tema.ts`— y calcula la relación de contraste de cada par que las pantallas usan:
 * - texto sobre su fondo: 4,5:1 (WCAG 1.4.3);
 * - borde de un control, foco y puntos de la figura antropométrica: 3:1 (WCAG 1.4.11).
 *
 * Un par nuevo en las pantallas se declara acá. Un color que no está en los tokens no se puede verificar, y por eso la
 * prueba también falla si una hoja de estilo o un componente escribe un color literal fuera de los tokens.
 *
 * Uso: node --test scripts/contraste.test.cjs
 */
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const test = require('node:test');

const RAIZ = join(__dirname, '..');
const TOKENS_WEB = join(RAIZ, 'apps/web/src/app/tokens.css');
const TEMA_APK = join(RAIZ, 'apps/mobile/src/tema.ts');

// ─── WCAG 2.2: luminancia relativa y relación de contraste ──────────────────────────────────────
const lineal = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
function luminancia(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Color no válido para la prueba: ${hex} (se esperan seis dígitos hexadecimales)`);
  const n = parseInt(m[1], 16);
  return 0.2126 * lineal(n >> 16) + 0.7152 * lineal((n >> 8) & 255) + 0.0722 * lineal(n & 255);
}
function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}
const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16));
/** El color que se ve con `arriba` en una proporción `p` sobre `abajo` (una capa translúcida). */
const mezcla = (arriba, abajo, p) => `#${rgb(arriba).map((c, i) => hex(c * p + rgb(abajo)[i] * (1 - p))).join('')}`;

// ─── Lectura de los tokens ──────────────────────────────────────────────────────────────────────
function bloqueCss(css, selector) {
  const inicio = css.indexOf(`${selector} {`);
  assert.ok(inicio >= 0, `tokens.css no tiene el bloque ${selector}`);
  const fin = css.indexOf('}', inicio);
  const tokens = {};
  for (const [, nombre, valor] of css.slice(inicio, fin).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) tokens[nombre] = valor.toLowerCase();
  return tokens;
}

function temasWeb() {
  const css = readFileSync(TOKENS_WEB, 'utf8');
  const claro = bloqueCss(css, ':root');
  // Azul noche redefine lo que cambia; el resto (el encabezado, la marca) es el mismo en los dos.
  const oscuro = { ...claro, ...bloqueCss(css, "[data-tema='azul-noche']") };
  return { claro, oscuro };
}

/** Los dos temas de la APK (`AZUL_NOCHE` y `CLARO` en tema.ts): solo los valores hexadecimales; el velo no es texto. */
function temaApk(nombre) {
  const ts = readFileSync(TEMA_APK, 'utf8');
  const inicio = ts.search(new RegExp(`export const ${nombre}(: \\w+)? = \\{`));
  assert.ok(inicio >= 0, `tema.ts no exporta ${nombre}`);
  const cuerpo = ts.slice(inicio, ts.indexOf('};', inicio));
  const tokens = {};
  for (const [, clave, valor] of cuerpo.matchAll(/(\w+):\s*'(#[0-9a-f]{6})'/gi)) tokens[clave] = valor.toLowerCase();
  return tokens;
}

// ─── Los pares que las pantallas usan ───────────────────────────────────────────────────────────
const TEXTO = 4.5;
const NO_TEXTO = 3;
/**
 * Un fondo de datos (la banda de la vigencia y del rango, WP-TABLERO-ALTA-GAMA TB-03): no es texto ni un borde, pero
 * tiene que verse en un proyector, que lava los fondos. 1,3:1 contra la superficie, como mínimo (DL-163 D-3, anexo A4).
 */
const FONDO_DE_DATO = 1.3;

/** [primer plano, fondo, mínimo, dónde se usa] — los nombres son los de tokens.css. */
const PARES_WEB = [
  ['texto', 'fondo', TEXTO, 'texto de la página'],
  ['texto', 'fondo-suave', TEXTO, 'texto en tarjetas, avisos y filas destacadas'],
  ['texto', 'superficie', TEXTO, 'texto en secciones'],
  ['tenue', 'fondo', TEXTO, 'ayudas, notas y datos secundarios'],
  ['tenue', 'fondo-suave', TEXTO, 'ayudas dentro de tarjetas'],
  ['tenue', 'superficie', TEXTO, 'ayudas dentro de secciones'],
  ['enlace', 'fondo', TEXTO, 'enlaces'],
  ['enlace', 'fondo-suave', TEXTO, 'enlaces dentro de tarjetas'],
  ['boton-texto', 'boton-fondo', TEXTO, 'botón primario'],
  ['boton-texto', 'boton-fondo-activo', TEXTO, 'botón primario al pasar el puntero'],
  ['boton-secundario-texto', 'fondo', TEXTO, 'botón secundario'],
  ['boton-secundario-texto', 'superficie', TEXTO, 'botón secundario dentro de una sección'],
  ['error', 'fondo', TEXTO, 'mensaje de error junto al campo'],
  ['error', 'error-fondo', TEXTO, 'título de un aviso de error'],
  ['texto', 'error-fondo', TEXTO, 'cuerpo de un aviso de error'],
  ['peligro-texto', 'peligro-fondo', TEXTO, 'botón de una acción destructiva'],
  ['exito', 'exito-fondo', TEXTO, 'título de un aviso de éxito'],
  ['texto', 'exito-fondo', TEXTO, 'cuerpo de un aviso de éxito'],
  // DL-241: lo que falta para un cálculo, en ámbar.
  ['aviso-texto', 'aviso-fondo', TEXTO, 'la píldora de lo que falta'],
  ['aviso-texto', 'superficie', TEXTO, 'lo que falta, en el contador del método'],
  ['aviso-borde', 'superficie', NO_TEXTO, 'el borde de un campo que falta'],
  ['encabezado-texto', 'encabezado-fondo', TEXTO, 'marca y navegación del encabezado'],
  ['encabezado-texto', 'encabezado-fondo-2', TEXTO, 'marca y navegación, del otro lado del degradé del encabezado'],
  ['encabezado-tenue', 'encabezado-fondo', TEXTO, 'borde del botón de la cuenta y de su retrato, en el encabezado (se sigue midiendo como texto)'],
  ['encabezado-tenue', 'encabezado-fondo-2', TEXTO, 'el mismo borde, del otro lado del degradé del encabezado'],
  ['borde-control', 'fondo', NO_TEXTO, 'borde de campos y casillas (1.4.11)'],
  ['borde-control', 'fondo-suave', NO_TEXTO, 'borde de campos dentro de tarjetas'],
  ['borde-control', 'superficie', NO_TEXTO, 'borde de campos dentro de secciones'],
  ['boton-secundario-borde', 'fondo', NO_TEXTO, 'contorno del botón secundario'],
  ['error', 'superficie', NO_TEXTO, 'borde de un campo con error'],
  ['foco', 'fondo', NO_TEXTO, 'anillo de foco'],
  ['foco', 'fondo-suave', NO_TEXTO, 'anillo de foco dentro de tarjetas'],
  // «Antes de activar» (10/12): el bloque que falta y su píldora, en ámbar.
  ['aviso-texto', 'aviso-fondo-suave', TEXTO, 'lo escrito en el bloque que falta'],
  ['texto', 'aviso-fondo-suave', TEXTO, 'lo que se elige dentro del bloque que falta'],
  ['aviso-texto', 'aviso-pildora', TEXTO, 'la píldora «Falta elegir»'],
  ['aviso-borde', 'aviso-fondo-suave', NO_TEXTO, 'el borde del bloque que falta'],
  ['foco', 'superficie', NO_TEXTO, 'anillo de foco dentro de secciones'],
  ['encabezado-foco', 'encabezado-fondo', NO_TEXTO, 'anillo de foco en el encabezado'],
  ['encabezado-foco', 'encabezado-fondo-2', NO_TEXTO, 'anillo de foco en el encabezado, del otro lado del degradé'],
  // PG-17 (WP-PULIDO-GRANDES): la hoja del plan, impresa o en PDF, en blanco y negro en los dos temas.
  ['hoja-texto', 'hoja-fondo', TEXTO, 'el texto de la hoja del plan'],
  ['hoja-tenue', 'hoja-fondo', TEXTO, 'lo secundario de la hoja del plan: las cantidades de opciones, las notas, el pie'],
  ['hoja-borde', 'hoja-fondo', NO_TEXTO, 'las líneas entre comidas y sesiones, y las de la tabla de series'],
  // Crítica 7 (2026-12-10): los rótulos en el acento y lo que va dentro de los recuadros y las tarjetas.
  ['hoja-acento', 'hoja-fondo', TEXTO, 'los rótulos de la hoja (el día tipo, «Objetivo del día»)'],
  ['hoja-texto', 'hoja-suave', TEXTO, 'el texto dentro de un recuadro o una tarjeta de la hoja'],
  ['hoja-tenue', 'hoja-suave', TEXTO, 'lo secundario dentro de un recuadro o una tarjeta de la hoja'],
];

/**
 * En las dos apariencias: la figura de la carga de una toma se ve en cualquiera (WP-ESCRITORIO-AREAS, parte 9). Los
 * sitios van sobre el maniquí, que es el mismo en los dos temas (`figura-cuerpo`, su tono más oscuro medido), y sus
 * bordes y las guías, sobre la escena.
 */
const PARES_FIGURA = [
  ['figura-sitio', 'figura-cuerpo', NO_TEXTO, 'sitio de toma sobre el maniquí'],
  ['figura-sitio', 'escena', NO_TEXTO, 'sitio de toma sobre la escena (los bordes de un anillo)'],
  ['figura-sitio', 'figura-punto-relleno', NO_TEXTO, 'aro de un pliegue sobre su relleno'],
  ['figura-posterior', 'figura-cuerpo', NO_TEXTO, 'pliegue de la cara de atrás sobre el maniquí'],
  ['figura-posterior', 'escena', NO_TEXTO, 'guía de un pliegue de la cara de atrás sobre la escena'],
  ['figura-guia', 'escena', NO_TEXTO, 'guía de un campo a su sitio, sobre la escena'],
  ['figura-guia', 'figura-cuerpo', NO_TEXTO, 'guía de un campo a su sitio, sobre el maniquí'],
  // 7/12: la escena propia de la figura de antropometría (en Claro, un tono más oscura que escena).
  ['figura-sitio', 'escena-de-la-figura', NO_TEXTO, 'sitio de toma sobre la escena de la figura'],
  ['figura-posterior', 'escena-de-la-figura', NO_TEXTO, 'guía de la cara de atrás sobre la escena de la figura'],
  ['figura-guia', 'escena-de-la-figura', NO_TEXTO, 'guía de un campo a su sitio, sobre la escena de la figura'],
  ['figura-tenue', 'escena-de-la-figura', TEXTO, 'la leyenda de la carga, sobre la escena de la figura'],
  // WP-CATALOGO-VISUAL (etapa 2): las zonas musculares sobre el maniquí, su muestra en la lista de zonas y el rótulo de
  // cada vista, sobre la escena.
  ['zona-principal', 'figura-cuerpo', NO_TEXTO, 'zona principal (llena) sobre el maniquí'],
  ['zona-secundaria', 'figura-cuerpo', NO_TEXTO, 'raya de una zona secundaria sobre el maniquí'],
  ['zona-principal', 'superficie', NO_TEXTO, 'muestra de la zona principal en la lista de zonas'],
  ['zona-secundaria', 'superficie', NO_TEXTO, 'muestra rayada de la zona secundaria en la lista de zonas'],
  ['zona-principal', 'fondo-suave', NO_TEXTO, 'muestra de la zona principal sobre una tarjeta'],
  ['zona-secundaria', 'fondo-suave', NO_TEXTO, 'muestra rayada de la zona secundaria sobre una tarjeta'],
  ['tenue', 'escena', TEXTO, 'rótulo de cada vista de la figura de zonas («De frente», «De espalda»)'],
  // DL-196 parte B (E13, E20): los cuatro niveles del mapa de calor y la raya de las zonas a cuidar, sobre el maniquí (su
  // muestra en la tabla lleva el borde del maniquí, así que se lee contra el mismo color).
  ...[1, 2, 3, 4].map((n) => [`calor-${n}`, 'figura-cuerpo', NO_TEXTO, `nivel ${n} del mapa de calor sobre el maniquí`]),
  ['zona-a-cuidar', 'figura-cuerpo', NO_TEXTO, 'raya de una zona a cuidar sobre el maniquí'],
];

const PARES_APK = [
  ['texto', 'fondo', TEXTO, 'texto de la pantalla'],
  ['texto', 'superficie', TEXTO, 'texto en tarjetas y secciones'],
  ['tenue', 'fondo', TEXTO, 'ayudas y notas'],
  ['tenue', 'superficie', TEXTO, 'ayudas dentro de tarjetas'],
  ['acento', 'fondo', TEXTO, 'enlaces y botón secundario'],
  ['acento', 'superficie', TEXTO, 'botón secundario dentro de una tarjeta'],
  ['acento', 'superficieElevada', TEXTO, 'botón secundario tonal y opción elegida'],
  ['texto', 'superficieElevada', TEXTO, 'texto en fichas y en la zona elegida'],
  ['tenue', 'superficieElevada', TEXTO, 'detalle dentro de una ficha'],
  ['botonTexto', 'botonFondo', TEXTO, 'botón primario y casilla marcada'],
  ['peligroTexto', 'peligroFondo', TEXTO, 'botón de una acción destructiva'],
  ['error', 'fondo', TEXTO, 'mensaje de error junto al campo'],
  ['error', 'superficie', TEXTO, 'mensaje de error dentro de una tarjeta'],
  ['error', 'errorFondo', TEXTO, 'título de un aviso de error'],
  ['texto', 'errorFondo', TEXTO, 'cuerpo de un aviso de error'],
  ['exito', 'exitoFondo', TEXTO, 'título de un aviso de éxito'],
  ['texto', 'exitoFondo', TEXTO, 'cuerpo de un aviso de éxito'],
  ['bordeControl', 'fondo', NO_TEXTO, 'borde de campos y casillas (1.4.11)'],
  ['bordeControl', 'superficie', NO_TEXTO, 'borde de campos dentro de tarjetas'],
  ['acento', 'fondo', NO_TEXTO, 'borde de casillas y opciones elegidas'],
  // La casilla de 2026-11-02: la tilde, en el color de contraste del botón, sobre la caja llena del acento.
  ['botonTexto', 'acento', NO_TEXTO, 'la tilde dentro de la casilla marcada (1.4.11)'],
  ['laminaNombre', 'laminaTarjeta', TEXTO, 'rótulo de un sitio en la lámina de la toma'],
  ['laminaValor', 'laminaTarjeta', TEXTO, 'valor de un sitio en la lámina de la toma'],
  ['laminaDetalle', 'laminaTarjeta', TEXTO, 'diferencia con la toma anterior en la lámina'],
  ['laminaContorno', 'laminaFondo', NO_TEXTO, 'contorno de la silueta sobre la lámina de la toma (1.4.11)'],
  // DL-209 · «Tu día» en Inicio: la marca de cada dato y las barras y los puntos de su tira de siete días, en el color de
  // su métrica (el del website), dentro de la celda. Son marcas de datos: 3:1 (1.4.11).
  ...['metrica1', 'metrica2', 'metrica3'].flatMap((m) => [
    [m, 'superficie', NO_TEXTO, `${m}: la tira de siete días de «Tu día», sobre una tarjeta opaca`],
    [m, 'superficieElevada', NO_TEXTO, `${m}: la tira de siete días de «Tu día», sobre una ficha`],
  ]),
];

function verificar(tema, pares, nombreDelTema) {
  const fallas = [];
  for (const [frente, fondo, minimo, uso] of pares) {
    assert.ok(tema[frente], `${nombreDelTema}: falta el token «${frente}» (${uso})`);
    assert.ok(tema[fondo], `${nombreDelTema}: falta el token «${fondo}» (${uso})`);
    const relacion = contraste(tema[frente], tema[fondo]);
    if (relacion < minimo) fallas.push(`${nombreDelTema} · ${uso}: ${frente} ${tema[frente]} sobre ${fondo} ${tema[fondo]} = ${relacion.toFixed(2)}:1 (mínimo ${minimo}:1)`);
  }
  assert.deepEqual(fallas, [], `Pares sin contraste suficiente:\n${fallas.join('\n')}`);
}

/** En las dos apariencias: los gráficos de entrenamiento y de antropometría se ven en cualquiera. */
const PARES_GRAFICO = [
  ['grafico-hueco', 'superficie', NO_TEXTO, 'rayado de una sesión sin dato en el gráfico'],
  // «Analizar» (WP-DASHBOARD-PROFESIONAL): línea, punto y muestra de cada métrica, sobre el lienzo y en la leyenda.
  ['metrica-1', 'superficie', NO_TEXTO, 'línea y puntos de la primera métrica'],
  ['metrica-2', 'superficie', NO_TEXTO, 'línea y puntos de la segunda métrica'],
  ['metrica-3', 'superficie', NO_TEXTO, 'línea y puntos de la tercera métrica'],
  ['metrica-4', 'superficie', NO_TEXTO, 'línea y puntos de la cuarta métrica'],
  ['metrica-1', 'fondo-suave', NO_TEXTO, 'primera métrica sobre una banda de vigencia o en el panel de lectura'],
  ['metrica-2', 'fondo-suave', NO_TEXTO, 'segunda métrica sobre una banda de vigencia o en el panel de lectura'],
  ['metrica-3', 'fondo-suave', NO_TEXTO, 'tercera métrica sobre una banda de vigencia o en el panel de lectura'],
  ['metrica-4', 'fondo-suave', NO_TEXTO, 'cuarta métrica sobre una banda de vigencia o en el panel de lectura'],
  // TB-03 (DL-163 D-3): la vigencia del plan y el rango del profesional, en --banda, con las métricas encima.
  ['banda', 'superficie', FONDO_DE_DATO, 'la banda de la vigencia y del rango, contra la tarjeta'],
  ['metrica-1', 'banda', NO_TEXTO, 'primera métrica sobre la banda de la vigencia o del rango'],
  ['metrica-2', 'banda', NO_TEXTO, 'segunda métrica sobre la banda de la vigencia o del rango'],
  ['metrica-3', 'banda', NO_TEXTO, 'tercera métrica sobre la banda de la vigencia o del rango'],
  ['metrica-4', 'banda', NO_TEXTO, 'cuarta métrica sobre la banda de la vigencia o del rango'],
  ['grafico-hueco', 'banda', NO_TEXTO, 'una sesión sin dato sobre la banda'],
  // TB-04: la raya de hoy debajo de la tira del minigráfico.
  ['ahora', 'superficie', NO_TEXTO, 'la raya de hoy debajo de la tira de cobertura'],
  // TB-05 (DL-163 D-2): las iniciales del monograma sobre su círculo. Son decorativas, pero son letras: 4,5:1.
  ['retrato-tinta', 'retrato-fondo', TEXTO, 'las iniciales del monograma sobre su círculo'],
  // TB-10 (DL-163 D-1): el tramo del ciclo. Lo que falta del tramo es un fondo de datos; lo transcurrido, hoy y la
  // fecha acordada son marcas que se leen sobre él. Los pasos de «Empezar el plan» en miniatura usan los mismos tonos.
  ['pista', 'superficie', FONDO_DE_DATO, 'lo que falta del tramo del ciclo, contra la tarjeta'],
  ['ahora', 'pista', NO_TEXTO, 'la marca de hoy sobre la pista del tramo'],
  ['texto', 'pista', NO_TEXTO, 'la marca de la fecha acordada sobre la pista del tramo'],
  ['borde-control', 'superficie', NO_TEXTO, 'lo transcurrido del tramo y lo vencido, en discontinua, contra la tarjeta'],
  // TB-24 (DL-163 D-11): las dos partes de la columna de composición y sus filas, sobre la tarjeta y sobre el fondo suave
  // de la pestaña. Entre las dos partes va un corte que deja ver la superficie: la distinción no depende del color solo.
  ['composicion-libre', 'superficie', NO_TEXTO, 'la masa libre de grasa en la columna, la fila y la barra de la última toma'],
  ['composicion-grasa', 'superficie', NO_TEXTO, 'la masa grasa en la columna, la fila y la barra de la última toma'],
  ['composicion-libre', 'fondo-suave', NO_TEXTO, 'la masa libre de grasa al pasar el puntero por el renglón plegado'],
  ['composicion-grasa', 'fondo-suave', NO_TEXTO, 'la masa grasa al pasar el puntero por el renglón plegado'],
  // TB-51 (D-11, modificada por Dirección el 2026-11-07): el resto de la barra de la última toma, cuando el método calcula
  // el músculo (el músculo va en --composicion-libre, que ya tiene sus pares).
  ['composicion-resto', 'superficie', NO_TEXTO, 'el resto de la barra de la última toma (lo óseo y lo residual, o lo que no es grasa ni músculo)'],
  ['composicion-resto', 'fondo-suave', NO_TEXTO, 'el resto de la barra al pasar el puntero por el renglón plegado'],
  // RP-23 (DL-188; RP-D81): el punto de cada opción en las franjas de la comida (sobre la tarjeta, con su anillo) y en el
  // panel «Rangos y totales» y junto a la casilla de la opción abierta (sobre el fondo suave).
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    [`opcion-${n}`, 'superficie', NO_TEXTO, `el punto de la opción ${n} en la franja de su comida`],
    [`opcion-${n}`, 'fondo-suave', NO_TEXTO, `el punto de la opción ${n} en el panel y junto a su casilla`],
  ]),
  // DL-196 (EE-04): el color de cada fase, en el borde de su semana del almanaque y en el número de la fase.
  ...[1, 2, 3, 4, 5, 6].flatMap((n) => [
    [`fase-${n}`, 'superficie', NO_TEXTO, `el borde de las semanas de la fase ${n} en el almanaque y su número`],
    [`fase-${n}`, 'fondo-suave', NO_TEXTO, `la fase ${n} en la leyenda del almanaque, sobre el fondo suave`],
  ]),
];

/**
 * La portada de alta gama (pedido de Dirección del 2026-12-02; `app/presentacion.css`): en las dos apariencias. Las bandas
 * blancas (`presentacion-papel`, que en Azul noche es un azul de superficie) y las bandas Azul noche, que son las mismas
 * en los dos temas. Los gráficos de muestra marcan con el color de cada área sobre la banda que les toca.
 */
const PARES_PRESENTACION = [
  ['presentacion-tinta', 'presentacion-papel', TEXTO, 'texto de las bandas blancas'],
  ['presentacion-tinta', 'presentacion-papel-2', TEXTO, 'texto sobre el papel hundido'],
  ['presentacion-tenue', 'presentacion-papel', TEXTO, 'bajadas, rótulos y notas de las bandas blancas'],
  ['presentacion-tenue', 'presentacion-papel-2', TEXTO, 'rótulos sobre el papel hundido'],
  ['presentacion-acento-texto', 'presentacion-papel', TEXTO, 'enlaces, números de lámina y antetítulos en las bandas blancas'],
  ['presentacion-boton-texto', 'presentacion-boton', TEXTO, 'botón primario en las bandas blancas'],
  ['presentacion-boton-texto', 'presentacion-boton-activo', TEXTO, 'botón primario al pasar el puntero'],
  ['presentacion-foco', 'presentacion-papel', NO_TEXTO, 'anillo de foco en las bandas blancas'],
  ['presentacion-area-n', 'presentacion-papel', NO_TEXTO, 'marcas de Nutrición en las láminas'],
  ['presentacion-area-e', 'presentacion-papel', NO_TEXTO, 'marcas de Entrenamiento en las láminas'],
  ['presentacion-area-a', 'presentacion-papel', NO_TEXTO, 'marcas de Antropometría en las láminas'],
  ['presentacion-libre', 'presentacion-papel', NO_TEXTO, 'la masa libre de grasa en la composición'],
  ['presentacion-grasa', 'presentacion-papel', NO_TEXTO, 'la masa grasa en la composición'],
  ['presentacion-noche-texto', 'presentacion-noche-fondo', TEXTO, 'texto de las bandas Azul noche'],
  ['presentacion-noche-texto', 'presentacion-noche-sup', TEXTO, 'texto de la lectura del instrumento y de los marcos azules'],
  ['presentacion-noche-tenue', 'presentacion-noche-fondo', TEXTO, 'bajadas y rótulos de las bandas Azul noche'],
  ['presentacion-noche-tenue', 'presentacion-noche-fondo-2', TEXTO, 'rótulos del instrumento y de la lámina del registro diario'],
  ['presentacion-noche-tenue', 'presentacion-noche-sup', TEXTO, 'rótulos de la lectura del instrumento y de la descarga'],
  ['presentacion-cian-texto', 'presentacion-noche-fondo', TEXTO, 'enlaces y antetítulos en las bandas Azul noche'],
  ['presentacion-cian-texto', 'presentacion-noche-sup', TEXTO, 'el título del globo de los gráficos'],
  ['presentacion-noche-fondo', 'presentacion-cian', TEXTO, 'botón primario en las bandas Azul noche'],
  ['presentacion-noche-fondo', 'presentacion-cian-activo', TEXTO, 'botón primario al pasar el puntero, en Azul noche'],
  ['presentacion-noche-foco', 'presentacion-noche-fondo', NO_TEXTO, 'anillo de foco en las bandas Azul noche'],
  ['presentacion-noche-area-n', 'presentacion-noche-fondo-2', NO_TEXTO, 'Nutrición en el instrumento'],
  ['presentacion-noche-area-e', 'presentacion-noche-fondo-2', NO_TEXTO, 'Entrenamiento en el instrumento'],
  ['presentacion-noche-area-a', 'presentacion-noche-fondo-2', NO_TEXTO, 'Antropometría en el instrumento'],
  ['presentacion-marco-blanco-tinta', 'presentacion-marco-blanco-fondo', TEXTO, 'la barra del marco blanco de una captura'],
  ['presentacion-tel-texto', 'presentacion-tel-pantalla', TEXTO, 'la hora en la barra del teléfono dibujado'],
];

test('website · la portada de alta gama, en las dos apariencias', () => {
  const { claro, oscuro } = temasWeb();
  verificar(claro, PARES_PRESENTACION, 'claro');
  verificar(oscuro, PARES_PRESENTACION, 'azul noche');
});

/**
 * La versión nueva del espacio profesional (`app/nuevo/`; Dirección, 2026-12-24), en las dos apariencias. El texto y los
 * controles sobre las dos superficies que suma: la honda de la barra lateral y la alta de los segmentos y de lo elegido.
 */
const PARES_DE_LA_VERSION_NUEVA = [
  ['be-tinta', 'fondo', TEXTO, 'títulos y nombres'],
  ['be-tinta', 'superficie', TEXTO, 'títulos y nombres dentro de una tarjeta'],
  ['be-tinta', 'be-hondo', TEXTO, 'la sección actual en la barra lateral'],
  ['be-tinta', 'be-alta', TEXTO, 'lo elegido, sobre la superficie alta'],
  ['fondo', 'be-tinta', TEXTO, 'la opción elegida de un segmento'],
  ['tenue', 'be-hondo', TEXTO, 'las secciones de la barra lateral'],
  ['tenue', 'be-alta', TEXTO, 'las opciones sin elegir de un segmento'],
  ['enlace', 'be-hondo', TEXTO, 'enlaces en la barra lateral'],
  ['enlace', 'be-alta', TEXTO, 'enlaces y acciones sobre la superficie alta'],
  ['error', 'superficie', TEXTO, 'un error dentro de una ventana'],
  ['boton-fondo', 'fondo', NO_TEXTO, 'el botón principal y la estrella encendida'],
  ['boton-fondo', 'superficie', NO_TEXTO, 'la estrella encendida sobre una tarjeta'],
  ['be-borde-control', 'fondo', NO_TEXTO, 'el borde de un botón secundario o de un desplegable'],
  ['be-borde-control', 'superficie', NO_TEXTO, 'el borde de un campo dentro de una ventana'],
  ['foco', 'be-hondo', NO_TEXTO, 'el anillo de foco en la barra lateral'],
  ['foco', 'be-alta', NO_TEXTO, 'el anillo de foco dentro de un segmento'],
  ['exito', 'fondo', NO_TEXTO, 'la flecha de «por mucho»'],
  ['be-poco', 'fondo', NO_TEXTO, 'la flecha de «por poco»'],
  // Un día de comidas, dibujado: el color marca una línea, una barra o un punto; el número va en el del texto.
  ...['fondo', 'superficie', 'be-alta'].flatMap((sobre) => [
    ['be-nutricion', sobre, NO_TEXTO, 'las calorías y la segunda de una comparación'],
    ['be-nutricion-tinta', sobre, NO_TEXTO, 'las calorías en una tapa y los íconos de un plato'],
    ['be-proteinas', sobre, NO_TEXTO, 'las proteínas'],
    ['be-carbohidratos', sobre, NO_TEXTO, 'los carbohidratos'],
    ['be-grasas', sobre, NO_TEXTO, 'las grasas'],
    ['be-entrenamiento', sobre, NO_TEXTO, 'lo de Entrenamiento de una persona'],
    ['be-antropometria', sobre, NO_TEXTO, 'lo de Antropometría de una persona'],
  ]),
  ...['fondo', 'superficie'].map((sobre) => ['ahora', sobre, NO_TEXTO, 'la línea de hoy en el recorrido de una persona']),
];

test('website · la versión nueva del espacio profesional, en las dos apariencias', () => {
  const { claro, oscuro } = temasWeb();
  verificar(claro, PARES_DE_LA_VERSION_NUEVA, 'claro');
  verificar(oscuro, PARES_DE_LA_VERSION_NUEVA, 'azul noche');
});

/** Los colores que conviven en un dibujo se distinguen entre sí (ΔE 15 o más); al lado de cada uno va siempre su nombre. */
test('website · los colores de un día de comidas y los de las áreas se distinguen donde conviven', () => {
  const CONVIVEN = [
    ['be-proteinas', 'be-carbohidratos', 'be-grasas'], // los tres macronutrientes juntos
    ['be-nutricion-tinta', 'be-proteinas'], // las calorías y las proteínas, en una tapa
    ['be-tinta', 'be-nutricion'], // la primera y la segunda de una comparación
    ['be-nutricion', 'be-entrenamiento', 'be-antropometria'], // las tres áreas de una persona
  ];
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const [i, a, b] of CONVIVEN.flatMap((g, k) => g.flatMap((x, j) => g.slice(j + 1).map((y) => [k, x, y])))) {
      assert.ok(tema[a] && tema[b], `${nombreDelTema}: falta «${a}» o «${b}»`);
      const d = deltaE(tema[a], tema[b]);
      if (d < 15) fallas.push(`${nombreDelTema} · grupo ${i + 1} · ${a} y ${b}: ΔE ${d.toFixed(1)}`);
    }
  }
  assert.deepEqual(fallas, []);
});

/**
 * El cuerpo con sus músculos: los cuatro niveles se distinguen entre sí, del cuerpo sin trabajar y de la casilla vacía
 * (ΔE 15 o más), y su luminosidad cambia siempre para el mismo lado, así el orden se lee también sin ver el color.
 */
test('website · los niveles del cuerpo se distinguen entre sí y del cuerpo, y van en orden', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    const niveles = [1, 2, 3, 4].map((n) => `be-calor-${n}`);
    for (const [i, a] of niveles.entries()) {
      for (const b of ['be-cuerpo', 'be-hueco', ...niveles.slice(i + 1)]) {
        assert.ok(tema[a] && tema[b], `${nombreDelTema}: falta «${a}» o «${b}»`);
        const d = deltaE(tema[a], tema[b]);
        if (d < 15) fallas.push(`${nombreDelTema} · ${a} ${tema[a]} y ${b} ${tema[b]}: ΔE ${d.toFixed(1)}`);
      }
    }
    const luz = niveles.map((n) => lab(tema[n])[0]);
    const sentido = Math.sign(luz[3] - luz[0]);
    for (let i = 1; i < luz.length; i++) if ((luz[i] - luz[i - 1]) * sentido < 8) fallas.push(`${nombreDelTema} · del nivel ${i} al ${i + 1} la luminosidad cambia ${((luz[i] - luz[i - 1]) * sentido).toFixed(1)}`);
  }
  assert.deepEqual(fallas, []);
});

/** sRGB → CIELAB (D65), para medir cuán distintos se ven dos colores (ΔE 1976). */
function lab(hex) {
  const [r, g, b] = rgb(hex).map(lineal);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** El matiz de un color, en grados (HSL). */
function matiz(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/**
 * La decisión de la paleta de «Analizar»: ninguna métrica es roja, ámbar ni verde, porque se leerían como un juicio
 * (malo, alerta o bueno) o como el foco. Sus matices quedan entre los azules, los cianes y los violetas (170° a 300°).
 */
test('website · las métricas de «Analizar» no tienen matices de juicio (ni rojo, ni ámbar, ni verde)', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const m of ['metrica-1', 'metrica-2', 'metrica-3', 'metrica-4']) {
      const h = matiz(tema[m]);
      // La cuarta (2/12) es un magenta: hasta 345°, lejos del rojo del error y del ámbar.
      if (h === null || h < 170 || h > (m === 'metrica-4' ? 345 : 300)) fallas.push(`${nombreDelTema} · ${m} ${tema[m]}: matiz ${h === null ? 'gris' : h.toFixed(0)}°`);
    }
  }
  assert.deepEqual(fallas, []);
});

/**
 * Las tres métricas de «Analizar» se distinguen entre sí y de lo que significa otra cosa: el foco, el error, el éxito
 * y los enlaces. ΔE ≥ 20 (una diferencia que se ve a simple vista); la forma y el trazo dan la segunda vía.
 */
test('website · las métricas de «Analizar» no se confunden entre sí ni con el foco, el error, el éxito o los enlaces', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    const metricas = ['metrica-1', 'metrica-2', 'metrica-3', 'metrica-4'];
    for (const m of metricas) {
      for (const otro of ['foco', 'error', 'exito', 'enlace', ...metricas.filter((x) => x !== m)]) {
        const d = deltaE(tema[m], tema[otro]);
        if (d < 20) fallas.push(`${nombreDelTema} · ${m} ${tema[m]} y ${otro} ${tema[otro]}: ΔE ${d.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual(fallas, []);
});

test('la fórmula de contraste es la de WCAG 2.2', () => {
  assert.equal(contraste('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contraste('#ffffff', '#ffffff').toFixed(2), '1.00');
  // Los dos defectos que existían antes del tramo A: por eso la prueba existe.
  assert.ok(contraste('#d1d5db', '#ffffff') < NO_TEXTO, 'el borde viejo de los campos no llegaba a 3:1');
  assert.ok(contraste('#f59e0b', '#ffffff') < NO_TEXTO, 'el foco viejo no llegaba a 3:1');
});

test('website · apariencia «Claro», todas las pantallas', () => {
  const { claro } = temasWeb();
  // 7/12: en Claro, el contorno del maniquí separa el cuerpo de la escena (en Azul noche es del color de la escena).
  verificar(claro, [...PARES_WEB, ...PARES_FIGURA, ...PARES_GRAFICO, ['figura-contorno', 'escena-de-la-figura', NO_TEXTO, 'contorno del maniquí sobre la escena de la figura']], 'claro');
});

test('website · apariencia «Azul noche», todas las pantallas', () => {
  const { oscuro } = temasWeb();
  verificar(oscuro, [...PARES_WEB, ...PARES_FIGURA, ...PARES_GRAFICO], 'azul noche');
});

/**
 * La cara pública pinta un degradé (`.cara-publica` en globals.css): de `fondo` a `fondo-suave`, con un velo del azul
 * encima. axe-core no puede medir texto sobre un degradé —lo deja «para revisión manual»—, así que se mide acá, en sus
 * puntos extremos: los dos colores de base y la mezcla más clara, con la proporción que declara la hoja de estilos.
 */
test('website · el texto de la cara pública se lee en todo el degradé, en las dos apariencias', () => {
  const temas = temasWeb();
  const css = readFileSync(join(RAIZ, 'apps/web/src/app/globals.css'), 'utf8');
  const bloque = css.slice(css.indexOf('.cara-publica {'), css.indexOf('}', css.indexOf('.cara-publica {')));
  const velo = /color-mix\(in srgb, var\(--azul\) (\d+)%, transparent\)/.exec(bloque);
  assert.ok(velo, 'el degradé de .cara-publica cambió de forma: actualizar esta prueba');
  const proporcion = Number(velo[1]) / 100;
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temas)) {
    const fondos = { fondo: tema.fondo, 'fondo-suave': tema['fondo-suave'], 'velo del azul sobre el fondo': mezcla(tema.azul, tema.fondo, proporcion) };
    for (const [nombreDelFondo, fondo] of Object.entries(fondos)) {
      for (const frente of ['texto', 'tenue', 'enlace', 'error', 'exito']) {
        const relacion = contraste(tema[frente], fondo);
        if (relacion < TEXTO) fallas.push(`${nombreDelTema} · ${frente} sobre ${nombreDelFondo} (${fondo}) = ${relacion.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual(fallas, []);
});

test('APK · Azul noche', () => {
  verificar(temaApk('AZUL_NOCHE'), PARES_APK, 'APK Azul noche');
});

test('APK · Claro', () => {
  verificar(temaApk('CLARO'), PARES_APK, 'APK Claro');
});

test('APK · los dos temas declaran los mismos colores', () => {
  assert.deepEqual(Object.keys(temaApk('CLARO')).sort(), Object.keys(temaApk('AZUL_NOCHE')).sort());
  assert.deepEqual(Object.keys(translucidosApk('CLARO')).sort(), Object.keys(translucidosApk('AZUL_NOCHE')).sort());
});

/** Los colores translúcidos de la APK, escritos `#rrggbbaa` en tema.ts: el vidrio de la barra inferior. */
function translucidosApk(nombre) {
  const ts = readFileSync(TEMA_APK, 'utf8');
  const inicio = ts.search(new RegExp(`export const ${nombre}(: \\w+)? = \\{`));
  const cuerpo = ts.slice(inicio, ts.indexOf('};', inicio));
  const tokens = {};
  for (const [, clave, valor] of cuerpo.matchAll(/(\w+):\s*'(#[0-9a-f]{8})'/gi)) tokens[clave] = valor.toLowerCase();
  return tokens;
}

/**
 * La barra inferior de la APK es un vidrio translúcido (DL-117): al desplazarse, el contenido pasa por detrás. Sus
 * etiquetas se miden sobre la mezcla del vidrio con cada color opaco del tema, que es el peor caso de lo que puede pasar
 * detrás, y no solo sobre el vidrio quieto.
 */
test('APK · las etiquetas de la barra se leen sobre el vidrio, pase lo que pase detrás', () => {
  const fallas = [];
  for (const nombre of ['AZUL_NOCHE', 'CLARO']) {
    const opacos = temaApk(nombre);
    const vidrio = translucidosApk(nombre).barraVidrio;
    assert.ok(vidrio, `${nombre}: falta el token «barraVidrio»`);
    const [base, alfa] = [vidrio.slice(0, 7), parseInt(vidrio.slice(7), 16) / 255];
    for (const frente of ['barraTexto', 'barraElegido']) {
      assert.ok(opacos[frente], `${nombre}: falta el token «${frente}»`);
      for (const [clave, detras] of Object.entries(opacos)) {
        const relacion = contraste(opacos[frente], mezcla(base, detras, alfa));
        if (relacion < TEXTO) fallas.push(`${nombre} · ${frente} sobre el vidrio con ${clave} detrás = ${relacion.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual(fallas, []);
});

// ─── WP-APP-VUELTA-2 (DL-170): la receta de vidrio, en el peor punto (TEST-AV2-001) ──────────────

/** Lo que se ve con un color translúcido `#rrggbbaa` encima de uno opaco. */
const capa = (translucido, abajo) => mezcla(translucido.slice(0, 7), abajo, parseInt(translucido.slice(7), 16) / 255);

/**
 * Los puntos del fondo de la app (`fondo-de-la-app.tsx`): los tres del degradé, cada uno solo, con cada destello solo y
 * con los dos juntos, en los dos órdenes en que se pueden apilar. Es donde puede caer cualquier cosa que se dibuje
 * directo sobre el fondo, o una tarjeta de vidrio.
 */
function puntosDelFondo(t) {
  const luz = {};
  for (const base of ['fondoArriba', 'fondo', 'fondoAbajo']) {
    const b = t[base];
    luz[base] = b;
    luz[`${base} con el destello`] = capa(t.destello, b);
    luz[`${base} con el destello azul`] = capa(t.destelloAzul, b);
    luz[`${base} con los dos destellos`] = capa(t.destelloAzul, capa(t.destello, b));
    luz[`${base} con los dos destellos, al revés`] = capa(t.destello, capa(t.destelloAzul, b));
  }
  // El grano (AV2-T23) va encima de las luces: cada punto, también con la mota más clara y con la más oscura del grano.
  // Los tokens son el tope de la imagen (`assets/grano.png`), y la prueba del grano lo verifica.
  const puntos = { ...luz };
  for (const [k, v] of Object.entries(luz)) {
    puntos[`${k}, con el grano claro`] = capa(t.granoLuz, v);
    puntos[`${k}, con el grano oscuro`] = capa(t.granoSombra, v);
  }
  return puntos;
}

/**
 * Las mediciones de la receta (WP-APP-VUELTA-2 §5.2): cada par, en el peor de sus fondos. Devuelve `[qué, frente, mínimo,
 * relación, fondo]` para que la prueba lo diga y el informe lo copie.
 * - **El nivel 1** es `vidrio` encima de cada punto del fondo; **el nivel 2**, `vidrioInterior` encima del nivel 1.
 * - **El brillo de arriba** (`vidrioBrillo`) entra en el nivel 1 para el texto de nivel 1, aunque se apague dentro del
 *   relleno (AV2-T14, `receta-de-vidrio.ts`). Lo que va adentro (el nivel 2, la etiqueta, «la que sigue» y los campos)
 *   no queda nunca sobre el brillo: con el brillo debajo, la etiqueta bajaría a 4,00:1, y por eso no llega al contenido.
 * - **Con el interruptor apagado o con alto contraste** las tarjetas son `superficie`, opaca, en cualquier nivel: la
 *   etiqueta de estado y «la que sigue», que cambian en toda la app, se miden también sobre ella.
 * - **La etiqueta de estado va rellena donde esto pasa** (`estiloDeLaEtiqueta`, revisión de la etapa A): sobre el vidrio
 *   de nivel 1, sobre `superficie` y, con el vidrio, sobre el nivel 2 solo si `vidrioInterior` es opaco (Claro). Directo
 *   sobre el fondo y en el nivel 2 translúcido de Azul noche va sin relleno: ahí valen las mediciones del texto.
 */
function medicionesDeLaReceta(nombre) {
  const t = { ...temaApk(nombre), ...translucidosApk(nombre) };
  for (const clave of ['fondoArriba', 'fondo', 'fondoAbajo', 'destello', 'destelloAzul', 'granoLuz', 'granoSombra', 'vidrio', 'vidrioInterior', 'vidrioBrillo', 'botonFondo', 'botonFondoFin', 'etiquetaFondo', 'destacadaFondo', 'cabeceraFondo', 'iconoFondo']) {
    assert.ok(t[clave], `${nombre}: falta el token «${clave}»`);
  }
  const fondo = puntosDelFondo(t);
  const sobre = (fondos, encima) => Object.fromEntries(Object.entries(fondos).map(([k, v]) => [k, capa(encima, v)]));
  const nivel1 = sobre(fondo, t.vidrio);
  const nivel1ConBrillo = Object.fromEntries(Object.entries(sobre(nivel1, t.vidrioBrillo)).map(([k, v]) => [`${k}, con el brillo`, v]));
  // Con su propio nombre: al juntarlo con el nivel 1 (el borde de un campo), las claves iguales se pisarían.
  const nivel2 = Object.fromEntries(Object.entries(sobre(nivel1, t.vidrioInterior)).map(([k, v]) => [`${k}, en el nivel 2`, v]));
  const opacas = { superficie: t.superficie };
  // El nivel 2 lleva la etiqueta rellena solo si es opaco: la misma regla de `estiloDeLaEtiqueta`.
  const nivel2Opaco = /ff$/i.test(t.vidrioInterior) ? nivel2 : {};
  const etiqueta = { ...sobre(nivel1, t.etiquetaFondo), ...sobre(opacas, t.etiquetaFondo), ...sobre(nivel2Opaco, t.etiquetaFondo) };
  const destacada = { ...sobre(nivel1, t.destacadaFondo), ...sobre(opacas, t.destacadaFondo) };
  const peor = (frente, fondos) =>
    Object.entries(fondos)
      .map(([k, v]) => [contraste(t[frente], v), k])
      .sort((a, b) => a[0] - b[0])[0];
  const medir = (que, frente, fondos, minimo) => {
    const [relacion, donde] = peor(frente, fondos);
    return [que, frente, minimo, relacion, donde];
  };
  const TEXTOS = ['texto', 'tenue', 'acento', 'exito', 'error'];
  return [
    ...TEXTOS.map((f) => medir('directo sobre el fondo', f, fondo, TEXTO)),
    ...TEXTOS.map((f) => medir('sobre el vidrio (nivel 1)', f, { ...nivel1, ...nivel1ConBrillo }, TEXTO)),
    ...TEXTOS.map((f) => medir('sobre el nivel 2', f, nivel2, TEXTO)),
    medir('el botón principal, arriba', 'botonTexto', { botonFondo: t.botonFondo }, TEXTO),
    medir('el botón principal, abajo', 'botonTexto', { botonFondoFin: t.botonFondoFin }, TEXTO),
    medir('el borde de un campo sobre el vidrio y el nivel 2', 'bordeControl', { ...nivel1, ...nivel2 }, NO_TEXTO),
    // El fondo con luz está en toda la app: Iniciar sesión, Crear cuenta y los formularios fuera de tarjetas llevan sus
    // campos y sus casillas directo sobre él. Es el margen más fino de los bordes (3,17:1 y 3,03:1): sin esta medición,
    // un retoque de `fondoAbajo` o de los destellos lo rompería en silencio.
    medir('el borde de un campo directo sobre el fondo', 'bordeControl', fondo, NO_TEXTO),
    medir('el borde de una casilla directo sobre el fondo', 'acento', fondo, NO_TEXTO),
    medir('la tilde del día sobre el círculo', 'botonTexto', { exito: t.exito }, NO_TEXTO),
    medir('el círculo del día contra la tarjeta', 'exito', { ...nivel1, ...opacas }, NO_TEXTO),
    // El aro de hoy va por fuera del círculo, con 2 dp de la tarjeta en el medio: tiene la tarjeta de los dos lados, también
    // el día en que la persona entrenó (antes era el borde del círculo, en el acento sobre el verde: 1,15:1 y 1,00:1).
    medir('el aro de hoy, contra la tarjeta de los dos lados', 'texto', { ...nivel1, ...opacas }, NO_TEXTO),
    medir('el texto de la etiqueta de estado', 'tenue', etiqueta, TEXTO),
    medir('la tilde de lo hecho en la etiqueta de estado', 'exito', etiqueta, NO_TEXTO),
    medir('«la que sigue»: el acento', 'acento', destacada, TEXTO),
    medir('«la que sigue»: el tenue', 'tenue', destacada, TEXTO),
    medir('«la que sigue»: el texto', 'texto', destacada, TEXTO),
    // La cabecera con contenido detrás (AV2-T26): «Volver», la campana y la línea del aviso de prueba, sobre su fondo
    // tenue encima de cualquier punto del fondo. Arriba de todo es transparente: ahí valen las mediciones directas.
    ...['texto', 'tenue', 'acento'].map((f) => medir('la cabecera con contenido detrás', f, sobre(fondo, t.cabeceraFondo), TEXTO)),
    // La caja del ícono de una tarjeta (AV2-T25): el ícono, en `azul`, sobre su tinte, en el vidrio o en lo opaco.
    medir('el ícono sobre su caja', 'azul', { ...sobre(nivel1, t.iconoFondo), ...sobre(opacas, t.iconoFondo) }, NO_TEXTO),
    // DL-209 · las marcas de los tres datos de «Tu día», en la tarjeta de vidrio de Inicio (nivel 1 y nivel 2).
    ...['metrica1', 'metrica2', 'metrica3'].map((m) => medir('la tira de un dato de «Tu día», en la tarjeta', m, { ...nivel1, ...nivel2, ...opacas }, NO_TEXTO)),
  ];
}

test('APK · la receta de vidrio pasa AA en el peor punto, en los dos temas (TEST-AV2-001)', (t) => {
  const fallas = [];
  for (const [nombre, legible] of [['AZUL_NOCHE', 'Azul noche'], ['CLARO', 'Claro']]) {
    for (const [que, frente, minimo, relacion, donde] of medicionesDeLaReceta(nombre)) {
      t.diagnostic(`${legible} · ${que} · ${frente}: ${relacion.toFixed(2)}:1 (peor punto: ${donde})`);
      if (relacion < minimo) fallas.push(`${legible} · ${que} · ${frente} = ${relacion.toFixed(2)}:1 (mínimo ${minimo}:1) en ${donde}`);
    }
  }
  assert.deepEqual(fallas, []);
});

/**
 * El grano de Azul noche (AV2-T23): la imagen chica que se repite. La medición de arriba usa los tokens como el tope de
 * cada mota; esta prueba lee la paleta del archivo y falla si una mota es más clara o más oscura que su token, o si la
 * imagen deja de ser chica. En Claro, los dos tokens tienen alfa 00 y el grano no se dibuja.
 */
test('APK · el grano no pasa sus tokens y sigue siendo una imagen chica (AV2-T23)', () => {
  const png = readFileSync(join(RAIZ, 'apps/mobile/assets/grano.png'));
  const trozos = {};
  for (let i = 8; i < png.length; ) {
    const largo = png.readUInt32BE(i);
    trozos[png.toString('ascii', i + 4, i + 8)] = png.subarray(i + 8, i + 8 + largo);
    i += 12 + largo;
  }
  const [ancho, alto, bits, tipo] = [trozos.IHDR.readUInt32BE(0), trozos.IHDR.readUInt32BE(4), trozos.IHDR[8], trozos.IHDR[9]];
  assert.deepEqual([ancho, alto, tipo], [512, 512, 3], 'una imagen de 512 × 512 con paleta');
  assert.ok(bits <= 2 && png.length <= 64 * 1024, `chica: ${bits} bits por píxel y ${png.length} bytes`);
  const azul = translucidosApk('AZUL_NOCHE');
  const tope = (token) => parseInt(azul[token].slice(7), 16);
  for (let i = 0; i < trozos.PLTE.length / 3; i++) {
    const color = trozos.PLTE.subarray(i * 3, i * 3 + 3).toString('hex');
    const alfa = trozos.tRNS[i] ?? 255;
    if (alfa === 0) continue;
    if (color === 'ffffff') assert.ok(alfa <= tope('granoLuz'), `una mota clara con alfa ${alfa}, más que granoLuz`);
    else if (color === '000000') assert.ok(alfa <= tope('granoSombra'), `una mota oscura con alfa ${alfa}, más que granoSombra`);
    else assert.fail(`una mota de color #${color}: el grano es blanco y negro`);
  }
  const claro = translucidosApk('CLARO');
  assert.match(claro.granoLuz ?? '', /00$/, 'en Claro, sin grano');
  assert.match(claro.granoSombra ?? '', /00$/, 'en Claro, sin grano');
});

test('APK · los degradés de la receta terminan en el mismo color con alfa 00, nunca en «transparent» (DL-170)', () => {
  // En Android, un degradé hacia `transparent` pasa por gris: el último color es el mismo, con alfa cero.
  for (const archivo of ['apps/mobile/src/receta-de-vidrio.ts', 'apps/mobile/src/fondo-de-la-app.tsx', 'apps/mobile/src/vidrio.tsx']) {
    const codigo = readFileSync(join(RAIZ, archivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(codigo, /['"]transparent['"]|\btransparent\b/, `${archivo} usa «transparent»`);
  }
});

/** Los colores translúcidos del website (`#rrggbbaa` en tokens.css), por tema: el vidrio de ED-18. */
function translucidosWeb() {
  const css = readFileSync(TOKENS_WEB, 'utf8');
  const leer = (selector) => {
    const inicio = css.indexOf(`${selector} {`);
    const tokens = {};
    for (const [, nombre, valor] of css.slice(inicio, css.indexOf('}', inicio)).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{8})\s*;/gi)) tokens[nombre] = valor.toLowerCase();
    return tokens;
  };
  const claro = leer(':root');
  return { claro, oscuro: { ...claro, ...leer("[data-tema='azul-noche']") } };
}

/**
 * TEST-EDP-053 (ED-18; DL-170): el vidrio del website. El texto y los bordes de los controles se miden en el peor punto
 * de cada superficie translúcida, en los dos temas: el vidrio sobre cada color opaco que puede pasar detrás (el fondo con
 * sus destellos, las superficies, el texto, los enlaces, los bordes y los botones), con el brillo de arriba encima; y el
 * vidrio de adentro sobre ese resultado. Con la transparencia reducida, con colores forzados o sin `backdrop-filter`,
 * todo es opaco; y hay un solo resplandor por vista.
 */
test('TEST-EDP-053 · el vidrio se lee en su peor punto, y vuelve a ser opaco cuando hace falta', () => {
  const opacos = temasWeb();
  const vidrios = translucidosWeb();
  const DETRAS = ['fondo', 'fondo-suave', 'superficie', 'texto', 'tenue', 'enlace', 'borde', 'borde-control', 'boton-fondo', 'banda', 'error', 'exito', 'azul'];
  const FRENTES = [
    ['texto', TEXTO],
    ['tenue', TEXTO],
    ['enlace', TEXTO],
    ['boton-secundario-texto', TEXTO],
    ['error', TEXTO],
    ['borde-control', NO_TEXTO],
    ['foco', NO_TEXTO],
  ];
  const fallas = [];
  for (const nombre of ['claro', 'oscuro']) {
    const t = opacos[nombre];
    const v = vidrios[nombre];
    for (const token of ['vidrio', 'vidrio-adentro', 'vidrio-luz', 'vidrio-brillo', 'destello-1', 'destello-2', 'resplandor']) assert.ok(v[token], `${nombre}: falta el token «${token}»`);
    // Lo que puede pasar detrás, incluido el fondo con cada destello.
    const detras = [...DETRAS.map((k) => [k, t[k]]), ['fondo con el destello 1', capa(v['destello-1'], t.fondo)], ['fondo con el destello 2', capa(v['destello-2'], t.fondo)]];
    for (const [clave, color] of detras) {
      const afuera = capa(v['vidrio-brillo'], capa(v.vidrio, color));
      const adentro = capa(v['vidrio-adentro'], afuera);
      for (const [superficie, fondo] of [
        ['el vidrio', afuera],
        ['el vidrio de adentro', adentro],
      ]) {
        for (const [frente, minimo] of FRENTES) {
          const relacion = contraste(t[frente], fondo);
          if (relacion < minimo) fallas.push(`${nombre} · ${frente} sobre ${superficie} con ${clave} detrás = ${relacion.toFixed(2)}:1 (mínimo ${minimo}:1)`);
        }
      }
    }
    // El texto de la página, sobre el fondo con los destellos.
    for (const frente of ['texto', 'tenue', 'enlace']) {
      for (const d of ['destello-1', 'destello-2']) {
        const relacion = contraste(t[frente], capa(v[d], t.fondo));
        if (relacion < TEXTO) fallas.push(`${nombre} · ${frente} sobre el fondo con el ${d} = ${relacion.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual(fallas, [], `El vidrio no llega al contraste en su peor punto:\n${fallas.join('\n')}`);

  const css = readFileSync(join(RAIZ, 'apps/web/src/app/globals.css'), 'utf8');
  const bloque = css.slice(css.indexOf('/* ═══ ED-18'));
  // El vidrio, solo donde hay soporte; opaco con la transparencia reducida y con colores forzados.
  assert.match(bloque, /@supports \(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\) \{/);
  assert.match(bloque, /@media \(prefers-reduced-transparency: reduce\), \(forced-colors: active\) \{[\s\S]*background: var\(--superficie\);\n\s*-webkit-backdrop-filter: none;\n\s*backdrop-filter: none;/);
  // Ni la planilla ni las zonas de edición: el vidrio no las toca.
  assert.doesNotMatch(bloque, /\.estacion__zona\b|series-del-editor|\.tabla\b/);
  // Nada se anima: ni transiciones ni animaciones en el vidrio.
  assert.doesNotMatch(bloque, /transition|animation/);
  // Un solo resplandor por vista: una regla, para el principal de la barra o el del paso (nunca los dos a la vez).
  assert.equal((css.match(/var\(--resplandor\)/g) ?? []).length, 1);
});

/** Todo color literal en estilos vive en los tokens: si no, la prueba no lo ve. */
test('ningún estilo del website ni de la APK escribe un color fuera de los tokens', () => {
  const archivos = [];
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(css|tsx?)$/.test(nombre) && ruta !== TOKENS_WEB && ruta !== TEMA_APK) archivos.push(ruta);
    }
  };
  recorrer(join(RAIZ, 'apps/web/src'));
  recorrer(join(RAIZ, 'apps/mobile/src'));
  archivos.push(join(RAIZ, 'apps/mobile/App.tsx'));
  const literales = [];
  for (const archivo of archivos) {
    readFileSync(archivo, 'utf8')
      .split('\n')
      .forEach((linea, i) => {
        const sinComentario = linea.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
        for (const [color] of sinComentario.matchAll(/#[0-9a-f]{3,8}\b(?![-\w])/gi)) {
          // Un «#» seguido de hexadecimal en un selector o una ancla no es un color.
          if (/href=|id=|getElementById|querySelector/.test(sinComentario)) continue;
          literales.push(`${relative(RAIZ, archivo)}:${i + 1} ${color}`);
        }
        if (/\brgba?\(\s*\d/.test(sinComentario)) literales.push(`${relative(RAIZ, archivo)}:${i + 1} rgb()`);
      });
  }
  assert.deepEqual(literales, [], `Colores escritos fuera de los tokens:\n${literales.join('\n')}`);
});

/**
 * WP-TABLERO-ALTA-GAMA, TB-03 (DL-163 D-3): lo planificado y lo registrado de Entrenamiento van en el color de la
 * métrica, como en «Analizar». Los dos colores de antes (un azul contra un naranja) salen de los tokens y de todo el
 * website: un gráfico que los nombrara quedaría sin color.
 */
test('website · los gráficos ya no usan los colores de planificado y registrado (TB-03)', () => {
  const tokens = readFileSync(TOKENS_WEB, 'utf8');
  assert.doesNotMatch(tokens, /--grafico-(planificado|registrado)\s*:/);
  const usos = [];
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(css|tsx?)$/.test(nombre) && /var\(--grafico-(planificado|registrado)\)/.test(readFileSync(ruta, 'utf8'))) usos.push(relative(RAIZ, ruta));
    }
  };
  recorrer(join(RAIZ, 'apps/web/src'));
  assert.deepEqual(usos, []);
});

/**
 * RP-23 (DL-188; RP-D81): la paleta de las opciones de una comida. Cada color se distingue de los otros cuatro, de la banda
 * del rango (el acento), del foco, del error, del éxito y de los enlaces (ΔE 20 o más, en los dos temas), y ninguno tiene
 * un matiz de juicio: ni rojo (de 345° a 20°), ni ámbar (de 20° a 65°), ni verde (de 65° a 160°). El gris pizarra no
 * tiene un matiz que juzgue.
 */
test('website · los puntos de las opciones se distinguen entre sí y no califican (RP-23)', () => {
  const fallas = [];
  const opciones = [1, 2, 3, 4, 5].map((n) => `opcion-${n}`);
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const o of opciones) {
      assert.ok(tema[o], `${nombreDelTema}: falta el token «${o}»`);
      for (const otro of ['azul', 'foco', 'error', 'exito', 'enlace', ...opciones.filter((x) => x !== o)]) {
        const d = deltaE(tema[o], tema[otro]);
        if (d < 20) fallas.push(`${nombreDelTema} · ${o} ${tema[o]} y ${otro} ${tema[otro]}: ΔE ${d.toFixed(1)}`);
      }
      const h = matiz(tema[o]);
      if (h !== null && (h >= 345 || h < 160)) fallas.push(`${nombreDelTema} · ${o} ${tema[o]}: matiz ${h.toFixed(0)}°`);
    }
  }
  assert.deepEqual(fallas, []);
});

/** TB-04 (DL-163 D-3): «hoy», en --ahora, no se confunde con ninguna de las tres métricas (ΔE 20 o más, en los dos temas). */
test('website · la luz de hoy no se confunde con las métricas (TB-04)', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const m of ['metrica-1', 'metrica-2', 'metrica-3', 'metrica-4']) {
      const d = deltaE(tema.ahora, tema[m]);
      if (d < 20) fallas.push(`${nombreDelTema} · ahora ${tema.ahora} y ${m} ${tema[m]}: ΔE ${d.toFixed(1)}`);
    }
  }
  assert.deepEqual(fallas, []);
});

/**
 * TB-24 (DL-163 D-11; TEST-TAG-005): las dos partes de la composición se distinguen entre sí (ΔE 20 o más, en los dos
 * temas) y de «hoy», y ninguna tiene un matiz de juicio. El verde de «bien» anda por los 120°: las dos van entre los 160°
 * y los 300° (un verde azulado y un azul), lejos del rojo y del ámbar. Los valores son los validados para daltonismo en la
 * propuesta (§18.7).
 */
/**
 * TB-51 (D-11, modificada por Dirección el 2026-11-07; TEST-TAG-005): el resto, la tercera parte de la barra cuando el
 * método calcula el músculo, se distingue de la grasa, del músculo (el azul de la libre de grasa), de «hoy» y del gris de
 * los huecos (ΔE 20 o más, en los dos temas), y su matiz tampoco califica (entre los 160° y los 300°).
 */
test('website · el resto de la barra se distingue de las otras dos partes y del hueco, y no califica (TB-51)', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const otro of ['composicion-libre', 'composicion-grasa', 'ahora', 'grafico-hueco']) {
      const d = deltaE(tema['composicion-resto'], tema[otro]);
      if (d < 20) fallas.push(`${nombreDelTema} · composicion-resto ${tema['composicion-resto']} y ${otro} ${tema[otro]}: ΔE ${d.toFixed(1)}`);
    }
    const h = matiz(tema['composicion-resto']);
    if (h === null || h < 160 || h > 300) fallas.push(`${nombreDelTema} · composicion-resto: matiz ${h === null ? 'gris' : h.toFixed(0)}°`);
  }
  assert.deepEqual(fallas, []);
});

test('website · las dos partes de la composición se distinguen y no califican (TB-24)', () => {
  const fallas = [];
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    const partes = ['composicion-libre', 'composicion-grasa'];
    const entre = deltaE(tema[partes[0]], tema[partes[1]]);
    if (entre < 20) fallas.push(`${nombreDelTema} · las dos partes: ΔE ${entre.toFixed(1)}`);
    for (const p of partes) {
      const h = matiz(tema[p]);
      if (h === null || h < 160 || h > 300) fallas.push(`${nombreDelTema} · ${p} ${tema[p]}: matiz ${h === null ? 'gris' : h.toFixed(0)}°`);
      const d = deltaE(tema.ahora, tema[p]);
      if (d < 20) fallas.push(`${nombreDelTema} · ahora ${tema.ahora} y ${p} ${tema[p]}: ΔE ${d.toFixed(1)}`);
    }
  }
  assert.deepEqual(fallas, []);
});

/**
 * TB-05 (DL-163 D-2): el monograma va en tinta neutra, nunca en el acento, y no se confunde con «hoy» (ΔE 20 o más contra
 * --ahora, en los dos temas). Neutra quiere decir casi sin color: un croma de CIELAB de 12 o menos en la tinta y de 16 o
 * menos en el círculo, que en Azul noche toma apenas el azul de la superficie.
 */
test('website · las iniciales van en tinta neutra y lejos de la luz de hoy (TB-05)', () => {
  const fallas = [];
  const croma = (h) => Math.hypot(lab(h)[1], lab(h)[2]);
  for (const [nombreDelTema, tema] of Object.entries(temasWeb())) {
    for (const t of ['retrato-tinta', 'retrato-fondo']) {
      const d = deltaE(tema.ahora, tema[t]);
      if (d < 20) fallas.push(`${nombreDelTema} · ahora ${tema.ahora} y ${t} ${tema[t]}: ΔE ${d.toFixed(1)}`);
    }
    if (croma(tema['retrato-tinta']) > 12) fallas.push(`${nombreDelTema} · la tinta ${tema['retrato-tinta']} tiene croma ${croma(tema['retrato-tinta']).toFixed(1)}`);
    if (croma(tema['retrato-fondo']) > 16) fallas.push(`${nombreDelTema} · el círculo ${tema['retrato-fondo']} tiene croma ${croma(tema['retrato-fondo']).toFixed(1)}`);
  }
  assert.deepEqual(fallas, []);
});
