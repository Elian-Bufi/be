/**
 * Lo que se cuida antes de salir: la tarjeta que se ve al compartir un enlace, las fechas que no se pisan en Antropometría y que ningún
 * ejemplo de Aprender se presente como «inventado».
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import { basename, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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

const { tarjeta, direccionDelWebsite, IMAGEN_AL_COMPARTIR } = await import('../src/lib/tarjeta.ts');
const { queAparato, direccionParaSeguir } = await import('../src/lib/que-aparato.ts');
const { destinoAlEntrar, inicioSinEspacio } = await import('../src/lib/copy.ts');
const { separados } = await import('../src/app/nuevo/personas/ficha/revisiones/tiempo.ts');
const { conFechaQueEntra } = await import('../src/app/nuevo/personas/ficha/antropometria/lectura.ts');
const { altoDeLaLista, ladoDeLaLista } = await import('../src/app/nuevo/piezas/donde-va-la-lista.ts');
const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');

test('la tarjeta al compartir: con la dirección del website lleva la imagen; sin ella, va sin imagen y no con una dirección de una PC', () => {
  const con = tarjeta('Título', 'Una frase.', 'https://be.ejemplo.com');
  assert.deepEqual(con.openGraph.images, [IMAGEN_AL_COMPARTIR]);
  assert.equal(con.twitter.card, 'summary_large_image');
  assert.equal(new URL(IMAGEN_AL_COMPARTIR.url, direccionDelWebsite('https://be.ejemplo.com')).href, 'https://be.ejemplo.com/compartir.jpg');
  const sin = tarjeta('Título', 'Una frase.', '');
  assert.deepEqual([sin.openGraph.images, sin.twitter.card, direccionDelWebsite('')], [[], 'summary', undefined]);
});

test('la dirección del sitio: la propia, si no la de Render, y una variable vacía cuenta como si no estuviera', async () => {
  const antes = { ...process.env };
  let vez = 0;
  const conVariables = async (variables) => {
    for (const k of ['BE_DIRECCION_WEB', 'RENDER_EXTERNAL_URL', 'RENDER', 'BE_GOOGLE_WEB_CLIENT_ID']) delete process.env[k];
    Object.assign(process.env, variables);
    return (await import(`../next.config.mjs?vez=${(vez += 1)}`)).default.env.BE_DIRECCION_WEB;
  };
  try {
    const RENDER_EXTERNAL_URL = 'https://be-web.onrender.com';
    assert.equal(await conVariables({ BE_DIRECCION_WEB: 'https://be.ejemplo.com/', RENDER_EXTERNAL_URL }), 'https://be.ejemplo.com');
    assert.equal(await conVariables({ RENDER_EXTERNAL_URL }), RENDER_EXTERNAL_URL);
    assert.equal(await conVariables({ BE_DIRECCION_WEB: '  ', RENDER_EXTERNAL_URL }), RENDER_EXTERNAL_URL);
    assert.equal(await conVariables({}), '');
    await assert.rejects(conVariables({ RENDER_EXTERNAL_URL: 'http://localhost:3000' }), /RENDER_EXTERNAL_URL/);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});

test('la imagen de la tarjeta mide lo que dice y pesa poco: WhatsApp no muestra las pesadas', () => {
  const ruta = new URL('../public/compartir.jpg', import.meta.url);
  const b = readFileSync(ruta);
  let i = 2;
  while (!(b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
  assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [IMAGEN_AL_COMPARTIR.width, IMAGEN_AL_COMPARTIR.height]);
  assert.ok(statSync(ruta).size < 300 * 1024);
});

test('la portada y la página para instituciones tienen su propia tarjeta; la invitación y «Abrí BE», la suya', () => {
  for (const ruta of ['src/app/layout.tsx', 'src/app/page.tsx', 'src/app/(entrada)/nuevo/instituciones/page.tsx', 'src/app/invitacion/page.tsx', 'src/app/abrir/page.tsx', 'src/app/abrir/nutricion/page.tsx', 'src/app/abrir/entrenamiento/page.tsx']) assert.match(leer(ruta), /\.\.\.tarjeta\(/, ruta);
  assert.match(leer('src/app/layout.tsx'), /metadataBase: direccionDelWebsite\(process\.env\.BE_DIRECCION_WEB\)/);
});

// ─── Las fechas que entran ────────────────────────────────────────────────────────────────────

const MEDIDAS = { fecha: 88, borde: 12, hasta: 5 };
/** De dónde a dónde ocupa cada fecha escrita, como la acomoda la hoja de estilos. */
const ocupan = (puntos) => puntos.map((x, i) => (i === puntos.length - 1 ? [x + 12 - 88, x + 12] : i === 0 ? [x - 12, x - 12 + 88] : [x - 44, x + 44]));
const sePisan = (puntos) => ocupan(puntos).some(([, fin], i, t) => i < t.length - 1 && fin > t[i + 1][0]);

