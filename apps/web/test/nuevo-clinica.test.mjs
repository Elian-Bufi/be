/** BE Clínica: que la historia cierre, que cada cosa diga de dónde sale y que a nadie le llegue lo que no tiene que ver. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

/** Además de los `.ts`, los `.tsx`: lo que dibuja una pantalla se mira en lo que dibuja, no en cómo está escrita. */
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
  // La medida de una caja la da el navegador: acá, la que pide cada prueba.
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
const CARPETA = new URL('../src/app/nuevo/clinica/', import.meta.url);
const D = await import('../../../packages/domain/dist/clinica/index.js');
const C = await import('../src/app/nuevo/clinica/caso.ts');
const L = await import('../src/app/nuevo/clinica/lectura.ts');
const E = await import('../src/app/nuevo/clinica/escenas.ts');
const Q = await import('../src/app/nuevo/clinica/quienes.ts');
const P = await import('../src/app/nuevo/clinica/contar-dibujos.ts');
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const pintar = (pieza, con) => renderToStaticMarkup(createElement(pieza, con));
const PANTALLA = { ...(await import('../src/app/nuevo/clinica/equipo.tsx')), ...(await import('../src/app/nuevo/clinica/dibujos.tsx')), ...(await import('../src/app/nuevo/clinica/historia.tsx')), ...(await import('../src/app/nuevo/clinica/tiempo.tsx')), ...(await import('../src/app/nuevo/clinica/explicar.tsx')), ...(await import('../src/app/nuevo/clinica/contar.tsx')), ...(await import('../src/app/nuevo/clinica/indice.tsx')), ...(await import('../src/app/nuevo/clinica/cuerpo.tsx')), ...(await import('../src/app/nuevo/clinica/reparte.tsx')) };
const archivos = readdirSync(CARPETA).filter((a) => /\.\w+$/.test(a)).map((a) => ({ a, t: readFileSync(new URL(a, CARPETA), 'utf8') }));
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const armada = D.historiaDesde(C.HECHOS, C.PERSONA.nacimiento);
assert.ok(armada.ok, armada.motivo);
const historia = armada.historia;
const van = new Set(D.vigentes(historia).map((h) => h.id));
const abiertos = L.loAbierto(historia);

