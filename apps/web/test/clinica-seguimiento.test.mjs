/** El seguimiento de BE Clínica: que cada número salga de una cuenta, que nada diga una causa y que solo cruce lo que la persona eligió. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

const gancho = `import { readFile } from 'node:fs/promises';
import ts from ${JSON.stringify(pathToFileURL(createRequire(import.meta.url).resolve('typescript')).href)};
export async function load(url, contexto, siguiente) {
  if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
  if (!url.endsWith('.tsx')) return siguiente(url, contexto);
  const { outputText } = ts.transpileModule(await readFile(new URL(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return { format: 'module', source: outputText, shortCircuit: true };
}
export async function resolve(especificador, contexto, siguiente) {
  const base = ${JSON.stringify(import.meta.url)};
  if (especificador.endsWith('/usar-medida')) return { url: 'data:text/javascript,' + encodeURIComponent('export const useMedida = () => [null, globalThis.LA_MEDIDA ?? { ancho: 0, alto: 0, rem: 16, ventana: 800 }];'), shortCircuit: true };
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', base).href, contexto);
  if (especificador === '@be/domain/dist/clinica') return siguiente(new URL('../../../packages/domain/dist/clinica/index.js', base).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto).catch(() => siguiente(especificador + '.tsx', contexto));
    if (/^next\\/[a-z]+$/.test(especificador)) return siguiente(especificador + '.js', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);
const de = (a) => import(`../src/app/nuevo/clinica/${a}`);
const D = await import('../../../packages/domain/dist/clinica/index.js');
const [C, N, S, G, J, P, Permisos, A] = await Promise.all(['caso-seguimiento.ts', 'caso.ts', 'seguir.ts', 'seguir-glucosa.tsx', 'seguir-juntos.tsx', 'seguimiento.tsx', 'permisos-de-nora.ts', 'areas/caso-areas.ts'].map(de));
/** Lo que Nora anotó en BE, con el permiso que le corresponde a cada cosa. */
const EN_BE = { presion: C.PRESION_EN_CASA, peso: C.PESOS_EN_BE, entrenamiento: C.ENTRENO_EN_BE, comidas: C.COMIO_EN_BE, descanso: C.DURMIO_EN_BE };
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const pintar = (parte) => {
  globalThis.LA_MEDIDA = { ancho: 800, alto: 420, rem: 16, ventana: 800 };
  return renderToStaticMarkup(createElement(P.Seguimiento, { parte, alElegir() {} }));
};
const texto = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const PARTES = P.PARTES_DEL_SEGUIMIENTO.map((p) => p.valor);

describe('el caso de ejemplo', () => {
  it('el electrocardiograma lleva los mismos números y la misma fecha que su papel', () => {
    const papel = N.HECHOS.find((h) => h.id === C.ELECTRO.hecho);
    assert.equal(papel.fecha, C.ELECTRO.fecha);
    for (const n of [C.ELECTRO.latidos, C.ELECTRO.pr, C.ELECTRO.qrs, C.ELECTRO.qt]) assert.match(papel.texto, new RegExp(`\\b${n}\\b`));
  });
  it('la de la historia no tiene diabetes, y la glucosa se muestra con otra persona, con su nombre', () => {
    assert.ok(!N.HOJA.some((b) => b.renglones.some((r) => /diabetes/i.test(r.nombre))));
    assert.doesNotMatch(texto(pintar('glucosa')), new RegExp(`\\b${N.PERSONA.nombre}\\b`));
    assert.match(texto(pintar('glucosa')), new RegExp(C.ERNESTO.nombre));
  });
  it('nada está fechado después de hoy', () => {
    for (const l of [C.PRESION_EN_CASA, C.SENSOR_DE_ERNESTO, C.DEDO_DE_ERNESTO, C.PESOS_EN_BE, C.ENTRENO_EN_BE, C.DURMIO_EN_BE, C.COMIO_EN_BE]) for (const x of l) assert.ok(x.fecha <= N.HOY, x.fecha);
  });
  it('el peso que anota en casa termina en el mismo que el de la consulta de diciembre', () => {
    assert.equal(C.PESOS_EN_BE.at(-1).kg, N.HECHOS.find((h) => h.id === 'antes-de-operar').valores.peso.valor);
  });
});

