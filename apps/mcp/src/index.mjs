#!/usr/bin/env node
/** Arranca el conector por entrada y salida estándar. La salida estándar es del protocolo: los avisos van por la de errores. */
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { crearBe } from './be.mjs';
import { crearCasos } from './casos.mjs';
import { crearCatalogo } from './catalogo.mjs';
import { crearPlantillas } from './plantillas.mjs';
import { crearServidor } from './servidor.mjs';

const { BE_MCP_API, BE_MCP_LLAVE, BE_MCP_CORREO, BE_MCP_CLAVE, BE_MCP_GUARDAR, BE_MCP_CASOS } = process.env;
if (!BE_MCP_API) {
  console.error('Falta BE_MCP_API: la dirección de la API de BE, con /api/v1 al final.');
  process.exit(1);
}
let be;
try {
  be = crearBe({ api: BE_MCP_API, llave: BE_MCP_LLAVE, correo: BE_MCP_CORREO, clave: BE_MCP_CLAVE, guardar: BE_MCP_GUARDAR === 'si', casos: BE_MCP_CASOS === 'muestra' });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (BE_MCP_CASOS && !be.conCasos) console.error('Los casos quedan apagados: con una clave de conexión no se llega a ninguna persona, y sin ella solo andan con «muestra».');
const catalogo = crearCatalogo(be);
const plantillas = crearPlantillas(be, catalogo);
const casos = crearCasos(be, catalogo);
void serveStdio(() => crearServidor(catalogo, { plantillas: be.guarda ? plantillas : null, casos: be.conCasos ? casos : null }));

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
