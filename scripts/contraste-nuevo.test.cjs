/**
 * El contraste de los colores de la versión nueva de la app (`NUEVO_AZUL_NOCHE` y `NUEVO_CLARO`, en
 * `apps/mobile/src/tema.ts`), con las mismas reglas que `contraste.test.cjs` aplica a la de siempre (WCAG 2.2 AA):
 * - texto sobre su fondo: 4,5:1 (1.4.3);
 * - el borde de un botón o de un campo, un ícono y lo que un dibujo dice con un color: 3:1 (1.4.11);
 * - dos series que se leen juntas (los tres macronutrientes; las comidas y la sesión en el aro) se distinguen: ΔE ≥ 15.
 *
 * Un color translúcido se mide como se ve: mezclado sobre el fondo en el que va. Lo que solo acompaña (la línea del aro y
 * sus rayas chicas, las líneas que separan bloques) no lleva información y no entra en la regla de 3:1, pero tampoco puede
 * desaparecer: tiene su piso.
 *
 * Un par nuevo en las pantallas nuevas se declara acá. Los colores escritos fuera de `tema.ts` ya los prohíbe
 * `contraste.test.cjs`, que recorre toda la app.
 *
 * Uso: node --test scripts/contraste-nuevo.test.cjs
 */
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const TEMA = readFileSync(join(__dirname, '..', 'apps/mobile/src/tema.ts'), 'utf8');

const lineal = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16));
function luminancia(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Color no válido para la prueba: ${hex} (se esperan seis dígitos hexadecimales)`);
  const [r, g, b] = rgb(hex).map(lineal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}
const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
/** Como se ve un color, translúcido o no, sobre un fondo opaco. */
function sobre(color, fondo) {
  if (color.length === 7) return color;
  const p = parseInt(color.slice(7), 16) / 255;
  return `#${rgb(color).map((c, i) => hex(c * p + rgb(fondo)[i] * (1 - p))).join('')}`;
}
/** sRGB → CIELAB (D65), para medir cuán distintos se ven dos colores (ΔE 1976). */
function lab(h) {
  const [r, g, b] = rgb(h).map(lineal);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** Los colores de una de las dos paletas nuevas, leídos del archivo donde viven. */
function paleta(nombre) {
  const m = new RegExp(`export const ${nombre}(?:: \\w+)? = \\{([\\s\\S]*?)\\n\\};`).exec(TEMA);
  assert.ok(m, `tema.ts tiene que declarar ${nombre}`);
  const colores = {};
  for (const linea of m[1].split('\n')) {
    const par = /^\s*(\w+): '([^']*)',$/.exec(linea);
    if (par) colores[par[1]] = par[2];
    else assert.match(linea, /^\s*(\/\/.*|\/\*\*.*\*\/)?$/, `${nombre}: no se pudo leer «${linea.trim()}»`);
  }
  return colores;
}

const TEMAS = { 'Azul noche': paleta('NUEVO_AZUL_NOCHE'), Claro: paleta('NUEVO_CLARO') };

/** Los fondos sobre los que va el contenido: la página y una tarjeta. */
const FONDOS = ['fondo', 'superficie'];

/** Texto: [qué, color, sobre qué]. El fondo puede ser una capa translúcida sobre otro color: [capa, abajo]. */
const TEXTO = [
  ...['tinta', 'tenue', 'enlace', 'senal', 'error', 'exito', 'macroTexto1', 'macroTexto2', 'macroTexto3'].flatMap((c) => FONDOS.map((f) => [`${c} sobre ${f}`, c, f])),
  ['tinta sobre una superficie alta', 'tinta', 'superficieAlta'],
  ['tenue sobre una superficie alta', 'tenue', 'superficieAlta'],
  ['el texto del botón principal', 'sobreAccion', 'accion'],
  ['el texto del botón principal, apretado', 'sobreAccion', 'accionActiva'],
  ['el texto de un botón secundario sobre la página', 'tinta', ['boton', 'fondo']],
  ['el texto de un botón secundario sobre una tarjeta', 'tinta', ['boton', 'superficie']],
  ['lo elegido: el fondo como texto sobre la tinta', 'fondo', 'tinta'],
  ['el texto sobre el ámbar', 'sobreSenal', 'senal'],
  ['el texto de un aviso con velo ámbar', 'tinta', ['senalVelo', 'fondo']],
  ['el texto sobre el velo de lo elegido', 'tinta', ['velo', 'fondo']],
  ['el texto tenue sobre el velo de lo elegido', 'tenue', ['velo', 'fondo']],
  ['el número de hoy sobre el velo', 'enlace', ['velo', 'fondo']],
  ['un error sobre su fondo', 'error', 'errorFondo'],
  ['lo guardado sobre su fondo', 'exito', 'exitoFondo'],
];

/** Lo que no es texto y dice algo: [qué, color, sobre qué]. */
const SIN_TEXTO = [
  ...['bordeBoton', 'bordeControl', 'accion', 'enlace', 'tenue', 'senal', 'error', 'nutricion2', 'entrenamiento2', 'antropometria2'].flatMap((c) => FONDOS.map((f) => [`${c} sobre ${f}`, c, f])),
  ['el borde de lo que espera otra persona', ['senalBorde', 'fondo'], 'fondo'],
  ['las rayas de las horas principales del aro', 'aroRayaMayor', 'fondo'],
  ['el borde del botón principal contra la página', 'accion', 'fondo'],
  ['el relleno de lo elegido contra la página', 'tinta', 'fondo'],
  ['el punto de lo sin leer sobre la página', 'senal', 'fondo'],
  // Sobre el velo ámbar se escribe con tinta (arriba); el ámbar ahí es del ícono.
  ['el ícono ámbar sobre su velo', 'senal', ['senalVelo', 'fondo']],
  ['la marca de la comida anotada: el tilde sobre su color', 'fondo', 'nutricion2'],
  // Quién ve qué: el ojo (o el dibujo de cada dato) sobre el color de su área, y el «más» de lo que se puede compartir.
  ['la marca de quién lo ve, sobre Entrenamiento', 'fondo', 'entrenamiento2'],
  ['la marca de quién lo ve, sobre Antropometría', 'fondo', 'antropometria2'],
  ['la marca de quién lo ve, sobre lo que no es de un área', 'fondo', 'tinta'],
  ['el «más» de lo que se puede compartir', 'tenue', 'fondo'],
  ['la marca de quién lo ve, contra la página', 'nutricion2', 'fondo'],
  ['la marca de quién lo ve, contra la página', 'entrenamiento2', 'fondo'],
  ['la marca de quién lo ve, contra la página', 'antropometria2', 'fondo'],
];

