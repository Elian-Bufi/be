/**
 * DL-243 (ratificada por Dirección el 2026-12-18) · invitar a varias áreas a la vez, con un solo código y un solo QR:
 * API-INV-06 a 10, los cambios de API-INV-02 a 05 y `relationshipIds` en API-CMP-01 y 02, contra PostgreSQL real.
 * TEST-INVG-020 a 032. 06 §7.3 (REG-06-44, REG-06-45) y §7.4 (REG-06-46, INV-06-55/56) · 05 UC-P04 V04 y UC-P05 V01 ·
 * 08 §24.3 y §24.5 · REL-01.
 */
import type { INestApplication } from '@nestjs/common';
import {
  BYTES_DEL_CODIGO,
  FINALIDAD_DE_ALCANCE,
  GrupoDeInvitacionesCreadoResponseSchema,
  GrupoDeInvitacionesResponseSchema,
  GrupoUsadoResponseSchema,
  InvitacionCreadaResponseSchema,
  ListaDeInvitacionesResponseSchema,
  ListaDeVinculosResponseSchema,
  LoQueSePuedeCompartirResponseSchema,
  VistaPreviaDelGrupoResponseSchema,
  codigoDesdeBytes,
  formatearCodigo,
  type Alcance,
  type LoQueSePuedeCompartirResponse,
} from '@be/domain';
import { PrismaClient } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { VerificacionService } from '../../apps/api/src/profesional/verificacion.service';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { claveDeLosSecretosDeInvitacion, huellaDeSecretoDeInvitacion, secretosDeInvitacion } from '../../apps/api/src/vinculo/invitaciones.service';
import { appDePrueba, claveDeIdempotencia, conSesion, entornoDePrueba, resumenDeRespuestas, simultaneos, transicionPorServicio } from './soporte-api';
import { conLaFilaRetenida, esperarQueEsperen } from './soporte-concurrencia';
import { aceptar, prepararAsesorado, prepararProfesional, solicitar, vinculoCompleto, type Parte } from './soporte-vinculo';

const prisma = new PrismaClient();
let app: INestApplication;

beforeAll(async () => {
  app = await appDePrueba();
});
afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

type Secreto = { token: string } | { code: string };
const GRUPOS = '/api/v1/relationship-invitation-groups';
const SUELTAS = '/api/v1/relationship-invitations';
/** La misma huella con clave que guarda la API, con el secreto de firma del entorno de prueba. */
const huella = (secreto: string): string => huellaDeSecretoDeInvitacion(entornoDePrueba().jwtSecret, secreto);
const cuerpoDeGrupo = (alcances: readonly Alcance[]) => ({ scopes: alcances.map((a) => ({ code: a, purpose: FINALIDAD_DE_ALCANCE[a] })) });
const codigoDe = (r: request.Response) => `${r.status} ${r.body?.error?.code ?? ''}`.trim();

function crearGrupo(a: INestApplication, pro: Parte, alcances: readonly Alcance[], clave = claveDeIdempotencia()) {
  return conSesion(a, pro.token).post(GRUPOS, clave).send(cuerpoDeGrupo(alcances));
}
/** API-INV-06 con 201, ya validada contra su schema. */
async function grupo(a: INestApplication, pro: Parte, alcances: readonly Alcance[]) {
  return GrupoDeInvitacionesCreadoResponseSchema.parse((await crearGrupo(a, pro, alcances).expect(201)).body).data;
}
function verGrupo(a: INestApplication, parte: Parte, secreto: Secreto) {
  return request(a.getHttpServer()).post(`${GRUPOS}/preview`).set('Authorization', `Bearer ${parte.token}`).send(secreto);
}
function usarGrupo(a: INestApplication, parte: Parte, secreto: Secreto, clave = claveDeIdempotencia()) {
  return conSesion(a, parte.token).post(`${GRUPOS}/claim`, clave).send(secreto);
}
function anularGrupo(a: INestApplication, token: string, groupId: string, clave = claveDeIdempotencia()) {
  return conSesion(a, token).post(`${GRUPOS}/${groupId}/revoke`, clave).send({});
}
function anularArea(a: INestApplication, pro: Parte, invitationId: string, clave = claveDeIdempotencia()) {
  return conSesion(a, pro.token).post(`${SUELTAS}/${invitationId}/revoke`, clave).send({});
}
async function listar(a: INestApplication, pro: Parte, query = '') {
  return ListaDeInvitacionesResponseSchema.parse((await conSesion(a, pro.token).get(`${SUELTAS}${query}`).expect(200)).body).data;
}
async function vista(a: INestApplication, parte: Parte, secreto: Secreto) {
  return VistaPreviaDelGrupoResponseSchema.parse((await verGrupo(a, parte, secreto).expect(200)).body).data;
}
async function usado(r: PromiseLike<request.Response>, status: 200 | 201) {
  const respuesta = await r;
  expect(codigoDe(respuesta)).toBe(String(status));
  return GrupoUsadoResponseSchema.parse(respuesta.body).data;
}
const estados = (v: Awaited<ReturnType<typeof vista>>) => v.areas.map((x) => `${x.scope.code} ${x.status}`);

/** Retira o concede la habilitación del profesional en un área, como lo haría Administración (06 §8.6.6). */
async function habilitacion(a: INestApplication, pro: Parte, alcance: Alcance, transicion: 'RetirarHabilitacion' | 'ConcederHabilitacion') {
  const cliente = a.get(PrismaService);
  const verificacion = a.get(VerificacionService);
  await cliente.$transaction((tx) => verificacion.transicionarHabilitacion(tx, pro.id, alcance, transicion, 'decisión sintética de prueba', new Date()));
}

const PROCEDENCIA = `'{"fuente":"PROPIA","casoDeUso":"PRUEBA","operacion":"GRUPO_ESCRITO_EN_LA_BASE","superficie":null,"requestId":null}'::jsonb`;
const hex = () => randomBytes(32).toString('hex');

/**
 * Un grupo escrito directo en la base, con sus invitaciones (la tabla solo admite agregar, así que no se lo puede
 * «envejecer»): por defecto, vencido hace un día. Respeta los CHECK y los disparadores.
 */
