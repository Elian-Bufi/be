// El simulacro de la demo del viernes 4/12 (15 minutos en vivo): el camino EXACTO de la demo, de punta a punta, con el
// tiempo de cada paso y su captura. NO es de la CI: no está en `TODOS`; corre solo con `--solo simulacro`:
//
//   node test/navegador/correr.mjs C:\elian\artefactos\simulacro --solo simulacro
//
// - La web, en Chrome a 1920×1080 (la notebook de la demo); cada captura, también a 1440×900. El tema de las capturas
//   principales es Claro (elegido como lo elige el menú: la preferencia guardada); los pasos clave, también en Azul noche.
// - El teléfono (la APK) no corre acá: lo que hace la persona va por la API con superficie APK, con los mismos pedidos
//   que la app (invitación, consentimiento, comidas, foto y sesión).
// - El tiempo de cada paso es de reloj, desde la primera acción hasta que la pantalla está lista; las esperas de más de
//   3 s después de una acción se anotan aparte, como posibles defectos a la vista del presentador.
// - Al final (también si falla) escribe `informe.md` en la carpeta de resultados: la tabla de los pasos y lo notado.
// Todo es sintético y local: cuentas en example.invalid, una base be_recorridos* local, una foto dibujada con sharp.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { dominio, pedir, sesion as sesionPorApi } from './api.mjs';
import { API, WEB } from './entorno.mjs';
import { diaMas, hoyCivil } from './preparar.mjs';
import { abrirComida, clic, dialogoAbierto, dialogoCerrado, elemento, entrar, esperarCamino, esperarGuardado, esperarTexto, hidratado, pausa, ESPERA } from './recorridos.mjs';

const ZONA = 'America/Argentina/Buenos_Aires';
const instante = (fecha, hora) => new Date(`${fecha}T${hora}:00-03:00`);
const UMBRAL_DE_ESPERA_S = 3;
const PAUSA_ENTRE_PASOS_MS = Number(process.env.BE_SIMULACRO_PAUSA_S ?? 0) * 1000;
/**
 * El entorno propio de la API del simulacro (lo aplica correr.mjs; el límite de producción no cambia).
 * - El límite de consultas protegidas por cuenta (120 por minuto en producción) sube a 1200 solo en esta API de usar y
 *   tirar: el recorrido automático toca y lee mucho más rápido que una persona y, desde el 3/12, a esa velocidad pasaba
 *   el cupo en la revisión (paso 11) y cortaba la corrida. El límite no se prueba acá (lo prueban las de integración) y el
 *   informe sigue midiendo el pico de pedidos por minuto contra los 120 de producción, para ver si la web lee de más.
 * - El informe de revisión (DL-236), apagado a propósito: la demo es la revisión de hoy, aunque la máquina lo tenga
 *   prendido en su entorno.
 */
export const LIMITE_DE_PRODUCCION_POR_MINUTO = 120;
export const ENTORNO_DEL_SIMULACRO = { RATE_LIMIT_CONSULTA_PROTEGIDA_MAX: '1200', BE_INFORME_DE_REVISION: 'apagado' };
const segundos = (ms) => Math.round(ms / 100) / 10;
const conComa = (n) => String(n).replace('.', ',');

/** Lo que se va juntando en la corrida, para el informe. */
function nuevaBitacora() {
  return { pasos: [], esperas: [], defectos: [], consola: [], errores: [], red: [], pedidos: [], actual: '00', p: null };
}

/**
 * Una captura a 1920×1080 y otra a 1440×900 (y, si el paso es clave, otra a 1920 en Azul noche). Sin `fullPage`: la
 * ventana tal como la ve el presentador. Vuelve a 1920 al terminar.
 */
async function capturas(p, salida, base, { clave = false } = {}) {
  const archivos = [];
  // El puntero, fuera de lo que se mira: un botón recién tocado deja su ayuda flotando encima de la cabecera.
  await p.mouse.move(1915, 600);
  await pausa(300);
  await p.screenshot({ path: join(salida, `${base}-1920.png`) });
  archivos.push(`${base}-1920.png`);
  if (clave) {
    await p.evaluate(() => (document.documentElement.dataset.tema = 'azul-noche'));
    await pausa(250);
    await p.screenshot({ path: join(salida, `${base}-1920-azul-noche.png`) });
    archivos.push(`${base}-1920-azul-noche.png`);
    await p.evaluate(() => (document.documentElement.dataset.tema = 'claro'));
  }
  await p.setViewport({ width: 1440, height: 900 });
  await pausa(500);
  await p.screenshot({ path: join(salida, `${base}-1440.png`) });
  archivos.push(`${base}-1440.png`);
  await p.setViewport({ width: 1920, height: 1080 });
  await pausa(400);
  return archivos;
}

/**
 * Lo que un presentador vería cortado en la ventana: textos con puntos suspensivos o recortados por su caja, y la página
 * más ancha que la ventana. Solo lo visible en la ventana de 1920 (lo de abajo del pliegue no se ve sin desplazarse).
 */
const recortes = (p) =>
  p.evaluate(() => {
    const vistos = [];
    for (const e of document.querySelectorAll('body *')) {
      if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > innerHeight || e.closest('[hidden], .visualmente-oculto, svg')) continue;
      const s = getComputedStyle(e);
      const corta = (s.textOverflow === 'ellipsis' || s.overflowX === 'hidden' || s.overflow === 'hidden') && e.scrollWidth > e.clientWidth + 2;
      if (corta) vistos.push(`«${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 80)}» (${e.tagName.toLowerCase()}.${[...e.classList].join('.')}; ${e.clientWidth} de ${e.scrollWidth} px)`);
    }
    const desborde = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (desborde > 1) vistos.push(`la página es ${desborde} px más ancha que la ventana (barra horizontal)`);
    return vistos.slice(0, 8);
  });

/**
 * Una espera después de una acción, medida; si pasa de 3 s, queda anotada. Si la pantalla no llega a estar lista porque
 * la API respondió 429 («Hubo muchas consultas seguidas»: el límite de consultas protegidas por cuenta), se anota como
 * defecto y se hace lo que haría el presentador: esperar el minuto, recargar y volver a esperar la pantalla.
 */
async function medir(b, que, fn) {
  b.momento = que;
  const t = Date.now();
  let r;
  let conLimite = false;
  for (let intento = 0; ; intento++) {
    let error = null;
    try {
      r = await fn();
    } catch (e) {
      error = e;
    }
    // Lo limitado de este paso que todavía no se atendió, y si la pantalla lo dice.
    const limitadas = b.red.filter((x) => x.paso === b.actual && x.estado === 429 && !x.atendida);
    const aLaVista = await b.p?.evaluate(() => document.body.innerText.includes('Hubo muchas consultas seguidas')).catch(() => false);
    if (intento > 0 || !b.p || (!aLaVista && (error === null || limitadas.length === 0))) {
      if (error) throw error;
      break;
    }
    for (const x of limitadas) x.atendida = true;
    b.defectos.push({
      paso: b.actual,
      gravedad: 'ALTA',
      texto: `«Hubo muchas consultas seguidas. Esperá un minuto y reintentá.» a la vista: ${limitadas.length} lecturas respondieron 429 mientras se esperaba «${que}» (${[...new Set(limitadas.map((x) => x.ruta))].slice(0, 4).join(', ')}). Hubo que esperar un minuto y recargar.`,
    });
    await b.p.screenshot({ path: join(b.salida, `simulacro-${b.actual}-limite-de-consultas-1920.png`) }).catch(() => {});
    conLimite = true;
    await pausa(61_000);
    await b.p.reload({ waitUntil: 'networkidle2' });
  }
  const s = segundos(Date.now() - t);
  b.esperas.push({ paso: b.actual, que, s, conLimite });
  return r;
}

/** Busca algo en la pantalla por un rato corto; si no está, `null` (para decidir el camino y anotarlo). */
async function siEsta(p, selector, texto = null, timeout = 5000) {
  try {
    return await elemento(p, selector, texto, timeout);
  } catch {
    return null;
  }
}