/** Lo que acompaña: no lleva información, pero se tiene que ver. [qué, color, sobre qué, piso]. */
const ACOMPANA = [
  ['la línea del aro', 'aro', 'fondo', 1.5],
  ['las rayas chicas del aro', 'aroRaya', 'fondo', 1.5],
  ['la línea que separa bloques', 'suave', 'fondo', 1.15],
  ['el borde de una tarjeta', 'lineaFuerte', 'fondo', 1.5],
];

/** Las series que se leen juntas. */
const JUNTAS = [
  ['los macronutrientes', ['macro1', 'macro2', 'macro3']],
  ['los macronutrientes, escritos', ['macroTexto1', 'macroTexto2', 'macroTexto3']],
  ['las comidas y la sesión en el aro', ['nutricion2', 'entrenamiento2']],
  ['las tres áreas', ['nutricion2', 'entrenamiento2', 'antropometria2']],
  ['lo que se toca y lo que espera otra persona', ['accion', 'senal']],
];

const ver = (t, c, abajo) => (Array.isArray(c) ? sobre(t[c[0]], ver(t, c[1])) : sobre(t[c], abajo ?? t.fondo));

test('las dos paletas nuevas tienen los mismos nombres, y cada color está bien escrito', () => {
  const [noche, claro] = [TEMAS['Azul noche'], TEMAS.Claro];
  assert.deepEqual(Object.keys(claro).sort(), Object.keys(noche).sort());
  assert.ok(Object.keys(noche).length >= 60, `se leyeron ${Object.keys(noche).length} colores`);
  for (const [tema, t] of Object.entries(TEMAS)) {
    for (const [nombre, valor] of Object.entries(t)) assert.match(valor, /^#[0-9A-F]{6}([0-9A-F]{2})?$/, `${tema}: ${nombre} = ${valor}`);
    // Los que son fondo de algo se miden sin mezclar: tienen que ser opacos.
    for (const opaco of ['fondo', 'superficie', 'superficieAlta', 'tinta', 'tenue', 'accion', 'accionActiva', 'senal', 'error', 'errorFondo', 'exito', 'exitoFondo', 'nutricion2', 'entrenamiento2']) {
      assert.equal(t[opaco].length, 7, `${tema}: ${opaco} tiene que ser opaco`);
    }
  }
});

for (const [tema, t] of Object.entries(TEMAS)) {
  test(`${tema}: cada texto se lee sobre su fondo (4,5:1)`, () => {
    const fallas = [];
    for (const [que, color, fondo] of TEXTO) {
      const abajo = ver(t, fondo);
      const r = contraste(ver(t, color, abajo), abajo);
      if (r < 4.5) fallas.push(`${que}: ${r.toFixed(2)}:1`);
    }
    assert.deepEqual(fallas, []);
  });

  test(`${tema}: bordes de botones y campos, íconos y marcas se distinguen de su fondo (3:1)`, () => {
    const fallas = [];
    for (const [que, color, fondo] of SIN_TEXTO) {
      const abajo = ver(t, fondo);
      const r = contraste(ver(t, color, abajo), abajo);
      if (r < 3) fallas.push(`${que}: ${r.toFixed(2)}:1`);
    }
    assert.deepEqual(fallas, []);
  });

  test(`${tema}: lo que solo acompaña no desaparece`, () => {
    const fallas = [];
    for (const [que, color, fondo, piso] of ACOMPANA) {
      const r = contraste(ver(t, color), ver(t, fondo));
      if (r < piso) fallas.push(`${que}: ${r.toFixed(2)}:1, y el piso es ${piso}`);
    }
    assert.deepEqual(fallas, []);
  });

  test(`${tema}: las series que se leen juntas se distinguen entre sí (ΔE ≥ 15)`, () => {
    const fallas = [];
    for (const [que, serie] of JUNTAS) {
      for (let i = 0; i < serie.length; i++) {
        for (let j = i + 1; j < serie.length; j++) {
          const d = deltaE(t[serie[i]], t[serie[j]]);
          if (d < 15) fallas.push(`${que}: ${serie[i]} y ${serie[j]}, ΔE ${d.toFixed(1)}`);
        }
      }
    }
    assert.deepEqual(fallas, []);
  });
}

test('la regla mide de verdad: un gris sobre otro casi igual no pasa, y una capa translúcida se mezcla antes de medir', () => {
  assert.ok(contraste('#777777', '#808080') < 1.2);
  assert.equal(contraste('#000000', '#FFFFFF').toFixed(0), '21');
  assert.equal(sobre('#FFFFFF80', '#000000'), '#808080');
  assert.equal(sobre('#123456', '#000000'), '#123456');
  assert.ok(deltaE('#FF0000', '#00FF00') > 80 && deltaE('#101010', '#111111') < 1);
});
