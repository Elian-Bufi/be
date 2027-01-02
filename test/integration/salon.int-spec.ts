/**
 * DL-273 por la API real, contra PostgreSQL: el salón en 3D de un gimnasio, guardado contra la versión que se vio, con sus máquinas en su
 * lugar, y lo que de él ve quien escanea una. Solo datos sintéticos.
 */
import type { INestApplication } from '@nestjs/common';
import { MaquinaEnElSalonResponseSchema, MaquinaPublicaResponseSchema, MaquinasResponseSchema, SalonGuardadoResponseSchema, TOPES_DEL_SALON, type Maquina, type Salon } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { appDePrueba, conSesion, entornoDePrueba, simultaneos } from './soporte-api';
import { prepararAsesorado, prepararProfesional, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let duenio: Parte;
let otro: Parte;
let ejercicio: string;

const SALON: Salon = {
  modelo: null,
  nombre: 'Gimnasio Mitre',
  ancho: 18,
  fondo: 13,
  alto: 3.7,
  acento: '#27d5f9',
  marco: 'grafito',
  color: null,
  P: [[-9, -6.5], [9, -6.5], [9, 6.5], [-9, 6.5]],
  T: [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'liso', e: 0.5 }, { t: 'espejo' }],
  pisos: [{ mat: 'roble' }],
  escaleras: [],
  columnas: [],
  zonas: [],
  muros: [],
  eq: [{ id: 1, k: 'prensa', x: -3, z: 1, r: 180, p: 0 }, { id: 2, k: 'hack', x: 3, z: 1, r: 0, p: 0 }, { id: 3, k: 'planta', x: 5, z: 5, r: 0, p: 0 }],
};
/** El mismo, con una máquina en el primer equipo y otra en el segundo. */
const con = (...maq: (string | undefined)[]): Salon => ({ ...SALON, eq: SALON.eq.map((q, i) => (maq[i] ? { ...q, maq: maq[i] } : q)) });

/** Zonas y muros con todo lo que pueden llevar: cada lista entra en su tope. */
const zonas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, p: 0, x: 0, z: 0, w: 2, d: 2, h: 0.3, acc: 'escalon', l: 0, Q: Array.from({ length: 48 }, () => [-29.1234, 11.1234]) }));
const muros = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, p: 0, a: [0, 0], b: [3, 0], g: 0.1, m: 'durlock', v: Array.from({ length: 12 }, (_, j) => ({ id: j + 1, q: 'ventana', k: 10.1234, w: 10.1234, h: 1.1234, y: 1.1234 })) }));

const publico = () => request(app.getHttpServer());
const ruta = (gymId: string): string => `/api/v1/gyms/${gymId}/floor-plan`;
const crear = async (p: Parte, name: string): Promise<string> => (await conSesion(app, p.token).post('/api/v1/gyms').send({ name }).expect(201)).body.data.gymId as string;
/** El gimnasio elige si quien escanea ve el plano. Al empezar, no. */
const elPlano = (p: Parte, gymId: string, floorPlanForScanners: string) => conSesion(app, p.token).patch(`/api/v1/gyms/${gymId}`).send({ floorPlanForScanners });
const sumar = async (p: Parte, gymId: string, ...nombres: string[]): Promise<Maquina[]> =>
  MaquinasResponseSchema.parse((await conSesion(app, p.token).post(`/api/v1/gyms/${gymId}/machines`).send({ machines: nombres.map((name) => ({ name, spot: null, exerciseIds: [ejercicio] })) }).expect(201)).body).data;
const ver = async (p: Parte, gymId: string) => SalonGuardadoResponseSchema.parse((await conSesion(app, p.token).get(ruta(gymId)).expect(200)).body).data;
const guardar = (p: Parte, gymId: string, expectedVersion: string, plan: unknown) => conSesion(app, p.token).put(ruta(gymId)).send({ expectedVersion, plan });

