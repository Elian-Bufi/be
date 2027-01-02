/** El seguimiento de BE Clínica: que cada número salga de una cuenta, que nada diga una causa y que solo cruce lo que la persona eligió. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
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
  // Para mirar la pantalla entera: con la sesión abierta y la dirección que pide cada prueba.
  if (especificador.endsWith('/sesion-requerida')) return { url: 'data:text/javascript,' + encodeURIComponent("export const useSesionRequerida = () => ({ token: 'una' });"), shortCircuit: true };
  if (especificador === 'next/navigation') return { url: 'data:text/javascript,' + encodeURIComponent("export const useSearchParams = () => new URLSearchParams(globalThis.LA_DIRECCION ?? ''); export const useRouter = () => ({}); export const usePathname = () => '/nuevo/clinica';"), shortCircuit: true };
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
const { Clinica } = await de('clinica.tsx');
const De = await de('seguir-glucosa-de-nora.tsx');
const Historia = await de('historia.tsx');
const E = await de('escenas.ts');
/** Lo que Nora anotó en BE, con el permiso que le corresponde a cada cosa. */
const EN_BE = { presion: C.PRESION_EN_CASA, peso: C.PESOS_EN_BE, entrenamiento: C.ENTRENO_EN_BE, comidas: C.COMIO_EN_BE, descanso: C.DURMIO_EN_BE };
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const pintar = (parte) => {
  globalThis.LA_MEDIDA = { ancho: 800, alto: 420, rem: 16, ventana: 800 };
  return renderToStaticMarkup(createElement(P.Seguimiento, { parte, alElegir() {}, alAbrirAlOtro() {} }));
};
const texto = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const PARTES = P.PARTES_DEL_SEGUIMIENTO.map((p) => p.valor);
/** La pantalla entera, con lo que diga la dirección. */
const entera = (ver) => {
  globalThis.LA_MEDIDA = { ancho: 800, alto: 420, rem: 16, ventana: 800 };
  globalThis.LA_DIRECCION = ver ? `ver=${ver}` : '';
  return renderToStaticMarkup(createElement(Clinica));
};
const sensor = () => {
  const t = entera('sensor');
  return t.slice(t.indexOf('</header>'));
};

describe('el caso de ejemplo', () => {
  it('el electrocardiograma lleva los mismos números y la misma fecha que su papel', () => {
    const papel = N.HECHOS.find((h) => h.id === C.ELECTRO.hecho);
    assert.equal(papel.fecha, C.ELECTRO.fecha);
    for (const n of [C.ELECTRO.latidos, C.ELECTRO.pr, C.ELECTRO.qrs, C.ELECTRO.qt]) assert.match(papel.texto, new RegExp(`\\b${n}\\b`));
  });
  it('la glucosa de Nora es la de su papel, sin inventarle un número ni una enfermedad', () => {
    assert.ok(!N.HOJA.some((b) => b.renglones.some((r) => /diabetes/i.test(r.nombre))));
    const papeles = N.HECHOS.filter((h) => /glucosa/i.test(h.texto ?? ''));
    assert.deepEqual(papeles.map((h) => h.id), ['l7']);
    const t = texto(pintar('glucosa'));
    assert.ok(t.includes(papeles[0].texto) && t.includes('24 nov 2026'));
    assert.match(t, /no figura diabetes/);
    assert.doesNotMatch(t, /\d+ mg\/dl|insulina/i);
  });
  it('la presión del consultorio sale de su papel, que la muestra, y el seguimiento dice la misma', () => {
    const papel = N.HECHOS.find((h) => h.id === 'antes-de-operar');
    assert.deepEqual(papel.presion, { alta: 136, baja: 84 });
    const { fecha, alta, baja, quien } = C.EN_EL_CONSULTORIO;
    assert.deepEqual({ fecha, alta, baja }, { fecha: papel.fecha, ...papel.presion });
    assert.ok(quien.startsWith(papel.autor.nombre));
    const r = D.historiaDesde(N.HECHOS, N.PERSONA.nacimiento);
    assert.match(texto(renderToStaticMarkup(createElement(Historia.Papel, { historia: r.historia, id: papel.id }))).replace(/ ?\/ ?/g, '/'), /Presión en el consultorio 136\/84/);
    assert.match(texto(pintar('presion')), /136\/84 la tomó Alma Ríos, de Cardiología, el 3 dic 2026/);
    assert.doesNotMatch(readFileSync(new URL('../src/app/nuevo/clinica/caso-seguimiento.ts', import.meta.url), 'utf8'), /\b136\b[^\n]*\b84\b[^\n]*quien/, 'escrita una sola vez');
  });
  it('nada está fechado después de hoy', () => {
    for (const l of [C.PRESION_EN_CASA, C.SENSOR_DE_ERNESTO, C.DEDO_DE_ERNESTO, C.PESOS_EN_BE, C.ENTRENO_EN_BE, C.DURMIO_EN_BE, C.COMIO_EN_BE]) for (const x of l) assert.ok(x.fecha <= N.HOY, x.fecha);
  });
  it('el peso que anota en casa termina en el mismo que el de la consulta de diciembre', () => {
    assert.equal(C.PESOS_EN_BE.at(-1).kg, N.HECHOS.find((h) => h.id === 'antes-de-operar').valores.peso.valor);
  });
});