test('las fechas de las tomas nunca se pisan, estén parejas o juntas, y las puntas están si entran', () => {
  let semilla = 7;
  const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647;
  for (let vez = 0; vez < 2000; vez += 1) {
    const ancho = 60 + azar() * 900;
    const tomas = [...new Set(Array.from({ length: 1 + Math.floor(azar() * 16) }, () => Math.round(azar() * ancho)))].sort((a, b) => a - b);
    const escritas = conFechaQueEntra(tomas, (x) => x, MEDIDAS);
    assert.ok(escritas.length >= 1 && escritas.length <= 5);
    assert.ok(!sePisan(escritas), `${ancho}: ${tomas} → ${escritas}`);
    assert.equal(escritas.at(-1), tomas.at(-1));
    if (tomas.length > 1 && tomas.at(-1) - tomas[0] >= 2 * 88 - 24) assert.equal(escritas[0], tomas[0]);
  }
});

test('con lugar se escriben cinco, y catorce tomas de un año en 450 puntos dejan las que se leen', () => {
  assert.deepEqual(conFechaQueEntra([0, 250, 500, 750, 1000], (x) => x, MEDIDAS), [0, 250, 500, 750, 1000]);
  const unAnio = Array.from({ length: 14 }, (_, i) => 8 + Math.round((i * 434) / 13));
  assert.equal(conFechaQueEntra(unAnio, (x) => x, MEDIDAS).length, 4);
  assert.deepEqual(conFechaQueEntra([0, 40], (x) => x, MEDIDAS), [40]);
  assert.deepEqual(conFechaQueEntra([], (x) => x, MEDIDAS), []);
});

test('en Aprender los ejemplos se llaman ejemplos', () => {
  const temas = new URL('../public/aprender/temas/', import.meta.url);
  for (const archivo of readdirSync(temas)) assert.doesNotMatch(readFileSync(new URL(archivo, temas), 'utf8'), /(ejemplo|escena|lista|caso|persona) es inventad/, archivo);
  assert.doesNotMatch(leer('public/aprender/motor.js'), /ejemplo es inventado/);
});

// ─── Las páginas de quien todavía no entró ────────────────────────────────────────────────────

test('la invitación y «Abrí BE» usan la escena de la entrada; lo que se lee, la hoja pública', () => {
  for (const ruta of ['src/app/invitacion/page.tsx', 'src/app/abrir/abrir-be.tsx']) assert.match(leer(ruta), /<Escena paraQuienInvitan>/, ruta);
  for (const ruta of ['src/app/help/page.tsx', 'src/app/legal/terminos/page.tsx', 'src/app/legal/privacidad/page.tsx', 'src/app/legal/fuentes/page.tsx', 'src/app/not-found.tsx']) assert.match(leer(ruta), /<HojaPublica[ >]/, ruta);
});

const AGENTES = {
  android: 'Mozilla/5.0 (Linux; Android 15; SM-A556E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

test('cada aparato ve lo que ahí sirve; una computadora con pantalla táctil sigue siendo una computadora', () => {
  assert.equal(queAparato(AGENTES.android, 5), 'android');
  assert.equal(queAparato(AGENTES.iphone, 5), 'otro-telefono');
  assert.equal(queAparato(AGENTES.mac, 5), 'otro-telefono', 'un iPad se presenta como una Mac');
  assert.equal(queAparato(AGENTES.mac, 0), 'computadora');
  assert.equal(queAparato(AGENTES.windows, 10), 'computadora');
});

test('el código de «Abrí BE» lleva la página sin la consulta ni el fragmento; el de la invitación, el enlace entero', () => {
  assert.equal(direccionParaSeguir(new URL('https://be.ejemplo.com/abrir/nutricion?de=x#t=y')), 'https://be.ejemplo.com/abrir/nutricion');
  const abrir = leer('src/app/abrir/segun-el-aparato.tsx');
  assert.match(abrir, /direccion: direccionParaSeguir\(window\.location\)/);
  assert.match(abrir, /<CodigoQr texto=\{donde\.direccion\}/);
  const invitacion = leer('src/app/invitacion/abrir-invitacion.tsx');
  assert.match(invitacion, /enlace: window\.location\.href \}/);
  assert.match(invitacion, /<CodigoQr texto=\{lectura\.enlace\}/);
});