describe('la historia', () => {
  it('encuentra sola lo que nadie miró y los pedidos sin respuesta; lo demás lo anotó una persona', () => {
    assert.deepEqual(abiertos.filter((a) => a.encontrado === 'solo').map((a) => a.id), ['creatinina', 'hemoglobina', 'repetir-eco', 'repetir-densitometria', 'repetir-tsh']);
    assert.equal(abiertos.filter((a) => a.encontrado === 'anotado').length, C.ANOTADO.length);
    assert.equal(abiertos[0].dice, 'Hay 2 análisis fuera del rango de su informe, y ninguna consulta los nombra. El más nuevo dio 1,24 mg/dl, por encima, el 24 nov 2026.');
    assert.match(abiertos.find((a) => a.id === 'repetir-tsh').dice, /la fecha ya pasó/);
    assert.match(abiertos.find((a) => a.id === 'repetir-densitometria').dice, /sin decir para cuándo/);
  });
  it('dice lo que consta, no lo que alguien hizo o dejó de hacer: en lo que se lee nadie «no miró» ni «no anotó»', () => {
    const carpeta = new URL('../src/app/nuevo/clinica/', import.meta.url);
    for (const a of readdirSync(carpeta).filter((x) => /\.tsx?$/.test(x))) {
      const fuente = readFileSync(new URL(a, carpeta), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
      assert.doesNotMatch(fuente, /nadie (lo |la |los |las )?(ley|mir|anot|junt|nombr|vio|firm|revis|cont)|sin (mirar|leer)\b|no (se|le) (volvió a medir|repitió|midieron)/i, a);
    }
    for (const a of L.loAbierto(historia)) assert.doesNotMatch(`${a.titulo} ${a.dice}`, /nadie|sin mirar/i, a.id);
  });
  it('si una consulta mira la creatinina, deja de estar abierta sin que nadie toque una lista', () => {
    const mira = (reviso) => D.agregarHecho(historia, { id: 'mirada', fecha: '2026-12-30', cargado: '2026-12-30', autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'consulta', clase: 'consulta', titulo: 'Control', reviso });
    const r = mira([{ hecho: 'l6', valor: 'creatinina' }, { hecho: 'l7', valor: 'creatinina' }]);
    assert.ok(r.ok);
    const unaSola = mira([{ hecho: 'l7', valor: 'creatinina' }]);
    assert.match(L.loAbierto(unaSola.historia).find((a) => a.id === 'creatinina').dice, /^Hay un análisis fuera.*Dio 1,13 mg\/dl/, 'el de junio sigue sin mirar');
    assert.ok(!L.loAbierto(r.historia).some((a) => a.id === 'creatinina'));
    assert.ok(L.loAbierto(r.historia).some((a) => a.id === 'hemoglobina'));
  });
  it('cada renglón, cada cosa abierta y cada medida salen de un papel que está', () => {
    const de = [...C.HOJA.flatMap((b) => b.renglones), ...abiertos].flatMap((x) => x.de);
    assert.ok(de.length > 25);
    for (const id of [...de, ...C.DEL_HOMBRO.map((m) => m.hecho)]) assert.ok(van.has(id), `falta el papel «${id}»`);
    for (const r of C.HOJA.flatMap((b) => b.renglones)) if (r.abierto) assert.ok(abiertos.some((a) => a.id === r.abierto), `«${r.nombre}» manda a algo que no está abierto`);
    for (const a of abiertos) assert.ok(C.EQUIPO[a.toca], `«${a.titulo}» no tiene quién lo siga`);
    for (const m of C.DEL_HOMBRO) {
      const h = historia.find((x) => x.id === m.hecho);
      assert.equal(h.fecha, m.fecha);
      assert.match(h.texto, new RegExp(`\\b${m.mm} mm`));
      assert.equal(m.corrida, Number(/retraído (\d+) mm/.exec(h.texto)?.[1] ?? 0) || null, 'lo que se corrió la punta es lo que dice el papel, o nada');
      assert.equal(/están enteros/.test(m.losOtros), /enteros/.test(h.texto), 'los otros tendones, solo si el papel los nombra');
    }
  });
  it('lo corregido deja las dos versiones, con el motivo', () => {
    const v = D.versionesDe(historia, 'control-25');
    assert.equal(v.retirado, null);
    assert.deepEqual(v.versiones.map((h) => h.valores.peso.valor), [60, 66]);
    assert.match(v.versiones[1].corrige.porque, /66, no 60/);
    assert.deepEqual(D.serieDe(historia, 'peso').map((p) => p.valor), [68.4, 67.6, 66, 64.2, 62.1]);
  });
  it('cuenta cuánto cambió con las cuentas del dominio y sin decir por qué', () => {
    const dice = (v) => L.comoCambio(historia, v).map((c) => `${c.dice} ${c.cuidado ?? ''}`).join(' ');
    const c = dice('creatinina');
    assert.match(c, /De 0,78 a 1,24 mg\/dl/);
    assert.match(c, /Es más de lo que este análisis se mueve solo/);
    assert.match(c, /de 87 a 49 ml\/min\/1,73 m²/);
    assert.match(c, /El promedio de 60 a 69 años es 85/);
    assert.match(dice('peso'), /6,3 kg menos\. No dice por qué/);
    for (const v of L.LOS_VALORES) assert.doesNotMatch(dice(v), /\b(debido|culpa|a causa|provoc|caus[óa])/i);
  });
  it('cada cuenta lleva su fuente al lado, y dice cuándo el error del laboratorio es supuesto', () => {
    for (const v of L.LOS_VALORES)
      for (const c of L.comoCambio(historia, v)) if (/mueve solo|filtrado estimado/i.test(c.dice)) assert.ok(c.fuentes.length && c.fuentes.every((f) => f.url.startsWith('https://') && f.texto), c.dice);
    const [, solo, filtrado] = L.comoCambio(historia, 'creatinina');
    assert.match(solo.cuidado, /los dos lados.*95 por ciento.*El informe no trae el error del laboratorio: se supuso/);
    assert.match(solo.dice, /hasta 14,6 por ciento para arriba y 12,7 para abajo/);
    assert.match(filtrado.dice, /la vía renal nacional manda a mirar/);
    assert.match(L.comoCambio(historia, 'hemoglobina')[1].cuidado, /se supuso la mitad/);
    assert.ok(L.filtradoDe(D.serieDe(historia, 'creatinina')[0]).fuentes.length);
  });
  it('un resultado con «<» está en la serie, se escribe con su signo y no entra en una cuenta', () => {
    const s = D.serieDe(historia, 'pcr');
    assert.deepEqual(s.map((p) => L.escrito('pcr', p)), ['9', '<5', '14']);
    assert.equal(s[1].lugar, 'dentro');
    const r = D.historiaDesde([{ ...C.HECHOS.find((h) => h.id === 'l2'), id: 'a' }, { ...C.HECHOS.find((h) => h.id === 'l3'), id: 'b' }]);
    assert.match(L.comoCambio(r.historia, 'pcr').map((c) => c.dice).join(' '), /No tenemos con fuente/);
  });
  it('una fecha a medias se escribe como se sabe', () => {
    assert.deepEqual(['2026', '2026-10', '2026-10-05'].map(L.cuando), ['2026', 'oct 2026', '5 oct 2026']);
    assert.deepEqual(['2026', '2026-10', '2026-10-05'].map(L.elDia), ['en 2026', 'en oct 2026', 'el 5 oct 2026']);
  });
  it('dos resultados del mismo día que no coinciden, y un pedido a medio contestar, se cuentan así', () => {
    const l7 = C.HECHOS.find((h) => h.id === 'l7');
    const otro = { id: 'l7-bis', fecha: l7.fecha, cargado: '2026-12-30', autor: l7.autor, origen: 'laboratorio', clase: 'laboratorio', titulo: 'Otro', valores: { creatinina: { valor: 0.9, rango: { desde: 0.5, hasta: 1.1 } } } };
    const r = D.agregarHecho(historia, otro);
    const a = L.loAbierto(r.historia).find((x) => x.id === 'creatinina-2026-11-24');
    assert.match(a.titulo, /dos resultados de la misma fecha que no coinciden/);
    assert.match(a.dice, /1,24 y 0,90 mg\/dl/);
    const sinElectro = D.historiaDesde(C.HECHOS.map((h) => (h.id === 'electro' ? { ...h, contesta: [] } : h)));
    assert.match(L.loAbierto(sinElectro.historia).find((x) => x.id === 'antes-de-operar').dice, /Falta: electrocardiograma\./);
    assert.ok(!abiertos.some((x) => x.id === 'antes-de-operar'), 'con las dos partes, se cierra');
  });
  it('el peso lleva números en el eje y una baja del 9 por ciento no ocupa toda la altura', () => {
    const s = D.serieDe(historia, 'peso');
    const t = L.trazado(s);
    assert.ok(t.marcas.length >= 3 && t.marcas.length <= 7, String(t.marcas));
    for (const m of t.marcas) assert.ok(t.y(m) >= 0 && t.y(m) <= 1);
    assert.ok(t.y(s[0].valor) - t.y(s.at(-1).valor) < 0.25);
    for (const p of s) assert.ok(t.y(p.valor) > 0.2 && t.y(p.valor) < 0.8);
    assert.deepEqual(L.trazado(D.serieDe(historia, 'creatinina')).marcas, [], 'donde hay rango, el eje es el del informe');
  });
  it('un dato de más de un año lleva su aviso, y uno de un año justo todavía no', () => {
    assert.equal(L.pasoMasDeUnAnio('2025-12-30'), true);
    assert.equal(L.pasoMasDeUnAnio('2025-12-31'), false);
    assert.equal(L.pasoMasDeUnAnio('1994'), true);
  });
  it('lo que tomaba cambia con la fecha', () => {
    assert.equal(L.loQueTomaba('2026-06-15').find((t) => t.nombre === 'Levotiroxina').dosis, '50 µg por día');
    assert.equal(L.loQueTomaba('2026-06-29').find((t) => t.nombre === 'Levotiroxina').dosis, '75 µg por día');
    assert.ok(!L.loQueTomaba('2023-08-14').some((t) => t.nombre === 'Ibuprofeno'));
  });
});

describe('el cuerpo', () => {
  it('todo lo que se enciende es una pieza que está en el archivo', () => {
    const piezas = new Set(JSON.parse(readFileSync(new URL('../public/clinica-3d/cuerpo.json', import.meta.url), 'utf8')).piezas.map((p) => p.n));
    const juntos = new Set(['PIEL', 'MANOS', 'LUMBAR', 'HOMBRO']);
    const miras = [...Object.values(L.DONDE), ...E.lasEscenas(historia).map((e) => e.cuerpo), ...E.elConjunto(historia).partes.map((p) => p.cuerpo), ...E.elConjunto(historia).pasos.map((p) => p.cuerpo), ...E.lasEscenas(historia).flatMap((e) => e.pasos(e.veces.at(-1), e.veces[0]).map((p) => p.cuerpo)), ...Object.values(P.PINTURAS).flatMap((p) => (p.pegada ? [p.pegada.cuerpo, { luz: [p.pegada.pieza] }] : [])), { luz: L.INDICE.flatMap((i) => i.anclas.map(([n]) => n)) }];
    for (const n of miras.flatMap((m) => [...m.luz, ...(m.foco ?? []), ...(m.loza ?? []), ...(m.suave ?? [])]).map((n) => n.replace(/@[xyz]:-?[\d.]+:-?[\d.]+$/, ''))) assert.ok(juntos.has(n) || piezas.has(n) || piezas.has(n.replace(/[-+]$/, '')), `no hay una pieza «${n}»`);
  });
  it('lo que no señala un lugar no enciende ninguno: sería decir de dónde viene', () => {
    assert.deepEqual(L.DONDE.pcr.luz, []);
    assert.equal(L.DONDE.ibuprofeno, undefined);
  });
});

describe('explicar', () => {
  const escenas = E.lasEscenas(historia);
  it('cada número del dibujo es el del informe o sale de una cuenta', () => {
    const de = (id) => escenas.find((e) => e.id === id).veces.map((v) => v.dibujo);
    assert.deepEqual(de('filtro'), [87, 49]);
    assert.deepEqual(de('oxigeno'), [17.6, 15.7]);
    assert.deepEqual(de('orden'), [2.6, 6.8]);
    assert.deepEqual(de('tendon'), [14, 16]);
  });
  it('ninguna afirma un diagnóstico, sugiere una dosis ni pone fecha a nada, y todas dicen de dónde sale', () => {
    for (const e of [...escenas, E.elConjunto(historia)]) {
      const dicho = (e.veces ? e.veces.flatMap((v) => [...e.cuenta(v, e.veces[0]), e.dicho(v, e.veces[0])]) : e.cuenta).join(' ');
      assert.doesNotMatch(dicho, /enfermedad|insuficiencia|anemia|hipotiroidismo|da[ñn][óo]|por culpa|debido a|ten[ée]s que tomar|dej[áa] de tomar|sub[íi] la dosis|baj[áa] la dosis|vas a tener/i, e.id);
      assert.ok(e.fuentes.length && e.fuentes.every((f) => f.url.startsWith('https://')), e.id);
      assert.ok(e.elDibujo && e.noDecir && e.porQueNo, e.id);
    }
  });
  it('el riñón se cuenta con su unidad, contra el promedio a esa edad y contra la primera vez, nunca «de cada 100»', () => {
    const e = escenas.find((x) => x.id === 'filtro');
    const [a, b] = e.veces;
    const todo = [...e.veces.flatMap((v) => [...e.cuenta(v, a), e.dicho(v, a)]), e.elDibujo, e.enCasa].join(' ');
    assert.doesNotMatch(todo, /de cada 100|tapad|perdid|a la mitad|le falta/i);
    assert.equal(e.dicho(b, a), 'En esta fecha, 49 ml/min/1,73 m². La primera vez, el 14 ago 2023, 87. El promedio de 60 a 69 años es 85.');
    assert.equal(e.dicho(a, a), 'En esta fecha, 87 ml/min/1,73 m². El promedio de 60 a 69 años es 85.');
    assert.ok(a.dibujo > a.habitual.promedio, 'un 87 a los 60 está por encima del promedio: no le falta nada');
    assert.ok(e.fuentes.some((f) => f.url.includes('kidney.org')));
  });
  it('el caudal: las dos fechas y el promedio, a la misma escala y desde cero, y el dibujo lo dice entero', () => {
    const e = escenas.find((x) => x.id === 'filtro');
    const [a, b] = e.veces;
    for (const [w, h] of [[480, 448], [292, 272]]) {
      const t = pintar(PANTALLA.Dibujo, { escena: e, w, h, rem: 16, esta: b, primera: a });
      const altos = [...t.matchAll(/<rect class="be-clinica__vaso"[^>]* height="([\d.]+)"/g)].map((m) => +m[1]);
      const promedios = [...t.matchAll(/be-clinica__promedio" d="M[\d.]+ ([\d.]+)H[\d.]+M[\d.]+ ([\d.]+)H/g)].map((m) => m[2] - m[1]);
      assert.equal(altos.length, 2);
      const porUno = altos[0] / 87;
      for (const [x, y] of [[altos[1], 49], [promedios[0], 85], [promedios[1], 85]]) assert.ok(Math.abs(x / y - porUno) < 1e-6, `${x} / ${y}`);
      assert.ok(altos[0] > promedios[0], 'el 87 pasa el promedio');
      assert.doesNotMatch(t, /data-va="(antes|no)"/, 'nada se apaga');
      assert.match(t, /aria-label="[^"]*La primera vez, el 14 ago 2023, 87\. El promedio de 60 a 69 años es 85\."/);
    }
    assert.equal(pintar(PANTALLA.Dibujo, { escena: e, w: 480, h: 448, rem: 16, esta: a, primera: a }).match(/be-clinica__vaso/g).length, 1);
  });
  it('el oxígeno no dibuja casilleros vacíos: solo lo que llevaba la primera vez', () => {
    const e = escenas.find((x) => x.id === 'oxigeno');
    const van = (v) => { const t = pintar(PANTALLA.Dibujo, { escena: e, w: 480, h: 448, rem: 16, esta: v, primera: e.veces[0] }); return ['si', 'antes'].map((c) => t.split(`data-va="${c}"`).length - 1); };
    assert.deepEqual(e.veces.map(van), [[18, 0], [16, 2]]);
  });
  it('BE no promete un estudio que nadie pidió', () => {
    const ultimo = (h, id) => { const e = E.lasEscenas(h).find((x) => x.id === id); return e.cuenta(e.veces.at(-1), e.veces[0]).at(-1); };
    for (const id of ['filtro', 'oxigeno']) {
      assert.match(ultimo(historia, id), /pregunta para quien te atiende/);
      assert.doesNotMatch(ultimo(historia, id), /se repite|se mira|se buscan|queremos/i);
    }
    const pide = D.agregarHecho(historia, { id: 'pide', fecha: '2026-12-30', cargado: '2026-12-30', autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'consulta', clase: 'consulta', titulo: 'Control', pide: [{ id: 'otra-creatinina', que: 'Repetir la creatinina', antesDe: null, mide: ['creatinina'] }] });
    assert.match(ultimo(pide.historia, 'filtro'), /Ya está pedido, y falta el resultado: repetir la creatinina/);
    assert.match(ultimo(pide.historia, 'oxigeno'), /pregunta para quien te atiende/);
  });
  it('el tendón: cada estudio dice lo suyo, y lo que no midió se dice', () => {
    const e = escenas.find((x) => x.id === 'tendon');
    const [eco, reso] = e.veces.map((v) => e.cuenta(v, e.veces[0]).join(' '));
    assert.doesNotMatch(eco, /enteros|se corrió|desde arriba/);
    assert.match(eco, /no dice cómo están los otros/);
    assert.match(reso, /se corrió 12 milímetros.*enteros/);
    assert.match(e.dicho(e.veces[0], e.veces[0]), /está sin medir/);
    const [deLaEco, deLaReso] = e.veces.map((v) => pintar(PANTALLA.Dibujo, { escena: e, w: 480, h: 448, rem: 16, esta: v, primera: e.veces[0] }));
    assert.doesNotMatch(deLaEco, /be-clinica__corte/, 'sin la medida no se dibuja hasta dónde llega');
    assert.equal(deLaEco.match(/be-clinica__medida/g).length, 1);
    assert.match(deLaEco, /data-sinmedir/);
    assert.match(deLaReso, /be-clinica__corte/);
    assert.doesNotMatch(deLaReso, /data-sinmedir/);
    // Las medidas del informe van a la misma escala: 14, 16 y 12 milímetros.
    const alto = (t) => { const [, a, b] = /h10M[\d.]+ [\d.]+h10M[\d.]+ ([\d.]+)V([\d.]+)/.exec(t); return b - a; };
    const mm = alto(deLaEco) / 14;
    assert.ok(Math.abs(alto(deLaReso) / 16 - mm) < 1e-6);
    const [, x0, x1] = /M([\d.]+) [\d.]+H([\d.]+)M/.exec(deLaReso.slice(deLaReso.lastIndexOf('be-clinica__medida')));
    assert.ok(Math.abs((x1 - x0 + 3) / 12 - mm) < 1e-6, 'lo que se corrió la punta');
  });
  it('en qué parte del borde está la abertura no lo dice ningún estudio, y la explicación tampoco', () => {
    const EN_EL_BORDE = /esquina|punta de|adelante|atr[aá]s|anterior|posterior|borde de/i;
    for (const id of ['eco-hombro', 'resonancia']) assert.doesNotMatch(C.HECHOS.find((h) => h.id === id).texto, EN_EL_BORDE, id);
    const e = E.lasEscenas(historia).find((x) => x.id === 'tendon');
    for (const v of e.veces) for (const p of e.pasos(v, e.veces[0])) assert.doesNotMatch(p.dice, EN_EL_BORDE, p.dice);
    assert.match(e.elDibujo, /Tampoco dicen en qué parte del borde está la abertura: se la dibujó en el medio/);
  });
  it('riñón, presión y lo que toma: los tres sobre el cuerpo, y de ella solo qué coincidió', () => {
    const e = E.elConjunto(historia);
    assert.deepEqual(e.partes.map((p) => p.id), ['todo', 'presion', 'rinon', 'remedios']);
    for (const p of ['rinones', 'corazon_d', 'estomago']) assert.ok(e.partes[0].cuerpo.luz.includes(p));
    assert.match(e.cuenta.at(-1), /de 0,78 a 1,24 entre 2023 y 2026.*desde 2019.*desde 2026/);
    assert.ok(e.cuenta.at(-1).endsWith('Que coincida no quiere decir que una cosa venga de la otra.'));
    assert.ok(e.elDibujo.includes('La última presión de casa es un promedio de 139/86: la anotó ella en BE, del 14 dic al 18 dic 2026. En el consultorio fue 136/84, el 3 dic 2026.'), e.elDibujo);
    assert.doesNotMatch(e.elDibujo, /porque|por eso|a causa|ninguna toma/i);
    const sin = E.elConjunto(historia, []).elDibujo;
    assert.ok(sin.includes('La presión que se toma en casa no la comparte. En el consultorio fue 136/84'), sin);
    assert.doesNotMatch(sin, /139/);
  });
});

describe('el filtrado, como lo pide la norma citada', () => {
  it('con creatinina trazable va el número hasta 90; sin ella, «mayor o igual a 60». La cita dice las dos cosas', () => {
    const con = (trazable) => D.filtrado({ creatinina: 0.78, edad: 56, sexo: 'mujer', trazable });
    assert.deepEqual([con(true).formula, con(true).texto], ['ckd-epi-2021', '89']);
    assert.deepEqual([con(false).formula, con(false).texto], ['mdrd-4', 'mayor o igual a 60']);
    assert.match(D.FUENTES_CLINICAS.ckdarTope.cita, /mayor o igual a 60.*CKD-EPI \(2021\), se podrá informar hasta 90/);
    for (const h of C.HECHOS) if (h.valores?.creatinina) assert.equal(h.valores.creatinina.trazable, true, h.id);
  });
});

describe('el equipo', () => {
  const ve = (u, d) => D.queVe(u.quien, d, C.HOY);
  const uno = (id) => Q.losDelEquipo().find((u) => u.id === id);
  it('una indicación no lleva un corte que no tenga fuente', () => {
    for (const f of Object.values(D.FRASES)) assert.doesNotMatch(f.dice, /sobre 10|\d+ ?(kg|kilos|minutos)/, f.dice);
  });
  it('el entrenador y la nutricionista nunca reciben el dato: solo frases de la lista, firmadas', () => {
    const frases = new Set(Object.values(D.FRASES).map((f) => f.dice));
    for (const id of ['entrenador', 'nutricion'])
      for (const d of C.DATOS) {
        const r = ve(uno(id), d);
        assert.ok(r.nivel === 'indicaciones' || r.nivel === 'nada', `${id} · ${d.id}: ${r.nivel}`);
        const todo = JSON.stringify(r);
        assert.ok(!todo.includes(d.titulo) && !todo.includes(d.detalle));
        assert.doesNotMatch(todo, /traumatolog|cardiolog|cl[ií]nica/i, 'la firma no dice la especialidad');
        if (r.nivel === 'indicaciones') for (const f of [...r.puede, ...r.todaviaNo, ...r.avisar]) assert.ok(frases.has(f), f);
      }
    assert.equal(ve(uno('entrenador'), C.DATOS[0]).nivel, 'indicaciones');
  });
  it('farmacia, enfermería y kinesiología reciben un título propio, no el del dato', () => {
    let partes = 0;
    for (const id of ['farmacia', 'enfermeria', 'kinesiologia'])
      for (const d of C.DATOS) {
        const r = ve(uno(id), d);
        if (r.nivel !== 'su-parte') continue;
        partes++;
        assert.notEqual(r.titulo, d.titulo);
        assert.doesNotMatch(r.titulo, /hombro|tend[oó]n|creatinina|alergia/i);
      }
    assert.equal(partes, 4);
  });
  it('otra médica que no la atiende y la dirección no ven nada de ella; su ánimo lo ve solo quien ella eligió', () => {
    for (const d of C.DATOS) for (const id of ['otra', 'direccion']) assert.equal(ve(uno(id), d).nivel, 'nada');
    const animo = C.DATOS.find((d) => d.id === 'animo');
    assert.deepEqual(Q.losDelEquipo().filter((u) => ve(u, animo).nivel !== 'nada').map((u) => u.id), ['clinica', 'persona']);
  });
  it('la hija ve lo que está en su permiso, y nada el día después de que vence', () => {
    assert.deepEqual(C.DATOS.filter((d) => ve(uno('hija'), d).nivel === 'todo').map((d) => d.id), ['hombro', 'ibuprofeno']);
    for (const d of C.DATOS) assert.equal(D.queVe(uno('hija').quien, d, '2027-07-01').nivel, 'nada');
  });
  it('el tablero tapa el grupo chico y, con él, el total', () => {
    const t = D.tableroDeDireccion({ mes: C.TABLERO.mes, hoy: C.HOY, grupos: C.TABLERO.grupos, distintas: C.TABLERO.distintas });
    assert.deepEqual(t.filas.filter((f) => f.casos === null).map((f) => f.nombre), ['Reumatología']);
    assert.equal(t.total, null);
    for (const f of t.filas) assert.ok([f.casos, f.personas].every((n) => n === null || n % 5 === 0));
    const sin = D.tableroDeDireccion({ mes: C.TABLERO.mes, hoy: C.HOY, grupos: C.TABLERO.grupos.filter((g) => g.nombre !== 'Reumatología'), distintas: C.TABLERO.distintas });
    assert.deepEqual(sin.total, { casos: 45, personas: 440 }, 'cada persona una vez, no la suma');
  });
  it('lo que se ve en la pantalla es lo que dio `queVe`, para cada uno y cada dato', () => {
    const limpio = (t) => t.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, ' ');
    let vistos = 0;
    for (const u of Q.losDelEquipo())
      for (const d of C.DATOS) {
        const r = ve(u, d);
        const t = limpio(pintar(PANTALLA.LoQueRecibe, { uno: u, dato: d }));
        assert.ok(t.includes(u.id === 'direccion' ? 'Ve cuántos, nunca quién' : Q.NIVEL[r.nivel]), `${u.id} · ${d.id}`);
        if (r.nivel === 'todo') assert.ok(t.includes(d.titulo) && t.includes(d.detalle), `${u.id} · ${d.id}`);
        else {
          assert.ok(!t.includes(d.titulo) && !t.includes(d.detalle), `a ${u.id} le llega «${d.titulo}»`);
          for (const [rol, p] of Object.entries(d.parte ?? {})) assert.equal(t.includes(p.detalle), rol === u.id, `${u.id} · parte de ${rol}`);
          if (r.nivel === 'nada' && u.id !== 'direccion') assert.match(t, /No le aparece nada/);
          if (r.nivel === 'indicaciones') assert.match(t, /Lo firmó Pablo Rey, de su equipo médico\. Vale hasta el/);
        }
        vistos++;
      }
    assert.equal(vistos, Q.losDelEquipo().length * C.DATOS.length);
  });
  it('lo que lee la dirección: los números redondeados, y nunca el que se tapó', () => {
    const t = pintar(PANTALLA.LoQueRecibe, { uno: uno('direccion'), dato: C.DATOS[0] });
    const filas = [...t.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td>/g)].map((m) => m.slice(1));
    assert.deepEqual(filas, [['Clínica médica', '20', '210'], ['Cardiología', '10', '150'], ['Traumatología', '15', '95'], ['Reumatología', 'No se muestra', '40'], ['Endocrinología', '10', '65']]);
    for (const g of C.TABLERO.grupos) assert.doesNotMatch(t, new RegExp(`\\b${g.casos}\\b(?! )`), `se ve el ${g.casos} exacto de ${g.nombre}`);
    assert.doesNotMatch(t, /\b55\b|\b560\b|En total/);
  });
});

