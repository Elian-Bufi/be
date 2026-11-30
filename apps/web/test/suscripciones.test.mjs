/**
 * WP-SUSCRIPCIONES (DL-206) · sin React: las suscripciones en el website (TEST-SUS-WEB-01 a 10). Las cuentas viven en el
 * dominio (`packages/domain/src/suscripciones.test.ts`) y la API en su prueba de integración.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as D from '@be/domain';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PRO = leer('app/pro/subscription/tu-suscripcion.tsx');
const PAGINA_PRO = leer('app/pro/subscription/page.tsx');
const SIMULADO = leer('app/pago-de-prueba/pago-de-prueba.tsx');
const COMERCIAL = leer('app/admin/commercial/comercial.tsx');
const PAGINA_COMERCIAL = leer('app/admin/commercial/page.tsx');
const CUENTAS = leer('app/admin/accounts/cuentas-y-permisos.tsx');
const MENU = leer('components/menu-de-cuenta.tsx');
const MENU_ADMIN = leer('app/admin/menu-administrativo.tsx');
const BARRA_ADMIN = leer('app/admin/encabezado-administrativo.tsx');
const COMPARTIDO = leer('components/estado-de-suscripcion.tsx');
const CSS = leer('app/globals.css');

test('TEST-SUS-WEB-01 · «Tu suscripción» está en /pro/subscription y se llega desde el menú «Cuenta», solo en el espacio profesional', () => {
  assert.match(PAGINA_PRO, /<TuSuscripcion \/>/);
  assert.match(MENU, /conSesion && ruta\.startsWith\('\/pro'\) && ruta !== '\/pro\/subscription'/);
  assert.match(MENU, /href="\/pro\/subscription"/);
  assert.equal(D.COPY_SUSCRIPCIONES.menu, 'Tu suscripción');
});

test('TEST-SUS-WEB-02 · siempre dice que es modo prueba y, sin Mercado Pago, que el pago es simulado', () => {
  assert.match(COMPARTIDO, /if \(pagos\.mode !== 'TEST'\) return null;/);
  assert.match(COMPARTIDO, /COPY_SUSCRIPCIONES\.modoPrueba/);
  assert.match(COMPARTIDO, /pagos\.provider === 'SIMULATED' \?/);
  assert.match(PRO, /<AvisoDeModoPrueba pagos=\{pagos\} \/>/);
  assert.match(SIMULADO, /COPY_SUSCRIPCIONES\.modoPrueba/);
  // B6: sin pagos en el ambiente, Comercial dice «Pagos no disponibles», nunca «prueba» ni «simulado».
  assert.match(COMERCIAL, /<AvisoDeModoPrueba pagos=\{r\.payments\} sinPagos=\{K\.resumen\.sinPagos\} \/>/);
  assert.match(COMPARTIDO, /if \(pagos === null\) \{/);
  assert.match(D.COPY_COMERCIAL_EN_ADMINISTRACION.resumen.sinPagos, /^Pagos no disponibles/);
  assert.equal(D.COPY_SUSCRIPCIONES.modoPrueba, 'Modo prueba: no se cobra dinero real.');
});

test('TEST-SUS-WEB-03 · elegir: las áreas, las personas de a bloques y la periodicidad, cotizado con la misma función que la API', () => {
  assert.match(PRO, /const cotizacion = cotizar\(t, \{ areas, personas, periodicidad \}\);/);
  assert.match(PRO, /setPersonas\(\(n\) => n \+ bloque\)/);
  assert.match(PRO, /setPersonas\(\(n\) => Math\.max\(bloque, n - bloque\)\)/);
  assert.match(PRO, /PERIODICIDADES\.map/);
  assert.match(PRO, /api\.suscribirse\(token, \{ tariffVersionId: tarifa\.tariff\.tariffVersionId, scopes: \[\.\.\.cotizacion\.cotizacion\.areas\], people: personas, period: periodicidad \}, clave\)/);
  // El desglose a la vista, por área y por persona.
  assert.match(PRO, /<Desglose/);
  const r = D.cotizar(D.tarifaDeLaApi({ pricesPerPerson: { NUTRICION: { monthly: 4000, pack: 3500, prepaid: 3000 }, ENTRENAMIENTO: { monthly: 4000, pack: 3500, prepaid: 3000 }, ANTROPOMETRIA: { monthly: 3000, pack: 3000, prepaid: 2000 } }, blockSize: 10, freeTierLimit: 3, packAndPrepaidRule: 'LOWER' }), { areas: ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], personas: 10, periodicidad: 'MONTHLY' });
  assert.ok(r.ok);
  assert.equal(r.cotizacion.totalPorMes, 100_000);
  assert.equal(D.COPY_SUSCRIPCIONES.lineaDelDesglose('Nutrición', 'pack completo', '$ 3.500', 10, '$ 35.000'), 'Nutrición: $ 3.500 por persona (pack completo) × 10 = $ 35.000 por mes');
});

test('TEST-SUS-WEB-04 · pagar: el QR del enlace (dibujado en el navegador), abrirlo y «Ya pagué, ver el estado»; al volver, se consulta solo', () => {
  assert.match(PRO, /<CodigoQr texto=\{enlace\} etiqueta=\{C\.codigoQr\}/);
  assert.match(PRO, /window\.open\(enlace, '_blank', 'noopener,noreferrer'\)/);
  assert.match(PRO, /api\.sincronizarMiSuscripcion\(token\)/);
  assert.match(PRO, /get\('volver'\) === '1'/);
  assert.equal(D.COPY_SUSCRIPCIONES.yaPague, 'Ya pagué, ver el estado');
  assert.equal(D.COPY_SUSCRIPCIONES.pagar, 'Pagar con Mercado Pago');
});

test('TEST-SUS-WEB-05 · la baja: un botón discreto, una confirmación en la página y nada de motivos', () => {
  assert.match(PRO, /className="boton boton--discreto" onClick=\{\(\) => setConfirmando\(true\)\} data-dar-de-baja/);
  assert.match(PRO, /api\.darDeBajaMiSuscripcion\(token\)/);
  const baja = PRO.slice(PRO.indexOf('function DarDeBaja'), PRO.indexOf('function Cobros'));
  assert.doesNotMatch(baja, /<textarea|<input|<select/, 'la baja no pide motivos ni nada más');
  assert.doesNotMatch(PRO + SIMULADO + COMERCIAL + CUENTAS, /boton--enlace/, 'ninguna acción va subrayada');
});

test('TEST-SUS-WEB-06 · Administración: «Comercial» y «Cuentas y permisos» en la barra y en el menú, detrás de la puerta', () => {
  assert.match(PAGINA_COMERCIAL, /<PuertaAdministrativa>/);
  for (const ruta of ['/admin/commercial', '/admin/accounts']) {
    assert.ok(MENU_ADMIN.includes(`href="${ruta}"`), `menú: ${ruta}`);
    assert.ok(BARRA_ADMIN.includes(`href="${ruta}"`), `barra: ${ruta}`);
  }
  assert.match(COMERCIAL, /apiAdministrativa\.resumenComercial\(token\)/);
  assert.match(COMERCIAL, /apiAdministrativa\.consultarSuscripciones\(token as string/);
  assert.match(COMERCIAL, /apiAdministrativa\.cancelarSuscripcion\(sesion\.token, suscripcionId, \{ expectedVersion: version, rationale: fundamento\.trim\(\) \}/);
  assert.match(COMERCIAL, /apiAdministrativa\.fijarTarifa\(sesion\.token/);
  // La matriz reutiliza la lista de profesionales (API-ADM-10) y su misma situación por área.
  assert.match(CUENTAS, /apiAdministrativa\.consultarProfesionales\(token/);
  assert.match(CUENTAS, /<Situacion situacion=\{area\.situation\} \/>/);
  assert.match(CUENTAS, /apiAdministrativa\.resumenDeCuentas\(token\)/);
});

test('TEST-SUS-WEB-08 · M6: después de un alta y de cada baja o descarte, «Elegir un plan» pide con otra clave de idempotencia', () => {
  const elegir = PRO.slice(PRO.indexOf('function ElegirUnPlan'));
  assert.match(elegir, /useEffect\(\(\) => setClave\(nuevaClaveDeIdempotencia\(\)\), \[areas, personas, periodicidad, renovacion\]\);/);
  assert.match(elegir, /if \(r\.ok\) \{\n\s*\/\/ M6[^\n]*\n\s*setClave\(nuevaClaveDeIdempotencia\(\)\);/);
  assert.match(PRO, /onHecha=\{\(texto\) => \{\n\s*setAviso\(\{ tipo: 'exito', texto \}\);\n\s*setRenovacion\(\(n\) => n \+ 1\);/);
  assert.match(PRO, /renovacion=\{renovacion\}/);
});

test('TEST-SUS-WEB-09 · B5 y SUS-D21: los textos de la baja que no se hizo, «¿Descartar…?» y lo pagado que sigue', () => {
  const baja = PRO.slice(PRO.indexOf('function DarDeBaja'), PRO.indexOf('function Cobros'));
  assert.match(baja, /pendiente \? C\.confirmarDescarte : C\.confirmarBaja/);
  assert.match(baja, /codigo === 'DEPENDENCY_UNAVAILABLE' \? C\.bajaSinRespuesta : codigo === 'PAYMENT_PROVIDER_REJECTED' \? C\.bajaRechazada/);
  assert.match(baja, /codigo === 'SUBSCRIPTION_ALREADY_ACTIVE'\) return onFalla\(C\.yaSePago, true\)/);
  assert.doesNotMatch(baja, /C\.proveedorCaido/, 'una baja fallida nunca dice «no se cobró nada»');
  assert.match(PRO, /<PlanPagadoHasta s=\{pagadaPorDelante\}/);
  assert.match(COMERCIAL, /D\.pagadaHastaValor\(dia\(s\.paidUntil as string\)\)/);
  assert.match(COMERCIAL, /codigo === 'DEPENDENCY_UNAVAILABLE' \? D\.bajaSinRespuesta : codigo === 'PAYMENT_PROVIDER_REJECTED' \? D\.bajaRechazada/);
  assert.equal(D.COPY_SUSCRIPCIONES.pagadaHasta('30 nov 2027'), 'Pagada hasta el 30 nov 2027; no se renueva.');
});

test('TEST-SUS-WEB-10 · SUS-D22: Comercial marca «Para revisar», lo cuenta en el resumen y lo filtra; sin el enlace de pago', () => {
  assert.match(COMERCIAL, /s\.providerMismatch \? \(/);
  assert.match(COMERCIAL, /data-para-revisar-en-el-detalle/);
  assert.match(COMERCIAL, /d\.totals\.toReview > 0/);
  assert.match(COMERCIAL, /filtros\.paraRevisar \? \{ toReview: true \}/);
  assert.doesNotMatch(COMERCIAL, /paymentUrl/, 'Administración no muestra el enlace de pago (B1)');
});

test('TEST-SUS-WEB-07 · los estados van en chips con su palabra y su ícono; lo que aparece tiene su lugar reservado', () => {
  assert.match(COMPARTIDO, /<Icono nombre=\{icono\} tamano=\{15\} \/>/);
  assert.match(COMPARTIDO, /ESTADO_DE_SUSCRIPCION_EN_PALABRAS\[estado\]/);
  const bloque = CSS.slice(CSS.indexOf('/* ─── WP-SUSCRIPCIONES (DL-206)'));
  assert.match(bloque, /\.elegir-un-plan__total \{[^}]*min-block-size: 8\.5rem;/);
  assert.doesNotMatch(bloque, /#[0-9a-f]{3,6}\b/i, 'solo tokens: ningún color escrito a mano');
});
