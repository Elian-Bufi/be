/**
 * DL-209 (pedido de Dirección del 2026-12-02) · el registro diario de la persona (pasos, peso y horas de sueño), por la API
 * real y contra PostgreSQL:
 * - API-DIA-01 y 02: lo de la persona, con su A3. Cada cambio es una versión nueva del día, con la vigente que se vio;
 *   guardar lo mismo no agrega nada; cada dato tiene su rango; el futuro y más de 30 días atrás, no.
 * - API-DIA-03: lo ve el profesional que recibe los hábitos de la persona (la autorización de DL-165 D-9), con el PDP. Sin
 *   la autorización, fuera de la lista, en pausa o después de retirarla: el 404 de lo inexistente. Solo desde el día en
 *   que se los comparte (`visibleFrom`): lo anterior lo decide Dirección.
 * - La base: solo se agrega (también frente a TRUNCATE), las versiones van de a una, los rangos y la fecha que no es futura.
 * - DL-225: la nota del día para sus profesionales. Guardar, corregir y borrar son versiones nuevas; un guardado sin `note`
 *   (la APK anterior) no la borra y la APK que no declara la capacidad no la recibe; la ve quien ve los otros datos.
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_NOTA_DEL_DIA, DiaDelRegistroGuardadoResponseSchema, MiRegistroDiarioResponseSchema, RegistroDiarioDeLaPersonaResponseSchema, sumarDias, VERSION_VIGENTE } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { pausar, prepararAsesorado, prepararProfesional, versionDeVinculo, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

function dia(token: string) {
  const s = conSesion(app, token);
  return {
    mio: () => s.get('/api/v1/me/daily-log'),
    guardar: (fecha: string, cuerpo: unknown, clave?: string) => s.put(`/api/v1/me/daily-log/${fecha}`, clave).send(cuerpo as object),
    deLaPersona: (adviseeId: string, desde?: string, hasta?: string) => s.get(`/api/v1/advisees/${adviseeId}/daily-log${desde ? `?periodStart=${desde}&periodEnd=${hasta}` : ''}`),
  };
}

const mio = async (p: Parte) => MiRegistroDiarioResponseSchema.parse((await dia(p.token).mio().expect(200)).body).data;
const VACIO = { steps: null, weightKg: null, sleepHours: null };
const issues = (r: { body: { error: { details?: { issues?: { code: string }[] } } } }) => (r.body.error.details?.issues ?? []).map((i) => i.code);

describe('DL-209 · API-DIA-01 y 02 · lo de la persona', () => {
  it('cada cambio es una versión nueva del día con la vigente que se vio; lo mismo no agrega nada; el reintento responde lo mismo; los rangos y las fechas', async () => {
    const ase = await prepararAsesorado(app, `dia-mio-${++contador}`, { a3: true });
    const yo = dia(ase.token);
    const vacio = await mio(ase);
    expect(vacio).toMatchObject({ days: [], sharing: { status: 'NOT_GIVEN', receivingProfessionals: 0 } });
    const hoy = vacio.today;
    const ayer = sumarDias(hoy, -1);

    // La primera versión de hoy: solo los pasos. El reintento con la misma clave responde lo mismo y no agrega otra.
    const clave = claveDeIdempotencia();
    const v1 = DiaDelRegistroGuardadoResponseSchema.parse((await yo.guardar(hoy, { expectedVersion: null, ...VACIO, steps: 8432 }, clave).expect(200)).body).data;
    expect(v1).toMatchObject({ date: hoy, version: 'v1', steps: 8432, weightKg: null, sleepHours: null, provenance: 'SELF_REPORTED' });
    expect((await yo.guardar(hoy, { expectedVersion: null, ...VACIO, steps: 8432 }, clave).expect(200)).body.data).toEqual(v1);
    // Guardar lo mismo que está no agrega una versión.
    expect((await yo.guardar(hoy, { expectedVersion: 'v1', ...VACIO, steps: 8432 }).expect(200)).body.data.version).toBe('v1');
    // Sumar el peso y el sueño, con lo que se vio: la versión 2 conserva los pasos.
    const v2 = (await yo.guardar(hoy, { expectedVersion: 'v1', steps: 8432, weightKg: 72.45, sleepHours: 7.5 }).expect(200)).body.data;
    expect(v2).toMatchObject({ version: 'v2', steps: 8432, weightKg: 72.45, sleepHours: 7.5 });
    // Lo que entró en el medio no se pisa: la versión vieja o «no había», 409.
    expect((await yo.guardar(hoy, { expectedVersion: 'v1', steps: 9000, weightKg: 72.45, sleepHours: 7.5 }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
    await yo.guardar(hoy, { expectedVersion: null, steps: 9000, weightKg: null, sleepHours: null }).expect(409);
    // Quitar un dato es una versión nueva con null.
    expect((await yo.guardar(hoy, { expectedVersion: 'v2', steps: 8432, weightKg: null, sleepHours: 7.5 }).expect(200)).body.data).toMatchObject({ version: 'v3', weightKg: null });
    expect(await prisma.registroDiario.count({ where: { asesoradoId: ase.id } })).toBe(3);

    // Ayer, solo el sueño (de cero horas también es un dato).
    await yo.guardar(ayer, { expectedVersion: null, ...VACIO, sleepHours: 0 }).expect(200);
    const leido = await mio(ase);
    expect(leido.days.map((d) => [d.date, d.version, d.steps, d.weightKg, d.sleepHours])).toEqual([
      [hoy, 'v3', 8432, null, 7.5],
      [ayer, 'v1', null, null, 0],
    ]);

    // Los rangos: fuera de ellos, 400 con el campo; un campo de más, UNKNOWN_FIELD.
    for (const cuerpo of [
      { ...VACIO, steps: 100_001 },
      { ...VACIO, steps: 10.5 },
      { ...VACIO, weightKg: 19.99 },
      { ...VACIO, weightKg: 72.456 },
      { ...VACIO, sleepHours: 7.3 },
      { ...VACIO, sleepHours: 24.25 },
    ]) {
      expect((await yo.guardar(sumarDias(hoy, -2), { expectedVersion: null, ...cuerpo }).expect(400)).body.error.code).toBe('INVALID_REQUEST');
    }
    expect((await yo.guardar(sumarDias(hoy, -2), { expectedVersion: null, ...VACIO, steps: 1, mood: 'bien' }).expect(400)).body.error.code).toBe('UNKNOWN_FIELD');
    // La primera versión de un día declara algo.
    expect(issues(await yo.guardar(sumarDias(hoy, -2), { expectedVersion: null, ...VACIO }).expect(400))).toEqual(['DAILY_LOG_EMPTY']);
    // El futuro no; hasta 30 días atrás, sí; 31, no. Una fecha que no existe, tampoco.
    expect(issues(await yo.guardar(sumarDias(hoy, 1), { expectedVersion: null, ...VACIO, steps: 1 }).expect(400))).toEqual(['DATE_OUT_OF_RANGE']);
    expect(issues(await yo.guardar(sumarDias(hoy, -31), { expectedVersion: null, ...VACIO, steps: 1 }).expect(400))).toEqual(['DATE_OUT_OF_RANGE']);
    await yo.guardar(sumarDias(hoy, -30), { expectedVersion: null, ...VACIO, weightKg: 20 }).expect(200);
    expect(issues(await yo.guardar('2026-02-31', { expectedVersion: null, ...VACIO, steps: 1 }).expect(400))).toEqual(['INVALID_DATE']);
    // Un parámetro de más en la lectura, 400.
    await conSesion(app, ase.token).get('/api/v1/me/daily-log?days=30').expect(400);
    // El día de hace 30 no está en los 14 de la lectura.
    expect((await mio(ase)).days).toHaveLength(2);
  });

  it('sin el A3, ni se lee ni se escribe (403); sin sesión, 401', async () => {
    const sinA3 = await prepararAsesorado(app, `dia-sin-a3-${++contador}`);
    const yo = dia(sinA3.token);
    expect((await yo.mio().expect(403)).body.error.code).toBe('ACTION_FORBIDDEN');
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    await yo.guardar(hoy, { expectedVersion: null, ...VACIO, steps: 100 }).expect(403);
    expect(await prisma.registroDiario.count({ where: { asesoradoId: sinA3.id } })).toBe(0);
    await conSesion(app, 'no-es-un-token').get('/api/v1/me/daily-log').expect(401);
  });
});

describe('DL-209 · API-DIA-03 · lo ve quien recibe los hábitos', () => {
  it('sin la autorización, 404; con ella, lo vigente de cada día con algún dato, sin la versión; fuera de la lista, en pausa o al retirarla, 404', async () => {
    const e = `dia-pro-${++contador}`;
    const ase = await prepararAsesorado(app, e, { a3: true });
    const nut = await prepararProfesional(app, `nut-${e}`, ['NUTRICION']);
    const ent = await prepararProfesional(app, `ent-${e}`, ['ENTRENAMIENTO']);
    const vNut = await vinculoCompleto(app, nut, ase, 'NUTRICION');
    await vinculoCompleto(app, ent, ase, 'ENTRENAMIENTO');
    const yo = dia(ase.token);
    const { today: hoy } = await mio(ase);
    const hace = (n: number) => sumarDias(hoy, -n);
    await yo.guardar(hace(2), { expectedVersion: null, steps: 6000, weightKg: 80.1, sleepHours: 6.75 }).expect(200);
    await yo.guardar(hace(2), { expectedVersion: 'v1', steps: 6100, weightKg: 80.1, sleepHours: 6.75 }).expect(200);
    await yo.guardar(hace(1), { expectedVersion: null, ...VACIO, steps: 4000 }).expect(200);
    // Un día que la persona vació del todo no se muestra.
    await yo.guardar(hoy, { expectedVersion: null, ...VACIO, weightKg: 79.9 }).expect(200);
    await yo.guardar(hoy, { expectedVersion: 'v1', ...VACIO }).expect(200);

    // Sin compartir sus hábitos: el 404 de lo inexistente, para los dos; y para un id que no existe.
    expect((await dia(nut.token).deLaPersona(ase.id, hace(13), hoy).expect(404)).body.error.code).toBe('RESOURCE_NOT_FOUND');
    await dia(ent.token).deLaPersona(ase.id, hace(13), hoy).expect(404);
    await dia(nut.token).deLaPersona(randomUUID(), hace(13), hoy).expect(404);
    await dia(nut.token).deLaPersona('no-es-un-id', hace(13), hoy).expect(404);

    // Comparte sus hábitos solo con la nutricionista.
    await conSesion(app, ase.token)
      .put('/api/v1/me/habits/sharing')
      .send({ expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, professionalIds: [nut.id], declinedProfessionalIds: [ent.id] })
      .expect(200);
    expect((await mio(ase)).sharing).toEqual({ status: 'ACTIVE', receivingProfessionals: 1 });
    const leer = async (desde: string, hasta: string) => RegistroDiarioDeLaPersonaResponseSchema.parse((await dia(nut.token).deLaPersona(ase.id, desde, hasta).expect(200)).body).data;
    // Revisión de #358 (DL-209 DIA-D6): ve desde que la persona le comparte sus hábitos, no un año para atrás. Hoy los
    // comparte: lo de hace 2 y hace 1 (cargado antes de compartir) no viene, y hoy la persona lo había vaciado.
    const recien = await leer(hace(13), hoy);
    expect(recien.period).toEqual({ start: hace(13), end: hoy, timeZone: 'America/Argentina/Buenos_Aires' });
    expect(recien.visibleFrom).toBe(hoy);
    expect(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(recien.sharedSince))).toBe(hoy);
    expect(recien.days).toEqual([]);
    // Después de compartir: hoy, con un dato, sí; un día anterior cargado ahora, tampoco (cuenta la fecha del día).
    await yo.guardar(hoy, { expectedVersion: 'v2', ...VACIO, steps: 7000, sleepHours: 7 }).expect(200);
    await yo.guardar(hace(3), { expectedVersion: null, ...VACIO, steps: 3000 }).expect(200);
    const visto = await leer(hace(13), hoy);
    expect(visto.days.map((d) => [d.date, d.steps, d.weightKg, d.sleepHours, d.provenance])).toEqual([[hoy, 7000, null, 7, 'SELF_REPORTED']]);
    expect(Object.keys(visto.days[0]!)).not.toContain('version');
    // Un período entero anterior a compartir: el período pedido y desde cuándo ve, sin días.
    const antes = await leer(hace(13), hace(1));
    expect(antes).toMatchObject({ sharedSince: recien.sharedSince, visibleFrom: hoy, period: { start: hace(13), end: hace(1) }, days: [] });
    // Lo de antes sigue en la base: es la persona la que lo tiene, no se borró nada.
    expect(await prisma.registroDiario.count({ where: { asesoradoId: ase.id, fecha: { lt: new Date(`${hoy}T00:00:00.000Z`) } } })).toBe(4);
    // Fuera de la lista: el mismo 404.
    await dia(ent.token).deLaPersona(ase.id, hace(13), hoy).expect(404);
    // El período: obligatorio, con fechas que existen y hasta 366 días.
    await dia(nut.token).deLaPersona(ase.id).expect(400);
    await dia(nut.token).deLaPersona(ase.id, hoy, hace(1)).expect(400);
    await dia(nut.token).deLaPersona(ase.id, hace(366), hoy).expect(400);
    await dia(nut.token).deLaPersona(ase.id, hace(365), hoy).expect(200);
    await conSesion(app, nut.token).get(`/api/v1/advisees/${ase.id}/daily-log?periodStart=${hace(3)}&periodEnd=${hoy}&extra=1`).expect(400);

    // En pausa, no lo ve; la persona no se entera de nada distinto.
    await pausar(app, ase.token, vNut.vinculoId, await versionDeVinculo(app, ase.token, vNut.vinculoId)).expect(200);
    await dia(nut.token).deLaPersona(ase.id, hace(13), hoy).expect(404);
  });

  it('retirar la autorización corta en el momento, para todos', async () => {
    const e = `dia-retiro-${++contador}`;
    const ase = await prepararAsesorado(app, e, { a3: true });
    const nut = await prepararProfesional(app, `nut-${e}`, ['NUTRICION']);
    await vinculoCompleto(app, nut, ase, 'NUTRICION');
    const { today: hoy } = await mio(ase);
    await dia(ase.token).guardar(hoy, { expectedVersion: null, ...VACIO, steps: 12000 }).expect(200);
    const s = conSesion(app, ase.token);
    await s.put('/api/v1/me/habits/sharing').send({ expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, professionalIds: [nut.id], declinedProfessionalIds: [] }).expect(200);
    expect((await dia(nut.token).deLaPersona(ase.id, hoy, hoy).expect(200)).body.data.days).toHaveLength(1);
    await s.post('/api/v1/me/habits/sharing/withdrawal').send({ expectedVersion: 'v1' }).expect(200);
    await dia(nut.token).deLaPersona(ase.id, hoy, hoy).expect(404);
    expect((await mio(ase)).sharing).toEqual({ status: 'WITHDRAWN', receivingProfessionals: 0 });
  });
});

describe('DL-225 · la nota del día para sus profesionales', () => {
  const NOTA = { 'X-BE-Capabilities': CAPACIDAD_NOTA_DEL_DIA };
  const conNota = (token: string) => {
    const s = conSesion(app, token);
    return {
      mio: async () => MiRegistroDiarioResponseSchema.parse((await s.get('/api/v1/me/daily-log').set(NOTA).expect(200)).body).data,
      guardar: (fecha: string, cuerpo: object) => s.put(`/api/v1/me/daily-log/${fecha}`).set(NOTA).send(cuerpo),
    };
  };

  it('guardar, corregir y borrar es una versión nueva cada vez; ausente no la toca (la APK anterior no la borra) y la APK anterior no la recibe', async () => {
    const ase = await prepararAsesorado(app, `dia-nota-${++contador}`, { a3: true });
    const yo = conNota(ase.token);
    const { today: hoy } = await yo.mio();

    // Un día con solo la nota es un día cargado. Llega limpia: sin blancos en los bordes ni renglones de más.
    const v1 = DiaDelRegistroGuardadoResponseSchema.parse((await yo.guardar(hoy, { expectedVersion: null, ...VACIO, note: '  Hoy me dolió la rodilla.\r\n\r\n\r\nNada más.  ' }).expect(200)).body).data;
    expect(v1).toMatchObject({ version: 'v1', steps: null, note: 'Hoy me dolió la rodilla.\n\nNada más.' });
    // Lo mismo, con otros blancos: no agrega una versión.
    expect((await yo.guardar(hoy, { expectedVersion: 'v1', ...VACIO, note: 'Hoy me dolió la rodilla.\n\nNada más.\n' }).expect(200)).body.data.version).toBe('v1');

    // La APK anterior (sin la capacidad y sin `note`) guarda los pasos: la nota sigue, y su respuesta no la trae.
    const vieja = dia(ase.token);
    const deLaVieja = (await vieja.guardar(hoy, { expectedVersion: 'v1', steps: 5000, weightKg: null, sleepHours: null }).expect(200)).body.data;
    expect(deLaVieja.version).toBe('v2');
    expect(Object.keys(deLaVieja)).not.toContain('note');
    expect(Object.keys((await vieja.mio().expect(200)).body.data.days[0])).not.toContain('note');
    expect((await yo.mio()).days[0]).toMatchObject({ version: 'v2', steps: 5000, note: 'Hoy me dolió la rodilla.\n\nNada más.' });

    // Corregirla la reemplaza; la anterior queda en su versión.
    expect((await yo.guardar(hoy, { expectedVersion: 'v2', steps: 5000, weightKg: null, sleepHours: null, note: 'Mejor la rodilla.' }).expect(200)).body.data).toMatchObject({ version: 'v3', steps: 5000, note: 'Mejor la rodilla.' });
    // Borrarla (null o solo blancos) deja null, nunca "".
    expect((await yo.guardar(hoy, { expectedVersion: 'v3', steps: 5000, weightKg: null, sleepHours: null, note: '   ' }).expect(200)).body.data).toMatchObject({ version: 'v4', note: null });
    await yo.guardar(hoy, { expectedVersion: 'v4', steps: 5000, weightKg: null, sleepHours: null, note: 'Otra.' }).expect(200);
    expect((await yo.guardar(hoy, { expectedVersion: 'v5', steps: 5000, weightKg: null, sleepHours: null, note: null }).expect(200)).body.data).toMatchObject({ version: 'v6', note: null });
    const versiones = await prisma.registroDiario.findMany({ where: { asesoradoId: ase.id }, orderBy: { version: 'asc' } });
    expect(versiones.map((v) => v.nota)).toEqual(['Hoy me dolió la rodilla.\n\nNada más.', 'Hoy me dolió la rodilla.\n\nNada más.', 'Mejor la rodilla.', null, 'Otra.', null]);

    // Hasta 500; más, 400. Una primera versión con la nota en blanco y nada más está vacía.
    const ayer = sumarDias(hoy, -1);
    await yo.guardar(ayer, { expectedVersion: null, ...VACIO, note: 'x'.repeat(500) }).expect(200);
    expect((await yo.guardar(sumarDias(hoy, -2), { expectedVersion: null, ...VACIO, note: 'x'.repeat(501) }).expect(400)).body.error.code).toBe('INVALID_REQUEST');
    expect(issues(await yo.guardar(sumarDias(hoy, -2), { expectedVersion: null, ...VACIO, note: ' \n ' }).expect(400))).toEqual(['DAILY_LOG_EMPTY']);
  });

  it('la ve el profesional que recibe los hábitos, con su fecha, también un día con solo la nota; el que no los recibe, 404', async () => {
    const e = `dia-nota-pro-${++contador}`;
    const ase = await prepararAsesorado(app, e, { a3: true });
    const nut = await prepararProfesional(app, `nut-${e}`, ['NUTRICION']);
    const ent = await prepararProfesional(app, `ent-${e}`, ['ENTRENAMIENTO']);
    await vinculoCompleto(app, nut, ase, 'NUTRICION');
    await vinculoCompleto(app, ent, ase, 'ENTRENAMIENTO');
    await conSesion(app, ase.token)
      .put('/api/v1/me/habits/sharing')
      .send({ expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, professionalIds: [nut.id], declinedProfessionalIds: [ent.id] })
      .expect(200);
    const yo = conNota(ase.token);
    const { today: hoy } = await yo.mio();
    await yo.guardar(hoy, { expectedVersion: null, ...VACIO, note: 'Esta semana viajo: como afuera.' }).expect(200);

    const visto = RegistroDiarioDeLaPersonaResponseSchema.parse((await dia(nut.token).deLaPersona(ase.id, hoy, hoy).expect(200)).body).data;
    expect(visto.days.map((d) => [d.date, d.steps, d.note])).toEqual([[hoy, null, 'Esta semana viajo: como afuera.']]);
    // Quien no recibe los hábitos no la ve: el mismo 404 de lo inexistente, sin pistas de que hay una nota.
    const rechazo = await dia(ent.token).deLaPersona(ase.id, hoy, hoy).expect(404);
    expect(JSON.stringify(rechazo.body)).not.toContain('viajo');
    // Borrada, el día queda vacío y ya no viene.
    await yo.guardar(hoy, { expectedVersion: 'v1', ...VACIO, note: null }).expect(200);
    expect((await dia(nut.token).deLaPersona(ase.id, hoy, hoy).expect(200)).body.data.days).toEqual([]);
  });
});

describe('DL-209 · la base (migración 20261202120000)', () => {
  it('solo se agrega (UPDATE, DELETE y TRUNCATE), las versiones van de a una, los rangos y la fecha que no es futura', async () => {
    const ase = await prepararAsesorado(app, `dia-base-${++contador}`, { a3: true });
    const { today: hoy } = await mio(ase);
    const v1 = (await dia(ase.token).guardar(hoy, { expectedVersion: null, ...VACIO, steps: 5000 }).expect(200)).body.data;
    expect(v1.version).toBe('v1');
    const fila = await prisma.registroDiario.findFirstOrThrow({ where: { asesoradoId: ase.id } });
    await expect(prisma.$executeRawUnsafe(`UPDATE registro_diario SET pasos = 1 WHERE id = '${fila.id}'`)).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe(`DELETE FROM registro_diario WHERE id = '${fila.id}'`)).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe('TRUNCATE registro_diario CASCADE')).rejects.toThrow(/append-only/);
    const insertar = (fecha: string, version: number, extra: string) =>
      prisma.$executeRawUnsafe(
        `INSERT INTO registro_diario (asesorado_id, fecha, version, pasos, peso_kg, horas_de_sueno, procedencia, momento_de_ocurrencia) VALUES ('${ase.id}', '${fecha}', ${version}, ${extra}, '{}'::jsonb, clock_timestamp())`,
      );
    // Saltear una versión, o repetir la primera.
    await expect(insertar(hoy, 3, '1, NULL, NULL')).rejects.toThrow(/sigue a la última/);
    await expect(insertar(hoy, 1, '1, NULL, NULL')).rejects.toThrow();
    // Los rangos y la primera vacía.
    await expect(insertar(sumarDias(hoy, -3), 1, '100001, NULL, NULL')).rejects.toThrow(/registro_diario_pasos_en_rango/);
    await expect(insertar(sumarDias(hoy, -3), 1, 'NULL, 401, NULL')).rejects.toThrow(/registro_diario_peso_en_rango/);
    await expect(insertar(sumarDias(hoy, -3), 1, 'NULL, NULL, 7.3')).rejects.toThrow(/registro_diario_sueno_en_cuartos/);
    await expect(insertar(sumarDias(hoy, -3), 1, 'NULL, NULL, NULL')).rejects.toThrow(/registro_diario_la_primera_declara_algo/);
    // La fecha de mañana, con la hora de la base de hoy.
    await expect(insertar(sumarDias(hoy, 2), 1, '1, NULL, NULL')).rejects.toThrow(/registro_diario_no_en_el_futuro/);
    expect(await prisma.registroDiario.count({ where: { asesoradoId: ase.id } })).toBe(1);
  });

  it('DL-225 (migración 20261204120000): la nota nunca vacía ni en blanco, hasta 500, y una primera versión con solo la nota vale', async () => {
    const ase = await prepararAsesorado(app, `dia-base-nota-${++contador}`, { a3: true });
    const { today: hoy } = await mio(ase);
    const conNota = (fecha: string, nota: string) =>
      prisma.$executeRaw`INSERT INTO registro_diario (asesorado_id, fecha, version, nota, procedencia, momento_de_ocurrencia) VALUES (${ase.id}::uuid, ${fecha}::date, 1, ${nota}, '{}'::jsonb, clock_timestamp())`;
    await expect(conNota(hoy, '')).rejects.toThrow(/registro_diario_nota_con_texto/);
    await expect(conNota(hoy, ' \n\t ')).rejects.toThrow(/registro_diario_nota_con_texto/);
    await expect(conNota(hoy, 'x'.repeat(501))).rejects.toThrow(/registro_diario_nota_con_texto/);
    await conNota(hoy, 'x'.repeat(500));
    expect(await prisma.registroDiario.count({ where: { asesoradoId: ase.id } })).toBe(1);
  });
});
