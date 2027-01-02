/** Las áreas de BE Clínica: que esté todo el centro, que cada uno vea solo lo suyo y que lo que hace una mesa se vea en las otras. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { afterEach, describe, it } from 'node:test';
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
  // Sin navegador, \`useSyncExternalStore\` pide lo del servidor: acá tiene que dar lo de hoy.
  if (especificador === 'react' && contexto.parentURL?.endsWith('/areas/memoria.ts')) return { url: 'data:text/javascript,' + encodeURIComponent('export const useSyncExternalStore = (_, leer) => leer();'), shortCircuit: true };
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
const CARPETA = new URL('../src/app/nuevo/clinica/areas/', import.meta.url);
const de = (a) => import(new URL(a, CARPETA).href);
const D = await import('../../../packages/domain/dist/clinica/index.js');
const C = await import('../src/app/nuevo/clinica/caso.ts');
const Lectura = await import('../src/app/nuevo/clinica/lectura.ts');
const S = await de('sistemas.ts');
const L = await de('lectura-areas.ts');
const M = await de('memoria.ts');
const A = await de('caso-areas.ts');
const Seguimiento = await import('../src/app/nuevo/clinica/caso-seguimiento.ts');
const Permisos = await import('../src/app/nuevo/clinica/permisos-de-nora.ts');
const DeBe = await de('lo-de-be.ts');
const { Historia } = await import('../src/app/nuevo/clinica/historia.tsx');
const { SeguirPresion } = await import('../src/app/nuevo/clinica/seguir-presion.tsx');
const { LoMuyAltoDeHoy } = await de('mesa.tsx');
const Cardio = await de('cardiologia.tsx');
const Nutri = await de('nutricion.tsx');
const Clinica = await de('clinica-medica.tsx');
const Endo = await de('endocrinologia.tsx');
const Trauma = await de('traumatologia.tsx');
const Lab = await de('laboratorio.tsx');
const Farma = await de('farmacia.tsx');
const Enfe = await de('enfermeria.tsx');
const Anes = await de('anestesia.tsx');
const Ima = await de('imagenes.tsx');
const Reuma = await de('reumatologia.tsx');
const Ciru = await de('cirugia.tsx');
const Antes = await de('antes-de-operar.ts');
const Entre = await de('entrenamiento.tsx');
const { Entrada, yaElegida } = await de('areas.tsx');
const { Kinesiologia } = await de('kinesiologia.tsx');
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const nada = () => undefined;
const pintar = (pieza, con) => renderToStaticMarkup(createElement(pieza, con));
const texto = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');
const entrada = (elegido) => pintar(Entrada, { elegido, alElegir: nada, alAbrir: nada });
const comoLaVe = (id) => entrada({ que: 'quien', id });
const mesa = (pieza) => pintar(pieza, { alVolver: nada });
const TODAS = [Clinica.ClinicaMedica, Cardio.Cardiologia, Trauma.Traumatologia, Endo.Endocrinologia, Kinesiologia, Nutri.Nutricion, Lab.Laboratorio, Farma.Farmacia, Enfe.Enfermeria, Anes.Anestesia, Ima.Imagenes, Reuma.Reumatologia, Ciru.Cirugia, Entre.Entrenamiento];
const cosas = () => L.lasCosas(M.historiaDeHoy(M.loDeHoy().mirados), M.loDeHoy());
/** Lo que nunca puede llegarle a quien entrena o da de comer. */
const DE_SALUD = /artritis|hipertens|tiroid|creatinina|hemoglobina|potasio|tsh\b|pcr\b|losart|levotirox|metotrex|ibuprofeno|prednisona|dipirona|alergia|operaci[oó]n|operan|operarse|cirug|tend[oó]n|densitometr|n[oó]dulo|electrocardio|ecocardio|filtrado|62,1|68,4|\bCardiolog|\bTraumatolog/i;

afterEach(() => {
  M.empezarDeNuevo();
  Permisos.volverALosDeSiempre();
});
const p = (alta, baja) => ({ alta, baja });
const tomar = (...tomas) => M.guardarElControl({ tomas, brazo: 'derecho', como: [], peso: null });

