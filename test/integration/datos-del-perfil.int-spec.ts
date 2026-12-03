/**
 * DL-208 (pedido de Dirección del 2026-12-02), contra PostgreSQL real: la persona carga desde la APK su sexo para los
 * cálculos y su teléfono celular (API-ACC-10), y el profesional con un vínculo activo los ve en la ficha (API-DSH-03).
 * - **Cada cambio es una versión que copia lo demás:** cambiar el nombre no borra el teléfono, y al revés.
 * - **La lectura propia** los suma solo a un cliente que declara `profile-details-1`; a la APK 0.32, la forma de siempre.
 * - **Validaciones:** el teléfono, de 8 a 15 dígitos con su código de país (se guarda normalizado); el sexo, de la lista.
 * - **Concurrencia:** dos guardados con la misma versión dejan uno; el otro, 409.
 * - **El profesional** los ve con un vínculo activo; sin él (pausado, terminado o ajeno), no. Nunca en la auditoría.
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_DATOS_DEL_PERFIL, DashboardResponseSchema, PerfilPropioResponseSchema } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { appDePrueba, conSesion, NOMBRE_SINTETICO, simultaneos } from './soporte-api';
import { dashboard, pausar, prepararAsesorado, prepararProfesional, versionDeVinculo, vinculoCompleto } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const CELULAR = '5491155550000';
const CAPACIDADES = 'X-BE-Capabilities';
const leerPerfil = async (token: string, conLaCapacidad = true) => {
  const pedido = conSesion(app, token).get('/api/v1/me/profile');
  if (conLaCapacidad) pedido.set(CAPACIDADES, CAPACIDAD_DATOS_DEL_PERFIL);
  return PerfilPropioResponseSchema.parse((await pedido.expect(200)).body).data;
};
const guardarDatos = (token: string, cuerpo: object) => conSesion(app, token).patch('/api/v1/me/profile/personal-data').send(cuerpo);
const cambiarNombre = (token: string, cuerpo: object, conLaCapacidad = true) => {
  const pedido = conSesion(app, token).patch('/api/v1/me/profile');
  if (conLaCapacidad) pedido.set(CAPACIDADES, CAPACIDAD_DATOS_DEL_PERFIL);
  return pedido.send(cuerpo);
};
const versiones = (identidadId: string) =>
  prisma.versionDePerfilPropio.findMany({ where: { perfilPropio: { identidadId } }, orderBy: { numero: 'asc' }, select: { numero: true, nombreVisible: true, sexo: true, telefono: true } });

describe('API-ACC-10 — el sexo para los cálculos y el teléfono celular, en el perfil propio', () => {
  it('se guardan en una versión nueva, normalizados; la lectura los trae con la capacidad, y sin ella la forma de la APK 0.32', async () => {
    const ase = await prepararAsesorado(app, 'datos-alta');
    expect(await leerPerfil(ase.token)).toMatchObject({ displayName: NOMBRE_SINTETICO, version: 'v1', sex: null, phone: null });

    const r = await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { sex: 'FEMENINO', phone: '+54 9 11 5555-0000' } }).expect(200);
    const guardado = PerfilPropioResponseSchema.parse(r.body).data;
    expect(guardado).toMatchObject({ displayName: NOMBRE_SINTETICO, version: 'v2', sex: 'FEMENINO', phone: CELULAR });
    expect(await leerPerfil(ase.token)).toEqual(guardado);

    // Sin la capacidad (la APK 0.32, el website): exactamente las tres claves de siempre.
    const sinCapacidad = (await conSesion(app, ase.token).get('/api/v1/me/profile').expect(200)).body.data;
    expect(Object.keys(sinCapacidad).sort()).toEqual(['displayName', 'updatedAt', 'version']);

    expect(await versiones(ase.id)).toEqual([
      { numero: 1, nombreVisible: NOMBRE_SINTETICO, sexo: null, telefono: null },
      { numero: 2, nombreVisible: NOMBRE_SINTETICO, sexo: 'FEMENINO', telefono: CELULAR },
    ]);
    // Auditada sin los valores: la operación y el actor, nunca el teléfono ni el sexo.
    const auditoria = await prisma.registroDeAuditoria.findMany({ where: { operacion: 'API-ACC-10', actorId: ase.id } });
    expect(auditoria.map((a) => a.resultado)).toEqual(['EXITO']);
    expect(JSON.stringify(auditoria)).not.toMatch(/55550000|FEMENINO/);
  });

  it('cada versión copia lo demás: cambiar el nombre no borra el teléfono ni el sexo, y cambiar el teléfono no borra el nombre', async () => {
    const ase = await prepararAsesorado(app, 'datos-copia');
    await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { sex: 'MASCULINO', phone: '54 9 351 555 0000' } }).expect(200);

    // El nombre, desde un cliente sin la capacidad (el website): la versión nueva igual copia los dos.
    await cambiarNombre(ase.token, { expectedVersion: 'v2', changes: { displayName: 'Lucas Fernández' } }, false).expect(200);
    expect(await leerPerfil(ase.token)).toMatchObject({ displayName: 'Lucas Fernández', version: 'v3', sex: 'MASCULINO', phone: '5493515550000' });

    // Solo el teléfono: el nombre y el sexo siguen.
    await guardarDatos(ase.token, { expectedVersion: 'v3', changes: { phone: '+54 9 11 5555 0000' } }).expect(200);
    // Solo el sexo: el teléfono sigue.
    await guardarDatos(ase.token, { expectedVersion: 'v4', changes: { sex: 'NO_INDICA' } }).expect(200);
    // Quitar el teléfono (`null`): el sexo y el nombre siguen.
    const sinTelefono = await guardarDatos(ase.token, { expectedVersion: 'v5', changes: { phone: null } }).expect(200);
    expect(PerfilPropioResponseSchema.parse(sinTelefono.body).data).toMatchObject({ displayName: 'Lucas Fernández', version: 'v6', sex: 'NO_INDICA', phone: null });
    // Con la capacidad, la respuesta del nombre también los trae.
    const conNombre = await cambiarNombre(ase.token, { expectedVersion: 'v6', changes: { displayName: 'Lucas F.' } }).expect(200);
    expect(PerfilPropioResponseSchema.parse(conNombre.body).data).toMatchObject({ displayName: 'Lucas F.', version: 'v7', sex: 'NO_INDICA', phone: null });

    expect((await versiones(ase.id)).map((v) => [v.numero, v.nombreVisible, v.sexo, v.telefono])).toEqual([
      [1, NOMBRE_SINTETICO, null, null],
      [2, NOMBRE_SINTETICO, 'MASCULINO', '5493515550000'],
      [3, 'Lucas Fernández', 'MASCULINO', '5493515550000'],
      [4, 'Lucas Fernández', 'MASCULINO', CELULAR],
      [5, 'Lucas Fernández', 'NO_INDICA', CELULAR],
      [6, 'Lucas Fernández', 'NO_INDICA', null],
      [7, 'Lucas F.', 'NO_INDICA', null],
    ]);
  });

  it('valida: el teléfono de 8 a 15 dígitos (422 INVALID_PHONE), el sexo de la lista (400), algo que cambiar (400) y la versión (409); nada se guarda', async () => {
    const ase = await prepararAsesorado(app, 'datos-invalidos');
    for (const telefono of ['1234567', '1234567890123456', '011 5555 0000', 'llamame', '']) {
      const r = await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { phone: telefono } }).expect(422);
      expect(r.body.error).toMatchObject({ code: 'INVALID_PROFILE_DATA', details: { issues: [{ code: 'INVALID_PHONE', path: 'changes.phone' }] } });
      // El 422 no repite lo que se mandó.
      if (telefono.length >= 7) expect(JSON.stringify(r.body)).not.toContain(telefono);
    }
    // 8 y 15 dígitos, los bordes, valen.
    await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { phone: '12345678' } }).expect(200);
    await guardarDatos(ase.token, { expectedVersion: 'v2', changes: { phone: '123456789012345' } }).expect(200);

    const sexo = await guardarDatos(ase.token, { expectedVersion: 'v3', changes: { sex: 'OTRO' } }).expect(400);
    expect(sexo.body.error.code).toBe('INVALID_REQUEST');
    const vacio = await guardarDatos(ase.token, { expectedVersion: 'v3', changes: {} }).expect(400);
    expect(vacio.body.error).toMatchObject({ code: 'INVALID_REQUEST', details: { issues: [{ code: 'NO_CHANGES', path: 'changes' }] } });
    const ajeno = await guardarDatos(ase.token, { expectedVersion: 'v3', changes: { sex: 'FEMENINO', displayName: 'Otra' } }).expect(400);
    expect(ajeno.body.error.code).toBe('UNKNOWN_FIELD');
    const vieja = await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { sex: 'FEMENINO' } }).expect(409);
    expect(vieja.body.error.code).toBe('VERSION_CONFLICT');
    await conSesion(app, ase.token).patch('/api/v1/me/profile/personal-data?x=1').send({ expectedVersion: 'v3', changes: { sex: 'FEMENINO' } }).expect(400);

    expect((await versiones(ase.id)).map((v) => [v.numero, v.sexo, v.telefono])).toEqual([
      [1, null, null],
      [2, null, '12345678'],
      [3, null, '123456789012345'],
    ]);
    // La base sostiene la forma aunque el código se equivoque.
    const perfil = await prisma.perfilPropio.findUniqueOrThrow({ where: { identidadId: ase.id } });
    await expect(prisma.versionDePerfilPropio.create({ data: { perfilPropioId: perfil.id, numero: 4, nombreVisible: NOMBRE_SINTETICO, telefono: '+5491155550000', procedencia: { fuente: 'PRUEBA' } } })).rejects.toThrow(
      /version_de_perfil_propio_telefono_valido/,
    );
  });

  it('dos guardados simultáneos con la misma versión dejan uno: el otro, 409 VERSION_CONFLICT', async () => {
    const ase = await prepararAsesorado(app, 'datos-simultaneos');
    const respuestas = await simultaneos(4, (i) => guardarDatos(ase.token, { expectedVersion: 'v1', changes: { phone: `54911555500${String(i).padStart(2, '0')}` } }));
    const estados = respuestas.map((r) => r.status).sort();
    expect(estados.filter((s) => s === 200)).toHaveLength(1);
    expect(estados.filter((s) => s === 409)).toHaveLength(3);
    expect(await prisma.versionDePerfilPropio.count({ where: { perfilPropio: { identidadId: ase.id } } })).toBe(2);
  });

  it('sin sesión, 401', async () => {
    await conSesion(app, 'no-es-un-jwt').patch('/api/v1/me/profile/personal-data').send({ expectedVersion: 'v1', changes: { sex: 'FEMENINO' } }).expect(401);
  });
});

describe('API-DSH-03 — el profesional con un vínculo activo ve el sexo y el teléfono en la ficha', () => {
  it('con el vínculo aceptado los ve; antes de que la persona los cargue, null; en pausa, ni la ficha ni los datos; otro profesional, nada', async () => {
    const pro = await prepararProfesional(app, 'datos-ficha', ['ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'datos-ficha', { a3: true });
    const { vinculoId } = await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');

    const antes = DashboardResponseSchema.parse((await dashboard(app, pro, ase.id).expect(200)).body).data;
    expect(antes.adviseeProfile).toEqual({ sex: null, phone: null });

    await guardarDatos(ase.token, { expectedVersion: 'v1', changes: { sex: 'FEMENINO', phone: '+54 9 11 5555 0000' } }).expect(200);
    const despues = DashboardResponseSchema.parse((await dashboard(app, pro, ase.id).expect(200)).body).data;
    expect(despues.adviseeProfile).toEqual({ sex: 'FEMENINO', phone: CELULAR });
    // El sexo y el teléfono van aparte del ActorSummary, que comparten todas las lecturas.
    expect(Object.keys(despues.advisee).sort()).toEqual(['displayName', 'identityId']);

    // Otro profesional, sin vínculo: la ficha es el 404 de siempre.
    const otro = await prepararProfesional(app, 'datos-ficha-otro', ['ANTROPOMETRIA']);
    await dashboard(app, otro, ase.id).expect(404);

    // En pausa: la ficha no está disponible, y con ella tampoco los datos.
    await pausar(app, pro.token, vinculoId, await versionDeVinculo(app, pro.token, vinculoId), 'DISPONIBILIDAD').expect(200);
    await dashboard(app, pro, ase.id).expect(404);
  });
});