beforeAll(async () => {
  app = await appDePrueba();
  duenio = await prepararProfesional(app, 'sal-1', ['ENTRENAMIENTO']);
  otro = await prepararProfesional(app, 'sal-2', ['ENTRENAMIENTO']);
  ejercicio = (await prisma.$queryRaw<{ id: string }[]>`
    SELECT e."id"::text AS "id" FROM "ejercicio_de_catalogo" e JOIN "version_de_ejercicio" v ON v."ejercicio_id" = e."id"
     WHERE e."procedencia" = 'CONTROLLED_IMPORT' AND v."disponibilidad" = 'DISPONIBLE' ORDER BY e."id" LIMIT 1`)[0]!.id;
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

describe('DL-273 · quien administra el gimnasio', () => {
  it('sin armar no hay salón; lo que guarda vuelve igual, y cada guardado es una versión más', async () => {
    const g = await crear(duenio, 'Salón');
    expect(await ver(duenio, g)).toEqual({ version: 'v0', savedAt: null, plan: null });
    expect((await guardar(duenio, g, 'v0', SALON).expect(200)).body.data.version).toBe('v1');
    const visto = await ver(duenio, g);
    expect([visto.version, visto.plan]).toEqual(['v1', SALON]);
    expect((await guardar(duenio, g, 'v1', { ...SALON, nombre: 'Otro cartel' }).expect(200)).body.data.version).toBe('v2');
    expect((await ver(duenio, g)).plan!.nombre).toBe('Otro cartel');
  });

  it('quien guarda sobre una versión vieja se entera y no pisa nada; repetir lo que ya quedó no es un choque', async () => {
    const g = await crear(duenio, 'Dos pestañas');
    await guardar(duenio, g, 'v0', SALON).expect(200);
    const suyo = { ...SALON, nombre: 'Primera' };
    await guardar(duenio, g, 'v1', suyo).expect(200);
    expect((await guardar(duenio, g, 'v1', { ...SALON, nombre: 'Segunda' }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    expect((await guardar(duenio, g, 'v0', { ...SALON, nombre: 'Tercera' }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    expect((await guardar(duenio, g, 'v9', { ...SALON, nombre: 'Cuarta' }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    expect((await guardar(duenio, g, 'v1', suyo).expect(200)).body.data.version).toBe('v2');
    expect(await ver(duenio, g)).toMatchObject({ version: 'v2', plan: suyo });
  });

  it.each(['v0', 'v1'])('guardados a la vez sobre %s: entra uno solo', async (version) => {
    const g = await crear(duenio, `A la vez ${version}`);
    if (version === 'v1') await guardar(duenio, g, 'v0', SALON).expect(200);
    let n = 0;
    const r = await simultaneos(5, () => guardar(duenio, g, version, { ...SALON, nombre: `Cartel ${(n += 1)}` }));
    expect(r.map((x) => x.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect((await ver(duenio, g)).version).toBe(version === 'v0' ? 'v1' : 'v2');
  });

  it('solo su responsable: para otro profesional no existe, y un asesorado o uno de Nutrición no entran', async () => {
    const g = await crear(duenio, 'Mío');
    await guardar(duenio, g, 'v0', SALON).expect(200);
    await conSesion(app, otro.token).get(ruta(g)).expect(404);
    await guardar(otro, g, 'v1', { ...SALON, nombre: 'Robado' }).expect(404);
    await guardar(otro, randomUUID(), 'v0', SALON).expect(404);
    for (const p of [await prepararAsesorado(app, 'sal'), await prepararProfesional(app, 'sal-nut', ['NUTRICION'])]) {
      await conSesion(app, p.token).get(ruta(g)).expect(403);
      await guardar(p, g, 'v1', SALON).expect(403);
    }
    await publico().get(ruta(g)).expect(401);
    expect((await ver(duenio, g)).plan).toEqual(SALON);
  });

  it('un salón con código donde va un tipo, un color o un número no se guarda; ni uno demasiado grande', async () => {
    const g = await crear(duenio, 'De afuera');
    const codigo = '"><img src=x onerror=alert(1)>';
    for (const mal of [{ acento: codigo }, { T: [{ t: codigo }, ...SALON.T.slice(1)] }, { eq: [{ ...SALON.eq[0], k: codigo }] }, { eq: [{ ...SALON.eq[0], id: codigo }] }, { html: codigo }]) await guardar(duenio, g, 'v0', { ...SALON, ...mal }).expect(400);
    await guardar(duenio, g, 'v0', { ...SALON, muros: muros(80), zonas: zonas(40) }).expect(400);
    // Con todo lo que entra, pasa los 16 KB de las demás escrituras: el límite de esta ruta es mayor.
    const eq = Array.from({ length: TOPES_DEL_SALON.equipos }, (_, i) => ({ ...SALON.eq[0]!, id: i + 1, x: (i % 20) / 2 + 0.125, z: 1.25 }));
    expect(JSON.stringify(eq).length).toBeGreaterThan(16 * 1024);
    await guardar(duenio, g, 'v0', { ...SALON, eq }).expect(200);
    expect((await ver(duenio, g)).plan!.eq).toHaveLength(TOPES_DEL_SALON.equipos);
  });

  it('uno sin superficie o con el contorno cruzado no se guarda; un equipo que quedó afuera, sí', async () => {
    const g = await crear(duenio, 'Cruzado');
    for (const P of [[[0, 0], [0, 0], [0, 0], [0, 0]], [[-5, -5], [5, 5], [5, -5], [-5, 5]]]) expect((await guardar(duenio, g, 'v0', { ...SALON, P }).expect(400)).body.error.code).toBe('INVALID_REQUEST');
    expect((await ver(duenio, g)).plan).toBeNull();
    const afuera = { ...SALON, eq: [{ ...SALON.eq[0]!, x: 20, z: 20 }, ...SALON.eq.slice(1)] };
    await guardar(duenio, g, 'v0', afuera).expect(200);
    expect((await ver(duenio, g)).plan).toEqual(afuera);
  });

  it('un número que en la base se escribe larguísimo es un pedido mal hecho, no un error del servidor', async () => {
    const g = await crear(duenio, 'Chiquitos');
    const eq = Array.from({ length: TOPES_DEL_SALON.equipos }, (_, i) => ({ ...SALON.eq[0]!, id: i + 1, x: 1e-300, z: 1e-300 }));
    for (const version of ['v0', 'v1']) expect((await guardar(duenio, g, version, { ...SALON, eq }).expect(400)).body.error.code).toBe('INVALID_REQUEST');
    await guardar(duenio, g, 'v0', { ...SALON, eq: [{ ...SALON.eq[0]!, x: 1e-300 }] }).expect(400);
    // Con cada número lo más largo que puede ser, y cada lista llena hasta donde entra, la tabla lo guarda.
    const grande = { ...SALON, zonas: zonas(40), muros: [] as unknown[] };
    for (const m of muros(80)) if (JSON.stringify({ ...grande, muros: [...grande.muros, m] }).length <= TOPES_DEL_SALON.largo) grande.muros.push(m);
    expect(JSON.stringify(grande).length).toBeGreaterThan(TOPES_DEL_SALON.largo - 2000);
    await guardar(duenio, g, 'v0', grande).expect(200);
  });

  it('un salón guardado que esta versión no entiende: su responsable se entera y no se pisa; quien escanea ve la máquina sin plano', async () => {
    const g = await crear(duenio, 'De otra versión');
    await elPlano(duenio, g, 'VISIBLE').expect(200);
    const [m] = await sumar(duenio, g, 'Prensa');
    await guardar(duenio, g, 'v0', con(m!.machineId)).expect(200);
    const enElSalon = async () => MaquinaPublicaResponseSchema.parse((await publico().get(`/api/v1/machines/${m!.code}`).expect(200)).body).data.onFloorPlan;
    expect(await enElSalon()).toBe(true);
    const viejo = { ...con(m!.machineId), eq: con(m!.machineId).eq.map((q) => (q.id === 2 ? { ...q, k: 'una-clase-que-ya-no-esta' } : q)) };
    await prisma.salonDeGimnasio.update({ where: { gimnasioId: g }, data: { version: 2, contenido: viejo } });
    const r = await conSesion(app, duenio.token).get(ruta(g)).expect(409);
    expect([r.body.error.code, r.body.error.message]).toEqual(['FLOOR_PLAN_UNREADABLE', expect.stringMatching(/está guardado.*No se perdió nada/)]);
    // Sin su versión no se puede poner otro encima.
    expect((await guardar(duenio, g, 'v0', SALON).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    expect((await prisma.salonDeGimnasio.findUniqueOrThrow({ where: { gimnasioId: g } })).contenido).toEqual(viejo);
    await publico().get(`/api/v1/machines/${m!.code}/floor-plan`).expect(404);
    expect(await enElSalon()).toBe(false);
  });

  it('un equipo se une a una máquina del mismo gimnasio, nunca a una de otro', async () => {
    const [g, aparte] = [await crear(duenio, 'Uno'), await crear(duenio, 'Dos')];
    const suyo = await crear(otro, 'Ajeno');
    const [mia] = await sumar(duenio, g, 'Prensa');
    const [deAparte] = await sumar(duenio, aparte, 'Hack');
    const [ajena] = await sumar(otro, suyo, 'Hack');
    for (const id of [deAparte!.machineId, ajena!.machineId, randomUUID()]) {
      const r = await guardar(duenio, g, 'v0', con(mia!.machineId, id)).expect(422);
      expect(r.body.error.details.issues).toEqual([{ code: 'MACHINE_REFERENCE_INVALID', path: 'plan.eq.1.maq' }]);
    }
    await guardar(duenio, g, 'v0', con(mia!.machineId, mia!.machineId)).expect(400);
    await guardar(duenio, g, 'v0', con(mia!.machineId.toUpperCase())).expect(200);
    expect((await ver(duenio, g)).plan).toEqual(con(mia!.machineId));
    // Fuera de uso sigue en su lugar: el equipo no se movió, y el salón se puede seguir guardando.
    await conSesion(app, duenio.token).patch(`/api/v1/gyms/${g}/machines/${mia!.machineId}`).send({ state: 'RETIRED' }).expect(200);
    await guardar(duenio, g, 'v1', { ...con(mia!.machineId), nombre: 'Con una fuera de uso' }).expect(200);
  });

  it('la base tampoco deja saltearse una versión, cambiarlo de gimnasio ni borrarlo', async () => {
    const [g, aparte] = [await crear(duenio, 'Base'), await crear(duenio, 'Base dos')];
    await guardar(duenio, g, 'v0', SALON).expect(200);
    await expect(prisma.salonDeGimnasio.update({ where: { gimnasioId: g }, data: { contenido: {} } })).rejects.toThrow(/una más/);
    await expect(prisma.salonDeGimnasio.update({ where: { gimnasioId: g }, data: { version: 2, gimnasioId: aparte } })).rejects.toThrow(/una más/);
    await expect(prisma.salonDeGimnasio.update({ where: { gimnasioId: g }, data: { version: 2, contenido: [] } })).rejects.toThrow(/salon_de_gimnasio_forma/);
    await expect(prisma.$executeRaw`DELETE FROM "salon_de_gimnasio" WHERE "gimnasio_id" = ${g}::uuid`).rejects.toThrow(/no se borran/);
  });
});

describe('DL-273 · quien escanea', () => {
  it('sin cuenta ve cuál es la suya; de las demás, que ahí hay un equipo: ni cuál es, ni su código, ni ninguna cuenta', async () => {
    const g = await crear(duenio, 'Público');
    await elPlano(duenio, g, 'VISIBLE').expect(200);
    const [a, b, suelta] = await sumar(duenio, g, 'Prensa', 'Hack de adelante', 'Sin ubicar');
    await publico().get(`/api/v1/machines/${a!.code}/floor-plan`).expect(404);
    const enElSalon = async (code: string) => MaquinaPublicaResponseSchema.parse((await publico().get(`/api/v1/machines/${code}`).expect(200)).body).data.onFloorPlan;
    expect(await enElSalon(a!.code)).toBe(false);
    await guardar(duenio, g, 'v0', con(a!.machineId, b!.machineId)).expect(200);
    const r = await publico().get(`/api/v1/machines/${b!.code}/floor-plan`).expect(200);
    expect(MaquinaEnElSalonResponseSchema.parse(r.body).data).toEqual({ code: b!.code, equipmentId: 2, plan: SALON });
    const texto = JSON.stringify(r.body);
    for (const no of [a!.machineId, b!.machineId, a!.code, g, duenio.id, duenio.correo, 'openings', 'adelante', 'version', 'savedAt']) expect(texto).not.toContain(no);
    expect([await enElSalon(a!.code), await enElSalon(b!.code), await enElSalon(suelta!.code)]).toEqual([true, true, false]);
  });

  it('el plano empieza oculto: se ve la máquina y no dónde está, hasta que el gimnasio elige mostrarlo; y se puede volver a ocultar', async () => {
    const [g, aparte] = [await crear(duenio, 'A elección'), await crear(duenio, 'El otro')];
    const [m] = await sumar(duenio, g, 'Prensa');
    const [n] = await sumar(duenio, aparte, 'Hack');
    await guardar(duenio, g, 'v0', con(m!.machineId)).expect(200);
    await guardar(duenio, aparte, 'v0', con(n!.machineId)).expect(200);
    const ve = async (code: string) => [MaquinaPublicaResponseSchema.parse((await publico().get(`/api/v1/machines/${code}`).expect(200)).body).data.onFloorPlan, (await publico().get(`/api/v1/machines/${code}/floor-plan`)).status];
    expect(await ve(m!.code)).toEqual([false, 404]);
    // Oculto responde igual que una que no existe: no dice que hay un plano guardado.
    const [oculto, no] = await Promise.all([m!.code, '23456789'].map((c) => publico().get(`/api/v1/machines/${c}/floor-plan`).expect(404)));
    expect([oculto!.body.error.code, oculto!.body.error.message]).toEqual([no!.body.error.code, no!.body.error.message]);
    await elPlano(otro, g, 'VISIBLE').expect(404);
    await elPlano(duenio, g, 'SI').expect(400);
    expect(await ve(m!.code)).toEqual([false, 404]);
    expect((await elPlano(duenio, g, 'VISIBLE').expect(200)).body.data).toMatchObject({ name: 'A elección', floorPlanForScanners: 'VISIBLE' });
    expect([await ve(m!.code), await ve(n!.code)]).toEqual([[true, 200], [false, 404]]);
    // Cambiarle el nombre no toca lo elegido; y nada de esto cambia el salón guardado.
    expect((await conSesion(app, duenio.token).patch(`/api/v1/gyms/${g}`).send({ name: 'Con otro nombre' }).expect(200)).body.data.floorPlanForScanners).toBe('VISIBLE');
    await elPlano(duenio, g, 'HIDDEN').expect(200);
    expect(await ve(m!.code)).toEqual([false, 404]);
    expect(await ver(duenio, g)).toMatchObject({ version: 'v1', plan: con(m!.machineId) });
  });

  it('sin ubicar, fuera de uso, inexistente o mal escrita responden lo mismo', async () => {
    const g = await crear(duenio, 'Cerradas');
    await elPlano(duenio, g, 'VISIBLE').expect(200);
    const [puesta, suelta] = await sumar(duenio, g, 'Prensa', 'Hack');
    await guardar(duenio, g, 'v0', con(puesta!.machineId)).expect(200);
    await publico().get(`/api/v1/machines/${puesta!.code}/floor-plan`).expect(200);
    await conSesion(app, duenio.token).patch(`/api/v1/gyms/${g}/machines/${puesta!.machineId}`).send({ state: 'RETIRED' }).expect(200);
    const r = await Promise.all([puesta!.code, suelta!.code, '23456789', 'nada'].map((c) => publico().get(`/api/v1/machines/${c}/floor-plan`).expect(404)));
    expect(new Set(r.map((x) => `${x.body.error.code}|${x.body.error.message}`)).size).toBe(1);
  });

  it('tiene el mismo límite que recorrer códigos', async () => {
    const corta = await appDePrueba({ limites: { ...entornoDePrueba().limites, maquina: { maximo: 1, ventanaMs: 60_000 } } });
    try {
      await request(corta.getHttpServer()).get('/api/v1/machines/23456789/floor-plan').expect(404);
      await request(corta.getHttpServer()).get('/api/v1/machines/23456789/floor-plan').expect(429);
    } finally {
      await corta.close();
    }
  });
});
