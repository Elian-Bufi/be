/**
 * Los casos del 08 §56.11 que no tenían una prueba directa (GATE-08-42, condiciones 25 a 28), por la API real y contra
 * PostgreSQL. La tabla «caso → prueba» completa está en `EVIDENCIA/USO-FINAL/GATE-08-42.md`.
 *
 * Cada corte se prueba sobre lo que un momento antes sí funcionaba: la misma operación, con el mismo cuerpo, da éxito antes
 * y el 404 de lo inexistente después. Así un 404 por un cuerpo mal armado no pasa por un corte.
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appDePrueba, claveDeIdempotencia, conSesion } from './soporte-api';
import { administradorListo } from './soporte-administracion';
import { CATALOGO_DEMO, circuitoAntropometrico, type CircuitoAntropometrico } from './soporte-antropometria';
import { sembrarAntecedentesDeP0 } from './soporte-plantillas-de-inicio';
import { a3Vigente, finalizar, pausar, prepararAsesorado, prepararProfesional, revocarB2, versionDeVinculo, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;
let VERSION_ENTRENAMIENTO: string;
let contador = 0;

beforeAll(async () => {
  app = await appDePrueba();
  ({ versionId: VERSION_ENTRENAMIENTO } = await sembrarAntecedentesDeP0(prisma, 'ext'));
}, 120_000);
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

const AYER = new Date(Date.now() - 86_400_000).toISOString();
const PROPOSITO = 'ANTHROPOMETRIC_SUPPORT';
const peso = (value: number) => ({ metricCode: 'peso', value, unit: 'kg' });
const TALLA = { metricCode: 'talla', value: 1.75, unit: 'm' };
const toma = (c: CircuitoAntropometrico, kilos = 72.5) => ({
  occurredAt: AYER,
  specificationVersionId: c.protocoloVersionId,
  source: { type: 'DIRECT_CAPTURE' },
  directMeasurements: [peso(kilos), TALLA],
});

const fresco = () => circuitoAntropometrico(app, prisma, `ext-${++contador}`);
type Medidas = Record<string, string>;

async function borrador(c: CircuitoAntropometrico, kilos = 72.5): Promise<{ id: string; version: string }> {
  const r = await conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/anthropometry/evaluation-drafts`).send(toma(c, kilos)).expect(201);
  return { id: r.body.data.evaluationId as string, version: r.body.data.version as string };
}
async function registrada(c: CircuitoAntropometrico, kilos = 72.5): Promise<{ id: string; medidas: Medidas }> {
  const b = await borrador(c, kilos);
  const r = await conSesion(app, c.pro.token).post(`/api/v1/anthropometry/evaluation-drafts/${b.id}/register`).send({ expectedVersion: b.version }).expect(200);
  return { id: b.id, medidas: Object.fromEntries((r.body.data.measurements as { metric: string; measurementId: string }[]).map((m) => [m.metric, m.measurementId])) };
}
const calculo = (medidas: Medidas) => ({
  purpose: PROPOSITO,
  methodVersionId: CATALOGO_DEMO.metodo.v2,
  inputBindings: [
    { inputCode: 'PESO', sourceRef: medidas.peso! },
    { inputCode: 'TALLA', sourceRef: medidas.talla! },
  ],
});

/** Las cuatro maneras en que se corta el acceso de un profesional; valen igual para cualquier área. */
type ConVinculo = { readonly pro: Parte; readonly ase: Parte; readonly vinculoId: string; readonly consentId: string };
const CORTES: readonly [string, (c: ConVinculo) => Promise<unknown>][] = [
  ['revocado el B2', (c) => revocarB2(app, c.ase, c.consentId).expect(200)],
  ['revocado el A3', async (c) => conSesion(app, c.ase.token).post(`/api/v1/me/health-data-consents/${await a3Vigente(app, c.ase.token)}/revoke`).send({}).expect(200)],
  ['en pausa el vínculo', async (c) => pausar(app, c.ase.token, c.vinculoId, await versionDeVinculo(app, c.ase.token, c.vinculoId)).expect(200)],
  ['finalizado el vínculo', async (c) => finalizar(app, c.ase.token, c.vinculoId, await versionDeVinculo(app, c.ase.token, c.vinculoId)).expect(200)],
];