async function grupoEnLaBase(pro: Parte, alcances: readonly Alcance[], dias: { desde: number; hasta: number } = { desde: 8, hasta: 1 }) {
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  const codigo = codigoDesdeBytes(randomBytes(BYTES_DEL_CODIGO));
  await prisma.$executeRawUnsafe(
    `INSERT INTO "grupo_de_invitaciones" ("id", "profesional_id", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
     VALUES ($1::uuid, $2::uuid, $3, $4, ${PROCEDENCIA}, date_trunc('milliseconds', now()) - make_interval(days => $5::int), date_trunc('milliseconds', now()) - make_interval(days => $6::int))`,
    id,
    pro.id,
    huella(token),
    huella(codigo),
    dias.desde,
    dias.hasta,
  );
  const invitaciones: string[] = [];
  for (const alcance of alcances) {
    const invitacionId = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "invitacion_de_vinculo" ("id", "grupo_id", "profesional_id", "alcance", "finalidad", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
       SELECT $1::uuid, g."id", g."profesional_id", $2::"Alcance", $3::"Finalidad", $4, $5, ${PROCEDENCIA}, g."momento_de_ocurrencia", g."vence_en"
         FROM "grupo_de_invitaciones" g WHERE g."id" = $6::uuid`,
      invitacionId,
      alcance,
      FINALIDAD_DE_ALCANCE[alcance],
      hex(),
      hex(),
      id,
    );
    invitaciones.push(invitacionId);
  }
  return { id, token, code: formatearCodigo(codigo), invitaciones };
}

/** Un error de la base al escribir directo: su mensaje, para compararlo con la regla que lo rechazó. */
async function errorDeLaBase(sql: string, ...valores: unknown[]): Promise<string> {
  try {
    await prisma.$executeRawUnsafe(sql, ...valores);
    return 'sin error';
  } catch (e) {
    return (e as Error).message;
  }
}

describe('TEST-INVG-020 — la cadena completa', () => {
  it('crear con Nutrición, Entrenamiento y Antropometría → ver → usar → tres solicitudes → aceptar las tres → un solo API-CMP-02 con un B2 por área → un vínculo con tres componentes', async () => {
    const pro = await prepararProfesional(app, 'invg-cadena', ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-cadena');

    // API-INV-07: las tres, con su finalidad.
    const areas = (await conSesion(app, pro.token).get(`${GRUPOS}/scopes`).expect(200)).body.data.areas as { scope: { code: string }; purpose: string }[];
    expect(areas.map((a) => `${a.scope.code} ${a.purpose}`)).toEqual(['NUTRICION ACOMPANAMIENTO_NUTRICIONAL', 'ENTRENAMIENTO PLANIFICACION_DEL_ENTRENAMIENTO', 'ANTROPOMETRIA EVALUACION_ANTROPOMETRICA']);

    // API-INV-06: un solo token y un solo código; una invitación por área, en el orden del catálogo, que vencen juntas.
    const g = await grupo(app, pro, ['ANTROPOMETRIA', 'ENTRENAMIENTO', 'NUTRICION']);
    expect(g.state).toBe('PENDING');
    expect(new Date(g.expiresAt).getTime() - new Date(g.createdAt).getTime()).toBe(7 * 24 * 60 * 60 * 1000);
    expect(g.invitations.map((i) => [i.scope.code, i.state, i.groupId, i.expiresAt])).toEqual([
      ['NUTRICION', 'PENDING', g.groupId, g.expiresAt],
      ['ENTRENAMIENTO', 'PENDING', g.groupId, g.expiresAt],
      ['ANTROPOMETRIA', 'PENDING', g.groupId, g.expiresAt],
    ]);
    const fila = await prisma.grupoDeInvitaciones.findUniqueOrThrow({ where: { id: g.groupId } });
    expect(fila.hashDelToken).toBe(huella(g.token));
    expect(fila.hashDelCodigo).toBe(huella(g.code.replace('-', '')));

    // API-INV-08: quién invita y cada área con lo de la persona.
    const v = await vista(app, ase, { code: g.code });
    expect(v).toEqual({
      professional: { displayName: 'Profesional sintético invg-cadena' },
      areas: [
        { scope: { code: 'NUTRICION', label: 'Nutrición' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL', status: 'TO_REQUEST' },
        { scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' }, purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO', status: 'TO_REQUEST' },
        { scope: { code: 'ANTROPOMETRIA', label: 'Antropometría' }, purpose: 'EVALUACION_ANTROPOMETRICA', status: 'TO_REQUEST' },
      ],
      expiresAt: g.expiresAt,
      state: 'PENDING',
      usedByYou: false,
    });
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id } })).toBe(0);

    // API-INV-09: tres solicitudes del profesional para la persona, pendientes, cada una con su versión. Nada más.
    const u = await usado(usarGrupo(app, ase, { token: g.token }), 201);
    expect(u.skipped).toEqual([]);
    expect(u.requests.map((r) => [r.scope.code, r.version, r.deduplicated])).toEqual([
      ['NUTRICION', 'v1', false],
      ['ENTRENAMIENTO', 'v1', false],
      ['ANTROPOMETRIA', 'v1', false],
    ]);
    const solicitudes = await prisma.solicitudDeVinculo.findMany({ where: { profesionalId: pro.id, asesoradoId: ase.id } });
    expect(solicitudes.map((s) => [s.estado, s.iniciador]).sort()).toEqual([['PENDIENTE', 'PROFESIONAL'], ['PENDIENTE', 'PROFESIONAL'], ['PENDIENTE', 'PROFESIONAL']]);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.findUniqueOrThrow({ where: { grupoId: g.groupId } })).toMatchObject({ tipo: 'USADO', actorId: ase.id });
    const resoluciones = await prisma.resolucionDeInvitacion.findMany({ where: { invitacion: { grupoId: g.groupId } } });
    expect(resoluciones.map((r) => r.tipo)).toEqual(['USADA', 'USADA', 'USADA']);
    expect(new Set(resoluciones.map((r) => r.solicitudDeVinculoId))).toEqual(new Set(u.requests.map((r) => r.relationshipRequestId)));
    expect(await prisma.vinculo.count({ where: { profesionalId: pro.id, asesoradoId: ase.id } })).toBe(0);
    // La auditoría: el grupo y cada invitación.
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-INV-09', resultado: 'EXITO', recursoTipo: 'GrupoDeInvitaciones', recursoId: g.groupId } })).toBe(1);
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-INV-09', resultado: 'EXITO', recursoTipo: 'InvitacionDeVinculo', actorId: ase.id } })).toBe(3);

    // Aceptar cada una con API-REL-03, con la versión que vino: un vínculo, tres componentes.
    const componentes: string[] = [];
    for (const r of u.requests) componentes.push((await aceptar(app, ase, r.relationshipRequestId, r.version).expect(200)).body.data.relationshipId as string);
    expect(await prisma.vinculo.count({ where: { profesionalId: pro.id, asesoradoId: ase.id } })).toBe(1);
    expect(await prisma.alcanceDeVinculo.count({ where: { vinculo: { profesionalId: pro.id, asesoradoId: ase.id } } })).toBe(3);

    // Una sola pantalla de permisos con los tres componentes: el A3 una vez y un B2 por área.
    const propuesta = LoQueSePuedeCompartirResponseSchema.parse(
      (await conSesion(app, ase.token).get(`/api/v1/me/sharing-proposal?relationshipIds=${componentes.join(',')}`).expect(200)).body,
    ).data;
    expect(propuesta.relationshipId).toBeNull();
    expect(propuesta.relationshipIds).toEqual(componentes);
    expect(propuesta.items.filter((i) => i.kind === 'HEALTH_DATA')).toHaveLength(1);
    expect(propuesta.items.filter((i) => i.kind === 'AREA_CONSENT').map((i) => (i as { relationshipId: string }).relationshipId)).toEqual(componentes);
    await conSesion(app, ase.token).post('/api/v1/me/sharing-choices').send(eleccion(propuesta)).expect(200);

    // El profesional ve los tres componentes con su autorización vigente.
    const vinculos = ListaDeVinculosResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/relationships').expect(200)).body).data.filter((x) => x.advisee.identityId === ase.id);
    expect(vinculos.map((x) => [x.relationshipState, x.consentState, x.accessMode])).toEqual([
      ['ACEPTADO', 'ACTIVE', 'CONTEXTUAL'],
      ['ACEPTADO', 'ACTIVE', 'CONTEXTUAL'],
      ['ACEPTADO', 'ACTIVE', 'CONTEXTUAL'],
    ]);
    // La lista del profesional: el grupo usado, cada área con su solicitud (las del grupo comparten el momento: el orden
    // entre ellas es el del id, y la web las junta por groupId).
    const lista = await listar(app, pro);
    expect(lista.map((i) => `${i.scope.code} ${i.state} ${i.groupId}`).sort()).toEqual([
      `ANTROPOMETRIA USED ${g.groupId}`,
      `ENTRENAMIENTO USED ${g.groupId}`,
      `NUTRICION USED ${g.groupId}`,
    ]);
  });
});

/** Lo marcado de entrada en la pantalla de permisos, como lo manda la APK (API-CMP-02). */
function eleccion(d: LoQueSePuedeCompartirResponse['data']) {
  const claves = d.items.filter((i) => i.offered && i.preselected).map((i) => i.key);
  return {
    ...(d.relationshipIds ? { relationshipIds: d.relationshipIds } : { relationshipId: d.relationshipId }),
    expectedVersion: d.version,
    acceptedTextIds: [...new Set(d.items.filter((i) => claves.includes(i.key)).map((i) => i.textId))],
    choices: claves,
  };
}

describe('TEST-INVG-021 — un solo uso', () => {
  it('el segundo uso, de otra persona o de la misma con otra clave, es 422 INVITATION_USED; con la misma clave responde lo mismo', async () => {
    const pro = await prepararProfesional(app, 'invg-un-uso', ['NUTRICION']);
    const a1 = await prepararAsesorado(app, 'invg-un-uso-1');
    const a2 = await prepararAsesorado(app, 'invg-un-uso-2');
    const g = await grupo(app, pro, ['NUTRICION']);
    const clave = claveDeIdempotencia();
    const primero = await usarGrupo(app, a1, { code: g.code }, clave).expect(201);
    const otraPersona = await usarGrupo(app, a2, { token: g.token }).expect(422);
    expect(otraPersona.body).toEqual({ error: { code: 'INVITATION_USED', message: 'La invitación ya se usó: es de un solo uso.' } });
    expect(codigoDe(await usarGrupo(app, a1, { token: g.token }))).toBe('422 INVITATION_USED');
    expect((await usarGrupo(app, a1, { code: g.code }, clave).expect(201)).body).toEqual(primero.body);
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id } })).toBe(1);
    // Anular un grupo usado, o un área de un grupo usado, tampoco.
    expect(codigoDe(await anularGrupo(app, pro.token, g.groupId))).toBe('422 INVITATION_USED');
    expect(codigoDe(await anularArea(app, pro, g.invitations[0]!.invitationId))).toBe('422 INVITATION_USED');
  });

  it('dos usos simultáneos: exactamente uno gana (201) y los demás reciben 422 INVITATION_USED, nunca un 500', async () => {
    const pro = await prepararProfesional(app, 'invg-carrera', ['NUTRICION', 'ANTROPOMETRIA']);
    const personas = await Promise.all(Array.from({ length: 5 }, (_, i) => prepararAsesorado(app, `invg-carrera-${i}`)));
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    // La prueba retiene la cuenta del profesional: todos los usos quedan esperando su bloqueo y salen juntos.
    let terminados = 0;
    const lanzados = await conLaFilaRetenida(prisma, { identidad: pro.id }, async (pid) => {
      const enCurso = simultaneos(personas.length, (i) =>
        usarGrupo(app, personas[i] as Parte, i % 2 ? { token: g.token } : { code: g.code }).then((r) => {
          terminados++;
          return r;
        }),
      );
      await esperarQueEsperen(prisma, personas.length, { bloqueadoPor: pid, yaPaso: () => terminados > 0, que: 'los usos del grupo' });
      // Se devuelve envuelta: esperarla adentro trabaría la transacción que retiene la fila.
      return { enCurso };
    });
    const respuestas = await lanzados.enCurso;
    expect(resumenDeRespuestas(respuestas)).toEqual(['201', '422 INVITATION_USED', '422 INVITATION_USED', '422 INVITATION_USED', '422 INVITATION_USED']);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.count({ where: { grupoId: g.groupId } })).toBe(1);
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id } })).toBe(2);
    const ganador = respuestas.find((r) => r.status === 201);
    expect(GrupoUsadoResponseSchema.parse(ganador?.body).data.requests).toHaveLength(2);
  });
});

describe('TEST-INVG-022 — el mismo 404, sin oráculo', () => {
  it('un grupo que no existe, un secreto mal escrito, el secreto de una invitación de un grupo por API-INV-04 y 05, y un profesional suspendido', async () => {
    const pro = await prepararProfesional(app, 'invg-404', ['NUTRICION', 'ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'invg-404');
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO']);
    const desconocido = await verGrupo(app, ase, { token: randomBytes(32).toString('base64url') }).expect(404);
    expect(desconocido.body).toEqual({ error: { code: 'RESOURCE_NOT_FOUND', message: 'Recurso no encontrado.' } });
    const malEscritos: Secreto[] = [{ token: 'no-es-un-token' }, { token: `${g.token}x` }, { code: 'ABCD-EFG' }, { code: 'ABCD-EFG0' }, { code: formatearCodigo(codigoDesdeBytes(randomBytes(BYTES_DEL_CODIGO))) }];
    for (const secreto of malEscritos) expect((await verGrupo(app, ase, secreto).expect(404)).body).toEqual(desconocido.body);
    for (const secreto of malEscritos) expect((await usarGrupo(app, ase, secreto).expect(404)).body).toEqual(desconocido.body);

    // El secreto del grupo no sirve en API-INV-04 y 05 (la APK vigente dice «No encontramos esa invitación»).
    expect((await request(app.getHttpServer()).post(`${SUELTAS}/preview`).set('Authorization', `Bearer ${ase.token}`).send({ code: g.code }).expect(404)).body).toEqual(desconocido.body);
    expect((await conSesion(app, ase.token).post(`${SUELTAS}/claim`).send({ token: g.token }).expect(404)).body).toEqual(desconocido.body);
    // El de una invitación del grupo (que nunca se muestra), tampoco: ni por API-INV-04 y 05 ni por API-INV-08 y 09.
    const propios = secretosDeInvitacion(claveDeLosSecretosDeInvitacion(entornoDePrueba().jwtSecret), g.invitations[0]!.invitationId);
    expect((await prisma.invitacionDeVinculo.findUniqueOrThrow({ where: { id: g.invitations[0]!.invitationId } })).hashDelToken).toBe(huella(propios.token));
    expect((await request(app.getHttpServer()).post(`${SUELTAS}/preview`).set('Authorization', `Bearer ${ase.token}`).send({ token: propios.token }).expect(404)).body).toEqual(desconocido.body);
    expect((await conSesion(app, ase.token).post(`${SUELTAS}/claim`).send({ code: formatearCodigo(propios.codigo) }).expect(404)).body).toEqual(desconocido.body);
    expect((await verGrupo(app, ase, { token: propios.token }).expect(404)).body).toEqual(desconocido.body);
    expect((await usarGrupo(app, ase, { token: propios.token }).expect(404)).body).toEqual(desconocido.body);
    expect(await prisma.resolucionDeInvitacion.count({ where: { invitacion: { grupoId: g.groupId } } })).toBe(0);

    // El profesional suspendido: el grupo no se ve ni se usa, con el mismo 404; restablecido, vuelve a servir.
    await transicionPorServicio(app, pro.id, 'SuspenderCuenta');
    expect((await verGrupo(app, ase, { token: g.token }).expect(404)).body).toEqual(desconocido.body);
    expect((await usarGrupo(app, ase, { code: g.code }).expect(404)).body).toEqual(desconocido.body);
    await transicionPorServicio(app, pro.id, 'RestablecerCuenta');
    await verGrupo(app, ase, { token: g.token }).expect(200);

    // El motivo real, solo en la auditoría.
    const motivos = async (operacion: string) =>
      new Set((await prisma.registroDeAuditoria.findMany({ where: { operacion, resultado: 'RECHAZO', actorId: ase.id }, select: { motivo: true } })).map((m) => m.motivo));
    expect(await motivos('API-INV-08')).toEqual(new Set(['INVITACION_DESCONOCIDA', 'NINGUN_AREA_DISPONIBLE']));
    expect(await motivos('API-INV-04')).toEqual(new Set(['INVITACION_DESCONOCIDA', 'INVITACION_DE_UN_GRUPO']));
    expect(await motivos('API-INV-05')).toEqual(new Set(['INVITACION_DESCONOCIDA', 'INVITACION_DE_UN_GRUPO']));
  });
});

describe('TEST-INVG-023 — el límite de intentos, compartido con API-INV-04 y 05', () => {
  it('ver y usar un grupo cuentan en el mismo límite por cuenta que las sueltas; el 429 llega igual exista o no; otra cuenta no se frena', async () => {
    const limitada = await appDePrueba({ limites: { ...entornoDePrueba().limites, invitacion: { maximo: 3, ventanaMs: 60_000 } } });
    try {
      const pro = await prepararProfesional(limitada, 'invg-limite', ['NUTRICION']);
      const ase = await prepararAsesorado(limitada, 'invg-limite');
      const otra = await prepararAsesorado(limitada, 'invg-limite-otra');
      const g = await grupo(limitada, pro, ['NUTRICION']);
      await verGrupo(limitada, ase, { token: g.token }).expect(200);
      await request(limitada.getHttpServer()).post(`${SUELTAS}/preview`).set('Authorization', `Bearer ${ase.token}`).send({ code: 'ABCD-EFGH' }).expect(404);
      await usarGrupo(limitada, ase, { code: 'ABCD-EFGH' }).expect(404);
      const conElBueno = await verGrupo(limitada, ase, { token: g.token }).expect(429);
      const conUnoMalo = await conSesion(limitada, ase.token).post(`${SUELTAS}/claim`).send({ code: 'ABCD-EFGH' }).expect(429);
      expect(conElBueno.body).toEqual({ error: { code: 'RATE_LIMITED', message: 'Demasiados intentos. Probá de nuevo más tarde.' } });
      expect(conUnoMalo.body).toEqual(conElBueno.body);
      await usarGrupo(limitada, otra, { token: g.token }).expect(201);
    } finally {
      await limitada.close();
    }
  });
});

describe('TEST-INVG-024 — el vínculo vigente, en un área y en todas', () => {
  it('en un área: se saltea (SALTEADA, VINCULO_VIGENTE) y entran las demás; la persona lo ve como ALREADY_LINKED y el profesional como SKIPPED', async () => {
    const pro = await prepararProfesional(app, 'invg-vigente', ['NUTRICION', 'ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'invg-vigente', { a3: true });
    await vinculoCompleto(app, pro, ase, 'ENTRENAMIENTO');
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO']);
    expect(estados(await vista(app, ase, { token: g.token }))).toEqual(['NUTRICION TO_REQUEST', 'ENTRENAMIENTO ALREADY_LINKED']);
    const u = await usado(usarGrupo(app, ase, { token: g.token }), 201);
    expect(u.requests.map((r) => r.scope.code)).toEqual(['NUTRICION']);
    expect(u.skipped).toEqual([{ scope: { code: 'ENTRENAMIENTO', label: 'Entrenamiento' }, reason: 'ALREADY_LINKED' }]);
    const entrenamiento = g.invitations.find((i) => i.scope.code === 'ENTRENAMIENTO')!;
    expect(await prisma.resolucionDeInvitacion.findUniqueOrThrow({ where: { invitacionId: entrenamiento.invitationId } })).toMatchObject({
      tipo: 'SALTEADA',
      motivoDelSalteo: 'VINCULO_VIGENTE',
      actorId: ase.id,
      solicitudDeVinculoId: null,
    });
    // El motivo real queda en la auditoría.
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-INV-09', recursoId: entrenamiento.invitationId, motivo: 'VINCULO_VIGENTE' } })).toBe(1);
    // API-INV-02: el área salteada, con cuándo y por qué; y el filtro SKIPPED.
    const salteada = (await listar(app, pro, '?state=SKIPPED'))[0];
    expect(salteada).toMatchObject({ invitationId: entrenamiento.invitationId, state: 'SKIPPED', groupId: g.groupId, skipReason: 'VINCULO_VIGENTE', usedAt: null, relationshipRequestId: null });
    expect(salteada?.skippedAt).not.toBeNull();
    expect((await listar(app, pro, '?state=USED')).map((i) => i.scope.code)).toEqual(['NUTRICION']);
  });

  it('en todas: el mismo 409 que REL-01 y el grupo sigue sin usar', async () => {
    const pro = await prepararProfesional(app, 'invg-todas', ['NUTRICION', 'ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'invg-todas', { a3: true });
    await vinculoCompleto(app, pro, ase, 'NUTRICION');
    await vinculoCompleto(app, pro, ase, 'ENTRENAMIENTO');
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO']);
    // La vista previa ya lo muestra (la APK no ofrece aceptar).
    expect(estados(await vista(app, ase, { code: g.code }))).toEqual(['NUTRICION ALREADY_LINKED', 'ENTRENAMIENTO ALREADY_LINKED']);
    const r = await usarGrupo(app, ase, { token: g.token }).expect(409);
    const rel01 = await solicitar(app, pro, ase.id, 'NUTRICION').expect(409);
    expect(r.body).toEqual(rel01.body);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.count({ where: { grupoId: g.groupId } })).toBe(0);
    expect(await prisma.resolucionDeInvitacion.count({ where: { invitacion: { grupoId: g.groupId } } })).toBe(0);
    expect((await listar(app, pro, '?state=PENDING')).map((i) => i.groupId)).toEqual([g.groupId, g.groupId]);
  });
});

describe('TEST-INVG-025 — la solicitud equivalente pendiente (REG-06-44)', () => {
  it('se reusa con su versión (deduplicated), no se duplica, y queda en la resolución USADA; si todas ya estaban pendientes, 200', async () => {
    const pro = await prepararProfesional(app, 'invg-pendiente', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-pendiente');
    const pendiente = (await solicitar(app, pro, ase.id, 'NUTRICION').expect(201)).body.data.relationshipRequestId as string;
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    expect(estados(await vista(app, ase, { token: g.token }))).toEqual(['NUTRICION PENDING_REQUEST', 'ANTROPOMETRIA TO_REQUEST']);
    const u = await usado(usarGrupo(app, ase, { token: g.token }), 201);
    expect(u.requests.map((r) => [r.scope.code, r.deduplicated, r.version])).toEqual([
      ['NUTRICION', true, 'v1'],
      ['ANTROPOMETRIA', false, 'v1'],
    ]);
    expect(u.requests[0]?.relationshipRequestId).toBe(pendiente);
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id, asesoradoId: ase.id, alcance: 'NUTRICION' } })).toBe(1);
    const nutricion = g.invitations.find((i) => i.scope.code === 'NUTRICION')!;
    expect(await prisma.resolucionDeInvitacion.findUniqueOrThrow({ where: { invitacionId: nutricion.invitationId } })).toMatchObject({ tipo: 'USADA', solicitudDeVinculoId: pendiente });
    // Con la versión que vino, la APK la acepta en el mismo toque.
    await aceptar(app, ase, pendiente, u.requests[0]!.version).expect(200);

    // Todas ya pendientes: 200, ninguna nueva.
    const otra = await prepararAsesorado(app, 'invg-pendiente-2');
    await solicitar(app, pro, otra.id, 'NUTRICION').expect(201);
    await solicitar(app, pro, otra.id, 'ANTROPOMETRIA').expect(201);
    const g2 = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    const u2 = await usado(usarGrupo(app, otra, { code: g2.code }), 200);
    expect(u2.requests.map((r) => r.deduplicated)).toEqual([true, true]);
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id, asesoradoId: otra.id } })).toBe(2);
  });
});

describe('TEST-INVG-026 — la habilitación perdida entre crear y usar', () => {
  it('el área perdida no se muestra ni se usa (SALTEADA, AREA_NO_DISPONIBLE) y a la persona no se le nombra; el profesional la ve en su lista', async () => {
    const pro = await prepararProfesional(app, 'invg-perdida', ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-perdida');
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    await habilitacion(app, pro, 'ENTRENAMIENTO', 'RetirarHabilitacion');
    expect(estados(await vista(app, ase, { token: g.token }))).toEqual(['NUTRICION TO_REQUEST', 'ANTROPOMETRIA TO_REQUEST']);
    const u = await usado(usarGrupo(app, ase, { token: g.token }), 201);
    expect(u.requests.map((r) => r.scope.code)).toEqual(['NUTRICION', 'ANTROPOMETRIA']);
    expect(u.skipped).toEqual([]);
    expect(JSON.stringify(u)).not.toContain('ENTRENAMIENTO');
    const entrenamiento = (await listar(app, pro)).find((i) => i.scope.code === 'ENTRENAMIENTO');
    expect(entrenamiento).toMatchObject({ state: 'SKIPPED', skipReason: 'AREA_NO_DISPONIBLE', groupId: g.groupId });
  });

  it('si no queda ninguna (Antropometría sin Nutrición ni Entrenamiento), el mismo 404 y el grupo sigue sin usar; recuperada antes de vencer, vuelve a servir completo', async () => {
    const pro = await prepararProfesional(app, 'invg-ninguna', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-ninguna');
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    await habilitacion(app, pro, 'NUTRICION', 'RetirarHabilitacion');
    const desconocido = await verGrupo(app, ase, { token: randomBytes(32).toString('base64url') }).expect(404);
    expect((await verGrupo(app, ase, { token: g.token }).expect(404)).body).toEqual(desconocido.body);
    expect((await usarGrupo(app, ase, { code: g.code }).expect(404)).body).toEqual(desconocido.body);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.count({ where: { grupoId: g.groupId } })).toBe(0);
    expect(await prisma.resolucionDeInvitacion.count({ where: { invitacion: { grupoId: g.groupId } } })).toBe(0);
    // Si la persona ya trabaja con él en Entrenamiento… no hace falta: recupera Nutrición y vuelve a servir completo.
    await habilitacion(app, pro, 'NUTRICION', 'ConcederHabilitacion');
    expect(estados(await vista(app, ase, { token: g.token }))).toEqual(['NUTRICION TO_REQUEST', 'ANTROPOMETRIA TO_REQUEST']);
    expect((await usado(usarGrupo(app, ase, { token: g.token }), 201)).requests).toHaveLength(2);
  });
});

describe('TEST-INVG-027 — anular un área, la última de Nutrición o Entrenamiento, y el grupo', () => {
  it('API-INV-03 anula una sola área; la última de Nutrición o Entrenamiento se lleva Antropometría y el grupo', async () => {
    const pro = await prepararProfesional(app, 'invg-anular-area', ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-anular-area');
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
    const [nutricion, entrenamiento, antropometria] = g.invitations;
    const r = await anularArea(app, pro, entrenamiento!.invitationId).expect(200);
    expect(r.body.data).toMatchObject({ invitationId: entrenamiento!.invitationId, state: 'REVOKED' });
    // El contrato de API-INV-03 no cambia: sin los campos de la lista.
    expect(Object.keys(r.body.data)).not.toContain('groupId');
    expect(estados(await vista(app, ase, { token: g.token }))).toEqual(['NUTRICION TO_REQUEST', 'ANTROPOMETRIA TO_REQUEST']);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.count({ where: { grupoId: g.groupId } })).toBe(0);

    await anularArea(app, pro, nutricion!.invitationId).expect(200);
    expect(await prisma.resolucionDeGrupoDeInvitaciones.findUniqueOrThrow({ where: { grupoId: g.groupId } })).toMatchObject({ tipo: 'ANULADO', actorId: pro.id });
    expect((await prisma.resolucionDeInvitacion.findUniqueOrThrow({ where: { invitacionId: antropometria!.invitationId } })).tipo).toBe('REVOCADA');
    expect((await listar(app, pro)).map((i) => i.state)).toEqual(['REVOKED', 'REVOKED', 'REVOKED']);
    expect(codigoDe(await usarGrupo(app, ase, { token: g.token }))).toBe('422 INVITATION_REVOKED');
    expect((await vista(app, ase, { token: g.token })).state).toBe('REVOKED');
    expect(codigoDe(await anularArea(app, pro, antropometria!.invitationId))).toBe('422 INVITATION_REVOKED');
    expect(codigoDe(await anularGrupo(app, pro.token, g.groupId))).toBe('422 INVITATION_REVOKED');
  });

  it('API-INV-10 anula el grupo entero; uno ajeno o inexistente, el mismo 404', async () => {
    const pro = await prepararProfesional(app, 'invg-anular', ['NUTRICION', 'ANTROPOMETRIA']);
    const otro = await prepararProfesional(app, 'invg-anular-otro', ['NUTRICION']);
    const ase = await prepararAsesorado(app, 'invg-anular');
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    const ajeno = await anularGrupo(app, otro.token, g.groupId).expect(404);
    expect((await anularGrupo(app, pro.token, randomUUID()).expect(404)).body).toEqual(ajeno.body);
    expect((await anularGrupo(app, pro.token, 'no-es-un-uuid').expect(404)).body).toEqual(ajeno.body);
    await conSesion(app, pro.token).post(`${GRUPOS}/${g.groupId}/revoke`).send({ motivo: 'x' }).expect(400);

    const clave = claveDeIdempotencia();
    const anulado = GrupoDeInvitacionesResponseSchema.parse((await anularGrupo(app, pro.token, g.groupId, clave).expect(200)).body);
    expect(anulado.data.state).toBe('REVOKED');
    expect(anulado.data.invitations.map((i) => i.state)).toEqual(['REVOKED', 'REVOKED']);
    expect(JSON.stringify(anulado)).not.toContain(g.token);
    expect((await anularGrupo(app, pro.token, g.groupId, clave).expect(200)).body).toEqual(anulado);
    expect(codigoDe(await anularGrupo(app, pro.token, g.groupId))).toBe('422 INVITATION_REVOKED');
    const uso = await usarGrupo(app, ase, { code: g.code }).expect(422);
    expect(uso.body).toEqual({ error: { code: 'INVITATION_REVOKED', message: 'El profesional anuló esta invitación.' } });
    expect(await prisma.registroDeAuditoria.count({ where: { operacion: 'API-INV-10', resultado: 'EXITO', actorId: pro.id } })).toBe(3);
  });
});

describe('TEST-INVG-028 — el grupo vencido', () => {
  it('se ve como EXPIRED; usarlo, anularlo o anular un área es 422 INVITATION_EXPIRED; la base no admite resolverlo', async () => {
    const pro = await prepararProfesional(app, 'invg-vencido', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-vencido');
    const vencido = await grupoEnLaBase(pro, ['NUTRICION', 'ANTROPOMETRIA']);
    expect((await vista(app, ase, { code: vencido.code })).state).toBe('EXPIRED');
    const uso = await usarGrupo(app, ase, { token: vencido.token }).expect(422);
    expect(uso.body).toEqual({ error: { code: 'INVITATION_EXPIRED', message: 'La invitación venció. Pedile al profesional una nueva.' } });
    expect(codigoDe(await anularGrupo(app, pro.token, vencido.id))).toBe('422 INVITATION_EXPIRED');
    expect(codigoDe(await anularArea(app, pro, vencido.invitaciones[0]!))).toBe('422 INVITATION_EXPIRED');
    expect((await listar(app, pro)).map((i) => [i.state, i.groupId])).toEqual([
      ['EXPIRED', vencido.id],
      ['EXPIRED', vencido.id],
    ]);
    expect(
      await errorDeLaBase(
        `INSERT INTO "resolucion_de_grupo_de_invitaciones" ("grupo_id", "tipo", "actor_id", "procedencia", "momento_de_ocurrencia") VALUES ($1::uuid, 'ANULADO', $2::uuid, '{}'::jsonb, now())`,
        vencido.id,
        pro.id,
      ),
    ).toMatch(/mientras está vigente/);
  });
});

describe('TEST-INVG-029 — lo que sostiene la base', () => {
  it('solo se agrega, huellas, 7 días, un área por grupo, el mismo vencimiento, SALTEADA coherente y un código sin repetir entre las dos tablas', async () => {
    const pro = await prepararProfesional(app, 'invg-base', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-base');
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    const suelta = InvitacionCreadaResponseSchema.parse((await conSesion(app, pro.token).post(SUELTAS).send({ scope: { code: 'NUTRICION' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }).expect(201)).body).data;
    const nuevoGrupo = (hashToken: string, hashCodigo: string, vence = "now() + interval '7 days'", profesional = pro.id) =>
      errorDeLaBase(
        `INSERT INTO "grupo_de_invitaciones" ("profesional_id", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
         VALUES ($1::uuid, $2, $3, '{}'::jsonb, now(), ${vence})`,
        profesional,
        hashToken,
        hashCodigo,
      );

    // Solo se agrega (también frente a TRUNCATE).
    expect(await errorDeLaBase(`UPDATE "grupo_de_invitaciones" SET "vence_en" = "vence_en" WHERE "id" = $1::uuid`, g.groupId)).toMatch(/grupo_de_invitaciones es append-only/);
    expect(await errorDeLaBase(`DELETE FROM "grupo_de_invitaciones" WHERE "id" = $1::uuid`, g.groupId)).toMatch(/grupo_de_invitaciones es append-only/);
    expect(await errorDeLaBase(`TRUNCATE "resolucion_de_grupo_de_invitaciones"`)).not.toBe('sin error');
    // Huellas en hexadecimal y distintas; 7 días como máximo; quien invita es profesional.
    expect(await nuevoGrupo('no-es-una-huella', hex())).toMatch(/grupo_de_invitaciones_solo_hashes/);
    const misma = hex();
    expect(await nuevoGrupo(misma, misma)).toMatch(/grupo_de_invitaciones_solo_hashes/);
    expect(await nuevoGrupo(hex(), hex(), "now() + interval '8 days'")).toMatch(/grupo_de_invitaciones_vigencia/);
    expect(await nuevoGrupo(hex(), hex(), "now() + interval '7 days'", ase.id)).toMatch(/no tiene perfil profesional/);
    // Un código no se repite entre las dos tablas.
    expect(await nuevoGrupo(huella(suelta.token), hex())).toMatch(/la huella ya es de una invitación/);
    expect(await nuevoGrupo(hex(), huella(suelta.code.replace('-', '')))).toMatch(/la huella ya es de una invitación/);
    const nuevaInvitacion = (grupoId: string | null, alcance: Alcance, hashToken = hex(), vence = 'g."vence_en"') =>
      errorDeLaBase(
        `INSERT INTO "invitacion_de_vinculo" ("grupo_id", "profesional_id", "alcance", "finalidad", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
         SELECT $1::uuid, g."profesional_id", $2::"Alcance", $3::"Finalidad", $4, $5, '{}'::jsonb, g."momento_de_ocurrencia", ${vence}
           FROM "grupo_de_invitaciones" g WHERE g."id" = $6::uuid`,
        grupoId,
        alcance,
        FINALIDAD_DE_ALCANCE[alcance],
        hashToken,
        hex(),
        g.groupId,
      );
    expect(await nuevaInvitacion(null, 'ENTRENAMIENTO', huella(g.token))).toMatch(/la huella ya es de un grupo/);
    // Un área por grupo, y el mismo vencimiento que su grupo.
    expect(await nuevaInvitacion(g.groupId, 'NUTRICION')).toMatch(/23505.*Key \(grupo_id, alcance\)/s);
    expect(await nuevaInvitacion(g.groupId, 'ENTRENAMIENTO', hex(), `g."vence_en" - interval '1 hour'`)).toMatch(/el mismo vencimiento/);

    // SALTEADA coherente: con su motivo (y solo ella), sin solicitud, y solo con el grupo usado por esa misma persona.
    const resolucion = (invitacionId: string, tipo: string, motivo: string | null, actor = ase.id) =>
      errorDeLaBase(
        `INSERT INTO "resolucion_de_invitacion" ("invitacion_id", "tipo", "actor_id", "motivo_del_salteo", "procedencia", "momento_de_ocurrencia")
         VALUES ($1::uuid, $2::"TipoDeResolucionDeInvitacion", $3::uuid, $4::"MotivoDelSalteo", '{}'::jsonb, now())`,
        invitacionId,
        tipo,
        actor,
        motivo,
      );
    const [nutricion, antropometria] = g.invitations;
    // (El disparador corre antes que el CHECK: una SALTEADA sin motivo la frena él; el CHECK se ve con REVOCADA y motivo.)
    expect(await resolucion(nutricion!.invitationId, 'SALTEADA', null)).not.toBe('sin error');
    expect(await resolucion(nutricion!.invitationId, 'REVOCADA', 'VINCULO_VIGENTE', pro.id)).toMatch(/resolucion_de_invitacion_motivo_segun_tipo/);
    expect(await resolucion(nutricion!.invitationId, 'SALTEADA', 'VINCULO_VIGENTE')).toMatch(/solo con el grupo usado por esa misma persona/);
    expect(await resolucion(suelta.invitationId, 'SALTEADA', 'VINCULO_VIGENTE')).toMatch(/una invitación suelta no se saltea/);
    // La resolución del grupo: lo anula su profesional; lo usa otra persona.
    const delGrupo = (tipo: string, actor: string) =>
      errorDeLaBase(
        `INSERT INTO "resolucion_de_grupo_de_invitaciones" ("grupo_id", "tipo", "actor_id", "procedencia", "momento_de_ocurrencia") VALUES ($1::uuid, $2::"TipoDeResolucionDeGrupo", $3::uuid, '{}'::jsonb, now())`,
        g.groupId,
        tipo,
        actor,
      );
    expect(await delGrupo('ANULADO', ase.id)).toMatch(/solo el profesional que lo creó/);
    expect(await delGrupo('USADO', pro.id)).toMatch(/no usa su propio grupo/);
    // Con el grupo usado por otra persona, esta no saltea un área: la base pide el grupo usado por ella misma.
    const otra = await prepararAsesorado(app, 'invg-base-otra');
    await prisma.$executeRawUnsafe(
      `INSERT INTO "resolucion_de_grupo_de_invitaciones" ("grupo_id", "tipo", "actor_id", "procedencia", "momento_de_ocurrencia") VALUES ($1::uuid, 'USADO', $2::uuid, '{}'::jsonb, now())`,
      g.groupId,
      otra.id,
    );
    expect(await resolucion(antropometria!.invitationId, 'SALTEADA', 'VINCULO_VIGENTE')).toMatch(/solo con el grupo usado por esa misma persona/);
    expect(await resolucion(antropometria!.invitationId, 'SALTEADA', 'VINCULO_VIGENTE', otra.id)).toBe('sin error');
  });
});

describe('TEST-INVG-030 — las sueltas, por API-INV-04 y 05 y por API-INV-08 y 09', () => {
  it('una suelta se ve y se usa también por API-INV-08 y 09, con su estado y sus reglas; Antropometría sola sigue sirviendo', async () => {
    const pro = await prepararProfesional(app, 'invg-sueltas', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-sueltas', { a3: true });
    const suelta = async (alcance: Alcance) =>
      InvitacionCreadaResponseSchema.parse((await conSesion(app, pro.token).post(SUELTAS).send({ scope: { code: alcance }, purpose: FINALIDAD_DE_ALCANCE[alcance] }).expect(201)).body).data;

    // Antropometría sola, por la APK nueva: la regla de acompañar es del grupo.
    const antropometria = await suelta('ANTROPOMETRIA');
    expect(await vista(app, ase, { token: antropometria.token })).toEqual({
      professional: { displayName: 'Profesional sintético invg-sueltas' },
      areas: [{ scope: { code: 'ANTROPOMETRIA', label: 'Antropometría' }, purpose: 'EVALUACION_ANTROPOMETRICA', status: 'TO_REQUEST' }],
      expiresAt: antropometria.expiresAt,
      state: 'PENDING',
      usedByYou: false,
    });
    const u = await usado(usarGrupo(app, ase, { code: antropometria.code }), 201);
    expect(u.requests.map((r) => [r.scope.code, r.deduplicated])).toEqual([['ANTROPOMETRIA', false]]);
    expect(await prisma.resolucionDeInvitacion.findUniqueOrThrow({ where: { invitacionId: antropometria.invitationId } })).toMatchObject({ tipo: 'USADA', solicitudDeVinculoId: u.requests[0]!.relationshipRequestId });
    // API-INV-04 la ve usada; API-INV-08 también.
    expect((await request(app.getHttpServer()).post(`${SUELTAS}/preview`).set('Authorization', `Bearer ${ase.token}`).send({ token: antropometria.token }).expect(200)).body.data.state).toBe('USED');
    expect((await vista(app, ase, { token: antropometria.token })).state).toBe('USED');
    expect(codigoDe(await usarGrupo(app, ase, { token: antropometria.token }))).toBe('422 INVITATION_USED');

    // Con vínculo vigente en su área: el 409 de siempre, por las dos.
    await vinculoCompleto(app, pro, ase, 'NUTRICION');
    const nutricion = await suelta('NUTRICION');
    expect(codigoDe(await usarGrupo(app, ase, { token: nutricion.token }))).toBe('409 RESOURCE_CONFLICT');
    expect(codigoDe(await conSesion(app, ase.token).post(`${SUELTAS}/claim`).send({ token: nutricion.token }))).toBe('409 RESOURCE_CONFLICT');
    // Y API-INV-05 sigue igual con las sueltas (la APK vigente).
    const otra = await prepararAsesorado(app, 'invg-sueltas-2');
    expect(codigoDe(await conSesion(app, otra.token).post(`${SUELTAS}/claim`).send({ code: nutricion.code }))).toBe('201');
  });
});

describe('TEST-INVG-031 — la idempotencia de API-INV-06 y 09', () => {
  it('el reintento con la misma clave responde lo mismo, sin guardar el token ni el código en ningún lado', async () => {
    const pro = await prepararProfesional(app, 'invg-idem', ['NUTRICION', 'ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'invg-idem');
    const clave = claveDeIdempotencia();
    const creado = GrupoDeInvitacionesCreadoResponseSchema.parse((await crearGrupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO'], clave).expect(201)).body);
    expect((await crearGrupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO'], clave).expect(201)).body).toEqual(creado);
    expect(await prisma.grupoDeInvitaciones.count({ where: { profesionalId: pro.id } })).toBe(1);
    expect(await prisma.invitacionDeVinculo.count({ where: { profesionalId: pro.id } })).toBe(2);
    expect(codigoDe(await crearGrupo(app, pro, ['NUTRICION'], clave))).toBe('409 IDEMPOTENCY_KEY_REUSED');

    const claveDeUso = claveDeIdempotencia();
    const u = await usarGrupo(app, ase, { token: creado.data.token }, claveDeUso).expect(201);
    expect((await usarGrupo(app, ase, { token: creado.data.token }, claveDeUso).expect(201)).body).toEqual(u.body);
    expect(codigoDe(await usarGrupo(app, ase, { code: creado.data.code }, claveDeUso))).toBe('409 IDEMPOTENCY_KEY_REUSED');
    expect(await prisma.solicitudDeVinculo.count({ where: { profesionalId: pro.id } })).toBe(2);

    // Ni la fila, ni el registro de idempotencia, ni la auditoría guardan el token o el código.
    const codigo = creado.data.code.replace('-', '');
    const [texto] = await prisma.$queryRaw<{ fila: string; idempotencia: string; auditoria: string }[]>`
      SELECT (SELECT row_to_json(g)::text FROM "grupo_de_invitaciones" g WHERE g."id" = ${creado.data.groupId}::uuid) AS "fila",
             (SELECT string_agg(ri."cuerpo"::text || ri."huella", '|') FROM "registro_de_idempotencia" ri WHERE ri."ambito" IN (${pro.id}, ${ase.id})) AS "idempotencia",
             (SELECT string_agg(row_to_json(a)::text, '|') FROM "registro_de_auditoria" a WHERE a."actor_id" IN (${pro.id}::uuid, ${ase.id}::uuid)) AS "auditoria"`;
    for (const t of [texto!.fila, texto!.idempotencia, texto!.auditoria]) {
      expect(t).not.toContain(creado.data.token);
      expect(t).not.toContain(codigo);
      expect(t).not.toContain(creado.data.code);
    }
  });
});

describe('TEST-INVG-032 — API-CMP-01 y 02 con varios componentes', () => {
  it('relationshipIds: de 1 a 3, sin repetir, de la persona y del mismo profesional; la respuesta los trae solo si se pidieron así', async () => {
    const pro = await prepararProfesional(app, 'invg-cmp', ['NUTRICION', 'ENTRENAMIENTO']);
    const otro = await prepararProfesional(app, 'invg-cmp-otro', ['ENTRENAMIENTO']);
    const ase = await prepararAsesorado(app, 'invg-cmp');
    const ajena = await prepararAsesorado(app, 'invg-cmp-ajena', { a3: true });
    const g = await grupo(app, pro, ['NUTRICION', 'ENTRENAMIENTO']);
    const u = await usado(usarGrupo(app, ase, { token: g.token }), 201);
    const [n, e] = await Promise.all(u.requests.map(async (r) => (await aceptar(app, ase, r.relationshipRequestId, r.version).expect(200)).body.data.relationshipId as string));
    const s = conSesion(app, ase.token);
    const propuesta = async (query: string) => LoQueSePuedeCompartirResponseSchema.parse((await s.get(`/api/v1/me/sharing-proposal${query}`).expect(200)).body).data;

    // Con un solo id en relationshipIds, lo mismo que con relationshipId (y la respuesta los devuelve).
    const uno = await propuesta(`?relationshipIds=${n}`);
    const comoAntes = await propuesta(`?relationshipId=${n}`);
    expect(uno.relationshipIds).toEqual([n]);
    expect(uno.relationshipId).toBeNull();
    expect('relationshipIds' in comoAntes).toBe(false);
    expect(comoAntes.relationshipId).toBe(n);
    expect({ version: uno.version, items: uno.items, texts: uno.texts }).toEqual({ version: comoAntes.version, items: comoAntes.items, texts: comoAntes.texts });
    expect('relationshipIds' in (await propuesta(''))).toBe(false);

    // Los dos: un B2 por área y los hábitos una sola vez.
    const dos = await propuesta(`?relationshipIds=${n},${e}`);
    expect(dos.items.filter((i) => i.kind === 'AREA_CONSENT')).toHaveLength(2);
    expect(dos.items.filter((i) => i.kind === 'HABITS')).toHaveLength(1);

    // Los errores: los dos a la vez, vacío, repetido, más de 3 → 400; ajeno o inexistente → 404; de otro profesional → 400.
    const codigo = async (query: string) => codigoDe(await s.get(`/api/v1/me/sharing-proposal${query}`));
    expect(await codigo(`?relationshipId=${n}&relationshipIds=${e}`)).toBe('400 INVALID_REQUEST');
    expect(await codigo('?relationshipIds=')).toBe('400 INVALID_REQUEST');
    expect(await codigo(`?relationshipIds=${n},${n}`)).toBe('400 INVALID_REQUEST');
    expect(await codigo(`?relationshipIds=${n},${e},${randomUUID()},${randomUUID()}`)).toBe('400 INVALID_REQUEST');
    expect(await codigo(`?relationshipIds=${n},${randomUUID()}`)).toBe('404 RESOURCE_NOT_FOUND');
    const deLaAjena = (await vinculoCompleto(app, pro, ajena, 'NUTRICION')).vinculoId;
    expect(await codigo(`?relationshipIds=${n},${deLaAjena}`)).toBe('404 RESOURCE_NOT_FOUND');
    const solicitudDelOtro = (await solicitar(app, otro, ase.id, 'ENTRENAMIENTO').expect(201)).body.data.relationshipRequestId as string;
    const delOtro = (await aceptar(app, ase, solicitudDelOtro).expect(200)).body.data.relationshipId as string;
    const deOtroProfesional = await s.get(`/api/v1/me/sharing-proposal?relationshipIds=${n},${delOtro}`).expect(400);
    expect(deOtroProfesional.body.error.details.issues).toEqual([{ code: 'RELATIONSHIPS_OF_DIFFERENT_PROFESSIONALS', path: 'relationshipIds' }]);

    // API-CMP-02 con los mismos componentes: un toque, un B2 por área.
    const actual = await propuesta(`?relationshipIds=${n},${e}`);
    expect(codigoDe(await s.post('/api/v1/me/sharing-choices').send({ ...eleccion(actual), relationshipId: n }))).toBe('400 INVALID_REQUEST');
    expect(codigoDe(await s.post('/api/v1/me/sharing-choices').send({ ...eleccion(actual), relationshipIds: [n, delOtro] }))).toBe('400 INVALID_REQUEST');
    expect(codigoDe(await s.post('/api/v1/me/sharing-choices').send({ ...eleccion(actual), relationshipIds: [n, randomUUID()] }))).toBe('404 RESOURCE_NOT_FOUND');
    const dado = await s.post('/api/v1/me/sharing-choices').send(eleccion(actual)).expect(200);
    const tipos = (dado.body.data.given as { kind: string }[]).map((x) => x.kind);
    expect(tipos.filter((t) => t === 'AREA_CONSENT')).toHaveLength(2);
    const vinculos = ListaDeVinculosResponseSchema.parse((await conSesion(app, pro.token).get('/api/v1/me/relationships').expect(200)).body).data.filter((x) => x.advisee.identityId === ase.id);
    expect(vinculos.map((x) => x.consentState)).toEqual(['ACTIVE', 'ACTIVE']);
  });
});

describe('TEST-INVG-033 — API-INV-08 usedByYou: quien lo usó vuelve a sus solicitudes', () => {
  it('usado y sin aceptar todo: quien lo usó ve USED con usedByYou true; otra persona ve USED con false; anulado o pendiente, false', async () => {
    const pro = await prepararProfesional(app, 'invg-usado-por-vos', ['NUTRICION', 'ANTROPOMETRIA']);
    const ase = await prepararAsesorado(app, 'invg-usado-por-vos');
    const otra = await prepararAsesorado(app, 'invg-usado-por-vos-otra');
    const g = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    expect((await vista(app, ase, { token: g.token })).usedByYou).toBe(false);
    const u = await usado(usarGrupo(app, ase, { code: g.code }), 201);
    // Cierra la app antes de aceptar: al volver a abrir el enlace, sus solicitudes la esperan.
    const propia = await vista(app, ase, { token: g.token });
    expect([propia.state, propia.usedByYou]).toEqual(['USED', true]);
    expect(propia.areas.map((a) => `${a.scope.code} ${a.status}`)).toEqual(['NUTRICION PENDING_REQUEST', 'ANTROPOMETRIA PENDING_REQUEST']);
    // Otra persona: el mismo USED, sin enterarse de quién lo usó.
    const ajena = await vista(app, otra, { code: g.code });
    expect([ajena.state, ajena.usedByYou]).toEqual(['USED', false]);
    expect(JSON.stringify(ajena)).not.toContain(ase.id);
    // Aceptada una, sigue siendo de ella.
    await aceptar(app, ase, u.requests[0]!.relationshipRequestId, u.requests[0]!.version).expect(200);
    expect((await vista(app, ase, { token: g.token })).usedByYou).toBe(true);

    // Una suelta: lo mismo, con el actor de su resolución.
    const suelta = InvitacionCreadaResponseSchema.parse(
      (await conSesion(app, pro.token).post(SUELTAS).send({ scope: { code: 'ANTROPOMETRIA' }, purpose: 'EVALUACION_ANTROPOMETRICA' }).expect(201)).body,
    ).data;
    await usado(usarGrupo(app, otra, { token: suelta.token }), 201);
    expect([(await vista(app, otra, { token: suelta.token })).usedByYou, (await vista(app, ase, { code: suelta.code })).usedByYou]).toEqual([true, false]);

    // Anulado: false para todos.
    const anulado = await grupo(app, pro, ['NUTRICION', 'ANTROPOMETRIA']);
    await anularGrupo(app, pro.token, anulado.groupId).expect(200);
    const v = await vista(app, ase, { token: anulado.token });
    expect([v.state, v.usedByYou]).toEqual(['REVOKED', false]);
  });
});
