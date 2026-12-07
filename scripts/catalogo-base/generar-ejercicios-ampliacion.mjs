/**
 * DL-234 · ampliación 1 del catálogo de ejercicios (aprobada por Dirección el 2026-12-07) · escribe la migración que suma
 * los 41 ejercicios que faltaban, desde los datos curados:
 *   prisma/datos/catalogo-base/ejercicios-ampliacion-1.json → prisma/migrations/20261207120000_catalogo_de_ejercicios_ampliacion_1/migration.sql
 *
 * - **Los de wger** son la misma siembra que la del catálogo base (`sqlDeEjercicios`: mismo formato, misma forma de citar,
 *   mismos identificadores UUID v5 en el espacio «be.dl-141.catalogo-base»), con la marca de esta ampliación, en una
 *   migración nueva: la del catálogo base ya está aplicada y no se regenera (el precedente es el de los alimentos del
 *   Recetario, `generar-alimentos-del-recetario.mjs`).
 * - **Los propios de BE** (wger no tiene un equivalente limpio) son CONTROLLED_IMPORT sin profesional y sin ítem externo,
 *   como lo que carga Administración (DL-207): así los ven todos, también en producción, donde lo BE_SYNTHETIC_SEED (la
 *   demostración) no se ofrece (UF-09). Su procedencia dice «catalogo-propio-de-be», y sus identificadores son UUID v5 en
 *   su propio espacio, «be.catalogo-propio-de-be», a partir de una clave que no cambia aunque cambie el nombre.
 * - **La clasificación** (DL-197) de los 41 va en la misma migración, como la primera de cada uno. Las **zonas** no: son una
 *   propuesta para que la revise Dirección, y se cargan después con el comando de curaduría (`--zonas` escribe el archivo
 *   para ese comando y la tabla para revisarlo).
 *
 * Uso: node scripts/catalogo-base/generar-ejercicios-ampliacion.mjs [--verificar] [--zonas <carpeta>]
 * Con --verificar no escribe: falla si la migración del repositorio no es la que sale de los datos. Con --zonas escribe,
 * además, `zonas.json` y `zonas-propuestas.csv` en esa carpeta (fuera del repositorio; necesita `npm run build:domain`).
 * Solo módulos nativos de Node 22.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARTICULACIONES, EQUIPO, GRUPO, PATRON } from './generar-clasificacion.mjs';
import { comparable, idDeEjercicio, MOMENTO, SIEMBRA_DE_EJERCICIOS, sqlDeEjercicios, uuidV5 } from './sql.mjs';

export const CARPETA_DE_LA_AMPLIACION = '20261207120000_catalogo_de_ejercicios_ampliacion_1';
export const MOMENTO_DE_LA_AMPLIACION = '2026-12-07T12:00:00.000Z';
/** Cuándo se bajó wger para esta ampliación: la fuente externa dice que se recibió ese día, como en el tramo 2. */
export const RECIBIDO_DE_WGER = '2026-12-01T00:00:00.000Z';
export const FUENTE_PROPIA = 'catalogo-propio-de-be';
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NOTA_DEL_PROPIO = 'Ejercicio propio del catálogo de BE: no es una recomendación ni una prescripción (INV-06-143).';
const NOTA_DEL_NOMBRE_PROPIO = 'Nombre alternativo curado por BE para un ejercicio propio del catálogo: no es una recomendación ni una prescripción (INV-06-143).';
/**
 * Las letras con marca y sin ella, como las compara la base al cuidar que un nombre del catálogo de todos no se repita
 * (`CON_MARCA` y `SIN_MARCA` de `apps/api/src/http/busqueda.ts`, que usa Administración en `nombreLibre`).
 */
export const CON_MARCA = 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç';
export const SIN_MARCA = 'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc';

// ─── Identificadores de los propios de BE ────────────────────────────────────────────────────────

/** El espacio de nombres de los ejercicios propios de BE: el UUID v5 de «be.catalogo-propio-de-be» en el espacio URL. */
export const ESPACIO_PROPIO = uuidV5('be.catalogo-propio-de-be', '6ba7b811-9dad-11d1-80b4-00c04fd430c8');
export const idDeEjercicioPropio = (clave) => uuidV5(`be:${clave}:ejercicio`, ESPACIO_PROPIO);
export const idDeVersionDeEjercicioPropio = (clave) => uuidV5(`be:${clave}:version`, ESPACIO_PROPIO);
const idDeNombrePropio = (clave, n) => uuidV5(`be:${clave}:nombre:${n.idioma}:${n.region ?? ''}:${n.nombre}`, ESPACIO_PROPIO);

