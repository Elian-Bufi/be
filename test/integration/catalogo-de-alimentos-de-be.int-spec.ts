/**
 * DL-215 (pedido de Dirección del 2026-12-02) · el catálogo de alimentos de BE desde Administración, por la API real contra
 * PostgreSQL: TEST-ABA-01 a 10.
 *
 * - **El alta** (API-ALI-12): en el canon, con todo (valores, fuente, grupo, medidas, otros nombres); la ven los profesionales
 *   como «Verificado» con su fuente, y Administración la encuentra por otro nombre sin tildes.
 * - **Los nombres repetidos**: en el alta, al renombrar, al volver a dar de alta y en «Sumar al canon» (API-ALI-09), también
 *   dos a la vez (el cerrojo de los nombres).
 * - **Los cambios** (API-ALI-13): historia por adición, contra la versión que se vio; lo que el origen no deja cambiar (los
 *   valores de la tabla oficial, la base, la demostración); el renombre de la tabla oficial sigue «Verificado», con su fuente
 *   y su correspondencia.
 * - **La baja y el alta de nuevo** (API-ALI-14): dado de baja sale del buscador y de los verificados, deja de sugerirse como
 *   equivalente, un borrador que lo usa no se activa, y el plan activado, la receta y el registro que lo citan lo siguen
 *   mostrando como estaba. Vuelto a dar de alta, se cita de nuevo.
 * - **La autorización**: solo una sesión administrativa con el segundo factor; una carga a mano no existe acá (404); fuera de
 *   `test`, la demostración no aparece. Y la base: nada se reescribe ni se borra; todo queda auditado, sin los textos.
 */
