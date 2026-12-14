/**
 * WP-RESUMEN-Y-REVISIONES · TEST-RR-30 a 33 · la silueta de la última toma en los resúmenes, sin React:
 *  - TEST-RR-30 (RR-30): la silueta es la lámina en sus cuentas y no en su lienzo: los sitios, el lado de cada valor y
 *    la diferencia salen de `componerSerie` y de `textoDeLaDiferenciaDeLaSerie`; solo lo que midió la última toma; el
 *    cuerpo recortado con todos sus sitios adentro; los valores en HTML, a los costados y sin pisarse, o en lista si no
 *    entran; la figura la elige el profesional y no se guarda ni se deduce (RR-D1);
 *  - TEST-RR-31 (RR-31): en la tarjeta de la ficha, de la misma lectura (API-ANT-06), arriba de los pares de TB-50, que
 *    siguen a la vista (RR-D2);
 *  - TEST-RR-32 (RR-32): cada valor es un enlace a Evolución con `metrica=` y el período de la anterior a la última; la
 *    Evolución lee `metrica=` de la dirección, la valida contra las métricas de la respuesta y, si no está, lo dice y
 *    queda la de omisión;
 *  - TEST-RR-33 (RR-07): «Última toma» del Resumen de Nutrición en un solo componente, con una sola lectura (API-CTX-02):
 *    con el área, la silueta; con el resumen compartido, el peso y las masas, sin ningún pedido de detalle; sin acceso,
 *    nada.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { componerSerie, terminosProhibidosDeAntropometriaEn } from '@be/domain';

const S = await import('../src/app/pro/advisees/anthropometry/silueta-de-las-tomas.ts');

const RAIZ = fileURLToPath(new URL('../src/app/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');
const MODULO = leer('pro/advisees/anthropometry/silueta-de-las-tomas.ts');
const PANTALLA = leer('pro/advisees/anthropometry/silueta-de-las-tomas-en-pantalla.tsx');
const ULTIMA = leer('pro/advisees/anthropometry/ultima-toma-en-resumen.tsx');
const EVOLUCION = leer('pro/advisees/anthropometry/evolucion.tsx');
const TOMAS = leer('pro/advisees/anthropometry/evaluaciones.tsx');
const DIBUJO = leer('pro/advisees/anthropometry/lamina-dibujo.tsx');
const TARJETAS = leer('pro/advisees/seguimiento/resumen-area.tsx');
const CSS = leer('globals.css');

const PROTOCOLO = 'p-isak-v1';
const valor = (v, unidad = 'cm', grupo = `${PROTOCOLO}||${unidad}`) => ({ valor: v, unidad, grupo, clase: 'MEASURED' });
const toma = (valores) => new Map(Object.entries(valores));

const ULTIMA_TOMA = toma({
  'perimetro-cintura': valor(80.5),
  'perimetro-brazo-flexionado': valor(33),
  'perimetro-cadera': valor(97),
  'pliegue-triceps': valor(10.5, 'mm'),
  'pliegue-abdominal': valor(18, 'mm'),
  'perimetro-muslo': valor(56),
  peso: valor(71.4, 'kg'),
});
const ANTERIOR = toma({
  'perimetro-cintura': valor(82),
  // Otro protocolo: no se resta.
  'perimetro-brazo-flexionado': valor(32.5, 'cm', 'otro-v1||cm'),
  'pliegue-triceps': valor(12, 'mm'),
  // La última no lo midió: no aparece.
  'perimetro-pecho': valor(100),
});

test('TEST-RR-30 · los sitios, su lado y su diferencia son los de la lámina, y solo los que midió la última toma', () => {
  assert.equal(S.CLAVES_CON_SITIO.length, 24, 'los 13 perímetros y los 11 pliegues de la lámina');
  assert.ok(!S.CLAVES_CON_SITIO.includes('peso'), 'el peso no tiene un sitio');

  const s = S.siluetaDeLasTomas('HOMBRE', 'TREN_SUPERIOR', 'PERIMETROS', ULTIMA_TOMA, ANTERIOR);
  const claves = s.sitios.map((x) => x.clave).sort();
  assert.deepEqual(claves, ['perimetro-brazo-flexionado', 'perimetro-cadera', 'perimetro-cintura'], 'ni el pecho (solo en la anterior) ni el muslo (otro tren)');
  const de = (c) => s.sitios.find((x) => x.clave === c);
  assert.equal(de('perimetro-cintura').valor, '80,5 cm');
  assert.equal(de('perimetro-cintura').diferencia, '−1,5 cm');
  assert.equal(de('perimetro-cintura').resta, true);
  assert.equal(de('perimetro-brazo-flexionado').diferencia, 'No comparables', 'otro protocolo: no se resta');
  assert.equal(de('perimetro-brazo-flexionado').resta, false);
  assert.equal(de('perimetro-cadera').diferencia, null, 'la anterior no la midió: no se inventa un cero');
  assert.equal(de('perimetro-cintura').rotulo, 'Cintura', 'el rótulo corto de la lámina');

  // Los sitios no se mueven: el mismo lugar y el mismo lado que la Serie de la lámina con esas dos tomas.
  const previa = new Map([...ANTERIOR].filter(([k]) => ULTIMA_TOMA.has(k)));
  const lamina = componerSerie('HOMBRE', 'TREN_SUPERIOR', 'PERIMETROS', [previa, ULTIMA_TOMA]);
  for (const x of s.sitios) {
    const t = lamina.tarjetas.find((y) => y.sitio.clave === x.clave);
    assert.equal(x.cx, t.sitio.cx, x.clave);
    assert.equal(x.cy, t.sitio.cy, x.clave);
    assert.equal(x.lado, t.lado, x.clave);
  }
  // El recorte deja el cuerpo y todos sus sitios adentro, anillos enteros.
  for (const x of s.sitios) {
    assert.ok(x.cx - x.rx >= s.recorte.x && x.cx + x.rx <= s.recorte.x + s.recorte.ancho, `${x.clave} entra de ancho`);
    assert.ok(x.cy >= s.recorte.y && x.cy <= s.recorte.y + s.recorte.alto, `${x.clave} entra de alto`);
  }
  // Las dos figuras ubican los mismos sitios; la elección no cambia ningún valor.
  const mujer = S.siluetaDeLasTomas('MUJER', 'TREN_SUPERIOR', 'PERIMETROS', ULTIMA_TOMA, ANTERIOR);
  assert.deepEqual(
    mujer.sitios.map((x) => [x.clave, x.valor, x.diferencia]).sort(),
    s.sitios.map((x) => [x.clave, x.valor, x.diferencia]).sort(),
  );
  // Sin anterior: los valores, sin diferencia.
  assert.ok(S.siluetaDeLasTomas('HOMBRE', 'TREN_SUPERIOR', 'PERIMETROS', ULTIMA_TOMA, null).sitios.every((x) => x.diferencia === null && x.anterior === null));
});

test('TEST-RR-30 · antes de elegir la figura, los valores en el orden de la lámina; la vista inicial y el otro tren', () => {
  const filas = S.filasDelEncuadre('TREN_SUPERIOR', 'PLIEGUES', ULTIMA_TOMA, ANTERIOR);
  assert.deepEqual(filas.map((f) => f.clave), ['pliegue-triceps', 'pliegue-abdominal']);
  assert.equal(filas[0].diferencia, '−1,5 mm');
  assert.deepEqual(S.vistaInicial(ULTIMA_TOMA), { encuadre: 'TREN_SUPERIOR', familia: 'PERIMETROS' });
  assert.deepEqual(S.vistaInicial(toma({ 'pliegue-muslo-frontal': valor(14, 'mm') })), { encuadre: 'TREN_INFERIOR', familia: 'PLIEGUES' });
  assert.deepEqual(S.enElOtroTren('TREN_SUPERIOR', 'PERIMETROS', ULTIMA_TOMA), ['Muslo']);
  const n = S.cuantasHay(ULTIMA_TOMA);
  assert.equal(n.PERIMETROS.TREN_SUPERIOR, 3);
  assert.equal(n.PERIMETROS.TREN_INFERIOR, 2, 'la cadera está en los dos trenes');
});

test('TEST-RR-30 · la escena: los valores a los costados, a la altura de su sitio y sin pisarse; con poco ancho, en lista', () => {
  const s = S.siluetaDeLasTomas('MUJER', 'TREN_SUPERIOR', 'PLIEGUES', toma({
    'pliegue-pectoral': valor(8, 'mm'),
    'pliegue-axilar-media': valor(9, 'mm'),
    'pliegue-triceps': valor(10.5, 'mm'),
    'pliegue-biceps': valor(5, 'mm'),
    'pliegue-subescapular': valor(11, 'mm'),
    'pliegue-antebrazo': valor(6, 'mm'),
    'pliegue-cresta-iliaca': valor(15, 'mm'),
    'pliegue-supraespinal': valor(12, 'mm'),
    'pliegue-abdominal': valor(18, 'mm'),
  }), null);
  const E = S.ESCENA_DE_LA_SILUETA;
  const ancha = S.escenaDeLaSilueta(s, 560);
  assert.equal(ancha.enLista, false);
  assert.equal(ancha.etiquetas.length, s.sitios.length, 'un valor por sitio');
  assert.ok(ancha.ventana.alto <= E.altoMaximo && ancha.ventana.alto >= E.altoMinimo);
  assert.ok(ancha.ventana.x >= E.etiqueta.ancho + E.hueco - 0.5, 'el cuerpo no queda debajo de los valores de la izquierda');
  assert.ok(ancha.ventana.x + ancha.ventana.ancho <= 560 - E.etiqueta.ancho - E.hueco + 0.5, 'ni debajo de los de la derecha');
  for (const lado of ['IZQUIERDA', 'DERECHA']) {
    const col = ancha.etiquetas.filter((e) => e.lado === lado).sort((a, b) => a.arriba - b.arriba);
    for (let i = 1; i < col.length; i++) assert.ok(col[i].arriba >= col[i - 1].arriba + col[i - 1].alto + E.separacion - 0.01, `${lado}: no se pisan`);
    for (const e of col) assert.ok(e.arriba >= 0 && e.arriba + e.alto <= ancha.alto + 0.01, `${lado}: dentro de la escena`);
  }
  // Cada guía termina en el borde de su sitio, del lado de su valor.
  for (const g of ancha.guias) {
    const sitio = ancha.sitios.find((x) => x.clave === g.clave);
    const e = ancha.etiquetas.find((x) => x.clave === g.clave);
    const [, fin] = g.trazo.split('L');
    const [x, y] = fin.split(' ').map(Number);
    assert.ok(Math.abs(y - sitio.cy) < 0.1, `${g.clave}: llega a la altura del sitio`);
    assert.ok(e.lado === 'IZQUIERDA' ? x < sitio.cx : x > sitio.cx, `${g.clave}: entra por el lado de su valor`);
  }
  // Un valor que bajó de renglón empuja a los de abajo.
  const alto = S.escenaDeLaSilueta(s, 560, { 'pliegue-pectoral': 70 });
  assert.equal(alto.etiquetas.find((e) => e.clave === 'pliegue-pectoral').alto, 70);

  const angosta = S.escenaDeLaSilueta(s, 320);
  assert.equal(angosta.enLista, true, 'en 320 px los valores van en lista, debajo de la figura');
  assert.deepEqual(angosta.etiquetas, []);
  assert.ok(angosta.ventana.x >= 0 && angosta.ventana.x + angosta.ventana.ancho <= 320, 'la figura entra sin desbordar');
});

test('TEST-RR-31 · las lecturas: la de la tarjeta (API-ANT-06) y la del cuerpo del contexto (API-CTX-02)', () => {
  const dato = (valor, unidad, comparable = `${PROTOCOLO}||${unidad}`) => ({ valor, unidad, clase: 'MEASURED', comparable, protocoloVersionId: PROTOCOLO, metodoVersionId: null, corregido: false });
  const t = (id, fecha, datos) => ({ evaluacionId: id, fecha, instante: `${fecha}T13:00:00.000Z`, datos: new Map(Object.entries(datos)) });
  const tomas = [
    t('a', '2026-09-01', { 'perimetro-cintura': dato(83, 'cm') }),
    t('b', '2026-10-01', { 'perimetro-cintura': dato(82, 'cm'), peso: dato(72, 'kg') }),
    // Solo el peso: no cuenta como toma de la silueta.
    t('c', '2026-11-10', { peso: dato(71.6, 'kg') }),
  ];
  const dos = S.tomasDeLaComposicion(tomas, (f) => `día ${f}`);
  assert.equal(dos.ultima.evaluacionId, 'b');
  assert.equal(dos.anterior.evaluacionId, 'a');
  assert.equal(dos.ultima.texto, 'día 2026-10-01');
  assert.ok(!dos.ultima.valores.has('peso'));
  assert.equal(dos.ultima.valores.get('perimetro-cintura').grupo, `${PROTOCOLO}||cm`, 'el grupo de la lámina: protocolo, método y unidad');
  assert.equal(S.tomasDeLaComposicion([tomas[2]], String), null);

  const metrica = (metricCode, latest, previous, change) => ({ metricCode, latest, previous, change, notComparableBecause: change || !latest || !previous ? [] : ['PROTOCOL'] });
  const v = (value, unit, dataClass = 'MEASURED') => ({ value, unit, dataClass, methodName: null, protocolName: 'ISAK' });
  const tomaApi = (evaluationId, occurredAt) => ({ evaluationId, occurredAt, registeredAt: occurredAt, author: { identityId: 'p', displayName: 'Prof' }, protocols: ['ISAK'], origins: ['DIRECT_CAPTURE'], context: null });
  const propia = {
    access: 'OWN_AREA',
    latest: tomaApi('u', '2026-11-28T13:00:00.000Z'),
    previous: tomaApi('p', '2026-10-24T13:00:00.000Z'),
    metrics: [
      metrica('perimetro-cintura', v(80.5, 'cm'), v(82, 'cm'), { value: -1.5, unit: 'cm', percent: null, base: 82 }),
      metrica('pliegue-triceps', v(10, 'mm'), v(12, 'mm'), null),
      metrica('peso', v(71.4, 'kg'), v(72, 'kg'), { value: -0.6, unit: 'kg', percent: null, base: 72 }),
      metrica('masa-grasa-durnin-womersley', v(14.2, 'kg', 'DERIVED'), null, null),
      metrica('masa-grasa-porcentaje', v(19.9, '%', 'DERIVED'), null, null),
    ],
  };
  const cuerpo = S.tomasDelCuerpo(propia, (i) => i.slice(0, 10), (i) => i.slice(5, 10));
  assert.equal(cuerpo.ultima.fecha, '2026-11-28');
  const fila = (c) => S.filaDeLaMedida(c, cuerpo.ultima.valores, cuerpo.anterior.valores);
  assert.equal(fila('perimetro-cintura').diferencia, '−1,5 cm', 'el servidor las comparó: se restan');
  assert.equal(fila('pliegue-triceps').diferencia, 'No comparables', 'el servidor no las comparó: no se restan');
  // El renglón del peso y las masas: el peso primero, las masas en kg con su clase; nunca un pliegue ni un «%».
  const renglon = S.renglonDelPesoYLasMasas(propia);
  assert.deepEqual(renglon.map((p) => p.clave), ['peso', 'masa-grasa-durnin-womersley']);
  assert.equal(renglon[0].valor, '71,4 kg');
  assert.equal(renglon[0].clase, null);
  assert.equal(renglon[1].clase, 'Calculado');
  // El resumen compartido no trae sitios: no hay silueta que armar.
  const compartida = { ...propia, access: 'SHARED_SUMMARY', metrics: propia.metrics.filter((m) => m.metricCode === 'peso' || m.metricCode.startsWith('masa-grasa-d')) };
  assert.equal(S.tomasDelCuerpo(compartida, String, String), null);
  assert.equal(S.tomasDelCuerpo({ ...propia, latest: null, previous: null, metrics: [] }, String, String), null);
});

test('TEST-RR-32 · cada valor abre su evolución, con el período de la anterior a la última; la Evolución lee y valida `metrica=`', () => {
  assert.deepEqual(S.periodoDeLaEvolucion({ fecha: '2026-11-28' }, { fecha: '2026-10-24' }), { desde: '2026-10-24', hasta: '2026-11-28' });
  // Una anterior más lejos que lo que lee la API: los 92 días que terminan en la última (contando los dos extremos).
  assert.deepEqual(S.periodoDeLaEvolucion({ fecha: '2026-11-28' }, { fecha: '2026-06-01' }), { desde: '2026-08-29', hasta: '2026-11-28' });
  assert.deepEqual(S.periodoDeLaEvolucion({ fecha: '2026-11-28' }, null), { desde: '2026-08-29', hasta: '2026-11-28' });

  assert.match(PANTALLA, /const hrefDe = \(clave: string\) => href\('evolucion', \{ metrica: clave, desde: periodo\.desde, hasta: periodo\.hasta \}\);/);
  assert.match(PANTALLA, /<Enlace\s+key=\{e\.clave\}\s+href=\{hrefDe\(e\.clave\)\}/, 'cada valor de la escena es un enlace real');
  assert.match(PANTALLA, /<Enlace\s+href=\{hrefDe\(f\.clave\)\}/, 'y cada valor de la lista');
  assert.match(PANTALLA, /href\('lamina', \{ evaluacion: ultima\.evaluacionId \}\)/, '«Ver la lámina» abre la lámina completa de esa toma');

  // La Evolución: de la dirección, validada contra la respuesta; si no está, lo dice y queda la de omisión.
  assert.match(EVOLUCION, /const metricaPedida = parametros\.get\('metrica'\);/);
  assert.doesNotMatch(EVOLUCION, /useState<string \| null>\(null\)/, 'ya no es estado local');
  assert.match(EVOLUCION, /onMetrica=\{\(m\) => ir\(\{ metrica: m \}\)\}/, 'elegir otra la deja en la dirección');
  assert.match(EVOLUCION, /const pedidaEsta = metricaPedida !== null && datos\.metrics\.some\(\(m\) => m\.metricCode === metricaPedida\);/);
  assert.match(EVOLUCION, /metricaVigente\(datos\.metrics, pedidaEsta \? metricaPedida : porOmision\)/);
  assert.match(EVOLUCION, /no tiene observaciones en este período: se muestra/);
});

test('TEST-RR-30 · la figura la elige el profesional, arranca elegida (el sexo declarado, el de las ecuaciones de la toma, la última de su navegador o la de la lámina), no viaja a la API; los valores van en HTML', () => {
  // Pedido de Elián (2/12): la figura venía sin elegir y no se veía el cuerpo. Manda lo que elige el profesional; si no
  // eligió, el sexo que la persona declaró en la app (DL-208); si no, el de las ecuaciones de la toma (DL-245); si no, la
  // última de este navegador; si no, la de la lámina.
  assert.match(PANTALLA, /const \[elegida, setElegida\] = useState<SexoDeLaLamina \| null>\(null\);/, 'nada elegido al entrar');
  assert.match(PANTALLA, /const sexo: SexoDeLaLamina = elegida \?\? figuraDelSexo\(perfilDeLaPersona\?\.sex\) \?\? figuraDeLaToma \?\? antes \?\? FIGURA_POR_OMISION;/, 'el orden de lo que manda');
  assert.match(PANTALLA, /setAntes\(figuraElegidaAntes\(\)\);/, 'la última del navegador, después de montar');
  assert.match(PANTALLA, /recordarLaFigura\(s\);/, 'al elegir, la recuerda');
  const FIGURA = leer('pro/advisees/anthropometry/figura-elegida.ts');
  assert.match(FIGURA, /export const FIGURA_POR_OMISION: SexoDeLaLamina = 'HOMBRE';/);
  assert.equal(FIGURA.match(/try \{/g)?.length, 2, 'el almacenamiento, siempre con try/catch');
  assert.doesNotMatch(FIGURA, /fetch|api\./, 'solo para mirar: no viaja a la API');
  for (const [nombre, fuente] of [
    ['módulo', MODULO],
    ['pantalla', PANTALLA],
    ['última toma', ULTIMA],
  ]) {
    assert.doesNotMatch(fuente, /sexoDeLasCorridas|sexoGuardado|localStorage|sessionStorage/, `${nombre}: ni se deduce ni guarda por su cuenta`);
    assert.doesNotMatch(fuente, /router\.(push|replace)/, `${nombre}: navega con enlaces`);
  }
  assert.doesNotMatch(PANTALLA, /<text\b/, 'ningún valor en un <text> de SVG');
  assert.match(PANTALLA, /<svg className="silueta__trazos"[^>]*aria-hidden="true">/, 'el dibujo, oculto para el lector: los valores son el camino');
  assert.doesNotMatch(PANTALLA, /LaminaSvg|HojaDeSerie/, 'no escala la lámina');
  assert.match(PANTALLA, /No se guarda en la toma: es solo para mirar\./);
  // Una sola fuente del texto de la diferencia: la lámina y la silueta.
  assert.match(MODULO, /textoDeLaDiferenciaDeLaSerie\(serie\)/);
  assert.match(DIBUJO, /const textoDeLaDiferencia = textoDeLaDiferenciaDeLaSerie;/);
  // «Tomas» la arma con los detalles que ya leyó, como la lámina (API-ANT-04 con `valoresDeLaToma`).
  assert.match(TOMAS, /valoresConSitio\(valoresDeLaToma\(toma\.measurements\)\.porClave\)/);
  // DL-245: con los cálculos que ya leyó, para la figura de sus ecuaciones.
  assert.match(TOMAS, /<SiluetaDeLaToma toma=\{toma\} anterior=\{anterior\} calculos=\{calculos\} \/>/);
});

test('TEST-RR-31 · la ficha: la silueta de la misma lectura, en un botón-tarjeta antes del anillo; los pares de TB-50, en tabla', () => {
  assert.match(TARJETAS, /const METRICAS_DE_LA_TARJETA: readonly string\[\] = \[\.\.\.new Set\(\[\.\.\.METRICAS_DE_LA_COMPOSICION, \.\.\.METRICAS_DE_LA_EVOLUCION, \.\.\.CLAVES_CON_SITIO, \.\.\.METRICAS_DEL_REPARTO\]\)\];/);
  // Pedido de Elián del 2026-12-03: debajo de Peso y Tomas y antes del anillo, «Ver la toma en el cuerpo» abre el panel.
  const cifras = TARJETAS.search(/rotulo: 'Peso', marca: null/);
  const silueta = TARJETAS.indexOf('<LaTomaEnElCuerpo tomas={enOrden}');
  const composicion = TARJETAS.search(/<AnilloDeComposicion\s+anillos=\{\[\{ radio: 40/);
  const medidas = TARJETAS.indexOf('<table className="vg-tabla vg-tabla--medidas">');
  assert.ok(cifras > 0 && silueta > cifras && composicion > silueta && medidas > composicion, 'Peso y Tomas, la toma en el cuerpo, el anillo y las medidas, en ese orden');
  const boton = TARJETAS.slice(TARJETAS.indexOf('function LaTomaEnElCuerpo('), TARJETAS.indexOf('// ─── Un área sin nada registrado'));
  assert.match(boton, /<button type="button" className="vg-boton-tarjeta" aria-haspopup="dialog" onClick=\{\(\) => setAbierto\(true\)\}>/);
  assert.match(boton, /<Icono nombre="antropometria"/);
  assert.match(boton, /<strong>Ver la toma en el cuerpo<\/strong>/);
  assert.match(boton, /<Panel abierto=\{abierto\} titulo="La última toma en el cuerpo"/);
  assert.match(boton, /<SiluetaDeLasTomas ultima=\{dos\.ultima\} anterior=\{dos\.anterior\} href=\{href\} \/>/);
});

test('TEST-RR-33 · «Última toma» en Nutrición: una lectura, el permiso lo decide el servidor, y con el resumen compartido ningún detalle', () => {
  assert.match(ULTIMA, /export function UltimaTomaEnElResumen\(\{ token, asesoradoId, sesionPerdida \}: PropsDeLaUltimaToma\)/);
  const pedidos = [...ULTIMA.matchAll(/api\.(\w+)\(/g)].map((m) => m[1]);
  assert.deepEqual(pedidos, ['cuerpoDelContexto'], 'una sola lectura, API-CTX-02: ningún pedido de detalle antropométrico');
  assert.doesNotMatch(ULTIMA, /useLecturaDeLaComposicion|consultarEvaluacionAntropometrica|evolucionAntropometrica/);
  // Sin acceso (el 404 neutral) y mientras se lee: nada, ni el título.
  assert.match(ULTIMA, /r\.codigo === 'RESOURCE_NOT_FOUND' \? \{ tipo: 'sin-acceso' \}/);
  assert.match(ULTIMA, /if \(lectura\.tipo === 'cargando' \|\| lectura\.tipo === 'sin-acceso'\) return null;/);
  // Con el resumen compartido: el peso y las masas; sin silueta y sin enlaces a un área que no lleva.
  const compartida = ULTIMA.slice(ULTIMA.indexOf("if (datos.access === 'SHARED_SUMMARY') {"), ULTIMA.indexOf('const href = hrefDeAntropometriaDesdeUnArea'));
  assert.ok(compartida.length > 100);
  assert.match(compartida, /<RenglonDelPesoYLasMasas partes=\{renglon\} \/>/);
  assert.doesNotMatch(compartida, /Silueta|Enlace|href/);
  // Con el área: la silueta, con el peso y las masas debajo.
  assert.match(ULTIMA, /<SiluetaDeLasTomas ultima=\{tomas\.ultima\} anterior=\{tomas\.anterior\} href=\{href\} pie=\{pesoYMasas\} \/>/);
  // Montada en el Resumen de Nutrición con la sesión del área, una sola vez.
  const resumen = leer('pro/advisees/nutrition/resumen.tsx');
  assert.match(resumen, /<UltimaTomaEnElResumen token=\{token\} asesoradoId=\{asesoradoId\} sesionPerdida=\{sesionPerdida\} \/>/);
  assert.equal(resumen.match(/<UltimaTomaEnElResumen /g)?.length, 1);
});

test('TEST-RR-30 · ubicar, no calificar: sin palabras prohibidas ni colores sueltos', () => {
  for (const [nombre, fuente] of [
    ['módulo', MODULO],
    ['pantalla', PANTALLA],
    ['última toma', ULTIMA],
  ]) {
    assert.deepEqual(terminosProhibidosDeAntropometriaEn(fuente), [], nombre);
    assert.doesNotMatch(fuente, /cumplimiento|adherencia|mejor[oó]|empeor/i, nombre);
  }
  const bloque = CSS.slice(CSS.indexOf('/* ─── RR-30 a RR-33'), CSS.indexOf('.renglon-del-cuerpo__clase'));
  assert.ok(bloque.length > 2000, 'el bloque de estilos de la silueta está');
  assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i.test(bloque), 'todo con los tokens: sirve en Claro y en Azul noche');
  assert.match(bloque, /\.silueta__sitio \{\s*color: var\(--figura-sitio\);/, 'un solo color para los sitios');
});
