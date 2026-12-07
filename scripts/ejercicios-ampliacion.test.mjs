/**
 * DL-234 · ampliación 1 del catálogo de ejercicios (aprobada por Dirección el 2026-12-07): la prueba de contenido de
 * `prisma/datos/catalogo-base/ejercicios-ampliacion-1.json` y de su migración. Exige, como la del catálogo base: fuente,
 * licencia y nombre en castellano de cada uno; nombres que no repiten ninguno del catálogo (ni los alternativos); una
 * clasificación con los valores del dominio; zonas propuestas válidas para el comando de curaduría; y que la migración sea
 * exactamente la que sale del generador, solo con inserciones que saltean lo que ya está.
 *
 * Usa el dominio compilado (`npm run build:domain`, como el resto de `npm test`); no toca la red ni la base.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CARPETA_DE_LA_CLASIFICACION } from './catalogo-base/generar-clasificacion.mjs';
import {
  CARPETA_DE_LA_AMPLIACION,
  CON_MARCA,
  clasificacionEnCodigos,
  ESPACIO_PROPIO,
  idDeEjercicioPropio,
  idDeVersionDeEjercicioPropio,
  idsDeLaAmpliacion,
  nombresAlternativosPropios,
  procedenciaDePropio,
  SIN_MARCA,
  sqlDeLaAmpliacion,
  zonasDeLaAmpliacion,
} from './catalogo-base/generar-ejercicios-ampliacion.mjs';
import { comparable, ESPACIO, idDeEjercicio, nombresAlternativosDeEjercicio, procedenciaDeEjercicio, uuidV5 } from './catalogo-base/sql.mjs';

const require = createRequire(import.meta.url);
const d = require('../packages/domain/dist/index.js');
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (...partes) => readFileSync(join(RAIZ, ...partes), 'utf8').replace(/\r\n/g, '\n');
const base = JSON.parse(leer('prisma', 'datos', 'catalogo-base', 'ejercicios.json'));
const nuevos = JSON.parse(leer('prisma', 'datos', 'catalogo-base', 'ejercicios-ampliacion-1.json'));
const repetidos = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);

/** Los nombres que ya están en el catálogo: los de demostración (WP-06) con sus alternativos, y los del catálogo base con los suyos. */
const DEMOSTRACION = [...leer('prisma', 'migrations', '20260921100000_circuito_de_entrenamiento', 'migration.sql').matchAll(/'[0-9a-f-]{36}', '[0-9a-f-]{36}', '([^']+)', 'DISPONIBLE', '\{"fuente":"catalogo-sintetico-wp06"/g)].map((m) => m[1]);
const ALTERNATIVOS_DE_DEMOSTRACION = [
  ...leer('prisma', 'migrations', '20261017010200_nombres_alternativos_del_catalogo_de_demostracion', 'migration.sql').matchAll(/'[0-9a-f-]{36}', '4f1b2c6e-[0-9a-f-]{27}', '([^']+)', '(?:ES|EN)'/g),
].map((m) => m[1]);
const YA_ESTAN = new Set(
  [...DEMOSTRACION, ...ALTERNATIVOS_DE_DEMOSTRACION, ...base.ejercicios.flatMap((e) => [e.nombre, ...nombresAlternativosDeEjercicio(e).map((n) => n.nombre)])].map(comparable),
);

function exigirNombre(nombre, que) {
  assert.equal(typeof nombre, 'string', `${que}: el nombre es un texto`);
  assert.ok(nombre.trim() !== '' && nombre === nombre.trim() && !/\s{2,}/.test(nombre), `${que}: «${nombre}» sin espacios de más`);
  assert.ok(nombre.length <= d.LARGO_DEL_NOMBRE_DE_EJERCICIO, `${que}: «${nombre}» tiene hasta ${d.LARGO_DEL_NOMBRE_DE_EJERCICIO} caracteres`);
}

test('DL-234 · son 41: 33 de wger que el catálogo base no tenía y 8 propios de BE, cada uno una sola vez', () => {
  assert.equal(nuevos.ejercicios.length, 33);
  assert.equal(nuevos.propiosDeBe.length, 8);
  const wger = nuevos.ejercicios.map((e) => e.wgerId);
  assert.deepEqual(repetidos(wger), []);
  for (const id of wger) assert.ok(Number.isInteger(id) && id > 0, `wgerId ${id}`);
  const sembrados = new Set(base.ejercicios.map((e) => e.wgerId));
  assert.deepEqual(wger.filter((id) => sembrados.has(id)), [], 'ninguno estaba en el catálogo base');
  // Los números del proveedor falso de las pruebas de integración no son del catálogo.
  const bloque = /export const WGER = \{([\s\S]*?)\} as const;/.exec(leer('test', 'integration', 'soporte-proveedores.ts'))[1];
  const deLasPruebas = [...bloque.matchAll(/:\s*'(\d+)'/g)].map((m) => Number(m[1]));
  assert.deepEqual(wger.filter((id) => deLasPruebas.includes(id)), []);
  const claves = nuevos.propiosDeBe.map((p) => p.clave);
  assert.deepEqual(repetidos(claves), []);
  for (const c of claves) assert.match(c, /^[a-z0-9]+(-[a-z0-9]+)*$/, `clave ${c}`);
  // La misma fuente y las mismas licencias que el catálogo base; la consulta, la de esta ampliación.
  assert.deepEqual(nuevos.fuente.licencias, base.fuente.licencias);
  assert.equal(nuevos.fuente.descargadoEl, '2026-12-01');
  assert.match(nuevos.siembra, /DL-234/);
});