describe('lo que se ve', () => {
  const nada = () => {};
  it('un papel retirado dice cuándo y quién, y nada de lo que decía', () => {
    const ajeno = { ...C.HECHOS.find((h) => h.id === 'dipirona'), id: 'ajeno', cargado: '2026-12-30', titulo: 'Algo de otra persona', texto: 'Lo que no se tiene que leer' };
    const a = D.agregarHecho(historia, ajeno);
    const b = D.agregarHecho(a.historia, { ...ajeno, id: 'sale', cargado: '2026-12-31', titulo: 'Retirado', texto: undefined, autor: { nombre: 'Irene Sosa', area: 'clinica' }, corrige: { hecho: 'ajeno', porque: 'Era de otra persona con el mismo apellido', retira: true } });
    const t = pintar(PANTALLA.Papel, { historia: b.historia, id: 'ajeno' });
    assert.match(t, /se retiró el 31 dic 2026\. Lo hizo Irene Sosa, Clínica médica\./);
    assert.doesNotMatch(t, /otra persona|no se tiene que leer|apellido/);
    assert.match(pintar(PANTALLA.Papel, { historia: a.historia, id: 'ajeno' }), /Lo que no se tiene que leer/);
  });
  it('un papel corregido muestra las dos versiones, y lo que dejó la persona al lado', () => {
    assert.match(pintar(PANTALLA.Papel, { historia, id: 'control-25' }), /66,0 kg[\s\S]*Lo que decía antes[\s\S]*60,0 kg/);
    const r = D.agregarHecho(historia, { id: 'suyo', fecha: '2026-12-31', cargado: '2026-12-31', autor: { nombre: 'Nora', area: 'persona' }, origen: 'lo-anoto', clase: 'anotacion', titulo: 'Lo mío', texto: 'Fue con otra pastilla.', alLadoDe: 'dipirona' });
    assert.match(pintar(PANTALLA.Papel, { historia: r.historia, id: 'dipirona' }), /Lo que dice Nora[\s\S]*Fue con otra pastilla/);
  });
  it('el renglón abierto se cierra al tocarlo otra vez', () => {
    const tocado = [];
    const van = L.loAbierto(historia);
    const abrir = (elegido) => PANTALLA.LoQueQuedo({ abiertos: van, elegido, historia, alAbrir: nada, alElegir: (x) => tocado.push(x) });
    const botones = (n) => (Array.isArray(n) ? n.flatMap(botones) : n?.props ? [...(n.type === 'button' && 'aria-expanded' in n.props ? [n] : []), ...botones(n.props.children)] : []);
    for (const elegido of [van[0], null]) botones(abrir(elegido))[0].props.onClick();
    assert.deepEqual(tocado, [null, van[0].id]);
    assert.deepEqual([van[0], null].map((e) => botones(abrir(e)).filter((b) => b.props['aria-expanded']).length), [1, 0]);
  });
  it('un «<5» va con otra marca y corta la línea; el peso lleva números', () => {
    const trazo = (valor) => { const serie = D.serieDe(historia, valor); return pintar(PANTALLA.Trazo, { t: L.trazado(serie), serie, valor, punto: serie.at(-1), alElegir: nada }); };
    const pcr = trazo('pcr');
    assert.equal(pcr.split('data-limite').length - 1, 1);
    assert.match(pcr, /aria-label="21 oct 2024: &lt;5 mg\/l\. Dentro del rango del informe\."/);
    assert.doesNotMatch(pcr, /be-clinica__linea/);
    assert.match(pcr, /Un rombo es un resultado sin número exacto/);
    const peso = trazo('peso');
    assert.equal(peso.split('be-clinica__linea').length - 1, 4);
    assert.ok([...peso.matchAll(/be-clinica__limite[^>]*>(\d+)</g)].length >= 3);
  });
  it('lo que la tabla de remedios no conoce se dice siempre', () => {
    const t = pintar(PANTALLA.LaHoja, { historia, alVerElValor: nada, alAbrir: nada, senalar: nada, alVerLoAbierto: nada });
    // Los seis ya están en alguna fila: el renglón de lo que no conoce no aparece vacío.
    assert.doesNotMatch(t, /La tabla todavía no conoce/);
    assert.match(t, /10 pares no están en la tabla/);
  });
});