/** El ejercicio de cada uno de los 41, en el orden de los datos: los de wger primero y después los propios. */
export function idsDeLaAmpliacion(datos) {
  return [
    ...datos.ejercicios.map((e) => ({ nombre: e.nombre, exerciseId: idDeEjercicio(e.wgerId), wgerId: e.wgerId, clave: null, zonas: e.zonasPropuestas })),
    ...datos.propiosDeBe.map((p) => ({ nombre: p.nombre, exerciseId: idDeEjercicioPropio(p.clave), wgerId: null, clave: p.clave, zonas: p.zonasPropuestas })),
  ];
}

// ─── Lo que se escribe ───────────────────────────────────────────────────────────────────────────

const texto = (valor) => (valor === null || valor === undefined ? 'NULL' : `'${String(valor).replace(/'/g, "''")}'`);
const json = (valor) => texto(JSON.stringify(valor));
const comentario = (valor) => String(valor).replace(/[\r\n;]+/g, ' ');
const filas = (lista) => lista.map(({ valores, nota }, i) => `    (${valores.join(', ')})${i < lista.length - 1 ? ',' : ''} -- ${comentario(nota)}`).join('\n');

/** La clasificación de la curaduría (en castellano, como la tabla de DL-197) en los códigos del contrato. */
export function clasificacionEnCodigos(c, que) {
  const equipo = c.equipamiento.split('+').map((x) => x.trim()).filter(Boolean);
  const r = { grupo: GRUPO[c.grupo], equipamiento: equipo.map((x) => EQUIPO[x]), patron: PATRON[c.patron], articulaciones: ARTICULACIONES[c.articulaciones] };
  if (!r.grupo || !r.patron || !r.articulaciones || equipo.length === 0 || r.equipamiento.some((x) => !x)) throw new Error(`${que}: la clasificación tiene un valor desconocido (${JSON.stringify(c)})`);
  return r;
}

/** Los nombres alternativos de un propio de BE: todos curados por BE. Uno igual al nombre no agrega nada y no va. */
export function nombresAlternativosPropios(p) {
  return p.nombresAlternativos.map((n) => ({ region: null, origen: 'SIEMBRA_DE_BE', ...n })).filter((n) => comparable(n.nombre) !== comparable(p.nombre));
}

export function procedenciaDePropio(p, siembra) {
  return { fuente: FUENTE_PROPIA, carga: 'CURADURIA_BE', siembra, clave: p.clave, sinWger: p.sinWger, nota: NOTA_DEL_PROPIO };
}

const clasificacionSql = (c) =>
  [texto(c.grupo), `ARRAY[${c.equipamiento.map(texto).join(', ')}]::"EquipamientoDeEjercicio"[]`, texto(c.patron), texto(c.articulaciones)];

