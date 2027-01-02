/**
 * DL-273 · la primera hoja de una máquina (`public/abrir/maquina-primero.js`): con mala señal, el nombre y la foto no esperan a la web. Corre
 * el guion de verdad contra un BE de mentira, y compara su hoja con la de la página, que la reemplaza en el mismo lugar.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { maquinaPrimero } from '../scripts/armar-maquina-primero.mjs';

register('./cargar-pantallas.mjs', import.meta.url);

const GUION = readFileSync(new URL('../public/abrir/maquina-primero.js', import.meta.url), 'utf8');
/** La que se lee: la otra sale de esta, achicada. */
const FUENTE = readFileSync(new URL('../scripts/maquina-primero.fuente.js', import.meta.url), 'utf8');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8');
const D = await import('../../../packages/domain/dist/index.js');
const Y = await import('../src/app/abrir/maquina/ya.ts');
const { Primero } = await import('../src/app/abrir/maquina/primero.tsx');
const { Hoja } = await import('../src/app/abrir/maquina/la-maquina.tsx');
const html = (que, props) => renderToStaticMarkup(createElement(que, props));
const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const ejercicio = (n, name) => ({ exerciseId: id(n), name, muscleZones: [{ zoneId: 'cuadriceps', role: 'PRIMARY' }, { zoneId: 'gluteos', role: 'SECONDARY' }], image: { altText: `Foto ${n}`, authorship: 'BE', thumbnail: `/media/chica-${n}`, large: `/media/grande-${n}` } });
const MAQUINA = D.MaquinaPublicaSchema.parse({ code: 'K7QM2XWP', name: 'Prensa 1', spot: '12', gym: { name: 'Sede Norte' }, onFloorPlan: true, exercises: [ejercicio(1, 'Prensa de piernas'), ejercicio(2, 'Gemelos en prensa')] });
const pausa = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const entera = html(Primero, {});
const datos = Object.fromEntries([...entera.matchAll(/data-(api|codigo|zonas)="([^"]*)"/g)].map(([, k, v]) => [k, v.replaceAll('&quot;', '"')]));

/** Corre el guion sin página: lo que pide, en orden, y lo que deja. `contesta(ruta)`: el cuerpo, o `undefined` si no hay. */
async function correr(busca, contesta = () => undefined, navegador = {}) {
  const pedidos = [];
  const sacada = { veces: 0 };
  const c = vm.createContext({
    URLSearchParams, location: { search: busca }, console,
    document: { createElement: navegador.createElement, currentScript: { dataset: datos }, querySelector: (s) => (s === '[data-primero]' && !contesta.sinHoja ? { remove: () => sacada.veces++, querySelector: () => null } : null) },
    fetch: async (ruta, como) => {
      pedidos.push({ ruta, como, cuando: performance.now() });
      await pausa(5);
      const cuerpo = contesta(ruta);
      return cuerpo === undefined ? { ok: false, status: 404 } : { ok: true, json: async () => cuerpo, blob: async () => cuerpo };
    },
    FileReader: class { readAsDataURL(b) { this.result = `data:image/webp;base64,${b}`; setTimeout(() => this.onload(), 1); } },
    Error, Promise, Date, Map, JSON, String, Object, Image: navegador.Image, setTimeout,
  });
  c.window = c;
  vm.runInContext(GUION, c);
  // Por vueltas y no por tiempo: con la máquina ocupada, un rato fijo no alcanza.
  for (let i = 0; i < 50; i += 1) await pausa(2);
  return { pedidos, ya: c.BE_YA, sacada };
}
const BE = Object.assign((ruta) => (/indice/.test(ruta) ? { ejercicios: ['Prensa de piernas'] } : /floor-plan$/.test(ruta) ? { data: 'plano' } : /\/machines\//.test(ruta) ? { data: MAQUINA } : ruta.split('/').pop()), { sinHoja: true });

test('lo primero que se pide es la máquina, sin que el navegador tenga que preguntar antes, y la foto va antes que el plano', async () => {
  const { pedidos } = await correr('?c=k7qm-2xwp', BE);
  const orden = pedidos.map((p) => p.ruta).filter((r) => !/indice/.test(r));
  assert.deepEqual(orden.slice(0, 3), [`${datos.api}/machines/K7QM2XWP`, `${datos.api}/media/chica-1`, `${datos.api}/machines/K7QM2XWP/floor-plan`]);
  for (const p of pedidos) assert.equal(p.como.headers, undefined, 'una cabecera propia agrega un viaje de ida y vuelta');
  assert.ok(pedidos.every((p) => p.como.credentials === 'omit'));
  assert.ok(!pedidos.some((p) => /cuerpo-(mujer|hombre)|escena|sombras/.test(p.ruta)), 'la figura no compite con la foto');
});

test('sin un código que sirva no se pide nada y la hoja vacía se va; si BE no contesta, queda dicho para que lo pida la página', async () => {
  for (const busca of ['', '?c=', '?c=HOLA', '?c=K7QM2XW0']) {
    const r = await correr(busca);
    assert.deepEqual([r.pedidos.length, r.ya, r.sacada.veces], [0, undefined, 1], busca);
  }
  const { ya } = await correr('?c=K7QM2XWP');
  assert.equal(await ya.maquina, null);
  assert.equal(ya.cuando, 0);
});

test('la página toma lo que ya llegó, por el mismo contrato, y solo si es de esa máquina y es de recién', async () => {
  const { ya } = await correr('?c=K7QM2XWP', BE);
  const con = (mas) => void (globalThis.BE_YA = { ...ya, ...mas });
  try {
    con({});
    assert.deepEqual(Y.laQueYaEsta('K7QM2XWP'), MAQUINA);
    assert.deepEqual(await Y.laQueViene('K7QM2XWP'), MAQUINA);
    assert.deepEqual([...Y.losCuerposQueYaEstan('K7QM2XWP')], ['Prensa de piernas']);
    assert.equal(Y.lasFotosQueVienen('K7QM2XWP').get(`${id(1)}|chica`), 'data:image/webp;base64,chica-1');
    assert.equal(await Y.elPlanoQueViene('K7QM2XWP'), null, 'un plano que no cumple el contrato no entra');
    assert.equal(Y.laQueYaEsta('K7QM2XWQ'), null, 'otra máquina');
    con({ cuando: Date.now() - 61_000 });
    assert.equal(Y.laQueYaEsta('K7QM2XWP'), null, 'las fotos ya vencieron');
    con({ leida: { ...MAQUINA, name: 3 }, maquina: Promise.resolve({ ...MAQUINA, name: 3 }) });
    assert.equal(Y.laQueYaEsta('K7QM2XWP'), null, 'no cumple el contrato');
    assert.equal(await Y.laQueViene('K7QM2XWP'), null);
  } finally {
    delete globalThis.BE_YA;
  }
  assert.equal(Y.laQueYaEsta('K7QM2XWP'), null);
});

test('la primera hoja usa las mismas piezas que la de la página, en el mismo orden: al reemplazarla nada cambia de lugar', () => {
  const piezas = (h) => [...h.matchAll(/class="([^"]+)"/g)].flatMap((x) => x[1].split(/\s+/)).filter((c) => /^(maq|po|be-segmento)/.test(c) && !/espera|por-venir/.test(c));
  const sin = (l) => l.filter((c, i) => l.indexOf(c) === i);
  const primera = sin(piezas(entera.slice(entera.indexOf('<template>'))));
  const pagina = sin(piezas(html(Hoja, { maquina: MAQUINA, enfocar: false })));
  assert.deepEqual(pagina.filter((c) => primera.includes(c)), primera.filter((c) => pagina.includes(c)), 'el mismo orden');
  // La guía aparece cuando se sabe que ese ejercicio se mueve.
  assert.deepEqual(primera.filter((c) => !pagina.includes(c)), ['maq-guia'], 'ninguna de más');
  assert.match(leer('app/abrir/maquina/la-maquina.tsx'), /className="maq-guia">Se encienden más fuerte al empujar y más suave al volver\. Es una guía visual, no una medición\.</);
  for (const [, que] of FUENTE.matchAll(/pon\('(\w+)'/g)) assert.ok(entera.includes(`data-va="${que}"`), que);
});

test('lo que llega entra como texto, no se guarda nada y no se cuenta: eso es de la página', () => {
  assert.doesNotMatch(GUION, /innerHTML|insertAdjacentHTML|outerHTML|document\.write|localStorage|sessionStorage|indexedDB|document\.cookie|openings|method:/);
  assert.match(FUENTE, /window\.addEventListener\(\s*'change'/, 'mientras la web se arma, React frena en el documento lo que se toca');
});

test('las fotos del escaneo van sin su fondo blanco, con el mismo recorte en la primera hoja y en la página', async () => {
  assert.equal(GUION.replace(/\r/g, ''), maquinaPrimero(), 'armalo de nuevo: node apps/web/scripts/armar-maquina-primero.mjs');
  // Una foto de 100 × 120 sobre blanco, con la figura de 40 × 80 en el medio.
  const papeles = [];
  const navegador = {
    Image: class { naturalWidth = 1000; naturalHeight = 1200; decode() { return Promise.resolve(); } },
    createElement: () => {
      const c = { width: 0, height: 0, toDataURL: () => `data:image/webp;recortada-${c.width}x${c.height}`, getContext: () => ({
        drawImage: (_, x, y, ancho, alto) => papeles.push([ancho, alto]),
        getImageData: (x, y, ancho, alto) => {
          const data = new Uint8ClampedArray(ancho * alto * 4).fill(255);
          for (let b = Math.round(alto / 6); b < alto * 5 / 6; b += 1) for (let a = Math.round(ancho * 0.3); a < ancho * 0.7; a += 1) data.fill(40, (b * ancho + a) * 4, (b * ancho + a) * 4 + 3);
          return { data };
        },
        putImageData: () => undefined,
      }) };
      return c;
    },
  };
  const { ya } = await correr('?c=K7QM2XWP', BE, navegador);
  const [, ancho, alto] = /recortada-(\d+)x(\d+)$/.exec(await ya.fotos.get(`${id(1)}|chica`)).map(Number);
  assert.deepEqual(papeles[0], [333, 400], 'la chica se abre a 400');
  assert.ok(Math.abs(ancho - 133) < 4 && Math.abs(alto - 267) < 4, `quedó la figura sola: ${ancho} × ${alto}`);
  const pagina = leer('app/abrir/maquina/la-maquina.tsx');
  const [, chica, grande] = /const LADO = \{ chica: (\d+), grande: (\d+) \};/.exec(FUENTE);
  assert.ok(pagina.includes(`const CHICA = recortar(${chica});`) && pagina.includes(`const GRANDE = recortar(${grande});`), 'las mismas medidas: al pasar de una hoja a la otra no cambia el corte');
  const pedidas = [...pagina.matchAll(/useImagenDeRutaFirmada\([^;]*\);/g)].map(([x]) => x);
  assert.equal(pedidas.length, 3);
  for (const x of pedidas) assert.match(x, /large, true, GRANDE\);$|thumbnail, (?:true|aLaVista), CHICA\);$/);
  const estilos = leer('app/abrir/maquina/maquina.css');
  assert.doesNotMatch(estilos, /--imagen-fondo/, 'ningún cuadrado blanco');
  for (const que of ['.maq-escenario', '.maq-tira__foto']) assert.match(estilos.slice(estilos.indexOf(`\n${que} {`)).split('}')[0], /background: [^;]*var\(--be-escenario/, que);
});

test('la figura baja después de la foto, y la portada no se adelanta', () => {
  const pagina = leer('app/abrir/maquina/la-maquina.tsx');
  assert.match(pagina, /<CuerpoEnMovimiento [^>]*espera=\{!seMueve \|\| !hayFoto\}/);
  assert.match(leer('components/portada/cuerpo-en-movimiento.tsx'), /if \(!n \|\| espera \|\| ahorraDatos\(\)\) return;/);
  for (const t of [pagina, leer('app/abrir/maquina/page.tsx')]) for (const [enlace] of t.matchAll(/<Enlace [^>]*>/g)) assert.match(enlace, /prefetch=\{false\}/);
});