test('el aro, al inclinarse, no corre la página de costado', () => {
  const css = leer('src/app/(entrada)/nuevo/entrar/entrar.css');
  assert.match(css, /\.be-entrar \{[^}]*overflow-x: clip;/);
  assert.deepEqual([...css.matchAll(/^\s*\.be-entrar \{([^}]*)\}/gm)].flatMap((m) => m[1].match(/overflow[a-z-]*:[^;]+/g) ?? []), ['overflow-x: clip']);
});

test('la hoja pública no depende de «nuevo.css»: Next no se la suma a «Esta página no existe»', () => {
  assert.doesNotMatch(leer('src/components/hoja-publica.tsx') + leer('src/app/not-found.tsx'), /import '[^']*nuevo\.css'/);
  const hoja = leer('src/app/hoja-publica.css');
  assert.doesNotMatch(hoja, /@import/);
  const tokens = leer('src/app/tokens.css') + leer('src/app/globals.css') + hoja;
  for (const [, nombre] of hoja.matchAll(/var\((--[a-z0-9-]+)\)/g)) assert.ok(tokens.includes(`${nombre}:`), `${nombre} está definido`);
});

test('sin un correo cargado, la ayuda no dice «escribinos por correo»: ofrece avisar desde la cuenta', () => {
  const ayuda = leer('src/app/help/page.tsx');
  assert.match(ayuda, /<CanalDeContacto\s+conPresentacion\s+sinCanal=/);
  assert.doesNotMatch(ayuda.slice(ayuda.indexOf('return (')), /escrib|correo|COPY_AYUDA\.(queEs|casos)/i);
  const canal = leer('src/components/canal-de-contacto.tsx');
  assert.match(canal, /if \(vias\.length === 0\) return sinCanal \?\?/);
  assert.match(canal, /casosDeAyuda\(estado\.tipo === 'listo' \? estado\.canal : null\)/);
});

test('los textos legales se abren en otra pestaña: no ofrecen volver a un formulario vacío', () => {
  assert.match(leer('src/components/actos-del-alta.tsx'), /target="_blank" rel="noopener"/);
  assert.doesNotMatch(leer('src/components/texto-versionado.tsx'), /href=/);
});

test('el pie dice la versión; el commit y la fecha quedan en la página sin estar a la vista', () => {
  const pie = leer('src/components/pie.tsx');
  assert.match(pie, /data-commit=\{commit \?\? 'no declarado'\} data-build=\{construidoEn \?\? 'no declarado'\}>\s*Versión \{version\}\s*<\/p>/);
});

// ─── Administración ───────────────────────────────────────────────────────────────────────────

test('en «Hoy», cuánto hay lo dicen los botones: los alimentos y las recetas son un renglón cada uno, y contar renglones daba otro número', () => {
  const hoy = leer('src/app/nuevo/administracion/hoy.tsx');
  assert.doesNotMatch(hoy, /aLaVista\.length\)\} por resolver/);
  assert.match(hoy, /: 'Por resolver'\}/);
});