describe('cada pantalla entera, como abre', () => {
  const nada = () => {};
  const hecho = (id, fecha, mas = {}) => ({ id, fecha, cargado: fecha, autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'consulta', clase: 'consulta', titulo: id, ...mas });
  const medido = (id, fecha, valores) => hecho(id, fecha, { origen: 'laboratorio', clase: 'laboratorio', valores });
  const armar = (...hechos) => {
    const r = D.historiaDesde(hechos, C.PERSONA.nacimiento);
    assert.ok(r.ok, r.motivo);
    return r.historia;
  };
  const enElTiempo = (h, valor) => pintar(PANTALLA.EnElTiempo, { historia: h, valor, alElegir: nada, alAbrir: nada, alAvanzar: nada });
  const veces = (t, que) => t.split(que).length - 1;
  const medir = (ancho, alto) => {
    globalThis.LA_MEDIDA = { ancho, alto, rem: 16, ventana: 800 };
  };

  it('la historia abre en la hoja, con el cuerpo como índice: cada cosa en su lugar, y ningún día elegido', () => {
    medir(480, 513);
    const t = pintar(PANTALLA.Historia, {});
    assert.match(t, /Lo último de cada valor/);
    assert.doesNotMatch(t, /clinica-tiempo|clinica-abierto|be-clinica__punto|role="dialog"|Lo que hay de/);
    assert.match(t, /Encendido: Lo que dice la historia, cada cosa en su lugar/);
    assert.doesNotMatch(t, /be-clinica__donde/);
    assert.deepEqual([...t.matchAll(/data-indice="([^"]+)"/g)].map((m) => m[1]).sort(), L.INDICE.map((i) => i.id).sort());
    const dias = new Set(D.vigentes(historia).map((p) => p.fecha)).size;
    assert.match(t, new RegExp(`role="slider"[^>]*aria-valuemin="1" aria-valuemax="${dias + 1}" aria-valuenow="${dias + 1}" aria-valuetext="Hoy, con toda la historia"`));
    assert.ok(!/data-va="falta"|be-clinica__ultimo" data-falta|>Lo que tomaba<|be-indice__ahi/.test(t), 'hoy no falta nada');
    assert.doesNotMatch(t, /data-senalado|aria-pressed="true"[^>]*data-indice|data-va="si"/);
  });
  it('la hoja marca afuera lo de afuera, y aparte lo que no se puede comparar', () => {
    const t = pintar(PANTALLA.LaHoja, { historia, alVerElValor: nada, alAbrir: nada, senalar: nada, alVerLoAbierto: nada });
    const lugares = [...t.matchAll(/be-clinica__lugar"([^>]*)>([^<]+)</g)].map((m) => [m[2], /fuera/.test(m[1]), /sin/.test(m[1])]);
    const DICHO = { 'por-encima': 'Por encima del rango', 'por-debajo': 'Por debajo del rango', dentro: 'Dentro del rango', 'sin-rango': 'Sin rango' };
    const lugar = (v) => D.serieDe(historia, v).at(-1).lugar;
    assert.deepEqual(lugares, L.LOS_VALORES.map((v) => [DICHO[lugar(v)], lugar(v).startsWith('por-'), lugar(v) === 'sin-rango']));
    for (const dice of Object.values(DICHO)) assert.ok(lugares.some((l) => l[0] === dice), dice);
    for (const b of C.HOJA) assert.equal(t.includes(`aria-label="${b.titulo}" data-grande`), b.renglones.length > 4, b.titulo);
    assert.equal(veces(t, 'Cuando se toman juntos'), 1);
    assert.ok(t.indexOf('aria-label="Lo que toma"') < t.indexOf('Cuando se toman juntos'));
  });
  it('un papel dice quién lo pidió, cómo lo mandó el laboratorio y el rango solo si vino entero', () => {
    const h = armar(
      medido('a', '2026-05-01', { creatinina: { valor: 1.13, original: { valor: 100, ucum: 'umol/L' }, rango: { desde: 0.5, hasta: 1.1 } } }),
      medido('b', '2026-05-02', { creatinina: { valor: 1, original: { valor: 1, ucum: 'mg/dL' }, rango: { desde: null, hasta: 1.1 } } }),
      medido('c', '2026-05-03', { creatinina: { valor: 1, rango: { desde: 0.5, hasta: null } } }),
      hecho('d', '2026-05-04'),
    );
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => pintar(PANTALLA.Papel, { historia: h, id }));
    assert.match(a, /Lo pidió Irene Sosa, Clínica médica/);
    assert.match(a, /El laboratorio lo mandó como 100 umol\/L/);
    assert.match(a, /Rango del informe: de 0,50 a 1,10/);
    assert.doesNotMatch(b + c, /lo mandó como|Rango del informe/);
    assert.match(d, /Irene Sosa, Clínica médica/);
    assert.doesNotMatch(d, /Lo pidió/);
  });
  it('lo abierto dice quién lo encontró y muestra sus papeles, no otros', () => {
    const vigentes = D.vigentes(historia);
    for (const a of abiertos) {
      const t = pintar(PANTALLA.LoQueQuedo, { abiertos: [a], elegido: a, historia, alAbrir: nada, alElegir: nada });
      assert.equal(/Lo encontró BE en los papeles/.test(t), a.encontrado === 'solo', a.id);
      const papeles = [...t.matchAll(/be-clinica__renglon"[^>]*><strong>([^<]+)</g)].map((m) => m[1]);
      assert.deepEqual(papeles, a.de.map((id) => vigentes.find((h) => h.id === id).titulo), a.id);
    }
  });
  it('en el tiempo abre en la última vez, con una sola elegida y marcado lo que quedó afuera', () => {
    for (const v of L.LOS_VALORES) {
      const s = D.serieDe(historia, v);
      const t = enElTiempo(historia, v);
      assert.ok(t.includes(`${L.VALORES[v].nombre}: ${s.length} veces<`), v);
      const puntos = [...t.matchAll(/<button type="button" class="be-clinica__vez"([^>]*)>/g)].map((m) => m[1]);
      assert.deepEqual(puntos.map((p) => p.includes('aria-pressed="true"')), s.map((_, i) => i === s.length - 1));
      assert.deepEqual(puntos.map((p) => p.includes('data-fuera')), s.map((p) => p.lugar.startsWith('por-')));
      assert.equal(veces(t, 'be-clinica__franja'), s.filter((p) => p.rango && p.rango.desde !== null && p.rango.hasta !== null).length);
      assert.ok(t.includes(`<strong>${L.escrito(v, s.at(-1))}</strong>`));
      assert.equal(/Filtrado estimado/.test(t), v === 'creatinina');
      assert.equal(/Con qué se compara/.test(t), v !== 'peso');
      assert.equal(/La pesó/.test(t), v === 'peso');
      assert.match(t, /aria-label="La vez siguiente" disabled/);
      assert.doesNotMatch(t, /aria-label="La vez anterior" disabled/);
    }
  });
  it('sin un valor cargado lo dice, y con uno solo no compara', () => {
    assert.match(enElTiempo(armar(hecho('x', '2026-06-10')), 'creatinina'), /No hay ningún valor cargado[\s\S]*Hay un solo valor/);
    const limites = (t) => [...t.matchAll(/be-clinica__limite[^>]*>([^<]+)</g)].map((m) => m[1]);
    const t = enElTiempo(armar(medido('x', '2026-06-10', { creatinina: { valor: 1, rango: { desde: null, hasta: 1.1 } } })), 'creatinina');
    assert.match(t, /Creatinina: 1 vez</);
    assert.match(t, /Hay un solo valor: no se puede comparar/);
    assert.match(t, /No hay nada más cargado en esos días/);
    assert.doesNotMatch(t, /be-clinica__franja/, 'de medio rango no se dibuja una franja');
    assert.deepEqual(limites(t), ['1,10']);
    assert.deepEqual(limites(enElTiempo(armar(medido('x', '2026-06-10', { pcr: { valor: 2, rango: { desde: 0, hasta: 5 } } })), 'pcr')), ['5'], 'el cero no es un límite');
  });
  it('lo de alrededor dice a cuántos días, y hasta dónde se miró', () => {
    const t = enElTiempo(armar(medido('x', '2026-06-10', { creatinina: { valor: 1 } }), hecho('igual', '2026-06-10'), hecho('antes', '2026-06-09'), hecho('despues', '2026-06-12')), 'creatinina');
    for (const dice of ['igual</strong><span>Clínica médica · El mismo día<', 'antes</strong><span>Clínica médica · 1 día antes<', 'despues</strong><span>Clínica médica · 2 días después<']) assert.ok(t.includes(dice), dice);
    assert.doesNotMatch(t, /No hay nada más cargado/);
    // Sesenta días después del 1 de noviembre es hoy, 31 de diciembre: se miró entero. Del 2, no.
    const hasta = (f) => /después, hasta el 31 dic 2026/.test(enElTiempo(armar(medido('x', f, { creatinina: { valor: 1 } })), 'creatinina'));
    assert.deepEqual(['2026-11-01', '2026-11-02'].map(hasta), [false, true]);
  });
  it('«Lo miró» vale para ese análisis y ese valor, no para otro', () => {
    const con = (reviso) =>
      enElTiempo(armar(medido('a', '2026-05-01', { creatinina: { valor: 1.2 }, pcr: { valor: 3 } }), medido('b', '2026-06-01', { creatinina: { valor: 1.3 }, pcr: { valor: 3 } }), hecho('mira', '2026-06-20', { reviso: [reviso] })), 'creatinina');
    assert.match(con({ hecho: 'b', valor: 'creatinina' }), /Lo miró Irene Sosa, de Clínica médica, el 20 jun 2026/);
    for (const otro of [{ hecho: 'a', valor: 'creatinina' }, { hecho: 'b', valor: 'pcr' }]) assert.match(con(otro), /Ninguna consulta lo nombra/);
  });
  it('explicar abre en el riñón, sobre el cuerpo y en el último análisis', () => {
    const t = pintar(PANTALLA.Explicar, {});
    assert.match(t, /id="clinica-escena">Cuánta sangre limpian los riñones</);
    assert.match(t, /<strong>1,24<\/strong> mg\/dl/);
    assert.match(t, /Encendido: Los riñones, desde atrás/);
    assert.doesNotMatch(t, /lamina--dentro|No pudimos armar/);
    assert.equal(veces(t, 'aria-label="El tendón del hombro"'), 1);
    assert.match(t, /aria-label="El tendón del hombro"[^>]*>Tendón</);
    assert.match(t, />Creatinina</);
    const conjunto = pintar(PANTALLA.ElConjunto, { escena: E.elConjunto(historia), elegir: null });
    assert.match(conjunto, /Encendido: El corazón, las arterias, el estómago y los riñones/);
    for (const x of [t, conjunto]) assert.doesNotMatch(x, /be-clinica__aro/, 'el aro dice cuánto va: sin nada que recorrer, no está');
  });
  it('el aro está solo donde hay un avance, y su punto lo dice', () => {
    const cuerpo = (mas) => pintar(PANTALLA.Cuerpo, { mira: L.ENTERO, ...mas });
    assert.doesNotMatch(cuerpo({}), /be-clinica__aro|be-clinica__punto/);
    assert.match(cuerpo({ avance: 0 }), /be-clinica__aro[^]*rotate\(0deg\)/);
    assert.match(cuerpo({ avance: 0.25 }), /be-clinica__aro[^]*rotate\(90deg\)/);
  });
  it('el pie de cada dibujo dice contra qué se compara, y nada que no esté dibujado', () => {
    const pie = (id, i) => {
      const e = E.lasEscenas(historia).find((x) => x.id === id);
      const t = pintar(PANTALLA.PorDentro, { escena: e, esta: e.veces.at(i), primera: e.veces[0] });
      assert.match(t, /<svg/);
      return />([^<]*)<\/p>/.exec(t)?.[1] ?? null;
    };
    medir(480, 448);
    assert.equal(pie('filtro', -1), 'Entre las líneas cortadas, el promedio de 60 a 69 años: 85.');
    assert.equal(pie('oxigeno', 0), 'En 100 ml de sangre.');
    assert.match(pie('oxigeno', -1), /Con borde cortado, lo que llevaba el 14 ago 2023/);
    assert.match(pie('tendon', 0), /el informe no lo dice/);
    assert.match(pie('tendon', -1), /las dos medidas del informe/);
    assert.equal(pie('orden', 0), null);
    medir(480, 0);
    const e = E.lasEscenas(historia)[0];
    assert.doesNotMatch(pintar(PANTALLA.PorDentro, { escena: e, esta: e.veces[0], primera: e.veces[0] }), /<svg/, 'sin la medida no se dibuja nada');
  });
  it('las fibras sueltas del tendón: con la punta medida hacen una curva; sin medirla quedan cortas y parejas', () => {
    const e = E.lasEscenas(historia).find((x) => x.id === 'tendon');
    const puntas = e.veces.map((v) => {
      const t = pintar(PANTALLA.Dibujo, { escena: e, w: 480, h: 448, rem: 16, esta: v, primera: e.veces[0] });
      assert.equal(/be-clinica__tejido" d="[^"]*C/.test(t), v.corrida !== null, 'la abertura tiene fondo solo si se midió');
      return [...t.matchAll(/be-clinica__fibra"[^>]* x2="([\d.]+)"/g)].map((m) => +m[1]);
    });
    const [sinMedir, medida] = puntas.map((p) => p.map((x) => Math.round(Math.max(...p) - x)));
    assert.deepEqual([...new Set(sinMedir)].sort((a, b) => a - b), [0, 10]);
    assert.equal(medida.indexOf(Math.max(...medida)), 5, 'la del medio es la que más se corrió');
    assert.ok(new Set(medida).size > 2);
  });
  const enElEquipo = (dato) => Q.losDelEquipo().map((uno) => ({ uno, ve: D.queVe(uno.quien, dato, C.HOY) }));
  const losBotones = (t) => [...t.matchAll(/class="be-reparte__quien" data-nivel="([^"]+)"(?: data-lado="([^"]+)")? aria-pressed="([^"]+)"[^>]*>.*?<span>([^<]+)<small>([^<]+)</g)].map((m) => m.slice(1));
  it('el equipo abre en la operación y el entrenador; el trazo llega solo a quien recibe algo', () => {
    medir(600, 560);
    const t = pintar(PANTALLA.Equipo, {});
    assert.ok(t.includes(`id="clinica-equipo">${C.DATOS[0].titulo}<`));
    assert.match(t, /be-clinica__recibe" data-nivel="indicaciones"><h3>Entrenamiento</);
    const todos = enElEquipo(C.DATOS[0]);
    const llega = todos.filter((x) => x.ve.nivel !== 'nada');
    assert.ok(llega.length < todos.length);
    assert.equal(veces(t, '<g data-llega=""'), llega.length);
    assert.equal(veces(t, 'be-reparte__trazo'), todos.length, 'a quien no le toca también sale, y se corta');
    assert.equal(veces(t, 'be-reparte__corte'), todos.length - llega.length, 'y se marca dónde');
    assert.equal(veces(t, 'data-elegido=""'), 1);
    assert.match(t, /Encendido: El supraespinoso derecho/);
    assert.doesNotMatch(t, /be-clinica__aro|be-clinica__manejo/, 'acá no hay nada que recorrer');
    const botones = losBotones(t);
    assert.equal(botones.length, todos.length);
    assert.deepEqual(botones.filter((b) => b[2] === 'true').map((b) => b[3]), ['Entrenamiento']);
    assert.deepEqual(botones.map((b) => b[1]), botones.map((_, i) => (i < botones.length / 2 ? 'izquierda' : 'derecha')));
    assert.deepEqual(botones.map((b) => b[4]), todos.map((x) => Q.loQueLlega(x.uno, x.ve)));
    // Un punto antes de que entren los dos lados van los nombres solos, y dicen lo mismo.
    medir(PANTALLA.ENTRAN_LOS_DOS_LADOS * 16, 560);
    assert.match(pintar(PANTALLA.Equipo, {}), /be-reparte__trazo/);
    medir(PANTALLA.ENTRAN_LOS_DOS_LADOS * 16 - 1, 560);
    const solos = pintar(PANTALLA.Equipo, {});
    assert.doesNotMatch(solos, /be-reparte__trazo|be-clinica__lamina/);
    assert.deepEqual(losBotones(solos).map((b) => b[4]), botones.map((b) => b[4]));
  });
  it('lo que llega es lo que dio el dominio: a quien ve una parte no se le escribe el dato entero', () => {
    for (const dato of C.DATOS)
      for (const { uno, ve } of enElEquipo(dato)) {
        const dice = Q.loQueLlega(uno, ve);
        if (ve.nivel === 'su-parte') assert.ok(dice === ve.titulo && dice !== dato.titulo, `${dato.id}, ${uno.id}`);
        else assert.ok(!dice.includes(dato.titulo));
        if (ve.nivel === 'nada' && uno.id !== 'direccion') assert.equal(dice, 'No le llega');
      }
  });
  it('a quien no le llega se le dice por qué, en una frase y con su motivo', () => {
    for (const dato of C.DATOS) for (const { uno, ve } of enElEquipo(dato)) assert.equal(pintar(PANTALLA.PorQue, { uno, dato }), pintar('p', { children: ve.nivel === 'nada' ? Q.porQueNoLeLlega(uno, dato) : uno.porQue }), `${dato.id}, ${uno.id}`);
    const de = (id, quien) => Q.porQueNoLeLlega(Q.losDelEquipo().find((u) => u.id === quien), C.DATOS.find((d) => d.id === id));
    for (const dato of C.DATOS) {
      const todos = enElEquipo(dato);
      const no = todos.filter((x) => x.ve.nivel === 'nada');
      for (const { uno } of no) assert.match(Q.porQueNoLeLlega(uno, dato), /^[A-ZÁÉÍÓÚ][^.]+\.$/, `${dato.id}, ${uno.id}`);
      const juntos = Q.aQuienNo(todos, dato);
      assert.deepEqual(juntos.flatMap((s) => s.quienes.toLowerCase().split(/, | y /)).sort(), no.map((x) => x.uno.nombre.toLowerCase()).sort(), 'cada uno una sola vez');
      assert.equal(new Set(juntos.map((s) => s.porQue)).size, juntos.length);
    }
    // Lo que la persona eligió manda sobre atenderla.
    assert.equal(de('animo', 'cardiologia'), 'Nora eligió que lo vea solo Clínica médica.');
    assert.equal(de('animo', 'hija'), 'Nora eligió que lo vea solo Clínica médica.');
    assert.match(de('animo', 'otra'), /el título no alcanza/);
    assert.match(de('creatinina', 'hija'), /le dio permiso para ver sus operaciones y lo que toma/);
    assert.match(de('creatinina', 'kinesiologia'), /no es del movimiento/);
    assert.match(de('creatinina', 'entrenador'), /no hay ninguna indicación firmada/);
  });
  it('el dibujo del tendón no llega a los renglones de abajo', () => {
    const tendon = E.lasEscenas(historia).find((e) => e.id === 'tendon');
    for (const [w, h, rem] of [[280, 264, 16], [350, 422, 16], [310, 544, 21], [477, 500, 16]]) {
      const t = pintar(PANTALLA.Dibujo, { escena: tendon, w, h, rem, esta: tendon.veces.at(-1), primera: tendon.veces[0] });
      const [, x, arriba, , , , , abajo] = /be-clinica__hueso" d="M([\d.]+) ([\d.]+)C([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)Z/.exec(t).map(Number);
      assert.ok(arriba >= 54 - 1e-6 && abajo <= h - rem * 4 + 1e-6 && x < w, `${w}: de ${arriba} a ${abajo}`);
    }
  });
  it('el trazo sale del lugar del cuerpo, llega al borde de cada nombre y, si no le toca, se corta antes', () => {
    for (const [w, h, rem] of [[640, 585, 16], [470, 585, 16], [390, 520, 16], [372, 520, 16]])
      for (const parte of [...Object.values(Q.DE_QUE_PARTE), null]) {
        const R = PANTALLA.elReparto(w, h, rem, 14, parte);
        assert.ok(R.porMetro * 1.74 <= h && R.porMetro * 0.62 <= w - R.ancho * 2, 'el cuerpo entra entre los nombres');
        for (const l of R.lugares) {
          assert.deepEqual(l.curva[0], R.sale);
          assert.equal(l.curva[3][0], l.lado === 'izquierda' ? R.ancho : w - R.ancho);
          const corta = PANTALLA.hastaAca(l.curva, PANTALLA.SE_CORTA)[3];
          assert.ok(Math.abs(corta[0] - l.curva[3][0]) > 20, 'se nota que no llegó');
        }
        assert.ok(R.lugares[1].fila - R.lugares[0].fila >= 62, 'cada nombre tiene su renglón');
      }
    const [x, y] = PANTALLA.elReparto(640, 585, 16, 14, Q.DE_QUE_PARTE.hombro).sale;
    assert.ok(x < 320 && y < 585 * 0.35, 'el hombro derecho de ella: a la izquierda de quien mira, y arriba');
  });
  it('quién la atiende y quién no', () => {
    assert.deepEqual(Q.losDelEquipo().filter((u) => !u.quien.laAtiende).map((u) => u.id), ['otra', 'hija', 'direccion']);
  });
  it('el eje: números redondos, los bordes incluidos, y aire arriba y abajo', () => {
    const serie = (...v) => v.map((valor, i) => ({ valor, fecha: `202${i + 1}-03-10`, rango: null }));
    const marcas = (...v) => L.trazado(serie(...v)).marcas;
    assert.deepEqual(marcas(10, 20), [10, 12, 14, 16, 18, 20]);
    assert.deepEqual(marcas(10, 16), [10, 11, 12, 13, 14, 15, 16]);
    assert.deepEqual(marcas(100, 150), [100, 110, 120, 130, 140, 150]);
    assert.deepEqual(marcas(100, 160), [100, 110, 120, 130, 140, 150, 160]);
    assert.deepEqual(L.trazado(D.serieDe(historia, 'peso')).marcas, [55, 60, 65, 70, 75]);
    const igual = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} y ${b}`);
    const t = L.trazado(serie(10, 20));
    igual(t.y(10), 0.14 / 1.28);
    igual(t.y(20), 1.14 / 1.28);
    // De 62,1 a 68,4 la escala abarca 26,1 kilos: el 40 por ciento de 65,25.
    const p = L.trazado(D.serieDe(historia, 'peso'));
    igual(p.y(52.2), 0.14 / 1.28);
    igual(p.y(78.3), 1.14 / 1.28);
    igual(L.trazado([{ valor: 5, fecha: '2026-03-10', rango: { desde: 5, hasta: null } }]).y(5.7), 1);
    assert.ok(Number.isFinite(L.trazado(serie(0)).y(0)));
    const conMarcas = (rango) => L.trazado([{ valor: 5, fecha: '2026-03-10', rango }, { valor: 9, fecha: '2026-04-10', rango }]).marcas.length > 0;
    assert.deepEqual([{ desde: null, hasta: null }, { desde: 4, hasta: null }, { desde: null, hasta: 9 }].map(conMarcas), [true, false, false]);
    assert.deepEqual(L.trazado(serie(1), '2023-01-01').anios, ['2022-01-01', '2023-01-01']);
    assert.equal(L.trazado([]), null);
  });
  it('el mismo peso dos veces se dice así, ni más ni menos', () => {
    const dice = (...kg) => L.comoCambio(armar(...kg.map((valor, i) => hecho(`p${i}`, `202${5 + i}-03-10`, { valores: { peso: { valor } } }))), 'peso')[0].dice;
    assert.equal(dice(60, 60), 'De 60,0 a 60,0 kg: el mismo peso.');
    assert.equal(dice(60, 62), 'De 60,0 a 62,0 kg: 2,0 kg más.');
    assert.equal(dice(60, 59), 'De 60,0 a 59,0 kg: 1,0 kg menos.');
  });
  it('el día que empieza un remedio, y el que cambia la dosis, ya cuentan', () => {
    for (const r of C.TOMA) assert.ok(L.loQueTomaba(r.desde).some((x) => x.nombre === r.nombre), r.nombre);
    assert.equal(L.loQueTomaba('2026-03-08').at(-1).dosis, '600 mg cada 8 horas, por 7 días', 'el último día también cuenta');
    for (const dia of ['2026-03-09', '2026-06-15', '2026-09-27']) {
      assert.ok(!L.loQueTomaba(dia).some((x) => x.nombre === 'Ibuprofeno'), `${dia}: no se dice que lo tomaba`);
      assert.deepEqual(L.loQueNoSeSabe(dia), ['No se sabe si tomaba ibuprofeno: entre el 8 mar 2026 y el 28 sept 2026 ningún papel lo dice.']);
      assert.equal(L.tomabaEseDia(historia, dia).find((x) => x.nombre === 'Ibuprofeno').dosis, L.NO_SE_SABE);
    }
    for (const dia of ['2026-03-01', '2026-03-02', '2026-09-28', C.HOY]) assert.deepEqual(L.loQueNoSeSabe(dia), [], dia);
    for (const r of C.TOMA.filter((x) => x.cambia)) assert.equal(L.loQueTomaba(r.cambia.fecha).find((x) => x.nombre === r.nombre).dosis, r.cambia.dosis);
  });
  it('cada dosis está en un papel de ese remedio, y la que no está se dice que no está', () => {
    for (const r of C.TOMA) {
      const papeles = r.de.map((id) => C.HECHOS.find((h) => h.id === id));
      assert.equal(papeles.map((h) => h.fecha).sort()[0], r.desde, `${r.nombre} empieza con su primer papel`);
      for (const d of [r.dosis, r.cambia?.dosis].filter(Boolean)) {
        const cuanto = /^(\d+) (mg|µg)/.exec(d);
        if (!cuanto) assert.match(d, /sin dosis anotada/);
        // «Pasa de 50 a 75 µg»: la unidad va una sola vez.
        else assert.ok(papeles.some((h) => new RegExp(`\\b${cuanto[1]}\\b[^.;]*${cuanto[2]}`).test(h.texto)), `${r.nombre}: ningún papel dice ${cuanto[0]}`);
      }
    }
    const i = C.TOMA.find((r) => r.nombre === 'Ibuprofeno');
    assert.equal(D.diasEntre(i.desde, i.hasta) + 1, Number(/por (\d+) días/.exec(i.dosis)[1]), 'siete días, con el primero');
    assert.ok(C.HECHOS.find((h) => h.id === 'guardia').texto.includes(i.dosis.replace(',', '')));
  });
  it('la hoja, el tiempo, los cruces y los días leen la misma lista', () => {
    const nombres = C.TOMA.map((r) => r.nombre);
    assert.deepEqual(C.HOJA.find((b) => b.titulo === 'Lo que toma').renglones.map((r) => r.nombre), nombres);
    const t = enElTiempo(historia, 'creatinina');
    assert.deepEqual([...t.matchAll(/<li><span>([^<]+)<\/span><span class="be-clinica__barra"/g)].map((m) => m[1]), nombres);
    assert.deepEqual(L.tomabaEseDia(historia, C.HOY).map((x) => x.nombre), nombres);
    const barra = (n) => t.split(`<span>${n}</span><span class="be-clinica__barra"`)[1].split('</li>')[0];
    assert.equal(barra('Ibuprofeno').split('<i ').length - 1, 2, 'la barra se corta: en el medio no se sabe');
    assert.match(barra('Ibuprofeno'), /right:\d/);
    assert.match(barra('Levotiroxina'), /<b /);
  });
  it('un pedido que no está en la lista le toca a quien lo hizo; si lo anotó la persona, a clínica médica', () => {
    const toca = (area) => {
      const suyo = area === 'persona' ? { origen: 'lo-anoto', clase: 'anotacion' } : {};
      return L.loAbierto(armar(hecho('p', '2026-12-01', { autor: { nombre: 'Alguien', area }, ...suyo, pide: [{ id: 'nuevo', que: 'Un estudio', antesDe: null }] }))).find((a) => a.id === 'nuevo').toca;
    };
    assert.deepEqual(['cardiologia', 'persona'].map(toca), ['cardiologia', 'clinica']);
  });
  it('dos resultados iguales no son «menos» ni «más», y con uno solo no hay con qué comparar', () => {
    const conEstos = (...n) => E.lasEscenas(armar(...n.map((v, i) => medido(`r${i}`, `202${5 + i}-03-10`, { creatinina: { valor: v / 10, trazable: true }, hemoglobina: { valor: v + 2 }, tsh: { valor: v } }))));
    const cuenta = (l, id) => {
      const e = l.find((x) => x.id === id);
      return [e.cuenta(e.veces.at(-1), e.veces[0]).join(' '), e.dicho(e.veces.at(-1), e.veces[0])];
    };
    const iguales = conEstos(10, 10);
    assert.doesNotMatch(cuenta(iguales, 'oxigeno')[0], /Ahora es menos/);
    // La misma creatinina un año después da un filtrado un poco menor, por la edad: en el mismo año da igual.
    const mismoAnio = E.lasEscenas(armar(medido('a', '2026-03-10', { creatinina: { valor: 1, trazable: true } }), medido('b', '2026-03-20', { creatinina: { valor: 1, trazable: true } })));
    assert.doesNotMatch(cuenta(mismoAnio, 'filtro')[0], /Ahora es menos/);
    assert.match(cuenta(iguales, 'orden')[0], /igual que en el primero/);
    assert.match(cuenta(conEstos(10, 9), 'orden')[0], /más suave que en el primero/);
    assert.match(cuenta(conEstos(10, 11), 'orden')[0], /más fuerte que en el primero/);
    const sola = conEstos(10);
    for (const [id, dice] of [['filtro', /En esta fecha dio/], ['oxigeno', /En esta fecha podían llevar/], ['orden', /En esta fecha la orden era/]]) {
      assert.equal(sola.find((e) => e.id === id).veces.length, 1);
      assert.match(cuenta(sola, id)[0], dice);
      assert.doesNotMatch(cuenta(sola, id).join(' '), /primer|último análisis/);
      assert.doesNotMatch(cuenta(iguales, id)[0], dice);
      assert.match(cuenta(iguales, id)[1], /La primera vez, el 10 mar 2025/);
    }
    assert.deepEqual(E.lasEscenas(armar(hecho('x', '2026-03-10'))).slice(0, 3).map((e) => e.veces.length), [0, 0, 0]);
  });
  it('riñón y presión: sin dos creatininas no dice que algo haya coincidido', () => {
    const cuenta = (...n) => E.elConjunto(armar(hecho('x', '2025-01-01'), ...n.map((v, i) => medido(`r${i}`, `202${5 + i}-03-10`, { creatinina: { valor: v } })))).cuenta;
    assert.deepEqual([[], [1], [1, 1.2]].map((n) => cuenta(...n).length), [4, 4, 5]);
    assert.ok(![...cuenta(), ...cuenta(1)].some((c) => /coincid/.test(c)));
  });
});

describe('contárselo', () => {
  const escenas = Object.fromEntries(E.lasEscenas(historia).map((x) => [x.id, x]));
  const conjunto = E.elConjunto(historia);
  const ultima = (e) => e.pasos(e.veces.at(-1), e.veces[0]);
  const todas = [...Object.values(escenas).map((e) => [e, ultima(e), [e.veces.at(-1), e.veces[0]]]), [conjunto, conjunto.pasos, []]];
  const [w, h] = [1480, 510];
  const lugar = P.losLugares(w, h, 16);
  const medir = (ancho, alto) => {
    globalThis.LA_MEDIDA = { ancho, alto, rem: 16, ventana: 800 };
  };
  const entera = ([escena, pasos, veces]) => pintar(PANTALLA.Contar, { escena, pasos, veces, alCerrar: () => {} });
  globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
  const col = { ahora: '#0000a1', texto: '#0000b2', linea: '#0000c3', borde: '#0000d4', superficie: '#0000e5', loza: '#0000f6' };
  /** Pinta un paso ya quieto y anota qué se dibujó: cada trazo con su color, su grosor, si va cortado y por dónde pasa. */
  const dibujar = (e, m, { t = 0, esta = true, donde = null, memoria = {} } = {}) => {
    const hizo = [];
    let camino = [];
    let corte = [];
    const color = (x) => (typeof x === 'string' ? x : x.de);
    const c = new Proxy({ globalAlpha: 1 }, {
      get: (o, k) => {
        if (k in o) return o[k];
        if (k === 'beginPath') return () => (camino = []);
        if (k === 'setLineDash') return (d) => (corte = d);
        if (k === 'createLinearGradient') return () => { const g = { de: '', addColorStop: (_, x) => (g.de = x.slice(0, 7)) }; return g; };
        if (['moveTo', 'lineTo', 'arc', 'ellipse', 'bezierCurveTo', 'rect'].includes(k)) return (...a) => camino.push([k, ...a]);
        if (k === 'fillRect') return (...a) => hizo.push({ que: 'caja', color: color(o.fillStyle).slice(0, 7), corte: [], a });
        if (k === 'fill' || k === 'stroke') return (p) => hizo.push({ que: k, color: color(k === 'fill' ? o.fillStyle : o.strokeStyle).slice(0, 7), grosor: o.lineWidth, corte, corrida: o.lineDashOffset, ve: o.globalAlpha, camino: p ? p.d : camino });
        return () => {};
      },
      set: (o, k, v) => ((o[k] = v), true),
    });
    const pintura = P.PINTURAS[e.id];
    pintura.pinta({ c, w, L: lugar, t, col, veces: [e.veces.at(-1), e.veces[0]], m, memoria, donde }, pintura.quiere(m, esta));
    return hizo;
  };
  const conDibujo = (e, pasos = ultima(e)) => pasos.filter((p) => p.dibujo);
  const igual = (x, y, que = '') => assert.ok(Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y)), `${que} ${x} / ${y}`);

  it('dice las mismas palabras que la pantalla de atrás, en el mismo orden; aparte van solo las dos que ya estaban', () => {
    for (const e of Object.values(escenas)) for (const v of e.veces) assert.equal(e.pasos(v, e.veces[0]).filter((p) => !p.aparte).map((p) => p.dice).join(' '), e.cuenta(v, e.veces[0]).join(' '), e.id);
    assert.equal(conjunto.pasos.filter((p) => !p.aparte).map((p) => p.dice).join(' '), conjunto.cuenta.join(' '));
    for (const [e, pasos] of todas) {
      assert.deepEqual(pasos.filter((p) => p.aparte).map((p) => [p.aparte, p.dice]), [['encasa', e.enCasa], ['pregunta', e.preguntale]], e.nombre);
      assert.equal(pasos.at(-1).aparte, 'pregunta', 'la última es para que hable ella');
      assert.equal(pasos.at(-1).cuerpo.foco, undefined, 'y con el cuerpo entero');
      assert.equal(new Set(pasos.map((p) => p.dice)).size, pasos.length);
      for (const p of pasos) assert.ok(p.dice.length <= 100, `${p.dice.length}: ${p.dice}`);
    }
    const filtro = ultima(escenas.filtro);
    assert.equal(filtro.findIndex((p) => p.aparte === 'encasa'), 2, 'la canilla va después de la sangre y antes del número');
    assert.deepEqual(filtro.map((p) => p.parte), ['En el cuerpo', 'Por dentro', 'Por dentro', '24 nov 2026', '24 nov 2026', '14 ago 2023', '24 nov 2026', 'En el cuerpo', 'En el cuerpo']);
  });
  it('no aparece nada de lo que es para quien atiende', () => {
    medir(w, h);
    for (const una of todas) {
      const [e] = una;
      const t = entera(una).replace(/&quot;/g, '"');
      for (const x of [e.noDecir, e.porQueNo, e.elDibujo, ...e.fuentes.flatMap((f) => [f.texto, f.url])]) assert.ok(!t.includes(x), x);
      assert.doesNotMatch(t, /Mejor no|De dónde sale|href=/);
    }
  });
  it('el lector oye una sola frase: las otras guardan el lugar, escondidas; y la de casa va con su letra', () => {
    medir(w, h);
    for (const una of todas) {
      const [, pasos] = una;
      const t = entera(una);
      const frases = [...t.matchAll(/<p [^>]*be-contar__(lugar|frase)"([^>]*)>(?:<span>)?([^<]+)/g)].map((m) => [m[1], /aria-hidden="true"/.test(m[2]), m[3]]);
      assert.deepEqual(frases.filter((f) => !f[1]), [['frase', false, pasos[0].dice]]);
      assert.equal(frases.length, pasos.length + 1);
      assert.equal(t.split('aria-live').length - 1, 1);
      assert.equal(t.split('be-contar__lugar" data-aparte="encasa"').length - 1, 1);
      assert.match(t, /aria-label="Anterior" aria-disabled="true"/);
      assert.match(t, /aria-label="Siguiente" aria-describedby="[^"]+-frase" aria-disabled="false"/);
    }
    assert.match(entera(todas[0]), /role="img" aria-label="En el cuerpo\. Encendido: Los riñones, desde atrás\."/);
    assert.match(entera(todas[2]), /aria-label="En el cuerpo\. Encendido: La tiroides, en el cuello\."/);
  });
  it('una fecha no se parte en dos renglones', () => {
    medir(w, h);
    assert.match(entera(todas[2]), /del 15\u00a0jun\u00a02026, la orden es de 6,8\./);
  });
  it('no está a la vista ningún número antes de decirlo, y cada uno va con su fecha', () => {
    const lee = (e, p) => `${p.parte}|${pintar(PANTALLA.LoEscrito, { id: e.id, unidad: e.unidad, muestra: p.dibujo, lugares: lugar, w, h, veces: e.veces }).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')}`;
    const va = (id) => conDibujo(escenas[id]).map((p) => lee(escenas[id], p));
    const P60 = 'Promedio de 60 a 69 años: 85|';
    assert.deepEqual(va('filtro'), ['Por dentro|', 'Por dentro|', ...[['24 nov 2026', 49, '1,24', ''], ['24 nov 2026', 49, '1,24', P60], ['14 ago 2023', 87, '0,78', P60], ['24 nov 2026', 49, '1,24', `${P60}14 ago 2023: 87|`]].map(([f, n, papel, mas]) => `${f}||${n}|ml/min/1,73 m²|Creatinina|${papel} mg/dl|${f}|${mas}`)], 'al lado de lo que se estima, el número de su papel y su fecha');
    assert.deepEqual(va('oxigeno'), ['Por dentro|', 'Por dentro|', ...['24 nov 2026||15,7|', '14 ago 2023||17,6|', ...Array(3).fill('24 nov 2026||15,7|')].map((x, i) => `${x}ml de oxígeno en 100 ml de sangre|Hemoglobina: ${i === 1 ? '13,1' : '11,7'} g/dl|${i > 1 ? '14 ago 2023: 17,6|' : ''}`)], 'al lado de la cuenta, el número que está en su papel');
    assert.deepEqual(va('orden'), ['En el cuerpo|', ...Array(3).fill('En el cuerpo||Respuesta: sin medir|'), '15 jun 2026||6,8|mUI/l|Respuesta: sin medir|', '15 jun 2026||6,8|mUI/l|Respuesta: sin medir|14 ago 2023: 2,6|', '15 jun 2026||6,8|mUI/l|Respuesta: sin medir|']);
    assert.deepEqual(va('tendon'), ['Por dentro|', 'Por dentro|', '9 jun 2026||16|mm|', '9 jun 2026||16|mm|12|mm|']);
    assert.deepEqual(ultima(escenas.filtro).slice(1, 7).map((p) => PANTALLA.loQueMuestra(escenas.filtro, p)), [
      'Cuánta sangre limpian los riñones.',
      'Cuánta sangre limpian los riñones.',
      '49 ml/min/1,73 m². Creatinina: 1,24 mg/dl, el 24 nov 2026.',
      '49 ml/min/1,73 m². Creatinina: 1,24 mg/dl, el 24 nov 2026. El promedio de 60 a 69 años es 85.',
      '87 ml/min/1,73 m². Creatinina: 0,78 mg/dl, el 14 ago 2023. El promedio de 60 a 69 años es 85.',
      '49 ml/min/1,73 m². Creatinina: 1,24 mg/dl, el 24 nov 2026. El promedio de 60 a 69 años es 85. La primera vez, el 14 ago 2023, 87.',
    ]);
    const dicho = (id, n = -1) => PANTALLA.loQueMuestra(escenas[id], conDibujo(escenas[id]).at(n));
    assert.equal(dicho('oxigeno'), '15,7 ml de oxígeno en 100 ml de sangre. Hemoglobina: 11,7 g/dl. La primera vez, el 14 ago 2023, 17,6.');
    assert.equal(dicho('orden'), 'La orden es de 6,8 mUI/l. La respuesta de la tiroides está sin medir.');
    assert.equal(dicho('orden', -2), 'La orden es de 6,8 mUI/l. La primera vez, el 14 ago 2023, 2,6. La respuesta de la tiroides está sin medir.');
    assert.equal(dicho('tendon'), 'Abertura de 16 mm junto al hueso. La punta, corrida 12 mm hacia adentro.');
  });
  it('hasta llegar no aparece nada, y cada cosa aparece con su frase', () => {
    for (const e of Object.values(escenas)) for (const p of conDibujo(e)) for (const [k, v] of Object.entries(P.PINTURAS[e.id].quiere(p.dibujo, false))) if (!['ancho', 'lleva', 'fuerza'].includes(k)) assert.equal(v, 0, `${e.id} ${k}`);
    const hay = (id, ...claves) => conDibujo(escenas[id]).map((p) => { const v = P.PINTURAS[id].quiere(p.dibujo, true); return claves.filter((k) => v[k]).join(' '); });
    assert.deepEqual(hay('filtro', 'entra', 'mide', 'promedio', 'huella'), ['entra', 'entra', 'mide', 'mide promedio', 'mide promedio', 'mide promedio huella']);
    assert.deepEqual(hay('oxigeno', 'pasan', 'llegan', 'antes', 'viaje'), ['pasan', 'llegan', 'llegan', 'llegan', 'llegan antes', 'llegan antes viaje', 'llegan antes']);
    assert.deepEqual(hay('orden', 'vuelta', 'reves', 'otra', 'falta'), ['', 'vuelta', 'vuelta', 'vuelta reves', 'vuelta', 'vuelta otra', 'vuelta otra falta']);
    assert.deepEqual(hay('tendon', 'abre', 'mide', 'corre'), ['', 'abre', 'abre mide', 'abre mide corre']);
  });
  it('el riñón: las dos fechas y el promedio, a la misma escala y desde cero; de la otra fecha, solo lo que sobra por fuera', () => {
    const e = escenas.filtro;
    const pasos = conDibujo(e).slice(2);
    const porUno = (lugar.r * P.ANCHO) / 87;
    for (const { dibujo: m } of pasos) {
      const hizo = dibujar(e, m);
      const cajas = hizo.filter((x) => x.que === 'caja' && x.color === col.ahora && x.a[3] > 2).map((x) => x.a);
      igual(cajas[0][3] / porUno, m.vez.dibujo, 'la corriente');
      igual(cajas[0][1] + cajas[0][3] / 2, lugar.y);
      const lineas = hizo.filter((x) => x.color === col.texto && x.corte.length);
      assert.equal(lineas.length, m.con.includes('promedio') ? 2 : 0);
      if (lineas.length) igual((lineas[1].camino[0][2] - lineas[0].camino[0][2]) / porUno, 85, 'el promedio');
      assert.equal(cajas.length, m.otra ? 3 : 1);
      if (!m.otra) continue;
      const [ahora, arriba, abajo] = cajas;
      igual(arriba[1] + arriba[3], ahora[1], 'termina donde empieza la de ahora');
      igual(abajo[1], ahora[1] + ahora[3]);
      igual((abajo[1] + abajo[3] - arriba[1]) / porUno, 87, 'y con ella suma lo de la otra vez');
      assert.ok(lineas.every((l) => l.camino[0][1] >= arriba[0] + arriba[2] - 1e-6), 'el promedio empieza donde eso termina: no se confunden');
    }
  });
  it('la velocidad no es un dato: los puntos van igual de rápido y de separados con cualquier número', () => {
    const filas = (i, t) => dibujar(escenas.filtro, { vez: escenas.filtro.veces[i], otra: null, con: ['numero'] }, { t }).filter((x) => x.corte[0] === 0);
    const [a, b] = [filas(0, 0), filas(1, 0)];
    assert.ok(a.length > b.length && b.length >= 3, `${a.length} y ${b.length}`);
    assert.deepEqual(new Set([...a, ...b].map((x) => x.corte[1])), new Set([20]));
    for (const i of [0, 1]) igual(filas(i, 0)[0].corrida - filas(i, 900)[0].corrida, 20);
  });
  it('la sangre: una bolita por mililitro, la última hasta donde llega, y cortadas las que había la primera vez', () => {
    const e = escenas.oxigeno;
    const cuenta = (m) => {
      const hizo = dibujar(e, m);
      const globulos = hizo.filter((x) => x.que === 'stroke' && x.camino[0]?.[0] === 'ellipse');
      return [globulos.filter((x) => !x.corte.length).length, globulos.filter((x) => x.corte.length && x.ve > 0).length, hizo.filter((x) => x.que === 'fill' && x.camino[0]?.[0] === 'arc').map((x) => x.camino[0][3])];
    };
    const [a, b] = e.veces;
    const con = ['cuenta', 'numero'];
    const [n, antes, cargas] = cuenta({ vez: b, otra: a, con });
    assert.deepEqual([n, antes, cargas.length], [16, 2, 16]);
    igual((cargas.at(-1) / cargas[0]) ** 2, 0.7, 'la última lleva 0,7');
    assert.deepEqual(cuenta({ vez: a, otra: null, con }).slice(0, 2), [18, 0]);
    assert.deepEqual(cuenta({ vez: b, otra: null, con }).slice(0, 2), [16, 0], 'sin la otra fecha no hay lugares vacíos');
    for (let i = 0; i < 18; i++) {
      const { x, y, cada } = P.laBolita(i, lugar);
      assert.ok(Math.hypot(Math.abs(x - lugar.x) + cada / 2, Math.abs(y - lugar.y) + cada / 2) < lugar.r);
    }
  });
  it('la tiroides: la fuerza de la orden es el número, y lo que no se midió no lleva puntos', () => {
    const e = escenas.orden;
    const [a, b] = e.veces;
    const van = (m, color) => dibujar(e, m).filter((x) => x.camino.length === 1 && x.camino[0][0] === 'arc' && x.camino[0][3] < 5 && x.color === color && x.ve >= 0).length;
    const con = ['vuelta', 'numero'];
    igual(van({ vez: b, otra: a, con }, col.ahora), Math.ceil(6.8 * P.PUNTOS_POR_UNIDAD));
    igual(van({ vez: b, otra: a, con }, col.texto), Math.ceil(2.6 * P.PUNTOS_POR_UNIDAD));
    const respuesta = dibujar(e, { vez: b, otra: null, con }).filter((x) => x.color === col.texto);
    assert.ok(respuesta.length === 1 && respuesta[0].corte.length === 2, 'una sola línea, cortada');
    assert.equal(dibujar(e, { vez: b, otra: null, con: [] }).filter((x) => x.color === col.texto).length, 0);
    const falta = dibujar(e, { vez: b, otra: a, con: [...con, 'falta'] });
    assert.ok(falta.filter((x) => x.camino[0]?.[0] === 'arc' && x.camino[0][3] < 5).every((x) => x.ve === 0), 'cambió la dosis y no se volvió a medir: la orden también queda sin puntos');
    assert.equal(falta.filter((x) => x.corte.length === 2).length, 2);
    // Sale de la hipófisis y llega a la tiroides, estén donde estén en ese cuadro.
    const donde = (pieza) => ({ hipofisis: { x: 700, y: 100, porMetro: 1, metros: 1 }, tiroides: { x: 720, y: 300, porMetro: 1, metros: 1 } })[pieza];
    const camino = dibujar(e, { vez: b, otra: null, con: [] }, { donde })[0].camino;
    assert.ok(Math.hypot(camino[0][1] - 700, camino[0][2] - 100) < 30 && Math.hypot(camino.at(-1)[1] - 720, camino.at(-1)[2] - 300) < 30);
  });
  it('el tendón: las medidas del informe a la misma escala, y sin la de la punta no se dibuja hasta dónde llega', () => {
    const e = escenas.tendon;
    const [eco, reso] = e.veces;
    const { x: hx, mm } = P.laLente(lugar, 1, e.veces);
    const medidas = (vez, con) => dibujar(e, { vez, otra: null, con }).filter((x) => x.que === 'stroke' && x.color === col.texto && !x.corte.length);
    const alto = (x) => x.camino.at(-1)[2] - x.camino.at(-2)[2];
    igual(alto(medidas(eco, ['abertura', 'numero'])[0]) / mm, 14);
    igual(alto(medidas(reso, ['abertura', 'numero'])[0]) / mm, 16);
    const [, corrida] = medidas(reso, ['abertura', 'numero', 'corrida']);
    igual((hx - corrida.camino[1][1]) / mm, 12);
    assert.equal(medidas(eco, ['abertura']).length, 0, 'la marca no está hasta que se dice el número');
    assert.ok(!E.lasEscenas(historia).find((x) => x.id === 'tendon').pasos(eco, eco).some((p) => p.dibujo?.con.includes('corrida')));
    const curva = (vez, con) => dibujar(e, { vez, otra: null, con }).some((x) => x.que === 'stroke' && x.color === col.ahora && x.grosor > 2);
    assert.equal(curva(eco, ['abertura', 'numero']), false);
    assert.equal(curva(reso, ['abertura', 'numero', 'corrida']), true);
    const otros = (v) => e.pasos(v, eco).find((p) => p.dice === v.losOtros).cuerpo.luz.length;
    assert.deepEqual([otros(eco), otros(reso)], [0, 3], 'los otros tendones se encienden solo si el estudio los nombra');
    assert.ok(P.laLente(lugar, 1, e.veces).mm > P.laLente(lugar, 0, e.veces).mm * 1.5, 'se acerca');
  });
  it('riñón y presión: el aro dice en qué parte va, y lo que coincidió nunca se ve encendido junto', () => {
    const p = conjunto.pasos;
    assert.deepEqual(p.slice(0, 7).map((x) => x.parte), ['El corazón', 'Las arterias', 'Los riñones', 'Los riñones', 'El estómago', 'Los riñones', 'En el cuerpo']);
    const coincide = p.slice(p.findIndex((x) => /^En tus papeles/.test(x.dice)), -1);
    assert.deepEqual(coincide.map((x) => x.cuerpo.luz), [['rinones'], ['estomago'], []]);
    assert.ok(coincide.every((x) => !x.cuerpo.late && !x.dibujo));
    assert.equal(new Set(coincide.map((x) => JSON.stringify([...x.cuerpo.luz, ...x.cuerpo.suave].sort()))).size, 1);
    for (const x of p) if (/estomago/.test(x.cuerpo.luz) && /rinones/.test(x.cuerpo.luz)) assert.doesNotMatch(x.dice, /creatinina|ibuprofeno, desde/);
    for (const x of p.slice(0, 6)) assert.ok(x.cuerpo.foco, 'cada frase va a un lugar');
  });
  it('el aro: un trazo por frase y el punto en la punta del de ahora; ni uno ni otro caen donde lo cruza el dibujo ni en el nombre', () => {
    for (const [ww, hh] of [[1480, 510], [390, 560], [320, 300]])
      for (const cruza of [null, P.ANCHO / 2]) {
        const L1 = P.losLugares(ww, hh, 16);
        const huecos = P.losHuecos(L1, 16, cruza);
        const tramos = P.losTramos(huecos);
        igual(tramos.reduce((s, [x, y]) => s + y - x, 0) + huecos.reduce((s, [x, y]) => s + y - x, 0), 1, 'los tramos y los huecos dan la vuelta entera');
        for (const partes of [5, 9, 14])
          for (let va = 0; va < partes; va++) {
            const t = pintar(PANTALLA.AroPorPartes, { partes, va, huecos, cruzado: true });
            assert.deepEqual([...t.matchAll(/data-va="(\w+)"/g)].map((m) => m[1]), Array.from({ length: partes }, (_, i) => (i < va ? 'dicho' : i === va ? 'ahora' : 'falta')));
            const punto = (+/rotate\(([\d.]+)deg/.exec(t)[1] / 360) % 1;
            assert.ok(huecos.every(([x, y]) => punto <= x + 1e-6 || punto >= y - 1e-6), `${partes} ${va}: ${punto}`);
            const puntas = [...t.replace(/<path class="be-contar__marcas[^>]*>/g, '').matchAll(/M(\S+) (\S+)A96 96 0 \d 1 (\S+) (\S+?)["M]/g)].flatMap((m) => [[+m[1], +m[2]], [+m[3], +m[4]]]).map(([x, y]) => (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1);
            assert.ok(puntas.length >= partes * 4 && puntas.every((q) => huecos.every(([x, y]) => q <= x + 1e-3 || q >= y - 1e-3)));
          }
        if (cruza) assert.ok(Math.sin((huecos[0][1] - 0.25) * 2 * Math.PI) * L1.r > (L1.r * P.ANCHO) / 2 + 8, 'el hueco es más ancho que lo que lo cruza');
      }
  });
  it('en cada pantalla el aro entra con su nombre, y lo que dice qué es cada línea no lo toca', () => {
    for (const [ww, hh, rem] of [[1480, 510, 16], [1230, 490, 16], [900, 500, 16], [412, 560, 16], [390, 560, 16], [390, 590, 32], [320, 300, 16]]) {
      const l = P.losLugares(ww, hh, rem);
      assert.ok(l.r * 2.1 < ww && l.y - l.r * 1.06 >= 0 && l.y + l.r + 12 <= hh, `${ww}×${hh}: ${l.r}`);
      if (ww < 1000) assert.ok(hh - (l.y + l.r * 1.06) <= 16, `${ww}: la frase va junto al dibujo`);
      const { x, k } = P.elRinon(l);
      assert.ok(Math.hypot(x - 0.55 * k - l.x, 0.6 * k) < l.r * 0.93 && Math.hypot(x - l.x, k) < l.r * 0.93);
      const ref = PANTALLA.dondeLaReferencia(l, ww, hh, 60);
      assert.ok(ref.left + ref.width <= ww && ref.width >= 190, `${ww}: ${ref.width}`);
      if (ww < 1000) assert.ok(hh - ref.bottom <= l.y - l.r * 1.06 && hh - ref.bottom >= 42, `${ww}×${hh}: arriba del aro, y entra`);
      else assert.ok(ref.left > l.x + l.r * 1.06 && ref.top + 42 <= hh && ref.width >= 250, 'al costado');
    }
    assert.ok(P.losLugares(1480, 510, 16).r > 225, 'lo más grande que entra');
  });
  it('el dibujo nace del órgano: afuera no se entró, adentro del todo, y siempre hacia el mismo lado', () => {
    assert.equal(PANTALLA.cuantoEntro(90, 90, 280), 0);
    assert.equal(PANTALLA.cuantoEntro(280, 90, 280), 1);
    assert.equal(PANTALLA.cuantoEntro(40, 90, 280), 0);
    const van = [100, 150, 200, 250].map((x) => PANTALLA.cuantoEntro(x, 90, 280));
    assert.deepEqual([...van].sort((x, y) => x - y), van);
    const pasos = ultima(escenas.filtro);
    const cambia = pasos.map((p) => PANTALLA.laCamara(p, true)).filter((c, i, l) => c !== l[i - 1]);
    assert.equal(cambia.length, 4, 'un viaje de ida y uno de vuelta: entre medio, la cámara no se mueve');
  });
  it('un valor que cambia sigue desde donde estaba', () => {
    const van = new Map();
    P.encaminar(van, { a: 10 }, 1000, false);
    assert.equal(P.porDonde(van.get('a'), 1000), 10);
    P.encaminar(van, { a: 20 }, 2000, false);
    const medio = P.porDonde(van.get('a'), 2200);
    assert.ok(medio > 10 && medio < 20);
    P.encaminar(van, { a: 0 }, 2200, false);
    igual(P.porDonde(van.get('a'), 2200), medio);
    assert.equal(P.porDonde(van.get('a'), 2200 + P.TARDA), 0);
    P.encaminar(van, { a: 7 }, 9000, true);
    assert.equal(P.porDonde(van.get('a'), 9000), 7, 'con menos movimiento, aparece ahí');
  });
  it('si no es menos, las dos fechas se ven a la vez y no se dice que bajó; con una sola no se compara', () => {
    const con = (id, ...c) => {
      const r = D.historiaDesde(c.map((valor, i) => ({ id: `r${i}`, fecha: `202${5 + i}-03-10`, cargado: `202${5 + i}-03-10`, autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'laboratorio', clase: 'laboratorio', titulo: 'x', valores: { creatinina: { valor, trazable: true }, hemoglobina: { valor: 14 - valor } } })), C.PERSONA.nacimiento);
      const x = E.lasEscenas(r.historia).find((y) => y.id === id);
      return x.pasos(x.veces.at(-1), x.veces[0]);
    };
    for (const id of ['filtro', 'oxigeno']) {
      const mas = con(id, 1.2, 0.9);
      const ultimo = mas.filter((p) => p.dibujo).at(-1).dibujo;
      assert.deepEqual([ultimo.otra.id, ultimo.vez.id], ['r0', 'r1'], id);
      assert.ok(!mas.some((p) => /Ahora es menos|menos camionetas/.test(p.dice)), id);
      const sola = con(id, 1.2);
      assert.ok(sola.every((p) => !p.dibujo?.otra), id);
      assert.equal(sola.at(-1).aparte, 'pregunta');
    }
  });
});

describe('el cuerpo como índice', () => {
  const problemas = C.HOJA.find((b) => b.titulo === 'Problemas de hoy').renglones.map((r) => r.nombre);
  const papeles = D.vigentes(historia);
  it('están todos los valores y los problemas que tienen un lugar, y ninguno que no lo tenga', () => {
    const conLugar = [...L.LOS_VALORES, ...problemas].filter((id) => L.DONDE[id]?.luz.some((n) => n !== 'PIEL'));
    assert.deepEqual(L.INDICE.map((i) => i.id).sort(), [...conLugar].sort());
    for (const no of ['pcr', 'peso', 'Ibuprofeno']) assert.ok(!L.INDICE.some((i) => i.id === no), no);
    assert.deepEqual(L.enSuLugar(['pcr', 'peso', 'Ibuprofeno', 'tsh']), ['tiroides']);
    for (const i of L.INDICE) for (const [pieza] of i.anclas) assert.ok(L.enSuLugar([i.id]).some((n) => pieza.startsWith(n.replace(/[-+]$/, ''))), `la línea de «${i.id}» llega a algo que enciende`);
  });
  it('al entrar las arterias no tapan lo demás; se encienden al señalar lo suyo', () => {
    const suave = L.enReposo(L.INDICE.map((i) => i.id));
    assert.ok(['tiroides', 'rinones', 'corazon_i', 'm_supraes-', 'h_palma'].every((n) => suave.includes(n)));
    assert.ok(!suave.some((n) => /^(aorta|art_)/.test(n)));
    assert.ok(L.enSuLugar(['hemoglobina']).includes('aorta'));
  });
  it('cada papel dice de qué parte habla, y no se le agrega ninguna', () => {
    const DICE = { 'papel-del-94': /ves[ií]cula/i, Hipotiroidismo: /tiroid/i, 'Artritis reumatoidea': /artritis|mu[ñn]ecas/i, Hipertensión: /hipertensi[oó]n/i, 'repetir-densitometria': /densitometr/i, corazon: /card|electro/i, hombro: /hombro|kinesiolog|20 sesiones/i, 'Tendón roto en el hombro derecho': /supraespinoso|tend[oó]n/i };
    for (const [id, clave] of Object.entries(C.EN_QUE_PARTE)) {
      const h = papeles.find((p) => p.id === id);
      assert.ok(h, id);
      assert.ok(L.DONDE[clave], clave);
      assert.match(`${h.titulo} ${h.texto ?? ''}`, DICE[clave], id);
    }
    assert.deepEqual(L.deQueHabla(papeles.find((p) => p.id === 'l2')), ['creatinina', 'hemoglobina'], 'la PCR no dice en qué parte');
    assert.deepEqual(L.deQueHabla(papeles.find((p) => p.id === 'dipirona')), []);
  });
  it('el aro tiene una marca por papel, en orden y adentro de su año; abajo queda abierto', () => {
    const anios = PANTALLA.losAnios(papeles);
    const marcas = anios.flatMap((a) => a.papeles.map((p) => ({ ...p, a })));
    assert.equal(marcas.length, papeles.length);
    assert.deepEqual(anios.map((a) => a.anio), [...new Set(papeles.map((p) => p.fecha.slice(0, 4)))].sort());
    for (const [i, m] of marcas.entries()) {
      assert.ok(m.fecha.startsWith(m.a.anio) && m.en > m.a.desde && m.en < m.a.hasta);
      if (i) assert.ok(m.en > marcas[i - 1].en && m.fecha >= marcas[i - 1].fecha);
      assert.equal(PANTALLA.elMasCercano(anios, Math.sin(m.en * 2 * Math.PI) * 200, -Math.cos(m.en * 2 * Math.PI) * 200).id, m.id, 'tocar una marca elige ese papel');
    }
    assert.ok(anios[0].desde > 0.5 && anios.at(-1).hasta < 1.5);
  });
  it('es un solo control: dice el día y qué hay, y los dos papeles de un mismo día van juntos', () => {
    const t = pintar(PANTALLA.AroDelTiempo, { papeles, lugar: { x: 240, y: 228, r: 210 }, dia: '2026-03-02', alElegir: () => {}, alRecorrer: () => {} });
    const dias = [...new Set(papeles.map((p) => p.fecha))].sort();
    assert.match(t, new RegExp(`role="slider" tabindex="0" aria-label="Los días de la historia" aria-valuemin="1" aria-valuemax="${dias.length + 1}" aria-valuenow="${dias.indexOf('2026-03-02') + 1}" aria-valuetext="2 mar 2026: [^"]*Guardia por una caída[^"]*"`));
    assert.equal(t.split('be-indice__marca" data-va="si"').length - 1, papeles.filter((p) => p.fecha === '2026-03-02').length);
    assert.equal(papeles.filter((p) => p.fecha === '2026-03-02').length, 2);
  });
  it('al recorrer los años se para siempre en un papel: el último que había hasta ahí, y al final, hoy', () => {
    const anios = PANTALLA.losAnios(papeles);
    const marcas = anios.flatMap((a) => a.papeles);
    const hoy = PANTALLA.enHoy(anios);
    assert.ok(hoy > marcas.at(-1).en && hoy < 1.5, 'hoy va después del último papel y antes de donde se abre el aro');
    let antes = '';
    for (let v = 0.5; v < 1.5; v += 0.001) {
      const p = PANTALLA.elUltimoHasta(anios, v);
      if (v >= hoy - 1e-6) { assert.equal(p, null); continue; }
      assert.ok(marcas.some((m) => m.id === p.id) && p.fecha >= antes, 'nunca para atrás');
      assert.ok(!marcas.some((m) => m.en <= v && m.fecha > p.fecha), 'no se saltea ninguno');
      antes = p.fecha;
    }
    assert.equal(antes, marcas.at(-1).fecha);
    // Por abajo, donde el aro está abierto, no se pasa de una punta a la otra.
    const en = (v, venia) => PANTALLA.porDondeVa(anios, Math.sin(v * 2 * Math.PI) * 200, -Math.cos(v * 2 * Math.PI) * 200, venia);
    assert.ok(Math.abs(en(1.2, 1.1) - 1.2) < 1e-6);
    assert.equal(en(0.55, 1.45), hoy);
    assert.ok(en(1.45, 0.55) < marcas[0].en);
    assert.equal(PANTALLA.elMasCercano(anios, Math.sin(hoy * 2 * Math.PI) * 200, -Math.cos(hoy * 2 * Math.PI) * 200), null, 'tocar el punto cuando está en hoy no abre un día');
  });
  it('el aro está encendido hasta el punto, y desde ahí no', () => {
    const l = PANTALLA.elAroDelIndice(477, 511, 16);
    const anios = PANTALLA.losAnios(papeles);
    const ver = (dia) => pintar(PANTALLA.AroDelTiempo, { papeles, lugar: l, dia, alElegir: () => {}, alRecorrer: () => {} });
    const donde = (v) => `${(Math.sin(v * 2 * Math.PI) * l.r).toFixed(2)} ${(-Math.cos(v * 2 * Math.PI) * l.r).toFixed(2)}`;
    assert.doesNotMatch(ver(null), /data-va="ya"|data-va="antes"|data-falta/, 'hoy no hay nada recorrido');
    for (const dia of ['1994', '2019-04-02', '2026-03-02']) {
      const t = ver(dia);
      const ya = [...t.matchAll(/data-va="ya" d="M[^A]+A[^"]* 0 [01] 1 ([^"]+)"/g)].map((m) => m[1]);
      assert.equal(ya.length, anios.filter((a) => a.anio <= dia.slice(0, 4)).length);
      assert.doesNotMatch(t, /data-va="" data-falta/, 'el año en el que está no se apaga');
      assert.equal(ya.at(-1), donde(anios.flatMap((a) => a.papeles).findLast((p) => p.fecha === dia).en), 'termina en el punto');
      assert.equal(t.split('<g data-falta=""').length - 1, anios.filter((a) => a.anio > dia.slice(0, 4)).length);
    }
  });
  it('el día que se muestra es el último al que llegó el punto, nunca uno de más adelante', () => {
    const anios = PANTALLA.losAnios(papeles);
    const todos = anios.flatMap((a) => a.papeles);
    for (const [n, p] of todos.entries()) {
      assert.equal(PANTALLA.elUltimoHasta(anios, p.en).en, p.en);
      if (n) assert.equal(PANTALLA.elUltimoHasta(anios, p.en - 0.004).en, todos[n - 1].en, `${p.fecha}: todavía no llegó`);
    }
    assert.equal(PANTALLA.elUltimoHasta(anios, PANTALLA.enHoy(anios)), null, 'en la punta es hoy');
  });
  it('la hoja de un día: de cada valor, el último resultado hasta ahí con su fecha, y nunca uno de después ni uno intermedio', () => {
    const ver = (dia) => pintar(PANTALLA.LaHoja, { historia, dia, alVerElValor: () => {}, alAbrir: () => {}, senalar: () => {}, alVerLoAbierto: () => {} });
    const dias = [...new Set(papeles.map((p) => p.fecha))].sort();
    for (const dia of [...dias, '2024-07-01', '2025-12-31']) {
      const t = ver(dia);
      const tarjetas = [...t.matchAll(/class="be-clinica__ultimo"([^>]*)><span>([^<]+)<\/span><strong>([^<]+?)\s*(?:<small>|<\/strong>)(.*?)<\/button>/g)];
      assert.equal(tarjetas.length, L.LOS_VALORES.length, dia);
      for (const [n, [, atributos, nombre, valor, resto]] of tarjetas.entries()) {
        const v = L.LOS_VALORES[n];
        const habia = D.serieDe(historia, v).filter((p) => p.fecha <= dia);
        assert.equal(nombre, L.VALORES[v].nombre);
        assert.equal(valor.replace('&lt;', '<'), habia.length ? L.escrito(v, habia.at(-1)) : 'Sin dato', `${dia}: ${v}`);
        assert.equal(/data-falta/.test(atributos), !habia.length);
        assert.equal(/data-senalado/.test(atributos), habia.at(-1)?.fecha === dia, 'se enciende lo de ese día');
        if (habia.length) {
          assert.ok(resto.includes(L.cuando(habia.at(-1).fecha)), `${dia}: ${v} lleva su fecha`);
          assert.equal(/Más de un año/.test(resto), D.esViejo(habia.at(-1).fecha, dia), 'viejo, mirado desde ese día');
        }
      }
      assert.match(t, new RegExp(`Lo último de cada valor, hasta ${dia.length === 10 ? 'el ' : ''}${L.cuando(dia)}<`));
      assert.match(t, /class="be-clinica__hoja" hidden=""/, 'lo demás de la hoja es de hoy');
    }
    assert.ok(!/>Lo que tomaba<|be-clinica__hoja" hidden|be-clinica__ultimo" data-falta|, hasta el/.test(ver(null)));
  });
  it('lo que tomaba ese día sale de los papeles que ya había', () => {
    const el = (dia) => Object.fromEntries(L.tomabaEseDia(historia, dia).map((t) => [t.nombre, t.dosis]));
    const remedios = C.HOJA.find((b) => b.titulo === 'Lo que toma').renglones;
    assert.deepEqual(Object.values(el('1994')), remedios.map(() => null));
    assert.deepEqual(el('2018-05-11'), { Metotrexato: '15 mg, una vez por semana', 'Ácido fólico': '5 mg, una vez por semana', Prednisona: null, Losartán: null, Levotiroxina: '50 µg por día', Ibuprofeno: null });
    assert.equal(el('2026-06-28').Levotiroxina, '50 µg por día');
    assert.equal(el('2026-06-29').Levotiroxina, '75 µg por día');
    assert.equal(el('2026-03-02').Ibuprofeno, '600 mg cada 8 horas, por 7 días', 'lo de los días de dolor se supo en septiembre');
    assert.match(el('2026-09-28').Ibuprofeno, /días de dolor/);
    assert.deepEqual(el(C.HOY), Object.fromEntries(remedios.map((r) => [r.nombre, r.dice])), 'con todos los papeles, lo mismo que la hoja');
  });
  it('en el cuerpo, lo que todavía no estaba en ningún papel va apagado', () => {
    const desde = Object.fromEntries(L.INDICE.map((i) => [i.id, L.desdeCuando(historia, i.id)]));
    assert.deepEqual(desde, { tsh: '2023-08-14', hemoglobina: '2023-08-14', potasio: '2025-05-12', creatinina: '2023-08-14', Hipotiroidismo: '2011-06-07', 'Tendón roto en el hombro derecho': '2026-04-28', Hipertensión: '2019-04-02', 'Artritis reumatoidea': '2016-09-05' });
    const l = PANTALLA.elAroDelIndice(477, 511, 16);
    const t = pintar(PANTALLA.LosNombres, { indice: L.INDICE, lineas: { capa: { current: null } }, lugar: l, cada: 30, rem: 16, senalados: [], mirado: null, deEseDia: ['Hipertensión'], faltan: ['tsh', 'potasio'], alSenalar: () => {}, alMirar: () => {} });
    assert.deepEqual([...t.matchAll(/data-indice="([^"]+)"[^>]*data-falta/g)].map((m) => m[1]).sort(), ['potasio', 'tsh']);
    assert.deepEqual([...t.matchAll(/data-linea="([^"]+)" data-va="falta"/g)].map((m) => m[1]).sort(), ['potasio', 'tsh']);
    assert.match(t, /data-linea="Hipertensión" data-va="si"/);
    // Sin lugar para los nombres, los de ese día tampoco salen: caerían encima del cuerpo.
    const chico = pintar(PANTALLA.LosNombres, { indice: L.INDICE, lineas: { capa: { current: null } }, lugar: PANTALLA.elAroDelIndice(280, 330, 32), cada: 44, rem: 32, senalados: [], mirado: null, deEseDia: ['Hipertensión', 'tsh'], faltan: [], alSenalar: () => {}, alMirar: () => {} });
    assert.equal(chico.split('data-calla=""').length - 1, L.INDICE.length);
  });
  it('un día muestra sus papeles y ninguno más, y en las puntas no se sigue', () => {
    const dias = [...new Set(papeles.map((p) => p.fecha))].sort();
    const ver = (dia) => pintar(PANTALLA.ElDia, { dia, papeles, alAbrir: () => {}, alIr: () => {} });
    for (const d of dias) assert.deepEqual([...ver(d).matchAll(/be-clinica__renglon"[^>]*><strong>([^<]+)</g)].map((m) => m[1]), papeles.filter((p) => p.fecha === d).map((p) => p.titulo));
    assert.match(ver(dias[0]), /aria-label="El día anterior" disabled=""/);
    assert.match(ver(dias.at(-1)), /aria-label="El día siguiente" disabled=""/);
    assert.doesNotMatch(ver(dias[3]), /disabled/);
  });
  /** Lo que mide cada nombre, medido en el navegador: en veces su letra. */
  const ANCHO = { tsh: 2.05, hemoglobina: 6.35, potasio: 3.6, creatinina: 4.9, Hipotiroidismo: 7, 'Tendón roto en el hombro derecho': 5.75, Hipertensión: 6.1, 'Artritis reumatoidea': 3.25 };
  const acomodar = (ancho, alto, cada, rem = 16) => {
    const l = PANTALLA.elAroDelIndice(ancho, alto, rem);
    return { l, porMetro: (l.r * 2) / PANTALLA.METROS_EN_EL_ARO, ...PANTALLA.acomodar(L.INDICE, l, cada, rem, (i) => ANCHO[i.id]) };
  };
  const PANTALLAS = [[521, 585, 30], [510, 585, 30], [560, 960, 30], [412, 531, 44], [390, 489, 44]];
  it('los nombres no se pisan, quedan adentro del aro y no tapan el cuerpo', () => {
    for (const [ancho, alto, cada] of PANTALLAS) {
      const { l, porMetro, nombres, letra, entran } = acomodar(ancho, alto, cada);
      assert.ok(entran, `${ancho}`);
      assert.deepEqual(nombres.map((i) => i.id).sort(), L.INDICE.map((i) => i.id).sort());
      for (const lado of ['izquierda', 'derecha']) {
        const van = nombres.filter((i) => i.lado === lado);
        for (const [n, i] of van.entries()) {
          if (n) assert.ok(i.y - van[n - 1].y >= cada - 1e-6, `${ancho}: ${i.nombre}`);
          assert.ok(Math.hypot(i.borde, Math.abs(i.y - l.y) + 8) < l.r - 10, `${i.nombre} no toca las marcas`);
          const altura = 0.84 - (i.y - l.y) / porMetro;
          // La cabeza, el hombro, el brazo, la mano y la pierna, medidos sobre el modelo.
          const cuerpo = altura > 1.43 ? 0.08 : altura > 1.36 ? 0.2 : altura > 1.1 ? 0.26 : altura > 0.63 ? 0.3 : 0.16;
          assert.ok(i.borde - ANCHO[i.id] * letra >= cuerpo * porMetro, `${ancho}: ${i.nombre} se mete en el cuerpo`);
        }
      }
    }
    assert.equal(acomodar(412, 531, 44).letra, 12);
    assert.equal(acomodar(521, 585, 30).letra, 13, 'si entra bien, la letra de siempre');
    assert.equal(acomodar(320, 371, 44).entran, false, 'en el más chico quedan los puntos');
    assert.equal(acomodar(390, 489, 58, 32).entran, false, 'y con la letra al doble, también');
  });
  it('el aro usa todo el alto que hay, entra entero y no toca los botones de la esquina', () => {
    for (const [ancho, alto, , rem = 16] of [...PANTALLAS, [320, 371, 44], [390, 489, 58, 32], [768, 544, 44], [300, 272, 44]]) {
      const l = PANTALLA.elAroDelIndice(ancho, alto, rem);
      assert.ok(l.x - l.r >= 18 && l.y - l.r >= 18 && l.y + l.r + 18 <= alto - Math.min(rem * 3.75, 64) + 1e-6, `${ancho}: con sus años y lo de ese día`);
      const boton = Math.max(44, Math.min(rem * 2.5, 52));
      // La esquina de adentro de los cuatro: 12 del borde, dos botones y lo que los separa.
      const [bx, by] = [12 + 2 * boton + 8, alto - 12 - 2 * boton - 8];
      const cerca = Math.hypot(Math.max(0, l.x - bx), Math.max(0, by - l.y));
      assert.ok(cerca >= l.r + 18, `${ancho}: ${cerca} contra ${l.r}`);
    }
    assert.ok(PANTALLA.elAroDelIndice(521, 585, 16).r * 2 > 585 * 0.8);
  });
  it('ninguna línea cruza a otra ni pasa rozando el lugar de otra', () => {
    assert.ok(PANTALLA.seCruzan([[0, 0], [10, 10]], [[0, 10], [10, 0]]));
    assert.ok(!PANTALLA.seCruzan([[0, 0], [10, 10]], [[0, 10], [10, 10]]), 'llegar al mismo lugar no es cruzarse');
    for (const [ancho, alto, cada] of PANTALLAS) {
      const { l, porMetro, nombres, letra } = acomodar(ancho, alto, cada);
      for (const lado of ['izquierda', 'derecha']) {
        const van = nombres.filter((i) => i.lado === lado);
        const z = lado === 'derecha' ? 1 : -1;
        const dobla = Math.min(...van.map((i) => i.borde - ANCHO[i.id] * letra)) - 8;
        const lineas = van.map((i) => i.anclas.map(([, [x, a]]) => [[z * Math.max(dobla, z * x * porMetro + 6), i.y], [x * porMetro, l.y + (0.84 - a) * porMetro]]));
        for (const [n, a] of lineas.entries()) for (const b of lineas.slice(n + 1)) for (const p of a) for (const q of b) assert.ok(!PANTALLA.seCruzan(p, q) && !PANTALLA.rozan(p, q), `${ancho}, ${lado}: ${van[n].nombre}`);
      }
    }
  });
});

describe('la página', () => {
  it('lo de la persona está en un solo archivo', () => {
    for (const { a, t } of archivos) if (!/^caso(-seguimiento)?\.ts$/.test(a)) assert.doesNotMatch(sinComentarios(t), /\bNora\b|Ernesto\b|Villalba|Celina|Irene Sosa|Pablo Rey/, a);
  });
  it('no guarda nada en el navegador ni pone nada de la persona en la dirección', () => {
    for (const { a, t } of archivos) {
      assert.doesNotMatch(t, /localStorage|sessionStorage|indexedDB|document\.cookie|usePreferencia/, a);
      for (const [, p] of sinComentarios(t).matchAll(/[?&]([a-z]+)=/g)) assert.equal(p, 'ver', a);
    }
    assert.doesNotMatch(readFileSync(new URL('../public/clinica-3d/cuerpo.js', import.meta.url), 'utf8'), /localStorage|sessionStorage|indexedDB/);
  });
  it('no se ofrece a los buscadores y nada de la web lleva hasta acá', () => {
    assert.match(archivos.find((x) => x.a === 'page.tsx').t, /robots: \{ index: false, follow: false \}/);
    const mirar = (dir) => {
      for (const n of readdirSync(dir)) {
        const u = new URL(n, dir);
        if (statSync(u).isDirectory()) {
          if (u.href + '/' !== CARPETA.href) mirar(new URL(n + '/', dir));
        } else if (/\.(tsx?|css)$/.test(n)) assert.ok(!readFileSync(u, 'utf8').includes('nuevo/clinica'), u.pathname);
      }
    };
    mirar(new URL('../src/', import.meta.url));
  });
});
