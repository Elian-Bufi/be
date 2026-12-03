/**
 * Pedido de Dirección del 2026-12-02 · «Recordáselo por WhatsApp» desde el Resumen de un área, y la página /abrir:
 *  1. el enlace de WhatsApp (`lib/recordatorio-por-whatsapp.ts`): con teléfono y sin él, el texto codificado;
 *  2. el mensaje: el nombre, el enlace a /abrir y ningún dato de salud;
 *  3. la página /abrir existe, con su título, «Abrir BE» a `be://` y el acceso a la descarga;
 *  4. la acción está en el Resumen de Nutrición y en el de Entrenamiento.
 *
 * Uso: node --test apps/web/test/recordatorio-por-whatsapp.test.mjs (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const { enlaceDeRecordatorio, enlaceParaAbrirLaApp, mensajeDeRecordatorio } = await import('../src/lib/recordatorio-por-whatsapp.ts');

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => readFileSync(join(WEB, ruta), 'utf8');
const ENLACE = enlaceParaAbrirLaApp('https://be.example/');

test('el enlace para abrir la app es /abrir del website, sin barras de más', () => {
  assert.equal(ENLACE, 'https://be.example/abrir');
  assert.equal(enlaceParaAbrirLaApp('https://be.example'), 'https://be.example/abrir');
});

test('con teléfono, wa.me/<dígitos>?text=<texto codificado>; sin él, wa.me/?text=<texto> y se elige el contacto', () => {
  const texto = mensajeDeRecordatorio('NUTRICION', 'Ana Gómez', ENLACE);
  const con = enlaceDeRecordatorio('5491155550000', texto);
  assert.equal(con, `https://wa.me/5491155550000?text=${encodeURIComponent(texto)}`);
  const sin = enlaceDeRecordatorio(null, texto);
  assert.equal(sin, `https://wa.me/?text=${encodeURIComponent(texto)}`);
  // El texto viaja codificado: nada de espacios, tildes ni signos sueltos en la dirección.
  for (const url of [con, sin]) assert.match(url, /^https:\/\/wa\.me\/\d*\?text=[A-Za-z0-9%._~!'()*-]+$/);
  assert.equal(decodeURIComponent(new URL(con).searchParams.get('text')), texto);
});

test('los mensajes: cálidos, con el nombre y el enlace, y sin datos de salud', () => {
  const nutricion = mensajeDeRecordatorio('NUTRICION', 'Ana', ENLACE);
  const entrenamiento = mensajeDeRecordatorio('ENTRENAMIENTO', 'Ana', ENLACE);
  assert.equal(nutricion, 'Hola, Ana: vi que estos días no hay comidas registradas en BE. ¿Todo bien? Cuando puedas, entrá a la app y cargalas: https://be.example/abrir');
  assert.equal(entrenamiento, 'Hola, Ana: vi que estos días no hay entrenamientos registrados en BE. ¿Todo bien? Cuando puedas, entrá a la app: https://be.example/abrir');
  for (const m of [nutricion, entrenamiento]) {
    // Sin cifras (pesos, días, kilos), salvo las del propio enlace; sin juicio ni reto.
    assert.doesNotMatch(m.replace(ENLACE, ''), /\d/);
    assert.doesNotMatch(m, /no registraste|kg|peso|cumpl|falt|deb[eé]s|atrasad|nunca|otra vez/i);
  }
});

test('con «Ocultar nombres» el saludo va sin nombre: la referencia neutral no se le escribe a nadie', () => {
  assert.equal(mensajeDeRecordatorio('NUTRICION', 'Persona · d21da6', ENLACE).startsWith('Hola: '), true);
  assert.equal(mensajeDeRecordatorio('ENTRENAMIENTO', null, ENLACE).startsWith('Hola: '), true);
});

test('con «Ocultar nombres» el enlace de WhatsApp no lleva el número: wa.me/?text= y se elige el contacto', async () => {
  const { telefonoALaVista } = await import('../src/lib/telefono-a-la-vista.ts');
  const texto = mensajeDeRecordatorio('NUTRICION', 'Persona · d21da6', ENLACE);
  const oculto = enlaceDeRecordatorio(telefonoALaVista('5491155550000', true), texto);
  assert.equal(oculto, `https://wa.me/?text=${encodeURIComponent(texto)}`);
  assert.doesNotMatch(oculto, /5491155550000/);
  assert.equal(enlaceDeRecordatorio(telefonoALaVista('5491155550000', false), texto), `https://wa.me/5491155550000?text=${encodeURIComponent(texto)}`);
  const c = leer('src/app/pro/advisees/recordatorio-por-whatsapp.tsx');
  assert.match(c, /const nombresOcultos = useNombresOcultos\(\);/);
  assert.match(c, /enlaceDeRecordatorio\(telefonoALaVista\(perfil\?\.phone, nombresOcultos\), /);
  assert.doesNotMatch(c, /enlaceDeRecordatorio\(perfil\?\.phone/, 'el teléfono no va directo al enlace');
});

test('la página /abrir existe: título, «Abrir BE» a be://abrir y el acceso a la descarga de la portada', () => {
  const cuerpo = leer('src/app/abrir/abrir-be.tsx');
  assert.match(cuerpo, /<h1>Abrí BE en tu teléfono<\/h1>/);
  assert.match(cuerpo, /`be:\/\/abrir\$\{area \? `\/\$\{area\}` : ''\}`/);
  assert.match(cuerpo, /Abrir BE/);
  assert.match(cuerpo, /href="\/#la-app"/);
  assert.match(leer('src/app/abrir/page.tsx'), /<AbrirBe \/>/);
  assert.match(leer('src/app/page.tsx'), /id="la-app"/, 'el ancla de la portada que usa /abrir');
});

test('las páginas /abrir/nutricion y /abrir/entrenamiento existen y abren la app en su área', () => {
  for (const area of ['nutricion', 'entrenamiento']) {
    const pagina = leer(`src/app/abrir/${area}/page.tsx`);
    assert.match(pagina, new RegExp(`<AbrirBe area="${area}" />`));
    assert.match(pagina, /robots: \{ index: false, follow: false \}/);
  }
  assert.match(leer('src/app/abrir/abrir-be.tsx'), /abrir tus comidas de hoy/);
  assert.match(leer('src/app/abrir/abrir-be.tsx'), /abrir tu entrenamiento de hoy/);
});

test('el enlace de cada área: /abrir/nutricion y /abrir/entrenamiento; sin área, /abrir', () => {
  assert.equal(enlaceParaAbrirLaApp('https://be.example/', 'NUTRICION'), 'https://be.example/abrir/nutricion');
  assert.equal(enlaceParaAbrirLaApp('https://be.example', 'ENTRENAMIENTO'), 'https://be.example/abrir/entrenamiento');
  assert.equal(enlaceParaAbrirLaApp('https://be.example'), 'https://be.example/abrir');
  const nutricion = mensajeDeRecordatorio('NUTRICION', 'Ana', enlaceParaAbrirLaApp('https://be.example', 'NUTRICION'));
  const entrenamiento = mensajeDeRecordatorio('ENTRENAMIENTO', 'Ana', enlaceParaAbrirLaApp('https://be.example', 'ENTRENAMIENTO'));
  assert.ok(nutricion.endsWith('https://be.example/abrir/nutricion'));
  assert.ok(entrenamiento.endsWith('https://be.example/abrir/entrenamiento'));
});

test('«Copiar el enlace»: copia el enlace del área, avisa «Enlace copiado» y se ve aunque haya registros', () => {
  const c = leer('src/app/pro/advisees/recordatorio-por-whatsapp.tsx');
  assert.match(c, /Copiar el enlace/);
  assert.match(c, /navigator\.clipboard\.writeText\(enlace\)/);
  assert.match(c, /Enlace copiado/);
  assert.match(c, /No se pudo copiar: seleccioná el enlace\./);
  assert.match(c, /enlaceParaAbrirLaApp\(origen, area\)/);
  assert.match(c, /\.select\(\)/, 'si falla, el texto queda seleccionado');
  // El recordatorio armado depende de los registros; el botón, no.
  assert.match(c, /registros > 0 \? null : enlaceDeRecordatorio/);
  assert.doesNotMatch(c, /if \(registros > 0\) return null/);
  assert.match(c, /if \(!dominio\.available\) return null;/);
});
test('la acción está en el Resumen de Nutrición y en el de Entrenamiento, y dice «Recordáselo por WhatsApp»', () => {
  assert.match(leer('src/app/pro/advisees/nutrition/resumen.tsx'), /<RecordatorioPorWhatsApp area="NUTRICION" \/>/);
  assert.match(leer('src/app/pro/advisees/training/resumen.tsx'), /<RecordatorioPorWhatsApp area="ENTRENAMIENTO" \/>/);
  const componente = leer('src/app/pro/advisees/recordatorio-por-whatsapp.tsx');
  assert.match(componente, /Recordáselo por WhatsApp/);
  assert.match(componente, /target="_blank"/);
});
