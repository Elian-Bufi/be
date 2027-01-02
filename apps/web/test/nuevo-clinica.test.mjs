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
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const pintar = (pieza, con) => renderToStaticMarkup(createElement(pieza, con));
const PANTALLA = { ...(await import('../src/app/nuevo/clinica/equipo.tsx')), ...(await import('../src/app/nuevo/clinica/dibujos.tsx')), ...(await import('../src/app/nuevo/clinica/historia.tsx')), ...(await import('../src/app/nuevo/clinica/tiempo.tsx')), ...(await import('../src/app/nuevo/clinica/explicar.tsx')), ...(await import('../src/app/nuevo/clinica/contar.tsx')) };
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
    const juntos = new Set(['PIEL', 'MANOS', 'LUMBAR']);
    const miras = [...Object.values(L.DONDE), ...E.lasEscenas(historia).map((e) => e.cuerpo), ...E.elConjunto(historia).partes.map((p) => p.cuerpo)];
    for (const n of miras.flatMap((m) => [...m.luz, ...(m.foco ?? []), ...(m.loza ?? [])])) assert.ok(juntos.has(n) || piezas.has(n) || piezas.has(n.replace(/[-+]$/, '')), `no hay una pieza «${n}»`);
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
  it('riñón, presión y lo que toma: los tres sobre el cuerpo, y de ella solo qué coincidió', () => {
    const e = E.elConjunto(historia);
    assert.deepEqual(e.partes.map((p) => p.id), ['todo', 'presion', 'rinon', 'remedios']);
    for (const p of ['rinones', 'corazon_d', 'estomago']) assert.ok(e.partes[0].cuerpo.luz.includes(p));
    assert.match(e.cuenta.at(-1), /de 0,78 a 1,24 entre 2023 y 2026.*desde 2019.*desde 2026/);
    assert.ok(e.cuenta.at(-1).endsWith('Que coincida no quiere decir que una cosa venga de la otra.'));
    assert.match(e.elDibujo, /no hay ninguna toma de presión/);
  });
});

