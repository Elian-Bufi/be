/**
 * Para probar las pantallas de la web tal como están escritas: los imports sin extensión, el dominio compilado, y cada `tsx` pasado a
 * JavaScript acá mismo. De los estilos y las imágenes no hace falta nada. Se usa con `register('./cargar-pantallas.mjs', import.meta.url)`.
 */
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const DOMINIO = new URL('../../../packages/domain/dist/index.js', import.meta.url).href;

export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(DOMINIO, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^next\//.test(especificador)) return siguiente(`${especificador}.js`, contexto);
    if (!/^\.\.?\//.test(especificador) || /\.[cm]?[jt]sx?$/.test(especificador)) throw error;
    return siguiente(`${especificador}.ts`, contexto).catch(() => siguiente(`${especificador}.tsx`, contexto));
  }
}

export async function load(url, contexto, siguiente) {
  if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
  if (/\.(png|webp|jpg|svg|avif)$/.test(url)) return { format: 'module', source: "export default { src: '/', width: 1, height: 1 };", shortCircuit: true };
  if (!url.endsWith('.tsx')) return siguiente(url, contexto);
  const compilerOptions = { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX };
  return { format: 'module', source: ts.transpileModule(await readFile(new URL(url), 'utf8'), { compilerOptions }).outputText, shortCircuit: true };
}