export function sqlDeLaAmpliacion(datos) {
  const { fuente, ejercicios, propiosDeBe, siembra } = datos;
  const momento = `${texto(MOMENTO_DE_LA_AMPLIACION)}::timestamptz`;
  const todo = sqlDeEjercicios({ fuente, ejercicios });
  const deWger = todo
    .slice(todo.indexOf('-- 1. Los ejercicios'))
    .replaceAll(`"receivedAt":"${MOMENTO}"`, `"receivedAt":"${RECIBIDO_DE_WGER}"`)
    .replaceAll(MOMENTO, MOMENTO_DE_LA_AMPLIACION)
    .replaceAll(SIEMBRA_DE_EJERCICIOS, siembra)
    .trimEnd();
  const nombresPropios = propiosDeBe.flatMap((p) => nombresAlternativosPropios(p).map((n) => ({ p, n })));
  const marca = jsonDeLaClasificacion(siembra);

  const cabecera = [
    `-- DL-234 · ampliación 1 del catálogo de ejercicios (aprobada por Dirección el 2026-12-07): ${ejercicios.length + propiosDeBe.length} ejercicios de uso diario que`,
    `-- faltaban. ${ejercicios.length} de wger (https://wger.de/), bajados el ${fuente.descargadoEl}, con la misma siembra y la misma forma de citar que el`,
    `-- catálogo base (20261019120000), y ${propiosDeBe.length} propios de BE porque wger no tiene un equivalente limpio: ${propiosDeBe.map((p) => p.nombre).join(', ')}.`,
    `-- GENERADA por scripts/catalogo-base/generar-ejercicios-ampliacion.mjs desde prisma/datos/catalogo-base/ejercicios-ampliacion-1.json:`,
    `-- no se edita a mano. La migración del catálogo base ya está aplicada y no se regenera: una ampliación es otro archivo y otra migración.`,
    `-- - Los de wger son CONTROLLED_IMPORT del proveedor WGER, sin profesional, con su ítem externo (D-1). Si un profesional ya`,
    `--   importó alguno, no se crea otro: los nombres alternativos y la clasificación van al que ya estaba.`,
    `-- - Los propios de BE son CONTROLLED_IMPORT sin profesional y sin ítem externo, como lo que carga Administración (DL-207),`,
    `--   para que los vean todos también en producción (lo BE_SYNTHETIC_SEED es la demostración, que producción no ofrece: UF-09).`,
    `--   Su procedencia dice «${FUENTE_PROPIA}» y por qué no es de wger. Si la base ya tiene un ejercicio de todos con el`,
    `--   mismo nombre (lo pudo cargar Administración), ese no se crea.`,
    `-- - Cada uno lleva su primera clasificación (DL-197), propuesta de BE a validar por Dirección. Sin zonas ni imágenes: se`,
    `--   cargan después con el comando de curaduría, con la autorización de Dirección.`,
    `-- - Identificadores UUID v5 deterministas: los de wger en el espacio «be.dl-141.catalogo-base», como el catálogo base, y los`,
    `--   propios en «be.catalogo-propio-de-be». Cada inserción saltea lo que ya está: correrla dos veces no agrega nada.`,
    `-- Solo agrega filas: no toca tablas, triggers ni lo ya sembrado (REG-06-112). No es una recomendación (INV-06-143).`,
  ].join('\n');

  const sqlPropios = [
    `-- 5. Los ejercicios propios de BE: CONTROLLED_IMPORT, sin profesional y sin ítem externo. Uno con el mismo nombre que un`,
    `--    ejercicio de todos que ya está en la base no se crea.`,
    `INSERT INTO "ejercicio_de_catalogo" ("id", "procedencia", "momento_de_registro")`,
    `SELECT n."id"::uuid, 'CONTROLLED_IMPORT'::"ProcedenciaDeCatalogo", ${momento}`,
    `  FROM (VALUES`,
    filas(propiosDeBe.map((p) => ({ valores: [texto(idDeEjercicioPropio(p.clave)), texto(comparable(p.nombre))], nota: p.nombre }))),
    `  ) AS n("id", "comparable")`,
    ` WHERE NOT EXISTS (`,
    `   SELECT 1 FROM "version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"`,
    `    WHERE e."procedencia" <> 'PROFESSIONAL_MANUAL' AND e."id" <> n."id"::uuid`,
    `      AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")`,
    `      AND btrim(regexp_replace(lower(translate(v."nombre", ${texto(CON_MARCA)}, ${texto(SIN_MARCA)})), '[[:space:]]+', ' ', 'g')) = n."comparable")`,
    `ON CONFLICT ("id") DO NOTHING;`,
  ].join('\n');

  const sqlVersionesPropias = [
    `-- 6. Su primera versión: el nombre y la procedencia (de BE, sin fuente externa).`,
    `INSERT INTO "version_de_ejercicio" ("id", "ejercicio_id", "nombre", "disponibilidad", "procedencia", "momento_de_registro")`,
    `SELECT n."id"::uuid, n."ejercicio_id"::uuid, n."nombre", 'DISPONIBLE'::"DisponibilidadDeElemento", n."procedencia"::jsonb, ${momento}`,
    `  FROM (VALUES`,
    filas(
      propiosDeBe.map((p) => ({
        valores: [texto(idDeVersionDeEjercicioPropio(p.clave)), texto(idDeEjercicioPropio(p.clave)), texto(p.nombre), json(procedenciaDePropio(p, siembra))],
        nota: p.clave,
      })),
    ),
    `  ) AS n("id", "ejercicio_id", "nombre", "procedencia")`,
    ` WHERE EXISTS (SELECT 1 FROM "ejercicio_de_catalogo" e WHERE e."id" = n."ejercicio_id"::uuid)`,
    `ON CONFLICT ("id") DO NOTHING;`,
  ].join('\n');

  const sqlNombresPropios = [
    `-- 7. Sus nombres alternativos, curados por BE (SIEMBRA_DE_BE): el inglés y los de otros países.`,
    `INSERT INTO "nombre_alternativo_de_ejercicio" ("id", "ejercicio_id", "nombre", "idioma", "region", "origen", "procedencia", "momento_de_registro")`,
    `SELECT n."id"::uuid, e."id", n."nombre", n."idioma"::"IdiomaDeNombre", n."region", 'SIEMBRA_DE_BE'::"OrigenDeNombreAlternativo", n."procedencia"::jsonb, ${momento}`,
    `  FROM (VALUES`,
    filas(
      nombresPropios.map(({ p, n }) => ({
        valores: [
          texto(idDeNombrePropio(p.clave, n)),
          texto(idDeEjercicioPropio(p.clave)),
          texto(n.nombre),
          texto(n.idioma),
          texto(n.region),
          json({ fuente: FUENTE_PROPIA, siembra, nota: NOTA_DEL_NOMBRE_PROPIO }),
        ],
        nota: p.nombre,
      })),
    ),
    `  ) AS n("id", "ejercicio_id", "nombre", "idioma", "region", "procedencia")`,
    `  JOIN "ejercicio_de_catalogo" e ON e."id" = n."ejercicio_id"::uuid`,
    `ON CONFLICT ("id") DO NOTHING;`,
  ].join('\n');

  const sqlClasificacionWger = [
    `-- 8. La clasificación de los de wger (DL-197): la primera de cada uno, por su ítem externo (el sembrado acá o el que ya`,
    `--    estaba). Uno que ya tiene una clasificación no se toca.`,
    `INSERT INTO "clasificacion_de_ejercicio" ("ejercicio_id", "numero", "grupo_muscular", "equipamiento", "patron", "articulaciones", "procedencia", "momento_de_registro")`,
    `SELECT x."ejercicio_id", 1, n."grupo"::"GrupoMuscularDeEjercicio", n."equipamiento", n."patron"::"PatronDeMovimiento", n."articulaciones"::"ArticulacionesDeEjercicio",`,
    `       ${marca}::jsonb, ${momento}`,
    `  FROM (VALUES`,
    filas(ejercicios.map((e) => ({ valores: [texto(String(e.wgerId)), ...clasificacionSql(clasificacionEnCodigos(e.clasificacion, `wger ${e.wgerId}`))], nota: e.nombre }))),
    `  ) AS n("id_externo", "grupo", "equipamiento", "patron", "articulaciones")`,
    `  JOIN "item_externo_de_catalogo" x ON x."proveedor" = 'WGER' AND x."id_externo" = n."id_externo"`,
    ` WHERE x."ejercicio_id" IS NOT NULL`,
    `   AND NOT EXISTS (SELECT 1 FROM "clasificacion_de_ejercicio" c WHERE c."ejercicio_id" = x."ejercicio_id")`,
    `ON CONFLICT DO NOTHING;`,
  ].join('\n');

  const sqlClasificacionPropia = [
    `-- 9. La clasificación de los propios de BE, por su identificador.`,
    `INSERT INTO "clasificacion_de_ejercicio" ("ejercicio_id", "numero", "grupo_muscular", "equipamiento", "patron", "articulaciones", "procedencia", "momento_de_registro")`,
    `SELECT e."id", 1, n."grupo"::"GrupoMuscularDeEjercicio", n."equipamiento", n."patron"::"PatronDeMovimiento", n."articulaciones"::"ArticulacionesDeEjercicio",`,
    `       ${marca}::jsonb, ${momento}`,
    `  FROM (VALUES`,
    filas(propiosDeBe.map((p) => ({ valores: [texto(idDeEjercicioPropio(p.clave)), ...clasificacionSql(clasificacionEnCodigos(p.clasificacion, p.clave))], nota: p.nombre }))),
    `  ) AS n("ejercicio_id", "grupo", "equipamiento", "patron", "articulaciones")`,
    `  JOIN "ejercicio_de_catalogo" e ON e."id" = n."ejercicio_id"::uuid`,
    ` WHERE NOT EXISTS (SELECT 1 FROM "clasificacion_de_ejercicio" c WHERE c."ejercicio_id" = e."id")`,
    `ON CONFLICT DO NOTHING;`,
  ].join('\n');

  return `${[cabecera, deWger, sqlPropios, sqlVersionesPropias, sqlNombresPropios, sqlClasificacionWger, sqlClasificacionPropia].join('\n\n')}\n`;
}