describe('una presión muy alta, de hoy', () => {
  const enfe = () => texto(mesa(Enfe.Enfermeria));
  const QUE_HACER = D.SI_ES_MUY_ALTA;
  const MEDICOS = ['clinica', 'cardiologia', 'traumatologia', 'endocrinologia', 'reumatologia', 'anestesia', 'cirugia'];
  const LA_DE = { clinica: Clinica.ClinicaMedica, cardiologia: Cardio.Cardiologia, traumatologia: Trauma.Traumatologia, endocrinologia: Endo.Endocrinologia, reumatologia: Reuma.Reumatologia, anestesia: Anes.Anestesia, cirugia: Ciru.Cirugia };
  it('se dice qué hacer apenas se escribe, con una sola toma y sin guardar', () => {
    assert.ok(!enfe().includes(QUE_HACER));
    M.escribirElControl({ van: [['191', '125'], ['', ''], ['', '']] });
    const t = enfe();
    assert.ok(t.includes(QUE_HACER));
    assert.match(t, /Hoy le dio 191\/125: es muy alta\. Se avisa hoy/);
    assert.ok(t.indexOf(QUE_HACER) < t.indexOf('Guardar la toma'));
    for (const [van, dice] of [[['181', ''], '181 de alta'], [['150', '121'], '150/121'], [['180', '120'], null], [['18', '12'], null], [['80', '130'], null], [['999', ''], null]]) assert.deepEqual(Enfe.loMuyAltoEscrito([van]), dice ? [dice] : [], van.join('/'));
  });
  it('el promedio no esconde una toma muy alta, ni acá ni en ninguna otra mesa que pueda verla', () => {
    assert.equal(tomar(p(185, 100), p(160, 95), p(158, 95)), null);
    assert.deepEqual(M.loDeHoy().control.presion, p(167.7, 96.7));
    assert.ok(enfe().includes(QUE_HACER) && /Hoy le dio 185\/100: es muy alta/.test(enfe()));
    assert.match(texto(entrada(null)), /Presión 185\/100, muy alta, de hoy/);
    for (const id of MEDICOS) {
      const t = texto(mesa(LA_DE[id]));
      assert.ok(t.includes(QUE_HACER) && t.includes('185/100'), id);
      assert.ok(t.indexOf(QUE_HACER) < 700, `${id}: va antes que lo demás`);
    }
    for (const otra of [Nutri.Nutricion, Entre.Entrenamiento]) assert.doesNotMatch(texto(mesa(otra)), /185|107/);
  });
  it('el seguimiento nombra la de hoy, con permiso de ver las de casa y sin él', () => {
    const sigue = () => texto(pintar(SeguirPresion));
    assert.doesNotMatch(sigue(), /Hoy, en el consultorio/);
    tomar(p(138, 84), p(136, 82));
    assert.match(sigue(), /Hoy, en el consultorio 137\/83 ?, el promedio de 138\/84 y 136\/82 ?\. La tomó Enfermería\./);
    M.empezarDeNuevo();
    tomar(p(190, 125), p(192, 126));
    for (const apagada of [false, true]) {
      if (apagada) Permisos.tocarElPermiso('presion');
      const t = sigue();
      assert.ok(t.indexOf('191/125,5') > 0 && t.indexOf('191/125,5') < t.indexOf(apagada ? 'no se ve' : 'Semana del'), 'antes que lo demás');
    }
  });
  it('en la ficha va arriba de todo, en cualquier sección, y dice qué hacer', () => {
    const arriba = () => texto(pintar(LoMuyAltoDeHoy));
    assert.equal(arriba(), '');
    tomar(p(138, 84), p(136, 82));
    assert.equal(arriba(), '');
    M.empezarDeNuevo();
    tomar(p(190, 125), p(192, 126));
    assert.match(arriba(), /Presión 192\/126, muy alta\. Hoy en Enfermería le dio 190\/125 y 192\/126\./);
    assert.ok(arriba().includes(QUE_HACER));
    // Mirando como alguien del equipo, solo si la presión le toca.
    for (const [id, va] of [...MEDICOS.map((m) => [m, true]), ['enfermeria', true], ['nutricion', false], ['entrenador', false], ['kinesiologia', false]]) assert.equal(texto(pintar(LoMuyAltoDeHoy, { quien: S.profesional(id) })).includes(QUE_HACER), va, id);
    assert.match(readFileSync(new URL('areas.tsx', CARPETA), 'utf8'), /<LoMuyAltoDeHoy quien=\{elegido\?\.que === 'quien' \? profesional\(elegido\.id\) : null\} \/>\n\s*<Entrada/);
    // Una sola vez por pantalla, y antes que la sección: cada mesa de Las áreas trae el suyo.
    assert.ok(!texto(pintar(Historia)).includes(QUE_HACER) && texto(pintar(SeguirPresion)).split(QUE_HACER).length === 2);
    const ficha = readFileSync(new URL('../src/app/nuevo/clinica/clinica.tsx', import.meta.url), 'utf8');
    assert.match(ficha, /<\/header>\n\s*\{ver === 'areas' \? null : <LoMuyAltoDeHoy \/>\}\n\s*\{ver === 'historia'/);
  });
  it('sin una toma muy alta no aparece en ningún lado', () => {
    tomar(p(180, 120), p(178, 118));
    for (const m of TODAS) assert.ok(!texto(mesa(m)).includes(QUE_HACER), m.name);
  });
  it('el aviso sale primero, dice que es de hoy y llega arriba de todo; si cambió, se cuenta', () => {
    M.escribirElControl({ van: [['190', '125'], ['', ''], ['', '']], brazo: 'derecho' });
    const t = enfe();
    const [cardio, clinica, otros] = ['Avisarle ahora a Cardiología', 'Avisarle ahora a Clínica médica', 'Lo que le pasa al siguiente'].map((x) => t.indexOf(x));
    assert.ok(cardio > 0 && cardio < clinica && clinica < otros);
    M.avisar({ id: 'enfermeria-muy-alta-cardiologia', de: 'enfermeria', para: 'cardiologia', urgente: true, dice: 'Hoy la presión le dio 190/125, en el brazo derecho.' });
    assert.ok(texto(mesa(Cardio.Cardiologia)).indexOf('Hoy la presión le dio 190/125') < 250);
    assert.equal(texto(mesa(Cardio.Cardiologia)).split('Hoy la presión le dio 190/125').length, 2, 'una sola vez');
    M.escribirElControl({ van: [['190', '125'], ['192', '126'], ['', '']] });
    assert.match(enfe(), /está lo de antes: «Hoy la presión le dio 190\/125, en el brazo derecho\.» Dejarle lo nuevo/);
    M.escribirElControl({ van: [['130', '80'], ['', ''], ['', '']] });
    assert.match(enfe(), /Avisaste de una presión muy alta que ya no está anotada/);
  });
  it('volver a medir no borra lo que dio antes; corregir lo escrito, sí', () => {
    M.escribirElControl({ van: [['190', '125'], ['192', '126'], ['', '']], brazo: 'derecho' });
    tomar(p(190, 125), p(192, 126));
    M.tomarlaDeNuevo();
    assert.ok(enfe().includes(QUE_HACER));
    tomar(p(150, 90), p(148, 90));
    assert.ok(enfe().includes(QUE_HACER) && /Antes, también hoy: 190\/125 y 192\/126/.test(enfe()));
    assert.match(texto(mesa(Cardio.Cardiologia)), /le dio 190\/125 y 192\/126\. Después, 149\/90/);
    M.empezarDeNuevo();
    M.escribirElControl({ van: [['190', '85'], ['', ''], ['', '']] });
    tomar(p(190, 85), p(190, 85));
    M.corregirElControl();
    M.escribirElControl({ van: [['130', '85'], ['', ''], ['', '']] });
    for (const m of TODAS) assert.ok(!texto(mesa(m)).includes(QUE_HACER), m.name);
  });
  it('dónde está alta se compara con la de hoy', () => {
    assert.match(enfe(), /Solo en casa Consultorio, 136\/84, el 3 dic 2026/);
    tomar(p(150, 92), p(150, 92));
    assert.match(enfe(), /En los dos lados Consultorio, 150\/92, hoy/);
  });
  it('en el gráfico entra cualquier presión con su número, y la escala de siempre no se mueve si no hace falta', () => {
    const de = (...l) => Enfe.laEscala(l.map((vale) => ({ vale })));
    const comun = de(p(128, 79), p(139, 86));
    assert.deepEqual([comun(60), comun(165)], [0, 1]);
    for (let alta = 50; alta <= 300; alta += 5)
      for (let baja = 20; baja < Math.min(alta, 201); baja += 5) {
        const e = de(p(128, 79), p(139, 86), p(alta, baja));
        assert.ok(e(Math.max(alta, 139)) <= 0.8301 && e(Math.min(baja, 79)) >= 0.1699, `${alta}/${baja}`);
      }
  });
  it('no se guarda si falta una toma, y el peso dice contra cuál', () => {
    assert.match(tomar(p(130, 80)), /dos tomas/);
    assert.match(tomar(p(150, 90), p(136, 84)), /tercera/);
    assert.equal(M.loDeHoy().control, null);
    M.escribirElControl({ peso: '82,1' });
    assert.match(enfe(), /\+20,0 kg contra los 62,1 del 3 dic 2026/);
  });
});

describe('reumatología', () => {
  const t = () => texto(mesa(Reuma.Reumatologia));
  it('se cuentan las 28: once en cada mano, y hombros, codos y rodillas', () => {
    assert.equal(new Set(Reuma.LAS_28).size, 28);
    const h = mesa(Reuma.Reumatologia);
    for (const id of Reuma.LAS_28) assert.ok(h.includes(`aria-label="${Reuma.nombreDe(id)}: sin revisar"`), id);
    assert.equal(new Set(Reuma.LAS_28.map(Reuma.nombreDe)).size, 28, 'dos articulaciones se llaman igual');
    assert.deepEqual(['der-muneca', 'izq-mcf2', 'der-ifp1', 'izq-ifp5', 'der-rodilla'].map(Reuma.nombreDe), ['Muñeca derecha', 'MCF del índice izquierdo', 'IF del pulgar derecho', 'IFP del meñique izquierdo', 'Rodilla derecha']);
  });
  it('sin revisar no dice cuáles están hinchadas: ningún papel lo dice', () => {
    assert.match(t(), /Muñecas y dedos inflamados otra vez, hace 1 año y 1 mes\. Ningún papel dice cuáles\./);
    assert.doesNotMatch(mesa(Reuma.Reumatologia), /data-hinchada|data-duele/);
    assert.match(C.HECHOS.find((x) => x.id === 'control-25').texto, /^Muñecas y dedos inflamados otra vez\./);
  });
  it('hinchadas y dolorosas se cuentan por separado, y revisar sin encontrar nada no es lo mismo que no revisar', () => {
    for (const id of ['der-muneca', 'der-mcf2', 'der-mcf3']) M.marcarUnaArticulacion('hinchadas', id);
    M.marcarUnaArticulacion('duelen', 'der-muneca');
    assert.match(t(), /Hoy: 3 articulaciones hinchadas y una que duele, de 28\./);
    assert.match(t(), /Hinchadas: Muñeca derecha, MCF del índice derecho, MCF del medio derecho\. Duelen: Muñeca derecha\./);
    assert.match(texto(entrada({ que: 'sistema', id: 'movimiento' })), /Hoy Reumatología encontró 3 articulaciones hinchadas\./);
    M.marcarUnaArticulacion('hinchadas', 'der-mcf3');
    assert.match(t(), /Hoy: 2 articulaciones hinchadas/);
    M.revisarArticulaciones({ hinchadas: [], duelen: [] });
    assert.match(t(), /Hoy: ninguna articulación hinchada y ninguna que duela, de 28\./);
    M.revisarArticulaciones(null);
    assert.match(t(), /Ningún papel dice cuáles/);
  });
  it('no calcula una escala de actividad ni le pone un nombre a cómo está', () => {
    M.marcarUnaArticulacion('hinchadas', 'der-muneca');
    assert.doesNotMatch(t(), /\bDAS|CDAI|SDAI|remisi[oó]n|actividad (baja|moderada|alta)|brote/i);
  });
  it('no dice qué hacer con los remedios: dice que falta escribirlo', () => {
    assert.doesNotMatch(t(), /conviene|suspend|dejar de tomar|subir la dosis|bajar la dosis|empezar (con|a tomar)|reducir/i);
    assert.match(t(), /lo decidís vos\. Ningún papel lo dice\./);
  });
  it('del hígado dice que no hay ningún análisis, porque en la historia no hay ninguno', () => {
    assert.match(t(), /Hígado No hay ningún análisis cargado, en diez años de tratamiento\./);
    assert.doesNotMatch(JSON.stringify(C.HECHOS), /hep[aá]tic|h[ií]gado|transaminasa|hepatograma/i);
    assert.equal(D.diasEntre(C.TOMA.find((x) => x.nombre === 'Metotrexato').desde, C.HOY) > 3650, true);
  });
  it('la PCR, los controles y lo que toma salen de la historia, y después de la última no se inventa nada', () => {
    const h = M.historiaDeHoy([]);
    const pcr = D.serieDe(h, 'pcr');
    assert.match(mesa(Reuma.Reumatologia), /PCR: 9 el 11 mar 2024, &lt;5 el 21 oct 2024, 14 el 17 nov 2025\. Después, ninguna\./);
    assert.equal(pcr.at(-1).fecha, '2025-11-17');
    assert.deepEqual(Reuma.losControles(h).map((c) => c.id), ['ar', 'dipirona', 'control-24', 'control-25'], 'el papel corregido no cuenta dos veces');
    assert.match(t(), /1 año y 1 mes sin otra/);
  });
  it('los valores de la densitometría son los del papel', () => {
    assert.ok(C.HECHOS.find((x) => x.id === 'dmo').texto.includes('−1,8 en columna lumbar y −1,5 en cuello del fémur'));
    assert.match(t(), /−1,8 en la columna y −1,5 en el fémur/);
  });
  it('mirar la creatinina desde acá la cierra para todos, con su nombre', () => {
    M.mirarUnResultado('creatinina', true, 'reumatologia');
    assert.match(t(), /La miró Reumatología hoy/);
    assert.match(texto(entrada(null)), /Creatinina 1,24, la miró Reumatología hoy/);
  });
  it('a Laboratorio le pide la muestra sin decirle qué toma ni qué tiene', () => {
    const pedido = mesa(Reuma.Reumatologia).match(/<p>(Sumar a la próxima muestra[^<]*)</)[1];
    assert.doesNotMatch(pedido, /metotrex|prednis|artritis|operan/i);
  });
});

describe('cirugía', () => {
  const t = () => texto(mesa(Ciru.Cirugia));
  const van = () => Antes.losQueLaPreparan(M.historiaDeHoy(M.loDeHoy().mirados), M.loDeHoy());
  const faltan = () => van().flatMap((a) => Antes.faltanDe(a).map((x) => x.corto));
  it('dice cuántas cosas faltan y en manos de cuántas áreas, y son las que muestra', () => {
    assert.deepEqual(faltan(), ['Su consulta, 14\u00a0ene', 'Leer el análisis', 'La alergia a la dipirona', 'Metotrexato y prednisona', 'El consentimiento', 'El ibuprofeno', 'El papel de 1994', 'El ayuno', 'El baño previo', 'La levotiroxina']);
    assert.match(t(), /Para operarla el 11 feb 2027 faltan 10 cosas, en manos de 7 áreas\. La opera Traumatología\./);
    assert.equal((mesa(Ciru.Cirugia).match(/: falta\.<\/span>/g) ?? []).length, 10);
  });
  it('de Cirugía hay una sola cosa, y lo que no se sabe de ella queda vacío', () => {
    assert.deepEqual(C.HECHOS.filter((h) => h.clase === 'cirugia' || h.autor.area === 'cirugia').map((h) => h.id), ['vesicula']);
    assert.match(t(), /Lo único de Cirugía: 1994/);
    assert.deepEqual(Ciru.LA_HOJA_DEL_94.filter((c) => c.dice).map((c) => c.que), ['Cuándo', 'Qué']);
    assert.match(t(), /Dónde Falta Quién la operó Falta Con qué anestesia Falta Qué encontraron Falta/);
  });
  it('quien la opera está del lado del hombro, y Cirugía, del de la vesícula', () => {
    assert.deepEqual(van().slice(4, 6).map((a) => a.id), ['traumatologia', 'cirugia']);
    assert.equal(van()[0].id, 'anestesia');
  });
  it('cada cosa sale de un papel que existe, y ninguna de las que quedaron abiertas se pierde', () => {
    const abiertas = Lectura.loAbierto(M.historiaDeHoy([])).map((a) => a.id);
    for (const x of van().flatMap((a) => a.tiene)) {
      for (const id of x.de ?? []) assert.ok(C.HECHOS.some((h) => h.id === id), id);
      for (const id of x.abiertas ?? []) assert.ok(abiertas.includes(id), id);
    }
    const suyas = new Set(van().flatMap((a) => a.tiene.flatMap((x) => x.abiertas ?? [])));
    const otras = Lectura.loAbierto(M.historiaDeHoy([])).filter((a) => !suyas.has(a.id));
    assert.equal(suyas.size + otras.length, abiertas.length);
    for (const a of otras) assert.ok(t().includes(a.titulo), a.titulo);
  });
  it('lo que hacen las otras mesas la va llenando', () => {
    M.tenerListo('consentimiento', true);
    M.tenerListo('ayuno', true);
    assert.equal(faltan().length, 8);
    M.tenerListo('banio', true);
    M.mirarUnResultado('creatinina', true, 'clinica');
    assert.ok(faltan().includes('Leer el análisis'), 'falta la hemoglobina');
    M.mirarUnResultado('hemoglobina', true, 'clinica');
    assert.match(t(), /faltan 6 cosas, en manos de 6 áreas/);
  });
  it('la cuenta es una sola: cada mesa dice cuántas son suyas de las mismas que cuenta Cirugía, y son las que muestra', () => {
    const LA_DE = { enfermeria: Enfe.Enfermeria, traumatologia: Trauma.Traumatologia };
    const seComparan = (cuando) => {
      const todas = Number(/falta(?:n (\d+) cosas| una cosa), en manos/.exec(t())[1] ?? 1);
      assert.equal(todas, faltan().length, cuando);
      for (const [id, pieza] of Object.entries(LA_DE)) {
        const suyas = Antes.faltanDe(van().find((a) => a.id === id)).length;
        const d = texto(mesa(pieza));
        if (suyas) assert.match(d, new RegExp(`De las ${todas} cosas que faltan, ${suyas === 1 ? 'una es tuya' : `${suyas} son tuyas`}\\.`), `${id}, ${cuando}`);
        else assert.match(d, new RegExp(`Lo tuyo ya está\\. Faltan ${todas} cosas, de otras áreas\\.`), `${id}, ${cuando}`);
        for (const x of van().find((a) => a.id === id).tiene) assert.ok(d.includes(x.que), `${id}: ${x.que}`);
      }
    };
    seComparan('al entrar');
    M.tenerListo('ayuno', true);
    seComparan('con el ayuno');
    M.tenerListo('consentimiento', true);
    seComparan('con el consentimiento');
    M.tenerListo('banio', true);
    M.mirarUnResultado('creatinina', true, 'traumatologia');
    M.mirarUnResultado('hemoglobina', true, 'traumatologia');
    seComparan('con lo de Enfermería entero');
  });
  it('los estudios del hombro están, y Enfermería no los pide', () => {
    assert.equal(Antes.unaDeEllas(van(), 'estudios').esta, true);
    assert.doesNotMatch(texto(mesa(Enfe.Enfermeria)), /estudios del hombro/);
  });
  it('no dice con qué técnica, ni qué riesgo tiene la operación, ni qué hacer con un remedio', () => {
    assert.doesNotMatch(t(), /artrosc|laparosc|\bASA\b|riesgo (bajo|medio|moderado|alto|quir)|puntaje|suspend|dejar de tomar|conviene/i);
  });
});

describe('entrenamiento', () => {
  const t = () => texto(mesa(Entre.Entrenamiento));
  const frases = () => L.lasFrasesDe(S.profesional('entrenador').quien, M.loDeHoy());
  it('no le llega nada de salud, tampoco después de avisar ni de armar la sesión', () => {
    assert.doesNotMatch(t(), DE_SALUD);
    M.firmarUnaFrase('avisarMareo', true);
    M.anotarEnLaSesion('Prensa de piernas', 3);
    for (const f of frases().avisar) assert.equal(M.avisarAQuienFirmo(f.dice, { id: `entrenador-${f.dice}`, de: 'entrenador', dice: 'x' }), true, f.dice);
    M.avisarAQuienFirmo(frases().puede[0].dice, { id: 'entrenador-sesion', de: 'entrenador', dice: 'x' });
    assert.doesNotMatch(t(), DE_SALUD);
    assert.doesNotMatch(t(), /kinesi|endocrin|reumat|m[eé]dica\b|anestesia/i);
    assert.match(t(), /Ya le llegó a Pablo Rey, de su equipo médico\./);
    assert.match(t(), /Ya le llegó a Alma Ríos, de su equipo médico\./);
  });
  it('lo que avisa llega a la mesa de quien firmó esa frase', () => {
    M.firmarUnaFrase('avisarMareo', true);
    M.avisarAQuienFirmo(D.FRASES.avisarFuerza.dice, { id: 'a', de: 'entrenador', dice: 'Pasó hoy' });
    M.avisarAQuienFirmo(D.FRASES.avisarMareo.dice, { id: 'b', de: 'entrenador', dice: 'Pasó hoy' });
    assert.deepEqual(M.loDeHoy().avisos.map((a) => a.para), ['traumatologia', 'cardiologia']);
    assert.match(texto(mesa(Trauma.Traumatologia)), /Entrenamiento, hoy\. Pasó hoy/);
    assert.equal(M.avisarAQuienFirmo('Una frase que nadie firmó', { id: 'c', de: 'entrenador', dice: 'x' }), false);
  });
  it('están todos los ejercicios de las frases, del lado que dice cada una, y cada uno con su foto', () => {
    const e = Entre.losEjercicios(frases());
    assert.deepEqual(e.map((x) => x.nombre).sort(), Object.values(A.EN_EL_GIMNASIO).flat().sort());
    for (const x of e) {
      assert.equal(x.puede, D.FRASES[Object.keys(A.EN_EL_GIMNASIO).find((k) => A.EN_EL_GIMNASIO[k].includes(x.nombre))].cuando === 'puede', x.nombre);
      assert.ok(existsSync(new URL(`../public/clinica-3d/ejercicios/${x.foto}.webp`, import.meta.url)), x.foto);
    }
    assert.match(t(), /Hoy puede con 5 de estos ejercicios\. Con 6, todavía no\./);
    assert.equal(readdirSync(new URL('../public/clinica-3d/ejercicios/', import.meta.url)).length, e.length, 'sobra una foto');
  });
  it('un ejercicio que cae en las dos no se puede, y lo que no puede no se suma', () => {
    const f = frases();
    const caminar = f.puede.find((x) => x.dice === D.FRASES.caminar.dice);
    assert.ok(!Entre.losEjercicios({ ...f, todaviaNo: [caminar, ...f.todaviaNo] }).some((e) => e.nombre === 'Caminata' && e.puede));
    const primero = (x) => texto(pintar(Entre.UnEjercicio, { e: x, lleva: 0 }));
    for (const e of Entre.losEjercicios(f)) assert.equal(/Sumarlo a hoy/.test(primero(e)), e.puede, e.nombre);
  });
  it('ninguna frase firmada se pierde: la que no tiene ejercicio se lee entre los dos tableros', () => {
    for (const f of [...frases().puede, ...frases().todaviaNo]) {
      const e = Entre.losEjercicios(frases()).find((x) => x.frase.dice === f.dice);
      assert.ok(e || t().includes(f.dice), f.dice);
    }
    assert.match(t(), /Mover el brazo derecho hasta la altura del hombro, sin peso/);
    assert.match(t(), /Vale hasta el 10 feb 2027/);
  });
  it('las series y los minutos se suman por separado, y con cero sale de la sesión', () => {
    M.anotarEnLaSesion('Prensa de piernas', 3);
    M.anotarEnLaSesion('Curl concentrado con mancuerna', 2);
    M.anotarEnLaSesion('Bicicleta fija', 20);
    assert.match(t(), /Cuánto trabajó: 5 series y 20 min\./);
    assert.equal(Entre.loQueHizoHoy(M.loDeHoy().sesion), '3 series de prensa de piernas, 2 series de curl concentrado con mancuerna y 20 min de bicicleta fija');
    M.anotarEnLaSesion('Bicicleta fija', 0);
    assert.deepEqual(Object.keys(M.loDeHoy().sesion), ['Prensa de piernas', 'Curl concentrado con mancuerna']);
  });
  it('lo que hizo tiene las fechas del seguimiento, y solo lo que puede', () => {
    assert.deepEqual(A.LO_QUE_HIZO.map((x) => x.fecha), Seguimiento.ENTRENO_EN_BE.map((x) => x.fecha));
    for (const x of A.LO_QUE_HIZO) assert.ok(A.EN_EL_GIMNASIO.caminar.includes(x.que) && x.fecha <= C.HOY);
    const van = A.LO_QUE_HIZO.filter((x) => x.fecha >= '2026-12-07');
    assert.equal((mesa(Entre.Entrenamiento).match(/ minutos\."/g) ?? []).length, van.length);
  });
});

describe('la entrada', () => {
  it('están los ocho sistemas y todo el centro, y cada uno dice para qué está', () => {
    assert.equal(S.SISTEMAS.length, 8);
    assert.deepEqual([...S.SISTEMAS.map((s) => s.id)].sort(), [...S.IDS_DE_SISTEMA].sort());
    assert.ok(S.PROFESIONALES.length >= 30, String(S.PROFESIONALES.length));
    assert.equal(new Set(S.PROFESIONALES.map((p) => p.id)).size, S.PROFESIONALES.length);
    for (const p of S.PROFESIONALES) assert.ok(p.hace.length > 10, p.nombre);
    for (const s of S.SISTEMAS) assert.ok(S.PROFESIONALES.filter((p) => p.sistemas.includes(s.id)).length >= 3, `«${s.nombre}» casi no tiene quién lo atienda`);
    const t = texto(entrada(null));
    for (const x of [...S.SISTEMAS, ...S.PROFESIONALES]) assert.ok(t.includes(x.nombre), x.nombre);
  });
  it('las mesas de trabajo van antes que el cuerpo y que la lista de todos, cada una con el nombre de quien trabaja en ella', () => {
    const h = entrada(null);
    const mesas = h.match(/<nav class="be-areas__mesas"[\s\S]*?<\/nav>/)[0];
    for (const { valor } of S.MESAS) {
      const p = S.profesional(valor);
      assert.ok(p.persona, `${p.nombre} no tiene nombre propio`);
      assert.ok(texto(mesas).includes(`${p.nombre} ${p.persona}`), valor);
    }
    assert.ok(h.indexOf(mesas) < h.indexOf('be-areas__persona') && h.indexOf('be-areas__persona') < h.indexOf('be-areas__grupo'));
  });
  it('cada área se nombra una sola vez: con mesa arriba, y abajo las que hoy no la atienden', () => {
    const botones = entrada(null).match(/<button[\s\S]*?<\/button>/g).map(texto);
    for (const p of S.PROFESIONALES) assert.equal(botones.filter((b) => b.trim() === p.nombre || b.includes(`${p.nombre} ${p.persona}`)).length, 1, p.nombre);
    const h = entrada(null);
    assert.equal((h.match(/class="be-areas__quien"/g) ?? []).length, S.PROFESIONALES.length - S.MESAS.length);
    assert.deepEqual(S.PROFESIONALES.filter((p) => !p.mesa && p.quien.laAtiende), []);
    assert.match(texto(h), /También trabajan acá\. Hoy no la atienden/);
    assert.doesNotMatch(texto(h), /La atienden/);
  });
  it('cada cosa abierta se lee entera, y su punto está en el área a la que le toca', () => {
    const abiertas = Lectura.loAbierto(M.historiaDeHoy([]));
    const h = entrada(null);
    for (const a of abiertas) assert.ok(texto(h).includes(a.titulo), a.titulo);
    const mesas = h.match(/<nav class="be-areas__mesas"[\s\S]*?<\/nav>/)[0];
    assert.equal((mesas.match(/<i>/g) ?? []).length, abiertas.length);
    for (const b of mesas.match(/<button[\s\S]*?<\/button>/g)) {
      const p = S.PROFESIONALES.find((x) => x.mesa && texto(b).includes(`${x.nombre} ${x.persona}`));
      assert.equal((b.match(/<i>/g) ?? []).length, abiertas.filter((a) => a.toca === p.id).length, p.nombre);
      for (const a of abiertas.filter((x) => x.toca === p.id)) assert.ok(texto(comoLaVe(p.id).match(/<section class="be-areas__dice"[\s\S]*?<\/section>/)[0]).includes(a.titulo), p.nombre);
    }
  });
  it('el primer toque enciende y cuenta qué hace; el segundo, en el mismo lugar, abre la mesa', () => {
    for (const { valor } of S.MESAS) {
      const p = S.profesional(valor);
      assert.equal(yaElegida(null, valor), false);
      assert.equal(yaElegida({ que: 'quien', id: valor }, valor), true);
      const h = comoLaVe(valor);
      assert.equal((h.match(/aria-current="true"/g) ?? []).length, 1);
      assert.match(texto(h.match(/<button[^>]*aria-current="true"[\s\S]*?<\/button>/)[0]), new RegExp(`^\\s*${p.nombre} Abrir su mesa`));
      const dice = texto(h.match(/<section class="be-areas__dice"[\s\S]*?<\/section>/)[0]);
      assert.ok(valor === 'nutricion' || valor === 'entrenador' || dice.includes(p.hace), valor);
      assert.match(dice, /Abrir su mesa Ver todo/);
    }
  });
  it('con un sistema elegido se ve quiénes trabajan en él, arriba y abajo', () => {
    const h = entrada({ que: 'sistema', id: 'corazon' });
    assert.equal((h.match(/<button[^>]*data-va="si"/g) ?? []).length, S.PROFESIONALES.filter((p) => p.sistemas.includes('corazon')).length);
  });
  it('un aviso de hoy se ve en la tarjeta de a quién le llegó', () => {
    M.avisar({ id: 'x', de: 'cardiologia', para: 'anestesia', dice: 'Mirar el análisis' });
    assert.match(texto(entrada(null)), /Anestesia Elena Prado Tiene un aviso de hoy/);
  });
  it('el esqueleto va entero y de fondo: ninguna mesa pone huesos sueltos en la entrada', () => {
    const guion = readFileSync(new URL('../public/clinica-3d/cuerpo.js', import.meta.url), 'utf8');
    assert.match(guion, /deFondo\.onAfterRender = \(\) => pide\.brazo \|\| R\.clearDepth\(\)/);
    assert.match(readFileSync(new URL('areas.tsx', CARPETA), 'utf8'), /esqueleto: true/);
  });
  it('lo que se enciende y de dónde salen las líneas son piezas que existen', () => {
    const d = JSON.parse(readFileSync(new URL('../public/clinica-3d/cuerpo.json', import.meta.url), 'utf8'));
    const hay = new Set(d.piezas.flatMap((p) => (p.par ? [p.n, `${p.n}-`, `${p.n}+`] : [p.n])));
    const guion = readFileSync(new URL('../public/clinica-3d/cuerpo.js', import.meta.url), 'utf8');
    const esta = (n) => hay.has(n) || (/^[A-Z]+-?$/.test(n) && guion.includes(n.replace('-', '')));
    for (const n of [...S.SISTEMAS.flatMap((s) => [...s.luz, s.ancla[0]]), ...S.PROFESIONALES.flatMap((p) => p.luz)]) assert.ok(esta(n), `no hay una pieza «${n}»`);
  });
  it('de un sistema sin nada se dice eso, y no se enciende ni se inventa', () => {
    const ve = L.loQueSeMuestra(null, cosas());
    assert.deepEqual(S.IDS_DE_SISTEMA.filter((s) => !ve[s].length).sort(), ['aire', 'nervios']);
    assert.match(texto(entrada({ que: 'sistema', id: 'aire' })), /Nada para mostrar\./);
  });
  it('lo reservado para un área no se nota en ningún otro lado: todo se ve igual que si no lo hubiera contado', () => {
    const todo = () => [entrada(null), ...S.SISTEMAS.map((s) => entrada({ que: 'sistema', id: s.id })), ...S.PROFESIONALES.filter((p) => p.id !== 'clinica').map((p) => entrada({ que: 'quien', id: p.id })), ...TODAS.filter((p) => p !== Clinica.ClinicaMedica).map((p) => mesa(p))];
    const deClinica = () => entrada({ que: 'quien', id: 'clinica' });
    const [con, suya] = [todo(), deClinica()];
    assert.match(texto(suya), /Nervios Contó cómo está de ánimo/);
    const i = C.DATOS.findIndex((d) => d.soloPara);
    const [reservado] = C.DATOS.splice(i, 1);
    try {
      assert.deepEqual(todo(), con);
      assert.notEqual(deClinica(), suya);
    } finally {
      C.DATOS.splice(i, 0, reservado);
    }
  });
  it('los números de la entrada son los de la historia', () => {
    const t = cosas().map((c) => `${c.corto} ${c.dato.detalle}`).join(' ');
    for (const [v, n] of [['creatinina', '1,24'], ['hemoglobina', '11,7'], ['peso', '62,1'], ['tsh', '6,8']]) {
      assert.equal(D.conComa(L.ultimoDe(M.historiaDeHoy([]), v).valor, n.split(',')[1].length), n);
      assert.ok(t.includes(n), v);
    }
  });
});

describe('quién ve qué', () => {
  it('quien no la atiende no ve nada de ella', () => {
    for (const p of S.PROFESIONALES.filter((x) => !x.quien.laAtiende)) {
      assert.equal(Object.values(L.loQueVePorSistema(p.quien, cosas())).flat().length, 0, p.nombre);
      assert.equal(L.cuantas(L.lasFrasesDe(p.quien, { mirados: [], frases: ['avisarMareo', 'suplementos'], grados: null, avisos: [] })), 0, p.nombre);
    }
    const t = texto(comoLaVe('neumonologia'));
    assert.match(t, /Hoy no atiende a Nora: no ve nada de ella/);
    assert.doesNotMatch(t, /1,24|Hipertensión|artritis/i);
  });
  it('a entrenamiento y a nutrición no les llega nada de salud, tampoco en la entrada', () => {
    for (const id of ['entrenador', 'nutricion']) {
      assert.equal(Object.values(L.loQueVePorSistema(S.profesional(id).quien, cosas())).flat().length, 0, id);
      // Los nombres de las áreas son botones: se miran las tarjetas y lo que dice el panel.
      const h = comoLaVe(id);
      const suyo = texto(`${h.match(/<div class="be-areas__sistemas"[\s\S]*?<p class="be-areas__todo">[\s\S]*?<\/p>/)[0]} ${h.match(/<section class="be-areas__dice"[\s\S]*?<\/section>/)[0]}`);
      assert.doesNotMatch(suyo, DE_SALUD, id);
      assert.match(suyo, /indicaciones firmadas.*No recibe qué tiene, ni análisis, ni remedios\. Solo esto: Puede\./);
    }
  });
  it('la mesa de nutrición no dice qué tiene, ni que la operan, ni quién firma qué', () => {
    globalThis.LA_MEDIDA = { ancho: 600, alto: 450, rem: 16, ventana: 800 };
    M.firmarUnaFrase('suplementos', true);
    const t = texto(mesa(Nutri.Nutricion));
    assert.doesNotMatch(t, DE_SALUD);
    assert.match(t, /Sumar suplementos o sales sin preguntarle antes al médico Nueva, de hoy/);
    assert.match(t, /Lo firmó Pablo Rey, de su equipo médico/);
  });
  it('kinesiología ve la operación y lo que midió; un análisis o un remedio, no', () => {
    const t = texto(mesa(Kinesiologia));
    assert.doesNotMatch(t, /creatinina|hemoglobina|losart|levotirox|metotrex|ibuprofeno|hipertens|tiroid|dipirona/i);
    assert.match(t, /Preguntarle por alergias antes de ponerle algo/);
    assert.match(t, /Hasta operarse, puede hasta 90°/);
  });
  it('laboratorio no dice qué toma, qué tiene, a qué es alérgica ni que la operan', () => {
    const t = texto(mesa(Lab.Laboratorio));
    assert.doesNotMatch(t, /metotrex|losart|levotirox|ibuprofeno|prednisona|dipirona|alergi|artritis|hipertens|hipotiroid|operar|operaci[oó]n|operan|hombro|densitometr|62,1|dosis/i);
  });
  it('farmacia ve los remedios y la alergia; qué tiene, cuánto pesa y qué le van a operar, no', () => {
    const t = texto(mesa(Farma.Farmacia));
    assert.doesNotMatch(t, /artritis|hipertens|hipotiroid|hombro|tend[oó]n|supraespinoso|hemoglobina|potasio \d|62,1|densitometr/i);
    assert.match(t, /Un resultado para revisar lo que toma\./);
    assert.match(t, /Hay una operación prevista\./);
    assert.match(t, /Puede tener alergia a la dipirona\./);
  });
  it('enfermería sabe que hay un análisis para avisar; qué dio y qué se ve en una imagen, no', () => {
    const t = texto(mesa(Enfe.Enfermeria));
    assert.doesNotMatch(t, /creatinina|hemoglobina|potasio|1,24|11,7|\bmm de|16 mm|resonancia|ecograf|densitometr|supraespinoso|[aá]nimo|artritis/i);
    assert.match(t, /Hay un análisis para avisar\./);
  });
  it('imágenes ve sus estudios; qué tiene, qué toma, qué dio un análisis y que la operan, no', () => {
    const t = texto(mesa(Ima.Imagenes));
    assert.doesNotMatch(t, /artritis|hipertens|hipotiroid|losart|levotirox|metotrex|ibuprofeno|prednisona|dipirona|alergi|creatinina|hemoglobina|potasio|TSH|operan|operar|operaci[oó]n|62,1|\/8\d/i);
    const ve = Object.values(L.loQueVePorSistema(S.profesional('imagenes').quien, cosas())).flat().map((c) => c.id);
    assert.deepEqual(ve.sort(), ['dmo', 'eco-tiroides', 'ecocardio', 'electro', 'resonancia']);
  });
  it('su ánimo lo ve ella y Clínica médica, y nadie más', () => {
    const ven = S.PROFESIONALES.filter((p) => L.loQueVePorSistema(p.quien, cosas()).nervios.some((c) => c.id === 'animo')).map((p) => p.id);
    assert.deepEqual(ven, ['clinica']);
  });
});

describe('lo que hace una mesa se ve en las otras', () => {
  it('mirar la creatinina la saca de lo que quedó sin mirar, en la entrada y en la historia', () => {
    assert.match(texto(entrada(null)), /Creatinina 1,24, ninguna consulta la nombra/);
    M.mirarUnResultado('creatinina', true);
    const h = M.historiaDeHoy(M.loDeHoy().mirados);
    assert.ok(!L.sinMirar(h, 'creatinina') && L.sinMirar(h, 'hemoglobina'));
    assert.match(texto(entrada(null)), /Creatinina 1,24, la miró Cardiología hoy/);
    M.mirarUnResultado('creatinina', false);
    assert.ok(L.sinMirar(M.historiaDeHoy(M.loDeHoy().mirados), 'creatinina'), 'se puede deshacer');
  });
  it('lo que miró una mesa lo dicen las demás, con su nombre, y otra no lo puede deshacer', () => {
    M.mirarUnResultado('creatinina', true, 'clinica');
    M.mirarUnResultado('creatinina', true, 'traumatologia');
    M.mirarUnResultado('creatinina', false, 'cardiologia');
    assert.deepEqual(M.loDeHoy().mirados, [{ valor: 'creatinina', area: 'clinica' }]);
    assert.match(texto(entrada(null)), /Creatinina 1,24, la miró Clínica médica hoy/);
    const h = M.historiaDeHoy(M.loDeHoy().mirados);
    assert.deepEqual(h.find((x) => x.id === 'mirada-de-hoy-creatinina').autor, { nombre: 'Irene Sosa', area: 'clinica' });
    assert.ok(!Lectura.loAbierto(h).some((a) => a.id === 'creatinina'), 'deja de estar suelta');
  });
  it('todo lo que una mesa puede dejar, llega', () => {
    const avisos = [...Lectura.loAbierto(M.historiaDeHoy([])).map(Clinica.avisoDe), Endo.DEL_LABORATORIO];
    assert.equal(avisos.length, 11);
    for (const a of avisos) assert.equal(M.avisar(a), true, `${a.id} a ${a.para}`);
  });
  it('los tres resultados se pueden mirar: el dominio los acepta', () => {
    const h = M.historiaDeHoy(['potasio', 'creatinina', 'hemoglobina'].map((valor) => ({ valor, area: 'cardiologia' })));
    for (const v of ['potasio', 'creatinina', 'hemoglobina']) assert.ok(h.some((x) => x.id === `mirada-de-hoy-${v}` && x.reviso.length), v);
  });
  it('una frase firmada llega a quien le toca, sin el área de quien la firmó', () => {
    const antes = Object.fromEntries(['entrenador', 'kinesiologia', 'nutricion'].map((id) => [id, L.cuantas(L.lasFrasesDe(S.profesional(id).quien, M.loDeHoy()))]));
    M.firmarUnaFrase('avisarMareo', true);
    const ahora = (id) => L.lasFrasesDe(S.profesional(id).quien, M.loDeHoy());
    assert.equal(L.cuantas(ahora('entrenador')), antes.entrenador + 1);
    assert.equal(L.cuantas(ahora('kinesiologia')), antes.kinesiologia + 1);
    assert.equal(L.cuantas(ahora('nutricion')), antes.nutricion);
    assert.doesNotMatch(JSON.stringify(ahora('entrenador')), /cardio/i);
  });
  it('un aviso escrito nunca sale hacia el gimnasio, la mesa o quien no la atiende', () => {
    const a = (para) => M.avisar({ id: 'x', de: 'cardiologia', para, dice: 'Creatinina 1,24' });
    for (const para of ['entrenador', 'nutricion', 'neumonologia', 'no-existe']) assert.equal(a(para), false, para);
    assert.equal(M.loDeHoy().avisos.length, 0);
    assert.equal(a('anestesia'), true);
    assert.match(texto(comoLaVe('anestesia')), /Hoy le dejó Cardiología: Creatinina 1,24/);
  });
  it('medir el brazo cambia la entrada, y no le llega al entrenador', () => {
    M.medirElBrazo(95);
    assert.ok(cosas().some((c) => c.corto === 'Levanta el brazo hasta 95°'));
    assert.doesNotMatch(texto(comoLaVe('entrenador')), /95°/);
  });
});

describe('cada mesa', () => {
  it('cardiología: está lleno lo que nombra el papel del 3 de diciembre, y nada más', () => {
    const papel = C.HECHOS.find((h) => h.id === Cardio.LA_CONSULTA);
    const e = Cardio.lasEstaciones(M.historiaDeHoy([]));
    const como = (hoy) => Object.fromEntries(e.map((x) => [x.id, Cardio.comoEsta(x, papel.texto, hoy)]));
    assert.deepEqual(como(M.loDeHoy()), { electro: 'nombrada', ecocardio: 'nombrada', losartan: 'nombrada', ibuprofeno: 'falta', potasio: 'falta', creatinina: 'falta', hemoglobina: 'falta' });
    M.mirarUnResultado('potasio', true);
    assert.equal(como(M.loDeHoy()).potasio, 'hoy');
    for (const x of e) {
      for (const id of x.de) assert.ok(C.HECHOS.some((h) => h.id === id), `${x.id}: falta el papel «${id}»`);
      if (x.fecha) assert.ok(C.HECHOS.some((h) => h.fecha === x.fecha), `${x.id}: ${x.fecha}`);
    }
    assert.deepEqual(e.find((x) => x.id === 'ibuprofeno').mira.luz, [], 'un remedio no señala un órgano');
  });
  it('clínica médica: están todas las cosas abiertas de la historia, y cada hilo tiene de dónde salir y adónde llegar', () => {
    globalThis.LA_MEDIDA = { ancho: 640, alto: 430, rem: 16, ventana: 800 };
    const h = mesa(Clinica.ClinicaMedica);
    const abiertas = Lectura.loAbierto(M.historiaDeHoy([]));
    assert.equal((h.match(/class="be-hilos__hilo"/g) ?? []).length, abiertas.length);
    assert.doesNotMatch(h, /NaN|undefined/);
    for (const a of abiertas) {
      assert.ok(texto(h).includes(a.titulo), a.titulo);
      for (const id of a.de) assert.ok(C.HECHOS.some((x) => x.id === id), `${a.id}: falta «${id}»`);
    }
    for (const id of Clinica.NO_COINCIDEN) assert.ok(abiertas.find((a) => a.id === id)?.de.length >= 2, id);
    M.avisar(Clinica.avisoDe(abiertas.find((a) => a.id === 'papel-del-94')));
    assert.match(texto(mesa(Clinica.ClinicaMedica)), /10 cosas siguen abiertas entre 7 áreas\. De 1 ya avisaste\..*Le toca a Cirugía ?, Julián Cano Avisaste hoy/, 'avisar no la cierra');
    // El hilo, su final y su renglón: los tres marcados, con el nombre que usa la hoja.
    assert.equal((mesa(Clinica.ClinicaMedica).match(/data-avisada=""/g) ?? []).length, 3);
    assert.match(readFileSync(new URL('areas.css', CARPETA), 'utf8'), /\.be-hilos__fin\[data-avisada\]/);
    M.mirarUnResultado('creatinina', true, 'clinica');
    assert.match(texto(mesa(Clinica.ClinicaMedica)), /9 cosas siguen abiertas.*Miraste la creatinina hoy/);
  });
  it('endocrinología: lo que no se midió no tiene un valor dibujado, y los números son los del papel', () => {
    globalThis.LA_MEDIDA = { ancho: 400, alto: 430, rem: 16, ventana: 800 };
    const h = mesa(Endo.Endocrinologia);
    assert.match(texto(h), /Sin resultado Hace 26 semanas que se le indicaron 75 µg.*van 18 semanas de atraso/);
    const falta = Number(h.match(/data-falta="" aria-pressed="true" style="left:[\d.]+px;top:([\d.]+)px/)[1]);
    const abajoDelRango = Math.max(...[...h.matchAll(/class="be-hilos__eje"[^>]* y="([\d.]+)" text-anchor="end"/g)].map((m) => Number(m[1])));
    assert.ok(falta > abajoDelRango + 16, 'adentro de la escala sería un pronóstico');
    const dmo = C.HECHOS.find((x) => x.id === 'dmo').texto.toLowerCase();
    for (const v of Endo.VALORES_T) assert.ok(dmo.includes(`−${D.conComa(-v.t, 1)} en ${v.donde.toLowerCase()}`), v.donde);
    for (const [a, b] of [['2023-08-14', '2025-05-12'], ['2025-12-31', '2026-01-01'], ['2026-06-29', '2026-08-24']]) assert.ok(Endo.enElTiempo(a) < Endo.enElTiempo(b), a);
  });
  it('traumatología: las medidas son las de los informes, no se restan y no se dice qué operar ni cómo', () => {
    globalThis.LA_MEDIDA = { ancho: 600, alto: 430, rem: 16, ventana: 800 };
    for (const e of Trauma.ESTUDIOS) {
      const papel = C.HECHOS.find((x) => x.id === e.id);
      assert.ok(papel, e.id);
      for (const mm of [e.mm, e.corrida]) if (mm) assert.ok(papel.texto.includes(`${mm} mm`), `${e.id}: ${mm}`);
    }
    const t = texto(mesa(Trauma.Traumatologia));
    assert.doesNotMatch(t, /artroscop|sutur|reparaci[oó]n|anclaj|pr[oó]tesis|t[eé]cnica|(creci[oó]|aument[oó]) \d|rotura (peque|median|gran|masiv)|conviene operar/i);
    assert.match(t, /El informe no dice hacia qué lado van los 16 mm/);
    assert.match(t, /Faltan 42 días para la operación/);
    for (const v of ['creatinina', 'hemoglobina', 'potasio']) M.mirarUnResultado(v, true, 'traumatologia');
    assert.match(texto(mesa(Trauma.Traumatologia)), /Los miraste hoy/);
  });
  it('laboratorio: lleno es que una consulta lo nombró; abierto, lo que el dominio deja abierto', () => {
    const h = M.historiaDeHoy([]);
    const todos = Lab.losTubos(h).flatMap((t) => t.resultados.map((r) => ({ id: `${t.hecho.id}-${r.valor}`, ...r })));
    assert.equal(todos.length, 23);
    assert.deepEqual(todos.filter((r) => r.como === 'abierto').map((r) => r.id), ['l6-creatinina', 'l7-creatinina', 'l7-hemoglobina']);
    assert.equal(todos.find((r) => r.id === 'l2-pcr').como, 'sin-nombrar', 'la PCR de 9 volvió al rango en el siguiente');
    assert.deepEqual(Lab.quienLoLeyo(h, 'l1', 'creatinina'), { area: 'clinica', fecha: '2023-08-28', dias: 14 });
    assert.equal(Lab.quienLoLeyo(h, 'l7', 'creatinina'), null);
    // Una que se fue y volvió: con otras más nuevas abiertas, la vieja no vuelve a pedir que la miren.
    const seFue = h.map((x) => (x.id === 'l2' ? { ...x, valores: { ...x.valores, creatinina: { ...x.valores.creatinina, valor: 1.3 } } } : x));
    assert.equal(Lab.losTubos(seFue)[1].resultados[0].como, 'sin-nombrar');
    assert.deepEqual(Lab.loQueNoLlego(h).map((a) => a.pedido.id), ['repetir-tsh'], 'un estudio por imágenes no es de esta mesa');
    M.mirarUnResultado('creatinina', true, 'clinica');
    assert.equal(Lab.losTubos(M.historiaDeHoy(M.loDeHoy().mirados)).at(-1).resultados[0].como, 'leido');
    assert.match(texto(mesa(Lab.Laboratorio)), /Salieron 23 resultados\. Uno sigue fuera de su rango y ninguna consulta lo nombra/);
  });
  it('laboratorio: de lo que salió fuera de rango y ninguna consulta nombra, o sigue así y se cuenta, o se dice qué día volvió', () => {
    const tubos = Lab.losTubos(M.historiaDeHoy([]));
    const t = texto(mesa(Lab.Laboratorio));
    const fuera = tubos.flatMap((x) => x.resultados.filter((r) => r.punto.lugar !== 'dentro' && !r.leyo).map((r) => ({ tubo: x, r })));
    const volvieron = fuera.filter(({ r }) => r.volvio);
    assert.deepEqual(volvieron.map(({ tubo, r }) => [tubo.hecho.id, r.valor, r.volvio]), [['l2', 'pcr', '2024-10-21']]);
    assert.ok(t.includes(`${fuera.length - volvieron.length} siguen fuera de su rango y ninguna consulta los nombra`));
    assert.doesNotMatch(t, /est[aá]n? fuera de su rango|Fuera de su rango y sin leer/, 'la PCR de 9 también salió fuera: lo que se cuenta es lo que sigue');
    assert.match(t, /No lo nombra ninguna, y sigue fuera de su rango/);
    assert.match(texto(pintar(Lab.ElInforme, { tubo: tubos.find((x) => x.hecho.id === 'l2') })), /PCR 9 mg\/l Rango: 0 a 5\. No lo nombra ninguna consulta\. Volvió a su rango el 21 oct 2024\./);
    assert.match(mesa(Lab.Laboratorio), /y volvió a su rango el 21 oct 2024/);
  });
  it('una fuente por renglón, en todas las mesas', () => {
    const h = mesa(Farma.Farmacia).match(/<section class="be-mesa__elegido"[\s\S]*?<\/section>/)[0];
    assert.equal((h.match(/<li><a href/g) ?? []).length, 2, 'las dos del metotrexato');
    for (const pieza of TODAS) assert.doesNotMatch(mesa(pieza), /<\/a>(<\/span>)?(<span>)?( · )?<a /);
  });
  it('la presión de casa y la del consultorio son las del seguimiento: no hay otra copia', () => {
    assert.deepEqual(DeBe.loQueLlegaDeBe(Permisos.permisosDeNora()).enCasa.flatMap((s) => s.tomas), Seguimiento.PRESION_EN_CASA);
    for (const a of readdirSync(CARPETA).filter((x) => /\.tsx?$/.test(x))) assert.doesNotMatch(readFileSync(new URL(a, CARPETA), 'utf8'), /alta: 1[0-9]{2}\b(?!, baja: (85|90) \})|'1\d\d\/\d\d/, a);
  });
  it('laboratorio: el llamado queda con qué, a quién y a qué hora, sin un corte propio, y no da el resultado por leído', () => {
    assert.match(texto(mesa(Lab.Laboratorio)), /No hay un corte cargado para Creatinina: lo fija el laboratorio/);
    const r = Lab.losTubos(M.historiaDeHoy([])).at(-1).resultados[0];
    assert.equal(M.avisar(Lab.elLlamado(r, 'traumatologia', '10:42')), true);
    assert.match(texto(mesa(Trauma.Traumatologia)), /Laboratorio, hoy\. Creatinina 1,24 mg\/dl, del 24 nov 2026\. Por teléfono a las 10:42: atendió Pablo Rey y repitió el dato/);
    const t = texto(mesa(Lab.Laboratorio));
    assert.match(t, /3 siguen fuera de su rango y ninguna consulta los nombra/);
    assert.match(t, /A las 10:42/);
  });
  it('farmacia: el semanal no tiene día hasta que ella lo dice, y entonces tiene uno solo', () => {
    const semanales = A.LISTA.filter((r) => r.cada === 'semana').map((r) => r.id);
    assert.deepEqual(semanales, ['folico', 'metotrexato']);
    for (const r of A.LISTA) assert.ok(r.dosis.includes('semana') === (r.cada === 'semana') && A.LO_INDICO[r.nombre], r.nombre);
    const marcas = (h, r) => (h.match(new RegExp(`aria-label="${r}, [\\s\\S]*?<\\/div>`))[0].match(/class="be-siete__dia" aria-pressed="true"/g) ?? []).length;
    assert.equal(marcas(mesa(Farma.Farmacia), 'Metotrexato'), 0);
    assert.match(texto(mesa(Farma.Farmacia)), /Dos van un solo día por semana, y ningún papel dice cuál/);
    M.contestar({ metotrexato: 1 });
    M.contestar({ metotrexato: 5 });
    assert.equal(marcas(mesa(Farma.Farmacia), 'Metotrexato'), 1);
    assert.match(texto(mesa(Farma.Farmacia)), /El metotrexato va los sábados, y ningún otro día/);
  });
  it('farmacia: los cruces son los de la tabla, se dibujan el día en que caen juntos y lo que no está en la tabla se dice', () => {
    assert.deepEqual(Farma.LOS_CRUCES.map((c) => c.cruce.id).sort(), ['antiinflamatorio-corticoide', 'ara-antiinflamatorio', 'levotiroxina-corticoide', 'metotrexato-antiinflamatorio', 'metotrexato-folico']);
    M.contestar({ metotrexato: 1, ibuprofeno: [1, 3] });
    const h = mesa(Farma.Farmacia);
    assert.equal((h.match(/data-cruza=""/g) ?? []).length, 3, 'dos días con losartán y uno con metotrexato');
    assert.match(texto(h), /10 pares no están en la tabla: no quiere decir que no haya un cruce/);
    assert.match(texto(h), /Nora tomó ibuprofeno 2 días la última semana\. Se cruza con metotrexato, con losartán y con prednisona/);
    assert.match(texto(h), /Ibuprofeno con prednisona\. Sube el riesgo de úlcera y de sangrado del estómago/);
    M.contestar({ caja: 50 });
    assert.match(texto(mesa(Farma.Farmacia)), /La caja de levotiroxina que usa Nora dice 50 µg/);
  });
  it('enfermería: cada barra es el promedio del dominio, y de cómo se tomó solo se llena lo que se sabe', () => {
    const c = Enfe.losControles(M.loDeHoy(), DeBe.loQueLlegaDeBe(Permisos.permisosDeNora()).enCasa);
    assert.deepEqual(c.map((x) => [x.id, x.vale && L.laPresion(x.vale), x.sabe.join()]), [['2026-04-13', '128/79', 'dos'], ['2026-08-10', '133/82', 'dos'], ['consultorio', '136/84', ''], ['2026-12-14', '139/86', 'dos'], ['hoy', null, '']]);
    assert.match(texto(mesa(Enfe.Enfermeria)), /En casa pasó de 128\/79 a 139\/86 en 8 meses\. Hoy falta tomarla/);
    assert.equal(Seguimiento.EN_EL_CONSULTORIO.fecha, C.HECHOS.find((h) => h.id === 'antes-de-operar').fecha);
  });
  it('enfermería: lo que toma hoy se ve en la entrada, y no le llega a quien solo recibe indicaciones', () => {
    assert.equal(M.guardarElControl({ tomas: [p(138, 85), p(139, 85)], brazo: 'izquierdo', como: ['reposo'], peso: 61.8 }), null);
    const t = texto(mesa(Enfe.Enfermeria));
    assert.match(t, /Hoy, 138,5\/85\./);
    assert.match(t, /Cinco minutos sentada, tranquila y en silencio\./);
    assert.match(texto(entrada(null)), /Presión 138,5\/85, de hoy.*Peso 61,8/);
    for (const id of ['entrenador', 'nutricion']) assert.doesNotMatch(texto(comoLaVe(id)), /138,5|61,8/, id);
    M.tenerListo('consentimiento', true);
    assert.match(texto(mesa(Enfe.Enfermeria)), /Para la operación, a Enfermería le falta explicarle el ayuno y explicarle el baño previo\./);
  });
  it('anestesia: está lleno lo que tiene papel, y lo que se contradice es lo que dicen los dos papeles', () => {
    const p = Anes.losPuntos(M.historiaDeHoy([]), M.loDeHoy());
    assert.deepEqual(Object.fromEntries(p.map((x) => [x.id, x.como])), { via: 'falta', pulmon: 'falta', estomago: 'falta', corazon: 'esta', sangre: 'sin-leer', rinon: 'sin-leer' });
    for (const x of p) {
      assert.equal(x.como === 'falta', x.papeles.length === 0, x.id);
      for (const id of x.papeles) assert.ok(C.HECHOS.some((h) => h.id === id), id);
    }
    for (const c of Anes.SE_CONTRADICEN) for (const x of [c.uno, c.otro]) assert.ok(C.HECHOS.find((h) => h.id === x.hecho).texto.includes(x.dice), `${x.hecho}: ${x.dice}`);
    const t = texto(mesa(Anes.Anestesia));
    assert.match(t, /Hay papeles sobre el corazón, la sangre y los riñones\. Sobre la boca, los pulmones y el ayuno, nada\./);
    assert.doesNotMatch(t, /\bASA\b|mallampati|\bapta?\b|riesgo (alto|bajo|medio|quir)|suspender|dejar de tomar|\d+ horas de ayuno/i);
  });
  it('anestesia ve lo que hicieron hoy las otras mesas, y lo que mira queda a su nombre', () => {
    M.contestar({ metotrexato: 0, caja: 50 });
    M.tenerListo('ayuno', true);
    M.guardarElControl({ tomas: [p(138, 85), p(138, 85)], brazo: 'izquierdo', como: [], peso: 61.8 });
    M.mirarUnResultado('creatinina', true, 'anestesia');
    const t = texto(mesa(Anes.Anestesia));
    for (const x of ['La caja que usa dice 50 µg: lo vio Farmacia hoy', 'El lunes, según le dijo a Farmacia', 'Ayuno explicado', '138/85 De hoy, en Enfermería', '61,8 kg']) assert.ok(t.includes(x), x);
    assert.deepEqual(M.historiaDeHoy(M.loDeHoy().mirados).find((h) => h.id === 'mirada-de-hoy-creatinina').autor, { nombre: 'Elena Prado', area: 'anestesia' });
    assert.match(texto(entrada(null)), /Creatinina 1,24, la miró Anestesia hoy/);
  });
  it('imágenes: están todos sus estudios, del más nuevo al más viejo, y vacío el lugar de lo que se pidió', () => {
    const h = M.historiaDeHoy([]);
    const suyos = Ima.ZONAS.flatMap((z) => z.estudios.map((e) => e.id));
    assert.deepEqual([...suyos].sort(), C.HECHOS.filter((x) => x.clase === 'imagen').map((x) => x.id).sort());
    for (const z of Ima.ZONAS) {
      const f = z.estudios.map((e) => C.HECHOS.find((x) => x.id === e.id).fecha);
      assert.deepEqual(f, [...f].sort().reverse(), z.id);
      for (const e of z.estudios) {
        const papel = C.HECHOS.find((x) => x.id === e.id).texto;
        for (const n of e.contesto.match(/\d+(,\d+)?/g) ?? []) assert.ok(papel.includes(n), `${e.id}: ${n}`);
      }
    }
    const pide = Ima.ZONAS.flatMap((z) => (z.pide ? [z.pide.id] : []));
    const abiertos = D.loQueQuedoAbierto(h, C.HOY).flatMap((a) => (a.clase === 'pedido' && !a.pedido.mide ? [a.pedido.id] : []));
    assert.deepEqual([...pide].sort(), [...abiertos].sort());
    const t = texto(mesa(Ima.Imagenes));
    assert.match(t, /Hay 6 estudios en 4 lugares\. De dos que ya se pidieron falta el resultado\./);
    assert.match(t, /Ecografía de tiroides\. Era para antes del 6 oct 2023: pasaron 3 años y 2 meses/);
    for (const para of ['endocrinologia', 'reumatologia', 'traumatologia']) assert.ok(S.profesional(para).quien.laAtiende, para);
  });
  it('kinesiología: cada medida es de una sesión que está en la historia', () => {
    for (const m of A.BRAZO_MEDIDO) assert.equal(C.HECHOS.find((h) => h.id === m.hecho)?.fecha, m.fecha);
    const cierre = C.HECHOS.find((h) => h.id === A.SESIONES.de);
    assert.ok(cierre.titulo.includes(`${A.SESIONES.hechas} sesiones`));
    assert.ok(cierre.texto.startsWith(A.COMO_CERRO));
    for (const f of Object.keys(A.EN_EL_GIMNASIO)) assert.ok(D.FRASES[f], f);
  });
  it('kinesiología: el brazo se mueve arrastrando la punta o con las flechas, y nada es del navegador', () => {
    for (const a of readdirSync(CARPETA).filter((x) => x.endsWith('.tsx'))) assert.doesNotMatch(readFileSync(new URL(a, CARPETA), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /<input|<select|<abbr|\btitle=/, a);
    const k = readFileSync(new URL('kinesiologia.tsx', CARPETA), 'utf8');
    for (const x of ['role="slider"', 'aria-valuenow={mide}', 'onKeyDown={conTeclas}', 'onPointerMove={llevar}', 'ArrowUp', 'Home']) assert.ok(k.includes(x), x);
    const h = mesa(Kinesiologia);
    for (const x of ['5 grados menos', '5 grados más']) assert.ok(h.includes(`aria-label="${x}"`), x);
  });
  it('kinesiología: los ejercicios que nombra están en el catálogo de BE', () => {
    const hay = new Set(JSON.parse(readFileSync(new URL('../public/cuerpo-3d/indice.json', import.meta.url), 'utf8')).ejercicios.map((e) => e.nombre ?? e));
    for (const e of Object.values(A.EN_EL_GIMNASIO).flat()) assert.ok(hay.has(e), e);
  });
  it('nutrición: el plan de hoy no queda por debajo de un día común, cierra con sus macros y cada plato tiene su foto', () => {
    const suma = Nutri.loQueSuma(A.PLAN.map((c) => c.platos[0]));
    assert.equal(suma.kcal, 1588);
    assert.ok(suma.kcal >= DeBe.unDiaComun(A.LO_QUE_COMIO).kcal);
    for (const p of A.PLAN.flatMap((c) => c.platos)) {
      const k = p.proteinas * 4 + p.carbohidratos * 4 + p.grasas * 9;
      assert.ok(Math.abs(k - p.kcal) / p.kcal < 0.08, `${p.nombre}: ${p.kcal} contra ${k}`);
      assert.ok(existsSync(new URL(`../public/clinica-3d/platos/${p.receta}.webp`, import.meta.url)), p.receta);
    }
  });
});

describe('la historia se entera de lo que se hizo hoy en las mesas', () => {
  const enLaHistoria = () => pintar(Historia, {});
  /** Cuántas cosas abiertas dice cada pantalla. */
  const cuantas = () => ({
    entrada: Number(/Quedaron (\d+) cosas abiertas/.exec(texto(entrada(null)))[1]),
    clinica: Number(/(\d+) cosas siguen abiertas/.exec(texto(mesa(Clinica.ClinicaMedica)))[1]),
    historia: Number(/Quedó abierto (\d+)/.exec(texto(enLaHistoria()))[1]),
    puntos: Object.values(MESAS_DE_LA_ENTRADA()).reduce((a, b) => a + b, 0),
  });
  const MESAS_DE_LA_ENTRADA = () => Object.fromEntries([...entrada(null).matchAll(/aria-label="(Una|\d+) cosas? abiertas?"/g)].map((m, i) => [i, m[1] === 'Una' ? 1 : Number(m[1])]));
  const iguales = (n, cuando) => assert.deepEqual(cuantas(), { entrada: n, clinica: n, historia: n, puntos: n }, cuando);
  it('las cosas abiertas son las mismas en la entrada, en Clínica médica y en La historia, pase lo que pase', () => {
    iguales(10, 'al entrar');
    M.mirarUnResultado('creatinina', true, 'clinica');
    iguales(9, 'después de mirar la creatinina');
    M.mirarUnResultado('potasio', true, 'cardiologia');
    iguales(9, 'el potasio no estaba abierto');
    M.mirarUnResultado('hemoglobina', true, 'anestesia');
    iguales(8, 'después de mirar la hemoglobina en otra mesa');
    M.mirarUnResultado('creatinina', false, 'clinica');
    iguales(9, 'si se deshace, vuelve');
  });
  it('dice quién miró qué, qué se midió y qué se contestó', () => {
    assert.doesNotMatch(texto(enLaHistoria()), /Hoy, en las mesas/);
    M.mirarUnResultado('creatinina', true, 'clinica');
    M.guardarElControl({ tomas: [p(138, 85), p(139, 85)], brazo: 'izquierdo', como: [], peso: 61.8 });
    M.contestar({ caja: 50, metotrexato: 5 });
    M.medirElBrazo(95);
    const t = texto(enLaHistoria());
    for (const x of ['Miró creatinina Irene Sosa, Clínica médica', 'Presión 138,5/85, promedio de 138/85 y 139/85, en el brazo izquierdo Rosa Medina, Enfermería', 'Peso 61,8 kg Rosa Medina', 'La caja de levotiroxina que usa dice 50 µg Marcos Vega', 'Toma el metotrexato los sábados', 'hasta 95° Lucía Ferro']) assert.ok(t.includes(x), x);
    assert.ok(!t.includes(D.SI_ES_MUY_ALTA));
  });
  it('la presión de hoy se dice ahí, con sus dos tomas; si es muy alta, qué hacer va arriba de la ficha', () => {
    tomar(p(190, 125), p(192, 126));
    assert.match(texto(enLaHistoria()), /Presión 191\/125,5, promedio de 190\/125 y 192\/126/);
  });
  it('lo que se cerró ya no ofrece ver lo que quedó abierto', () => {
    const ofrece = () => (enLaHistoria().match(/Ver lo que quedó abierto/g) ?? []).length;
    const antes = ofrece();
    const deLaHoja = C.HOJA.flatMap((b) => b.renglones).filter((r) => r.abierto).map((r) => r.abierto);
    assert.equal(antes, deLaHoja.length);
    M.mirarUnResultado('creatinina', true, 'clinica');
    M.mirarUnResultado('hemoglobina', true, 'clinica');
    assert.equal(ofrece(), deLaHoja.filter((id) => !['creatinina', 'hemoglobina'].includes(id)).length);
    // Hoy ningún renglón de la hoja depende de un análisis: se prueba con uno que sí.
    const losartan = C.HOJA.flatMap((b) => b.renglones).find((r) => r.nombre === 'Losartán');
    losartan.abierto = 'creatinina';
    try {
      assert.equal(ofrece(), antes, 'la creatinina ya está mirada');
      M.mirarUnResultado('creatinina', false, 'clinica');
      assert.equal(ofrece(), antes + 1, 'si se deshace, se vuelve a ofrecer');
    } finally { delete losartan.abierto; }
  });
});

describe('se dice lo que consta', () => {
  it('qué dosis de levotiroxina toma no lo afirma ninguna mesa: dicen la que se indicó y la que anotó otro papel', () => {
    for (const pieza of TODAS) assert.doesNotMatch(texto(mesa(pieza)), /(toma|tomaba|es de) (levotiroxina )?(50|75) µg/i, pieza.name);
    const t = texto(mesa(Endo.Endocrinologia));
    assert.match(t, /Indicaste 75 µg\. Cardiología, en diciembre, anotó 50\. Cuál toma, ningún papel lo dice\./);
    for (const pieza of [Anes.Anestesia, Clinica.ClinicaMedica]) assert.match(texto(mesa(pieza)), /Levotiroxina 75 o 50 µg por día/, pieza.name);
    M.contestar({ caja: 50 });
    assert.match(texto(mesa(Endo.Endocrinologia)), /La caja que usa dice 50: lo vio Farmacia hoy\./);
  });
  it('ninguna mesa afirma que nadie leyó, miró o hizo algo: dice que ninguna consulta lo nombra o que no hay resultado', () => {
    const NO_SE_PUEDE_SABER = /nadie (l[aoe]s? )?(ley|mir|anot|hizo|nombr|pid|avis|explic)|esperando que alguien|sin (leer|mirar|hacer|medir)\b|no se (hizo|midi[oó]|repiti[oó]|mide)\b/i;
    // Los títulos de lo que quedó abierto son de `caso.ts` y tienen su propia prueba: acá se mira lo que escriben las mesas.
    const suyos = [...Lectura.loAbierto(M.historiaDeHoy([])).flatMap((a) => [a.titulo, a.dice]), ...C.DATOS.flatMap((d) => [d.titulo, d.detalle])];
    const sinLoDeCaso = (t) => suyos.reduce((x, s) => x.replaceAll(s, ''), t);
    const hay = () => [texto(entrada(null)), ...S.SISTEMAS.map((s) => texto(entrada({ que: 'sistema', id: s.id }))), ...S.PROFESIONALES.map((p) => texto(entrada({ que: 'quien', id: p.id }))), ...TODAS.map((p) => mesa(p))].map(sinLoDeCaso);
    const mal = (cuando) => hay().forEach((t) => assert.doesNotMatch(t, NO_SE_PUEDE_SABER, `${cuando}: ${NO_SE_PUEDE_SABER.exec(t)?.[0]}, en «${t.slice(Math.max(0, NO_SE_PUEDE_SABER.exec(t)?.index - 60), NO_SE_PUEDE_SABER.exec(t)?.index + 40)}»`));
    mal('al entrar');
    // Y lo que se dejan de una mesa a la otra.
    for (const a of readdirSync(CARPETA).filter((x) => /\.tsx?$/.test(x))) for (const [, dice] of readFileSync(new URL(a, CARPETA), 'utf8').matchAll(/dice: [`']([^`']+)/g)) assert.doesNotMatch(dice, NO_SE_PUEDE_SABER, `${a}: ${dice}`);
    M.mirarUnResultado('creatinina', true, 'clinica');
    mal('después de mirar');
  });
  it('el ayuno de la muestra va entero, igual en Laboratorio y en lo que le deja a Enfermería', () => {
    for (const x of [/Ocho horas/, /hasta 300 ml/, /sin calorías/, /nada en la última hora/]) assert.match(Lab.EL_AYUNO, x);
    assert.ok(texto(mesa(Lab.Laboratorio)).includes(Lab.EL_AYUNO));
    assert.match(readFileSync(new URL('laboratorio.tsx', CARPETA), 'utf8'), /para: 'enfermeria', dice: `[^`]*\$\{EL_AYUNO\}/);
  });
  it('cada remedio está una sola vez en la lista, lo traiga o no `caso.ts`', () => {
    assert.equal(A.LISTA.length, 6);
    assert.deepEqual([...new Set([...C.TOMA.map((t) => t.nombre), 'Ácido fólico'])].sort(), A.LISTA.map((r) => r.nombre).sort());
    assert.equal((texto(mesa(Clinica.ClinicaMedica)).match(/Ácido fólico 5 mg/g) ?? []).length, 1);
  });
});

describe('lo que Nora anotó en BE', () => {
  const apagar = (...datos) => datos.forEach((d) => Permisos.tocarElPermiso(d));
  it('un día común es el promedio de días que anotó, y los que se muestran son los últimos que anotó', () => {
    const comun = DeBe.unDiaComun(A.LO_QUE_COMIO);
    const anotados = A.LO_QUE_COMIO.filter((d) => d.kcal !== null);
    assert.deepEqual(anotados.map((d) => d.fecha), Seguimiento.COMIO_EN_BE.map((d) => d.fecha), 'todos los días del seguimiento, y ninguno más');
    assert.equal(comun.kcal, Math.round(anotados.slice(0, 28).reduce((s, d) => s + d.kcal, 0) / 28));
    const t = texto(mesa(Nutri.Nutricion));
    assert.ok(t.includes(comun.de) && /Promedio de los 28 días que anotó del 2 nov al 29 nov/.test(comun.de), comun.de);
    assert.equal(DeBe.unDiaComun(A.LO_QUE_COMIO.slice(0, 20)), null, 'con menos días no hay promedio');
    const conHuecos = A.LO_QUE_COMIO.map((d, i) => (i % 5 === 4 ? { ...d, kcal: null } : d));
    const suyos = conHuecos.filter((d) => d.kcal !== null).slice(0, 28);
    assert.equal(DeBe.unDiaComun(conHuecos).kcal, Math.round(suyos.reduce((s, d) => s + d.kcal, 0) / 28), 'un día sin anotar no entra en la cuenta');
    assert.equal(DeBe.unDiaComun(conHuecos.slice(0, 30)), null, 'ni se cuenta como anotado');
  });
  it('si lo apaga, ninguna mesa lo muestra, y el vacío no dice que existe', () => {
    const DE_BE = /128\/79|133\/82|139\/86|En casa (pas|ven)|135\/85/;
    assert.match(texto(mesa(Enfe.Enfermeria)), DE_BE);
    assert.match(texto(mesa(Anes.Anestesia)), DE_BE);
    apagar('presion', 'comidas', 'entrenamiento');
    const todas = TODAS.map((m) => texto(mesa(m)));
    for (const [i, t] of todas.entries()) {
      assert.doesNotMatch(t, DE_BE, TODAS[i].name);
      assert.doesNotMatch(t, /apag[oó]|no (lo |la )?compart|permiso|un día común: |menos de la mitad el|La última vez fue el/i, TODAS[i].name);
    }
    assert.match(texto(mesa(Enfe.Enfermeria)), /En el consultorio dio 136\/84 el 3 dic 2026\. Hoy falta tomarla/);
    assert.match(texto(mesa(Anes.Anestesia)), /136\/84 En el consultorio, del 3 dic 2026/);
    assert.match(texto(mesa(Nutri.Nutricion)), /El plan de hoy: 5 comidas y 1588 kcal\./);
    tomar(p(150, 92), p(150, 92));
    assert.match(texto(mesa(Enfe.Enfermeria)), /Hoy, 150\/92\. En el consultorio, 136\/84 el 3 dic 2026\./);
    for (const m of TODAS) assert.doesNotMatch(mesa(m), /NaN|undefined|Infinity/, m.name);
  });
  it('ninguna mesa lo lee por otro lado', () => {
    for (const a of readdirSync(CARPETA).filter((x) => /\.tsx?$/.test(x) && x !== 'lo-de-be.ts' && x !== 'caso-areas.ts')) assert.doesNotMatch(readFileSync(new URL(a, CARPETA), 'utf8'), /PRESION_EN_CASA|PESOS_EN_BE|ENTRENO_EN_BE|COMIO_EN_BE|DURMIO_EN_BE|\bLO_QUE_(COMIO|HIZO)\b/, a);
  });
});

describe('cómo está escrito', () => {
  const archivos = readdirSync(CARPETA).map((a) => ({ a, t: readFileSync(new URL(a, CARPETA), 'utf8') }));
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  it('nada de salud en el navegador ni en la dirección', () => {
    for (const { a, t } of archivos) assert.doesNotMatch(sinComentarios(t), /localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(/, a);
    const van = archivos.flatMap(({ t }) => [...sinComentarios(t).matchAll(/cambiarLaDireccion\(([^,]+)/g)].map((m) => m[1]));
    assert.deepEqual([...new Set(van)].sort(), ["'/nuevo/clinica?ver=seguimiento'", 'RUTA', '`${RUTA}&mesa=${m}`'].sort());
  });
  it('nadie dice por qué pasó, qué tomar ni que está bien', () => {
    M.mirarUnResultado('creatinina', true);
    const t = [entrada(null), ...S.SISTEMAS.map((s) => entrada({ que: 'sistema', id: s.id })), ...TODAS.map(mesa)].map(texto).join(' ');
    assert.doesNotMatch(t, /\b(debido a|por culpa|a causa de|provoc[oó]|conviene (empezar|dejar|suspender)|dej(e|á) de tomar|cumplimiento|adherencia|volumen|en preparaci[oó]n|de prueba)\b/i);
  });
  it('sin 3D, el aviso queda encima de las tarjetas y sin esfumarse', () => {
    const css = archivos.find((x) => x.a === 'areas.css').t;
    const regla = css.match(/\.be-mesa \.be-areas__cuerpo\[data-estado='falla'\] \{([^}]*)\}/)[1];
    const deLasTarjetas = [...css.matchAll(/\.be-areas__sistemas > div \{\s*z-index: (\d+)/g)].map((m) => Number(m[1]));
    assert.ok(Number(/z-index: (\d+)/.exec(regla)[1]) > Math.max(...deLasTarjetas));
    assert.match(regla, /mask: none/);
    assert.match(regla, /overflow: visible/);
  });
  it('con el dedo, cada casilla de Enfermería se toca en todo su renglón, de 44 px', () => {
    const css = archivos.find((x) => x.a === 'areas.css').t;
    const conElDedo = css.slice(css.lastIndexOf('@media (pointer: coarse)'));
    assert.match(conElDedo, /\.be-mesa \.be-casilla \{[^}]*min-height: 2\.75rem/);
    assert.match(conElDedo, /\.be-mesa \.be-casilla > input \{[^}]*inset: 0;[^}]*width: 100%;[^}]*height: 100%/);
  });
  it('los colores salen de las fichas de BE', () => {
    const css = archivos.find((x) => x.a === 'areas.css').t;
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsl/i);
  });
  it('el panel que dice las indicaciones firmadas crece con ellas: nunca las corta', () => {
    const css = archivos.find((x) => x.a === 'areas.css').t;
    const reglas = [...css.matchAll(/^\s*\.be-areas__dice \{([^}]*)\}/gm)].map((m) => m[1]);
    assert.ok(reglas.length > 0);
    for (const r of reglas) assert.doesNotMatch(r, /(^|[\s;])(height|max-height|overflow[a-z-]*|block-size)\s*:/);
  });
});