/**
 * Escribe en un campo y comprueba que quedó escrito: un formulario que se vuelve a montar al terminar de leer (el del
 * objetivo de Entrenamiento) se traga lo tipeado. Si pasa, lo anota y vuelve a escribir.
 */
async function escribirSeguro(p, b, selector, texto, { delay = 0 } = {}) {
  for (let intento = 1; intento <= 3; intento++) {
    await hidratado(p, selector);
    await p.click(selector, { clickCount: 3 });
    await p.keyboard.down('Control');
    await p.keyboard.press('KeyA');
    await p.keyboard.up('Control');
    await p.keyboard.press('Backspace');
    await p.type(selector, texto, { delay });
    await pausa(300);
    const quedo = await p.$eval(selector, (e) => e.value).catch(() => '');
    if (quedo === texto) return;
    b.defectos.push({ paso: b.actual, gravedad: 'ALTA', texto: `Lo escrito en ${selector} no quedó como se escribió (quedó «${quedo.slice(0, 80)}»${delay ? `, escribiendo a ${delay} ms por tecla` : ''}); se escribió de nuevo (intento ${intento}).` });
    await pausa(700);
  }
  throw new Error(`no quedó escrito ${selector}`);
}

/** Simula la vuelta a la pestaña (la página se ve otra vez), como `volverALaPestana`, sin la pausa fija. */
const volverALaPestana = (p) =>
  p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });

/** La foto de una comida, dibujada: un plato con algo arriba, en JPEG chico. Sintética. */
const fotoDeComida = () =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#7a5c3e"/>` +
        `<circle cx="320" cy="240" r="190" fill="#f4f1ea"/><circle cx="320" cy="240" r="150" fill="#e9e4d8"/>` +
        `<ellipse cx="280" cy="220" rx="80" ry="55" fill="#c8862f"/><ellipse cx="370" cy="270" rx="60" ry="40" fill="#e6c35c"/>` +
        `<circle cx="340" cy="190" r="22" fill="#4f8a3a"/><circle cx="380" cy="205" r="16" fill="#5d9c45"/></svg>`,
    ),
  )
    .jpeg({ quality: 80 })
    .toBuffer();

// ─── El teléfono, por la API (superficie APK) ─────────────────────────────────────────────────────────────────────────

/** La persona usa el código, acepta y comparte lo que la pantalla única propone marcado (DL-176), como la APK. */
async function aceptarInvitacion(token, codigo) {
  const vista = (await pedir('POST', '/relationship-invitations/preview', { token, superficie: 'APK', cuerpo: { code: codigo }, clave: false })).data;
  const solicitud = (await pedir('POST', '/relationship-invitations/claim', { token, superficie: 'APK', cuerpo: { code: codigo } })).data;
  const vinculo = (await pedir('POST', `/relationship-requests/${solicitud.relationshipRequestId}/accept`, { token, superficie: 'APK', cuerpo: { expectedVersion: solicitud.version } })).data.relationshipId;
  const propuesta = (await pedir('GET', `/me/sharing-proposal?relationshipId=${encodeURIComponent(vinculo)}`, { token, superficie: 'APK' })).data;
  const marcadas = propuesta.items.filter((i) => i.offered && i.preselected).map((i) => i.key);
  const dado = (
    await pedir('POST', '/me/sharing-choices', {
      token,
      superficie: 'APK',
      cuerpo: { relationshipId: propuesta.relationshipId, expectedVersion: propuesta.version, acceptedTextIds: [...new Set(propuesta.items.filter((i) => marcadas.includes(i.key)).map((i) => i.textId))], choices: marcadas },
    })
  ).data;
  return { area: vista.scope?.label ?? vista.scope?.code, vinculo, compartido: dado.given.map((g) => g.key.split(':')[0]) };
}

/**
 * La foto de una comida, como la sube la APK: la intención (API-MED-01); si la API pide el acto EVIDENCIA_VISUAL (403),
 * se registra con la versión que trae (API-EVI-02) y se vuelve a pedir; después, los bytes a la ruta firmada (API-MED-02).
 */