test('DL-234 · los de wger: fuente, licencia, autoría declarada o ausente y nombre en castellano, como el catálogo base', () => {
  for (const e of nuevos.ejercicios) {
    const que = `wger ${e.wgerId}`;
    exigirNombre(e.nombre, que);
    assert.ok(e.traducciones.en, `${que}: wger lo publica en inglés`);
    if (e.origenDelNombre === 'WGER') assert.equal(e.nombre.toLocaleLowerCase('es'), e.traducciones.es.nombre.toLocaleLowerCase('es'), `${que}: es la traducción de wger`);
    else {
      assert.equal(e.origenDelNombre, 'PROPIO', que);
      assert.notEqual(comparable(e.nombre), comparable(e.traducciones.en.nombre), `${que}: «${e.nombre}» está en castellano`);
      if (e.traducciones.es) assert.notEqual(e.nombre.toLocaleLowerCase('es'), e.traducciones.es.nombre.toLocaleLowerCase('es'), que);
    }
    const procedencia = procedenciaDeEjercicio(e, nuevos.fuente);
    const fuente = d.FuenteExternaSchema.parse(procedencia.fuenteExterna);
    assert.equal(fuente.provider, 'WGER');
    assert.equal(fuente.externalId, String(e.wgerId));
    assert.ok(['CC-BY-SA-3.0', 'CC-BY-SA-4.0', 'CC0-1.0', 'CC-BY-4.0'].includes(fuente.license.id), `${que}: licencia libre (${fuente.license.id})`);
    assert.ok(procedencia.declaradoPorWger.categoria && procedencia.declaradoPorWger.license.id, que);
  }
});

test('DL-234 · los propios de BE: sin fuente externa, con su clave, su nombre y por qué no son de wger', () => {
  for (const p of nuevos.propiosDeBe) {
    exigirNombre(p.nombre, p.clave);
    assert.ok(typeof p.sinWger === 'string' && p.sinWger.trim().length > 20, `${p.clave}: por qué no es de wger`);
    const procedencia = procedenciaDePropio(p, nuevos.siembra);
    assert.deepEqual([procedencia.fuente, procedencia.carga, procedencia.clave], ['catalogo-propio-de-be', 'CURADURIA_BE', p.clave]);
    assert.equal(procedencia.fuenteExterna, undefined, `${p.clave}: no tiene fuente externa`);
  }
  // La API dice «Propio de BE» por esa misma fuente.
  assert.match(leer('apps', 'api', 'src', 'administracion', 'ejercicios-de-todos.service.ts'), /export const FUENTE_PROPIA_DE_BE = 'catalogo-propio-de-be';/);
  assert.ok(d.OrigenDeEjercicioDeTodosSchema.options.includes('BE'));
});

