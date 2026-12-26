import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';

/** El proceso de verdad, por entrada y salida estándar, contra una API de mentira en esta máquina. */
async function conConector(opciones, probar) {
  const falsa = beDeMentira(opciones);
  const api = createServer(async (req, res) => {
    let body = '';
    for await (const parte of req) body += parte;
    const r = await falsa.pedir(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body: body || undefined });
    res.writeHead(r.status).end(await r.text());
  });
  await new Promise((listo) => api.listen(0, '127.0.0.1', listo));
  const transporte = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/index.mjs', import.meta.url))],
    env: { ...process.env, BE_MCP_API: `http://127.0.0.1:${api.address().port}/api/v1`, BE_MCP_CORREO: 'pro@example.invalid', BE_MCP_CLAVE: CLAVE },
    stderr: 'pipe',
  });
  let errores = '';
  transporte.stderr?.on('data', (d) => (errores += d));
  const cliente = new Client({ name: 'prueba', version: '1.0.0' });
  await cliente.connect(transporte);
  const usar = async (name, args = {}) => {
    const r = await cliente.callTool({ name, arguments: args });
    return { mal: r.isError === true, texto: r.content.map((c) => c.text).join('\n') };
  };
  try {
    await probar({ cliente, usar, pedidos: falsa.pedidos });
  } finally {
    await cliente.close();
    api.closeAllConnections();
    api.close();
  }
  assert.ok(!errores.includes(CLAVE));
  return falsa.pedidos;
}

test('las seis herramientas, todas de solo lectura', async () => {
  const pedidos = await conConector({}, async ({ cliente, usar }) => {
    const { tools } = await cliente.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ['buscar_alimentos', 'buscar_ejercicios', 'buscar_recetas', 'calcular_comidas', 'ver_plantillas_de_entrenamiento', 'ver_receta']);
    for (const t of tools) assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.match(cliente.getInstructions(), /nombres ni datos de salud/);

    const ejercicios = await usar('buscar_ejercicios', { equipo_disponible: ['Mancuernas', 'Banco'] });
    assert.match(ejercicios.texto, /^3 ejercicios\./);
    assert.match(ejercicios.texto, /- Remo con mancuerna · Espalda · Mancuernas \+ Banco · músculos: Dorsal ancho \(también Bíceps\) \[id remo\]/);
    assert.match(ejercicios.texto, /Quedaron afuera 1 /);
    assert.match((await usar('buscar_ejercicios', { limite: 2 })).texto, /^5 ejercicios; van los primeros 2\./);

    const alimentos = await usar('buscar_alimentos', { texto: 'leche' });
    assert.match(alimentos.texto, /cada 100 ml: 60 kcal · proteínas 3,2 g · carbohidratos 4,8 g · grasas 3,2 g · fibra 0 g · 1 taza = 200 ml/);
    assert.match((await usar('buscar_alimentos', { texto: 'arroz' })).texto, /fibra: sin dato/);

    const recetas = await usar('buscar_recetas', { sin_grupos: ['Lácteos'] });
    assert.match(recetas.texto, /Bowl de pollo y arroz · Almuerzo o cena · por porción: 250 kcal .*fibra 0,4 g \(incompleto\)/);
    assert.match(recetas.texto, /no registra alérgenos/);
    assert.match((await usar('ver_receta', { id: 'bowl' })).texto, /1\. Mezclar\.\n2\. Servir\./);

    assert.match((await usar('ver_plantillas_de_entrenamiento')).texto, /propuesta, todavía sin validar \[clave BE-CUERPO-COMPLETO\]/);
    assert.match((await usar('ver_plantillas_de_entrenamiento', { clave: 'BE-CUERPO-COMPLETO' })).texto, /- Remo con mancuerna: 3 × 10 \[id remo\]/);

    const cuenta = await usar('calcular_comidas', { comidas: [{ nombre: 'Almuerzo', alimentos: [{ id: 'pollo', cantidad: 200 }] }, { nombre: 'Cena', recetas: [{ id: 'gratinado', porciones: 1 }] }] });
    assert.match(cuenta.texto, /Almuerzo: 240 kcal · proteínas 45 g/);
    assert.match(cuenta.texto, /Suma de las 2 comidas: 660 kcal · proteínas 87,5 g/);
  });
  const rutas = new Set(pedidos.map((p) => `${p.method} ${p.ruta}`));
  assert.ok([...rutas].every((r) => /^(POST|DELETE) \/auth\/sessions|exercises\/search|catalog-items\/search|recipe-calculations|recipe-book|be-templates/.test(r)), [...rutas].join());
  assert.ok(rutas.has('DELETE /auth/sessions/current'), 'al cerrarse tiene que cerrar su sesión');
});

test('lo que no se puede se dice, sin romper la conversación', async () => {
  await conConector({ responder: (p) => (p.ruta === '/training/be-templates' ? new Response('{}', { status: 403 }) : null) }, async ({ usar }) => {
    const sinPermiso = await usar('ver_plantillas_de_entrenamiento');
    assert.ok(sinPermiso.mal);
    assert.match(sinPermiso.texto, /no tiene habilitada esa área/);
    assert.ok((await usar('ver_receta', { id: 'nada' })).mal);
    assert.ok((await usar('buscar_ejercicios', { equipo_disponible: ['Tractor'] })).mal);
    assert.ok((await usar('calcular_comidas', { comidas: [{ nombre: 'Vacía' }] })).mal);
    assert.match((await usar('buscar_ejercicios', { texto: 'zzz' })).texto, /No hay ejercicios en BE que cumplan todo eso/);
  });
});