async function subirFoto(token) {
  const bytes = await fotoDeComida();
  const intencion = () =>
    pedir('POST', '/me/media/upload-intents', { token, superficie: 'APK', cuerpo: { purpose: 'MEAL_EVIDENCE', contentType: 'image/jpeg', byteSize: bytes.length, provenance: 'PERSON_PROVIDED', authorship: null }, esperado: [201, 403] });
  let r = await intencion();
  let acto = 'no lo pidió (sin la exigencia, como en el despliegue)';
  if (r.error) {
    assert.equal(r.error.code, 'VISUAL_EVIDENCE_ACT_REQUIRED', `la intención de la foto: ${JSON.stringify(r.error)}`);
    await pedir('POST', `/relationships/${r.error.details.relationshipId}/visual-evidence-consents`, { token, superficie: 'APK', cuerpo: { consentVersionId: r.error.details.consentVersionId } });
    acto = 'la API lo pidió (403) y se registró antes de subir';
    r = await intencion();
  }
  const subida = await fetch(`${API}/api/v1${r.data.uploadPath}`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg', 'X-BE-Surface': 'APK' }, body: bytes });
  assert.equal(subida.status, 200, `la subida de los bytes: ${subida.status} ${(await subida.text()).slice(0, 300)}`);
  return { mediaId: r.data.mediaId, bytes: bytes.length, acto };
}

// ─── El recorrido ─────────────────────────────────────────────────────────────────────────────────────────────────────

export async function simulacro({ p, d, salida }) {
  const b = nuevaBitacora();
  const hoy = hoyCivil();
  p.on('dialog', (dialogo) => void dialogo.accept());
  p.on('console', (m) => {
    if (m.type() === 'error') b.consola.push({ paso: b.actual, texto: m.text().slice(0, 300) });
  });
  // Un error de JavaScript de la página (una excepción sin atrapar): con el paso y la dirección en que pasó.
  p.on('pageerror', (e) => {
    b.errores.push({ paso: b.actual, momento: b.momento, url: p.url().replace(WEB, ''), texto: String(e.message).slice(0, 300) });
    void p.screenshot({ path: join(salida, `simulacro-${b.actual}-error-de-javascript-${b.errores.length}-1920.png`) }).catch(() => {});
  });
  b.p = p;
  b.salida = salida;
  // Lo que pide la web a la API: cada pedido (para contar cuántos hace cada pantalla) y las respuestas de error.
  const rutaGenerica = (u) => new URL(u).pathname.replace(/\/api\/v1/, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');
  p.on('request', (r) => {
    if (r.url().startsWith(API) && r.method() !== 'OPTIONS') b.pedidos.push({ t: Date.now(), paso: b.actual, ruta: rutaGenerica(r.url()) });
  });
  p.on('response', (r) => {
    if (r.url().startsWith(API) && r.status() >= 400) b.red.push({ paso: b.actual, estado: r.status(), ruta: rutaGenerica(r.url()), texto: `${r.request().method()} ${rutaGenerica(r.url())} → ${r.status()}` });
  });
  // El tema Claro, como lo deja el menú (la preferencia local), desde antes del primer dibujo.
  await p.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('be-apariencia', 'claro');
    } catch {}
  });
  await p.setViewport({ width: 1920, height: 1080 });

  /** Un paso de la demo: lo mide, lo captura y anota lo que se vio. `fn` devuelve sus observaciones (o nada). */
  const paso = async (n, nombre, fn, { clave = false, telefono = false } = {}) => {
    // BE_SIMULACRO_PAUSA_S: lo que habla el presentador entre un paso y otro (por omisión, nada), para ver la demo al ritmo
    // de una persona. No cuenta en el tiempo del paso.
    if (n !== '01' && PAUSA_ENTRE_PASOS_MS > 0) await pausa(PAUSA_ENTRE_PASOS_MS);
    b.actual = n;
    b.momento = 'el comienzo del paso';
    const t = Date.now();
    let observaciones;
    try {
      observaciones = (await fn()) ?? [];
    } catch (error) {
      b.fallo = { paso: n, nombre, s: segundos(Date.now() - t), error: String(error?.message ?? error).slice(0, 600) };
      throw error;
    }
    const s = segundos(Date.now() - t);
    let archivos = [];
    if (!telefono) {
      for (const r of await recortes(p)) b.defectos.push({ paso: n, gravedad: 'BAJA', texto: `Texto cortado o desborde a 1920: ${r}` });
      archivos = await capturas(p, salida, `simulacro-${n}-${nombre}`, { clave });
    }
    b.pasos.push({ n, nombre, s, archivos, observaciones });
    console.log(`  ${n} ${nombre}: ${conComa(s)} s`);
  };

  const fichaDe = (id) => `${WEB}/pro/advisees?id=${encodeURIComponent(id)}`;
  const area = (slug, id, vista) => `${WEB}/pro/advisees/${slug}?id=${encodeURIComponent(id)}${vista ? `&vista=${vista}` : ''}`;
  const nueva = d.nueva;
  let ultimaLecturaDeLaWeb = Date.now();

  try {
    // 01 · Entrar al Espacio profesional.
    await paso('01', 'entrar', async () => {
      await entrar(p, d.pro.correo);
      await elemento(p, '.espacio-profesional__invitar');
      await elemento(p, '#tus-asesorados .persona__abrir');
      ultimaLecturaDeLaWeb = Date.now();
      return [`Se ve a ${d.historia.nombre} en «Las personas que acompañás».`];
    });

    // 02 · Invitar a la persona nueva: una invitación por área (el diálogo invita a un área por vez).
    const codigos = {};
    await paso(
      '02',
      'invitar',
      async () => {
        const obs = [];
        await clic(p, '.espacio-profesional__invitar', 'Invitar a alguien nuevo');
        await elemento(p, 'dialog[open] select');
        for (const [i, alcance] of ['NUTRICION', 'ENTRENAMIENTO'].entries()) {
          if (i > 0) {
            await clic(p, 'dialog[open] .invitar__lista .acciones button', dominio.COPY_INVITACION.otraInvitacion);
            await elemento(p, 'dialog[open] select');
          }
          await (await elemento(p, 'dialog[open] select')).select(alcance);
          await clic(p, 'dialog[open] form button[type="submit"]');
          codigos[alcance] = await medir(b, `Crear la invitación de ${alcance}`, async () => {
            const codigo = await elemento(p, 'dialog[open] .invitar__codigo');
            await p.waitForFunction(() => document.querySelector('dialog[open] .invitar__qr svg, dialog[open] .invitar__qr canvas, dialog[open] .invitar__qr img'), { timeout: ESPERA });
            return codigo.evaluate((e) => e.textContent.trim());
          });
          if (i === 0) await capturas(p, salida, 'simulacro-02a-invitacion-nutricion');
        }
        obs.push(`Códigos: Nutrición ${codigos.NUTRICION}, Entrenamiento ${codigos.ENTRENAMIENTO}.`);
        obs.push('Para las dos áreas hacen falta dos invitaciones (y dos códigos): el diálogo invita a un área por vez («Crear otra»).');
        return obs;
      },
      { clave: true },
    );

    // 03 · [teléfono] La persona usa los dos códigos, acepta y comparte (A3, B2 de cada área, lo de otras áreas, historia).
    await paso(
      '03',
      'telefono-acepta',
      async () => {
        const token = await sesionPorApi(nueva.correo, 'APK');
        const obs = [];
        for (const alcance of ['NUTRICION', 'ENTRENAMIENTO']) {
          const r = await aceptarInvitacion(token, codigos[alcance]);
          obs.push(`${r.area}: aceptada; compartió ${[...new Set(r.compartido)].join(', ')}.`);
        }
        nueva.token = token;
        return obs;
      },
      { telefono: true },
    );

    // 04 · La web lo ve: cerrar el diálogo; la persona aparece en «Las personas que acompañás» (¿sola, al volver a la
    // pestaña o recargando?), y su ficha.
    await paso('04', 'la-web-lo-ve', async () => {
      const obs = [];
      const fila = `#tus-asesorados li.persona[data-persona="${nueva.id}"]`;
      await clic(p, 'dialog[open] .invitar__lista .acciones button', 'Listo');
      await dialogoCerrado(p);
      let como = null;
      if (await siEsta(p, fila, null, 2500)) como = 'sola, al cerrar el diálogo';
      if (!como) {
        // La vuelta a la pestaña vuelve a leer si pasaron 15 s desde la última lectura (RP-01 en el espacio).
        const falta = 15_500 - (Date.now() - ultimaLecturaDeLaWeb);
        if (falta > 0) await pausa(falta);
        await volverALaPestana(p);
        if (await medir(b, 'La persona aparece al volver a la pestaña', () => siEsta(p, fila, null, 8000))) como = 'al volver a la pestaña (sin recargar), con 15 s desde la última lectura';
      }
      if (!como) {
        await p.reload({ waitUntil: 'networkidle2' });
        await elemento(p, fila);
        como = 'recién al recargar la página';
        b.defectos.push({ paso: '04', gravedad: 'ALTA', texto: 'La persona recién aceptada no aparece en «Las personas que acompañás» ni al volver a la pestaña: hubo que recargar.' });
      }
      obs.push(`${nueva.nombre} aparece ${como}.`);
      await capturas(p, salida, 'simulacro-04a-lista-con-la-nueva');
      await clic(p, `${fila} a.persona__abrir`);
      await esperarCamino(p, '/pro/advisees');
      await medir(b, 'La ficha de la persona nueva', async () => {
        await p.waitForFunction((n) => document.querySelector('#titulo-asesorado')?.textContent?.includes(n), { timeout: ESPERA }, nueva.nombre);
        await p.waitForNetworkIdle({ idleTime: 400, timeout: ESPERA }).catch(() => {});
      });
      await elemento(p, 'section.area a.area__titulo-enlace');
      const areas = await p.$$eval('section.area h2', (es) => es.map((e) => e.textContent.trim()));
      obs.push(`La ficha muestra las tarjetas: ${areas.join(', ')}.`);
      return obs;
    }, { clave: true });

    // 05 · Nutrición: evaluación mínima, objetivo y un plan con UNA comida (Almuerzo) con TRES opciones → activar.
    await paso('05', 'nutricion-plan', async () => {
      const obs = [];
      const accion = await siEsta(p, '[data-accion-de-la-ficha="empezar"]');
      const textoDeLaAccion = accion ? await accion.evaluate((e) => e.textContent.trim()) : null;
      if (accion) await accion.click();
      await p.waitForFunction(() => /\/pro\/advisees\/(nutrition|training)/.test(location.pathname), { timeout: ESPERA }).catch(() => {});
      if (!p.url().includes('/pro/advisees/nutrition')) {
        obs.push(`La acción de la ficha («${textoDeLaAccion ?? 'ninguna'}») no lleva a Nutrición: se fue a Nutrición · Plan por la dirección.`);
        await p.goto(area('nutrition', nueva.id, 'plan'), { waitUntil: 'networkidle2' });
      } else obs.push(`Desde la ficha: «${textoDeLaAccion}».`);
      await elemento(p, '[data-primer-plan]');
      // La evaluación: un dato del cálculo alcanza (el sexo, que no viene de ningún lado).
      await elemento(p, 'form[data-evaluacion-inicial] [data-lo-que-conto]');
      await hidratado(p, '[data-cambiar-dato="sexo"]');
      await clic(p, '[data-cambiar-dato="sexo"]');
      await p.select('[data-dato-del-calculo="sexo"] select', 'FEMALE');
      await clic(p, '[data-listo-dato="sexo"]');
      await elemento(p, '[data-dato-del-calculo="sexo"][data-origen="CARGADO_POR_VOS"]', 'Femenino');
      await elemento(p, 'form[data-evaluacion-inicial][data-lecturas="listas"]');
      await capturas(p, salida, 'simulacro-05a-evaluacion');
      await clic(p, 'form[data-evaluacion-inicial] button[type="submit"]', 'Registrar la evaluación');
      // El objetivo.
      await medir(b, 'Registrar la evaluación → el objetivo abierto', async () => {
        await hidratado(p, '#objetivo-kcal');
        await p.waitForFunction(() => document.querySelector('#objetivo-evaluacion')?.value !== '', { timeout: ESPERA });
      });
      // Los macros suman las kcal (130 × 4 + 260 × 4 + 60 × 9 = 2100): si no, el Resumen avisa que no coinciden.
      // A velocidad de persona (60 ms por tecla), y comprobando que quedó lo escrito.
      b.momento = 'escribir el objetivo de Nutrición';
      await escribirSeguro(p, b, '#objetivo-kcal', '2100', { delay: 60 });
      await escribirSeguro(p, b, '#objetivo-proteina', '130', { delay: 60 });
      await escribirSeguro(p, b, '#objetivo-carbohidratos', '260', { delay: 60 });
      await escribirSeguro(p, b, '#objetivo-grasas', '60', { delay: 60 });
      b.momento = 'escribir el fundamento del objetivo de Nutrición';
      // Sin pausa entre teclas a propósito: así aparecía el error #185 (el receptor de citas se anotaba con cada letra).
      await escribirSeguro(p, b, '#objetivo-fundamento', 'Objetivo inicial: sostener el peso y ordenar el almuerzo.');
      await capturas(p, salida, 'simulacro-05b-objetivo');
      await clic(p, 'form button[type="submit"]', 'Guardar nueva versión');
      // El plan, en blanco, con el Almuerzo.
      await medir(b, 'Guardar el objetivo → «Crear nuevo plan»', () => elemento(p, '[data-crear-version]', 'Crear nuevo plan'));
      await clic(p, '[data-crear-version]', 'Crear nuevo plan');
      await medir(b, 'Crear nuevo plan → el editor', () => elemento(p, '.editor-del-plan'));
      b.momento = 'agregar la comida Almuerzo';
      await hidratado(p, '#agregar-comida');
      await clic(p, '#agregar-comida', 'Agregar comida');
      await clic(p, '.menu-de-acciones[data-abierto] .menu-de-acciones__accion', 'Una comida vacía');
      await p.waitForFunction(() => document.activeElement instanceof HTMLInputElement, { timeout: ESPERA });
      await p.keyboard.type('Almuerzo');
      await p.keyboard.press('Enter');
      await abrirComida(p, 1);
      // Tres opciones, cada una con un alimento del catálogo de BE.
      const elegidos = [];
      const ALIMENTOS = [
        // «arroz» solo propone primero «Arroz con leche listo para consumir»: el presentador tiene que escribir «arroz blanco».
        { nombre: 'Arroz', buscar: ['arroz blanco', 'arroz'], gramos: '150' },
        { nombre: 'Pollo', buscar: ['pollo'], gramos: '150' },
        { nombre: 'Lentejas', buscar: ['lentejas', 'papa', 'fideos'], gramos: '200' },
      ];
      for (const [k, a] of ALIMENTOS.entries()) {
        b.momento = `armar la opción ${k + 1} del Almuerzo`;
        const opcion = `.comida-del-editor[data-comida="1"] .opcion-del-editor[data-opcion="${k + 1}"]`;
        if (k > 0) {
          await clic(p, '.comida-del-editor[data-comida="1"] [data-opcion-de-alimentos]');
          await elemento(p, opcion);
          // Nace con el nombre «Opción N» y el campo abierto: se escribe el de la opción.
          await p.waitForFunction(() => document.activeElement instanceof HTMLInputElement, { timeout: ESPERA });
          await p.keyboard.down('Control');
          await p.keyboard.press('KeyA');
          await p.keyboard.up('Control');
          await p.keyboard.type(a.nombre);
          await p.keyboard.press('Enter');
        }
        await clic(p, `${opcion} [data-agregar-item]`);
        let encontrado = null;
        for (const termino of a.buscar) {
          const buscador = await elemento(p, '.cuadro-de-la-opcion [role="combobox"]');
          await buscador.click({ clickCount: 3 });
          await p.keyboard.press('Backspace');
          await buscador.type(termino);
          if (await siEsta(p, '.cuadro-de-la-opcion [role="gridcell"][aria-selected="true"]', null, 6000)) {
            encontrado = termino;
            break;
          }
        }
        assert.ok(encontrado, `el catálogo de BE no encontró ninguno de: ${a.buscar.join(', ')}`);
        const nombre = await p.$eval('.cuadro-de-la-opcion [role="gridcell"][aria-selected="true"]', (e) => e.innerText.split('\n')[0].trim());
        elegidos.push(`opción ${k + 1}: «${nombre.slice(0, 60)}» (buscando «${encontrado}»)`);
        await p.keyboard.press('Enter');
        const cantidad = await elemento(p, '#cuadro-item-0-cantidad');
        await cantidad.type(a.gramos);
        const estados = await p.$$eval('#cuadro-item-0-preparacion option', (os) => os.map((o) => o.value).filter(Boolean));
        if (estados.length) await p.select('#cuadro-item-0-preparacion', estados.includes('COOKED') ? 'COOKED' : estados[0]);
        if (k === 2) await capturas(p, salida, 'simulacro-05c-cuadro-de-la-opcion');
        await clic(p, '.cuadro-de-la-opcion [data-principal-del-cuadro]', 'Guardar la opción');
        await p.waitForFunction(() => !document.querySelector('.cuadro-de-la-opcion [role="combobox"]'), { timeout: ESPERA });
        if (k === 0) {
          // La primera nace «Opción 1»: se le pone el nombre, como a las otras.
          await clic(p, `${opcion} .opcion-del-editor__del-nombre button`, 'Cambiar el nombre');
          await p.waitForFunction(() => document.activeElement instanceof HTMLInputElement, { timeout: ESPERA });
          await p.keyboard.down('Control');
          await p.keyboard.press('KeyA');
          await p.keyboard.up('Control');
          await p.keyboard.type(a.nombre);
          await p.keyboard.press('Enter');
        }
      }
      obs.push(`Almuerzo: ${elegidos.join('; ')}.`);
      await medir(b, 'El autoguardado del borrador («Guardado a las…»; espera 4 s sin cambios, por diseño)', () => esperarGuardado(p));
      await capturas(p, salida, 'simulacro-05d-editor-con-tres-opciones', { clave: true });
      // Revisar y activar, sin fecha de revisión.
      b.momento = 'abrir «Revisar y activar» de Nutrición';
      await clic(p, '[data-revisar-y-activar]');
      await elemento(p, 'dialog[open] [data-antes-de-activar]');
      await clic(p, 'dialog[open] .cuando-la-revisas input[value="sin-fecha"]');
      await medir(b, 'Antes de activar Nutrición: el principal se enciende', () =>
        p.waitForFunction(() => [...document.querySelectorAll('dialog[open] button.boton--primario')].some((x) => x.textContent.includes('Activar la versión 1') && !x.disabled), { timeout: ESPERA }),
      );
      await capturas(p, salida, 'simulacro-05e-antes-de-activar');
      await clic(p, 'dialog[open] button.boton--primario', 'Activar la versión 1');
      await medir(b, 'Activar Nutrición → el plan activo', () => elemento(p, '.plan__activo'));
      return obs;
    }, { clave: true });

    // 06 · Entrenamiento: evaluación y objetivo mínimos, el plan desde una Plantilla de BE (la más corta) → activar.
    let finDelPaso06 = Date.now();
    await paso('06', 'entrenamiento-plan', async () => {
      const obs = [];
      // Como el presentador: de vuelta a la ficha y a Entrenamiento desde su área.
      await clic(p, '.marco-del-area__volver');
      await esperarCamino(p, '/pro/advisees');
      // «Empezar el plan» en la tarjeta de Entrenamiento de la ficha.
      await elemento(p, 'section.area h2', 'Entrenamiento');
      const empezar = await p.evaluateHandle(() => [...document.querySelectorAll('section.area')].find((s) => s.querySelector('h2')?.textContent.includes('Entrenamiento'))?.querySelector('a.boton, button.boton') ?? null);
      const textoDeEmpezar = empezar.asElement() ? await empezar.evaluate((e) => e.textContent.trim()) : null;
      if (empezar.asElement()) {
        obs.push(`Desde la tarjeta de Entrenamiento de la ficha: «${textoDeEmpezar}».`);
        await empezar.asElement().click();
      } else {
        const enlace = await siEsta(p, 'section.area a.area__titulo-enlace', 'Entrenamiento');
        if (enlace) await enlace.click();
        else {
          obs.push('No encontré cómo entrar a Entrenamiento desde la ficha: fui por la dirección.');
          await p.goto(area('training', nueva.id, 'plan'), { waitUntil: 'networkidle2' });
        }
      }
      await esperarCamino(p, '/pro/advisees/training');
      if (!(await siEsta(p, '[data-primer-plan]', null, 8000))) {
        obs.push('Entrenamiento abrió sin «Empezar el plan» a la vista: fui a la pestaña Plan.');
        await clic(p, '.marco-de-la-ficha__vistas a', 'Plan');
        await elemento(p, '[data-primer-plan]');
      }
      // La evaluación mínima: un dato.
      await clic(p, '[data-paso-evaluacion]');
      await escribirSeguro(p, b, '#trn-dato-0-concepto', 'Días por semana');
      await escribirSeguro(p, b, '#trn-dato-0-valor', '3');
      await clic(p, 'form[data-evaluacion-de-entrenamiento] button[type="submit"]');
      // El objetivo se abre solo (como en Nutrición) o con «Definir el objetivo».
      const siguiente = await medir(b, 'Registrar la evaluación de Entrenamiento → el objetivo', () => elemento(p, '#trn-objetivo-enunciado, [data-paso-objetivo]'));
      if (await siguiente.evaluate((e) => e.matches('[data-paso-objetivo]'))) await clic(p, '[data-paso-objetivo]');
      await hidratado(p, '#trn-objetivo-enunciado');
      await p.waitForFunction(() => document.querySelector('#trn-objetivo-evaluacion')?.value, { timeout: ESPERA });
      await escribirSeguro(p, b, '#trn-objetivo-enunciado', 'Fuerza general, tres días por semana.');
      await escribirSeguro(p, b, '#trn-objetivo-fundamento', 'Empieza a entrenar: cuerpo completo, tres días.');
      await capturas(p, salida, 'simulacro-06a-objetivo-de-entrenamiento');
      await clic(p, 'form:has(#trn-objetivo-enunciado) button[type="submit"]');
      const despues = await medir(b, 'Guardar el objetivo de Entrenamiento → el paso del plan', () => elemento(p, '[data-empezar-desde-plantilla], [data-asistente]'));
      if (!(await despues.evaluate((e) => e.matches('[data-empezar-desde-plantilla]')))) {
        // «Empezar el plan» de la tarjeta lleva al asistente de 7 pasos: su «Desde una plantilla» ofrece solo las propias
        // («Una de tus plantillas de plan»); las Plantillas de BE están en «Empezar desde una plantilla», fuera del asistente.
        await capturas(p, salida, 'simulacro-06a2-asistente-punto-de-partida');
        const opciones = await p.evaluate(() => document.querySelector('[data-asistente]')?.innerText.replace(/\s+/g, ' ').slice(0, 300) ?? '');
        obs.push(`Después del objetivo se abrió el asistente de 7 pasos («${opciones.slice(0, 160)}…»). Para llegar a las Plantillas de BE hubo que tocar «Salir del asistente».`);
        b.defectos.push({ paso: '06', gravedad: 'MEDIA', texto: '«Empezar el plan» de la tarjeta de Entrenamiento abre el asistente de 7 pasos, y su «Desde una plantilla» ofrece solo las plantillas propias («Una de tus plantillas de plan»): las Plantillas de BE no están en ese camino. Hay que «Salir del asistente» y usar «Empezar desde una plantilla» › «Plantillas de BE».' });
        await clic(p, '[data-asistente] a, [data-asistente] button', 'Salir del asistente');
        await medir(b, '«Salir del asistente» → «Empezar desde una plantilla»', () => elemento(p, '[data-empezar-desde-plantilla]'));
      }
      // La Plantilla de BE más corta: «Cuerpo completo · 3 días».
      await clic(p, '[data-empezar-desde-plantilla]');
      await dialogoAbierto(p, 'Empezar desde una plantilla');
      await clic(p, 'dialog[open] [data-origen-de-be]');
      await clic(p, 'dialog[open] [data-plantilla-de-be="BE-CUERPO-COMPLETO"]');
      await elemento(p, 'dialog[open] [data-vista-de-la-plantilla-de-be] .plantilla-de-be__fase', 'Base');
      await capturas(p, salida, 'simulacro-06b-plantillas-de-be');
      await clic(p, 'dialog[open] button.boton--primario', 'Crear el borrador desde esta plantilla');
      await dialogoCerrado(p);
      await medir(b, 'Crear el borrador desde la plantilla → el editor', () => elemento(p, '[data-revisar-y-activar]', null, 60_000));
      const aviso = await p.evaluate(() => document.querySelector('.aviso-flotante, [role="status"] .aviso, .aviso')?.innerText ?? '');
      if (aviso) obs.push(`Aviso al crear: «${aviso.replace(/\s+/g, ' ').slice(0, 220)}».`);
      await capturas(p, salida, 'simulacro-06c-editor-de-entrenamiento');
      await clic(p, '[data-revisar-y-activar]');
      await elemento(p, 'dialog[open] [data-antes-de-activar]');
      const impiden = await p.$$eval('dialog[open] [data-impiden] li', (es) => es.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
      if (impiden.length) obs.push(`«Antes de activar» lista ${impiden.length} cosa(s) que impiden: ${impiden.slice(0, 4).join(' | ')}.`);
      const sinCompletar = await p.$$eval('dialog[open] [data-sin-completar] li', (es) => es.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
      if (sinCompletar.length) obs.push(`Sin completar (no bloquea): ${sinCompletar.slice(0, 4).join(' | ')}.`);
      await clic(p, 'dialog[open] .cuando-la-revisas input[value="sin-fecha"]');
      await medir(b, 'Antes de activar Entrenamiento: el principal se enciende', () =>
        p.waitForFunction(() => [...document.querySelectorAll('dialog[open] button.boton--primario')].some((x) => x.textContent.includes('Activar la versión 1') && !x.disabled), { timeout: ESPERA }),
      );
      await capturas(p, salida, 'simulacro-06d-antes-de-activar');
      await clic(p, 'dialog[open] button.boton--primario', 'Activar la versión 1');
      await medir(b, 'Activar Entrenamiento → el plan activo', async () => {
        await dialogoCerrado(p);
        await p.waitForFunction(() => document.querySelector('.plan[data-version="activa"]') || document.body.innerText.includes('Ver lo que recibe'), { timeout: ESPERA });
      });
      finDelPaso06 = Date.now();
      return obs;
    }, { clave: true });

    // 07 · [teléfono] El almuerzo con la opción 1 (anteayer) y con la 2 (ayer), una comida diferente con foto (hoy) y la
    // sesión de hoy con sus series.
    const telefono = {};
    await paso(
      '07',
      'telefono-registra',
      async () => {
        const obs = [];
        const token = nueva.token;
        const opciones = (await pedir('GET', '/me/nutrition/today/options', { token, superficie: 'APK' })).data;
        const almuerzo = opciones.meals.find((m) => m.label === 'Almuerzo') ?? opciones.meals[0];
        assert.equal(almuerzo.options.length, 3, 'el almuerzo tiene las tres opciones del plan');
        const base = { activePlanId: opciones.plan.planId, dayTypeId: opciones.selectedDayTypeId, mealId: almuerzo.mealId };
        const conOpcion = (o, fecha) =>
          pedir('POST', '/me/nutrition/meal-records', { token, superficie: 'APK', cuerpo: { kind: 'PLAN_OPTION', ...base, optionId: o.optionId, occurredAt: instante(fecha, '13:00').toISOString(), consumption: { status: 'PLAN_PORTIONS' }, observation: null } });
        await conOpcion(almuerzo.options[0], diaMas(hoy, -2));
        await conOpcion(almuerzo.options[1], diaMas(hoy, -1));
        obs.push(`Almuerzo: anteayer «${almuerzo.options[0].label}» y ayer «${almuerzo.options[1].label}» (la misma comida dos veces el mismo día responde 409).`);
        const foto = await subirFoto(token);
        const diferente = (
          await pedir('POST', '/me/nutrition/meal-records', {
            token,
            superficie: 'APK',
            cuerpo: { kind: 'DIFFERENT', ...base, occurredAt: new Date(Date.now() - 2 * 60_000).toISOString(), description: 'Tarta de verdura en el trabajo', approximateQuantity: 'Dos porciones', mediaIds: [foto.mediaId] },
          })
        ).data;
        telefono.diferente = diferente.recordId;
        obs.push(`Comida diferente hoy con una foto JPEG de ${foto.bytes} bytes; el acto EVIDENCIA_VISUAL: ${foto.acto}.`);
        // La sesión de hoy: la primera ocurrencia, con las series de los dos primeros ejercicios.
        const hoyDeEntrenamiento = (await pedir('GET', '/me/training/today', { token, superficie: 'APK' })).data;
        const ocurrencia = hoyDeEntrenamiento.occurrences[0];
        assert.ok(ocurrencia, 'hay una sesión para hoy');
        const sesionDeHoy = (await pedir('GET', `/training/occurrences/${ocurrencia.occurrenceId}/session`, { token, superficie: 'APK' })).data;
        const borrador = (await pedir('PUT', `/training/occurrences/${ocurrencia.occurrenceId}/execution-draft`, { token, superficie: 'APK', cuerpo: {}, clave: false })).data;
        // Todos los ejercicios de la sesión, cada serie con 40 kg y las repeticiones de su objetivo (API-SER-02).
        const ejercicios = sesionDeHoy.session.prescriptions.map((x) => ({
          prescriptionId: x.prescriptionId,
          performedExerciseVersionId: x.exerciseVersionId,
          sets: x.sets.map((s) => ({ setIndex: s.setIndex, load: { value: 40, unit: 'kg' }, completedRepetitions: s.target.repetitions?.value ?? s.target.repetitions?.max ?? 10, rir: 2, perceivedExertion: null })),
        }));
        const guardado = (
          await pedir('PATCH', `/training/execution-drafts/${borrador.draftId}`, {
            token,
            superficie: 'APK',
            cuerpo: { expectedVersion: borrador.version, changes: { granularity: 'SET', sessionCondition: 'COMPLETED', exercises: ejercicios } },
          })
        ).data;
        const ejecucion = (await pedir('POST', `/training/execution-drafts/${borrador.draftId}/confirm`, { token, superficie: 'APK', cuerpo: { expectedVersion: guardado.version } })).data;
        telefono.sesion = { nombre: sesionDeHoy.session.label, ejecucion: ejecucion.executionId };
        obs.push(`Sesión de hoy «${telefono.sesion.nombre}»: ${ejercicios.length} ejercicios, ${ejercicios.reduce((n, x) => n + x.sets.length, 0)} series con 40 kg.`);
        return obs;
      },
      { telefono: true },
    );

    // 08 · La web: «Hay datos nuevos · Ver» y Nutrición › Registros › la comida diferente, con su foto y «sin calcular».
    await paso('08', 'registros-y-foto', async () => {
      const obs = [];
      // Seguimos en Entrenamiento · Plan, recién activado: la vuelta a la pestaña (15 s desde la última lectura).
      const falta = 15_500 - (Date.now() - finDelPaso06);
      if (falta > 0) await pausa(falta);
      await volverALaPestana(p);
      const aviso = await medir(b, '«Hay datos nuevos» al volver a la pestaña', () => siEsta(p, '[data-datos-nuevos]', null, 10_000));
      if (aviso) {
        await capturas(p, salida, 'simulacro-08a-hay-datos-nuevos');
        await clic(p, '[data-datos-nuevos] button', 'Ver');
        obs.push('«Hay datos nuevos · Ver» apareció en Entrenamiento al volver a la pestaña.');
      } else {
        obs.push('«Hay datos nuevos» NO apareció en Entrenamiento al volver a la pestaña (10 s).');
        b.defectos.push({ paso: '08', gravedad: 'MEDIA', texto: 'Después de registrar desde el teléfono, «Hay datos nuevos · Ver» no apareció al volver a la pestaña de Entrenamiento.' });
      }
      // A Nutrición › Registros, como el presentador: la ficha y la tarjeta de Nutrición.
      await clic(p, '.marco-del-area__volver');
      await esperarCamino(p, '/pro/advisees');
      const enlace = await siEsta(p, 'section.area a.area__titulo-enlace', 'Nutrición');
      if (enlace) await enlace.click();
      else {
        obs.push('No encontré un enlace a Nutrición en su tarjeta de la ficha: fui por la dirección.');
        await p.goto(area('nutrition', nueva.id), { waitUntil: 'networkidle2' });
      }
      await esperarCamino(p, '/pro/advisees/nutrition');
      await clic(p, '.marco-de-la-ficha__vistas a', 'Registros');
      const dia = `section.dia-de-registros[data-fecha="${hoy}"]`;
      await medir(b, 'Nutrición › Registros: el día de hoy', () => p.waitForSelector(dia, { timeout: ESPERA }));
      if (!(await p.$(`${dia}[data-abierto]`))) await clic(p, `${dia} .dia-de-registros__resumen`);
      await capturas(p, salida, 'simulacro-08b-registros');
      await p.waitForSelector(`[data-registro="${telefono.diferente}"]`, { timeout: ESPERA });
      await clic(p, `[data-registro="${telefono.diferente}"]`);
      const foto = await medir(b, 'La foto de la comida diferente, cargada (naturalWidth > 0)', async () => {
        await esperarTexto(p, dominio.COPY_REGISTRO_PARA_EL_PROFESIONAL.fotos);
        const h = await p.waitForFunction(() => [...document.querySelectorAll('.fotos-del-registro img')].find((i) => i.complete && i.naturalWidth > 0) ?? null, { timeout: ESPERA, polling: 100 });
        return h.asElement().evaluate((i) => ({ ancho: i.naturalWidth, alto: i.naturalHeight }));
      });
      await p.evaluate(() => document.querySelector('.fotos-del-registro')?.scrollIntoView({ block: 'center' }));
      const sinCalcular = await p.evaluate((t) => document.body.innerText.includes(t), dominio.COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular);
      assert.ok(sinCalcular, `el detalle dice «${dominio.COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}»`);
      obs.push(`La foto se ve (${foto.ancho}×${foto.alto}) y los macros dicen «${dominio.COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}».`);
      return obs;
    }, { clave: true });

    // 09 · La sesión registrada, en Entrenamiento.
    await paso('09', 'sesion-registrada', async () => {
      const obs = [];
      await clic(p, '.marco-del-area__volver');
      await esperarCamino(p, '/pro/advisees');
      const enlace = await siEsta(p, 'section.area a.area__titulo-enlace', 'Entrenamiento');
      if (enlace) await enlace.click();
      else await p.goto(area('training', nueva.id), { waitUntil: 'networkidle2' });
      await esperarCamino(p, '/pro/advisees/training');
      await clic(p, '.marco-de-la-ficha__vistas a', dominio.COPY_ENTRENAMIENTO?.ejecuciones ?? 'Sesiones');
      await medir(b, 'Entrenamiento: la sesión registrada en la lista', () => esperarTexto(p, telefono.sesion.nombre));
      obs.push(`La sesión «${telefono.sesion.nombre}» está en la lista.`);
      // «La agenda, semana por semana» en el Resumen (2026-12-03): la sesión de hoy cuenta en la semana en curso.
      await clic(p, '.marco-de-la-ficha__vistas a', 'Resumen');
      await medir(b, 'Resumen de Entrenamiento: la agenda semana por semana', () => elemento(p, '[data-pieza="la-agenda"] svg.ra-grafico'));
      const tabla = await p.$eval('[data-pieza="la-agenda"] svg.ra-grafico', (e) => e.getAttribute('aria-label'));
      obs.push(`La agenda: «${tabla}».`);
      await p.$eval('[data-pieza="la-agenda"]', (e) => e.scrollIntoView({ block: 'center' }));
      await capturas(p, salida, 'simulacro-09b-resumen-de-entrenamiento', { clave: true });
      return obs;
    }, { clave: true });

    // 10 · La persona CON HISTORIA: ficha › Resumen de Nutrición (pendientes, última revisión, 7 días, la semana) › Revisiones.
    await paso('10', 'historia-resumen', async () => {
      const obs = [];
      const h = d.historia;
      await clic(p, '.marco-del-area__volver');
      await esperarCamino(p, '/pro/advisees');
      // Al espacio (el menú de arriba) y a su ficha, desde la lista.
      await clic(p, 'a[href="/pro"]', 'Espacio profesional');
      await esperarCamino(p, '/pro');
      await clic(p, `#tus-asesorados li.persona[data-persona="${h.id}"] a.persona__abrir`);
      await medir(b, 'La ficha de la persona con historia', async () => {
        await p.waitForFunction((n) => document.querySelector('#titulo-asesorado')?.textContent?.includes(n), { timeout: ESPERA }, h.nombre);
        await p.waitForNetworkIdle({ idleTime: 400, timeout: ESPERA }).catch(() => {});
      });
      await capturas(p, salida, 'simulacro-10a-ficha-con-historia', { clave: true });
      const enlace = await siEsta(p, 'section.area a.area__titulo-enlace', 'Nutrición');
      if (enlace) await enlace.click();
      else await p.goto(area('nutrition', h.id, 'resumen'), { waitUntil: 'networkidle2' });
      await esperarCamino(p, '/pro/advisees/nutrition');
      await medir(b, 'Resumen de Nutrición: las piezas leídas', async () => {
        await p.waitForFunction(() => /la última fue el/.test(document.querySelector('[data-pendientes-del-area="NUTRICION"]')?.innerText ?? ''), { timeout: ESPERA, polling: 100 });
        await p.waitForFunction(() => document.querySelectorAll('[data-pieza="ciclo-del-area"] .ra-cifra').length === 5, { timeout: ESPERA, polling: 100 });
      });
      const cifras = await p.$eval('[data-pieza="ciclo-del-area"] .ra-cifras', (e) => e.innerText.replace(/\s+/g, ' '));
      const ultima = await p.$eval('[data-pendientes-del-area="NUTRICION"]', (e) => e.innerText.replace(/\s+/g, ' '));
      obs.push(`Las cifras del ciclo: «${cifras.slice(0, 160)}»; lo pendiente: «${ultima.slice(0, 120)}».`);
      const pendientes = await p.evaluate(() => document.querySelector('.resumen-del-area > :first-child')?.innerText.replace(/\s+/g, ' ').slice(0, 200) ?? '');
      obs.push(`Arriba del Resumen: «${pendientes}».`);
      await capturas(p, salida, 'simulacro-10b-resumen-de-nutricion', { clave: true });
      await clic(p, '.marco-de-la-ficha__vistas a', 'Revisiones');
      await medir(b, 'Revisiones: la lista con la revisión anterior', () => elemento(p, `[data-revision="${h.nutricion.reviewId}"]`));
      // El gráfico del período de esa revisión, a pedido.
      const revision = `[data-revision="${h.nutricion.reviewId}"]`;
      if (!(await p.$eval(`${revision} details`, (e) => e.open))) await clic(p, `${revision} summary`);
      await clic(p, `${revision} [data-grafico-del-periodo] button`, 'Ver el gráfico del período');
      await medir(b, 'Revisiones: el gráfico del período', () => elemento(p, `${revision} [data-grafico-del-periodo="abierto"] svg`));
      await p.waitForNetworkIdle({ idleTime: 400, timeout: ESPERA }).catch(() => {});
      await p.$eval(`${revision} [data-grafico-del-periodo]`, (e) => e.scrollIntoView({ block: 'start' }));
      await capturas(p, salida, 'simulacro-10c-grafico-del-periodo', { clave: true });
      await clic(p, `${revision} [data-grafico-del-periodo] button`, 'Ocultar el gráfico del período');
      return obs;
    }, { clave: true });

    // 11 · «Preparar la revisión» › lo mínimo › registrar › aplicar › la ficha la muestra.
    await paso('11', 'revisar-y-decidir', async () => {
      const obs = [];
      const h = d.historia;
      const preparar = await siEsta(p, '.revisiones__encabezado button.boton--primario');
      if (preparar) {
        obs.push(`Desde Revisiones: «${await preparar.evaluate((e) => e.textContent.trim())}».`);
        await preparar.click();
      } else {
        obs.push('No había un botón para preparar la revisión en Revisiones: fui desde la acción de la ficha.');
        await p.goto(fichaDe(h.id), { waitUntil: 'networkidle2' });
        await clic(p, '[data-accion-de-la-ficha="revisar"]');
      }
      await medir(b, 'Preparar la revisión → el formulario', () => elemento(p, 'form.revision-nueva__formulario'));
      // BE prepara el período «desde tu última revisión hasta hoy». La de la preparación se registró hoy (la API no deja
      // fechar una revisión en el pasado), así que el período sería solo hoy: se pide el de las dos últimas semanas, el que
      // BE prepararía si la anterior fuera de hace dos semanas, como en la cuenta de la demo.
      const u = new URL(p.url());
      if (u.searchParams.get('desde') === hoy) {
        u.searchParams.set('desde', diaMas(hoy, -14));
        obs.push(`El período preparado era solo hoy (la revisión anterior se registró hoy en la preparación): se usó del ${diaMas(hoy, -14)} a hoy.`);
        await p.goto(u.toString(), { waitUntil: 'networkidle2' });
      }
      await medir(b, 'El formulario con las comidas del período', () => p.waitForFunction(() => document.querySelectorAll('#revision-evidencia input[type="checkbox"]').length > 0, { timeout: ESPERA }));
      const periodo = await p.evaluate(() => document.querySelector('.revision-nueva')?.innerText.split('\n').slice(0, 4).join(' · ') ?? '');
      obs.push(`Cabecera: «${periodo.replace(/\s+/g, ' ').slice(0, 200)}».`);
      // Lo mínimo: marcar lo del período, la interpretación, «Mantener», el fundamento, la próxima acción y la fecha.
      const grupo = await siEsta(p, '#revision-evidencia .evidencia__cabecera input[type="checkbox"]', null, 2000);
      if (grupo) await grupo.click();
      else await clic(p, '#revision-evidencia .evidencia__dias input[type="checkbox"]');
      await p.type('#revision-interpretacion', 'Sostiene el desayuno y alterna las dos opciones del almuerzo; dos comidas diferentes en el mes.');
      await clic(p, '#revision-resultado input[value="MAINTAIN"]');
      await p.type('#revision-fundamento', 'El plan se sostiene: no hace falta cambiarlo.');
      await p.type('#revision-accion', 'Seguir con el plan; ver de nuevo en cuatro semanas.');
      // «¿Cuándo la revisás?»: en 4 semanas. Se lleva al centro antes de tocar: la barra fija de abajo lo tapa.
      await elemento(p, '#revision-proxima input[type="radio"]');
      const opciones = await p.$$eval('#revision-proxima input[type="radio"]', (es) => es.map((e) => e.value));
      const cuando = `#revision-proxima input[value="${opciones.find((v) => v === 'en-4') ?? opciones[0]}"]`;
      await p.$eval(cuando, (e) => e.scrollIntoView({ block: 'center' }));
      await pausa(200);
      await clic(p, cuando);
      await p.waitForFunction((s) => document.querySelector(s)?.checked, { timeout: ESPERA }, cuando);
      await capturas(p, salida, 'simulacro-11a-revision-completa', { clave: true });
      await clic(p, 'form.revision-nueva__formulario .barra-de-revision button[type="submit"]');
      await medir(b, 'Registrar la revisión → de vuelta en la lista', () =>
        p.waitForFunction((anterior) => [...document.querySelectorAll('[data-revision]')].some((e) => e.dataset.revision !== anterior), { timeout: ESPERA, polling: 100 }, h.nutricion.reviewId),
      );
      const nuevaRevision = await p.evaluate((anterior) => [...document.querySelectorAll('[data-revision]')].find((e) => e.dataset.revision !== anterior)?.dataset.revision, h.nutricion.reviewId);
      // Aplicar la decisión, desde la revisión recién registrada.
      const aplicar = await siEsta(p, `[data-revision="${nuevaRevision}"] button.boton--primario`);
      if (aplicar) {
        obs.push(`Aplicar: «${await aplicar.evaluate((e) => e.textContent.trim())}».`);
        await aplicar.click();
        await medir(b, 'Aplicar la revisión → «Aplicada»', () => elemento(p, `[data-revision="${nuevaRevision}"] .insignia--si`, 'Aplicada'));
      } else obs.push('La revisión recién registrada no ofrecía «Aplicar».');
      await capturas(p, salida, 'simulacro-11b-revision-aplicada');
      // La ficha la muestra.
      await clic(p, '.marco-del-area__volver');
      await esperarCamino(p, '/pro/advisees');
      await p.waitForFunction((n) => document.querySelector('#titulo-asesorado')?.textContent?.includes(n), { timeout: ESPERA }, h.nombre);
      await p.waitForNetworkIdle({ idleTime: 400, timeout: ESPERA }).catch(() => {});
      await elemento(p, 'section.area h2', 'Nutrición');
      const nutricion = await p.evaluate(() => [...document.querySelectorAll('section.area')].find((s) => s.querySelector('h2')?.textContent.includes('Nutrición'))?.innerText.replace(/\s+/g, ' ') ?? '');
      obs.push(`La tarjeta de Nutrición de la ficha dice: «${nutricion.slice(0, 240)}».`);
      return obs;
    }, { clave: true });
  } finally {
    escribirInforme(salida, b);
  }
}

/** El informe: la tabla de los pasos y lo notado en el camino, para decidir qué arreglar antes del viernes. */
function escribirInforme(salida, b) {
  const lineas = [
    '# Simulacro de la demo del 4/12: informe del recorrido automático',
    '',
    `Corrida del ${new Date().toLocaleString('es-AR', { timeZone: ZONA, hour12: false })}. Web a 1920×1080 (y 1440×900), tema Claro (los pasos clave también en Azul noche). Lo del teléfono va por la API con superficie APK.`,
    '',
    'Los segundos son de reloj, desde la primera acción del paso hasta que la pantalla está lista; incluyen lo que tarda el navegador automático en escribir y tocar (una persona tarda más en escribir, no menos en esperar).',
    '',
    '| Paso | Segundos | Captura | Observaciones |',
    '|---|---:|---|---|',
    ...b.pasos.map((x) => `| ${x.n} ${x.nombre} | ${conComa(x.s)} | ${x.archivos[0] ?? '— (teléfono, por API)'} | ${x.observaciones.join(' ').replace(/\|/g, '/')} |`),
    ...(b.fallo ? [`| ${b.fallo.paso} ${b.fallo.nombre} | ${conComa(b.fallo.s)} | (falló) | **El paso falló:** ${b.fallo.error.replace(/\|/g, '/').replace(/\n/g, ' ')} |`] : []),
    '',
    '## Esperas después de una acción',
    '',
    '| Paso | Espera | Segundos |',
    '|---|---|---:|',
    ...b.esperas.map((e) => `| ${e.paso} | ${e.que}${e.conLimite ? ' (con el minuto de espera por el 429)' : ''} | ${conComa(e.s)}${e.s > UMBRAL_DE_ESPERA_S ? ' ⚠' : ''} |`),
    '',
    '## Lo que un presentador vería como defecto (detectado por el recorrido)',
    '',
  ];
  // Los 429 que no frenaron una espera (una lectura de costado, como Novedades), uno por paso.
  const limitadosPorPaso = Object.entries(Object.groupBy(b.red.filter((r) => r.estado === 429), (r) => r.paso));
  const defectos = [
    ...b.errores.map((e) => ({ paso: e.paso, gravedad: 'ALTA', texto: `Error de JavaScript en la página (${e.url}; después de «${e.momento}»): ${e.texto}` })),
    ...b.defectos,
    ...limitadosPorPaso
      .filter(([paso]) => !b.defectos.some((x) => x.paso === paso && x.texto.includes('429')))
      .map(([paso, rs]) => ({ paso, gravedad: 'ALTA', texto: `${rs.length} lecturas respondieron 429 «Hubo muchas consultas seguidas» (${[...new Set(rs.map((x) => x.ruta))].slice(0, 4).join(', ')}).` })),
    ...b.esperas.filter((e) => e.s > UMBRAL_DE_ESPERA_S && !e.conLimite && !e.que.includes('por diseño')).map((e) => ({ paso: e.paso, gravedad: e.s > 6 ? 'ALTA' : 'MEDIA', texto: `Espera de ${conComa(e.s)} s: ${e.que}.` })),
    // «Failed to load resource» repite una respuesta de error de la API, que va abajo con su ruta.
    ...b.consola.filter((c) => !/Failed to load resource/.test(c.texto)).map((c) => ({ paso: c.paso, gravedad: 'MEDIA', texto: `Error en la consola del navegador: ${c.texto}` })),
    ...b.red.filter((r) => r.estado !== 429).map((r) => ({ paso: r.paso, gravedad: 'BAJA', texto: `Respuesta de error de la API durante el paso (no se ve en pantalla; queda en la consola): ${r.texto}` })),
  ];
  lineas.push(...(defectos.length ? defectos.map((x) => `- **${x.gravedad}** · paso ${x.paso}: ${x.texto}`) : ['- Nada detectado automáticamente.']));

  // Cuántas consultas hace la web: por paso y el pico en un minuto (el límite de consultas protegidas es 120 por minuto
  // por cuenta; no toda consulta lo consume, pero las de la ficha y las áreas, sí).
  const porPaso = Object.entries(Object.groupBy(b.pedidos, (x) => x.paso))
    .sort(([a], [z]) => a.localeCompare(z))
    .map(([paso, xs]) => `| ${paso} | ${xs.length} |`);
  let pico = 0;
  let desde = 0;
  for (let i = 0, j = 0; i < b.pedidos.length; i++) {
    while (b.pedidos[i].t - b.pedidos[j].t > 60_000) j++;
    if (i - j + 1 > pico) [pico, desde] = [i - j + 1, j];
  }
  lineas.push(
    '',
    '## Consultas de la web a la API',
    '',
    `El pico en un minuto fue de ${pico} pedidos (desde el paso ${b.pedidos[desde]?.paso ?? '—'}), a la velocidad del recorrido automático. El límite de «consultas protegidas» de la API es ${LIMITE_DE_PRODUCCION_POR_MINUTO} por minuto por cuenta en producción (RATE_LIMIT_CONSULTA_PROTEGIDA_MAX): las lecturas de la ficha y de las áreas lo consumen. En el simulacro ese límite está subido (ver ENTORNO_DEL_SIMULACRO), así que un pico por encima no corta la corrida: hay que leerlo acá.`,
    ...(pico > LIMITE_DE_PRODUCCION_POR_MINUTO
      ? ['', `**A tener en cuenta:** a la velocidad del recorrido, el pico pasa los ${LIMITE_DE_PRODUCCION_POR_MINUTO} por minuto de producción. Una persona va más lento, pero si la demo se hace rápido contra el servidor real, puede aparecer «Hubo muchas consultas seguidas».`]
      : []),
    '',
    '| Paso | Pedidos |',
    '|---|---:|',
    ...porPaso,
  );
  writeFileSync(join(salida, 'informe.md'), `${lineas.join('\n')}\n`);
  const { p: _pagina, pedidos, ...resto } = b;
  writeFileSync(join(salida, 'simulacro.json'), JSON.stringify({ ...resto, pedidosPorRuta: Object.fromEntries(Object.entries(Object.groupBy(pedidos, (x) => `${x.paso} ${x.ruta}`)).map(([k, v]) => [k, v.length])) }, null, 2));
}
