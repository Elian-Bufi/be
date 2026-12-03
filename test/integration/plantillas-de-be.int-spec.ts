/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3) · las Plantillas de BE por la API real contra PostgreSQL: TEST-ET3-API-01 a 05.
 *
 * - **La semilla** (API-TPB-01): las cuatro, con cada ejercicio en el catálogo base de este entorno y marcadas como
 *   propuesta; solo para un profesional de Entrenamiento.
 * - **Aplicarla a una persona** (API-TPB-02): el borrador con su planificación y las cargas en % RM resueltas con el 1RM de
 *   esa persona (con su base y sus aproximaciones); sin 1RM, la carga queda para completar y se dice.
 * - **La autorización:** lo ajeno, el 404 de lo inexistente; otra versión, 409; una clave que no existe, 404.
 * - **Administración** (API-TPB-03 y 04): la historia, retirar y volver a ofrecer, y la base que no deja reescribir nada.
 * Las cuentas las prueba el dominio (`packages/domain/src/plantillas-de-be.test.ts`).
 */
import type { INestApplication } from '@nestjs/common';
import {
  BusquedaDeEjerciciosResponseSchema,
  CAPACIDAD_TIPOS_DE_SERIE,
  HEADER_DE_CAPACIDADES,
  ListaDePlantillasDeBeParaAdministrarResponseSchema,
  ListaDePlantillasDeBeResponseSchema,
  nombreDePlantillaComparable,
  PlanConObjetivosResponseSchema,
  PlanDesdePlantillaDeBeResponseSchema,
  PlantillaDeBeParaAdministrarResponseSchema,
  PLANTILLAS_DE_BE,
  valorDeCapacidades,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { fechaLocalEn, ZONA_POR_DEFECTO } from '../../apps/api/src/nutricion/zona';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { adm, administradorListo } from './soporte-administracion';
import { circuitoListoParaPlanificarEntrenamiento } from './soporte-entrenamiento';

const prisma = new PrismaClient();
let app: INestApplication;
let contador = 0;
const etiqueta = (nombre: string): string => `et3-${nombre}-${++contador}-${randomUUID().slice(0, 4)}`;

beforeAll(async () => {
  app = await appDePrueba();
}, 120_000);
afterAll(async () => {
  await app?.close();
  await prisma.$disconnect();
});

const hoy = (): string => fechaLocalEn(new Date(), ZONA_POR_DEFECTO);
const CUERPO_COMPLETO = PLANTILLAS_DE_BE.find((p) => p.clave === 'BE-CUERPO-COMPLETO')!;
const SEMILLA = new Set(PLANTILLAS_DE_BE.map((p) => p.clave));

async function lista(token: string) {
  return ListaDePlantillasDeBeResponseSchema.parse((await conSesion(app, token).get('/api/v1/training/be-templates').expect(200)).body).data;
}

describe('DL-199 · las Plantillas de BE', () => {
  it('TEST-ET3-API-01: la semilla, con cada ejercicio en el catálogo base y marcada como propuesta; solo para Entrenamiento', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('lista'));
    const data = await lista(c.pro.token);
    // DL-212: las de la semilla, en su orden (otras pruebas pueden sumar las suyas, que se retiran al terminar).
    const semilla = data.filter((p) => SEMILLA.has(p.key));
    expect(semilla.map((p) => p.key)).toEqual(PLANTILLAS_DE_BE.map((p) => p.clave));
    for (const p of semilla) {
      expect(p.validation).toBe('PROPOSAL');
      expect(p.state).toBe('PUBLISHED');
      expect(p.phases.length).toBeGreaterThanOrEqual(2);
      for (const f of p.phases) for (const s of f.sessions) for (const e of s.exercises) expect(e.exerciseId).not.toBeNull();
    }
    // La persona no es profesional de Entrenamiento.
    await conSesion(app, c.ase.token).get('/api/v1/training/be-templates').expect(403);
    await conSesion(app, c.pro.token).get('/api/v1/training/be-templates?x=1').expect(400);
  });

  it('TEST-ET3-API-02: aplicada a una persona, las cargas en % RM salen de su 1RM; sin 1RM quedan para completar', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('aplicar'));
    const pro = conSesion(app, c.pro.token);
    const plantilla = (await lista(c.pro.token)).find((p) => p.key === CUERPO_COMPLETO.clave)!;
    const sentadilla = plantilla.phases[0]!.sessions[0]!.exercises[0]!;
    expect(sentadilla.name).toBe('Sentadilla trasera con barra');
    // El 1RM declarado de la sentadilla: 100 kg.
    await pro
      .post(`/api/v1/advisees/${c.ase.id}/training/one-rep-max`)
      .set('Idempotency-Key', claveDeIdempotencia())
      .send({ origin: 'DECLARED', exerciseId: sentadilla.exerciseId, localDate: hoy(), value: { value: 100, unit: 'kg' }, note: null })
      .expect(201);
    const pedido = { objectiveVersionId: c.objectiveVersionId, templateKey: CUERPO_COMPLETO.clave, templateVersion: CUERPO_COMPLETO.version };
    const r = PlanDesdePlantillaDeBeResponseSchema.parse(
      (await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(201)).body,
    );
    expect(r.data.state).toBe('DRAFT');
    expect(r.beTemplate.unavailableExercises).toEqual([]);
    const deLaSentadilla = r.beTemplate.loads.filter((l) => l.exerciseName === 'Sentadilla trasera con barra');
    expect(deLaSentadilla[0]).toMatchObject({ status: 'RESOLVED', oneRepMaxShare: 65, load: { value: 65, unit: 'kg' }, basis: '65 % de 100 kg = 65 kg' });
    expect(deLaSentadilla[1]).toMatchObject({ status: 'RESOLVED', oneRepMaxShare: 77, load: { value: 77.5, unit: 'kg' } });
    expect(r.beTemplate.loads.filter((l) => l.exerciseName === 'Press de banca plano con barra').every((l) => l.status === 'WITHOUT_ONE_REP_MAX')).toBe(true);

    // Como el website: sin declarar training-set-kinds-1, la API saca `setKind` en el borde (lo de la APK 0.32).
    const detalle = PlanConObjetivosResponseSchema.parse(
      (await pro.get(`/api/v1/training/plans/${r.data.planId}/detail`).set(HEADER_DE_CAPACIDADES, valorDeCapacidades([CAPACIDAD_TIPOS_DE_SERIE])).expect(200)).body,
    ).data;
    expect(detalle.planning).toMatchObject({ weeks: 8, intensity: 'PERCENT_RM' });
    expect(detalle.planning?.phases.map((f) => f.weeks)).toEqual([4, 4]);
    expect(detalle.planning?.progressions?.length).toBe(2);
    expect(detalle.blocks.map((b) => b.label)).toEqual(['Base', 'Fuerza']);
    const [primera, banca] = detalle.blocks[0]!.sessions[0]!.prescriptions;
    // El identificador de la respuesta es el del plan nuevo.
    expect(deLaSentadilla[0]!.prescriptionId).toBe(primera!.prescriptionId);
    expect(primera!.suggestedLoad).toEqual({ value: 65, unit: 'kg' });
    expect(primera!.intensity).toMatchObject({ criterion: 'PERCENT_RM', target: { value: 65 } });
    expect(primera!.intensity?.target.reference?.description).toMatch(/^1RM 100 kg/);
    expect(primera!.sets.filter((s) => s.setKind === 'WARM_UP')).toHaveLength(3);
    expect(banca!.suggestedLoad).toBeNull();
    expect(banca!.sets.some((s) => s.setKind === 'WARM_UP')).toBe(false);
    // Un solo borrador por plan: aplicarla otra vez es 409.
    await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(409);
  });

  it('TEST-ET3-API-03: lo ajeno es el 404 de lo inexistente; otra versión, 409; una clave que no existe, 404', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('ajeno'));
    const otro = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('otro'));
    const ruta = `/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`;
    const pedido = { objectiveVersionId: c.objectiveVersionId, templateKey: CUERPO_COMPLETO.clave, templateVersion: CUERPO_COMPLETO.version };
    const ajena = await conSesion(app, otro.pro.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(404);
    const inexistente = await conSesion(app, otro.pro.token).post(`/api/v1/advisees/${randomUUID()}/training/plans/from-be-template`).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(404);
    // El mismo 404: ni el código ni el mensaje dicen que la persona existe.
    expect({ code: ajena.body.error.code, message: ajena.body.error.message }).toEqual({ code: inexistente.body.error.code, message: inexistente.body.error.message });
    const pro = conSesion(app, c.pro.token);
    const version = await pro.post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ ...pedido, templateVersion: 99 }).expect(409);
    expect(version.body.error.details).toMatchObject({ currentVersion: CUERPO_COMPLETO.version });
    await pro.post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ ...pedido, templateKey: 'BE-NO-EXISTE' }).expect(404);
    await pro.post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send({ ...pedido, templateKey: 'otra' }).expect(400);
    // Sin Idempotency-Key (`conSesion` la pone siempre: el pedido va a mano).
    await request(app.getHttpServer()).post(ruta).set('Authorization', `Bearer ${c.pro.token}`).send(pedido).expect(400);
    // La persona tampoco la aplica sobre sí misma.
    await conSesion(app, c.ase.token).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect((x) => expect([403, 404]).toContain(x.status));
  });

  it('TEST-ET3-API-04: Administración la retira y la vuelve a ofrecer, con su historia; retirada no se lista ni se aplica', async () => {
    const administradora = await administradorListo(app, prisma, `tpb-${randomUUID().slice(0, 6)}`);
    const a = adm(app, administradora.token);
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('admin'));
    const clave = 'BE-POR-GRUPO-MUSCULAR';
    const decidir = (cuerpo: Record<string, unknown>) => a.post(`/admin/training-templates/${clave}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo);
    const todas = ListaDePlantillasDeBeParaAdministrarResponseSchema.parse((await a.post('/admin/training-templates/query').send({}).expect(200)).body).data;
    expect(todas.filter((p) => SEMILLA.has(p.key))).toHaveLength(PLANTILLAS_DE_BE.length);
    try {
      const retirada = (await decidir({ decision: 'WITHDRAW', reason: 'Falta validarla con Dirección' }).expect(200)).body.data;
      expect(retirada).toMatchObject({ key: clave, state: 'WITHDRAWN' });
      expect(retirada.history[0]).toMatchObject({ state: 'WITHDRAWN', reason: 'Falta validarla con Dirección', administratorName: expect.any(String) });
      expect((await lista(c.pro.token)).map((p) => p.key)).not.toContain(clave);
      const v = PLANTILLAS_DE_BE.find((p) => p.clave === clave)!.version;
      await conSesion(app, c.pro.token)
        .post(`/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`)
        .set('Idempotency-Key', claveDeIdempotencia())
        .send({ objectiveVersionId: c.objectiveVersionId, templateKey: clave, templateVersion: v })
        .expect(422);
      await decidir({ decision: 'WITHDRAW' }).expect(422);
      await decidir({ decision: 'PUBLISH', reason: 'no va' }).expect(422);
    } finally {
      await decidir({ decision: 'PUBLISH' });
    }
    expect((await lista(c.pro.token)).map((p) => p.key)).toContain(clave);
    const despues = ListaDePlantillasDeBeParaAdministrarResponseSchema.parse((await a.post('/admin/training-templates/query').send({}).expect(200)).body).data.find((p) => p.key === clave)!;
    expect(despues.history.slice(0, 2).map((h) => h.state)).toEqual(['PUBLISHED', 'WITHDRAWN']);
    await a.post('/admin/training-templates/BE-NO-EXISTE/decisions').set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW' }).expect(404);
    // Un profesional no entra a Administración.
    await adm(app, c.pro.token).post('/admin/training-templates/query').send({}).expect((x) => expect([401, 403]).toContain(x.status));
  });

  it('TEST-ET3-API-06 (ET3-27): la búsqueda con la clasificación dice quién cargó cada ejercicio; sin pedirla, la forma de siempre', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('cargado'));
    const s = conSesion(app, c.pro.token);
    await s
      .post('/api/v1/training/exercises')
      .send({ name: 'Remo propio de la tanda 3', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } })
      .expect(201);
    const sin = (await s.post('/api/v1/training/exercises/search').send({ q: 'press de banca plano con barra', limit: 5 }).expect(200)).body.data;
    expect(Object.hasOwn(sin[0], 'loadedByProfessional')).toBe(false);
    const deBe = BusquedaDeEjerciciosResponseSchema.parse((await s.post('/api/v1/training/exercises/search').send({ q: 'press de banca plano con barra', limit: 5, withClassification: true }).expect(200)).body).data;
    expect(deBe[0]).toMatchObject({ name: 'Press de banca plano con barra', loadedByProfessional: false });
    const propio = BusquedaDeEjerciciosResponseSchema.parse((await s.post('/api/v1/training/exercises/search').send({ q: 'remo propio de la tanda 3', limit: 5, withClassification: true }).expect(200)).body).data;
    expect(propio[0]).toMatchObject({ name: 'Remo propio de la tanda 3', loadedByProfessional: true });
  });

  it('TEST-ET3-API-05: la base no deja reescribir ni borrar lo decidido, ni que lo decida quien no administra', async () => {
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('base'));
    await expect(
      prisma.decisionSobrePlantillaDeBe.create({ data: { clave: 'BE-CUERPO-COMPLETO', estado: 'RETIRADA', administradorId: c.pro.id, procedencia: { prueba: true } } }),
    ).rejects.toThrow(/administrador con su rol vigente/);
    const fila = await prisma.decisionSobrePlantillaDeBe.findFirst();
    if (fila) {
      await expect(prisma.decisionSobrePlantillaDeBe.update({ where: { id: fila.id }, data: { motivo: 'otro' } })).rejects.toThrow(/append-only/);
      await expect(prisma.decisionSobrePlantillaDeBe.delete({ where: { id: fila.id } })).rejects.toThrow(/append-only/);
    }
  });
});

// ─── DL-212 · las Plantillas de BE en la base, con su alta y sus versiones ─────────────────────────────

/** El contenido de una plantilla chica: una fase, una sesión, y los ejercicios que se pidan. */
const contenido = (nombre: string, ejercicios: Record<string, unknown>[]) => ({
  name: nombre,
  description: 'Una plantilla de la prueba.',
  split: 'FULL_BODY',
  daysPerWeek: 2,
  suggestedDays: 'lun · jue',
  intensity: 'PERCENT_RM',
  phases: [{ name: 'Base', purpose: 'Probar el ABM.', weeks: 3, progression: { model: 'LINEAR', loadStep: 2.5, repStep: null, repRange: null, waves: null, deload: null }, sessions: [{ label: 'A', exercises: ejercicios }] }],
});
const sentadillaDeWger = { wger: '615', name: 'Sentadilla trasera con barra', sets: 3, repetitions: 8, oneRepMaxShare: 70, restSeconds: 120, warmUpSets: 2 };

describe('DL-212 · las Plantillas de BE en la base', () => {
  it('TEST-TPB-ABM-01: la siembra es la de PLANTILLAS_DE_BE, sin administrador; la base no deja reescribir, borrar ni saltear versiones', async () => {
    const versiones = await prisma.versionDePlantillaDeBe.findMany({ where: { clave: { in: [...SEMILLA] }, numero: 1 } });
    expect(versiones).toHaveLength(PLANTILLAS_DE_BE.length);
    for (const p of PLANTILLAS_DE_BE) {
      const v = versiones.find((x) => x.clave === p.clave)!;
      expect(v.administradorId).toBeNull();
      expect({ clave: v.clave, version: v.numero, nombre: v.nombre, ...(v.contenido as object) }).toEqual(JSON.parse(JSON.stringify(p)));
      expect(v.nombreNormalizado).toBe(nombreDePlantillaComparable(p.nombre));
    }
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('base-211'));
    // Quien no administra no escribe; nadie saltea un número; nada se reescribe ni se borra.
    await expect(prisma.plantillaDeBeGuardada.create({ data: { clave: 'BE-SIN-ADMINISTRADOR', administradorId: null, procedencia: { prueba: true } } })).rejects.toThrow(/rol vigente/);
    await expect(prisma.plantillaDeBeGuardada.create({ data: { clave: 'BE-DE-UN-PROFESIONAL', administradorId: c.pro.id, procedencia: { prueba: true } } })).rejects.toThrow(/rol vigente/);
    const administradora = await administradorListo(app, prisma, `tpb211-${randomUUID().slice(0, 6)}`);
    const v1 = versiones[0]!;
    await expect(
      prisma.versionDePlantillaDeBe.create({ data: { clave: v1.clave, numero: 9, nombre: v1.nombre, nombreNormalizado: v1.nombreNormalizado, contenido: v1.contenido as object, administradorId: administradora.id, procedencia: { prueba: true } } }),
    ).rejects.toThrow(/sigue a la anterior/);
    await expect(prisma.versionDePlantillaDeBe.update({ where: { id: v1.id }, data: { nombre: 'Reescrita' } })).rejects.toThrow(/append-only/);
    await expect(prisma.versionDePlantillaDeBe.delete({ where: { id: v1.id } })).rejects.toThrow(/append-only/);
    await expect(prisma.plantillaDeBeGuardada.delete({ where: { clave: v1.clave } })).rejects.toThrow(/append-only/);
  });

  it('TEST-TPB-ABM-02: el alta con un ejercicio de Administración, el nombre repetido, la versión nueva y lo que ya salió de ella', async () => {
    const administradora = await administradorListo(app, prisma, `tpb211-${randomUUID().slice(0, 6)}`);
    const a = adm(app, administradora.token);
    const c = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('abm-211'));
    const pro = conSesion(app, c.pro.token);
    // Un ejercicio que dio de alta Administración (no está en wger): entra por su identidad.
    const propio = (await a.post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: `Sentadilla en cajón ${randomUUID().slice(0, 6)}` }).expect(201)).body.data as { exerciseId: string; version: string; name: string };
    const delCatalogo = { exerciseId: propio.exerciseId, name: propio.name, sets: 3, repetitions: { min: 10, max: 12 }, oneRepMaxShare: null, restSeconds: 90 };
    const nombre = `Fuerza de la prueba ${randomUUID().slice(0, 6)}`;
    const alta = await a.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(nombre, [sentadillaDeWger, delCatalogo]) }).expect(201);
    const creada = PlantillaDeBeParaAdministrarResponseSchema.parse(alta.body).data;
    /** El plan que sale de la versión 1 (para mirarlo después de retirar la plantilla). */
    let planId = '';
    try {
      expect(creada).toMatchObject({ name: nombre, version: 1, state: 'PUBLISHED', validation: 'VALIDATED', weeks: 3 });
      expect(creada.key).toMatch(/^BE-FUERZA-DE-LA-PRUEBA-/);
      expect(creada.versions).toEqual([expect.objectContaining({ version: 1, author: 'ADMINISTRATION', administratorName: expect.any(String) })]);
      expect(creada.phases[0]!.sessions[0]!.exercises.map((e) => e.exerciseId)).toEqual([expect.any(String), propio.exerciseId]);
      // El nombre, con otras mayúsculas y tildes, ya lo tiene una ofrecida: 422 con la ruta.
      const repetido = await a.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(nombre.toUpperCase(), [sentadillaDeWger]) }).expect(422);
      expect(repetido.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'content.name' }]);
      // Las reglas del dominio y la estructura, con su ruta.
      const malas = await a
        .post('/admin/training-templates')
        .set('Idempotency-Key', claveDeIdempotencia())
        .send({ content: contenido(`${nombre} B`, [{ ...sentadillaDeWger, repetitions: { min: 12, max: 8 } }]) })
        .expect(422);
      expect(malas.body.error.details.issues).toEqual([{ code: 'REPETITION_RANGE_INVALID', path: 'content.phases[0].sessions[0].exercises[0].repetitions.max' }]);
      // El profesional la ve, validada, y la aplica: el ejercicio de Administración entra al plan.
      const deLaLista = (await lista(c.pro.token)).find((p) => p.key === creada.key)!;
      expect(deLaLista).toMatchObject({ version: 1, validation: 'VALIDATED' });
      const aplicada = PlanDesdePlantillaDeBeResponseSchema.parse(
        (await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`).send({ objectiveVersionId: c.objectiveVersionId, templateKey: creada.key, templateVersion: 1 }).expect(201)).body,
      );
      expect(aplicada.beTemplate.unavailableExercises).toEqual([]);
      planId = aplicada.data.planId;
      const prescripciones = aplicada.data.blocks[0]!.sessions[0]!.prescriptions;
      expect(prescripciones).toHaveLength(2);
      const versionDelPropio = (await prisma.versionDeEjercicio.findFirstOrThrow({ where: { ejercicioId: propio.exerciseId } })).id;
      expect(prescripciones[1]!.exerciseVersionId).toBe(versionDelPropio);
      // Lo mismo no agrega nada; la versión vieja da 409.
      const igual = PlantillaDeBeParaAdministrarResponseSchema.parse((await a.post(`/admin/training-templates/${creada.key}/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, content: creada.content }).expect(200)).body).data;
      expect(igual.version).toBe(1);
      const v2 = PlantillaDeBeParaAdministrarResponseSchema.parse(
        (await a.post(`/admin/training-templates/${creada.key}/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, content: contenido(nombre, [sentadillaDeWger]) }).expect(200)).body,
      ).data;
      expect(v2.version).toBe(2);
      expect(v2.versions.map((v) => v.version)).toEqual([2, 1]);
      expect((await a.post(`/admin/training-templates/${creada.key}/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 1, content: creada.content }).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
      // Quien tenía abierta la versión 1 la vuelve a leer al aplicarla (409); el plan que ya salió de ella no cambió.
      const otra = await circuitoListoParaPlanificarEntrenamiento(app, etiqueta('abm-211-b'));
      await conSesion(app, otra.pro.token)
        .post(`/api/v1/advisees/${otra.ase.id}/training/plans/from-be-template`)
        .send({ objectiveVersionId: otra.objectiveVersionId, templateKey: creada.key, templateVersion: 1 })
        .expect(409);
      const detalle = PlanConObjetivosResponseSchema.parse((await pro.get(`/api/v1/training/plans/${aplicada.data.planId}/detail`).expect(200)).body).data;
      expect(detalle.blocks[0]!.sessions[0]!.prescriptions).toHaveLength(2);
      // Dado de baja el ejercicio, una versión que lo use es 422 con su lugar, y la lista lo marca como que no está.
      await a.post(`/admin/exercises/${propio.exerciseId}/availability`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: propio.version, decision: 'RETIRE' }).expect(200);
      const noEsta = await a.post(`/admin/training-templates/${creada.key}/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 2, content: contenido(nombre, [delCatalogo]) }).expect(422);
      expect(noEsta.body.error.details.issues).toEqual([{ code: 'EXERCISE_NOT_AVAILABLE', path: 'content.phases[0].sessions[0].exercises[0].exerciseId' }]);
      // Lo que ya lo usa lo sigue mostrando: el plan que salió de la versión 1 conserva el ejercicio dado de baja, en su versión.
      const despuesDeLaBaja = PlanConObjetivosResponseSchema.parse((await pro.get(`/api/v1/training/plans/${aplicada.data.planId}/detail`).expect(200)).body).data;
      expect(despuesDeLaBaja.blocks[0]!.sessions[0]!.prescriptions.map((x) => x.exerciseVersionId)).toEqual(prescripciones.map((x) => x.exerciseVersionId));
      // Renombrarla con el nombre de otra ofrecida (otras mayúsculas): 422 con la ruta, y no se escribe ninguna versión.
      const vecina = PlantillaDeBeParaAdministrarResponseSchema.parse(
        (await a.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(`Vecina ${randomUUID().slice(0, 6)}`, [sentadillaDeWger]) }).expect(201)).body,
      ).data;
      try {
        const renombre = await a.post(`/admin/training-templates/${creada.key}/versions`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 2, content: contenido(vecina.name.toUpperCase(), [sentadillaDeWger]) }).expect(422);
        expect(renombre.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'content.name' }]);
        expect(await prisma.versionDePlantillaDeBe.count({ where: { clave: creada.key } })).toBe(2);
      } finally {
        await a.post(`/admin/training-templates/${vecina.key}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW' }).expect(200);
      }
      // La búsqueda y el filtro de Administración.
      const buscar = async (cuerpo: Record<string, unknown>) => ListaDePlantillasDeBeParaAdministrarResponseSchema.parse((await a.post('/admin/training-templates/query').send(cuerpo).expect(200)).body).data.map((p) => p.key);
      expect(await buscar({ q: nombre.toLowerCase(), state: 'PUBLISHED' })).toEqual([creada.key]);
      expect(await buscar({ q: nombre, state: 'WITHDRAWN' })).toEqual([]);
    } finally {
      await a.post(`/admin/training-templates/${creada.key}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW' }).expect(200);
    }
    // Retirada: el profesional ya no la ve ni la aplica, pero el plan que salió de ella sigue igual (no se borró nada).
    expect((await lista(c.pro.token)).some((p) => p.key === creada.key)).toBe(false);
    await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`).send({ objectiveVersionId: c.objectiveVersionId, templateKey: creada.key, templateVersion: 2 }).expect(422);
    expect(PlanConObjetivosResponseSchema.parse((await pro.get(`/api/v1/training/plans/${planId}/detail`).expect(200)).body).data.blocks[0]!.sessions[0]!.prescriptions).toHaveLength(2);
    expect(await prisma.versionDePlantillaDeBe.count({ where: { clave: creada.key } })).toBe(2);
    // Retirada, su nombre queda libre; volver a ofrecerla con el nombre tomado por otra es 422.
    const tocaya = PlantillaDeBeParaAdministrarResponseSchema.parse((await a.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(nombre, [sentadillaDeWger]) }).expect(201)).body).data;
    try {
      expect(tocaya.key).not.toBe(creada.key);
      const choque = await a.post(`/admin/training-templates/${creada.key}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'PUBLISH' }).expect(422);
      expect(choque.body.error.details.issues).toEqual([{ code: 'NAME_ALREADY_IN_CATALOG', path: 'content.name' }]);
    } finally {
      await a.post(`/admin/training-templates/${tocaya.key}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW' }).expect(200);
    }
    // Sin el segundo factor, o un profesional: nada de esto.
    await adm(app, c.pro.token).post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(`${nombre} C`, [sentadillaDeWger]) }).expect((x) => expect([401, 403]).toContain(x.status));
  });

  it('TEST-TPB-ABM-03: dos altas a la vez con el mismo nombre: pasa una', async () => {
    const administradora = await administradorListo(app, prisma, `tpb211-${randomUUID().slice(0, 6)}`);
    const a = adm(app, administradora.token);
    const nombre = `Simultánea ${randomUUID().slice(0, 6)}`;
    const r = await Promise.all([0, 1].map(() => a.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(nombre, [sentadillaDeWger]) })));
    expect(r.map((x) => x.status).sort()).toEqual([201, 422]);
    const creada = r.find((x) => x.status === 201)!.body.data as { key: string };
    await a.post(`/admin/training-templates/${creada.key}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send({ decision: 'WITHDRAW' }).expect(200);
  });
});