import type { INestApplication } from '@nestjs/common';
import {
  AlimentoDeBeAdministradoResponseSchema,
  BusquedaEnCatalogoResponseSchema,
  ListaDelCatalogoDeAlimentosResponseSchema,
  ListaDeVerificadosResponseSchema,
  type AlimentoDeBeAdministrado,
  type ElementoEncontrado,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { adm, administradorListo, primerFactor, type Administrador } from './soporte-administracion';
import { activar, circuitoListoParaPlanificar, patchConSesion, registrarComida, type Circuito } from './soporte-nutricion';
import { prepararProfesional, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let a: Administrador;
let contador = 0;
const unico = (nombre: string): string => `${nombre} ${++contador}-${randomUUID().slice(0, 6)}`;
const COMPOSICION = { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5, fiberG: 10.1 } as const;

beforeAll(async () => {
  app = await appDePrueba();
  a = await administradorListo(app, prisma, `aba-${randomUUID().slice(0, 6)}`, 'Admin del catálogo');
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const admin = () => adm(app, a.token);
const nutricionista = () => prepararProfesional(app, `aba-${randomUUID().slice(0, 6)}`, ['NUTRICION']);

function alta(cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) {
  return admin().post('/admin/food-catalog').set('Idempotency-Key', clave).send(cuerpo);
}
async function crear(cuerpo: Record<string, unknown>): Promise<AlimentoDeBeAdministrado> {
  const r = await alta(cuerpo);
  if (r.status !== 201) throw new Error(`alta: ${r.status} ${JSON.stringify(r.body).slice(0, 600)}`);
  return AlimentoDeBeAdministradoResponseSchema.parse(r.body).data;
}
const cambiar = (id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) => admin().post(`/admin/food-catalog/${id}/changes`).set('Idempotency-Key', clave).send(cuerpo);
const disponibilidad = (id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) => admin().post(`/admin/food-catalog/${id}/availability`).set('Idempotency-Key', clave).send(cuerpo);
const detalle = async (id: string) => AlimentoDeBeAdministradoResponseSchema.parse((await admin().get(`/admin/food-catalog/${id}`).expect(200)).body).data;
const listar = async (cuerpo: Record<string, unknown>) => ListaDelCatalogoDeAlimentosResponseSchema.parse((await admin().post('/admin/food-catalog/query').send(cuerpo).expect(200)).body);
const ok = (r: request.Response) => AlimentoDeBeAdministradoResponseSchema.parse(r.body).data;

/** Lo que encuentra un profesional de Nutrición en el buscador del catálogo (API-NUT-13-BUSQUEDA). */
async function buscador(pro: Parte, q: string): Promise<ElementoEncontrado[]> {
  const r = await request(app.getHttpServer()).post('/api/v1/nutrition/catalog-items/search').set('Authorization', `Bearer ${pro.token}`).send({ q, limit: 50 }).expect(200);
  return BusquedaEnCatalogoResponseSchema.parse(r.body).data;
}

/** Un día con una sola opción: el alimento dado y el arroz, 100 g cada uno. */
function estructuraCon(alimentoId: string, otra: string) {
  return {
    dayTypes: [
      {
        label: 'Día habitual',
        meals: [
          {
            label: 'Almuerzo',
            prescriptionMode: 'DISH_OPTIONS',
            options: [
              {
                label: 'Con el alimento',
                items: [
                  { catalogItemId: alimentoId, quantity: { value: 100, unit: 'g' }, preparationState: 'RAW' },
                  { catalogItemId: otra, quantity: { value: 100, unit: 'g' }, preparationState: 'COOKED' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

function recetaCon(pro: Parte, alimentoId: string, versionId: string) {
  return conSesion(app, pro.token)
    .post('/api/v1/nutrition/recipes')
    .send({ name: unico('Receta de prueba'), description: null, servings: 1, steps: [], ingredients: [{ catalogItemId: alimentoId, catalogItemVersionId: versionId, quantity: { value: 50, unit: 'g' }, preparationState: 'RAW' }] });
}

describe('DL-215 · el catálogo de alimentos de BE en Administración', () => {
  it('TEST-ABA-01: el alta, con todo, en el canon: la ven los profesionales «Verificado» con su fuente y Administración la encuentra por otro nombre', async () => {
    const nombre = unico('Avena instantánea');
    const e = await crear({
      name: nombre,
      composition: COMPOSICION,
      source: 'Rótulo del envase, lote sintético 2026',
      group: 'GRAINS',
      householdMeasures: [{ kind: 'CUP', amount: 90 }, { kind: 'TABLESPOON', amount: 10 }],
      alternativeNames: [{ name: `Instant oats ${contador}`, language: 'EN' }, { name: `Avena rápida ${contador}`, language: 'ES', region: 'AR' }],
    });
    // Una versión, un grupo, unas medidas y dos nombres: «v5» (la fila del canon no cambia, no cuenta).
    expect(e).toMatchObject({ name: nombre, available: true, origin: 'CANON', version: 'v5', foodGroup: 'GRAINS', composition: COMPOSICION, source: { citation: 'Rótulo del envase, lote sintético 2026', external: null } });
    expect(e.editable).toEqual({ name: true, composition: true, source: true, details: true });
    expect(e.householdMeasures).toEqual([{ kind: 'CUP', amount: 90 }, { kind: 'TABLESPOON', amount: 10 }]);
    // Los del mismo momento, en orden alfabético.
    expect(e.alternativeNames.map((n) => [n.name, n.language, n.region, n.origin])).toEqual([
      [`Avena rápida ${contador}`, 'ES', 'AR', 'BE'],
      [`Instant oats ${contador}`, 'EN', null, 'BE'],
    ]);
    expect(e.history?.map((h) => [h.kind, h.by])).toEqual(expect.arrayContaining([['ADDED', 'Admin del catálogo'], ['GROUP', 'Admin del catálogo'], ['MEASURES', 'Admin del catálogo']]));
    expect(e.recipeBookUses).toEqual([]);
    expect(e.equivalentOf).toBe(0);
    // Es de BE, sin profesional; la procedencia dice que lo cargó Administración y quién; el canon, con su fuente.
    const fila = await prisma.elementoDeCatalogoNutricional.findUniqueOrThrow({ where: { id: e.catalogItemId }, include: { versiones: true, delCanon: true, grupos: true, medidasCaseras: true } });
    expect([fila.procedencia, fila.creadoPorId]).toEqual(['CONTROLLED_IMPORT', null]);
    expect(fila.versiones[0]!.procedencia).toMatchObject({ carga: 'CURADURIA_BE', via: 'ADMINISTRACION', administradorId: a.id, administrador: 'Admin del catálogo', operacion: 'API-ALI-12', canon: { fuente: 'Rótulo del envase, lote sintético 2026' } });
    expect(fila.delCanon).toMatchObject({ administradorId: a.id, fuente: 'Rótulo del envase, lote sintético 2026', origenId: null });
    expect(fila.grupos.map((g) => g.autorId)).toEqual([null]);
    expect(fila.medidasCaseras.map((m) => m.autorId)).toEqual([null]);
    // El detalle es lo mismo.
    expect(await detalle(e.catalogItemId)).toEqual(e);
    // Administración lo encuentra por otro nombre, sin tildes ni mayúsculas, y con los filtros de origen y grupo.
    expect((await listar({ q: `avena RAPIDA ${contador}` })).data.map((x) => x.catalogItemId)).toContain(e.catalogItemId);
    expect((await listar({ q: nombre, origin: 'CANON', group: 'GRAINS' })).data.map((x) => x.catalogItemId)).toContain(e.catalogItemId);
    expect((await listar({ q: nombre, origin: 'OFFICIAL_TABLE' })).data.map((x) => x.catalogItemId)).not.toContain(e.catalogItemId);
    expect((await listar({ q: nombre, group: 'MEAT' })).data.map((x) => x.catalogItemId)).not.toContain(e.catalogItemId);
    // Un profesional de Nutrición lo ve «Verificado», con la fuente, sus medidas y su grupo; y lo puede citar en una receta.
    const pro = await nutricionista();
    expect((await buscador(pro, nombre)).find((x) => x.catalogItemId === e.catalogItemId)).toMatchObject({
      originLevel: 'VERIFIED',
      provenance: 'CONTROLLED_IMPORT',
      certification: { source: 'Rótulo del envase, lote sintético 2026' },
      foodGroup: 'GRAINS',
      householdMeasures: [{ kind: 'CUP', amount: 90 }, { kind: 'TABLESPOON', amount: 10 }],
    });
    await recetaCon(pro, e.catalogItemId, e.versionId).expect(201);
    // Y es un verificado para elegir como equivalente (API-ALI-07).
    expect(ListaDeVerificadosResponseSchema.parse((await admin().post('/admin/foods/verified/query').send({ q: nombre }).expect(200)).body).data.map((v) => v.catalogItemId)).toContain(e.catalogItemId);
  });

  it('TEST-ABA-02: las validaciones: valores fuera de rango, la fuente, nombres alternativos, la clave reusada y los campos de más', async () => {
    const nombre = unico('Galletita de prueba');
    const base = { name: nombre, composition: COMPOSICION, source: 'Rótulo' };
    const fuera = await alta({ ...base, composition: { ...COMPOSICION, proteinG: 101 } }).expect(422);
    expect(fuera.body.error.details.issues).toEqual([{ code: 'VALUE_OUT_OF_RANGE', path: 'composition.proteinG' }, { code: 'MACROS_OVER_TOTAL', path: 'composition' }]);
    expect((await alta({ ...base, composition: { ...COMPOSICION, energyKcal: 950 } }).expect(422)).body.error.details.issues).toEqual([{ code: 'ENERGY_OUT_OF_RANGE', path: 'composition.energyKcal' }]);
    expect((await alta({ ...base, composition: { ...COMPOSICION, fiberG: 80 } }).expect(422)).body.error.details.issues).toEqual([{ code: 'FIBER_OVER_CARBOHYDRATE', path: 'composition.fiberG' }]);
    await alta({ ...base, composition: { ...COMPOSICION, fatG: -1 } }).expect(400);
    await alta({ name: nombre, composition: COMPOSICION }).expect(400); // sin fuente
    await alta({ ...base, source: '   ' }).expect(400);
    await alta({ ...base, extra: 1 }).expect(400);
    await admin().post('/admin/food-catalog').send(base).expect(400); // sin Idempotency-Key
    const alternativos = await alta({ ...base, alternativeNames: [{ name: nombre.toUpperCase(), language: 'ES' }, { name: 'Cookie', language: 'EN' }, { name: 'cookie', language: 'EN' }] }).expect(422);
    expect(alternativos.body.error.details.issues.map((i: { code: string }) => i.code)).toEqual(['ALTERNATIVE_NAME_IS_THE_NAME', 'ALTERNATIVE_NAME_DUPLICATED']);
    // La misma clave con lo mismo responde lo mismo; con otra cosa, 409.
    const clave = claveDeIdempotencia();
    const primera = ok(await alta(base, clave).expect(201));
    expect(ok(await alta(base, clave).expect(201)).catalogItemId).toBe(primera.catalogItemId);
    await alta({ ...base, name: `${nombre} bis` }, clave).expect(409);
    // Nada de lo rechazado quedó en la base: un solo alimento con ese nombre.
    expect(await prisma.versionDeElementoNutricional.count({ where: { nombre } })).toBe(1);
  });

  it('TEST-ABA-03: el nombre no se repite: en el alta, al renombrar, al volver a dar de alta y en «Sumar al canon», también dos a la vez', async () => {
    const nombre = unico('Granola casera de BE');
    const uno = await crear({ name: nombre, composition: COMPOSICION, source: 'Receta estándar' });
    // El alta, con otras mayúsculas, tildes y espacios.
    const repetido = await alta({ name: `  ${nombre.toUpperCase().replace('A', 'Á')} `, composition: COMPOSICION, source: 'Otra' }).expect(422);
    expect(repetido.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    // Renombrar otro con ese nombre.
    const dos = await crear({ name: unico('Granola sin azúcar de BE'), composition: COMPOSICION, source: 'Receta estándar' });
    expect((await cambiar(dos.catalogItemId, { expectedVersion: dos.version, name: nombre.toLowerCase() }).expect(422)).body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    // «Sumar al canon» (API-ALI-09) con ese nombre.
    const canon = await admin().post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send({ name: nombre, composition: COMPOSICION, source: 'Rótulo' }).expect(422);
    expect(canon.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    // Uno dado de baja no choca; pero volver a darlo de alta con su nombre ocupado sí (el hueco de CEJ-05).
    const baja = ok(await disponibilidad(uno.catalogItemId, { expectedVersion: uno.version, decision: 'RETIRE' }).expect(200));
    const tercero = await crear({ name: nombre, composition: COMPOSICION, source: 'Otra receta' });
    const vuelta = await disponibilidad(uno.catalogItemId, { expectedVersion: baja.version, decision: 'REINSTATE' }).expect(422);
    expect(vuelta.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }]);
    expect((await detalle(uno.catalogItemId)).available).toBe(false);
    // Dos altas a la vez con el mismo nombre: el cerrojo las ordena y pasa una.
    const gemelo = unico('Pan de molde de BE');
    const altas = await Promise.all([alta({ name: gemelo, composition: COMPOSICION, source: 'A' }), alta({ name: gemelo.toLowerCase(), composition: COMPOSICION, source: 'B' })]);
    expect(altas.map((r) => r.status).sort()).toEqual([201, 422]);
    // Un alta y «Sumar al canon» a la vez, con el mismo nombre: pasa uno.
    const otro = unico('Tostadas de BE');
    const mezcla = await Promise.all([alta({ name: otro, composition: COMPOSICION, source: 'A' }), admin().post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send({ name: otro, composition: COMPOSICION, source: 'B' })]);
    expect(mezcla.map((r) => r.status).sort()).toEqual([201, 422]);
    // Dos renombres a la vez hacia el mismo nombre: pasa uno.
    const [x, y] = [await crear({ name: unico('Copos A'), composition: COMPOSICION, source: 'A' }), await crear({ name: unico('Copos B'), composition: COMPOSICION, source: 'B' })];
    const destino = unico('Copos de maíz de BE');
    const renombres = await Promise.all([cambiar(x.catalogItemId, { expectedVersion: x.version, name: destino }), cambiar(y.catalogItemId, { expectedVersion: y.version, name: destino })]);
    expect(renombres.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(tercero.available).toBe(true);
  });

  it('TEST-ABA-04: los cambios son historia por adición, contra la versión que se vio; los valores del canon piden su fuente; lo igual no agrega nada', async () => {
    const nombre = unico('Yogur bebible de BE');
    const e = await crear({ name: nombre, composition: { ...COMPOSICION, referenceAmount: '100ml', energyKcal: 70, proteinG: 3, carbohydrateG: 10, fatG: 2, fiberG: 0 }, source: 'Rótulo A', alternativeNames: [{ name: `Drinkable yogurt ${contador}`, language: 'EN' }] });
    expect(e.version).toBe('v2');
    // Lo igual: 200, sin una fila nueva.
    const igual = ok(await cambiar(e.catalogItemId, { expectedVersion: e.version, name: nombre, composition: e.composition, alternativeNames: [{ name: `drinkable YOGURT ${contador}`, language: 'EN' }] }).expect(200));
    expect(igual.version).toBe('v2');
    // Los valores nuevos sin su fuente: 422; la base no cambia.
    const nuevos = { ...e.composition, energyKcal: 75 };
    expect((await cambiar(e.catalogItemId, { expectedVersion: e.version, composition: nuevos }).expect(422)).body.error.details.issues).toEqual([{ code: 'SOURCE_REQUIRED', path: 'source' }]);
    expect((await cambiar(e.catalogItemId, { expectedVersion: e.version, composition: { ...nuevos, referenceAmount: '100g' }, source: 'X' }).expect(422)).body.error.details.issues).toEqual([{ code: 'REFERENCE_AMOUNT_FIXED', path: 'composition.referenceAmount' }]);
    // Todo junto: el nombre y los valores con su fuente (una versión), el grupo, las medidas y los otros nombres.
    const otroNombre = unico('Yogur bebible entero de BE');
    const cambiado = ok(
      await cambiar(e.catalogItemId, {
        expectedVersion: e.version,
        name: otroNombre,
        composition: nuevos,
        source: 'Rótulo B, 2026',
        group: 'DAIRY',
        householdMeasures: [{ kind: 'CUP', amount: 200 }],
        alternativeNames: [{ name: `Yogur líquido ${contador}`, language: 'ES', region: 'UY' }],
      }).expect(200),
    );
    expect(cambiado).toMatchObject({ name: otroNombre, composition: nuevos, foodGroup: 'DAIRY', householdMeasures: [{ kind: 'CUP', amount: 200 }], source: { citation: 'Rótulo B, 2026', external: null } });
    // Una versión, un grupo, unas medidas, un retiro y un nombre: cinco más.
    expect(cambiado.version).toBe('v7');
    expect(cambiado.history?.slice(0, 4).map((h) => h.kind).sort()).toEqual(['ALTERNATIVE_NAME_ADDED', 'ALTERNATIVE_NAME_REMOVED', 'GROUP', 'MEASURES'].sort());
    expect(cambiado.history?.map((h) => h.kind)).toEqual(expect.arrayContaining(['NAME', 'COMPOSITION', 'SOURCE']));
    expect(cambiado.history?.find((h) => h.kind === 'NAME')).toMatchObject({ detail: otroNombre, by: 'Admin del catálogo' });
    // La versión vieja ya no vale: 409.
    expect((await cambiar(e.catalogItemId, { expectedVersion: e.version, name: unico('Pisado') }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    // El grupo no se quita (no hay «sin grupo» en el pedido), y lo que no es del contrato no pasa.
    await cambiar(e.catalogItemId, { expectedVersion: cambiado.version, group: null }).expect(400);
    // La historia en la base: dos versiones encadenadas, la segunda con la fuente nueva; el canon de la fila no cambió.
    const versiones = await prisma.versionDeElementoNutricional.findMany({ where: { elementoId: e.catalogItemId }, orderBy: { momentoDeRegistro: 'asc' } });
    expect(versiones.map((v) => v.nombre)).toEqual([nombre, otroNombre]);
    expect(versiones[1]!.predecesoraId).toBe(versiones[0]!.id);
    expect(versiones[1]!.procedencia).toMatchObject({ canon: { fuente: 'Rótulo B, 2026' }, operacion: 'API-ALI-13', cambio: ['NOMBRE', 'VALORES', 'FUENTE'] });
    expect((await prisma.alimentoDelCanon.findUniqueOrThrow({ where: { elementoId: e.catalogItemId } })).fuente).toBe('Rótulo A');
    // El buscador del profesional dice la fuente de hoy.
    const pro = await nutricionista();
    expect((await buscador(pro, otroNombre)).find((x) => x.catalogItemId === e.catalogItemId)?.certification?.source).toBe('Rótulo B, 2026');
    const retiros = await prisma.retiroDeNombreAlternativoDeAlimento.findMany({ where: { nombre: { elementoId: e.catalogItemId } } });
    expect(retiros.map((r) => [r.motivo, r.profesionalId])).toEqual([['Lo quitó Administración', null]]);
    // La base no deja reescribir ni borrar nada de esto.
    await expect(prisma.versionDeElementoNutricional.update({ where: { id: versiones[0]!.id }, data: { nombre: 'Reescrito' } })).rejects.toThrow();
    await expect(prisma.grupoDeAlimentoAsignado.deleteMany({ where: { elementoId: e.catalogItemId } })).rejects.toThrow();
  });

  it('TEST-ABA-05: la tabla oficial: el renombre sigue «Verificado» con su fuente y su correspondencia; los valores no se cambian', async () => {
    // Un alimento de la tabla oficial que ninguna receta de ejemplo ni otra prueba cita: renombrarlo deja versiones nuevas
    // (la historia es por adición), y las herramientas de recetas avisan, con razón, cuando su manifiesto cita una versión
    // que ya no es la última. Con «Lentejas hervidas sin sal», la ampliación de las recetas fallaba en la misma base.
    // Y tampoco uno de la siembra del catálogo base: la prueba de sus cadenas de versiones (catalogo-base) cuenta
    // los sembrados con más de una versión, y en una misma base esa cuenta daba 1. Va uno de los alimentos del recetario
    // (migración 20261126130000, otra siembra, misma fuente USDA y misma forma) que ninguna prueba de integración cita.
    const NOMBRE = 'Albahaca fresca';
    const [usda] = (await listar({ q: NOMBRE, origin: 'OFFICIAL_TABLE' })).data.filter((x) => x.name === NOMBRE);
    expect(usda).toMatchObject({ origin: 'OFFICIAL_TABLE', editable: { name: true, composition: false, source: false, details: true }, source: { citation: null, external: { provider: 'USDA_FDC_SR_LEGACY', externalId: '172232' } } });
    // Los valores y la fuente: 422 con su ruta.
    expect((await cambiar(usda!.catalogItemId, { expectedVersion: usda!.version, composition: { ...usda!.composition, energyKcal: 1 } }).expect(422)).body.error.details.issues).toEqual([{ code: 'COMPOSITION_LOCKED_TO_SOURCE', path: 'composition' }]);
    expect((await cambiar(usda!.catalogItemId, { expectedVersion: usda!.version, source: 'Otra' }).expect(422)).body.error.details.issues).toEqual([{ code: 'NOT_EDITABLE_FOR_ORIGIN', path: 'source' }]);
    // Renombrarla: una versión nueva que copia la fuente externa y la correspondencia.
    const antes = await prisma.versionDeElementoNutricional.findUniqueOrThrow({ where: { id: usda!.versionId } });
    const nuevo = unico('Albahaca fresca, hoja');
    const renombrada = ok(await cambiar(usda!.catalogItemId, { expectedVersion: usda!.version, name: nuevo, group: 'GRAINS' }).expect(200));
    expect(renombrada).toMatchObject({ name: nuevo, origin: 'OFFICIAL_TABLE', source: { external: { provider: 'USDA_FDC_SR_LEGACY', externalId: '172232' } } });
    const despues = await prisma.versionDeElementoNutricional.findUniqueOrThrow({ where: { id: renombrada.versionId } });
    const p0 = antes.procedencia as Record<string, unknown>;
    const p1 = despues.procedencia as Record<string, unknown>;
    expect(p1.fuenteExterna).toEqual(p0.fuenteExterna);
    expect(p1.correspondencia).toEqual(p0.correspondencia);
    expect(despues.composicion).toEqual(antes.composicion);
    // El profesional la sigue viendo «Verificado», con su fuente externa, por el nombre nuevo.
    const pro = await nutricionista();
    expect((await buscador(pro, nuevo)).find((x) => x.catalogItemId === usda!.catalogItemId)).toMatchObject({ originLevel: 'VERIFIED', externalSource: { provider: 'USDA_FDC_SR_LEGACY', externalId: '172232' } });
    // Y se vuelve a llamar como antes (el nombre, para las búsquedas de las demás pruebas; la versión ya es otra).
    ok(await cambiar(usda!.catalogItemId, { expectedVersion: renombrada.version, name: NOMBRE }).expect(200));
  });

  it('TEST-ABA-06: dado de baja sale del buscador; el plan activado, la receta y el registro lo siguen mostrando; un borrador no se activa; vuelto de alta, se cita de nuevo', async () => {
    const nombre = unico('Pasta de maní de BE');
    const e = await crear({ name: nombre, composition: { ...COMPOSICION, energyKcal: 588, proteinG: 25, carbohydrateG: 20, fatG: 50, fiberG: 6 }, source: 'Rótulo', group: 'NUTS' });
    const c: Circuito = await circuitoListoParaPlanificar(app, `aba-plan-${randomUUID().slice(0, 6)}`);
    // Un plan activado con él, una comida registrada, una receta y un borrador que lo usan.
    const plan = await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, initialStructure: estructuraCon(e.catalogItemId, c.arroz) }).expect(201);
    await activar(app, c.pro, plan.body.data.planId as string, plan.body.data.version as string).expect(200);
    const hoy = await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today').expect(200);
    await registrarComida(app, c.ase, plan.body.data.planId as string, hoy.body.data.activePlan.dayTypes[0]).expect(201);
    const registrosAntes = (await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/executions').expect(200)).body.data as unknown[];
    const receta = (await recetaCon(c.pro, e.catalogItemId, e.versionId).expect(201)).body.data as { recipeId: string };
    const borrador = await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: plan.body.data.planId }).expect(201);
    // Un alimento a mano del profesional, con este como su equivalente verificado.
    const nombreDeLaCarga = unico('Mantequilla de maní casera');
    const carga = (await conSesion(app, c.pro.token).post('/api/v1/nutrition/catalog-items').send({ name: nombreDeLaCarga, itemType: 'FOOD', composition: COMPOSICION }).expect(201)).body.data as { catalogItemId: string };
    await admin().post(`/admin/foods/${carga.catalogItemId}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 'v1', decision: 'EQUIVALENT', equivalentCatalogItemId: e.catalogItemId }).expect(200);
    expect((await buscador(c.pro, nombreDeLaCarga)).find((x) => x.catalogItemId === carga.catalogItemId)?.verifiedEquivalent?.catalogItemId).toBe(e.catalogItemId);
    const visto = await detalle(e.catalogItemId);
    expect(visto.equivalentOf).toBe(1);

    // Darlo de baja, con un motivo: la versión vieja da 409; con la que se vio, 200.
    await disponibilidad(e.catalogItemId, { expectedVersion: 'v1', decision: 'RETIRE' }).expect(409);
    const clave = claveDeIdempotencia();
    const baja = ok(await disponibilidad(e.catalogItemId, { expectedVersion: visto.version, decision: 'RETIRE', reason: 'Duplicado de otro' }, clave).expect(200));
    expect(baja).toMatchObject({ available: false, name: nombre });
    expect(ok(await disponibilidad(e.catalogItemId, { expectedVersion: visto.version, decision: 'RETIRE', reason: 'Duplicado de otro' }, clave).expect(200)).version).toBe(baja.version);
    expect((await disponibilidad(e.catalogItemId, { expectedVersion: baja.version, decision: 'RETIRE' }).expect(422)).body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect((await cambiar(e.catalogItemId, { expectedVersion: baja.version, name: unico('No va') }).expect(422)).body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(baja.history?.[0]).toMatchObject({ kind: 'RETIRED', reason: 'Duplicado de otro', by: 'Admin del catálogo' });

    // Fuera del buscador del profesional, de los verificados y de lo que sugiere como equivalente…
    expect((await buscador(c.pro, nombre)).map((x) => x.catalogItemId)).not.toContain(e.catalogItemId);
    expect(ListaDeVerificadosResponseSchema.parse((await admin().post('/admin/foods/verified/query').send({ q: nombre }).expect(200)).body).data.map((v) => v.catalogItemId)).not.toContain(e.catalogItemId);
    const cargaEnElBuscador = (await buscador(c.pro, nombreDeLaCarga)).find((x) => x.catalogItemId === carga.catalogItemId);
    expect(cargaEnElBuscador?.verifiedEquivalent).toBeNull();
    // …y de los disponibles de Administración, que lo ve entre los dados de baja y en «Todos».
    expect((await listar({ q: nombre })).data.map((x) => x.catalogItemId)).not.toContain(e.catalogItemId);
    expect((await listar({ q: nombre, state: 'RETIRED' })).data.map((x) => x.catalogItemId)).toContain(e.catalogItemId);
    expect((await listar({ q: nombre, state: 'ALL' })).data.map((x) => x.catalogItemId)).toContain(e.catalogItemId);
    // El plan activado lo sigue mostrando: «Hoy» de la persona, con su nombre.
    expect(JSON.stringify((await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today').expect(200)).body)).toContain(nombre);
    // El registro de la persona sigue ahí, igual.
    expect(((await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/executions').expect(200)).body.data as unknown[]).length).toBe(registrosAntes.length);
    // La receta lo sigue citando, con su versión y su cálculo.
    const laReceta = (await conSesion(app, c.pro.token).get(`/api/v1/nutrition/recipes/${receta.recipeId}`).expect(200)).body.data;
    expect(JSON.stringify(laReceta)).toContain(e.versionId);
    // El borrador que lo usa se guarda, pero validar lo señala y no se activa.
    const b = borrador.body.data as { planId: string; version: string };
    const guardado = await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${b.planId}`).send({ expectedVersion: b.version, changes: estructuraCon(e.catalogItemId, c.arroz) }).expect(200);
    const validado = await conSesion(app, c.pro.token).post(`/api/v1/nutrition/plans/${b.planId}/validate`).send({ expectedVersion: guardado.body.data.version }).expect(200);
    expect(validado.body.data.valid).toBe(false);
    expect((validado.body.data.issues as { code: string }[]).map((i) => i.code)).toContain('CATALOG_REFERENCE_INVALID');
    expect((await activar(app, c.pro, b.planId, validado.body.data.version)).status).toBe(422);
    // Una receta nueva no lo cita.
    expect((await recetaCon(c.pro, e.catalogItemId, e.versionId)).status).toBe(422);
    // Nada se borró: dos versiones encadenadas, la última RETIRADO con el mismo nombre, el motivo y la fuente.
    const versiones = await prisma.versionDeElementoNutricional.findMany({ where: { elementoId: e.catalogItemId }, orderBy: { momentoDeRegistro: 'asc' } });
    expect(versiones.map((v) => v.disponibilidad)).toEqual(['DISPONIBLE', 'RETIRADO']);
    expect(versiones[1]!.procedencia).toMatchObject({ cambio: ['BAJA'], via: 'ADMINISTRACION', operacion: 'API-ALI-14', motivo: 'Duplicado de otro', canon: { fuente: 'Rótulo' } });

    // Volver a darlo de alta: aparece otra vez y se cita de nuevo en una receta (DL-215: «retirado» es la versión vigente).
    const vuelta = ok(await disponibilidad(e.catalogItemId, { expectedVersion: baja.version, decision: 'REINSTATE' }).expect(200));
    expect(vuelta.available).toBe(true);
    expect((await buscador(c.pro, nombre)).map((x) => x.catalogItemId)).toContain(e.catalogItemId);
    await recetaCon(c.pro, e.catalogItemId, vuelta.versionId).expect(201);
    expect(JSON.stringify((await conSesion(app, c.ase.token).get('/api/v1/me/nutrition/today').expect(200)).body)).toContain(nombre);
  });

  it('TEST-ABA-07: la autorización: sin segundo factor, un profesional o sin sesión, nada; una carga a mano no existe acá', async () => {
    const e = await crear({ name: unico('Barrita de cereal de BE'), composition: COMPOSICION, source: 'Rótulo' });
    // Una sesión administrativa sin el segundo factor: 403 MFA_REQUIRED.
    const sinSegundo = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
    expect((await adm(app, sinSegundo).post('/admin/food-catalog/query').send({}).expect(403)).body.error.code).toBe('MFA_REQUIRED');
    expect((await adm(app, sinSegundo).post('/admin/food-catalog').set('Idempotency-Key', claveDeIdempotencia()).send({ name: unico('X'), composition: COMPOSICION, source: 'Y' }).expect(403)).body.error.code).toBe('MFA_REQUIRED');
    // Un profesional: 403; sin sesión: 401.
    const pro = await nutricionista();
    await adm(app, pro.token).post('/admin/food-catalog/query').send({}).expect(403);
    await adm(app, pro.token).post(`/admin/food-catalog/${e.catalogItemId}/availability`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: e.version, decision: 'RETIRE' }).expect(403);
    await adm(app).get(`/admin/food-catalog/${e.catalogItemId}`).expect(401);
    // Una carga a mano de un profesional: 404 en el detalle, en los cambios y en la baja; y no está en la lista.
    const propio = (await conSesion(app, pro.token).post('/api/v1/nutrition/catalog-items').send({ name: unico('Zzpropio budín'), itemType: 'FOOD', composition: COMPOSICION }).expect(201)).body.data as { catalogItemId: string; name: string };
    await admin().get(`/admin/food-catalog/${propio.catalogItemId}`).expect(404);
    await cambiar(propio.catalogItemId, { expectedVersion: 'v1', name: 'Otro' }).expect(404);
    await disponibilidad(propio.catalogItemId, { expectedVersion: 'v1', decision: 'RETIRE' }).expect(404);
    await admin().get('/admin/food-catalog/no-es-un-id').expect(404);
    expect((await listar({ q: propio.name, state: 'ALL' })).data.map((x) => x.catalogItemId)).not.toContain(propio.catalogItemId);
    // Nada cambió en el alimento de BE.
    expect((await detalle(e.catalogItemId)).available).toBe(true);
  });

  it('TEST-ABA-08: la demostración: en test se ve y solo se da de baja o de alta; fuera de test, no aparece', async () => {
    const demo = (await listar({ origin: 'DEMO', limit: 5 })).data;
    expect(demo.length).toBeGreaterThan(0);
    const d = demo[0]!;
    expect(d.editable).toEqual({ name: false, composition: false, source: false, details: false });
    expect((await cambiar(d.catalogItemId, { expectedVersion: d.version, name: unico('Otro') }).expect(422)).body.error.details.issues).toEqual([{ code: 'NOT_EDITABLE_FOR_ORIGIN', path: 'name' }]);
    expect((await cambiar(d.catalogItemId, { expectedVersion: d.version, group: 'OTHER' }).expect(422)).body.error.details.issues).toEqual([{ code: 'NOT_EDITABLE_FOR_ORIGIN', path: 'group' }]);
    // Fuera de test (producción), la misma consulta no trae nada de demostración, y el detalle es 404.
    const enProduccion = await appDePrueba({ appEnv: 'production' });
    try {
      const r = await adm(enProduccion, a.token).post('/admin/food-catalog/query').send({ q: d.name, state: 'ALL', limit: 50 }).expect(200);
      expect((r.body.data as { catalogItemId: string; origin: string }[]).some((x) => x.origin === 'DEMO' || x.catalogItemId === d.catalogItemId)).toBe(false);
      await adm(enProduccion, a.token).get(`/admin/food-catalog/${d.catalogItemId}`).expect(404);
    } finally {
      await enProduccion.close();
    }
  });

  it('TEST-ABA-09: la lista: los tres estados, el cursor sigue la página y lo que no es del contrato es 400', async () => {
    const primera = await listar({ limit: 5 });
    expect(primera.data).toHaveLength(5);
    expect(primera.page.hasMore).toBe(true);
    expect(primera.data.every((x) => x.available && x.history === undefined)).toBe(true);
    const segunda = await listar({ limit: 5, cursor: primera.page.nextCursor });
    expect(segunda.data.some((x) => primera.data.some((p) => p.catalogItemId === x.catalogItemId))).toBe(false);
    expect((await listar({ state: 'RETIRED', limit: 50 })).data.every((x) => !x.available)).toBe(true);
    await admin().post('/admin/food-catalog/query').send({ cursor: 'no-es-un-cursor' }).expect(400);
    await admin().post('/admin/food-catalog/query?x=1').send({}).expect(400);
    await admin().post('/admin/food-catalog/query').send({ state: 'WITHDRAWN' }).expect(400);
  });

  it('TEST-ABA-10: cada operación queda auditada con su resultado, sin los textos', async () => {
    const nombre = unico('Queso untable de BE');
    const e = await crear({ name: nombre, composition: COMPOSICION, source: 'Rótulo con datos del fabricante' });
    await cambiar(e.catalogItemId, { expectedVersion: 'v99', name: 'X' }).expect(409);
    await disponibilidad(e.catalogItemId, { expectedVersion: e.version, decision: 'RETIRE' }).expect(200);
    const registros = await prisma.registroDeAuditoria.findMany({ where: { actorId: a.id, recursoId: e.catalogItemId }, orderBy: { momentoDeOcurrencia: 'asc' } });
    expect(registros.map((r) => [r.operacion, r.resultado, r.motivo])).toEqual([
      ['API-ALI-12', 'EXITO', null],
      ['API-ALI-13', 'RECHAZO', 'VERSION_CONFLICT'],
      ['API-ALI-14', 'EXITO', 'DADO_DE_BAJA'],
    ]);
    expect(JSON.stringify(registros)).not.toContain('Queso untable');
    expect(JSON.stringify(registros)).not.toContain('fabricante');
  });
});
