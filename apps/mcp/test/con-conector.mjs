import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';

/** El proceso de verdad, por entrada y salida estándar, contra una API de mentira en esta máquina. */
export async function conConector({ guardar, casos, ...opciones }, probar) {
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
    env: { ...process.env, BE_MCP_API: `http://127.0.0.1:${api.address().port}/api/v1`, BE_MCP_CORREO: 'pro@example.invalid', BE_MCP_CLAVE: CLAVE, ...(guardar ? { BE_MCP_GUARDAR: 'si' } : {}), ...(casos ? { BE_MCP_CASOS: 'muestra' } : {}) },
    stderr: 'pipe',
  });
  let errores = '';
  transporte.stderr?.on('data', (d) => (errores += d));
  const cliente = new Client({ name: 'prueba', version: '1.0.0' }, { capabilities: { elicitation: { form: {} } } });
  /** Lo que el conector le pregunta al profesional en su pantalla. Si no se dice otra cosa, elige la primera persona. */
  const preguntas = [];
  let respuesta = (p) => ({ action: 'accept', content: p.requestedSchema.properties.persona ? { persona: p.requestedSchema.properties.persona.enum[0] } : { listo: true } });
  cliente.setRequestHandler('elicitation/create', async ({ params }) => {
    preguntas.push(params);
    return respuesta(params);
  });
  await cliente.connect(transporte);
  const usar = async (name, args = {}) => {
    const r = await cliente.callTool({ name, arguments: args });
    return { mal: r.isError === true, texto: r.content.map((c) => c.text).join('\n') };
  };
  try {
    await probar({ cliente, usar, preguntas, contestar: (f) => (respuesta = f), pedidos: falsa.pedidos, cosas: falsa.cosas });
  } finally {
    await cliente.close();
    api.closeAllConnections();
    api.close();
  }
  assert.ok(!errores.includes(CLAVE));
  return falsa.pedidos;
}
