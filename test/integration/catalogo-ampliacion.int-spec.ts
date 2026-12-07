/**
 * DL-234 · ampliación 1 del catálogo de ejercicios (aprobada por Dirección el 2026-12-07) por la API real, contra
 * PostgreSQL con todas las migraciones aplicadas:
 * - **la migración está entera:** los 33 de wger con su ítem externo y su fuente, y los 8 propios de BE sin profesional ni
 *   ítem externo; cada uno con una sola versión, sus nombres alternativos y su primera clasificación. Correrla de nuevo no
 *   agrega nada;
 * - **el buscador del profesional los encuentra** por el nombre en castellano, por el inglés y por el de otro país, y trae su
 *   clasificación si se la pide; un propio de BE no tiene fuente externa ni es de nadie.
 */
import type { INestApplication } from '@nestjs/common';
import { BusquedaDeEjerciciosResponseSchema, EjercicioDeAdministracionResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './soporte';
import { adm, administradorListo } from './soporte-administracion';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { prepararProfesional } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const leer = (...partes: string[]) => readFileSync(join(RAIZ, ...partes), 'utf8');
interface Ampliacion {
  siembra: string;
  ejercicios: { wgerId: number; nombre: string }[];
  propiosDeBe: { clave: string; nombre: string }[];
}
const DATOS = JSON.parse(leer('prisma', 'datos', 'catalogo-base', 'ejercicios-ampliacion-1.json')) as Ampliacion;
const SIEMBRA = DATOS.siembra;
const INSERCIONES = leer('prisma', 'migrations', '20261207120000_catalogo_de_ejercicios_ampliacion_1', 'migration.sql')
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter((s) => s.includes('INSERT INTO'))
  .map((sentencia) => ({ sentencia, filas: (sentencia.match(/^ {4}\(/gm) ?? []).length }));

describe('DL-234 · la ampliación 1 del catálogo de ejercicios', () => {
  async function contar() {
    const [fila] = await prisma.$queryRaw<Record<string, number>[]>`
      SELECT (SELECT count(*)::int FROM "version_de_ejercicio" WHERE "procedencia" ->> 'siembra' = ${SIEMBRA}) AS "versiones",
             (SELECT count(DISTINCT "ejercicio_id")::int FROM "version_de_ejercicio" WHERE "procedencia" ->> 'siembra' = ${SIEMBRA}) AS "ejercicios",
             (SELECT count(*)::int FROM "item_externo_de_catalogo" WHERE "procedencia" ->> 'siembra' = ${SIEMBRA}) AS "itemsExternos",
             (SELECT count(*)::int FROM "nombre_alternativo_de_ejercicio" WHERE "procedencia" ->> 'siembra' = ${SIEMBRA}) AS "nombres",
             (SELECT count(*)::int FROM "clasificacion_de_ejercicio" WHERE "procedencia" ->> 'siembra' LIKE ${`${SIEMBRA} · %`}) AS "clasificaciones"`;
    return fila!;
  }

  it('cada fila de la migración está en la base, y correrla de nuevo no agrega nada', async () => {
    const total = DATOS.ejercicios.length + DATOS.propiosDeBe.length;
    expect(total).toBe(41);
    // Cuatro inserciones de los de wger, tres de los propios y dos de la clasificación.
    expect(INSERCIONES.map((i) => i.filas)).toEqual([33, 33, 33, expect.any(Number), 8, 8, expect.any(Number), 33, 8]);
    const antes = await contar();
    expect(antes).toEqual({
      versiones: total,
      ejercicios: total,
      itemsExternos: DATOS.ejercicios.length,
      nombres: INSERCIONES[3]!.filas + INSERCIONES[6]!.filas,
      clasificaciones: total,
    });
    for (const { sentencia } of INSERCIONES) await prisma.$executeRawUnsafe(sentencia);
    expect(await contar()).toEqual(antes);
  });

  it('los propios de BE: CONTROLLED_IMPORT sin profesional ni ítem externo, con una sola versión y su procedencia', async () => {
    const filas = await prisma.$queryRaw<{ clave: string; nombre: string; procedencia: string; creadoPor: string | null; versiones: number; item: number; fuenteExterna: unknown }[]>`
      SELECT v."procedencia" ->> 'clave' AS "clave", v."nombre", e."procedencia"::text AS "procedencia", e."creado_por_id"::text AS "creadoPor",
             (SELECT count(*)::int FROM "version_de_ejercicio" o WHERE o."ejercicio_id" = e."id") AS "versiones",
             (SELECT count(*)::int FROM "item_externo_de_catalogo" x WHERE x."ejercicio_id" = e."id") AS "item",
             v."procedencia" -> 'fuenteExterna' AS "fuenteExterna"
        FROM "version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE v."procedencia" ->> 'fuente' = 'catalogo-propio-de-be' AND v."procedencia" ->> 'siembra' = ${SIEMBRA}
       ORDER BY 1`;
    expect(filas.map((f) => [f.clave, f.nombre])).toEqual([...DATOS.propiosDeBe].sort((a, b) => a.clave.localeCompare(b.clave)).map((p) => [p.clave, p.nombre]));
    for (const f of filas) expect(f).toMatchObject({ procedencia: 'CONTROLLED_IMPORT', creadoPor: null, versiones: 1, item: 0, fuenteExterna: null });
  });

  it('el buscador los encuentra por el castellano, el inglés y el de otro país, con su clasificación', async () => {
    const pro = await prepararProfesional(app, `ampliacion-trn-${++contador}`, ['ENTRENAMIENTO']);
    const s = conSesion(app, pro.token);
    const buscar = async (q: string) => BusquedaDeEjerciciosResponseSchema.parse((await s.post('/api/v1/training/exercises/search').send({ q, limit: 50, withClassification: true }).expect(200)).body).data;
    const pares = async (q: string) => (await buscar(q)).map((e) => [e.name, e.matchedAlternativeName]);

    expect(await pares('camilla de pie')).toContainEqual(['Curl femoral de pie', 'Camilla de pie']);
    expect(await pares('sled pull')).toContainEqual(['Arrastre de trineo con soga', 'Sled pull']);
    expect(await pares('trap bar deadlift')).toContainEqual(['Peso muerto con barra hexagonal', 'Trap bar deadlift']);

    // Uno de wger: su fuente y su licencia, y la clasificación sembrada.
    expect((await buscar('remo en máquina')).find((e) => e.name === 'Remo en máquina')).toMatchObject({
      provenance: 'CONTROLLED_IMPORT',
      externalSource: { provider: 'WGER', externalId: '1725' },
      origin: { loadedBy: null },
      classification: { muscleGroup: 'BACK', equipment: ['MACHINE'], movementPattern: 'PULL', joints: 'MULTI' },
      muscleZones: [],
    });
    // Uno propio de BE: sin fuente externa y de nadie, con su clasificación.
    const lateral = (await buscar('estocada lateral')).find((e) => e.name === 'Estocada lateral');
    expect(lateral).toMatchObject({
      provenance: 'CONTROLLED_IMPORT',
      externalSource: null,
      origin: { loadedBy: null, approximateCorrespondence: null },
      classification: { muscleGroup: 'LEGS', movementPattern: 'LUNGE', joints: 'MULTI' },
    });
    expect(lateral!.classification!.equipment).toEqual(expect.arrayContaining(['BODYWEIGHT', 'DUMBBELL']));
  });
});

// ─── El nombre, como lo cuida Administración (revisión de PR 379) ────────────────────────────────

describe('DL-234 · un ejercicio nuevo no se siembra si su nombre ya es el de uno de todos disponible', () => {
  /** Un nombre como lo compara la base: sin tildes ni mayúsculas, con un espacio entre palabras. */
  const comparable = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  const sentencia = (titulo: string) => {
    const s = INSERCIONES.find((i) => i.sentencia.includes(titulo));
    if (!s) throw new Error(`No está el paso «${titulo}» en la migración`);
    return s.sentencia;
  };
  /** El paso de la migración tal cual, con otro candidato en lugar de los suyos: la condición es la que se sembró. */
  const conCandidato = (titulo: string, fila: string) => sentencia(titulo).replace(/FROM \(VALUES\n[\s\S]*?\n {2}\) AS n\(/, `FROM (VALUES\n    ${fila}\n  ) AS n(`);
  const deWger = (nombre: string) => conCandidato('-- 1. Los ejercicios de wger', `('${randomUUID()}', '990${Math.floor(Math.random() * 1000)}', '${comparable(nombre).replace(/'/g, "''")}')`);
  const propio = (nombre: string) => conCandidato('-- 5. Los ejercicios propios de BE', `('${randomUUID()}', '${comparable(nombre).replace(/'/g, "''")}')`);
  const REVERTIR = new Error('revertir');
  /** Cuántos ejercicios crearía el paso con ese candidato. Se revierte siempre: la base de la prueba no cambia. */
  async function cuantosCrea(sql: string): Promise<number> {
    let filas = -1;
    await prisma
      .$transaction(async (tx) => {
        filas = await tx.$executeRawUnsafe(sql);
        throw REVERTIR;
      })
      .catch((e: unknown) => {
        if (e !== REVERTIR) throw e;
      });
    return filas;
  }

  it('con el nombre de uno disponible (o uno de sus alternativos) no lo crea; con el de uno dado de baja, sí; de wger y propio por igual', async () => {
    // Lo sembrado por esta misma migración está disponible: «Remo en máquina» y su alternativo «Remo Hammer».
    for (const nombre of ['Remo en máquina', 'REMO  EN MAQUINA', 'Remo Hammer']) {
      expect(await cuantosCrea(deWger(nombre))).toBe(0);
      expect(await cuantosCrea(propio(nombre))).toBe(0);
    }
    // Lo que carga Administración a mano (DL-207): disponible, choca; dado de baja, no.
    const a = await administradorListo(app, prisma, `ampliacion-${randomUUID().slice(0, 6)}`);
    const crear = async (name: string) => {
      const r = await adm(app, a.token).post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name });
      if (r.status !== 201) throw new Error(`alta: ${r.status} ${JSON.stringify(r.body).slice(0, 400)}`);
      return EjercicioDeAdministracionResponseSchema.parse(r.body).data;
    };
    const disponible = `Hip thrust de la casa ${randomUUID().slice(0, 6)}`;
    await crear(disponible);
    expect(await cuantosCrea(deWger(disponible))).toBe(0);
    expect(await cuantosCrea(propio(disponible))).toBe(0);

    const retirado = `Estocada de la casa ${randomUUID().slice(0, 6)}`;
    const e = await crear(retirado);
    await adm(app, a.token).post(`/admin/exercises/${e.exerciseId}/availability`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: e.version, decision: 'RETIRE' }).expect(200);
    expect(await cuantosCrea(deWger(retirado))).toBe(1);
    expect(await cuantosCrea(propio(retirado))).toBe(1);

    // Un nombre libre, para comparar: lo crea.
    expect(await cuantosCrea(propio(`Ejercicio libre ${randomUUID().slice(0, 6)}`))).toBe(1);
  });

  it('lo omitido se avisa: el paso 0 levanta un NOTICE con el nombre, sin crear nada', async () => {
    const aviso = leer('prisma', 'migrations', '20261207120000_catalogo_de_ejercicios_ampliacion_1', 'migration.sql')
      .split(/;\s*\n/)
      .find((s) => s.includes('-- 0. Lo que no se siembra por el nombre'))!;
    expect(aviso).toContain("RAISE NOTICE 'DL-234: no se siembra «%»");
    expect(aviso).not.toContain('INSERT INTO');
    // Corre sin error sobre la base ya sembrada: los 41 son los suyos y no chocan con nada.
    await prisma.$executeRawUnsafe(`${aviso};`);
  });
});
