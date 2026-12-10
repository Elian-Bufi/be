// Recorrido fuera de la CI (pedido de Dirección del 2026-12-10): las fotos de chequeo reales en el informe de revisión, de
// punta a punta en el navegador, con sus capturas. Se corre solo si se lo nombra:
//   BE_RECORRIDOS_DATABASE_URL=... node test/navegador/correr.mjs <carpeta> --solo informeConFotos
// Los datos los prepara `datosDelInformeConFotos` (preparar.mjs): una persona con dos chequeos de fotos sintéticas (siluetas
// dibujadas acá, ninguna foto de una persona real) que se las compartió a su profesional de Nutrición, y una revisión
// registrada con un hallazgo de fotos con la cortina. Lo que se mira:
// - el armado: «Fotos» suma un hallazgo con el comparador (la cortina y lado a lado), con las fotos bajadas con la sesión;
// - la presentación (Azul noche): el hallazgo de fotos con la cortina;
// - el PDF (Claro): las dos fotos lado a lado, también impreso;
// - el recap: sin las fotos (DL-237, regla 3).
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { WEB } from './entorno.mjs';
import { clic, elemento, entrar, pausa, ESPERA } from './recorridos.mjs';

/** La API con las fotos de chequeo prendidas (el interruptor del informe lo prende correr.mjs para este profesional). */
export const ENTORNO_DEL_INFORME_CON_FOTOS = { BE_FOTOS_DE_CHEQUEO: 'true' };

async function captura(p, salida, nombre) {
  if (salida) await p.screenshot({ path: join(salida, `${nombre}.png`), fullPage: true });
}

/** Cuántas fotos se ven ya bajadas (data URL, nunca una ruta de la API) dentro de `dentro`. */
const fotosBajadas = (p, dentro, n) =>
  p.waitForFunction(
    (s, k) => {
      const imagenes = [...document.querySelectorAll(`${s} img.comparador-de-fotos__imagen`)];
      return imagenes.length >= k && imagenes.every((i) => i.src.startsWith('data:') && i.complete);
    },
    { timeout: ESPERA, polling: 200 },
    dentro,
    n,
  );

export async function informeConFotos({ p, d, salida }) {
  await entrar(p, d.pro.correo);
  const id = encodeURIComponent(d.historia.id);
  const de = (s) => `${WEB}/pro/advisees/report?id=${id}&review=${encodeURIComponent(d.informe.reviewId)}&salida=${s}`;

  // El armado: empezar en blanco y sumar un hallazgo con fotos.
  await p.setViewport({ width: 1440, height: 1000 });
  // «Preparar la revisión» (`preparar=1`): con el interruptor prendido, abre el armado.
  await p.goto(`${WEB}/pro/advisees/nutrition?id=${id}&vista=revisiones&preparar=1`, { waitUntil: 'networkidle2' });
  await clic(p, '[data-empezar]');
  await elemento(p, '[data-agregar-fotos]');
  await p.waitForFunction(() => document.querySelector('[data-agregar-fotos]')?.getAttribute('aria-disabled') !== 'true', { timeout: ESPERA, polling: 200 });
  await clic(p, '[data-agregar-fotos]');
  await elemento(p, '.informe__tarjeta .comparador-de-fotos');
  await fotosBajadas(p, '.informe__tarjeta', 2);
  await pausa(500);
  const tarjeta = await p.$('.informe__tarjeta');
  if (salida) await tarjeta.screenshot({ path: join(salida, 'armado-fotos-cortina.png') });
  await captura(p, salida, 'armado-pagina');
  await clic(p, '.informe__tarjeta .comparador-de-fotos__opcion', 'Lado a lado');
  await fotosBajadas(p, '.informe__tarjeta', 2);
  await pausa(400);
  if (salida) await (await p.$('.informe__tarjeta')).screenshot({ path: join(salida, 'armado-fotos-lado-a-lado.png') });

  // La presentación: el hallazgo de fotos, con la cortina.
  await p.setViewport({ width: 1920, height: 1080 });
  await p.goto(de('presentacion'), { waitUntil: 'networkidle2' });
  await elemento(p, '[data-diapositiva="PORTADA"]');
  await captura(p, salida, 'presentacion-1-portada');
  await p.keyboard.press('ArrowRight');
  await elemento(p, '[data-diapositiva="HALLAZGO"] .salida__fotos');
  await fotosBajadas(p, '[data-diapositiva="HALLAZGO"]', 2);
  await pausa(600);
  assert.ok(await p.$('[data-diapositiva="HALLAZGO"] .comparador-de-fotos__cortina'), 'la presentación muestra la cortina');
  await captura(p, salida, 'presentacion-2-fotos-cortina');

  // El PDF: lado a lado.
  await p.setViewport({ width: 1280, height: 1600 });
  await p.goto(de('pdf'), { waitUntil: 'networkidle2' });
  await elemento(p, '.pdf .salida__fotos');
  await fotosBajadas(p, '.pdf', 2);
  await pausa(600);
  assert.ok(await p.$('.pdf .comparador-de-fotos__lado-a-lado'), 'el PDF va lado a lado');
  assert.equal(await p.$('.pdf .comparador-de-fotos__cortina'), null, 'el PDF no lleva cortina');
  await captura(p, salida, 'pdf-pantalla');
  if (salida) {
    await p.pdf({ path: join(salida, 'informe-con-fotos.pdf'), format: 'A4', printBackground: true });
    await p.emulateMediaType('print');
    await p.setViewport({ width: 794, height: 1123 });
    await pausa(400);
    await p.screenshot({ path: join(salida, 'pdf-impreso.png'), fullPage: true });
    await p.emulateMediaType(null);
  }

  // Ninguna imagen pidió la API directo: todas son data URL (bajadas con la sesión).
  const directas = await p.$$eval('img', (is) => is.filter((i) => /check-in-photos|media\/content/.test(i.getAttribute('src') ?? '')).length);
  assert.equal(directas, 0, 'ninguna <img> apunta a la API');

  // El recap: sin fotos (DL-237, regla 3).
  await p.setViewport({ width: 1440, height: 1000 });
  await p.goto(de('recap'), { waitUntil: 'networkidle2' });
  await elemento(p, '.recap');
  await pausa(600);
  assert.equal(await p.$('.recap .salida__fotos, .recap .comparador-de-fotos'), null, 'el recap no lleva las fotos');
  await captura(p, salida, 'recap-sin-fotos');
}