describe('de quién es lo que se mira', () => {
  const cabeza = (t) => texto(t.slice(0, t.indexOf('</header>')));
  const SECCIONES = ['', 'historia', 'seguimiento', 'explicar', 'equipo', 'areas', 'cualquiera'];
  it('ninguna sección ni pestaña abre a otra persona: siempre es Nora, y nada de Ernesto más que el botón que lo abre', () => {
    for (const s of SECCIONES) {
      assert.match(cabeza(entera(s)), /Nora\s+Villalba/, s);
      assert.doesNotMatch(cabeza(entera(s)), /Ernesto/, s);
    }
    for (const p of PARTES) {
      const t = pintar(p);
      assert.equal(t.split('Ernesto').length - 1, p === 'glucosa' ? 1 : 0, p);
      assert.doesNotMatch(texto(t), /Diabetes tipo|insulina|sensor de/i, p);
    }
    assert.match(pintar('glucosa'), /<button type="button" class="be-boton"[^>]*>Abrir a Ernesto Funes<\/button>/);
    assert.doesNotMatch(pintar('glucosa'), /be-seguir__grafico/, 'los catorce días son de él: no se ven en la ficha de ella');
  });
  it('con Ernesto abierto el encabezado es suyo, no hay secciones de Nora, y hay un botón para volver a ella', () => {
    const t = entera('sensor');
    assert.match(cabeza(t), /Ernesto\s+Funes\s+58 años/);
    assert.match(t, /class="be-cabeza be-clinica__otra"/, 'se ve distinto de un vistazo');
    assert.equal(t.split('Nora').length - 1, 1, 'de Nora, solo el botón para volver');
    assert.match(texto(t), /Volver a Nora Villalba/);
    assert.doesNotMatch(cabeza(t), /La historia|Explicar|El equipo|Las áreas|El seguimiento/);
    assert.match(t, /be-seguir__grafico/);
  });
  it('se cambia solo desde esos dos botones, y la dirección no dice de quién es', () => {
    const fuente = readFileSync(new URL('../src/app/nuevo/clinica/clinica.tsx', import.meta.url), 'utf8');
    assert.match(fuente, /const deOtro = dice === SENSOR;/, 'no depende de la pestaña ni del valor elegido');
    assert.equal(fuente.split('ir(SENSOR)').length - 1, 1);
    assert.doesNotMatch(fuente, /\?ver=[^`]*(nombre|apellido)/);
    const tocados = [];
    const botones = (n) => (Array.isArray(n) ? n.flatMap(botones) : n?.props ? [...(n.type === 'button' ? [n] : []), ...botones(n.props.children)] : []);
    botones(De.GlucosaDeNora({ alAbrirAlOtro: () => tocados.push(1) })).forEach((b) => b.props.onClick());
    assert.deepEqual(tocados, [1]);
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

describe('lo anotado en BE se lee por el permiso', () => {
  const promedios = D.tandasDePresion(C.PRESION_EN_CASA).map((t) => `${t.cuenta.promedio.alta}/${t.cuenta.promedio.baja}`);
  const historia = D.historiaDesde(N.HECHOS, N.PERSONA.nacimiento).historia;
  const dicen = () => ({ ...Object.fromEntries(['presion', 'juntos', 'puente'].map((p) => [p, texto(pintar(p)).replace(/ ?\/ ?/g, '/')])), explicar: E.elConjunto(historia).elDibujo });
  it('Presión, Todos juntos, Con BE y Explicar dicen el mismo promedio; si ella lo apaga, no lo dice ninguna', () => {
    for (const [p, t] of Object.entries(dicen())) assert.ok(t.includes(promedios.at(-1)), p);
    Permisos.tocarElPermiso('presion');
    try {
      const sin = dicen();
      for (const [p, t] of Object.entries(sin)) for (const x of promedios) assert.ok(!t.includes(x), `${p} sigue mostrando ${x}`);
      assert.match(sin.presion, /Nora dejó de compartirla el 31 dic 2026/);
      assert.match(sin.presion, /136\/84/, 'la del consultorio es de la historia: queda');
      assert.doesNotMatch(sin.juntos, /Presión en casa/);
    } finally {
      Permisos.volverALosDeSiempre();
    }
    for (const [p, t] of Object.entries(dicen())) assert.ok(t.includes(promedios.at(-1)), p);
  });
  it('ninguna pantalla lee esas listas sin pasar por el permiso', () => {
    const carpeta = new URL('../src/app/nuevo/clinica/', import.meta.url);
    const LISTAS = /\b(PRESION_EN_CASA|PESOS_EN_BE|ENTRENO_EN_BE|DURMIO_EN_BE|COMIO_EN_BE|DE_BE)\b/g;
    let leidas = 0;
    for (const a of readdirSync(carpeta).filter((x) => /\.tsx?$/.test(x) && x !== 'caso-seguimiento.ts')) {
      const renglones = readFileSync(new URL(a, carpeta), 'utf8').split('\n').filter((r) => !/^import |^ \*|^const DE_BE/.test(r));
      for (const r of renglones) {
        const van = r.match(LISTAS)?.length ?? 0;
        leidas += van;
        assert.equal(r.match(/losQueCruzan\([^()]*\b(PRESION_EN_CASA|PESOS_EN_BE|ENTRENO_EN_BE|DURMIO_EN_BE|COMIO_EN_BE|DE_BE)\b/g)?.length ?? 0, van, `${a}: ${r.trim()}`);
      }
    }
    assert.ok(leidas >= 6);
  });
});

describe('lo que se lee', () => {
  it('todas abren, con una fuente al lado de cada meta, y ninguna dice una causa, una dosis ni un diagnóstico', () => {
    for (const p of PARTES) {
      const t = texto(pintar(p));
      assert.ok(t.length > 300, p);
      assert.doesNotMatch(t, /porque (comió|entrenó|tomó)|gracias a|por culpa|debería (tomar|dejar)|(subir|bajar|aumentar|suspender) (la dosis|el remedio|la insulina)|undefined|NaN/i, p);
      if (['presion', 'electro'].includes(p)) assert.match(pintar(p), /be-clinica__fuentes/, p);
    }
    assert.doesNotMatch(texto(sensor()), /porque (comió|entrenó|tomó)|gracias a|por culpa|debería (tomar|dejar)|(subir|bajar|aumentar|suspender) (la dosis|el remedio|la insulina)|undefined|NaN/i);
    assert.match(sensor(), /be-clinica__fuentes/);
  });
  it('donde se juntan dos cosas, se dice que coincidir no es causa', () => {
    assert.ok(texto(pintar('juntos')).includes(D.COINCIDE_NO_ES_CAUSA));
    assert.match(readFileSync(new URL('../src/app/nuevo/clinica/seguir-glucosa.tsx', import.meta.url), 'utf8'), /function UnDia[\s\S]*COINCIDE_NO_ES_CAUSA[\s\S]*function PorDedo/);
  });
  it('del informe van sus cuatro medidas tal cual; el QT corregido va aparte y dice quién lo calculó', () => {
    const t = texto(pintar('electro'));
    const aparte = t.indexOf('Esto no está en el informe: lo calculó BE');
    const delInforme = t.slice(t.indexOf('Las medidas de su informe'), aparte);
    const papel = N.HECHOS.find((h) => h.id === C.ELECTRO.hecho).texto;
    assert.ok(aparte > 0);
    for (const n of [C.ELECTRO.latidos, C.ELECTRO.pr, C.ELECTRO.qrs, C.ELECTRO.qt]) assert.ok(new RegExp(`\\b${n}\\b`).test(delInforme) && papel.includes(String(n)), `${n}`);
    const qt = D.qtCorregido({ qt: C.ELECTRO.qt, latidos: C.ELECTRO.latidos, sexo: N.PERSONA.sexo }).fridericia;
    assert.ok(!delInforme.includes(String(qt)) && !papel.includes(String(qt)), 'el corregido no es del informe');
    assert.match(t.slice(aparte), new RegExp(`QT corregido.*${qt} ms.*QT de ${C.ELECTRO.qt} y los ${C.ELECTRO.latidos} latidos.*Fridericia`));
  });
  it('un valor de 70 cuenta como bajo y la frase lo dice al derecho; la línea del sensor es el valor del medio', () => {
    assert.equal(D.glucosaDelDedo([{ ...C.DEDO_DE_ERNESTO[0], valor: 70 }], C.ERNESTO.metaDelDedo).bajas.length, 1);
    const fuente = readFileSync(new URL('../src/app/nuevo/clinica/seguir-glucosa.tsx', import.meta.url), 'utf8');
    assert.match(fuente, /70 o menos ya es baja/);
    assert.doesNotMatch(fuente, /desde 70|más común/);
    assert.match(texto(sensor()), /La línea es el valor del medio a cada hora/);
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
