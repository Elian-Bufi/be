/** BE Clínica: que la historia cierre, que cada cosa diga de dónde sale y que a nadie le llegue lo que no tiene que ver. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import { describe, it } from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  const base = ${JSON.stringify(import.meta.url)};
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', base).href, contexto);
  if (especificador === '@be/domain/dist/clinica') return siguiente(new URL('../../../packages/domain/dist/clinica/index.js', base).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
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
const archivos = readdirSync(CARPETA).map((a) => ({ a, t: readFileSync(new URL(a, CARPETA), 'utf8') }));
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
    const dibujo = sinComentarios(archivos.find((x) => x.a === 'dibujos.tsx').t);
    assert.doesNotMatch(dibujo, /corrida \?\?|ANCHO_DEL_TENDON|be-clinica__regla/, 'sin una profundidad de reemplazo ni una regla');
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
  it('la pantalla pregunta siempre por `queVe`: no lee el detalle ni la indicación por su cuenta', () => {
    const t = sinComentarios(archivos.find((x) => x.a === 'equipo.tsx').t);
    assert.match(t, /queVe\(u\.quien, dato, HOY\)/);
    assert.doesNotMatch(t, /dato\.(detalle|parte|indicacion|soloPara)|TABLERO\.grupos\.(map|reduce)/);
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