/** La procedencia de cada clasificación: la marca de la ampliación, como la siembra de DL-197 lleva la suya. */
function jsonDeLaClasificacion(siembra) {
  return texto(JSON.stringify({ fuente: 'migracion', siembra: `${siembra} · clasificación propuesta por BE, a validar` }));
}

// ─── Las zonas propuestas (para el comando de curaduría, después de que Dirección las revise) ─────

/**
 * El archivo del comando de curaduría (`curaduria-comando.js zonas --archivo`, `ArchivoDeZonasCuradasSchema`) y la tabla
 * para revisarlo. Los que quedan sin zonas a propósito (el cardio por tiempo) están en la tabla y no en el archivo.
 */
export function zonasDeLaAmpliacion(datos, nombreDeZona) {
  const lista = idsDeLaAmpliacion(datos);
  const archivo = {
    ejercicios: lista
      .filter((x) => x.zonas.principales.length + x.zonas.secundarias.length > 0)
      .map((x) => ({
        exerciseId: x.exerciseId,
        muscleZones: [...x.zonas.principales.map((zoneId) => ({ zoneId, role: 'PRIMARY' })), ...x.zonas.secundarias.map((zoneId) => ({ zoneId, role: 'SECONDARY' }))],
      })),
  };
  const celda = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const nombres = (ids) => ids.map((id) => nombreDeZona(id) ?? id).join(', ');
  const tabla = [
    'nombre;exerciseId;wger;principales;secundarias;fuente;nota',
    ...lista.map((x) => [x.nombre, x.exerciseId, x.wgerId ?? 'propio de BE', nombres(x.zonas.principales), nombres(x.zonas.secundarias), x.zonas.fuente, x.zonas.nota].map((v) => celda(String(v))).join(';')),
  ].join('\r\n');
  return { archivo, tabla: `﻿${tabla}\r\n` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const datos = JSON.parse(readFileSync(join(RAIZ, 'prisma', 'datos', 'catalogo-base', 'ejercicios-ampliacion-1.json'), 'utf8'));
  const archivo = join(RAIZ, 'prisma', 'migrations', CARPETA_DE_LA_AMPLIACION, 'migration.sql');
  const sql = sqlDeLaAmpliacion(datos);
  if (process.argv.includes('--verificar')) {
    let actual = null;
    try {
      actual = readFileSync(archivo, 'utf8');
    } catch {
      // no existe
    }
    if (actual !== sql) {
      console.error(`${CARPETA_DE_LA_AMPLIACION}/migration.sql: no es el que sale de los datos. Correr node scripts/catalogo-base/generar-ejercicios-ampliacion.mjs`);
      process.exit(1);
    }
    console.log('Sin problemas.');
  } else {
    mkdirSync(dirname(archivo), { recursive: true });
    writeFileSync(archivo, sql);
    console.log(`${CARPETA_DE_LA_AMPLIACION}/migration.sql: ${sql.length} caracteres`);
  }
  const i = process.argv.indexOf('--zonas');
  if (i >= 0) {
    const carpeta = resolve(process.argv[i + 1] ?? '');
    const d = createRequire(import.meta.url)(join(RAIZ, 'packages', 'domain', 'dist', 'index.js'));
    const { archivo: zonas, tabla } = zonasDeLaAmpliacion(datos, d.nombreDeZona);
    d.ArchivoDeZonasCuradasSchema.parse(zonas);
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, 'zonas.json'), `${JSON.stringify(zonas, null, 2)}\n`);
    writeFileSync(join(carpeta, 'zonas-propuestas.csv'), tabla);
    console.log(`Zonas: ${zonas.ejercicios.length} ejercicios con zonas en ${join(carpeta, 'zonas.json')}, y la tabla de los ${idsDeLaAmpliacion(datos).length} en zonas-propuestas.csv`);
  }
}