describe('las cuentas de las pantallas', () => {
  it('de cada cien a horas del día', () => {
    assert.deepEqual([70, 4, 1, 100, 0].map(S.enHoras), ['16 h 48 min', '58 min', '14 min', '24 h', '0 min']);
  });
  it('la línea y la franja se cortan donde no hay dato', () => {
    assert.equal(S.linea([[0, 1], [1, 2], null, [3, 4], [4, 5]]), 'M0.0 1.0L1.0 2.0M3.0 4.0L4.0 5.0');
    assert.equal(S.franja([[0, 1, 9], [1, 2, 8], null, [3, 1, 9]]).match(/M/g).length, 1, 'un punto suelto no hace una franja');
  });
  it('la parte del latido sigue al reloj, y al final no se pasa', () => {
    const e = D.electro(C.ELECTRO);
    const l = S.latidosParejos(3, e.duraUnLatido, e.tramos);
    assert.deepEqual([0, 130, 200, 260, 500, 700].map((ms) => S.dondeVa(l, ms).parte), ['p', 'pausa', 'qrs', 'meseta', 't', 'descanso']);
    assert.deepEqual([S.dondeVa(l, e.duraUnLatido + 1).cual, S.dondeVa(l, e.duraUnLatido * 3 + 50).cual], [1, 2]);
    const i = S.latidosIrregulares(e.tramos);
    assert.ok(i.every((x) => x.sinP && x.tramos.at(-1).hasta === x.dura) && new Set(i.map((x) => x.dura)).size === i.length);
  });
  it('lo que se sabía un día es lo de ese día o lo último de antes, nunca lo que vino después', () => {
    const r = J.losRenglones().find((x) => x.id === 'tsh');
    assert.equal(J.loQueSeSabia(r, '2023-01-01'), null);
    assert.equal(J.loQueSeSabia(r, '2025-05-11').fecha, '2023-08-14');
    assert.equal(J.loQueSeSabia(r, '2025-05-12').fecha, '2025-05-12');
  });
  it('el aro del día: los trazos dan la vuelta entera y dicen las horas', () => {
    const h = renderToStaticMarkup(createElement(G.ElDia, { partes: { 'muy-baja': 0, baja: 5, 'en-rango': 70, alta: 25, 'muy-alta': 0 } }));
    assert.equal(h.match(/data-franja/g).length, 3);
    assert.match(h, /De 54 a 69: 1 h 12 min\. De 70 a 180: 16 h 48 min\. De 181 a 250: 6 h/);
  });
});

describe('lo que se lee', () => {
  it('todas abren, con una fuente al lado de cada meta, y ninguna dice una causa, una dosis ni un diagnóstico', () => {
    for (const p of PARTES) {
      const t = texto(pintar(p));
      assert.ok(t.length > 300, p);
      assert.doesNotMatch(t, /porque (comió|entrenó|tomó)|gracias a|por culpa|debería (tomar|dejar)|(subir|bajar|aumentar|suspender) (la dosis|el remedio|la insulina)|undefined|NaN/i, p);
      if (['presion', 'glucosa', 'electro'].includes(p)) assert.match(pintar(p), /be-clinica__fuentes/, p);
    }
  });
  it('donde se juntan dos cosas, se dice que coincidir no es causa', () => {
    assert.ok(texto(pintar('juntos')).includes(D.COINCIDE_NO_ES_CAUSA));
    assert.match(readFileSync(new URL('../src/app/nuevo/clinica/seguir-glucosa.tsx', import.meta.url), 'utf8'), /function UnDia[\s\S]*COINCIDE_NO_ES_CAUSA[\s\S]*function PorDedo/);
  });
  it('el trazo dice que no es el papel original, y el irregular, que no es de ella', () => {
    assert.match(texto(pintar('electro')), /No es el papel original/);
    assert.match(readFileSync(new URL('../src/app/nuevo/clinica/seguir-electro.tsx', import.meta.url), 'utf8'), /\{PERSONA\.nombre\} no tiene esto:/);
  });
  it('lo que se mira va suelto, como en las otras pantallas: ni el cuerpo ni un gráfico viven adentro de una tarjeta', () => {
    const css = readFileSync(new URL('../src/app/nuevo/clinica/seguimiento.css', import.meta.url), 'utf8');
    for (const c of ['grafico', 'latido', 'tira']) assert.doesNotMatch(css.match(new RegExp(`\\n\\.be-seguir__${c} \\{[^}]*\\}`))[0], /border|--superficie/, c);
    assert.match(readFileSync(new URL('../src/app/nuevo/clinica/seguir-presion.tsx', import.meta.url), 'utf8'), /mira === 'como' \? 'be-seguir__mira be-clinica__suelto'/);
    assert.match(readFileSync(new URL('../src/app/nuevo/clinica/clinica.css', import.meta.url), 'utf8'), /:is\(\.be-clinica__queda, \.be-clinica__suelto\) \.be-clinica__lamina \{[^}]*border: 0;/);
  });
  it('la presión: el promedio es el del dominio, y qué hacer si sale muy alta está siempre a la vista', () => {
    const t = texto(pintar('presion'));
    const c = D.tandasDePresion(C.PRESION_EN_CASA).at(-1).cuenta;
    assert.match(t, new RegExp(`${c.promedio.alta} / ${c.promedio.baja}`));
    assert.ok(t.includes(D.SI_ES_MUY_ALTA));
  });
});

