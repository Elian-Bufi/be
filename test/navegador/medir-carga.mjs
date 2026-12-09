// Cuántos pedidos hace cada pantalla del profesional al cargarse de cero, y en cuántos niveles en cascada. NO es de la CI:
// es la medición del PR de la carga rápida (2026-12-09), para repetirla cuando haga falta.
//
//   BE_RECORRIDOS_DATABASE_URL=postgresql://…/be_recorridos_carga node test/navegador/medir-carga.mjs [carpeta]
//
// Requiere lo mismo que correr.mjs (API y website compilados). Usa los datos del `simulacro`: un profesional en Nutrición
// y Entrenamiento y una persona con cuatro semanas de historia. Cada pantalla se abre con una carga completa (como al
// entrar por la dirección), tres veces, y se toma la mediana.
//
// El nivel de un pedido es 1 + el nivel más alto entre los pedidos que ya habían terminado cuando salió: un pedido que
// sale junto con otro queda en el mismo nivel; uno que espera la respuesta de otro, en el siguiente. No depende de la
// latencia: contra la API local cada nivel cuesta milisegundos; contra Render, unos 260 ms como mínimo.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { API, arrancarApi, baseDeclarada, REPO, servirWeb, WEB } from './entorno.mjs';
import { cuentas, datos, nuevaCorrida } from './preparar.mjs';
import { entrar } from './recorridos.mjs';

const salida = resolve(process.argv[2] ?? 'resultados-carga');
const chrome = process.env.CHROME ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const VECES = 3;
mkdirSync(salida, { recursive: true });

execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['prisma', 'migrate', 'deploy'], { cwd: REPO, env: { ...process.env, DATABASE_URL: baseDeclarada() }, stdio: 'ignore', shell: process.platform === 'win32' });

const ruta = (u) => {
  const url = new URL(u);
  return decodeURIComponent(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '{id}');
};

/** Abre la pantalla de cero y anota cada pedido a la API: cuándo salió y cuándo terminó. */
async function medir(p, direccion) {
  const pedidos = new Map();
  const alSalir = (r) => {
    if (r.url().startsWith(API) && r.method() !== 'OPTIONS') pedidos.set(r, { ruta: `${r.method()} ${ruta(r.url())}`, desde: performance.now(), hasta: null });
  };
  const alTerminar = (r) => {
    const x = pedidos.get(r);
    if (x) x.hasta = performance.now();
  };
  p.on('request', alSalir);
  p.on('requestfinished', alTerminar);
  p.on('requestfailed', alTerminar);
  await p.goto(direccion, { waitUntil: 'networkidle0', timeout: 60_000 });
  await p.waitForNetworkIdle({ idleTime: 1500, timeout: 60_000 }).catch(() => {});
  p.off('request', alSalir);
  p.off('requestfinished', alTerminar);
  p.off('requestfailed', alTerminar);
  const lista = [...pedidos.values()].sort((a, b) => a.desde - b.desde);
  for (const x of lista) x.nivel = 1 + Math.max(0, ...lista.filter((q) => q !== x && q.hasta !== null && q.hasta <= x.desde).map((q) => q.nivel ?? 0));
  const repetidos = Object.entries(Object.groupBy(lista, (x) => x.ruta)).filter(([, xs]) => xs.length > 1).map(([r, xs]) => `${r} ×${xs.length}`);
  return { pedidos: lista.length, niveles: Math.max(0, ...lista.map((x) => x.nivel)), repetidos, detalle: lista.map((x) => `${x.nivel} ${x.ruta}`) };
}

const mediana = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

let api = await arrancarApi({ salida });
let web = null;
let navegador = null;
try {
  const { estado, demo } = await cuentas(nuevaCorrida(), ['simulacro']);
  await api.parar();
  api = await arrancarApi({ demoProfesionales: demo, salida });
  await datos(estado);
  web = await servirWeb();
  const d = estado.simulacro;
  const id = encodeURIComponent(d.historia.id);
  const PANTALLAS = [
    ['Ficha · Resumen', `${WEB}/pro/advisees?id=${id}`],
    ['Inicio', `${WEB}/pro`],
    ['Nutrición · Analizar', `${WEB}/pro/advisees/nutrition?id=${id}&vista=analizar`],
  ];
  navegador = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--lang=es-AR', '--no-first-run', ...(process.env.CI ? ['--no-sandbox'] : [])] });
  const p = await (await navegador.createBrowserContext()).newPage();
  await p.setViewport({ width: 1440, height: 900 });
  await entrar(p, d.pro.correo);
  const filas = [];
  const detalle = {};
  for (const [nombre, direccion] of PANTALLAS) {
    const corridas = [];
    for (let i = 0; i < VECES; i++) corridas.push(await medir(p, direccion));
    filas.push({ nombre, pedidos: mediana(corridas.map((c) => c.pedidos)), niveles: mediana(corridas.map((c) => c.niveles)), porCorrida: corridas.map((c) => `${c.pedidos}/${c.niveles}`), repetidos: corridas.at(-1).repetidos });
    detalle[nombre] = corridas.map((c) => c.detalle);
  }
  const tabla = [
    '| Pantalla | Pedidos | Niveles | Cada corrida (pedidos/niveles) | Repetidos (última corrida) |',
    '|---|---:|---:|---|---|',
    ...filas.map((f) => `| ${f.nombre} | ${f.pedidos} | ${f.niveles} | ${f.porCorrida.join(' · ')} | ${f.repetidos.join(', ') || '—'} |`),
  ].join('\n');
  writeFileSync(join(salida, 'carga.md'), `${tabla}\n`);
  writeFileSync(join(salida, 'carga.json'), JSON.stringify({ filas, detalle }, null, 2));
  console.log(tabla);
} finally {
  await navegador?.close();
  await web?.cerrar();
  await api.parar();
}