test('DL-234 · ningún nombre ni alternativo repite uno del catálogo, ni uno de los 41 nuevos', () => {
  const todos = [
    ...nuevos.ejercicios.map((e) => ({ que: `wger ${e.wgerId}`, nombre: e.nombre, alternativos: nombresAlternativosDeEjercicio(e) })),
    ...nuevos.propiosDeBe.map((p) => ({ que: p.clave, nombre: p.nombre, alternativos: nombresAlternativosPropios(p) })),
  ];
  const nombres = todos.map((x) => comparable(x.nombre));
  assert.deepEqual(repetidos(nombres), [], 'sin nombres repetidos entre los nuevos');
  assert.equal(DEMOSTRACION.length, 12);
  assert.ok(ALTERNATIVOS_DE_DEMOSTRACION.length >= 15);
  for (const x of todos) {
    assert.ok(!YA_ESTAN.has(comparable(x.nombre)), `${x.que}: «${x.nombre}» ya es un nombre del catálogo`);
    const propios = x.alternativos.map((n) => comparable(n.nombre));
    assert.deepEqual(repetidos(propios), [], `${x.que}: sin alternativos repetidos`);
    assert.ok(!propios.includes(comparable(x.nombre)), `${x.que}: ningún alternativo repite el nombre`);
    for (const n of x.alternativos) {
      exigirNombre(n.nombre, `${x.que}, alternativo`);
      assert.ok(['ES', 'EN'].includes(n.idioma), `${x.que}: idioma de «${n.nombre}»`);
      assert.ok(n.region === null || /^[A-Z]{2}$/.test(n.region), `${x.que}: región de «${n.nombre}»`);
      assert.ok(['PROVEEDOR', 'SIEMBRA_DE_BE'].includes(n.origen), `${x.que}: origen de «${n.nombre}»`);
      assert.ok(!YA_ESTAN.has(comparable(n.nombre)), `${x.que}: «${n.nombre}» ya es un nombre del catálogo`);
      assert.ok(!nombres.includes(comparable(n.nombre)), `${x.que}: «${n.nombre}» es el nombre de otro de los nuevos`);
    }
  }
  // Lo que se atribuye a wger es un texto de wger, tal cual; los propios no tienen nada de un proveedor.
  for (const e of nuevos.ejercicios) {
    for (const n of nombresAlternativosDeEjercicio(e).filter((x) => x.origen === 'PROVEEDOR')) assert.ok([e.traducciones.en?.nombre, e.traducciones.es?.nombre].includes(n.nombre), `wger ${e.wgerId}: «${n.nombre}» es de wger`);
  }
  for (const p of nuevos.propiosDeBe) assert.ok(nombresAlternativosPropios(p).every((n) => n.origen === 'SIEMBRA_DE_BE'), p.clave);
  // Entre los 41 alternativos, ninguno se repite (el buscador los pondría en dos ejercicios).
  const alternativos = todos.flatMap((x) => x.alternativos.map((n) => comparable(n.nombre)));
  assert.deepEqual(repetidos(alternativos), []);
});

test('DL-234 · la clasificación de cada uno, con los valores del dominio (DL-197)', () => {
  for (const x of [...nuevos.ejercicios.map((e) => ({ que: `wger ${e.wgerId}`, c: e.clasificacion })), ...nuevos.propiosDeBe.map((p) => ({ que: p.clave, c: p.clasificacion }))]) {
    const c = clasificacionEnCodigos(x.c, x.que);
    const contrato = d.ClasificacionDeEjercicioSchema.parse({ muscleGroup: c.grupo, equipment: c.equipamiento, movementPattern: c.patron, joints: c.articulaciones });
    assert.ok(contrato.muscleGroup && contrato.movementPattern && contrato.joints && contrato.equipment.length > 0, x.que);
    assert.deepEqual(repetidos(contrato.equipment), [], `${x.que}: sin equipamiento repetido`);
  }
  assert.throws(() => clasificacionEnCodigos({ grupo: 'Cuello', equipamiento: 'Barra', patron: 'Empuje', articulaciones: 'Multi' }, 'x'), /valor desconocido/);
});

test('DL-234 · las zonas propuestas son válidas para el comando de curaduría, y el cardio por tiempo queda sin zonas', () => {
  for (const { nombre, zonas } of idsDeLaAmpliacion(nuevos)) {
    assert.ok(['auditoría', 'propuesta'].includes(zonas.fuente), `${nombre}: fuente de las zonas`);
    const todas = [...zonas.principales, ...zonas.secundarias];
    assert.deepEqual(d.problemasDeZonas(todas.map((zoneId) => ({ zoneId }))), [], `${nombre}: zonas conocidas y sin repetir`);
    if (todas.length === 0) assert.match(zonas.nota, /^SIN ZONAS\./, `${nombre}: sin zonas a propósito, y lo dice`);
    else assert.ok(zonas.principales.length > 0, `${nombre}: con zonas, al menos una principal`);
  }
  const { archivo, tabla } = zonasDeLaAmpliacion(nuevos, d.nombreDeZona);
  d.ArchivoDeZonasCuradasSchema.parse(archivo);
  assert.equal(archivo.ejercicios.length, 39, 'la escaladora y la máquina de esquí quedan sin zonas');
  assert.equal(tabla.trim().split('\r\n').length, 42, 'la tabla tiene los 41 y la cabecera');
});

test('DL-234 · los identificadores son UUID v5 deterministas: los de wger como el catálogo base, los propios en su espacio', () => {
  assert.equal(ESPACIO_PROPIO, uuidV5('be.catalogo-propio-de-be', '6ba7b811-9dad-11d1-80b4-00c04fd430c8'));
  assert.notEqual(ESPACIO_PROPIO, ESPACIO);
  const ids = idsDeLaAmpliacion(nuevos).map((x) => x.exerciseId);
  assert.equal(ids.length, 41);
  assert.deepEqual(repetidos(ids), []);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  // Calcular dos veces da lo mismo, y la versión no es el ejercicio.
  assert.equal(idDeEjercicioPropio('estocada-lateral'), idDeEjercicioPropio('estocada-lateral'));
  assert.notEqual(idDeEjercicioPropio('estocada-lateral'), idDeVersionDeEjercicioPropio('estocada-lateral'));
  assert.equal(idsDeLaAmpliacion(nuevos)[0].exerciseId, idDeEjercicio(nuevos.ejercicios[0].wgerId));
});