describe('el puente', () => {
  it('todo lo que se muestra de BE está adentro de las fechas de su permiso, y «Con BE» cuenta lo mismo', () => {
    const t = texto(pintar('puente'));
    for (const dato of ['presion', 'peso', 'entrenamiento', 'comidas']) {
      const pasan = D.losQueCruzan(C.PERMISOS_DE_NORA, dato, EN_BE[dato], N.HOY);
      assert.ok(pasan.length > 0);
      assert.deepEqual(pasan, EN_BE[dato], `${dato}: hay algo anotado antes de que dijera que sí`);
      assert.match(t, new RegExp(`${D.LO_QUE_CRUZA[dato].nombre} ${pasan.length} `), dato);
    }
    for (const dato of ['glucosa', 'descanso']) assert.match(t, new RegExp(`${D.LO_QUE_CRUZA[dato].nombre} No lo comparte`), dato);
  });
  it('los días que muestra Nutrición son los que anotó, y el que falta es el mismo', () => {
    const anoto = new Set(C.COMIO_EN_BE.map((d) => d.fecha));
    for (const d of A.LO_QUE_COMIO) assert.equal(anoto.has(d.fecha), d.kcal !== null, d.fecha);
  });
  it('lo que se apaga no se ve más, dura mientras la página esté abierta y no se guarda en el navegador', () => {
    const ve = () => D.losQueCruzan(Permisos.permisosDeNora(), 'comidas', C.COMIO_EN_BE, N.HOY).length;
    try {
      Permisos.tocarElPermiso('comidas');
      assert.equal(ve(), 0, 'tampoco lo que ya había llegado');
      for (const vez of [1, 2]) assert.match(texto(pintar('puente')), /Lo que comió Lo apagó el 31 dic 2026\. Ya no se ve nada/, `al abrir la pestaña, vez ${vez}`);
      Permisos.tocarElPermiso('comidas');
      assert.deepEqual(Permisos.permisosDeNora(), C.PERMISOS_DE_NORA, 'si se arrepiente, vuelve el que estaba');
      Permisos.tocarElPermiso('descanso');
      assert.match(texto(pintar('puente')), /Cuánto durmió Desde el 31 dic 2026\. Todavía no hay nada nuevo/, 'lo de antes de decir que sí no pasa');
    } finally {
      Permisos.volverALosDeSiempre();
    }
    for (const a of ['permisos-de-nora.ts', 'seguir-puente.tsx']) assert.doesNotMatch(readFileSync(new URL(`../src/app/nuevo/clinica/${a}`, import.meta.url), 'utf8'), /localStorage|sessionStorage|indexedDB|cambiarLaDireccion/, a);
  });
  it('al gimnasio y a la mesa no les llega nada que nombre lo que tiene', () => {
    const t = pintar('puente').split('be-seguir__vuelve')[1];
    assert.doesNotMatch(t, /supraespinoso|artroscop|artritis|hipertensi|creatinina|losart|metotrexato|Traumatolog/i);
    assert.match(t, /Lo firmó/);
  });
});