test('un título con el foco no muestra un recuadro', () => {
  assert.match(leer('src/app/nuevo/nuevo.css'), /\.be :is\(h1, h2, h3\)\[tabindex='-1'\]:focus-visible \{\s*outline: 2px solid transparent;/);
});

test('de la ayuda a «Tu cuenta»: quien no es profesional llega a la suya, donde puede avisar un problema, y no a su Inicio', () => {
  const ayuda = leer('src/app/help/page.tsx');
  const destino = /href="(\/nuevo\/[a-z]+)"/.exec(ayuda)[1];
  const profesional = ['PROFESSIONAL_WORKSPACE'];
  assert.equal(destinoAlEntrar(destino, profesional), '/nuevo/cuenta');
  for (const capacidades of [[], null]) assert.equal(destinoAlEntrar(destino, capacidades), '/account');
  assert.match(leer('src/app/account/cuenta.tsx'), /<AvisarUnProblema token=\{token\} \/>/);
  // Lo demás del espacio profesional, a su Inicio, como siempre.
  for (const otra of ['/pro', '/nuevo', '/nuevo/semana', '/nuevo/personas', '/nuevo/cuentas']) assert.equal(inicioSinEspacio(otra), '/account/home', otra);
  for (const suya of ['/nuevo/cuenta', '/nuevo/cuenta/', '/nuevo/cuenta?x=1']) assert.equal(inicioSinEspacio(suya), '/account', suya);
});

test('en un teléfono chico las marcas del año no se salen: si no entran con su lugar entero, se achica el de todas', () => {
  const carril = leer('src/app/nuevo/personas/ficha/revisiones/carril.tsx');
  assert.match(carril, /const marca = Math\.min\(UNA_MARCA \* rem, ancho \/ Math\.max\(1, dias\.length\)\);/);
  for (const ancho of [200, 273, 340, 900]) {
    const dias = Array.from({ length: 14 }, (_, i) => (i * ancho) / 14);
    const marca = Math.min(22, ancho / dias.length);
    const salen = separados(dias, marca, marca / 2, ancho - marca / 2);
    assert.ok(salen[0] >= marca / 2 - 0.01 && salen.at(-1) <= ancho - marca / 2 + 0.01, String(ancho));
  }
});

test('una lista que cuelga de un botón no se sale de la pantalla, esté donde esté el botón', () => {
  const [de, a] = [16, 374];
  for (let left = de; left <= a - 60; left += 7) {
    for (const ancho of [90, 200, 335, 358]) {
      const boton = { left, right: left + 60 };
      const { hastaElFinal, corre } = ladoDeLaLista({ boton, ancho, de, a });
      const empieza = hastaElFinal ? boton.right - ancho : boton.left + corre;
      assert.ok(empieza >= de && empieza + ancho <= a, `botón en ${left}, lista de ${ancho}: va de ${empieza} a ${empieza + ancho}`);
    }
  }
  // Con lugar de sobra empieza donde empieza el botón, y una más ancha que la pantalla no pierde el comienzo.
  assert.deepEqual(ladoDeLaLista({ boton: { left: 20, right: 80 }, ancho: 200, de, a }), { hastaElFinal: false, corre: 0 });
  assert.equal(100 + ladoDeLaLista({ boton: { left: 100, right: 160 }, ancho: 500, de, a }).corre, de);
});

test('una lista que se abre hacia arriba no queda debajo de la barra, y hacia abajo no pasa del pie', () => {
  const [techo, piso] = [56, 640];
  for (let top = techo; top <= 590; top += 9) {
    const boton = { top, bottom: top + 44 };
    const { arriba, entra } = altoDeLaLista({ boton, alto: 384, techo, piso });
    const mide = Math.min(384, entra);
    if (arriba) assert.ok(boton.top - 6 - mide >= techo, `botón en ${top}: empieza en ${boton.top - 6 - mide}`);
    else assert.ok(boton.bottom + 6 + mide <= piso, `botón en ${top}: termina en ${boton.bottom + 6 + mide}`);
  }
  assert.equal(altoDeLaLista({ boton: { top: 400, bottom: 444 }, alto: 120, techo, piso }).arriba, false, 'si entra abajo, va abajo');
  // En una ventana baja no entra de ningún lado: abajo se alcanza corriendo; arriba quedaría cortada.
  assert.deepEqual(altoDeLaLista({ boton: { top: 200, bottom: 244 }, alto: 384, techo: 90, piso: 280 }), { arriba: false, entra: 160 });
});

test('ninguna grilla de la web nueva pide una columna más ancha que el lugar que hay', () => {
  const hojas = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? hojas(join(d, e.name)) : e.name.endsWith('.css') ? [join(d, e.name)] : []));
  const todas = hojas(fileURLToPath(new URL('../src/app/nuevo/', import.meta.url)));
  assert.ok(todas.length > 10, 'se leen las hojas');
  for (const hoja of todas) for (const [texto, ancho] of readFileSync(hoja, 'utf8').matchAll(/repeat\(auto-fi(?:ll|t), minmax\(([\d.]+)rem/g)) assert.ok(Number(ancho) < 12, `${basename(hoja)}: «${texto}» va con min(…, 100%)`);
});