describe('08 §56.11 · CAP-MET', () => {
  it('casos 2 y 3 · una medida de la misma persona tomada por otro profesional responde igual que una inventada, y no deja corrida', async () => {
    const c = await fresco();
    const otro = await prepararProfesional(app, `ext-otro-${contador}`, ['ANTROPOMETRIA']);
    const v = await vinculoCompleto(app, otro, c.ase, 'ANTROPOMETRIA');
    const deOtro: CircuitoAntropometrico = { ...c, pro: otro, vinculoId: v.vinculoId, consentId: v.consentId as string };
    const ajena = await registrada(deOtro, 91.3);
    const propia = await registrada(c);
    const ejecutar = (medidas: Medidas) => conSesion(app, c.pro.token).post(`/api/v1/advisees/${c.ase.id}/calculations`).send(calculo(medidas));

    await ejecutar(propia.medidas).expect(201);
    const antes = await prisma.ejecucionDeCalculo.count({ where: { evaluacionId: { in: [ajena.id, propia.id] } } });
    const conAjena = await ejecutar(ajena.medidas).expect(404);
    const conInventada = await ejecutar({ peso: randomUUID(), talla: randomUUID() }).expect(404);
    expect(conAjena.body).toEqual(conInventada.body);
    expect(JSON.stringify(conAjena.body)).not.toContain('91.3');
    // Mezclada con lo propio tampoco se distingue: no se puede averiguar de a una.
    const mezclada = await ejecutar({ peso: ajena.medidas.peso!, talla: propia.medidas.talla! }).expect(404);
    expect(mezclada.body).toEqual(conInventada.body);
    expect(await prisma.ejecucionDeCalculo.count({ where: { evaluacionId: { in: [ajena.id, propia.id] } } })).toBe(antes);
  });

  it.each(CORTES)('caso 7 · %s: no se ejecuta, no se lee y no se adopta; la corrida queda guardada', async (_, cortar) => {
    const c = await fresco();
    const pro = conSesion(app, c.pro.token);
    const { id, medidas } = await registrada(c);
    const ejecutar = () => pro.post(`/api/v1/advisees/${c.ase.id}/calculations`).send(calculo(medidas));
    const corrida = (await ejecutar().expect(201)).body.data.calculationRunId as string;
    const leer = (run: string) => pro.get(`/api/v1/calculations/${run}`);
    const listar = (persona: string) => pro.get(`/api/v1/advisees/${persona}/calculations`);
    const adoptar = (expectedVersion: string | null) =>
      pro.put(`/api/v1/advisees/${c.ase.id}/calculation-references/${PROPOSITO}`).send({ calculationRunId: corrida, expectedVersion });
    await leer(corrida).expect(200);
    await listar(c.ase.id).expect(200);
    await adoptar(null).expect(201);
    const neutral = { leer: (await leer(randomUUID()).expect(404)).body, listar: (await listar(randomUUID()).expect(404)).body };

    await cortar(c);

    expect((await leer(corrida).expect(404)).body).toEqual(neutral.leer);
    expect((await listar(c.ase.id).expect(404)).body).toEqual(neutral.listar);
    await ejecutar().expect(404);
    await adoptar('v1').expect(404);
    expect(await prisma.ejecucionDeCalculo.count({ where: { evaluacionId: id } })).toBe(1);
  });
});