test('DL-234 · la migración es la que sale de los datos, va después de la clasificación y solo agrega filas', () => {
  const sql = leer('prisma', 'migrations', CARPETA_DE_LA_AMPLIACION, 'migration.sql');
  assert.equal(sql, sqlDeLaAmpliacion(nuevos));
  assert.equal(sqlDeLaAmpliacion(nuevos), sqlDeLaAmpliacion(JSON.parse(JSON.stringify(nuevos))));
  assert.ok(CARPETA_DE_LA_AMPLIACION > CARPETA_DE_LA_CLASIFICACION);
  const sentencias = sql.split(/;\s*\n/).filter((s) => s.includes('INSERT INTO'));
  assert.equal(sentencias.length, 9, 'cuatro de wger, tres de los propios y dos de la clasificación');
  for (const s of sentencias) assert.match(s, /ON CONFLICT (\("id"\) )?DO NOTHING$/, 'cada inserción saltea lo que ya está');
  assert.doesNotMatch(sql, /^\s*(UPDATE|DELETE|ALTER|DROP|CREATE|TRUNCATE)\b/im);
  // Sin zonas ni imágenes: las carga el comando de curaduría después.
  assert.doesNotMatch(sql, /asignacion_de_zonas_de_ejercicio|asociacion_de_imagen_de_ejercicio/);
  for (const e of nuevos.ejercicios) assert.ok(sql.includes(`('${idDeEjercicio(e.wgerId)}', '${e.wgerId}', '${comparable(e.nombre).replace(/'/g, "''")}')`), `wger ${e.wgerId}`);
  for (const p of nuevos.propiosDeBe) assert.ok(sql.includes(`('${idDeEjercicioPropio(p.clave)}', `), p.clave);
  // La marca de esta ampliación, no la del tramo 2: las pruebas del catálogo base cuentan por esa marca.
  assert.doesNotMatch(sql, /DL-141 · tramo 2/);
  assert.match(sql, /"receivedAt":"2026-12-01T00:00:00.000Z"/);
});

test('DL-234 · ninguno se crea si su nombre ya es el de uno de todos disponible, como lo compara Administración, y se avisa', () => {
  const busqueda = leer('apps', 'api', 'src', 'http', 'busqueda.ts');
  assert.ok(busqueda.includes(`export const CON_MARCA = '${CON_MARCA}';`));
  assert.ok(busqueda.includes(`export const SIN_MARCA = '${SIN_MARCA}';`));
  const sql = leer('prisma', 'migrations', CARPETA_DE_LA_AMPLIACION, 'migration.sql');
  const bloques = sql.split(/;\s*\n/);
  const paso = (titulo) => bloques.find((b) => b.includes(titulo));
  // Revisión de PR 379: el mismo cuidado en los de wger (paso 1) y en los propios (paso 5): contra la versión vigente y
  // DISPONIBLE (uno dado de baja no lo impide) y contra sus nombres alternativos sin retirar.
  for (const titulo of ['-- 1. Los ejercicios de wger', '-- 5. Los ejercicios propios de BE']) {
    const bloque = paso(titulo);
    assert.ok(bloque, titulo);
    assert.match(bloque, /(AND|WHERE) NOT EXISTS \(SELECT 1 FROM "version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e/, titulo);
    assert.match(bloque, /v\."disponibilidad" = 'DISPONIBLE'/, titulo);
    assert.match(bloque, /"nombre_alternativo_de_ejercicio" a/, titulo);
    assert.match(bloque, /"retiro_de_nombre_alternativo_de_ejercicio" r/, titulo);
  }
  assert.match(paso('-- 1. Los ejercicios de wger'), /x\."id_externo" = n\."id_externo"\)\n\s+AND NOT EXISTS/);
  // Lo omitido se avisa, con la misma condición, antes de sembrar: un NOTICE por cada uno, para los 41.
  const aviso = paso('-- 0. Lo que no se siembra por el nombre');
  assert.match(aviso, /^DO \$\$ DECLARE omitido record; BEGIN$/m);
  assert.match(aviso, /RAISE NOTICE 'DL-234: no se siembra «%»: ya hay un ejercicio de todos disponible con ese nombre\.', omitido\."nombre"; END LOOP; END \$\$$/);
  assert.equal((aviso.match(/^ {6}\('[0-9a-f-]{36}', /gm) ?? []).length, 41);
  assert.ok(!aviso.includes('INSERT INTO'));
});
