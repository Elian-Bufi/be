/**
 * El conector no puede importar el dominio: se instala solo, sin el resto del repo. Por eso lleva una copia de la comparación de
 * DL-259, hecha con este archivo y nunca a mano. `contra-el-dominio.test.mjs` falla si la copia quedó vieja.
 *
 *   node apps/mcp/herramientas/copia-lo-que-evita.mjs        (desde la raíz, con las dependencias instaladas)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const en = (ruta) => fileURLToPath(new URL(ruta, import.meta.url));
export const DESTINO = en('../src/lo-que-evita.mjs');
const leer = (ruta) => readFileSync(en(ruta), 'utf8').replaceAll('\r\n', '\n');

export function laCopia() {
  const ts = createRequire(en('../../../package.json'))('typescript');
  const [normalizar] = leer('../../../packages/domain/src/linea-de-tiempo.ts').match(/^export const normalizarTexto = [\s\S]*?;$/m) ?? [];
  const fuente = leer('../../../packages/domain/src/lo-que-la-persona-evita.ts');
  const importa = "import { normalizarTexto } from './linea-de-tiempo';\n";
  if (!normalizar || !fuente.includes(importa)) throw new Error('Cambió de dónde sale normalizarTexto: hay que ajustar esta copia.');
  const { outputText } = ts.transpileModule(fuente.replace(importa, () => `${normalizar.replace('export ', '')}\n`), { compilerOptions: { target: 'ES2022', module: 'ESNext', newLine: 'LF' } });
  return `// Copia de packages/domain/src/lo-que-la-persona-evita.ts. No se edita: la hace herramientas/copia-lo-que-evita.mjs.\n${outputText}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(DESTINO, laCopia());