describe('08 §56.11 · CAP-DAT', () => {
  const CAMPOS = ['trn_objetivo_declarado', 'trn_experiencia', 'trn_dias_por_semana', 'trn_minutos_por_sesion', 'trn_lugar_y_equipamiento'];
  const SECRETO = 'Subir escaleras sin cansarme';

  it.each(CORTES)('caso 15 · %s: el profesional no lee la respuesta ni la ve en la lista; la persona conserva la suya', async (nombre, cortar) => {
    const n = ++contador;
    const pro = await prepararProfesional(app, `ext-frm-${n}`, ['ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, `ext-frm-${n}`, { a3: true });
    const v = await vinculoCompleto(app, pro, ase, 'ENTRENAMIENTO');
    const c = { pro, ase, vinculoId: v.vinculoId, consentId: v.consentId as string };
    const suyo = conSesion(app, pro.token);
    const pedido = await suyo
      .post(`/api/v1/advisees/${ase.id}/form-requests`)
      .send({ templateVersionId: VERSION_ENTRENAMIENTO, purpose: 'Planificar', scope: 'ENTRENAMIENTO', requestedFieldCodes: CAMPOS, requiredFieldCodes: CAMPOS })
      .expect(201);
    const solicitud = pedido.body.data.formRequestId as string;
    const valores = [SECRETO, 'Caminatas', 3, 45, 'En casa'];
    await conSesion(app, ase.token)
      .post(`/api/v1/me/form-requests/${solicitud}/responses`)
      .send({ answers: CAMPOS.map((fieldCode, i) => ({ fieldCode, value: valores[i] })) })
      .expect(201);
    const abierta = await suyo.get(`/api/v1/form-requests/${solicitud}`).expect(200);
    expect(JSON.stringify(abierta.body)).toContain(SECRETO);
    expect((await suyo.get(`/api/v1/advisees/${ase.id}/form-requests`).expect(200)).body.data).toHaveLength(1);
    const neutral = (await suyo.get(`/api/v1/form-requests/${randomUUID()}`).expect(404)).body;

    await cortar(c);

    expect((await suyo.get(`/api/v1/form-requests/${solicitud}`).expect(404)).body).toEqual(neutral);
    expect((await suyo.get(`/api/v1/advisees/${ase.id}/form-requests`).expect(200)).body.data).toEqual([]);
    // Lo suyo sigue siendo suyo. Sin el A3 no hay lectura de datos de salud para nadie, tampoco para la persona (DL-115).
    const propia = await conSesion(app, ase.token).get(`/api/v1/form-requests/${solicitud}`).expect(nombre === 'revocado el A3' ? 403 : 200);
    if (nombre !== 'revocado el A3') expect(JSON.stringify(propia.body)).toContain(SECRETO);
  });
});

describe('08 §56.11 · ANT-DRAFT', () => {
  it.each(CORTES)('caso 18 · %s: el borrador no se lista, no se abre, no se guarda y no se registra; queda como estaba', async (_, cortar) => {
    const c = await fresco();
    const pro = conSesion(app, c.pro.token);
    const b = await borrador(c, 72.5);
    const ruta = `/api/v1/anthropometry/evaluation-drafts/${b.id}`;
    const lista = (persona: string) => pro.get(`/api/v1/advisees/${persona}/anthropometry/evaluation-drafts`);
    expect((await lista(c.ase.id).expect(200)).body.data).toHaveLength(1);
    await pro.get(ruta).expect(200);
    const guardado = await pro.put(ruta).send({ expectedVersion: b.version, ...toma(c, 73) }).expect(200);
    const version = guardado.body.data.version as string;
    const neutral = { abrir: (await pro.get(`/api/v1/anthropometry/evaluation-drafts/${randomUUID()}`).expect(404)).body, listar: (await lista(randomUUID()).expect(404)).body };

    await cortar(c);

    expect((await lista(c.ase.id).expect(404)).body).toEqual(neutral.listar);
    expect((await pro.get(ruta).expect(404)).body).toEqual(neutral.abrir);
    await pro.put(ruta).send({ expectedVersion: version, ...toma(c, 99) }).expect(404);
    await pro.post(`${ruta}/register`).send({ expectedVersion: version }).expect(404);
    const fila = await prisma.evaluacionAntropometrica.findUniqueOrThrow({ where: { id: b.id }, include: { mediciones: true } });
    expect(fila.estado).toBe('EN_PREPARACION');
    expect(fila.mediciones.filter((m) => m.metrica === 'peso').map((m) => Number(m.valor))).toEqual([73]);
  });
});

describe('08 §56.11 · ANT-VOID', () => {
  const anular = (token: string, medicion: string, reason: string) =>
    conSesion(app, token).post(`/api/v1/anthropometry/measurements/${medicion}/annulments`, claveDeIdempotencia()).send({ reason });

  it('casos 22 y 23 · ni Administración, ni otro profesional de la misma persona, ni la persona anulan: no se escribe nada', async () => {
    const c = await fresco();
    const { medidas } = await registrada(c);
    const otro = await prepararProfesional(app, `ext-void-${contador}`, ['ANTROPOMETRIA']);
    await vinculoCompleto(app, otro, c.ase, 'ANTROPOMETRIA');
    const admin = await administradorListo(app, prisma, `ext-${contador}`);
    for (const token of [admin.token, otro.token, c.ase.token]) {
      const r = await anular(token, medidas.peso!, 'No me corresponde.');
      expect([401, 403, 404]).toContain(r.status);
      expect(r.body.data).toBeUndefined();
    }
    expect(await prisma.anulacionDeMedicion.count({ where: { medicionId: medidas.peso! } })).toBe(0);
    expect(await prisma.eventoDeAntropometria.count({ where: { medicionId: medidas.peso!, tipo: 'MedicionAnulada' } })).toBe(0);
    // Control: quien la tomó, sí; y el hecho queda a su nombre.
    await anular(c.pro.token, medidas.peso!, 'Balanza sin calibrar.').expect(201);
    expect((await prisma.anulacionDeMedicion.findFirstOrThrow({ where: { medicionId: medidas.peso! } })).autorId).toBe(c.pro.id);
  });

  it('caso 24 · el motivo escrito queda en la anulación, nunca en la auditoría ni en el evento', async () => {
    const c = await fresco();
    const { medidas } = await registrada(c);
    const motivo = 'Motivo-reservado: estaba con retención de líquidos';
    const r = await anular(c.pro.token, medidas.talla!, motivo).expect(201);
    const auditoria = await prisma.registroDeAuditoria.findMany({ where: { requestId: r.headers['x-request-id'] as string } });
    const eventos = await prisma.eventoDeAntropometria.findMany({ where: { medicionId: medidas.talla!, tipo: 'MedicionAnulada' } });
    expect(auditoria.length).toBeGreaterThan(0);
    expect(eventos).toHaveLength(1);
    const texto = JSON.stringify([auditoria, eventos], (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
    expect(texto).not.toContain('Motivo-reservado');
    expect(texto).not.toContain('retención');
    expect((await prisma.anulacionDeMedicion.findFirstOrThrow({ where: { medicionId: medidas.talla! } })).motivo).toBe(motivo);
  });

  it.each(CORTES)('caso 27 · %s: ni la evaluación ni lo anulado se leen; tampoco se puede anular más', async (_, cortar) => {
    const c = await fresco();
    const pro = conSesion(app, c.pro.token);
    const { id, medidas } = await registrada(c);
    await anular(c.pro.token, medidas.peso!, 'Balanza sin calibrar.').expect(201);
    const abrir = (e: string) => pro.get(`/api/v1/anthropometry/evaluations/${e}`);
    const evolucion = (persona: string) => pro.get(`/api/v1/advisees/${persona}/anthropometry/progress`);
    await abrir(id).expect(200);
    await evolucion(c.ase.id).expect(200);
    const neutral = { abrir: (await abrir(randomUUID()).expect(404)).body, evolucion: (await evolucion(randomUUID()).expect(404)).body };

    await cortar(c);

    expect((await abrir(id).expect(404)).body).toEqual(neutral.abrir);
    expect((await evolucion(c.ase.id).expect(404)).body).toEqual(neutral.evolucion);
    await anular(c.pro.token, medidas.talla!, 'Ya no me corresponde.').expect(404);
    expect(await prisma.anulacionDeMedicion.count({ where: { medicionId: medidas.talla! } })).toBe(0);
  });
});
