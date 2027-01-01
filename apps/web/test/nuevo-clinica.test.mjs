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

const armada = D.historiaDesde(C.HECHOS);
assert.ok(armada.ok, armada.motivo);
const historia = armada.historia;
const van = new Set(D.vigentes(historia).map((h) => h.id));
const abiertos = L.loAbierto(historia);

describe('la historia', () => {
  it('encuentra sola lo que nadie miró y los pedidos sin respuesta; lo demás lo anotó una persona', () => {
    assert.deepEqual(abiertos.filter((a) => a.encontrado === 'solo').map((a) => a.id), ['creatinina', 'hemoglobina', 'repetir-eco', 'repetir-densitometria', 'repetir-tsh']);
    assert.equal(abiertos.filter((a) => a.encontrado === 'anotado').length, C.ANOTADO.length);
    assert.match(abiertos[0].dice, /^Los últimos 2 análisis quedaron por encima del rango del informe, y ninguna consulta los nombra\. El más nuevo dio 1,24 mg\/dl/);
    assert.match(abiertos.find((a) => a.id === 'repetir-tsh').dice, /la fecha ya pasó/);
    assert.match(abiertos.find((a) => a.id === 'repetir-densitometria').dice, /sin decir para cuándo/);
  });
  it('si una consulta mira la creatinina, deja de estar abierta sin que nadie toque una lista', () => {
    const r = D.agregarHecho(historia, { id: 'mirada', fecha: '2026-12-30', cargado: '2026-12-30', autor: { nombre: 'Irene Sosa', area: 'clinica' }, origen: 'consulta', clase: 'consulta', titulo: 'Control', reviso: [{ hecho: 'l7', valor: 'creatinina' }] });
    assert.ok(r.ok);
    assert.ok(!L.loAbierto(r.historia).some((a) => a.id === 'creatinina'));
    assert.ok(L.loAbierto(r.historia).some((a) => a.id === 'hemoglobina'));
  });
  it('cada renglón, cada cosa abierta y cada medida salen de un papel que está', () => {
    const de = [...C.HOJA.flatMap((b) => b.renglones), ...abiertos].flatMap((x) => x.de);
    assert.ok(de.length > 25);
    for (const id of [...de, ...C.DEL_HOMBRO.medidas.map((m) => m.hecho)]) assert.ok(van.has(id), `falta el papel «${id}»`);
    for (const r of C.HOJA.flatMap((b) => b.renglones)) if (r.abierto) assert.ok(abiertos.some((a) => a.id === r.abierto), `«${r.nombre}» manda a algo que no está abierto`);
    for (const a of abiertos) assert.ok(C.EQUIPO[a.toca], `«${a.titulo}» no tiene quién lo siga`);
    for (const m of C.DEL_HOMBRO.medidas) {
      const h = historia.find((x) => x.id === m.hecho);
      assert.equal(h.fecha, m.fecha);
      assert.match(h.texto, new RegExp(`\\b${m.mm} mm`));
    }
  });
  it('lo corregido deja las dos versiones, con el motivo', () => {
    const v = D.versionesDe(historia, 'control-25');
    assert.deepEqual(v.map((h) => h.valores.peso.valor), [60, 66]);
    assert.match(v[1].corrige.porque, /66, no 60/);
    assert.deepEqual(D.serieDe(historia, 'peso').map((p) => p.valor), [68.4, 67.6, 66, 64.2, 62.1]);
  });
  it('cuenta cuánto cambió con las cuentas del dominio y sin decir por qué', () => {
    const c = L.comoCambio(historia, 'creatinina').join(' ');
    assert.match(c, /De 0,78 a 1,24 mg\/dl/);
    assert.match(c, /Es más de lo que este análisis se mueve solo/);
    assert.match(c, /de 87 a 49 ml por minuto/);
    assert.match(L.comoCambio(historia, 'peso').join(' '), /6,3 kg menos\. No dice por qué/);
    for (const v of L.LOS_VALORES) assert.doesNotMatch(L.comoCambio(historia, v).join(' '), /\b(debido|culpa|a causa|provoc|caus[óa])/i);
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
    const miras = [...Object.values(L.DONDE), ...E.lasEscenas(historia).map((e) => e.cuerpo)];
    for (const n of miras.flatMap((m) => [...m.luz, ...(m.foco ?? [])])) assert.ok(juntos.has(n) || piezas.has(n) || piezas.has(n.replace(/[-+]$/, '')), `no hay una pieza «${n}»`);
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
    for (const e of escenas) {
      const dicho = e.veces.flatMap((v) => e.cuenta(v, e.veces[0])).join(' ');
      assert.doesNotMatch(dicho, /enfermedad|insuficiencia|anemia|hipotiroidismo|ten[ée]s que tomar|dej[áa] de tomar|sub[íi] la dosis|baj[áa] la dosis|vas a tener/i, e.id);
      assert.ok(e.fuentes.length && e.fuentes.every((f) => f.url.startsWith('https://')), e.id);
      assert.ok(e.elDibujo && e.noDecir && e.porQueNo, e.id);
    }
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
        if (r.nivel === 'indicaciones') for (const f of [...r.puede, ...r.todaviaNo, ...r.avisar]) assert.ok(frases.has(f), f);
      }
    assert.equal(ve(uno('entrenador'), C.DATOS[0]).nivel, 'indicaciones');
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
    const t = D.tableroDeDireccion({ mes: C.TABLERO.mes, hoy: C.HOY, grupos: C.TABLERO.grupos });
    assert.deepEqual(t.filas.filter((f) => f.casos === null).map((f) => f.nombre), ['Reumatología']);
    assert.equal(t.total, null);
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
