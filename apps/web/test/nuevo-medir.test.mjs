/** Medir bien: que cada medida esté en el catálogo, que lo que se enciende exista y que cada forma diga lo que dice su manual. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

const gancho = `import { readFile } from 'node:fs/promises';
import ts from ${JSON.stringify(pathToFileURL(createRequire(import.meta.url).resolve('typescript')).href)};
export async function load(url, contexto, siguiente) {
  if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
  if (url.endsWith('.json')) return { format: 'module', source: 'export default ' + (await readFile(new URL(url), 'utf8')), shortCircuit: true };
  if (!/\\.tsx?$/.test(url)) return siguiente(url, contexto);
  const { outputText } = ts.transpileModule(await readFile(new URL(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return { format: 'module', source: outputText, shortCircuit: true };
}
export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto).catch(() => siguiente(especificador + '.tsx', contexto));
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);
const lee = (a) => readFileSync(new URL(a, import.meta.url), 'utf8');
const M = await import('../src/app/nuevo/medir/medidas.ts');
const { TIENE_COMO_SE_TOMA } = await import('../src/app/nuevo/medir/cuales.ts');
const D = await import('../../../packages/domain/dist/index.js');
const PUNTOS = JSON.parse(lee('../src/app/nuevo/medir/puntos.json'));
const CUERPO = JSON.parse(lee('../public/clinica-3d/cuerpo.json'));
const formas = (m) => [...m.formas, ...(m.enCasa ? [m.enCasa] : [])];
const todas = M.MEDIDAS.flatMap((m) => formas(m).map((f) => ({ m, f })));
const textos = (f) => f.pasos.map((p) => `${p.nombre}. ${p.texto}`).join(' ');

describe('las medidas', () => {
  it('son las del catálogo de BE, con el nombre que ya tienen, y ninguna va dos veces', () => {
    for (const m of M.MEDIDAS) assert.ok(D.FAMILIA_DE_METRICA[m.clave], `«${m.clave}» no está en el catálogo`);
    assert.equal(new Set(M.MEDIDAS.map((m) => m.clave)).size, M.MEDIDAS.length);
    assert.ok(M.MEDIDAS.length >= 19);
  });
  it('cada forma tiene nombre propio, al menos tres pasos y una fuente con enlace', () => {
    for (const m of M.MEDIDAS) assert.equal(new Set(m.formas.map((f) => f.id)).size, m.formas.length);
    for (const { m, f } of todas) {
      assert.ok(f.pasos.length >= 3, `${m.clave} ${f.id}`);
      assert.ok(f.fuentes.length, `${m.clave} ${f.id} no dice de dónde sale`);
      for (const x of f.fuentes) assert.match(M.FUENTES_DE_MEDIR[x].url, /^https:\/\//);
      for (const p of f.pasos) assert.ok(p.texto.endsWith('.') && p.mira.dicho, `${m.clave} ${f.id} ${p.nombre}`);
      assert.match(f.pasos.at(-1).nombre, /^Leer$/);
    }
  });
  it('la toma ofrece «Cómo se toma» justo en las que lo tienen', () => assert.deepEqual([...TIENE_COMO_SE_TOMA].sort(), M.MEDIDAS.map((m) => m.clave).sort()));
  it('en casa van solo las que una persona se toma sola', () => {
    assert.deepEqual(M.MEDIDAS.filter((m) => m.enCasa).map((m) => m.clave), ['peso', 'perimetro-cintura', 'perimetro-cadera', 'perimetro-pantorrilla']);
  });
  it('no se habla del margen ni de equivocarse: se enseña a hacerlo', () => {
    for (const { m, f } of todas) assert.doesNotMatch(`${f.dice} ${textos(f)} ${m.juntas?.texto ?? ''}`, /\b(error(es)?|margen|equivoc|imprecis|mal tomad)/i, `${m.clave} ${f.id}`);
  });
});

describe('las dos escuelas de pliegues', () => {
  const de = (clave, id) => M.MEDIDAS.find((m) => m.clave === clave).formas.find((f) => f.id === id);
  const pinza = (f) => f.pasos.at(-1).mira.encima.find((e) => e.que === 'pliegue');
  it('ISAK agarra en la marca, pone el plicómetro un centímetro más allá y lee a los dos segundos', () => {
    for (const m of M.MEDIDAS.filter((x) => x.clave.startsWith('pliegue-'))) {
      const f = de(m.clave, 'isak');
      assert.deepEqual([pinza(f).dedos, pinza(f).calibre, f.pasos.at(-1).segundos], [0, 0.01, 2], m.clave);
      assert.match(textos(f), /Justo en la marca\. Con el pulgar.*contá 2 segundos/);
    }
  });
  it('Lohman agarra un centímetro antes, pone el plicómetro en la marca y lee a los cuatro', () => {
    for (const m of M.MEDIDAS.filter((x) => x.clave.startsWith('pliegue-') && x.clave !== 'pliegue-supraespinal')) {
      const f = de(m.clave, 'lohman');
      assert.deepEqual([pinza(f).dedos, pinza(f).calibre, f.pasos.at(-1).segundos], [-0.01, 0, 4], m.clave);
      assert.match(textos(f), /Un centímetro antes de la marca\. Con el pulgar.*contá 4 segundos/);
    }
    assert.equal(M.MEDIDAS.find((m) => m.clave === 'pliegue-supraespinal').formas.length, 1, 'el supraespinal es solo de ISAK');
  });
  it('lo que se ve queda donde dice el texto: los centímetros del abdomen y de la escápula', () => {
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100;
    const { pliegues: P, piel } = PUNTOS;
    assert.ok(Math.abs(Math.abs(P.abdominal.p[0] - piel.ombligo[0]) * 100 - 5) < 0.3, 'cinco centímetros al costado');
    assert.ok(Math.abs(Math.abs(P.abdominal_lohman.p[0] - piel.ombligo[0]) * 100 - 3) < 0.3, 'tres al costado');
    assert.ok(Math.abs((piel.ombligo[1] - P.abdominal_lohman.p[1]) * 100 - 1) < 0.3, 'y uno más abajo');
    assert.ok(Math.abs(dist(P.subescapular.p, piel.angulo) - 2) < 0.5, 'dos centímetros desde la punta de la escápula');
    assert.ok(P.abdominal.p[0] < 0, 'del lado derecho de la persona');
  });
});

describe('lo que se ve', () => {
  it('cada hueso que se enciende está en el cuerpo', () => {
    const hay = new Set(CUERPO.piezas.flatMap((p) => (p.par ? [`${p.n}-`, `${p.n}+`, p.n] : [p.n])));
    for (const k of M.PIEZAS_QUE_SE_USAN) assert.ok(hay.has(k), `falta «${k}»`);
  });
  it('cada instrumento que se pide se sabe armar', () => {
    const motor = lee('../public/medir-3d/instrumentos.js');
    const usados = new Set(todas.flatMap(({ f }) => f.pasos.flatMap((p) => (p.mira.encima ?? []).map((e) => e.que))));
    assert.ok(usados.size >= 8);
    for (const q of usados) assert.match(motor, new RegExp(`\\n      ${q}: \\(`), `«${q}» no se sabe armar`);
  });
  it('todo se mide del lado derecho y ningún punto queda afuera del cuerpo', () => {
    for (const { m, f } of todas)
      for (const p of f.pasos)
        for (const e of p.mira.encima ?? []) {
          for (const q of [e.p, e.a, e.b].filter(Boolean)) assert.ok(q.every(Number.isFinite) && Math.abs(q[0]) < 0.35 && q[1] > -0.05 && q[1] < 1.9, `${m.clave} ${f.id} ${p.nombre}`);
          if (e.que === 'marca' || e.que === 'pliegue') assert.ok(e.p[0] <= 0.001, `${m.clave} ${f.id}: del otro lado`);
        }
  });
  it('las tres cintas de la cintura van en orden, de la más alta a la más baja, y son tres números distintos', () => {
    assert.deepEqual(M.CINTURA_DE_LA_FIGURA.map((c) => c.id), ['angosta', 'medio', 'cresta']);
    const [a, b, c] = M.CINTURA_DE_LA_FIGURA;
    assert.ok(a.p[1] > b.p[1] && b.p[1] > c.p[1]);
    assert.ok(a.cm < b.cm && b.cm < c.cm);
  });
});