describe('el equipo', () => {
  const ve = (u, d) => D.queVe(u.quien, d, C.HOY);
  const uno = (id) => Q.losDelEquipo().find((u) => u.id === id);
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

  it('la historia abre en la hoja, sin nada encendido ni por dónde va', () => {
    const t = pintar(PANTALLA.Historia, {});
    assert.match(t, /Lo último de cada valor/);
    assert.doesNotMatch(t, /clinica-tiempo|clinica-abierto|be-clinica__punto|role="dialog"/);
    assert.match(t, /El cuerpo en 3D, sin nada encendido/);
    assert.match(t, /be-clinica__donde" data-vacio=""/);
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
    assert.match(pintar(PANTALLA.ElConjunto, { escena: E.elConjunto(historia), elegir: null }), /Encendido: El corazón, las arterias, el estómago y los riñones/);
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
  it('el equipo abre en la operación y el entrenador; el rayo llega solo a quien recibe algo', () => {
    medir(700, 480);
    const t = pintar(PANTALLA.Equipo, {});
    assert.ok(t.includes(`id="clinica-equipo">${C.DATOS[0].titulo}<`));
    assert.match(t, /be-clinica__recibe" data-nivel="indicaciones"><h3>Entrenamiento</);
    const llega = Q.losDelEquipo().filter((u) => D.queVe(u.quien, C.DATOS[0], C.HOY).nivel !== 'nada');
    assert.ok(llega.length < Q.losDelEquipo().length);
    assert.equal(veces(t, 'be-clinica__rayo'), llega.length);
    assert.equal(veces(t, 'be-clinica__fluye'), 1);
    assert.equal(veces(t, '<g data-elegido=""'), 1);
    const botones = [...t.matchAll(/class="be-clinica__quien" data-nivel="([^"]+)" data-lado="([^"]+)" aria-pressed="([^"]+)"[^>]*>.*?<span>([^<]+)<span class="visualmente-oculto">\. ([^<]+)</g)].map((m) => m.slice(1));
    assert.equal(botones.length, Q.losDelEquipo().length);
    assert.deepEqual(botones.filter((b) => b[2] === 'true').map((b) => b[3]), ['Entrenamiento']);
    assert.deepEqual(botones.map((b) => b[1]), botones.map((_, i) => (i < botones.length / 2 ? 'derecha' : 'izquierda')));
    for (const [nivel, , , nombre, dicho] of botones) assert.equal(dicho, nombre === 'La dirección' ? 'Ve cuántos, nunca quién' : Q.NIVEL[nivel]);
    // El aro entra desde 27 letras de ancho. Con un punto menos van los botones solos.
    medir(432, 480);
    assert.match(pintar(PANTALLA.Equipo, {}), /data-enrueda/);
    medir(431, 480);
    assert.doesNotMatch(pintar(PANTALLA.Equipo, {}), /data-enrueda|be-clinica__rayo/);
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
    for (const r of C.TOMA.filter((x) => x.cambia)) assert.equal(L.loQueTomaba(r.cambia.fecha).find((x) => x.nombre === r.nombre).dosis, r.cambia.dosis);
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
  const e = E.lasEscenas(historia).find((x) => x.id === 'filtro');
  const [a, b] = e.veces;
  const pasos = e.pasos(b, a);
  const w = 1480;
  const h = 500;
  const L = PANTALLA.losLugares(w, h, 16);
  const medir = (ancho, alto) => {
    globalThis.LA_MEDIDA = { ancho, alto, rem: 16, ventana: 800 };
  };
  const entera = (con = pasos, veces = [b, a]) => pintar(PANTALLA.Contar, { escena: e, pasos: con, veces, alCerrar: () => {} });
  /** El ancho de una corriente: lo que queda de la caja después de recortarla arriba y abajo. */
  const ancho = (t, clase) => {
    const [, alto, arriba, abajo] = new RegExp(`be-contar__${clase}"[^>]*height:([\\d.]+)px;clip-path:inset\\(([\\d.e-]+)px \\S+ ([\\d.e-]+)px`).exec(t);
    assert.equal(arriba, abajo);
    return alto - arriba - abajo;
  };
  const dibujar = (muestra, mas = {}) => pintar(PANTALLA.ElDibujo, { muestra, veces: [b, a], lugares: L, w, h, rem: 16, corre: true, ...mas });

  it('dice las mismas palabras que la pantalla de atrás, en el mismo orden, y ninguna frase es larga', () => {
    for (const v of e.veces) assert.equal(e.pasos(v, a).map((p) => p.dice).join(' '), e.cuenta(v, a).join(' '));
    for (const p of pasos) assert.ok(p.dice.length <= 100, `${p.dice.length}: ${p.dice}`);
    assert.deepEqual(pasos.map(PANTALLA.laParte), ['En el cuerpo', 'Por dentro', '24 nov 2026', '24 nov 2026', '14 ago 2023', '24 nov 2026', 'En el cuerpo']);
  });
  it('no aparece nada de lo que es para quien atiende', () => {
    medir(w, h);
    const t = entera().replace(/&quot;/g, '"');
    for (const x of [e.noDecir, e.porQueNo, e.elDibujo, e.preguntale, ...e.fuentes.flatMap((f) => [f.texto, f.url])]) assert.ok(!t.includes(x), x);
    assert.doesNotMatch(t, /Mejor no|De dónde sale|href=/);
  });
  it('el lector oye una sola frase: las otras guardan el lugar, escondidas', () => {
    medir(w, h);
    const t = entera();
    const frases = [...t.matchAll(/<p [^>]*be-contar__(lugar|frase)"([^>]*)>(?:<span>)?([^<]+)/g)].map((m) => [m[1], /aria-hidden="true"/.test(m[2]), m[3]]);
    assert.deepEqual(frases.filter((f) => !f[1]), [['frase', false, pasos[0].dice]]);
    assert.equal(frases.length, pasos.length + 1);
    assert.equal(t.split('aria-live').length - 1, 1);
    assert.match(t, /role="img" aria-label="En el cuerpo\. Encendido: Los riñones, desde atrás\."/);
    assert.match(t, /aria-label="Anterior" aria-disabled="true"/);
    assert.match(t, /aria-label="Siguiente" aria-describedby="[^"]+-frase" aria-disabled="false"/);
  });
  it('las dos fechas, la huella y el promedio van a la misma escala y desde cero', () => {
    const adentro = pasos.map((p) => p.muestra).filter((m) => typeof m === 'object');
    const porUno = ancho(dibujar({ ...adentro[0], vez: a }), 'corriente') / 87;
    const igual = (x, y) => assert.ok(Math.abs(x / y - porUno) < 1e-6, `${x} / ${y}`);
    for (const m of adentro) {
      const t = dibujar(m);
      igual(ancho(t, 'corriente'), m.vez.dibujo);
      assert.equal(/be-contar__huella" data-va/.test(t), m.huella !== null);
      if (m.huella) igual(ancho(t, 'huella'), 87);
      const [arriba, abajo] = [...t.matchAll(/be-contar__promedio"[^>]*top:([\d.]+)px/g)].map((x) => +x[1]);
      igual(abajo - arriba, 85);
      const mide = /be-contar__mide"[^>]*height:([\d.]+)px;transform:scaleY\(([\d.]+)\)/.exec(t);
      igual(mide[1] * mide[2], m.vez.dibujo);
    }
  });
  it('antes de decir el número el dibujo no muestra ninguno, y cada número va con su fecha', () => {
    const [que, dio, promedio, antes, ahora] = pasos.slice(1, 6).map((p) => dibujar(p.muestra).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|'));
    assert.equal(que, '|');
    assert.equal(dio, '|49|ml/min/1,73 m²|');
    assert.equal(promedio, '|49|ml/min/1,73 m²|Promedio de 60 a 69 años: 85|');
    assert.equal(antes, '|87|ml/min/1,73 m²|Promedio de 60 a 69 años: 85|');
    assert.equal(ahora, '|49|ml/min/1,73 m²|Promedio de 60 a 69 años: 85|14 ago 2023: 87|');
    assert.deepEqual(pasos.slice(1, 6).map((p) => PANTALLA.loQueMuestra(e, p)), [
      'Cuánta sangre limpian los riñones.',
      '49 ml/min/1,73 m².',
      '49 ml/min/1,73 m². El promedio de 60 a 69 años es 85.',
      '87 ml/min/1,73 m². El promedio de 60 a 69 años es 85.',
      '49 ml/min/1,73 m². El promedio de 60 a 69 años es 85. La primera vez, el 14 ago 2023, 87.',
    ]);
  });
  it('hasta llegar no corre nada, y cada cosa aparece con su frase', () => {
    const hay = (m, mas) => { const t = dibujar(m, mas); return ['entra', 'orilla', 'promedio', 'mide', 'huella'].filter((c) => new RegExp(`be-contar__${c}"[^>]* data-va=""`).test(t)); };
    assert.deepEqual(pasos.slice(1, 6).map((p) => hay(p.muestra)), [['entra', 'orilla'], ['orilla', 'mide'], ['orilla', 'promedio', 'mide'], ['orilla', 'promedio', 'mide'], ['orilla', 'promedio', 'mide', 'huella']]);
    for (const p of pasos.slice(1, 5)) {
      assert.deepEqual(hay(p.muestra, { corre: false }), []);
      const t = dibujar(p.muestra, { corre: false });
      const [, largo, derecha] = /be-contar__corriente"[^>]*;width:([\d.]+)px;[^>]*clip-path:inset\([\d.]+px ([\d.]+)px/.exec(t);
      assert.equal(derecha, largo, 'tapada entera');
      assert.doesNotMatch(t, /be-contar__numero|be-contar__marca/);
    }
  });
  it('la velocidad no es un dato: los puntos corren igual con cualquier número, y quietos si se pidió menos movimiento', () => {
    const puntos = (v) => /<div class="be-contar__corriente"[^>]*>([\s\S]*?)<\/div>/.exec(dibujar({ vez: v, conNumero: true, conPromedio: true, huella: null }))[1];
    const filas = (t) => t.split('data-va').length - 1;
    assert.equal(puntos(a).replaceAll(' data-va=""', ''), puntos(b).replaceAll(' data-va=""', ''), 'las mismas filas, en el mismo lugar');
    assert.doesNotMatch(puntos(a), /animation|duration|transform/);
    assert.ok(filas(puntos(a)) > filas(puntos(b)) && filas(puntos(b)) >= 3, `${filas(puntos(a))} y ${filas(puntos(b))}`);
    const css = archivos.find((x) => x.a === 'contar.css').t;
    const [corre, quieto] = css.split('prefers-reduced-motion');
    const de = (k) => new RegExp(`animation: be-contar-${k} (\\d+)ms linear infinite`).exec(corre)[1];
    assert.equal(de('corre'), de('baja'));
    assert.match(quieto, /be-contar__gotas,\s*\.be-contar__corriente > i \{\s*animation: none/);
  });
  it('el aro: un trazo por frase, el punto en la punta del de ahora, y cerrado al final', () => {
    for (const va of [0, 3, 6]) {
      const t = pintar(PANTALLA.AroPorPartes, { partes: 7, va });
      assert.deepEqual([...t.matchAll(/data-va="(\w+)"/g)].map((m) => m[1]), Array.from({ length: 7 }, (_, i) => (i < va ? 'dicho' : i === va ? 'ahora' : 'falta')));
      assert.ok(Math.abs(+/rotate\(([\d.]+)deg/.exec(t)[1] - ((va + 1) / 7) * 360) < 3);
    }
  });
  it('el dibujo nace del órgano: afuera no se entró, adentro del todo, y siempre hacia el mismo lado', () => {
    assert.equal(PANTALLA.cuantoEntro(90, 90, 280), 0);
    assert.equal(PANTALLA.cuantoEntro(280, 90, 280), 1);
    assert.equal(PANTALLA.cuantoEntro(40, 90, 280), 0);
    const van = [100, 150, 200, 250].map((x) => PANTALLA.cuantoEntro(x, 90, 280));
    assert.deepEqual([...van].sort((x, y) => x - y), van);
  });
  it('en cada pantalla el riñón entra en el aro, y el aro con su nombre, en la escena', () => {
    for (const [ww, hh] of [[1480, 490], [1230, 480], [412, 560], [390, 560], [320, 300]]) {
      const l = PANTALLA.losLugares(ww, hh, 16);
      assert.ok(l.r * 2.1 < ww && l.y + l.r * 1.03 + 30 <= hh, `${ww}×${hh}: ${l.r}`);
      const { x, y, k } = l.organo;
      const m = PANTALLA.dondeLaMarca(l, ww, l.r * 0.46, 16);
      const grande = PANTALLA.dondeLaMarca(l, ww, l.r * 0.46, 32);
      assert.ok(grande.left + grande.maxWidth <= ww && grande.maxWidth >= m.maxWidth);
      assert.ok(m.left + m.maxWidth <= ww && m.maxWidth >= 148, `${ww}×${hh}: la referencia entra, ${m.maxWidth}`);
      assert.ok(m.left > l.x + 70 || m.top + 62 <= l.y + l.r * 1.03 + 6, `${ww}×${hh}: y no pisa el nombre`);
      assert.ok(Math.hypot(x - 0.55 * k - l.x, 0.6 * k) < l.r * 0.93 && Math.hypot(x - l.x, k) < l.r * 0.93 && y === l.y);
    }
  });
  it('si no es menos, las dos fechas se ven a la vez y no se dice que bajó; con una sola no se compara', () => {
    const con = (...c) => {
      const r = D.historiaDesde(c.map((valor, i) => ({ id: `r${i}`, fecha: `202${5 + i}-03-10`, cargado: `202${5 + i}-03-10`, autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'laboratorio', clase: 'laboratorio', titulo: 'x', valores: { creatinina: { valor, trazable: true } } })), C.PERSONA.nacimiento);
      const x = E.lasEscenas(r.historia)[0];
      return x.pasos(x.veces.at(-1), x.veces[0]);
    };
    const mas = con(1.2, 0.9);
    assert.equal(mas.at(-1).muestra.huella.id, 'r0');
    assert.equal(mas.at(-1).muestra.vez.id, 'r1');
    assert.ok(!mas.some((p) => /Ahora es menos/.test(p.dice)));
    const sola = con(1.2);
    assert.equal(sola.length, 4);
    assert.ok(sola.every((p) => typeof p.muestra !== 'object' || !p.muestra.huella));
  });
});

describe('la página', () => {
  it('lo de la persona está en un solo archivo', () => {
    for (const { a, t } of archivos) if (a !== 'caso.ts') assert.doesNotMatch(sinComentarios(t), /Nora|Villalba|Celina|Irene Sosa|Pablo Rey/, a);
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
