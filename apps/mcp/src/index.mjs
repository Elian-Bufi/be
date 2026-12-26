#!/usr/bin/env node
/** Arranca el conector por entrada y salida estándar. La salida estándar es del protocolo: los avisos van por la de errores. */
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { crearBe } from './be.mjs';
import { crearCatalogo } from './catalogo.mjs';
import { crearPlantillas } from './plantillas.mjs';
import { crearServidor } from './servidor.mjs';

const { BE_MCP_API, BE_MCP_CORREO, BE_MCP_CLAVE, BE_MCP_GUARDAR } = process.env;
if (!BE_MCP_API) {
  console.error('Falta BE_MCP_API: la dirección de la API de BE, con /api/v1 al final.');
  process.exit(1);
}
let be;
try {
  be = crearBe({ api: BE_MCP_API, correo: BE_MCP_CORREO, clave: BE_MCP_CLAVE, guardar: BE_MCP_GUARDAR === 'si' });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const catalogo = crearCatalogo(be);
const plantillas = crearPlantillas(be, catalogo);
void serveStdio(() => crearServidor(catalogo, be.guarda ? plantillas : null));

let saliendo = false;
const cerrar = async () => {
  if (saliendo) return;
  saliendo = true;
  await Promise.race([be.salir(), new Promise((listo) => setTimeout(listo, 2_000))]);
  process.exit(0);
};
process.stdin.on('end', cerrar);
process.stdin.on('close', cerrar);
process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);
console.error('Conector del catálogo de BE: listo.');
