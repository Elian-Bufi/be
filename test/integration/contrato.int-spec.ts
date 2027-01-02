/**
 * TEST-CT — el runtime no emite nada que el contrato no declare.
 * - WP-02: TEST-CT-ACC-01…05 · TEST-CT-P1-ACC-P1-03 · CON-05.
 * - WP-03: TEST-CT-REL-01…09 · TEST-CT-CON-01…04, 06…08 · TEST-CT-DSH-03 (parcial).
 * - WP-04: TEST-CT-NUT-01…21 · TEST-CT-INT-NUT-01 · la lista propia de ingestas (DL-055).
 * - WP-05: TEST-CT-ANT-01, 03, 05 a 12, la evolución propia, y MTH-01/02 con CAL-01 a 04.
 * - WP-06: TEST-CT-TRN por tramos; lo que todavía no tiene servicio figura en EN_CONSTRUCCION.
 * - WP-07: TEST-CT-FRM-01 a 08 (catálogo, Solicitud, Respuesta, rectificación).
 * - WP-08: TEST-CT-INT-NUT-02/03 y TEST-CT-INT-TRN-02/03, contra un proveedor falso local (D-H).
 * - WP-NUTRICION-RECETAS: las familias REC (DL-119), MED (DL-120) e ING (DL-121), con las rutas firmadas de MED-02 y 04.
 * - WP-ENTRENAMIENTO-SERIES: las familias SER (DL-122), TIE (DL-124) y EJE (DL-123), y MED con la imagen de un ejercicio.
 * - Precierre del 2026-10-06: EVIDENCIA_VISUAL (EVI-01 a 04, DL-125), y MED-01 con la exigencia activa, en una segunda app
 *   con el mismo observador.
 * - WP-INVITACION: la familia INV (DL-136), con la invitación vencida escrita directo en la base.
 * - WP-ACCESO-GOOGLE: la familia GOO (DL-138) contra un Google falso local, y el 503 en una segunda app sin client IDs.
 * - WP-NOTAS-DE-COORDINACION: API-CRD-01 (09 §11.6) y sus dos variantes, CRD-01-LISTA y CRD-01-PROPIA (DL-140).
 * - WP-ADMINISTRACION: la familia ADM (DL-155), con un administrador incorporado por el comando interno y su autenticador.
 * - WP-TABLERO-ALTA-GAMA: API-DSH-02, la cola de revisiones (09 v0.11 §14; DL-163 D-6; TB-14), y API-PLN-07 y API-PLE-05,
 *   descartar un borrador de plan que nunca se activó (DL-163 D-21; TB-47).
 *   Y la familia RES, lo que la persona comparte de otras áreas, el plan del otro y el pedido (DL-163 D-13, ampliada;
 *   TB-52 a TB-56).
 * - WP-GRAFICOS (GR-27): la familia GRF, los enfoques del profesional y dónde los elige (DL-174).
 * - WP-USO-FINAL (UF-11): la familia MFA, el segundo factor del profesional sobre su sesión común (DL-169); desde DL-177, sin exigencia.
 * - WP-USO-FINAL (UF-04): API-ADM-14 y 15, la entrada de los profesionales reales y su nombre profesional (DL-169).
 * - DL-210: la familia SPR, el pedido para ser profesional desde la cuenta y su resolución en Administración.
 * - WP-USO-FINAL (UF-03): API-ACC-P1-01 y 02 y API-ADM-18, recuperar el acceso y la recuperación asistida (DL-169).
 * - WP-USO-FINAL (UF-07): API-SOP-01, el canal de ayuda y contacto (DL-169).
 * - WP-USO-FINAL (UF-05): API-ACC-08, aceptar la versión vigente de los términos o de la privacidad (DL-169).
 * - DL-208: API-ACC-10, el sexo para los cálculos y el teléfono celular del perfil propio.
 * - RF-068 y RF-004: las familias INC y MET, las incidencias y los métodos de acceso de la cuenta propia (DL-172).
 * - WP-PULIDO-GRANDES (DL-173): API-TRN-25 y sus variantes LISTA y PROPIA (PG-15) y la familia NPP (PG-16).
 * - WP-PLANTILLAS-DE-ENTRENAMIENTO (DL-182): API-TPL-06 a 14, la preparación de una plantilla sin persona.
 * - DL-266: API-TPN-06 a 13, lo mismo para una plantilla de comidas.
 * - WP-EVALUACION-Y-FORMULARIOS (DL-185): API-EVF-01 a 04, los formularios vinculados a la evaluación inicial.
 * - WP-OBJETIVO-Y-CALCULADOR (DL-186): la familia OBC, el objetivo con una toma de referencia y el calculador de macros.
 * - WP-RECETARIO-E-IMAGENES (DL-191): la familia RCT, el Recetario de BE, y MED-03 con la variante.
 * - WP-INFORME-REVISION (DL-236): la familia INF, en una segunda app con el interruptor prendido y el mismo observador.
 * Un observador registra cada respuesta real (método, ruta, status, código). Después se exige que todo par
 * (status, código) esté declarado para esa operación en `OPERACIONES`, la misma fuente que genera
 * `docs/api/openapi.json` (09v7 T21).
 */
import type { INestApplication } from '@nestjs/common';
import { CAPACIDAD_FOTOS_DE_CHEQUEO, CAPACIDAD_RENOVACION_DE_SESION, CESION_DE_LA_FOTO, VERSION_VIGENTE, codificarOcurrencia } from '@be/domain';
import { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { erroresDeclarados, OPERACIONES, operacionDe } from '../../packages/domain/src/openapi';
import { incorporarAdministrador } from '../../apps/api/src/administracion/incorporacion';
import { TokensService } from '../../apps/api/src/sesion/tokens.service';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { VerificacionService } from '../../apps/api/src/profesional/verificacion.service';
import { adm, administradorListo, codigoQueNoVale, codigoTotp, primerFactor, profesionalPendiente } from './soporte-administracion';
import {
  appDePrueba,
  claveDeIdempotencia,
  conSesion,
  correoSintetico,
  entornoDePrueba,
  CREDENCIAL_SINTETICA,
  cuerpoDeCierre,
  cuerpoDeRegistro,
  login,
  NOMBRE_SINTETICO,
  OTRA_CREDENCIAL_SINTETICA,
  registrar,
  registrarOk,
  tokenDe,
  transicionPorServicio,
} from './soporte-api';
import { a3Vigente, aceptar, dashboard, finalizar, pausar, prepararAsesorado, prepararProfesional, solicitar, versionDeVinculo, vinculoCompleto } from './soporte-vinculo';
import { CATALOGO_DEMO, circuitoAntropometrico } from './soporte-antropometria';
import { randomBytes, randomUUID } from 'node:crypto';
import { huellaDeSecretoDeInvitacion } from '../../apps/api/src/vinculo/invitaciones.service';
import {
  activar,
  circuitoListoParaPlanificar,
  crearBorrador,
  cuerpoDeEvaluacion,
  cuerpoDeObjetivo,
  cuerpoDeRevision,
  estructura,
  circuitoConPlanActivo,
  patchConSesion,
  registrarComida,
  registrarLibre,
} from './soporte-nutricion';
import { ProcesoService } from '../../apps/api/src/proceso/proceso.service';
import { fechaLocalEn, ZONA_POR_DEFECTO } from '../../apps/api/src/nutricion/zona';
import {
  activarPlanDeEntrenamiento,
  CATALOGO_DE_EJERCICIOS,
  circuitoConPlanDeEntrenamientoActivo,
  circuitoDeEntrenamiento,
  circuitoListoParaPlanificarEntrenamiento,
  crearBorradorDeEntrenamiento,
  cuerpoDeEvaluacionDeEntrenamiento,
  cuerpoDeObjetivoDeEntrenamiento,
  estructuraDeEntrenamiento,
} from './soporte-entrenamiento';
import { levantarProveedorFalso, OFF, WGER, type ProveedorFalso } from './soporte-proveedores';
import { circuitoV2, conAgua, fri, RESPUESTAS_V2 } from './soporte-formularios-v2';
import { catalogoDePlantillas, sembrarAntecedentesDeP0, sembrarCopiaDeLaVersion, VERSION_HABITOS_V1 } from './soporte-plantillas-de-inicio';
import { googleDePrueba, idTokenDeGoogle, levantarGoogleFalso, reclamosDeGoogle, subSintetico, type GoogleFalso } from './soporte-google';
import { alimentosUsda, cuerpoDeReceta, estructuraConRecetas, FOTOS, leerContenido, RECETAS, subirBytes, subirImagen } from './soporte-recetas';
import {
  abrirBorrador,
  activar as activarLaDemo,
  asociarImagen,
  borradorDeLaDemo,
  corrida,
  cuerpoDeImagen,
  IMAGENES_DEL_PAQUETE,
  mandarEventos,
  ocurrenciaDeHoy,
  pasosDelEjemplo,
  prescripcionIdDe,
  registrarYConfirmar,
  retirarImagen,
  SESION_DEMO,
  subirImagenDeEjercicio,
} from './soporte-por-serie';

interface Observada {
  metodo: string;
  ruta: string;
  status: number;
  codigo: string | null;
}

const observadas: Observada[] = [];
const prisma = new PrismaClient();
let app: INestApplication;
let proveedor: ProveedorFalso;
let google: GoogleFalso;

/** El observador: cada respuesta real, con su método, su ruta, su status y su código. */
function observar(a: INestApplication): void {
  a.use((req: Request, res: Response, next: NextFunction) => {
    let codigo: string | null = null;
    const json = res.json.bind(res);
    res.json = (cuerpo: unknown) => {
      codigo = (cuerpo as { error?: { code?: string } } | null)?.error?.code ?? null;
      return json(cuerpo);
    };
    res.on('finish', () => observadas.push({ metodo: req.method.toLowerCase(), ruta: req.originalUrl.split('?')[0], status: res.statusCode, codigo }));
    next();
  });
}

beforeAll(async () => {
  proveedor = await levantarProveedorFalso();
  // DL-138: un Google falso local para la familia GOO; ninguna prueba consulta a Google.
  google = await levantarGoogleFalso();
  // DL-235: con las fotos de chequeo prendidas, para observar la familia FCH (apagada, cada una es el 404 de lo inexistente).
  app = await appDePrueba({ proveedores: { openFoodFactsUrl: proveedor.url, wgerUrl: proveedor.url, presupuestoMs: 1_500 }, ...googleDePrueba(google), fotosDeChequeo: { activas: true, profesionales: null } }, observar);
});
afterAll(async () => {
  await app.close();
  await proveedor.cerrar();
  await google.cerrar();
  await prisma.$disconnect();
});

const CIERRE = '/api/v1/me/account-closure-requests';

it('TEST-CT (WP-02): se ejercitan éxitos y errores de las siete operaciones de identidad y sesiones, las tres del perfil propio (DL-009 y DL-169) y la reanudación del website (DL-147)', async () => {
  const servidor = app.getHttpServer();
  // ACC-01
  const correo = correoSintetico('contrato');
  const clave = claveDeIdempotencia();
  await registrar(app, correo, { clave }).expect(201);
  await registrar(app, correo).expect(409); // REGISTRATION_NOT_AVAILABLE
  await registrar(app, correoSintetico('contrato-otro'), { clave }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await request(servidor).post('/api/v1/registrations').send(cuerpoDeRegistro(correoSintetico('sin-key'))).expect(400);
  await request(servidor).post('/api/v1/registrations?x=1').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeRegistro(correoSintetico('query'))).expect(400);
  await request(servidor).post('/api/v1/registrations').set('Idempotency-Key', claveDeIdempotencia()).send({ ...cuerpoDeRegistro(correoSintetico('campo')), rol: 'X' }).expect(400);
  await request(servidor)
    .post('/api/v1/registrations')
    .set('Idempotency-Key', claveDeIdempotencia())
    .send({ ...cuerpoDeRegistro(correoSintetico('terminos')), termsAcceptance: { versionId: 'vieja' } })
    .expect(422);
  await request(servidor)
    .post('/api/v1/registrations')
    .set('Idempotency-Key', claveDeIdempotencia())
    .send({ ...cuerpoDeRegistro(correoSintetico('privacidad')), privacyAcknowledgement: { versionId: 'vieja' } })
    .expect(422);
  await request(servidor).post('/api/v1/registrations').set('Content-Type', 'application/json').set('Idempotency-Key', claveDeIdempotencia()).send('{no es json').expect(400);
  // DL-169 (UF-D1): sin el nombre, lo que un cliente anterior traduce a «actualizá la app»; en blanco, el error del campo.
  const { profile: _sinNombre, ...sinNombre } = cuerpoDeRegistro(correoSintetico('ct-sin-nombre'));
  await request(servidor).post('/api/v1/registrations').set('Idempotency-Key', claveDeIdempotencia()).send(sinNombre).expect(422); // TERMS_VERSION_NOT_ACCEPTABLE
  await request(servidor)
    .post('/api/v1/registrations')
    .set('Idempotency-Key', claveDeIdempotencia())
    .send({ ...sinNombre, profile: { displayName: '  ' } })
    .expect(422); // VALIDATION_FAILED

  // ACC-02
  await login(app, correo).expect(201);
  await login(app, correo, OTRA_CREDENCIAL_SINTETICA).expect(401);
  await request(servidor).post('/api/v1/auth/sessions').send({ method: 'GOOGLE', identifier: correo, credential: CREDENCIAL_SINTETICA }).expect(400);
  await request(servidor).post('/api/v1/auth/sessions').send({ method: 'LOCAL', identifier: correo, credential: CREDENCIAL_SINTETICA, rol: 'X' }).expect(400);

  // ACC-02-REANUDACION (DL-147): la cookie de reanudación que manda el login del website.
  const entradaWeb = await login(app, correo, CREDENCIAL_SINTETICA, 'WEB').expect(201);
  const cookieWeb = ([] as string[]).concat(entradaWeb.headers['set-cookie'] ?? []).find((c) => c.startsWith('__Secure-be-reanudacion='))?.split(';')[0] ?? '';
  await request(servidor).post('/api/v1/auth/sessions/resume').set('X-BE-Surface', 'WEB').set('Cookie', cookieWeb).expect(200);
  await request(servidor).post('/api/v1/auth/sessions/resume?x=1').set('X-BE-Surface', 'WEB').set('Cookie', cookieWeb).expect(400);
  await request(servidor).post('/api/v1/auth/sessions/resume').set('X-BE-Surface', 'WEB').expect(401); // AUTHENTICATION_REQUIRED

  // ACC-02-RENOVACION (DL-229): la APK que declara la capacidad recibe el secreto de renovación y lo rota.
  const entradaApk = await request(servidor)
    .post('/api/v1/auth/sessions')
    .set('X-BE-Surface', 'APK')
    .set('X-BE-Capabilities', CAPACIDAD_RENOVACION_DE_SESION)
    .send({ method: 'LOCAL', identifier: correo, credential: CREDENCIAL_SINTETICA })
    .expect(201);
  const secretoDeRenovacion = entradaApk.body.data.session.renewal.secret as string;
  const secretoNuevo = (relleno: string) => relleno.repeat(43).slice(0, 43);
  const renovarApk = (cuerpo: object) => request(servidor).post('/api/v1/auth/sessions/renew').set('X-BE-Surface', 'APK').send(cuerpo);
  await renovarApk({ secret: secretoDeRenovacion, nextSecret: secretoNuevo('ct') }).expect(200);
  await renovarApk({ secret: secretoNuevo('ct'), nextSecret: secretoNuevo('ct2'), extra: 1 }).expect(400); // UNKNOWN_FIELD
  await renovarApk({ secret: 'corto', nextSecret: secretoNuevo('ct2') }).expect(400); // INVALID_REQUEST
  await renovarApk({ secret: secretoNuevo('xx'), nextSecret: secretoNuevo('ct2') }).expect(401); // SESSION_INVALID: no es de ninguna sesión
  await request(servidor).post('/api/v1/auth/sessions/renew').send({ secret: secretoNuevo('ct'), nextSecret: secretoNuevo('ct2') }).expect(401); // AUTHENTICATION_REQUIRED: sin la APK

  // ACC-05 · CON-05 · ACC-04 · ACC-03
  const token = await tokenDe(app, correo);
  await conSesion(app, token).get('/api/v1/me').expect(200);
  await conSesion(app, token).get('/api/v1/me?x=1').expect(400);
  await request(servidor).get('/api/v1/me').expect(401);
  await conSesion(app, 'no-es-un-jwt').get('/api/v1/me').expect(401);
  // ACC-06-PROPIA · ACC-06: el nombre visible del perfil propio (DL-009 y DL-040, 2026-10-15)
  await conSesion(app, token).get('/api/v1/me/profile').expect(200);
  await conSesion(app, token).get('/api/v1/me/profile?x=1').expect(400);
  await request(servidor).get('/api/v1/me/profile').expect(401);
  // La cuenta nace con su nombre (v1, DL-169).
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'v1', changes: { displayName: 'Ana Paz' } }).expect(200);
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'v1', changes: { displayName: 'Otra' } }).expect(409); // VERSION_CONFLICT
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'v2', changes: { displayName: '   ' } }).expect(422); // INVALID_PROFILE_DATA
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'v2', changes: { displayName: null } }).expect(422); // INVALID_PROFILE_DATA (no se quita, UF-D3)
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'v1', changes: { displayName: 'Ana', email: 'ana@example.invalid' } }).expect(400); // UNKNOWN_FIELD
  await conSesion(app, token).patch('/api/v1/me/profile').send({ expectedVersion: 'uno', changes: { displayName: 'Ana' } }).expect(400); // INVALID_REQUEST
  await request(servidor).patch('/api/v1/me/profile').send({ expectedVersion: 'v1', changes: { displayName: 'Ana' } }).expect(401);
  // ACC-10: el sexo para los cálculos y el teléfono celular (DL-208).
  const datos = () => conSesion(app, token).patch('/api/v1/me/profile/personal-data');
  await datos().send({ expectedVersion: 'v2', changes: { sex: 'FEMENINO', phone: '+54 9 11 5555-0000' } }).expect(200);
  await datos().send({ expectedVersion: 'v2', changes: { sex: 'MASCULINO' } }).expect(409); // VERSION_CONFLICT
  await datos().send({ expectedVersion: 'v3', changes: { phone: '123' } }).expect(422); // INVALID_PROFILE_DATA (INVALID_PHONE)
  await datos().send({ expectedVersion: 'v3', changes: { sex: 'OTRO' } }).expect(400); // INVALID_REQUEST
  await datos().send({ expectedVersion: 'v3', changes: { sex: 'FEMENINO', email: 'ana@example.invalid' } }).expect(400); // UNKNOWN_FIELD
  await request(servidor).patch('/api/v1/me/profile/personal-data').send({ expectedVersion: 'v3', changes: { sex: 'FEMENINO' } }).expect(401);
  // ACC-07: lo que falta para seguir (DL-169, UF-D4).
  await conSesion(app, token).get('/api/v1/me/pending-steps').expect(200);
  await conSesion(app, token).get('/api/v1/me/pending-steps?x=1').expect(400);
  await request(servidor).get('/api/v1/me/pending-steps').expect(401);
  await conSesion(app, token).get('/api/v1/me/health-data-consent-requirement').expect(200);
  await conSesion(app, token).get('/api/v1/me/health-data-consent-requirement?x=1').expect(400);
  await request(servidor).get('/api/v1/me/health-data-consent-requirement').expect(401);
  await conSesion(app, token).delete('/api/v1/auth/sessions?x=1').expect(400);
  await conSesion(app, token).delete('/api/v1/auth/sessions').expect(204);
  await conSesion(app, token).delete('/api/v1/auth/sessions').expect(401); // SESSION_REVOKED
  await conSesion(app, token).get('/api/v1/me').expect(401); // SESSION_REVOKED
  await request(servidor).delete('/api/v1/auth/sessions').expect(401);
  const otro = await tokenDe(app, correo);
  await conSesion(app, otro).delete('/api/v1/auth/sessions/current?x=1').expect(400);
  await conSesion(app, otro).delete('/api/v1/auth/sessions/current').expect(204);
  await conSesion(app, otro).delete('/api/v1/auth/sessions/current').expect(204);
  await request(servidor).delete('/api/v1/auth/sessions/current').expect(401);
  await conSesion(app, 'no-es-un-jwt').delete('/api/v1/auth/sessions/current').expect(401);

  // ACC-P1-03
  const t = await tokenDe(app, correo);
  await request(servidor).post(CIERRE).set('Authorization', `Bearer ${t}`).send(cuerpoDeCierre()).expect(400); // sin key
  await conSesion(app, t).post(CIERRE).send(cuerpoDeCierre({ borrarTodo: true })).expect(400);
  await conSesion(app, t).post(CIERRE).send(cuerpoDeCierre({ confirmed: false })).expect(422);
  await request(servidor).post(CIERRE).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpoDeCierre()).expect(401);
  const id = (await conSesion(app, t).get('/api/v1/me').expect(200)).body.data.identityId as string;
  const { version } = await prisma.controlDeSesion.findUniqueOrThrow({ where: { identidadId: id } });
  const vieja = await prisma.sesion.create({
    data: { identidadId: id, momentoDeOcurrencia: new Date(Date.now() - 11 * 60_000), expiraEn: new Date(Date.now() + 3600_000), versionDeControl: version },
  });
  const tokenViejo = app.get(TokensService).firmar({ sub: id, sid: vieja.id, tv: version }, vieja.expiraEn);
  await conSesion(app, tokenViejo).post(CIERRE).send(cuerpoDeCierre()).expect(403);
  const claveDeCierre = claveDeIdempotencia();
  await conSesion(app, t).post(CIERRE, claveDeCierre).send(cuerpoDeCierre()).expect(201);
  await conSesion(app, t).post(CIERRE, claveDeCierre).send(cuerpoDeCierre({ consequencesAcknowledgement: { versionId: VERSION_VIGENTE.TERMINOS.id } })).expect(409);
});


it('TEST-CT (WP-03): se ejercitan éxitos y errores de REL, CON y DSH-03', async () => {
  const servidor = app.getHttpServer();
  const pn = await prepararProfesional(app, 'ct', ['NUTRICION']);
  const pt = await prepararProfesional(app, 'ct-t', ['ENTRENAMIENTO']);
  const a01 = await prepararAsesorado(app, 'ct', { a3: true });
  const a02 = await prepararAsesorado(app, 'ct-2');

  // REL-01
  const clave = claveDeIdempotencia();
  const creada = await solicitar(app, pn, a01.id, 'NUTRICION', clave).expect(201);
  const solicitudId = creada.body.data.relationshipRequestId as string;
  await solicitar(app, pn, a01.id, 'NUTRICION').expect(200); // equivalente pendiente (REG-06-44)
  await solicitar(app, pn, a02.id, 'NUTRICION', clave).expect(409); // IDEMPOTENCY_KEY_REUSED
  await request(servidor).post('/api/v1/relationship-requests').set('Authorization', `Bearer ${pn.token}`).send({}).expect(400); // sin key
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: a01.id }, scope: { code: 'NUTRICION' }, purpose: 'x', rol: 'PRO' }).expect(400);
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: '00000000-0000-4000-8000-000000000000' }, scope: { code: 'NUTRICION' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }).expect(404);
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: a02.id }, scope: { code: 'NUTRICION' }, purpose: '' }).expect(422); // PURPOSE_REQUIRED
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: a02.id }, scope: { code: 'PSICOLOGIA' }, purpose: 'x' }).expect(422); // SCOPE_NOT_AVAILABLE
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: pn.id }, scope: { code: 'NUTRICION' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }).expect(422); // COUNTERPART_NOT_ELIGIBLE
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: a02.id }, scope: { code: 'NUTRICION' }, purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' }).expect(422); // VALIDATION_FAILED
  await conSesion(app, pn.token).post('/api/v1/relationship-requests').send({ target: { type: 'ADVISEE', identityId: a02.id }, scope: { code: 'ENTRENAMIENTO' }, purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' }).expect(422); // SCOPE_NOT_AVAILABLE: no verificado
  await request(servidor).post('/api/v1/relationship-requests').set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);

  // REL-02
  await conSesion(app, a01.token).get('/api/v1/me/relationship-requests').expect(200);
  await conSesion(app, a01.token).get('/api/v1/me/relationship-requests?state=PENDIENTE&limit=5').expect(200);
  await conSesion(app, a01.token).get('/api/v1/me/relationship-requests?orden=asc').expect(400);
  await conSesion(app, a01.token).get('/api/v1/me/relationship-requests?cursor=basura').expect(400); // INVALID_CURSOR
  await request(servidor).get('/api/v1/me/relationship-requests').expect(401);

  // REL-03 / REL-04
  await aceptar(app, pn, solicitudId).expect(404); // el profesional no acepta por el asesorado
  await aceptar(app, a01, solicitudId, 'v9').expect(409); // VERSION_CONFLICT
  const claveDeAceptar = claveDeIdempotencia();
  const aceptada = await aceptar(app, a01, solicitudId, 'v1', claveDeAceptar).expect(200);
  const vinculoId = aceptada.body.data.relationshipId as string;
  await aceptar(app, a01, solicitudId, 'v1', claveDeAceptar).expect(200); // replay idempotente
  await conSesion(app, a01.token).post(`/api/v1/relationship-requests/${solicitudId}/accept`, claveDeAceptar).send({ expectedVersion: 'v2' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await aceptar(app, a01, solicitudId, 'v2').expect(422); // ya ACEPTADA
  await conSesion(app, a01.token).post(`/api/v1/relationship-requests/${solicitudId}/accept`).send({ expectedVersion: 'uno' }).expect(400);
  const paraRechazar = await solicitar(app, pt, a01.id, 'ENTRENAMIENTO').expect(201);
  const rechazoId = paraRechazar.body.data.relationshipRequestId as string;
  await conSesion(app, a01.token).post(`/api/v1/relationship-requests/${rechazoId}/reject`).send({ expectedVersion: 'v7' }).expect(409);
  await conSesion(app, a01.token).post(`/api/v1/relationship-requests/${rechazoId}/reject`).send({ expectedVersion: 'v1' }).expect(200);
  await conSesion(app, a01.token).post(`/api/v1/relationship-requests/${rechazoId}/reject`).send({ expectedVersion: 'v2' }).expect(422);
  await conSesion(app, pt.token).post(`/api/v1/relationship-requests/${rechazoId}/reject`).send({ expectedVersion: 'v2' }).expect(404);
  await solicitar(app, pn, a01.id, 'NUTRICION').expect(409); // RESOURCE_CONFLICT: ya hay vínculo vigente

  // REL-05 / REL-06
  await conSesion(app, pn.token).get('/api/v1/me/relationships').expect(200);
  await conSesion(app, a01.token).get('/api/v1/me/relationships?scope=NUTRICION&state=ACEPTADO').expect(200);
  await conSesion(app, a01.token).get('/api/v1/me/relationships?scope=PSICOLOGIA').expect(400);
  await conSesion(app, a01.token).get(`/api/v1/relationships/${vinculoId}`).expect(200);
  await conSesion(app, a02.token).get(`/api/v1/relationships/${vinculoId}`).expect(404);
  await conSesion(app, a01.token).get(`/api/v1/relationships/${vinculoId}?x=1`).expect(400);

  // CON-01 / CON-02 / CON-03
  await conSesion(app, pn.token).get(`/api/v1/relationships/${vinculoId}/consent-requirements`).expect(404);
  const requisitos = await conSesion(app, a01.token).get(`/api/v1/relationships/${vinculoId}/consent-requirements`).expect(200);
  const versionB2 = requisitos.body.data.consentVersion.id as string;
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: 'terminos-2026-09-demo' }).expect(409); // CONSENT_VERSION_STALE
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: versionB2, professionalId: pn.id }).expect(400);
  await conSesion(app, pn.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: versionB2 }).expect(404);
  const otorgado = await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: versionB2 }).expect(201);
  const consentId = otorgado.body.data.consentId as string;
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: versionB2 }).expect(200); // ya vigente con esa versión
  await conSesion(app, a01.token).get('/api/v1/me/consents').expect(200);
  await conSesion(app, a01.token).get('/api/v1/me/consents?state=VIGENTE').expect(400);

  // DSH-03
  await dashboard(app, pn, a01.id).expect(200);
  await conSesion(app, pn.token).get(`/api/v1/advisees/${a01.id}/dashboard?periodStart=2026-09-01T00:00:00Z&periodEnd=2026-09-30T00:00:00Z`).expect(200);
  await conSesion(app, pn.token).get(`/api/v1/advisees/${a01.id}/dashboard?periodStart=ayer`).expect(400);
  await dashboard(app, pt, a01.id).expect(404);
  await request(servidor).get(`/api/v1/advisees/${a01.id}/dashboard`).expect(401);

  // DSH-04 (cartera del profesional, DL-107): éxito con y sin filtros; query inválida y cursor inválido; sin sesión.
  await conSesion(app, pn.token).get('/api/v1/me/portfolio').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/portfolio?periodStart=2026-09-01&periodEnd=2026-09-30&domain=nutrition&kind=REVIEW_OVERDUE&limit=5').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/portfolio?periodStart=ayer').expect(400);
  await conSesion(app, pn.token).get('/api/v1/me/portfolio?cursor=%3F%3F').expect(400);
  await request(servidor).get('/api/v1/me/portfolio').expect(401);
  // CAR-02 (DL-252): cómo viene cada persona, de un vistazo.
  await conSesion(app, pn.token).get('/api/v1/me/follow-ups').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/follow-ups?limit=5').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/follow-ups?domain=nutrition').expect(400); // INVALID_REQUEST
  await conSesion(app, pn.token).get('/api/v1/me/follow-ups?cursor=%3F%3F').expect(400); // INVALID_CURSOR
  await request(servidor).get('/api/v1/me/follow-ups').expect(401);

  // DSH-02 (la cola de revisiones, DL-163 D-6; TB-14): éxito con y sin filtros; query inválida y cursor inválido; sin sesión.
  await conSesion(app, pn.token).get('/api/v1/me/review-queue').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/review-queue?domain=NUTRITION&status=ACTIVE_PLAN_WITHOUT_REVIEW&limit=5').expect(200);
  await conSesion(app, pn.token).get('/api/v1/me/review-queue?status=SCORE').expect(400); // INVALID_REQUEST
  await conSesion(app, pn.token).get('/api/v1/me/review-queue?cursor=%3F%3F').expect(400); // INVALID_CURSOR
  await request(servidor).get('/api/v1/me/review-queue').expect(401);

  // REL-07 / REL-08 / REL-09
  const v = await versionDeVinculo(app, a01.token, vinculoId);
  await pausar(app, a01.token, vinculoId, 'v99').expect(409); // VERSION_CONFLICT
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/pause`).send({ expectedVersion: v, reason: 'porque sí' }).expect(400);
  await pausar(app, a02.token, vinculoId, v).expect(404);
  await pausar(app, a01.token, vinculoId, v).expect(200);
  const vPausado = await versionDeVinculo(app, a01.token, vinculoId);
  await pausar(app, a01.token, vinculoId, vPausado).expect(422); // ya PAUSADO
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/consents`).send({ consentVersionId: versionB2 }).expect(422); // RELATIONSHIP_NOT_READY_FOR_CONSENT
  await conSesion(app, pn.token).post(`/api/v1/relationships/${vinculoId}/resume`).send({ expectedVersion: vPausado }).expect(403); // lo pausó el asesorado
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/resume`).send({ expectedVersion: vPausado }).expect(200);
  const vActivo = await versionDeVinculo(app, a01.token, vinculoId);
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/resume`).send({ expectedVersion: vActivo }).expect(422); // ya ACEPTADO

  // CON-04
  await conSesion(app, a02.token).post(`/api/v1/me/consents/${consentId}/revoke`).send({}).expect(404);
  await conSesion(app, a01.token).post(`/api/v1/me/consents/${consentId}/revoke`).send({ motivo: 'x' }).expect(400);
  await conSesion(app, a01.token).post(`/api/v1/me/consents/${consentId}/revoke`).send({}).expect(200);
  await conSesion(app, a01.token).post(`/api/v1/me/consents/${consentId}/revoke`).send({}).expect(200); // REVOKED → REVOKED
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/finalize`).send({ expectedVersion: vActivo, reason: 'OBJETIVO_CUMPLIDO' }).expect(200);
  await conSesion(app, a01.token).post(`/api/v1/relationships/${vinculoId}/finalize`).send({ expectedVersion: 'v99', reason: 'OBJETIVO_CUMPLIDO' }).expect(422); // FINALIZADO es terminal

  // CON-06 / CON-07 / CON-08
  await conSesion(app, a02.token).post('/api/v1/me/health-data-consents').send({ consentVersionId: 'terminos-2026-09-demo' }).expect(422); // HEALTH_DATA_CONSENT_NOT_AVAILABLE
  const claveA3 = claveDeIdempotencia();
  const a3 = await conSesion(app, a02.token).post('/api/v1/me/health-data-consents', claveA3).send({ consentVersionId: VERSION_VIGENTE.DATOS_SALUD_BE.id }).expect(201);
  await conSesion(app, a02.token).post('/api/v1/me/health-data-consents', claveA3).send({ consentVersionId: 'otra-version' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await conSesion(app, a02.token).post('/api/v1/me/health-data-consents').send({ consentVersionId: VERSION_VIGENTE.DATOS_SALUD_BE.id }).expect(409); // CONSENT_ALREADY_ACTIVE
  await conSesion(app, a02.token).get('/api/v1/me/health-data-consents').expect(200);
  await conSesion(app, a02.token).get('/api/v1/me/health-data-consents?cursor=x').expect(400);
  await conSesion(app, a01.token).post(`/api/v1/me/health-data-consents/${a3.body.data.consentId}/revoke`).send({}).expect(404);
  await conSesion(app, a02.token).post(`/api/v1/me/health-data-consents/${a3.body.data.consentId}/revoke`).send({}).expect(200);
  await conSesion(app, a02.token).post(`/api/v1/me/health-data-consents/${a3.body.data.consentId}/revoke`).send({}).expect(200);
});

it('TEST-CT (WP-04): se ejercitan éxitos y errores de NUT e INT-NUT-01', async () => {
  const c = await circuitoListoParaPlanificar(app, 'contrato');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  // NUT-01 a 06
  const evClave = claveDeIdempotencia();
  const ev = await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`, evClave).send(cuerpoDeEvaluacion()).expect(201);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`, evClave).send({ ...cuerpoDeEvaluacion(), context: 'otro' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`).send({ ...cuerpoDeEvaluacion(), occurredAt: new Date(Date.now() + 86_400_000).toISOString() }).expect(422);
  await pro.post(`/api/v1/advisees/${ajeno}/nutrition/evaluations`).send(cuerpoDeEvaluacion()).expect(404);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`).send({ ...cuerpoDeEvaluacion(), extra: 1 }).expect(400);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`).expect(200);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations?cursor=xx`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/nutrition/evaluations`).expect(404);
  await pro.get(`/api/v1/nutrition/evaluations/${ev.body.data.evaluationId}`).expect(200);
  await pro.get(`/api/v1/nutrition/evaluations/${ajeno}`).expect(404);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/objectives`).send(cuerpoDeObjetivo(ajeno)).expect(422); // EVALUATION_NOT_COMPATIBLE
  await pro.post(`/api/v1/advisees/${ajeno}/nutrition/objectives`).send(cuerpoDeObjetivo(c.evaluationId)).expect(404);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/objectives`).expect(200);
  await pro.get(`/api/v1/advisees/${ajeno}/nutrition/objectives`).expect(404);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/objectives/effective`).expect(200);
  await pro.get(`/api/v1/advisees/${ajeno}/nutrition/objectives/effective`).expect(404);
  // NUT-13 e INT-NUT-01
  await pro.get('/api/v1/nutrition/catalog-items?q=arroz').expect(200);
  await pro.get('/api/v1/nutrition/catalog-items?type=OTRO').expect(400);
  await ase.get('/api/v1/nutrition/catalog-items').expect(403);
  // NUT-13-BUSQUEDA (DL-130): la misma lectura con el texto en el cuerpo; un campo de más, un cursor alterado o un parámetro
  // en la URL son 400, y un asesorado no busca en el catálogo profesional.
  await pro.post('/api/v1/nutrition/catalog-items/search').send({ q: 'arroz', limit: 5 }).expect(200);
  await pro.post('/api/v1/nutrition/catalog-items/search').send({ q: 'arroz', orden: 'asc' }).expect(400); // UNKNOWN_FIELD
  await pro.post('/api/v1/nutrition/catalog-items/search').send({ q: 'arroz', cursor: 'basura' }).expect(400); // INVALID_CURSOR
  await pro.post('/api/v1/nutrition/catalog-items/search?q=arroz').send({ q: 'arroz' }).expect(400); // INVALID_REQUEST: nada en la URL
  await ase.post('/api/v1/nutrition/catalog-items/search').send({ q: 'arroz' }).expect(403);
  const nuevo = { name: 'Galleta sintética', itemType: 'FOOD', composition: { referenceAmount: '100g', energyKcal: 420, proteinG: 8, carbohydrateG: 70, fatG: 12 } };
  await pro.post('/api/v1/nutrition/catalog-items').send(nuevo).expect(201);
  await ase.post('/api/v1/nutrition/catalog-items').send(nuevo).expect(403);
  // NUT-07 a 12
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: ajeno }).expect(422); // OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE
  await pro.post(`/api/v1/advisees/${ajeno}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId }).expect(404);
  const b = await crearBorrador(app, c);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId }).expect(409); // RESOURCE_CONFLICT: ya hay un borrador
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/plans?state=DRAFT`).expect(200);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/plans?state=OTRO`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/nutrition/plans`).expect(404);
  await pro.get(`/api/v1/nutrition/plans/${b.planId}`).expect(200);
  await pro.get(`/api/v1/nutrition/plans/${ajeno}`).expect(404);
  await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${b.planId}`).send({ expectedVersion: 'v9', changes: { dayTypes: [] } }).expect(409);
  await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${b.planId}`).send({ expectedVersion: b.version, changes: { dayTypes: [{ label: 'D', meals: [{ label: 'M', prescriptionMode: 'EXCHANGE_PORTIONS', options: [] }] }] } }).expect(422);
  await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${ajeno}`).send({ expectedVersion: 'v1', changes: { dayTypes: [] } }).expect(404);
  const guardado = await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${b.planId}`).send({ expectedVersion: b.version, changes: estructura(c.arroz, c.pollo) }).expect(200);
  await pro.post(`/api/v1/nutrition/plans/${b.planId}/validate`).send({ expectedVersion: 'v1' }).expect(409);
  await pro.post(`/api/v1/nutrition/plans/${ajeno}/validate`).send({ expectedVersion: 'v1' }).expect(404);
  await pro.post(`/api/v1/nutrition/plans/${b.planId}/validate`).send({ expectedVersion: guardado.body.data.version }).expect(200);
  await activar(app, c.pro, b.planId, 'v1').expect(409);
  await activar(app, c.pro, ajeno, 'v1').expect(404);
  const act = await activar(app, c.pro, b.planId, guardado.body.data.version).expect(200);
  await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${b.planId}`).send({ expectedVersion: act.body.data.version, changes: { dayTypes: [] } }).expect(422); // PLAN_NOT_EDITABLE
  await pro.post(`/api/v1/nutrition/plans/${b.planId}/validate`).send({ expectedVersion: act.body.data.version }).expect(422); // PLAN_NOT_EDITABLE
  await activar(app, c.pro, b.planId, act.body.data.version).expect(422); // OPERATION_NOT_READY
  // NUT-14 a 16, lista propia y NUT-21
  const hoy = await ase.get('/api/v1/me/nutrition/today').expect(200);
  await ase.get('/api/v1/me/nutrition/today?otro=1').expect(400);
  const dia = hoy.body.data.activePlan.dayTypes[0];
  const reg = await registrarComida(app, c.ase, b.planId, dia, { gramos: 80 }).expect(201);
  await registrarComida(app, c.ase, b.planId, dia, { gramos: 80 }).expect(200);
  await registrarComida(app, c.ase, b.planId, dia, { gramos: 10 }).expect(409);
  await registrarComida(app, c.ase, ajeno, dia).expect(404);
  const invalida = await ase.post('/api/v1/me/nutrition/executions').send({
    activePlanId: b.planId,
    dayTypeId: dia.dayTypeId,
    occurredAt: new Date().toISOString(),
    recording: { origin: 'PRESCRIBED', mode: 'DISH_OPTIONS', mealId: dia.meals[0].mealId, optionId: randomUUID() },
  });
  expect(invalida.status).toBe(422);
  const libre = await registrarLibre(app, c.ase, b.planId, 'Texto libre para el contrato.').expect(201);
  await ase.get('/api/v1/me/nutrition/executions').expect(200);
  await ase.get('/api/v1/me/nutrition/executions?cursor=zz').expect(400);
  await ase.get(`/api/v1/nutrition/executions/${reg.body.data.executionId}`).expect(200);
  await ase.get(`/api/v1/nutrition/executions/${ajeno}`).expect(404);
  const estimacion = { reason: 'STRUCTURE_FREE_DESCRIPTION', structuredEstimate: { items: [{ catalogItemId: null, description: 'Texto', quantity: null }] }, estimationStatement: 'Estimación.' };
  await pro.post(`/api/v1/nutrition/executions/${libre.body.data.executionId}/corrections`).send(estimacion).expect(201);
  await pro.post(`/api/v1/nutrition/executions/${reg.body.data.executionId}/corrections`).send(estimacion).expect(422);
  await pro.post(`/api/v1/nutrition/executions/${libre.body.data.executionId}/corrections`).send({ ...estimacion, structuredEstimate: { items: [{ catalogItemId: ajeno, description: 'x', quantity: null }] } }).expect(422);
  await pro.post(`/api/v1/nutrition/executions/${ajeno}/corrections`).send(estimacion).expect(404);
  // NUT-17 a 20
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/review-context`).expect(200);
  await pro.get(`/api/v1/advisees/${c.ase.id}/nutrition/review-context?periodStart=mal`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/nutrition/review-context`).expect(404);
  const evidencia = [{ type: 'EXECUTION', id: reg.body.data.executionId as string }];
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'OTRO')).expect(422);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send({ ...cuerpoDeRevision(evidencia, 'MAINTAIN'), rationale: '' }).expect(422);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision([{ type: 'EXECUTION', id: ajeno }], 'MAINTAIN')).expect(422);
  await pro.post(`/api/v1/advisees/${ajeno}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'MAINTAIN')).expect(404);
  const rev = await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'MAINTAIN', { nextReviewAt: '2030-01-01' })).expect(201);
  await pro.get(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}`).expect(200);
  await pro.get(`/api/v1/nutrition/reviews/${ajeno}`).expect(404);
  // NUT-19-EVIDENCIA (DL-154): la evidencia guardada, resuelta; la ajena o inexistente, el mismo 404; un parámetro de más, 400.
  await pro.get(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}/evidence`).expect(200);
  await pro.get(`/api/v1/nutrition/reviews/${ajeno}/evidence`).expect(404);
  await pro.get(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}/evidence?x=1`).expect(400);
  // NUT-19-LISTA y NUT-19-PROPIA (REV-A, DL-134): la persona lee sus revisiones; la ajena o inexistente, el mismo 404.
  await ase.get('/api/v1/me/nutrition/reviews?limit=5').expect(200);
  await ase.get('/api/v1/me/nutrition/reviews?x=1').expect(400); // INVALID_REQUEST
  await ase.get('/api/v1/me/nutrition/reviews?cursor=basura').expect(400); // INVALID_CURSOR
  await request(app.getHttpServer()).get('/api/v1/me/nutrition/reviews').expect(401);
  await ase.get(`/api/v1/me/nutrition/reviews/${rev.body.data.reviewId}`).expect(200);
  await ase.get(`/api/v1/me/nutrition/reviews/${rev.body.data.reviewId}?x=1`).expect(400);
  await pro.get(`/api/v1/me/nutrition/reviews/${rev.body.data.reviewId}`).expect(404);
  await pro.post(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}/apply`).send({ expectedVersion: 'v2' }).expect(409);
  await pro.post(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(200);
  await pro.post(`/api/v1/nutrition/reviews/${rev.body.data.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(409);
  await pro.post(`/api/v1/nutrition/reviews/${ajeno}/apply`).send({ expectedVersion: 'v1' }).expect(404);
  // AJUSTAR con un borrador ya abierto (con trabajo empezado: una copia sin tocar de la vigente no frena, DL-232 D-2): la
  // continuidad no se puede aplicar (UC-I06 E02).
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, initialStructure: { dayTypes: [{ label: 'Día habitual', meals: [] }] } }).expect(201);
  const ajuste = await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'ADJUST')).expect(201);
  await pro.post(`/api/v1/nutrition/reviews/${ajuste.body.data.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(422);
  // Revisar sin seguimiento abierto: REVIEW_NOT_ALLOWED.
  const cierre = await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'FINALIZE')).expect(201);
  await pro.post(`/api/v1/nutrition/reviews/${cierre.body.data.reviewId}/apply`).send({ expectedVersion: 'v1' }).expect(200);
  await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`).send(cuerpoDeRevision(evidencia, 'MAINTAIN')).expect(422);
  await registrarLibre(app, c.ase, b.planId, 'Después del cierre.').expect(422); // ACTIVE_PLAN_REQUIRED
});

it('TEST-CT (WP-05): se ejercitan éxitos y errores de las doce operaciones ANT', async () => {
  const c = await circuitoAntropometrico(app, prisma, 'contrato');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  const ayer = new Date(Date.now() - 86_400_000).toISOString();
  const medicion = (metricCode: string, value: number, unit: string) => ({ metricCode, value, unit });
  const toma = (mediciones: { metricCode: string; value: number; unit: string }[], cambios: Record<string, unknown> = {}) => ({
    occurredAt: ayer,
    specificationVersionId: c.protocoloVersionId,
    source: { type: 'DIRECT_CAPTURE' },
    directMeasurements: mediciones,
    ...cambios,
  });
  const evaluaciones = `/api/v1/advisees/${c.ase.id}/anthropometry/evaluations`;
  const borradores = `/api/v1/advisees/${c.ase.id}/anthropometry/evaluation-drafts`;

  // ANT-01: el catálogo es de la capacidad antropométrica; el asesorado no lo consulta.
  await pro.get('/api/v1/anthropometry/specifications?kind=PROTOCOL').expect(200);
  await pro.get('/api/v1/anthropometry/specifications?kind=OTRO').expect(400); // INVALID_REQUEST
  await pro.get('/api/v1/anthropometry/specifications?cursor=xx').expect(400); // INVALID_CURSOR
  await ase.get('/api/v1/anthropometry/specifications').expect(403); // ACTION_FORBIDDEN

  // ANT-02: la evaluación nace registrada, en un solo acto.
  const claveDirecta = claveDeIdempotencia();
  const directa = await pro.post(evaluaciones, claveDirecta).send(toma([medicion('peso', 72.5, 'kg'), medicion('talla', 1.75, 'm')])).expect(201);
  expect(directa.body.data.state).toBe('REGISTERED');
  await pro.post(evaluaciones, claveDirecta).send(toma([medicion('peso', 70, 'kg')])).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(evaluaciones).send(toma([medicion('peso', 72.5, 'kg')], { occurredAt: new Date(Date.now() + 86_400_000).toISOString() })).expect(422); // ANTHROPOMETRY_EVALUATION_INVALID
  await pro.post(evaluaciones).send(toma([medicion('peso', 72.5, 'kg')], { specificationVersionId: ajeno })).expect(422); // SPECIFICATION_REFERENCE_INVALID
  await pro.post(evaluaciones).send(toma([medicion('peso', 72.5, 'kg')], { extra: 1 })).expect(400); // UNKNOWN_FIELD
  await pro.post(`/api/v1/advisees/${ajeno}/anthropometry/evaluations`).send(toma([medicion('peso', 72.5, 'kg')])).expect(404);
  // Un método pedido que no existe, y uno que no se puede calcular con estas mediciones.
  await pro.post(evaluaciones).send(toma([medicion('peso', 72.5, 'kg')], { requestedDerivedMethods: [{ methodVersionId: ajeno }] })).expect(422); // METHOD_VERSION_NOT_SELECTABLE
  await pro
    .post(evaluaciones)
    .send(toma([medicion('peso', 72.5, 'kg')], { requestedDerivedMethods: [{ methodVersionId: CATALOGO_DEMO.metodo.v2 }] }))
    .expect(422); // CALCULATION_INPUTS_INSUFFICIENT

  // ANT-07: el borrador, en su propia colección.
  const claveDeCreacion = claveDeIdempotencia();
  const creado = await pro.post(borradores, claveDeCreacion).send(toma([medicion('peso', 72.5, 'kg')])).expect(201);
  const evaluationId = creado.body.data.evaluationId as string;
  await pro.post(borradores, claveDeCreacion).send(toma([])).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(borradores).send(toma([medicion('peso', 72.5, 'kg')], { occurredAt: new Date(Date.now() + 86_400_000).toISOString() })).expect(422);
  await pro.post(borradores).send(toma([medicion('peso', 70, 'kg')], { specificationVersionId: ajeno })).expect(422);
  await pro.post(borradores).send(toma([], { extra: 1 })).expect(400);
  await pro.post(`/api/v1/advisees/${ajeno}/anthropometry/evaluation-drafts`).send(toma([])).expect(404);

  // ANT-08, ANT-03, ANT-04 y ANT-09: cada colección lee lo suyo.
  await pro.get(borradores).expect(200);
  await pro.get(`${borradores}?cursor=xx`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/anthropometry/evaluation-drafts`).expect(404);
  await pro.get(evaluaciones).expect(200);
  await pro.get(`${evaluaciones}?cursor=xx`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/anthropometry/evaluations`).expect(404);
  await pro.get(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}`).expect(200);
  await pro.get(`/api/v1/anthropometry/evaluation-drafts/${ajeno}`).expect(404);
  await pro.get(`/api/v1/anthropometry/evaluations/${directa.body.data.evaluationId}`).expect(200);
  await pro.get(`/api/v1/anthropometry/evaluations/${ajeno}`).expect(404);
  // Cruzadas: un borrador por la ruta de las registradas no existe, y al revés tampoco (09v16:1718).
  await pro.get(`/api/v1/anthropometry/evaluations/${evaluationId}`).expect(404);
  await pro.get(`/api/v1/anthropometry/evaluation-drafts/${directa.body.data.evaluationId}`).expect(404);
  await pro.get(`/api/v1/anthropometry/evaluations/${directa.body.data.evaluationId}?x=1`).expect(400);

  // ANT-10: guardar reemplaza la versión de trabajo y avanza el token.
  const guardar = (cuerpo: object, id = evaluationId) => conSesion(app, c.pro.token).put(`/api/v1/anthropometry/evaluation-drafts/${id}`).send(cuerpo);
  const guardado = await guardar({ expectedVersion: creado.body.data.version, ...toma([medicion('peso', 72.5, 'kg'), medicion('talla', 1.75, 'm')]) }).expect(200);
  await guardar({ expectedVersion: 'v9', ...toma([]) }).expect(409); // VERSION_CONFLICT
  await guardar({ expectedVersion: guardado.body.data.version, ...toma([medicion('peso', 70, 'kg')], { specificationVersionId: ajeno }) }).expect(422);
  await guardar({ expectedVersion: guardado.body.data.version, ...toma([]), extra: 1 }).expect(400);
  await guardar({ expectedVersion: 'v1', ...toma([]) }, ajeno).expect(404);

  // ANT-11: el acto explícito de registro. Sin contenido registrable no procede, y REGISTRADA es terminal.
  const vacio = await pro.post(borradores).send(toma([])).expect(201);
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${vacio.body.data.evaluationId}/register`).send({ expectedVersion: vacio.body.data.version }).expect(422); // ANTHROPOMETRY_EVALUATION_INVALID
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}/register`).send({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  const claveDeRegistro = claveDeIdempotencia();
  const registrada = await pro
    .post(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}/register`, claveDeRegistro)
    .send({ expectedVersion: guardado.body.data.version })
    .expect(200);
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}/register`, claveDeRegistro).send({ expectedVersion: 'v9' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  // Ya registrada: REGISTRADA es terminal y el dueño recibe el motivo, no un 404. Esconderla no le agrega nada,
  // porque sabe que existe: la fusiona la lectura (ANT-04/ANT-09), que sí es donde el 09 exige la separación.
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}/register`).send({ expectedVersion: registrada.body.data.version }).expect(422); // ANTHROPOMETRY_EVALUATION_NOT_EDITABLE
  await guardar({ expectedVersion: registrada.body.data.version, ...toma([]) }).expect(422);
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${ajeno}/register`).send({ expectedVersion: 'v1' }).expect(404);
  await pro.post(`/api/v1/anthropometry/evaluation-drafts/${evaluationId}/register`).send({ expectedVersion: 'v1', extra: 1 }).expect(400);

  // ANT-05: corregir va sobre la evaluación, con el objetivo declarado en el cuerpo.
  const [peso, talla] = registrada.body.data.measurements as { measurementId: string }[];
  const correcciones = `/api/v1/anthropometry/evaluations/${evaluationId}/corrections`;
  const claveDeCorreccion = claveDeIdempotencia();
  await pro.post(correcciones, claveDeCorreccion).send({ targetId: peso!.measurementId, reason: 'Se leyó mal la balanza.', magnitude: { value: 73.1, unit: 'kg' } }).expect(201);
  await pro.post(correcciones, claveDeCorreccion).send({ targetId: peso!.measurementId, reason: 'Otro motivo.', magnitude: { value: 73.2, unit: 'kg' } }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(correcciones).send({ targetId: peso!.measurementId, reason: 'Otra unidad.', magnitude: { value: 73100, unit: 'g' } }).expect(422); // UNIT_NOT_COMPATIBLE
  await pro.post(correcciones).send({ targetId: ajeno, reason: 'x', magnitude: { value: 1, unit: 'kg' } }).expect(404);
  await pro.post(`/api/v1/anthropometry/evaluations/${ajeno}/corrections`).send({ targetId: peso!.measurementId, reason: 'x', magnitude: { value: 1, unit: 'kg' } }).expect(404);
  await pro.post(correcciones).send({ targetId: peso!.measurementId, reason: 'x', magnitude: { value: 1, unit: 'kg' }, extra: 1 }).expect(400);

  // ANT-12: anular es aditivo, terminal y sin segundo efecto.
  const anulacion = (id: string) => `/api/v1/anthropometry/measurements/${id}/annulments`;
  const claveDeAnulacion = claveDeIdempotencia();
  await pro.post(anulacion(talla!.measurementId), claveDeAnulacion).send({ reason: 'Se midió con el calzado puesto.' }).expect(201);
  await pro.post(anulacion(talla!.measurementId), claveDeAnulacion).send({ reason: 'Otro motivo.' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  // Clave nueva sobre una medición ya anulada: 200 con la anulación que ya existe (WP-05 §0, opción A; DL-059).
  await pro.post(anulacion(talla!.measurementId), claveDeIdempotencia()).send({ reason: 'Otra vez.' }).expect(200);
  // Con un token viejo de la evaluación, 409: nadie anula sobre una foto que ya cambió (09v16 §24.1).
  await pro.post(anulacion(peso!.measurementId)).send({ expectedVersion: 'v9', reason: 'x' }).expect(409); // VERSION_CONFLICT
  // Corregir lo anulado no procede: la corrección cambia la vista del valor, no resucita la medición (REG-06-219).
  await pro.post(correcciones).send({ targetId: talla!.measurementId, reason: 'x', magnitude: { value: 1.8, unit: 'm' } }).expect(422); // CORRECTION_NOT_ALLOWED
  await pro.post(anulacion(ajeno)).send({ reason: 'x' }).expect(404);
  await pro.post(anulacion(peso!.measurementId)).send({ reason: 'x', extra: 1 }).expect(400);

  // ANT-06 y su variante propia: la evolución, del lado del profesional y del lado del asesorado.
  const progreso = `/api/v1/advisees/${c.ase.id}/anthropometry/progress`;
  await pro.get(progreso).expect(200);
  await pro.get(`${progreso}?periodStart=ayer`).expect(400); // INVALID_REQUEST
  await pro.get(`/api/v1/advisees/${ajeno}/anthropometry/progress`).expect(404);
  await ase.get('/api/v1/me/anthropometry/progress').expect(200);
  await ase.get('/api/v1/me/anthropometry/progress?periodEnd=nunca').expect(400);
});

it('TEST-CT (WP-05): se ejercitan éxitos y errores de MTH y CAL', async () => {
  const c = await circuitoAntropometrico(app, prisma, 'contrato-cal');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  const ayer = new Date(Date.now() - 86_400_000).toISOString();

  // MTH-01 y MTH-02: metadatos de la capacidad; el asesorado no los consulta.
  await pro.get('/api/v1/professional-methods').expect(200);
  await pro.get('/api/v1/professional-methods?purpose=OTRA').expect(400); // INVALID_REQUEST
  await pro.get('/api/v1/professional-methods?cursor=xx').expect(400); // INVALID_CURSOR
  await ase.get('/api/v1/professional-methods').expect(403); // ACTION_FORBIDDEN
  await pro.get(`/api/v1/professional-methods/${CATALOGO_DEMO.metodo.especificacionId}/versions/${CATALOGO_DEMO.metodo.v1}`).expect(200);
  await pro.get(`/api/v1/professional-methods/${CATALOGO_DEMO.metodo.especificacionId}/versions/${CATALOGO_DEMO.metodo.v1}?x=1`).expect(400);
  await pro.get(`/api/v1/professional-methods/${ajeno}/versions/${ajeno}`).expect(404);
  await ase.get(`/api/v1/professional-methods/${CATALOGO_DEMO.metodo.especificacionId}/versions/${CATALOGO_DEMO.metodo.v2}`).expect(403);

  // Una evaluación registrada con peso y talla, que es lo que un cálculo necesita.
  const medicion = (metricCode: string, value: number, unit: string) => ({ metricCode, value, unit });
  const creada = await pro
    .post(`/api/v1/advisees/${c.ase.id}/anthropometry/evaluation-drafts`)
    .send({ occurredAt: ayer, specificationVersionId: c.protocoloVersionId, source: { type: 'DIRECT_CAPTURE' }, directMeasurements: [medicion('peso', 72.5, 'kg'), medicion('talla', 1.75, 'm')] })
    .expect(201);
  const registrada = await pro
    .post(`/api/v1/anthropometry/evaluation-drafts/${creada.body.data.evaluationId}/register`)
    .send({ expectedVersion: creada.body.data.version })
    .expect(200);
  const porMetrica: Record<string, string> = {};
  for (const m of registrada.body.data.measurements as { metric: string; measurementId: string }[]) porMetrica[m.metric] = m.measurementId;
  const entradas = [
    { inputCode: 'PESO', sourceRef: porMetrica.peso as string },
    { inputCode: 'TALLA', sourceRef: porMetrica.talla as string },
  ];
  const calculos = `/api/v1/advisees/${c.ase.id}/calculations`;
  const ejecucion = (cambios: Record<string, unknown> = {}) => ({ purpose: 'ANTHROPOMETRIC_SUPPORT', methodVersionId: CATALOGO_DEMO.metodo.v2, inputBindings: entradas, ...cambios });

  // CAL-01
  const claveDeCalculo = claveDeIdempotencia();
  const corrida = await pro.post(calculos, claveDeCalculo).send(ejecucion()).expect(201);
  await pro.post(calculos, claveDeCalculo).send(ejecucion({ purpose: 'NUTRITION_OBJECTIVE_SUPPORT' })).expect(409); // IDEMPOTENCY_KEY_REUSED
  // MHA-01 (DL-190): vienen elegidos los métodos de la última toma en la que el profesional calculó.
  const habitual = await pro.get('/api/v1/professional-methods/usual').expect(200);
  expect(habitual.body.data).toEqual({ methodIds: [CATALOGO_DEMO.metodo.especificacionId] });
  await pro.get('/api/v1/professional-methods/usual?x=1').expect(400); // INVALID_REQUEST
  await ase.get('/api/v1/professional-methods/usual').expect(403); // ACTION_FORBIDDEN
  await pro.post(calculos).send(ejecucion({ methodVersionId: CATALOGO_DEMO.metodo.v1 })).expect(422); // METHOD_VERSION_NOT_SELECTABLE
  await pro.post(calculos).send(ejecucion({ inputBindings: [entradas[0]] })).expect(422); // CALCULATION_INPUTS_INSUFFICIENT
  await pro.post(calculos).send(ejecucion({ inputBindings: [{ inputCode: 'PESO', sourceRef: porMetrica.peso as string }, { inputCode: 'TALLA', sourceRef: porMetrica.peso as string }] })).expect(422);
  await pro.post(calculos).send(ejecucion({ extra: 1 })).expect(400); // UNKNOWN_FIELD
  await pro.post(calculos).send({ purpose: 'OTRA', methodVersionId: CATALOGO_DEMO.metodo.v2, inputBindings: entradas }).expect(400); // INVALID_REQUEST
  await pro.post(`/api/v1/advisees/${ajeno}/calculations`).send(ejecucion()).expect(404);

  // El asesorado no es profesional de este vínculo: el PDP decide primero y responde el 404 no revelador, no un 403.
  await ase.post(calculos).send(ejecucion()).expect(404);
  await ase.get(calculos).expect(404);

  // CAL-02 y CAL-03
  await pro.get(calculos).expect(200);
  await pro.get(`${calculos}?purpose=OTRA`).expect(400);
  await pro.get(`${calculos}?cursor=xx`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/calculations`).expect(404);
  await pro.get(`/api/v1/calculations/${corrida.body.data.calculationRunId}`).expect(200);
  await pro.get(`/api/v1/calculations/${corrida.body.data.calculationRunId}?x=1`).expect(400);
  await ase.get(`/api/v1/calculations/${corrida.body.data.calculationRunId}`).expect(404);
  await pro.get(`/api/v1/calculations/${ajeno}`).expect(404);

  // CAL-04: adoptar es una relación con historia.
  const referencia = `/api/v1/advisees/${c.ase.id}/calculation-references/ANTHROPOMETRIC_SUPPORT`;
  const claveDeAdopcion = claveDeIdempotencia();
  await pro.put(referencia, claveDeAdopcion).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: null }).expect(201);
  await pro.put(referencia, claveDeAdopcion).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: 'v9' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.put(referencia).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: 'v1' }).expect(200); // ya es la referencia
  await pro.put(referencia).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: null }).expect(409); // VERSION_CONFLICT
  await pro
    .put(`/api/v1/advisees/${c.ase.id}/calculation-references/NUTRITION_OBJECTIVE_SUPPORT`)
    .send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: null })
    .expect(422); // CALCULATION_REFERENCE_NOT_COMPATIBLE
  await pro.put(referencia).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: 'v1', extra: 1 }).expect(400);
  await ase.put(referencia).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: null }).expect(404);
  await pro.put(`/api/v1/advisees/${ajeno}/calculation-references/ANTHROPOMETRIC_SUPPORT`).send({ calculationRunId: corrida.body.data.calculationRunId, expectedVersion: null }).expect(404);
});

it('TEST-CT (WP-08): INT-NUT-02/03 e INT-TRN-02/03 — candidato, resolución, fallas del proveedor', async () => {
  const pn = await prepararProfesional(app, 'contrato-imp-nut', ['NUTRICION']);
  const pt = await prepararProfesional(app, 'contrato-imp-trn', ['ENTRENAMIENTO']);
  const ase = await prepararAsesorado(app, 'contrato-imp-ase', { a3: true });
  const nut = conSesion(app, pn.token);
  const trn = conSesion(app, pt.token);
  const NUT = '/api/v1/nutrition/catalog-import-candidates';
  const TRN = '/api/v1/training/catalog-import-candidates';
  const alimento = (codigo: string) => ({ provider: 'OPEN_FOOD_FACTS', lookup: { externalId: codigo } });
  const ejercicio = (numero: string) => ({ provider: 'WGER', lookup: { externalId: numero } });
  // INT-NUT-02
  const clave = claveDeIdempotencia();
  const creado = (await nut.post(NUT, clave).send(alimento(OFF.completo)).expect(201)).body.data;
  await nut.post(NUT, clave).send(alimento(OFF.liquido)).expect(409); // IDEMPOTENCY_KEY_REUSED
  await nut.post(NUT).send({ provider: 'OPEN_FOOD_FACTS', lookup: { externalId: 'abc' } }).expect(400);
  await nut.post(NUT).send({ ...alimento(OFF.completo), extra: 1 }).expect(400);
  await conSesion(app, ase.token).post(NUT).send(alimento(OFF.completo)).expect(403);
  await nut.post(NUT).send(alimento(OFF.inexistente)).expect(422);
  await nut.post(NUT).send(alimento(OFF.caido)).expect(503);
  // INT-NUT-03
  const incompleto = (await nut.post(NUT).send(alimento(OFF.sinComposicion)).expect(201)).body.data;
  await nut.post(`${NUT}/${incompleto.candidateId}/resolve`).send({ decision: 'IMPORT', reviewedContent: incompleto.candidate }).expect(422); // REVIEWED_CONTENT_INVALID
  const claveR = claveDeIdempotencia();
  await nut.post(`${NUT}/${creado.candidateId}/resolve`, claveR).send({ decision: 'IMPORT', reviewedContent: creado.candidate }).expect(200);
  await nut.post(`${NUT}/${creado.candidateId}/resolve`, claveR).send({ decision: 'REJECT' }).expect(409);
  await nut.post(`${NUT}/${creado.candidateId}/resolve`).send({ decision: 'REJECT' }).expect(422); // IMPORT_CANDIDATE_NOT_RESOLVABLE
  await nut.post(`${NUT}/${randomUUID()}/resolve`).send({ decision: 'REJECT' }).expect(404);
  await nut.post(`${NUT}/${creado.candidateId}/resolve`).send({ decision: 'ACCEPT' }).expect(400);
  await conSesion(app, ase.token).post(`${NUT}/${creado.candidateId}/resolve`).send({ decision: 'REJECT' }).expect(403);
  // INT-TRN-02
  const claveT = claveDeIdempotencia();
  const ej = (await trn.post(TRN, claveT).send(ejercicio(WGER.enEspanol)).expect(201)).body.data;
  await trn.post(TRN, claveT).send(ejercicio(WGER.soloEnIngles)).expect(409);
  await trn.post(TRN).send({ provider: 'WGER', lookup: { externalId: '0' } }).expect(400);
  await trn.post(TRN).send({ ...ejercicio(WGER.enEspanol), extra: 1 }).expect(400);
  await conSesion(app, ase.token).post(TRN).send(ejercicio(WGER.enEspanol)).expect(403);
  await trn.post(TRN).send(ejercicio(WGER.inexistente)).expect(422);
  await trn.post(TRN).send(ejercicio(WGER.caido)).expect(503);
  // INT-TRN-03
  await trn.post(`${TRN}/${ej.candidateId}/resolve`).send({ decision: 'IMPORT', reviewedContent: { name: null } }).expect(422);
  const claveTR = claveDeIdempotencia();
  await trn.post(`${TRN}/${ej.candidateId}/resolve`, claveTR).send({ decision: 'IMPORT', reviewedContent: { name: ej.candidate.name } }).expect(200);
  await trn.post(`${TRN}/${ej.candidateId}/resolve`, claveTR).send({ decision: 'REJECT' }).expect(409);
  await trn.post(`${TRN}/${ej.candidateId}/resolve`).send({ decision: 'REJECT' }).expect(422);
  await trn.post(`${TRN}/${randomUUID()}/resolve`).send({ decision: 'REJECT' }).expect(404);
  await trn.post(`${TRN}/${ej.candidateId}/resolve`).send({ decision: 'REJECT', reviewedContent: { name: 'x' } }).expect(400);
  await conSesion(app, ase.token).post(`${TRN}/${ej.candidateId}/resolve`).send({ decision: 'REJECT' }).expect(403);
});

/**
 * WP-06 y WP-07 se implementan por tramos, con el contrato entero publicado primero (docs/paquetes/WP-06.md §9.6;
 * docs/paquetes/WP-07.md). Las operaciones declaradas que todavía no tienen servicio figuran acá, **a la vista**, en
 * vez de relajar la exigencia de cobertura. La lista solo puede achicarse: si una operación de acá ya se ejercita, la
 * prueba falla hasta que se la saque. **Para cerrar cada paquete tiene que quedar sin sus operaciones.**
 */
const EN_CONSTRUCCION: ReadonlySet<string> = new Set<string>([]);

it('TEST-CT (WP-06, tramos 3 y 4): se ejercitan éxitos y errores de la ejecución, la corrección y la revisión', async () => {
  const c = await circuitoConPlanDeEntrenamientoActivo(app, 'contrato-ejecucion');
  const ase = conSesion(app, c.ase.token);
  const pro = conSesion(app, c.pro.token);
  const ajeno = randomUUID();
  // TRN-14 y el período
  const hoy = (await ase.get('/api/v1/me/training/today').expect(200)).body.data;
  await ase.get('/api/v1/me/training/today?dia=1').expect(400);
  // API-AGE-01 (DL-137): la agenda del día; un plan sin agenda responde con las listas vacías.
  expect((await ase.get('/api/v1/me/training/agenda').expect(200)).body.data).toMatchObject({ planState: 'AVAILABLE', startDate: null, today: [], pending: [] });
  await ase.get('/api/v1/me/training/agenda?dia=1').expect(400);
  await ase.get(`/api/v1/me/training/occurrences?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(200);
  await ase.get('/api/v1/me/training/occurrences').expect(400);
  // API-TRN-19-LISTA (DL-096): «Tu historial» — sesiones registradas propias por período, solo con A3.
  await ase.get(`/api/v1/me/training/executions?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(200);
  await ase.get('/api/v1/me/training/executions').expect(400);
  // TRN-15 y 16
  const [a, b] = hoy.occurrences;
  const manana = new Date(new Date(`${hoy.date}T00:00:00.000Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
  const futura = codificarOcurrencia({ versionDePlanId: c.planId, sesionPlanificadaId: 'ses-a', fechaLocal: manana });
  const borrador = (await ase.put(`/api/v1/training/occurrences/${a.occurrenceId}/execution-draft`).send({}).expect(201)).body.data;
  await ase.put(`/api/v1/training/occurrences/${a.occurrenceId}/execution-draft`).send({}).expect(200);
  await ase.put(`/api/v1/training/occurrences/${futura}/execution-draft`).send({}).expect(422); // OCCURRENCE_NOT_EXECUTABLE
  await ase.put('/api/v1/training/occurrences/occ_otra/execution-draft').send({}).expect(404);
  await ase.put(`/api/v1/training/occurrences/${a.occurrenceId}/execution-draft`).send({ extra: 1 }).expect(400);
  await ase.get(`/api/v1/training/execution-drafts/${borrador.draftId}`).expect(200);
  await pro.get(`/api/v1/training/execution-drafts/${borrador.draftId}`).expect(404);
  // TRN-17
  const ruta = `/api/v1/training/execution-drafts/${borrador.draftId}`;
  const banca = (performedExerciseVersionId: string, extra: Record<string, unknown> = {}) => ({ prescriptionId: 'rx-banca', performedExerciseVersionId, ...extra });
  const serie = { setIndex: 1, load: { value: 60, unit: 'kg' }, completedRepetitions: 8, rir: 2, perceivedExertion: null };
  await ase.patch(ruta).send({ expectedVersion: 'v9', changes: {} }).expect(409);
  await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { sessionCondition: 'SKIPPED' } }).expect(422);
  await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { granularity: 'BY_WEEK' } }).expect(422);
  await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { granularity: 'EXERCISE_OR_SESSION', exercises: [banca(CATALOGO_DE_EJERCICIOS.pressDeBanca, { sets: [serie] })] } }).expect(422);
  await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { granularity: 'SET', exercises: [{ ...banca(CATALOGO_DE_EJERCICIOS.pressDeBanca, { sets: [serie] }), prescriptionId: 'rx-otra' }] } }).expect(422);
  await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { granularity: 'SET', exercises: [banca(ajeno, { sets: [serie] })] } }).expect(422);
  await ase.patch(`/api/v1/training/execution-drafts/${ajeno}`).send({ expectedVersion: 'v1', changes: {} }).expect(404);
  // TRN-18
  await ase.post(`${ruta}/confirm`).send({ expectedVersion: borrador.version }).expect(422); // EXECUTION_DRAFT_NOT_READY
  const guardado = (await ase.patch(ruta).send({ expectedVersion: borrador.version, changes: { granularity: 'SET', sessionCondition: 'COMPLETED', exercises: [banca(CATALOGO_DE_EJERCICIOS.pressDeBanca, { sets: [serie] })] } }).expect(200)).body.data;
  await ase.post(`${ruta}/confirm`).send({ expectedVersion: 'v1' }).expect(409);
  await ase.post(`/api/v1/training/execution-drafts/${ajeno}/confirm`).send({ expectedVersion: 'v1' }).expect(404);
  const ejecucion = (await ase.post(`${ruta}/confirm`).send({ expectedVersion: guardado.version }).expect(201)).body.data;
  await ase.post(`${ruta}/confirm`).send({ expectedVersion: guardado.version }).expect(409); // EXECUTION_ALREADY_REGISTERED
  await ase.patch(ruta).send({ expectedVersion: guardado.version, changes: {} }).expect(422); // INVALID_STATE_TRANSITION
  // TRN-19 y 20
  const x = `/api/v1/training/executions/${ejecucion.executionId}`;
  await ase.get(x).expect(200);
  await pro.get(x).expect(200);
  await pro.get(`/api/v1/training/executions/${ajeno}`).expect(404);
  const registro = { granularity: 'SET', sessionCondition: 'COMPLETED', reason: null, exercises: [banca(CATALOGO_DE_EJERCICIOS.pressDeBanca, { sets: [{ ...serie, load: { value: 55, unit: 'kg' } }] })], sessionSummary: null };
  await ase.post(`${x}/corrections`).send({ reason: 'Cargué mal la carga.', correction: registro }).expect(201);
  await ase.post(`${x}/corrections`).send({ reason: 'x', correction: { ...registro, sessionCondition: 'SKIPPED' } }).expect(422);
  await ase.post(`${x}/corrections`).send({ reason: 'x', correction: { ...registro, granularity: 'BY_WEEK' } }).expect(422);
  await ase.post(`${x}/corrections`).send({ reason: 'x', correction: { ...registro, granularity: 'EXERCISE_OR_SESSION' } }).expect(422);
  await ase.post(`${x}/corrections`).send({ reason: 'x', correction: { ...registro, exercises: [] } }).expect(422);
  await ase.post(`${x}/corrections`).send({ reason: 'x', correction: { ...registro, exercises: [banca(ajeno, { sets: [serie] })] } }).expect(422);
  await ase.post(`/api/v1/training/executions/${ajeno}/corrections`).send({ reason: 'x', correction: registro }).expect(404);
  // TRN-21 a 24
  const ctx = `/api/v1/advisees/${c.ase.id}/training/review-context`;
  await pro.get(ctx).expect(200);
  await pro.get(`${ctx}?periodStart=mal`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/training/review-context`).expect(404);
  const revisiones = `/api/v1/advisees/${c.ase.id}/training/reviews`;
  const revision = (result: string, evidencia = [{ type: 'EXECUTION', id: ejecucion.executionId as string }], nextAction: Record<string, unknown> = {}) => ({
    period: { start: hoy.date, end: hoy.date, timeZone: 'America/Argentina/Buenos_Aires' },
    evidenceReferences: evidencia,
    interpretation: 'Interpretación sintética.',
    result,
    rationale: 'Fundamento sintético.',
    nextAction: { description: 'Próxima acción.', ...nextAction },
  });
  await pro.post(revisiones).send(revision('PROGRESS')).expect(422); // REVIEW_RESULT_INVALID
  await pro.post(revisiones).send({ ...revision('MAINTAIN'), rationale: '' }).expect(422); // REVIEW_COMPONENT_REQUIRED
  await pro.post(revisiones).send(revision('MAINTAIN', [{ type: 'EXECUTION', id: ajeno }])).expect(422); // REVIEW_EVIDENCE_NOT_RECONSTRUCTIBLE
  await pro.post(`/api/v1/advisees/${ajeno}/training/reviews`).send(revision('MAINTAIN')).expect(404);
  const mantener = (await pro.post(revisiones).send(revision('MAINTAIN', undefined, { nextReviewAt: '2030-01-01' })).expect(201)).body.data;
  await pro.get(`/api/v1/training/reviews/${mantener.reviewId}`).expect(200);
  await pro.get(`/api/v1/training/reviews/${ajeno}`).expect(404);
  // TRN-23-EVIDENCIA (DL-154): la evidencia guardada, resuelta; la ajena o inexistente, el mismo 404; un parámetro de más, 400.
  await pro.get(`/api/v1/training/reviews/${mantener.reviewId}/evidence`).expect(200);
  await pro.get(`/api/v1/training/reviews/${ajeno}/evidence`).expect(404);
  await pro.get(`/api/v1/training/reviews/${mantener.reviewId}/evidence?x=1`).expect(400);
  // TRN-23-LISTA y TRN-23-PROPIA (REV-A, DL-134).
  await ase.get('/api/v1/me/training/reviews?limit=5').expect(200);
  await ase.get('/api/v1/me/training/reviews?x=1').expect(400); // INVALID_REQUEST
  await ase.get('/api/v1/me/training/reviews?cursor=basura').expect(400); // INVALID_CURSOR
  await request(app.getHttpServer()).get('/api/v1/me/training/reviews').expect(401);
  await ase.get(`/api/v1/me/training/reviews/${mantener.reviewId}`).expect(200);
  await ase.get(`/api/v1/me/training/reviews/${mantener.reviewId}?x=1`).expect(400);
  await pro.get(`/api/v1/me/training/reviews/${mantener.reviewId}`).expect(404);
  const aplicar = (id: string, expectedVersion = 'v1') => pro.post(`/api/v1/training/reviews/${id}/apply`).send({ expectedVersion });
  await aplicar(mantener.reviewId, 'v2').expect(409); // VERSION_CONFLICT
  await aplicar(mantener.reviewId).expect(200);
  await aplicar(mantener.reviewId).expect(409); // REVIEW_ALREADY_APPLIED
  await aplicar(ajeno).expect(404);
  // AJUSTAR con un borrador ya abierto (con trabajo empezado: una copia sin tocar de la vigente no frena, DL-232 D-2): la
  // continuidad no se aplica (UC-I06 E02).
  await pro.post(`/api/v1/advisees/${c.ase.id}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId }).expect(201);
  const ajuste = (await pro.post(revisiones).send(revision('ADJUST')).expect(201)).body.data;
  await aplicar(ajuste.reviewId).expect(422); // CONTINUITY_ACTION_NOT_APPLICABLE
  // Cerrar el seguimiento: ya no hay qué revisar ni dónde registrar.
  const cierre = (await pro.post(revisiones).send(revision('FINALIZE')).expect(201)).body.data;
  await aplicar(cierre.reviewId).expect(200);
  await pro.post(revisiones).send(revision('MAINTAIN')).expect(422); // REVIEW_NOT_ALLOWED
  await ase.put(`/api/v1/training/occurrences/${b.occurrenceId}/execution-draft`).send({}).expect(422); // ACTIVE_PLAN_REQUIRED
});

it('TEST-CT (WP-06, tramo 2): se ejercitan éxitos y errores del plan de entrenamiento', async () => {
  const c = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-plan');
  const pro = conSesion(app, c.pro.token);
  const ajeno = randomUUID();
  const planes = `/api/v1/advisees/${c.ase.id}/training/plans`;
  // TRN-07
  await pro.post(planes).send({ objectiveVersionId: ajeno }).expect(422); // OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE
  await pro.post(`/api/v1/advisees/${ajeno}/training/plans`).send({ objectiveVersionId: c.objectiveVersionId }).expect(404);
  await pro.post(planes).send({ objectiveVersionId: c.objectiveVersionId, extra: 1 }).expect(400);
  const b = await crearBorradorDeEntrenamiento(app, c);
  await pro.post(planes).send({ objectiveVersionId: c.objectiveVersionId }).expect(409); // RESOURCE_CONFLICT
  // TRN-08 y 09
  await pro.get(`${planes}?state=DRAFT`).expect(200);
  await pro.get(`${planes}?state=VALIDATED`).expect(400); // no existe VALIDADO
  await pro.get(`/api/v1/advisees/${ajeno}/training/plans`).expect(404);
  await pro.get(`/api/v1/training/plans/${b.planId}`).expect(200);
  await pro.get(`/api/v1/training/plans/${ajeno}`).expect(404);
  // TRN-10
  const ruta = `/api/v1/training/plans/${b.planId}`;
  const sesion = (intensity: unknown) => ({ blocks: [{ label: 'B', sessions: [{ label: 'A', prescriptions: [{ exerciseVersionId: CATALOGO_DE_EJERCICIOS.sentadilla, sets: [], intensity }] }] }] });
  await pro.patch(ruta).send({ expectedVersion: 'v9', changes: { blocks: [] } }).expect(409);
  await pro.patch(ruta).send({ expectedVersion: b.version, changes: { blocks: [{ label: 'B', microcycles: [{ label: 'S', sessions: [] }], sessions: [{ label: 'A', prescriptions: [] }] }] } }).expect(422);
  await pro.patch(ruta).send({ expectedVersion: b.version, changes: sesion({ criterion: 'RPE', target: { value: 8 } }) }).expect(422);
  await pro.patch(ruta).send({ expectedVersion: b.version, changes: { blocks: [{ label: 'B', sessions: [{ label: 'A', prescriptions: [{ exerciseVersionId: ajeno, sets: [], intensity: null }] }] }] } }).expect(422);
  await pro.patch(ruta).send({ expectedVersion: b.version, objectiveVersionId: ajeno, changes: { blocks: [] } }).expect(422);
  await pro.patch(`/api/v1/training/plans/${ajeno}`).send({ expectedVersion: 'v1', changes: { blocks: [] } }).expect(404);
  const guardado = await pro.patch(ruta).send({ expectedVersion: b.version, changes: estructuraDeEntrenamiento() }).expect(200);
  // TRN-11 y 12
  await pro.post(`${ruta}/validate`).send({ expectedVersion: 'v1' }).expect(409);
  await pro.post(`/api/v1/training/plans/${ajeno}/validate`).send({ expectedVersion: 'v1' }).expect(404);
  await pro.post(`${ruta}/validate`).send({ expectedVersion: guardado.body.data.version }).expect(200);
  await activarPlanDeEntrenamiento(app, c.pro, b.planId, 'v1').expect(409);
  await activarPlanDeEntrenamiento(app, c.pro, ajeno, 'v1').expect(404);
  const act = await activarPlanDeEntrenamiento(app, c.pro, b.planId, guardado.body.data.version).expect(200);
  await pro.patch(ruta).send({ expectedVersion: act.body.data.version, changes: { blocks: [] } }).expect(422); // PLAN_NOT_EDITABLE
  await pro.post(`${ruta}/validate`).send({ expectedVersion: act.body.data.version }).expect(422); // PLAN_NOT_EDITABLE
  await activarPlanDeEntrenamiento(app, c.pro, b.planId, act.body.data.version).expect(422); // OPERATION_NOT_READY
  // Una sucesora vacía no se activa: OPERATION_NOT_READY con sus problemas.
  const vacia = await pro.post(planes).send({ objectiveVersionId: c.objectiveVersionId }).expect(201);
  await activarPlanDeEntrenamiento(app, c.pro, vacia.body.data.planId, vacia.body.data.version).expect(422);
  // Capacidad y conflicto de vigencia.
  const conCapacidad = await prepararProfesional(app, 'contrato-cap', ['ENTRENAMIENTO']);
  await prisma.$transaction((tx) =>
    app.get(ProcesoService).configurarCapacidad(tx, {
      profesionalId: conCapacidad.id,
      capacidad: { modo: 'LIMITADA', limite: 1 },
      actorServicio: 'PRUEBA',
      procedencia: { fuente: 'PROPIA', casoDeUso: 'PRUEBA', operacion: 'CAPACIDAD', superficie: null, requestId: null },
    }),
  );
  const uno = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-cap-1', conCapacidad);
  const bu = await crearBorradorDeEntrenamiento(app, uno);
  await activarPlanDeEntrenamiento(app, conCapacidad, bu.planId, bu.version).expect(200);
  const dos = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-cap-2', conCapacidad);
  const bd = await crearBorradorDeEntrenamiento(app, dos);
  await activarPlanDeEntrenamiento(app, conCapacidad, bd.planId, bd.version).expect(422); // CAPACITY_NOT_AVAILABLE
  const rival = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-rival', undefined);
  await vinculoCompleto(app, rival.pro, uno.ase, 'ENTRENAMIENTO');
  const ev = await conSesion(app, rival.pro.token).post(`/api/v1/advisees/${uno.ase.id}/training/evaluations`).send(cuerpoDeEvaluacionDeEntrenamiento()).expect(201);
  const ob = await conSesion(app, rival.pro.token).post(`/api/v1/advisees/${uno.ase.id}/training/objectives`).send(cuerpoDeObjetivoDeEntrenamiento(ev.body.data.evaluationId)).expect(201);
  const br = await conSesion(app, rival.pro.token).post(`/api/v1/advisees/${uno.ase.id}/training/plans`).send({ objectiveVersionId: ob.body.data.versionId, initialStructure: estructuraDeEntrenamiento() }).expect(201);
  await activarPlanDeEntrenamiento(app, rival.pro, br.body.data.planId, br.body.data.version).expect(409); // ACTIVE_PLAN_CONFLICT
});

it('TEST-CT (WP-06, tramo 1): se ejercitan éxitos y errores de la evaluación, el objetivo y el catálogo de entrenamiento', async () => {
  const c = await circuitoDeEntrenamiento(app, 'contrato');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  const ev = `/api/v1/advisees/${c.ase.id}/training/evaluations`;
  // TRN-01 a 03
  const clave = claveDeIdempotencia();
  const creada = await pro.post(ev, clave).send(cuerpoDeEvaluacionDeEntrenamiento()).expect(201);
  await pro.post(ev, clave).send({ ...cuerpoDeEvaluacionDeEntrenamiento(), professionalNotes: 'otra' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(ev).send({ ...cuerpoDeEvaluacionDeEntrenamiento(), occurredAt: new Date(Date.now() + 86_400_000).toISOString() }).expect(422);
  await pro.post(`/api/v1/advisees/${ajeno}/training/evaluations`).send(cuerpoDeEvaluacionDeEntrenamiento()).expect(404);
  await pro.post(ev).send({ ...cuerpoDeEvaluacionDeEntrenamiento(), extra: 1 }).expect(400);
  await pro.get(ev).expect(200);
  await pro.get(`${ev}?cursor=xx`).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/training/evaluations`).expect(404);
  await pro.get(`/api/v1/training/evaluations/${creada.body.data.evaluationId}`).expect(200);
  await pro.get(`/api/v1/training/evaluations/${ajeno}`).expect(404);
  // TRN-04 a 06
  const ob = `/api/v1/advisees/${c.ase.id}/training/objectives`;
  await pro.post(ob).send(cuerpoDeObjetivoDeEntrenamiento(ajeno)).expect(422); // EVALUATION_NOT_COMPATIBLE
  await pro.post(`/api/v1/advisees/${ajeno}/training/objectives`).send(cuerpoDeObjetivoDeEntrenamiento(creada.body.data.evaluationId)).expect(404);
  await pro.post(ob).send(cuerpoDeObjetivoDeEntrenamiento(creada.body.data.evaluationId)).expect(201);
  await pro.get(ob).expect(200);
  await pro.get(`/api/v1/advisees/${ajeno}/training/objectives`).expect(404);
  await pro.get(`${ob}/effective`).expect(200);
  await pro.get(`/api/v1/advisees/${ajeno}/training/objectives/effective`).expect(404);
  // TRN-13 e INT-TRN-01
  await pro.get('/api/v1/training/exercises?q=press').expect(200);
  await pro.get('/api/v1/training/exercises?zona=pecho').expect(400);
  await ase.get('/api/v1/training/exercises').expect(403);
  // TRN-13-BUSQUEDA (DL-130): la misma lectura con el texto en el cuerpo.
  await pro.post('/api/v1/training/exercises/search').send({ q: 'press', limit: 5 }).expect(200);
  await pro.post('/api/v1/training/exercises/search').send({ q: 'press', zona: 'pecho' }).expect(400); // UNKNOWN_FIELD
  await pro.post('/api/v1/training/exercises/search').send({ q: 'press', cursor: 'basura' }).expect(400); // INVALID_CURSOR
  await ase.post('/api/v1/training/exercises/search').send({ q: 'press' }).expect(403);
  const ejercicio = { name: 'Ejercicio sintético del contrato', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } };
  await pro.post('/api/v1/training/exercises').send(ejercicio).expect(201);

  // TPL-01..05 (plantillas del profesional, DL-108): éxitos; nombre repetido; cuerpo inválido; filtro inválido; ajena;
  // versión esperada vencida; archivar; sin sesión; un asesorado no tiene plantillas.
  const plantilla = await pro.post('/api/v1/training/plan-templates').send({ name: 'Molde de contrato', structure: estructuraDeEntrenamiento() }).expect(201);
  const plantillaId = plantilla.body.data.templateId as string;
  await pro.post('/api/v1/training/plan-templates').send({ name: 'molde de contrato', structure: estructuraDeEntrenamiento() }).expect(409);
  await pro.post('/api/v1/training/plan-templates').send({ name: '', structure: estructuraDeEntrenamiento() }).expect(400);
  await pro.get('/api/v1/training/plan-templates').expect(200);
  await pro.get('/api/v1/training/plan-templates?state=DRAFT').expect(400);
  await pro.get(`/api/v1/training/plan-templates/${plantillaId}`).expect(200);
  await pro.get(`/api/v1/training/plan-templates/${randomUUID()}`).expect(404);
  await ase.get('/api/v1/training/plan-templates').expect(403);
  await pro.post(`/api/v1/training/plan-templates/${plantillaId}/versions`).send({ expectedVersion: 'v99', structure: estructuraDeEntrenamiento() }).expect(409);
  const segunda = await pro.post(`/api/v1/training/plan-templates/${plantillaId}/versions`).send({ expectedVersion: plantilla.body.data.version, structure: estructuraDeEntrenamiento() }).expect(201);
  await pro.patch(`/api/v1/training/plan-templates/${plantillaId}`).send({ expectedVersion: 'v99', name: 'Otro' }).expect(409);
  await pro.patch(`/api/v1/training/plan-templates/${plantillaId}`).send({ expectedVersion: segunda.body.data.version }).expect(400);
  await pro.patch(`/api/v1/training/plan-templates/${plantillaId}`).send({ expectedVersion: segunda.body.data.version, state: 'ARCHIVED' }).expect(200);
  await request(app.getHttpServer()).get('/api/v1/training/plan-templates').expect(401);

  // TPL-06..14 (la preparación de una plantilla, sin persona; DL-182): crear en blanco y como copia, listar, leer,
  // autoguardar, revisar, guardar como plantilla y como versión, descartar, editar una existente y sus versiones.
  const preparaciones = '/api/v1/training/plan-template-drafts';
  const enBlanco = (await pro.post(preparaciones).send({}).expect(201)).body.data as { draftId: string; version: string };
  await pro.post(preparaciones).send({ fromTemplateVersionId: randomUUID() }).expect(404);
  await pro.post(preparaciones).send({ adviseeId: randomUUID() }).expect(400);
  await ase.post(preparaciones).send({}).expect(403);
  await pro.get(preparaciones).expect(200);
  await pro.get(`${preparaciones}?cursor=basura`).expect(400);
  await pro.get(`${preparaciones}/${enBlanco.draftId}`).expect(200);
  await pro.get(`${preparaciones}/${randomUUID()}`).expect(404);
  await pro.patch(`${preparaciones}/${enBlanco.draftId}`).send({ expectedVersion: 'v99', structure: estructuraDeEntrenamiento() }).expect(409);
  const conOtroEjercicio = { blocks: [{ label: 'F', sessions: [{ label: 'A', prescriptions: [{ exerciseVersionId: randomUUID(), sets: [{ repetitions: { value: 8 } }], intensity: null }] }] }] };
  await pro.patch(`${preparaciones}/${enBlanco.draftId}`).send({ expectedVersion: enBlanco.version, structure: conOtroEjercicio }).expect(422);
  await pro.patch(`${preparaciones}/${enBlanco.draftId}`).send({ expectedVersion: enBlanco.version, structure: estructuraDeEntrenamiento(), extra: 1 }).expect(400);
  const preparada = (await pro.patch(`${preparaciones}/${enBlanco.draftId}`).send({ expectedVersion: enBlanco.version, structure: estructuraDeEntrenamiento(), name: 'Molde preparado' }).expect(200)).body.data as { draftId: string; version: string };
  await pro.post(`${preparaciones}/${enBlanco.draftId}/review`).send({ expectedVersion: preparada.version }).expect(200);
  await pro.post(`${preparaciones}/${enBlanco.draftId}/review`).send({ expectedVersion: 'v99' }).expect(409);
  // Sin nombre ni sesiones: 422 OPERATION_NOT_READY. Con el nombre de otra: 409 TEMPLATE_NAME_TAKEN.
  const sinNombre = (await pro.post(preparaciones).send({}).expect(201)).body.data as { draftId: string; version: string };
  await pro.post(`${preparaciones}/${sinNombre.draftId}/publish`).send({ expectedVersion: sinNombre.version }).expect(422);
  const tomado = (await pro.patch(`${preparaciones}/${sinNombre.draftId}`).send({ expectedVersion: sinNombre.version, structure: estructuraDeEntrenamiento(), name: 'molde de contrato' }).expect(200)).body.data as { version: string };
  await pro.post(`${preparaciones}/${sinNombre.draftId}/publish`).send({ expectedVersion: tomado.version }).expect(409);
  await pro.post(`${preparaciones}/${sinNombre.draftId}/discard`).send({ expectedVersion: 'v99' }).expect(409);
  await pro.post(`${preparaciones}/${sinNombre.draftId}/discard`).send({ expectedVersion: tomado.version }).expect(200);
  const guardadaComoPlantilla = (await pro.post(`${preparaciones}/${enBlanco.draftId}/publish`).send({ expectedVersion: preparada.version }).expect(201)).body.data as { templateId: string; versionId: string };
  await pro.post(`${preparaciones}/${enBlanco.draftId}/publish`).send({ expectedVersion: preparada.version }).expect(404);
  // Editar la existente (201 y, otra vez, 200), una archivada (422) y una que no existe (404).
  const deLaExistente = (await pro.put(`/api/v1/training/plan-templates/${guardadaComoPlantilla.templateId}/draft`).send({}).expect(201)).body.data as { draftId: string; version: string };
  await pro.put(`/api/v1/training/plan-templates/${guardadaComoPlantilla.templateId}/draft`).send({}).expect(200);
  await pro.put(`/api/v1/training/plan-templates/${plantillaId}/draft`).send({}).expect(422);
  await pro.put(`/api/v1/training/plan-templates/${randomUUID()}/draft`).send({}).expect(404);
  // Sin cambios frente a la versión de base: no se guarda una versión igual (PLT-D10).
  await pro.post(`${preparaciones}/${deLaExistente.draftId}/publish`).send({ expectedVersion: deLaExistente.version }).expect(422);
  await pro.post(preparaciones).send({ fromTemplateVersionId: guardadaComoPlantilla.versionId }).expect(201);
  await pro.get(`/api/v1/training/plan-templates/${guardadaComoPlantilla.templateId}/versions`).expect(200);
  await pro.get(`/api/v1/training/plan-templates/${randomUUID()}/versions`).expect(404);
  await ase.get(`/api/v1/training/plan-templates/${guardadaComoPlantilla.templateId}/versions`).expect(403);

  // TPN-01..05 (plantillas de comidas, DL-108): con un circuito de nutrición.
  const nut = await circuitoListoParaPlanificar(app, 'contrato-tpn');
  const nutPro = conSesion(app, nut.pro.token);
  const tpn = await nutPro.post('/api/v1/nutrition/plan-templates').send({ name: 'Molde de comidas', structure: estructura(nut.arroz, nut.pollo) }).expect(201);
  const tpnId = tpn.body.data.templateId as string;
  await nutPro.post('/api/v1/nutrition/plan-templates').send({ name: 'molde de comidas', structure: estructura(nut.arroz, nut.pollo) }).expect(409);
  await nutPro.post('/api/v1/nutrition/plan-templates').send({ name: '', structure: estructura(nut.arroz, nut.pollo) }).expect(400);
  await nutPro.get('/api/v1/nutrition/plan-templates').expect(200);
  await nutPro.get('/api/v1/nutrition/plan-templates?state=DRAFT').expect(400);
  await nutPro.get(`/api/v1/nutrition/plan-templates/${tpnId}`).expect(200);
  await nutPro.get(`/api/v1/nutrition/plan-templates/${randomUUID()}`).expect(404);
  await conSesion(app, nut.ase.token).get('/api/v1/nutrition/plan-templates').expect(403);
  await nutPro.post(`/api/v1/nutrition/plan-templates/${tpnId}/versions`).send({ expectedVersion: 'v99', structure: estructura(nut.arroz, nut.pollo) }).expect(409);
  const conRecetaInexistente = estructuraConRecetas([{ label: 'R', recipeVersionId: randomUUID() }], nut.pollo);
  await nutPro.post(`/api/v1/nutrition/plan-templates/${tpnId}/versions`).send({ expectedVersion: tpn.body.data.version, structure: conRecetaInexistente }).expect(422); // NUTRITION_PLAN_STRUCTURE_INVALID (DL-258)
  const tpn2 = await nutPro.post(`/api/v1/nutrition/plan-templates/${tpnId}/versions`).send({ expectedVersion: tpn.body.data.version, structure: estructura(nut.arroz, nut.pollo) }).expect(201);
  await nutPro.patch(`/api/v1/nutrition/plan-templates/${tpnId}`).send({ expectedVersion: 'v99', name: 'Otro' }).expect(409);
  await nutPro.patch(`/api/v1/nutrition/plan-templates/${tpnId}`).send({ expectedVersion: tpn2.body.data.version }).expect(400);
  await nutPro.patch(`/api/v1/nutrition/plan-templates/${tpnId}`).send({ expectedVersion: tpn2.body.data.version, state: 'ARCHIVED' }).expect(200);
  await request(app.getHttpServer()).get('/api/v1/nutrition/plan-templates').expect(401);

  // TPN-06..13 (la preparación de una plantilla de comidas, sin persona; DL-266).
  const enCurso = '/api/v1/nutrition/plan-template-drafts';
  type EnCurso = { draftId: string; version: string };
  const comidas = estructura(nut.arroz, nut.pollo);
  const nueva = (await nutPro.post(enCurso).send({}).expect(201)).body.data as EnCurso;
  await nutPro.post(enCurso).send({ fromTemplateVersionId: randomUUID() }).expect(404);
  await nutPro.post(enCurso).send({ adviseeId: randomUUID() }).expect(400);
  await conSesion(app, nut.ase.token).post(enCurso).send({}).expect(403);
  await nutPro.get(enCurso).expect(200);
  await nutPro.get(`${enCurso}?cursor=basura`).expect(400);
  await nutPro.get(`${enCurso}/${nueva.draftId}`).expect(200);
  await nutPro.get(`${enCurso}/${randomUUID()}`).expect(404);
  await nutPro.patch(`${enCurso}/${nueva.draftId}`).send({ expectedVersion: 'v99', structure: comidas }).expect(409);
  await nutPro.patch(`${enCurso}/${nueva.draftId}`).send({ expectedVersion: nueva.version, structure: estructura(randomUUID(), nut.pollo) }).expect(422); // VALIDATION_FAILED
  await nutPro.patch(`${enCurso}/${nueva.draftId}`).send({ expectedVersion: nueva.version, structure: conRecetaInexistente }).expect(422); // NUTRITION_PLAN_STRUCTURE_INVALID
  await nutPro.patch(`${enCurso}/${nueva.draftId}`).send({ expectedVersion: nueva.version, structure: comidas, extra: 1 }).expect(400);
  await nutPro.post(`${enCurso}/${nueva.draftId}/publish`).send({ expectedVersion: nueva.version }).expect(422); // OPERATION_NOT_READY
  const conNombre = (await nutPro.patch(`${enCurso}/${nueva.draftId}`).send({ expectedVersion: nueva.version, structure: comidas, name: 'Comidas preparadas' }).expect(200)).body.data as EnCurso;
  await nutPro.post(`${enCurso}/${nueva.draftId}/review`).send({ expectedVersion: conNombre.version }).expect(200);
  await nutPro.post(`${enCurso}/${nueva.draftId}/review`).send({ expectedVersion: 'v99' }).expect(409);
  const deComidas = (await nutPro.post(`${enCurso}/${nueva.draftId}/publish`).send({ expectedVersion: conNombre.version }).expect(201)).body.data as { templateId: string; versionId: string };
  const copia = (await nutPro.post(enCurso).send({ fromTemplateVersionId: deComidas.versionId }).expect(201)).body.data as EnCurso;
  const tomada = (await nutPro.patch(`${enCurso}/${copia.draftId}`).send({ expectedVersion: copia.version, structure: comidas, name: 'comidas PREPARADAS' }).expect(200)).body.data as EnCurso;
  await nutPro.post(`${enCurso}/${copia.draftId}/publish`).send({ expectedVersion: tomada.version }).expect(409); // TEMPLATE_NAME_TAKEN
  await nutPro.post(`${enCurso}/${copia.draftId}/discard`).send({ expectedVersion: 'v99' }).expect(409);
  await nutPro.post(`${enCurso}/${copia.draftId}/discard`).send({ expectedVersion: tomada.version }).expect(200);
  await nutPro.put(`/api/v1/nutrition/plan-templates/${deComidas.templateId}/draft`).send({}).expect(201);
  await nutPro.put(`/api/v1/nutrition/plan-templates/${deComidas.templateId}/draft`).send({}).expect(200);
  await nutPro.put(`/api/v1/nutrition/plan-templates/${tpnId}/draft`).send({}).expect(422); // TEMPLATE_ARCHIVED
  await nutPro.put(`/api/v1/nutrition/plan-templates/${randomUUID()}/draft`).send({}).expect(404);

  // HAB-01..05 («Mis habituales» de entrenamiento, DL-109): marcar, listar y quitar un ejercicio habitual (inexistente
  // 422, estado inválido 400, asesorado 403); sesión habitual guardada, nombre repetido 409, `replaces` inexistente 404,
  // ejercicio inexistente 422, cuerpo inválido 400, límite inválido 400, versión vencida 409, renombrar, quitar, sin sesión.
  const buscado = await pro.get('/api/v1/training/exercises?q=sentadilla').expect(200);
  const ejercicioHabitualId = buscado.body.data[0].exerciseId as string;
  await pro.patch(`/api/v1/training/favorite-exercises/${ejercicioHabitualId}`).send({ state: 'MARKED' }).expect(200);
  await pro.patch(`/api/v1/training/favorite-exercises/${randomUUID()}`).send({ state: 'MARKED' }).expect(422);
  await pro.patch(`/api/v1/training/favorite-exercises/${ejercicioHabitualId}`).send({ state: 'FAVORITO' }).expect(400);
  await pro.get('/api/v1/training/favorite-exercises').expect(200);
  await ase.get('/api/v1/training/favorite-exercises').expect(403);
  const sesionHabitual = { label: 'Sesión de contrato', prescriptions: [{ exerciseVersionId: CATALOGO_DE_EJERCICIOS.sentadilla, sets: [], intensity: null }] };
  const hab = await pro.post('/api/v1/training/session-presets').send({ name: 'Pierna de contrato', structure: sesionHabitual }).expect(201);
  const habId = hab.body.data.presetId as string;
  await pro.post('/api/v1/training/session-presets').send({ name: 'pierna de contrato', structure: sesionHabitual }).expect(409);
  await pro.post('/api/v1/training/session-presets').send({ name: 'Otra', structure: sesionHabitual, replaces: randomUUID() }).expect(404);
  await pro.post('/api/v1/training/session-presets').send({ name: 'Con ajeno', structure: { ...sesionHabitual, prescriptions: [{ exerciseVersionId: randomUUID(), sets: [], intensity: null }] } }).expect(422);
  await pro.post('/api/v1/training/session-presets').send({ name: '', structure: sesionHabitual }).expect(400);
  await pro.get('/api/v1/training/session-presets').expect(200);
  await pro.get('/api/v1/training/session-presets?limit=0').expect(400);
  await pro.patch(`/api/v1/training/session-presets/${habId}`).send({ expectedVersion: 'v99', name: 'Otro' }).expect(409);
  await pro.patch(`/api/v1/training/session-presets/${habId}`).send({ expectedVersion: hab.body.data.version }).expect(400);
  await pro.patch(`/api/v1/training/session-presets/${randomUUID()}`).send({ expectedVersion: hab.body.data.version, name: 'Otro' }).expect(404);
  const habRenombrado = await pro.patch(`/api/v1/training/session-presets/${habId}`).send({ expectedVersion: hab.body.data.version, name: 'Pierna renombrada' }).expect(200);
  await pro.patch(`/api/v1/training/session-presets/${habId}`).send({ expectedVersion: habRenombrado.body.data.version, state: 'REMOVED' }).expect(200);
  await pro.patch(`/api/v1/training/favorite-exercises/${ejercicioHabitualId}`).send({ state: 'REMOVED' }).expect(200);
  await request(app.getHttpServer()).get('/api/v1/training/session-presets').expect(401);

  // HAN-01..05 («Mis habituales» de nutrición, DL-109): lo mismo con alimentos y comidas, con el circuito de nutrición.
  await nutPro.patch(`/api/v1/nutrition/favorite-items/${nut.arroz}`).send({ state: 'MARKED' }).expect(200);
  await nutPro.patch(`/api/v1/nutrition/favorite-items/${randomUUID()}`).send({ state: 'MARKED' }).expect(422);
  await nutPro.patch(`/api/v1/nutrition/favorite-items/${nut.arroz}`).send({ state: 'FAVORITO' }).expect(400);
  await nutPro.get('/api/v1/nutrition/favorite-items').expect(200);
  await conSesion(app, nut.ase.token).get('/api/v1/nutrition/favorite-items').expect(403);
  const comidaHabitual = (estructura(nut.arroz, nut.pollo).dayTypes as Array<{ meals: unknown[] }>)[0]!.meals[0];
  const han = await nutPro.post('/api/v1/nutrition/meal-presets').send({ name: 'Almuerzo de contrato', structure: comidaHabitual }).expect(201);
  const hanId = han.body.data.presetId as string;
  await nutPro.post('/api/v1/nutrition/meal-presets').send({ name: 'almuerzo de contrato', structure: comidaHabitual }).expect(409);
  await nutPro.post('/api/v1/nutrition/meal-presets').send({ name: 'Otra', structure: comidaHabitual, replaces: randomUUID() }).expect(404);
  await nutPro.post('/api/v1/nutrition/meal-presets').send({ name: '', structure: comidaHabitual }).expect(400);
  await nutPro.get('/api/v1/nutrition/meal-presets').expect(200);
  await nutPro.get('/api/v1/nutrition/meal-presets?limit=0').expect(400);
  await nutPro.patch(`/api/v1/nutrition/meal-presets/${hanId}`).send({ expectedVersion: 'v99', name: 'Otro' }).expect(409);
  await nutPro.patch(`/api/v1/nutrition/meal-presets/${hanId}`).send({ expectedVersion: han.body.data.version }).expect(400);
  await nutPro.patch(`/api/v1/nutrition/meal-presets/${randomUUID()}`).send({ expectedVersion: han.body.data.version, name: 'Otro' }).expect(404);
  const hanRenombrado = await nutPro.patch(`/api/v1/nutrition/meal-presets/${hanId}`).send({ expectedVersion: han.body.data.version, name: 'Almuerzo renombrado' }).expect(200);
  await nutPro.patch(`/api/v1/nutrition/meal-presets/${hanId}`).send({ expectedVersion: hanRenombrado.body.data.version, state: 'REMOVED' }).expect(200);
  await nutPro.patch(`/api/v1/nutrition/favorite-items/${nut.arroz}`).send({ state: 'REMOVED' }).expect(200);
  await request(app.getHttpServer()).get('/api/v1/nutrition/meal-presets').expect(401);

  // FAV-01..06 (las favoritas del profesional, DL-251): marcar, listar y quitar una receta, una plantilla de cada área y una
  // de BE; inexistente 404, estado inválido 400, la persona 403 y sin sesión 401.
  const recetaFavorita = await prisma.$transaction(async (tx) => {
    const { id } = await tx.receta.create({ data: { profesionalId: nut.pro.id }, select: { id: true } });
    await tx.versionDeReceta.create({ data: { recetaId: id, numero: 1, nombre: 'De la prueba', porciones: 1, pasos: [], ingredientes: [{}], metodoDeCalculo: 'SUM_SOURCE_PER_100G_V1', resultado: {}, autorId: nut.pro.id, procedencia: {} } });
    return id;
  });
  await nutPro.patch(`/api/v1/nutrition/favorites/recipes/${recetaFavorita}`).send({ state: 'MARKED' }).expect(200);
  await nutPro.patch(`/api/v1/nutrition/favorites/recipes/${randomUUID()}`).send({ state: 'MARKED' }).expect(404);
  await nutPro.patch(`/api/v1/nutrition/favorites/recipes/${recetaFavorita}`).send({ state: 'FAVORITO' }).expect(400);
  await nutPro.patch(`/api/v1/nutrition/favorites/meal-templates/${tpnId}`).send({ state: 'MARKED' }).expect(200);
  await nutPro.patch(`/api/v1/nutrition/favorites/meal-templates/${randomUUID()}`).send({ state: 'MARKED' }).expect(404);
  await nutPro.get('/api/v1/nutrition/favorites').expect(200);
  await nutPro.get('/api/v1/nutrition/favorites?limit=1').expect(400);
  await conSesion(app, nut.ase.token).get('/api/v1/nutrition/favorites').expect(403);
  await pro.patch(`/api/v1/training/favorites/templates/${plantilla.body.data.templateId}`).send({ state: 'MARKED' }).expect(200);
  await pro.patch(`/api/v1/training/favorites/templates/${randomUUID()}`).send({ state: 'MARKED' }).expect(404);
  await pro.patch('/api/v1/training/favorites/base-templates/BE-TORSO-PIERNA').send({ state: 'MARKED' }).expect(200);
  await pro.patch('/api/v1/training/favorites/base-templates/BE-NO-EXISTE').send({ state: 'MARKED' }).expect(404);
  await pro.get('/api/v1/training/favorites').expect(200);
  await pro.patch('/api/v1/training/favorites/base-templates/BE-TORSO-PIERNA').send({ state: 'REMOVED' }).expect(200);
  await ase.get('/api/v1/training/favorites').expect(403);
  await request(app.getHttpServer()).get('/api/v1/training/favorites').expect(401);
  // CNX-01..04 (las claves de conexión, DL-262): crear, listar, entrar y quitar; la persona 403, inexistente 404, sin sesión 401.
  const claveDeConexion = (await nutPro.post('/api/v1/me/connection-keys').send({ name: 'Claude', canSave: false }).expect(201)).body.data;
  await nutPro.post('/api/v1/me/connection-keys').send({ name: 'Claude' }).expect(400);
  await conSesion(app, nut.ase.token).post('/api/v1/me/connection-keys').send({ name: 'Claude', canSave: false }).expect(403);
  await nutPro.get('/api/v1/me/connection-keys').expect(200);
  await nutPro.get('/api/v1/me/connection-keys?limit=1').expect(400);
  await request(app.getHttpServer()).get('/api/v1/me/connection-keys').expect(401);
  await request(app.getHttpServer()).post('/api/v1/auth/connection-sessions').send({ key: claveDeConexion.secret }).expect(201);
  await request(app.getHttpServer()).post('/api/v1/auth/connection-sessions').send({ key: 'otra' }).expect(401);
  await request(app.getHttpServer()).post('/api/v1/auth/connection-sessions').send({}).expect(400);
  await nutPro.delete(`/api/v1/me/connection-keys/${randomUUID()}`).expect(404);
  await nutPro.delete(`/api/v1/me/connection-keys/${claveDeConexion.key.keyId}`).expect(200);
  await pro.post('/api/v1/training/exercises').send({ ...ejercicio, muscleZones: [{ zoneId: 'zone_x', role: 'PRIMARY' }] }).expect(422);
  await pro.post('/api/v1/training/exercises').send({ ...ejercicio, extra: 1 }).expect(400);
  await ase.post('/api/v1/training/exercises').send(ejercicio).expect(403);
});

it('TEST-CT (WP-07): FRM-01 a 08 — catálogo, Solicitud, Respuesta y rectificación', async () => {
  const PLANTILLA_SALUD = '7aa84959-7702-4749-bf70-7fdc574db6ca';
  const VERSION_SALUD = '349161b3-b831-4df1-896f-484517393a57';
  // FRM-HABITOS v1 (P0, con un NUMBER), en una copia de prueba: desde la ronda 2.1 la del catálogo es histórica (DL-165).
  const VERSION_HABITOS = (await sembrarCopiaDeLaVersion(prisma, VERSION_HABITOS_V1, 'ct-frm')).versionId;

  const proParte = await prepararProfesional(app, 'frm', ['ENTRENAMIENTO']);
  const pro = conSesion(app, proParte.token);
  const aseParte = await prepararAsesorado(app, 'frm', { a3: true });
  const ase = conSesion(app, aseParte.token);
  await vinculoCompleto(app, proParte, aseParte, 'ENTRENAMIENTO');
  const ajenoParte = await prepararProfesional(app, 'frm-ajeno', ['ENTRENAMIENTO']);
  const ajeno = conSesion(app, ajenoParte.token);

  // FRM-01/02 — catálogo (metadatos, sin PDP)
  const lista = await pro.get('/api/v1/form-templates').expect(200);
  expect((lista.body.data as unknown[]).length).toBeGreaterThan(0);
  await pro.get('/api/v1/form-templates?status=BOGUS').expect(400);
  const version = await pro.get(`/api/v1/form-templates/${PLANTILLA_SALUD}/versions/${VERSION_SALUD}`).expect(200);
  expect(version.body.data.sections[0].fields[0].fieldCode).toBe('condiciones_declaradas');
  await pro.get(`/api/v1/form-templates/${PLANTILLA_SALUD}/versions/${randomUUID()}`).expect(404);

  // FRM-03 — crear la Solicitud
  const cuerpoDeSolicitud = {
    templateVersionId: VERSION_SALUD,
    purpose: 'Seguridad del entrenamiento',
    scope: 'ENTRENAMIENTO',
    requestedFieldCodes: ['condiciones_declaradas', 'dolor_o_lesiones'],
    requiredFieldCodes: ['condiciones_declaradas'],
  };
  const claveDeSolicitud = claveDeIdempotencia();
  const creada = await pro.post(`/api/v1/advisees/${aseParte.id}/form-requests`, claveDeSolicitud).send(cuerpoDeSolicitud).expect(201);
  const formRequestId = creada.body.data.formRequestId as string;
  expect(creada.body.data.status).toBe('PENDING');
  await pro.post(`/api/v1/advisees/${aseParte.id}/form-requests`, claveDeSolicitud).send(cuerpoDeSolicitud).expect(201); // replay idempotente
  await pro.post(`/api/v1/advisees/${aseParte.id}/form-requests`, claveDeSolicitud).send({ ...cuerpoDeSolicitud, purpose: 'Otro propósito' }).expect(409);
  await request(app.getHttpServer()).post(`/api/v1/advisees/${aseParte.id}/form-requests`).set('Authorization', `Bearer ${proParte.token}`).send(cuerpoDeSolicitud).expect(400);
  await pro.post(`/api/v1/advisees/${aseParte.id}/form-requests`).send({ ...cuerpoDeSolicitud, requiredFieldCodes: ['medicacion_relevante'] }).expect(422); // requerido fuera de lo solicitado
  await pro.post(`/api/v1/advisees/${aseParte.id}/form-requests`).send({ ...cuerpoDeSolicitud, templateVersionId: randomUUID() }).expect(422); // plantilla inexistente
  await pro.post(`/api/v1/advisees/${randomUUID()}/form-requests`).send(cuerpoDeSolicitud).expect(404); // sin vínculo

  // FRM-04 — listar del lado del profesional
  const listaDelProfesional = await pro.get(`/api/v1/advisees/${aseParte.id}/form-requests`).expect(200);
  expect((listaDelProfesional.body.data as { formRequestId: string }[]).some((s) => s.formRequestId === formRequestId)).toBe(true);
  await pro.get(`/api/v1/advisees/${randomUUID()}/form-requests`).expect(200); // vacío: no revela si el id corresponde a alguien

  // FRM-05 — detalle actor-scoped
  const detalleDelProfesional = await pro.get(`/api/v1/form-requests/${formRequestId}`).expect(200);
  expect(detalleDelProfesional.body.data.response).toBeNull();
  const detalleDelAsesorado = await ase.get(`/api/v1/form-requests/${formRequestId}`).expect(200);
  expect(detalleDelAsesorado.body.data.request.formRequestId).toBe(formRequestId);
  await ajeno.get(`/api/v1/form-requests/${formRequestId}`).expect(404);
  await pro.get(`/api/v1/form-requests/${randomUUID()}`).expect(404);

  // FRM-06 — Solicitudes propias del asesorado, con `respondable`
  const propias = await ase.get('/api/v1/me/form-requests').expect(200);
  const propia = (propias.body.data as { formRequestId: string; respondable: boolean }[]).find((s) => s.formRequestId === formRequestId);
  expect(propia?.respondable).toBe(true);

  // FRM-07 — responder
  const respuestaCuerpo = { answers: [{ fieldCode: 'condiciones_declaradas', value: 'Sin condiciones' }] };
  const respondida = await ase.post(`/api/v1/me/form-requests/${formRequestId}/responses`).send(respuestaCuerpo).expect(201);
  const formResponseId = respondida.body.data.formResponseId as string;
  expect(respondida.body.data.version).toBe('v1');
  await ase.post(`/api/v1/me/form-requests/${formRequestId}/responses`).send(respuestaCuerpo).expect(422); // ya respondida
  // Otra Solicitud, de la otra plantilla, para un valor de tipo incorrecto (NUMBER esperado, string enviado).
  const otraSolicitud = await pro
    .post(`/api/v1/advisees/${aseParte.id}/form-requests`)
    .send({ templateVersionId: VERSION_HABITOS, purpose: 'Hábitos', scope: 'ENTRENAMIENTO', requestedFieldCodes: ['horas_de_sueno'], requiredFieldCodes: ['horas_de_sueno'] })
    .expect(201);
  await ase
    .post(`/api/v1/me/form-requests/${otraSolicitud.body.data.formRequestId}/responses`)
    .send({ answers: [{ fieldCode: 'horas_de_sueno', value: 'ocho' }] })
    .expect(422);
  await pro.post(`/api/v1/me/form-requests/${formRequestId}/responses`).send(respuestaCuerpo).expect(404); // el profesional no es el titular

  // FRM-08 — rectificar
  const rectificada = await ase
    .post(`/api/v1/me/form-responses/${formResponseId}/rectifications`)
    .send({ expectedVersion: 'v1', reason: 'Corrijo un dato mal tipeado.', answers: [{ fieldCode: 'condiciones_declaradas', value: 'Asma leve' }] })
    .expect(201);
  expect(rectificada.body.data.version).toBe('v2');
  await ase
    .post(`/api/v1/me/form-responses/${formResponseId}/rectifications`)
    .send({ expectedVersion: 'v1', reason: 'Con la versión vieja.', answers: [{ fieldCode: 'condiciones_declaradas', value: 'x' }] })
    .expect(409);
  await ajeno
    .post(`/api/v1/me/form-responses/${formResponseId}/rectifications`)
    .send({ expectedVersion: 'v2', reason: 'x', answers: [{ fieldCode: 'condiciones_declaradas', value: 'x' }] })
    .expect(404);
});

it('TEST-CT (DL-164): FRI-01 a 08 — la definición V2, la bandeja, la vista, responder y rectificar en V2, y la propuesta del profesional', async () => {
  const c = await circuitoV2(app, prisma, 'ct-fri');
  const pro = fri(app, c.pro.token);
  const ase = fri(app, c.ase.token);
  const otroParte = await prepararProfesional(app, 'ct-fri-otro', ['NUTRICION']);
  await vinculoCompleto(app, otroParte, c.ase, 'NUTRICION');
  const otro = fri(app, otroParte.token);
  const oculta = RESPUESTAS_V2.map((r) => (r.fieldCode === 'ini_condiciones' ? { fieldCode: r.fieldCode, answer: { type: 'MULTI_CHOICE', options: ['hipertension'], otherText: null } } : r));

  // FRI-01 — la definición, en V2
  await ase.definicion(c.plantillaId, c.versionId).expect(200);
  await ase.definicion(c.plantillaId, randomUUID()).expect(404);
  await conSesion(app, c.ase.token).get(`/api/v1/form-templates/${c.plantillaId}/versions/${c.versionId}/definition?x=1`).expect(400);

  // FRI-02 — la bandeja
  await ase.bandeja().expect(200);
  await ase.bandeja('?status=BOGUS').expect(400); // INVALID_REQUEST
  await ase.bandeja('?cursor=basura').expect(400); // INVALID_CURSOR

  // FRI-03 — la vista, para los dos actores
  await ase.vista(c.formRequestId).expect(200);
  await pro.vista(c.formRequestId).expect(200);
  await otro.vista(c.formRequestId).expect(404);
  await conSesion(app, c.ase.token).get(`/api/v1/form-requests/${c.formRequestId}/view?x=1`).expect(400);

  // FRI-06 — cargar y reemplazar
  await pro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(201);
  await pro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(409); // ya hay una pendiente
  await pro.cargar(c.formRequestId, { expectedVersion: 'v1', answers: conAgua(5) }).expect(200);
  await pro.cargar(c.formRequestId, { expectedVersion: 'v1', answers: conAgua(5) }).expect(409); // VERSION_CONFLICT
  await pro.cargar(c.formRequestId, { expectedVersion: 'v2', answers: oculta }).expect(422); // FORM_RESPONSE_INVALID (lo oculto)
  await pro.cargar(c.formRequestId, { expectedVersion: 'v2', answers: RESPUESTAS_V2, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await otro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(404);
  await request(app.getHttpServer()).put(`/api/v1/form-requests/${c.formRequestId}/proposal`).set('Authorization', `Bearer ${c.pro.token}`).send({ expectedVersion: 'v2', answers: RESPUESTAS_V2 }).expect(400); // sin Idempotency-Key

  // FRI-08 — rechazar (la persona)
  await ase.rechazar(c.formRequestId, { expectedVersion: 'v1' }).expect(409);
  await pro.rechazar(c.formRequestId, { expectedVersion: 'v2' }).expect(404); // el profesional no es el titular
  await ase.rechazar(c.formRequestId, { expectedVersion: 'v2' }).expect(200);
  await ase.rechazar(c.formRequestId, { expectedVersion: 'v2' }).expect(409);

  // FRI-07 — retirar (el profesional)
  await pro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(201);
  await pro.retirar(c.formRequestId, { expectedVersion: 'v9' }).expect(409);
  await otro.retirar(c.formRequestId, { expectedVersion: 'v1' }).expect(404);
  await pro.retirar(c.formRequestId, { expectedVersion: 'v1' }).expect(200);
  await pro.retirar(c.formRequestId, { expectedVersion: 'v1' }).expect(409);

  // FRI-04 — responder, confirmando la propuesta
  const tercera = (await pro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(201)).body.data.proposalId as string;
  await ase.responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(409); // hay una pendiente que no se vio
  await ase.responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: { proposalId: tercera, expectedVersion: 'v7' } }).expect(409);
  await ase.responder(c.formRequestId, { answers: oculta, fromProposal: { proposalId: tercera, expectedVersion: 'v1' } }).expect(422);
  await pro.responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(404); // el profesional no es el titular
  await ase.responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: { proposalId: tercera, expectedVersion: 'v1' }, extra: 1 }).expect(400);
  const claveFri = claveDeIdempotencia();
  const confirmada = await ase.responder(c.formRequestId, { answers: conAgua(8), fromProposal: { proposalId: tercera, expectedVersion: 'v1' } }, claveFri).expect(201);
  await ase.responder(c.formRequestId, { answers: conAgua(8), fromProposal: { proposalId: tercera, expectedVersion: 'v1' } }, claveFri).expect(201); // replay
  await ase.responder(c.formRequestId, { answers: conAgua(9), fromProposal: { proposalId: tercera, expectedVersion: 'v1' } }, claveFri).expect(409); // IDEMPOTENCY_KEY_REUSED
  await ase.responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(422); // ya respondida
  await pro.cargar(c.formRequestId, { expectedVersion: null, answers: RESPUESTAS_V2 }).expect(422); // respondida: no hay nada que confirmar
  await request(app.getHttpServer()).post(`/api/v1/me/form-requests/${c.formRequestId}/answers`).set('Authorization', `Bearer ${c.ase.token}`).send({ answers: RESPUESTAS_V2, fromProposal: null }).expect(400); // sin Idempotency-Key

  // FRI-05 — corregir
  const formResponseIdV2 = confirmada.body.data.formResponseId as string;
  await ase.corregir(formResponseIdV2, { expectedVersion: 'v1', reason: 'Ajuste.', answers: RESPUESTAS_V2 }).expect(201);
  await ase.corregir(formResponseIdV2, { expectedVersion: 'v1', reason: 'Vieja.', answers: RESPUESTAS_V2 }).expect(409);
  await ase.corregir(formResponseIdV2, { expectedVersion: 'v2', reason: 'Mal.', answers: oculta }).expect(422);
  await otro.corregir(formResponseIdV2, { expectedVersion: 'v2', reason: 'x', answers: RESPUESTAS_V2 }).expect(404);
  await ase.corregir(formResponseIdV2, { expectedVersion: 'v2', reason: 'x', answers: RESPUESTAS_V2, extra: 1 }).expect(400);

  // Sin el A3 vigente: 403 en la vista, al responder y al corregir (otro circuito, que respondió antes). Rechazar no exige
  // el A3: descarta un dato no confirmado, y sin una pendiente es 409.
  const c2 = await circuitoV2(app, prisma, 'ct-fri-a3');
  const respondida = await fri(app, c2.ase.token).responder(c2.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(201);
  await conSesion(app, c2.ase.token).post(`/api/v1/me/health-data-consents/${await a3Vigente(app, c2.ase.token)}/revoke`).send({}).expect(200);
  await fri(app, c2.ase.token).vista(c2.formRequestId).expect(403);
  await fri(app, c2.ase.token).responder(c2.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(403);
  await fri(app, c2.ase.token).corregir(respondida.body.data.formResponseId as string, { expectedVersion: 'v1', reason: 'x', answers: RESPUESTAS_V2 }).expect(403);
  await fri(app, c2.ase.token).rechazar(c2.formRequestId, { expectedVersion: 'v1' }).expect(409);
});

it('TEST-CT (DL-165, FR-10): HBT-01 a 05 — mis hábitos, una versión nueva, compartirlos, dejar de compartirlos y lo que ve el profesional', async () => {
  const pro = await prepararProfesional(app, 'ct-hbt', ['NUTRICION']);
  const ajeno = await prepararProfesional(app, 'ct-hbt-ajeno', ['NUTRICION']);
  const ase = await prepararAsesorado(app, 'ct-hbt', { a3: true });
  await vinculoCompleto(app, pro, ase, 'NUTRICION');
  const yo = conSesion(app, ase.token);
  const servidor = app.getHttpServer();
  const habitos = [{ fieldCode: 'horas_de_sueno', answer: { type: 'NUMBER', number: 7, unit: 'h' } }];

  // HBT-01 — mis hábitos
  await yo.get('/api/v1/me/habits').expect(200);
  await yo.get('/api/v1/me/habits?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/me/habits').expect(401);

  // HBT-02 — una versión nueva
  const clave = claveDeIdempotencia();
  await yo.post('/api/v1/me/habits', clave).send({ expectedVersion: null, answers: habitos }).expect(201);
  await yo.post('/api/v1/me/habits', clave).send({ expectedVersion: null, answers: habitos }).expect(201); // replay
  await yo.post('/api/v1/me/habits', clave).send({ expectedVersion: 'v1', answers: habitos }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.post('/api/v1/me/habits').send({ expectedVersion: null, answers: habitos }).expect(409); // VERSION_CONFLICT
  await yo.post('/api/v1/me/habits').send({ expectedVersion: 'v1', answers: [{ fieldCode: 'horas_de_sueno', answer: { type: 'NUMBER', number: 30, unit: 'h' } }] }).expect(422); // FORM_RESPONSE_INVALID
  await yo.post('/api/v1/me/habits').send({ expectedVersion: 'v1', answers: habitos, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post('/api/v1/me/habits').set('Authorization', `Bearer ${ase.token}`).send({ expectedVersion: 'v1', answers: habitos }).expect(400); // sin Idempotency-Key

  // HBT-03 — compartirlos
  const compartir = (cambios: Record<string, unknown>) =>
    yo.put('/api/v1/me/habits/sharing').send({ expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, professionalIds: [pro.id], declinedProfessionalIds: [], ...cambios });
  await compartir({ textVersionId: VERSION_VIGENTE.EVIDENCIA_VISUAL.id }).expect(409); // CONSENT_VERSION_STALE
  await compartir({ professionalIds: [ajeno.id] }).expect(422); // HABITS_RECIPIENT_NOT_AVAILABLE
  await compartir({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await compartir({}).expect(200);
  await compartir({}).expect(409); // VERSION_CONFLICT: ya hay una versión

  // HBT-05 — lo que ve el profesional
  await conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/habits`).expect(200);
  await conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/habits?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).get(`/api/v1/advisees/${ase.id}/habits`).expect(404);

  // HBT-04 — dejar de compartirlos
  await yo.post('/api/v1/me/habits/sharing/withdrawal').send({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await yo.post('/api/v1/me/habits/sharing/withdrawal').send({ expectedVersion: 'v1', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/me/habits/sharing/withdrawal').send({ expectedVersion: 'v1' }).expect(200);

  // Sin el A3 vigente: 403 en lo propio (retirar no lo exige).
  await conSesion(app, ase.token).post(`/api/v1/me/health-data-consents/${await a3Vigente(app, ase.token)}/revoke`).send({}).expect(200);
  await yo.get('/api/v1/me/habits').expect(403);
  await yo.post('/api/v1/me/habits').send({ expectedVersion: 'v1', answers: habitos }).expect(403);
  await compartir({ expectedVersion: 'v2' }).expect(403);
});

it('TEST-CT (DL-165, ronda 2.1): HBT-06 a 09 — pedir acceso, lo que sabe el profesional, los pedidos de la persona y su respuesta', async () => {
  const pro = await prepararProfesional(app, 'ct-hbt21', ['NUTRICION']);
  const otro = await prepararProfesional(app, 'ct-hbt21-otro', ['NUTRICION']);
  const ajeno = await prepararProfesional(app, 'ct-hbt21-ajeno', ['NUTRICION']);
  const ase = await prepararAsesorado(app, 'ct-hbt21', { a3: true });
  await vinculoCompleto(app, pro, ase, 'NUTRICION');
  await vinculoCompleto(app, otro, ase, 'NUTRICION');
  const yo = conSesion(app, ase.token);
  const delPro = conSesion(app, pro.token);
  const servidor = app.getHttpServer();
  const PEDIR = `/api/v1/advisees/${ase.id}/habits/access-requests`;

  // HBT-07 — lo que sabe el profesional
  await delPro.get(`/api/v1/advisees/${ase.id}/habits/status`).expect(200);
  await delPro.get(`/api/v1/advisees/${ase.id}/habits/status?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).get(`/api/v1/advisees/${ase.id}/habits/status`).expect(404);
  await request(servidor).get(`/api/v1/advisees/${ase.id}/habits/status`).expect(401);

  // HBT-06 — pedir acceso
  const clave = claveDeIdempotencia();
  const pedido = (await delPro.post(PEDIR, clave).send({ scope: 'NUTRICION' }).expect(201)).body.data as { accessRequestId: string };
  await delPro.post(PEDIR, clave).send({ scope: 'NUTRICION' }).expect(201); // replay
  await delPro.post(PEDIR, clave).send({ scope: 'ANTROPOMETRIA' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await delPro.post(PEDIR).send({ scope: 'NUTRICION' }).expect(422); // HABITS_ACCESS_REQUEST_TOO_SOON
  await delPro.post(PEDIR).send({ scope: 'OTRA' }).expect(400); // INVALID_REQUEST
  await delPro.post(PEDIR).send({ scope: 'NUTRICION', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await conSesion(app, ajeno.token).post(PEDIR).send({ scope: 'NUTRICION' }).expect(404);
  await request(servidor).post(PEDIR).set('Authorization', `Bearer ${pro.token}`).send({ scope: 'NUTRICION' }).expect(400); // sin Idempotency-Key
  const delOtro = (await conSesion(app, otro.token).post(PEDIR).send({ scope: 'NUTRICION' }).expect(201)).body.data as { accessRequestId: string };

  // HBT-08 — los pedidos que esperan
  await yo.get('/api/v1/me/habits/access-requests').expect(200);
  await yo.get('/api/v1/me/habits/access-requests?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/me/habits/access-requests').expect(401);

  // HBT-09 — responder
  const responder = (id: string, cuerpo: Record<string, unknown>, c?: string) => yo.post(`/api/v1/me/habits/access-requests/${id}/answer`, c).send(cuerpo);
  const si = { expectedVersion: 'v1', answer: 'SHARE', sharing: { expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id } };
  await responder(pedido.accessRequestId, { ...si, sharing: null }).expect(400); // INVALID_REQUEST: «Sí» sin lo que vio
  await responder(pedido.accessRequestId, { ...si, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await responder(randomUUID(), si).expect(404);
  await responder(pedido.accessRequestId, { ...si, sharing: { ...si.sharing, textVersionId: VERSION_VIGENTE.EVIDENCIA_VISUAL.id } }).expect(409); // CONSENT_VERSION_STALE
  await responder(pedido.accessRequestId, { ...si, expectedVersion: 'v2' }).expect(409); // VERSION_CONFLICT
  const claveSi = claveDeIdempotencia();
  await responder(pedido.accessRequestId, si, claveSi).expect(200);
  await responder(pedido.accessRequestId, si, claveSi).expect(200); // replay
  await responder(pedido.accessRequestId, { ...si, answer: 'NOT_NOW', sharing: null }, claveSi).expect(409); // IDEMPOTENCY_KEY_REUSED
  await responder(delOtro.accessRequestId, { expectedVersion: 'v1', answer: 'NOT_NOW', sharing: null }).expect(200);
  await request(servidor).post(`/api/v1/me/habits/access-requests/${pedido.accessRequestId}/answer`).set('Authorization', `Bearer ${ase.token}`).send(si).expect(400); // sin Idempotency-Key
  // Ya los recibe: no hay nada que pedir.
  await delPro.post(PEDIR).send({ scope: 'NUTRICION' }).expect(422); // HABITS_ALREADY_SHARED

  // Un profesional que terminó su vínculo con un pedido esperando: decir que sí es 422.
  const fin = await prepararProfesional(app, 'ct-hbt21-fin', ['NUTRICION']);
  const vFin = await vinculoCompleto(app, fin, ase, 'NUTRICION');
  const deFin = (await conSesion(app, fin.token).post(PEDIR).send({ scope: 'NUTRICION' }).expect(201)).body.data as { accessRequestId: string };
  await finalizar(app, ase.token, vFin.vinculoId, await versionDeVinculo(app, ase.token, vFin.vinculoId)).expect(200);
  const version = (await yo.get('/api/v1/me/habits').expect(200)).body.data.sharing.version as string;
  await responder(deFin.accessRequestId, { ...si, sharing: { ...si.sharing, expectedVersion: version } }).expect(422); // HABITS_RECIPIENT_NOT_AVAILABLE

  // Sin el A3 vigente: 403 en lo propio (decir que no, no lo exige).
  await conSesion(app, ase.token).post(`/api/v1/me/health-data-consents/${await a3Vigente(app, ase.token)}/revoke`).send({}).expect(200);
  await yo.get('/api/v1/me/habits/access-requests').expect(403);
  await responder(deFin.accessRequestId, si).expect(403);
});

it('TEST-CT (PF-02 · DL-100/101/102): «Antecedentes para entrenamiento» — FRM-02 sin propiedades nuevas, límites NUMBER en el servidor y la cita de una versión vieja es 409', async () => {
  // La v1 del catálogo: histórica desde DL-164 FI-02 (la v2, con tipos nuevos, es la vigente). FRM-02 la sigue sirviendo en P0.
  const PLANTILLA_ENTRENAMIENTO = '67e4d0b3-cf4a-41e7-9d84-6864c5dde951';
  const VERSION_ENTRENAMIENTO = '0fba80db-0a80-47a7-b183-130232ab7a9c';
  const SEIS = ['trn_objetivo_declarado', 'trn_experiencia', 'trn_dias_por_semana', 'trn_minutos_por_sesion', 'trn_lugar_y_equipamiento', 'trn_preferencias'];
  // Para pedir y responder en P0 (FRM-03 ya no deja pedir la v1): una copia de prueba con el mismo contenido y sus límites.
  const copiaDeP0 = await sembrarAntecedentesDeP0(prisma, 'frm-trn');

  const proParte = await prepararProfesional(app, 'frm-trn', ['ENTRENAMIENTO']);
  const pro = conSesion(app, proParte.token);
  const aseParte = await prepararAsesorado(app, 'frm-trn', { a3: true });
  const ase = conSesion(app, aseParte.token);
  await vinculoCompleto(app, proParte, aseParte, 'ENTRENAMIENTO');

  // FRM-01: aparece al filtrar por ENTRENAMIENTO (el catálogo entero, por cursor: las pruebas siembran plantillas más
  // nuevas y una sola página puede no llegar). FRM-02: los seis campos, y **ninguna propiedad fuera del contrato** (la
  // prueba de éxitos valida el cuerpo contra el esquema estricto que usa la APK 0.11.x).
  expect((await catalogoDePlantillas(app, proParte.token, '&domain=ENTRENAMIENTO')).has('FRM-ENTRENAMIENTO')).toBe(true);
  const version = await pro.get(`/api/v1/form-templates/${PLANTILLA_ENTRENAMIENTO}/versions/${VERSION_ENTRENAMIENTO}`).expect(200);
  const campos = (version.body.data.sections as { fields: Record<string, unknown>[] }[]).flatMap((s) => s.fields);
  expect(campos.map((c) => c.fieldCode)).toEqual(SEIS);
  for (const c of campos) expect(Object.keys(c).sort()).toEqual(['category', 'dataType', 'fieldCode', 'helpText', 'label', 'unit']);
  expect(JSON.stringify(version.body)).not.toContain('numberLimits');

  const solicitud = await pro
    .post(`/api/v1/advisees/${aseParte.id}/form-requests`)
    .send({ templateVersionId: copiaDeP0.versionId, purpose: 'Planificar tu entrenamiento', scope: 'ENTRENAMIENTO', requestedFieldCodes: SEIS, requiredFieldCodes: SEIS.slice(0, 5) })
    .expect(201);
  const responder = `/api/v1/me/form-requests/${solicitud.body.data.formRequestId}/responses`;
  const respuestas = (dias: number, minutos: number) => ({
    answers: [
      { fieldCode: 'trn_objetivo_declarado', value: 'Ganar fuerza para subir escaleras sin cansarme' },
      { fieldCode: 'trn_experiencia', value: 'Caminatas; nada de fuerza en el último año' },
      { fieldCode: 'trn_dias_por_semana', value: dias },
      { fieldCode: 'trn_minutos_por_sesion', value: minutos },
      { fieldCode: 'trn_lugar_y_equipamiento', value: 'En casa, con mancuernas livianas' },
    ],
  });

  // DL-101: días de 1 a 7 y enteros; minutos de 1 a 600 y enteros. Todo lo demás, 422 FORM_RESPONSE_INVALID.
  for (const [dias, minutos] of [[0, 45], [9, 45], [2.5, 45], [-1, 45], [3, 0], [3, 601], [3, 45.5]] as const) {
    const r = await ase.post(responder).send(respuestas(dias, minutos)).expect(422);
    expect(r.body.error.code).toBe('FORM_RESPONSE_INVALID');
  }
  const respondida = await ase.post(responder).send(respuestas(3, 45)).expect(201);

  // La rectificación valida lo mismo (y, como el envío, reemplaza la respuesta completa: lleva los requeridos).
  const rectificar = `/api/v1/me/form-responses/${respondida.body.data.formResponseId}/rectifications`;
  await ase.post(rectificar).send({ expectedVersion: 'v1', reason: 'Tengo un día más.', ...respuestas(8, 45) }).expect(422);
  await ase.post(rectificar).send({ expectedVersion: 'v1', reason: 'Tengo un día más.', ...respuestas(4, 45) }).expect(201);

  // DL-102 (auditoría del PR 102): la cita lleva la versión que el profesional vio. Citar la v1 después de la
  // rectificación es 409 VERSION_CONFLICT, declarado en API-TRN-01; con la v2, el 201 valida contra el esquema de éxito.
  const evaluar = `/api/v1/advisees/${aseParte.id}/training/evaluations`;
  const citando = (expectedVersion: string) => ({
    ...cuerpoDeEvaluacionDeEntrenamiento(),
    formResponseReferences: [{ formResponseId: respondida.body.data.formResponseId, fieldCode: 'trn_dias_por_semana', expectedVersion }],
  });
  expect((await pro.post(evaluar).send(citando('v1')).expect(409)).body.error.code).toBe('VERSION_CONFLICT');
  await pro.post(evaluar).send(citando('v2')).expect(201);
});

it('TEST-CT (WP-NUTRICION-RECETAS): las 18 operaciones REC, MED e ING, con éxitos y errores declarados', async () => {
  const c = await circuitoListoParaPlanificar(app, 'contrato-recetas');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const alimentos = await alimentosUsda(app, c.pro);
  const cuerpo = cuerpoDeReceta(RECETAS[0]!, alimentos);

  // REC-01 · REC-07
  const claveDeReceta = claveDeIdempotencia();
  const receta = (await pro.post('/api/v1/nutrition/recipes', claveDeReceta).send(cuerpo).expect(201)).body.data;
  await pro.post('/api/v1/nutrition/recipes', claveDeReceta).send({ ...cuerpo, name: 'Otro nombre' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post('/api/v1/nutrition/recipes').send({ ...cuerpo, total: 1 }).expect(400); // UNKNOWN_FIELD: el cliente no manda totales
  await request(servidor).post('/api/v1/nutrition/recipes').set('Authorization', `Bearer ${c.pro.token}`).send(cuerpo).expect(400); // sin clave
  await pro.post('/api/v1/nutrition/recipes').send({ ...cuerpo, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: ajeno }] }).expect(422); // CATALOG_REFERENCE_INVALID
  await ase.post('/api/v1/nutrition/recipes').send(cuerpo).expect(403);
  await request(servidor).post('/api/v1/nutrition/recipes').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);
  await pro.post('/api/v1/nutrition/recipe-calculations').send({ servings: 2, ingredients: cuerpo.ingredients }).expect(200);
  await pro.post('/api/v1/nutrition/recipe-calculations').send({ servings: 2 }).expect(400);
  await pro.post('/api/v1/nutrition/recipe-calculations').send({ servings: 1, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemId: ajeno }] }).expect(422);
  await ase.post('/api/v1/nutrition/recipe-calculations').send({ servings: 1, ingredients: cuerpo.ingredients }).expect(403);
  // REC-02 · REC-03
  await pro.get('/api/v1/nutrition/recipes?limit=5').expect(200);
  await pro.get('/api/v1/nutrition/recipes?cursor=basura').expect(400); // INVALID_CURSOR
  await pro.get('/api/v1/nutrition/recipes?orden=asc').expect(400);
  await ase.get('/api/v1/nutrition/recipes').expect(403);
  await pro.get(`/api/v1/nutrition/recipes/${receta.recipeId}`).expect(200);
  await pro.get(`/api/v1/nutrition/recipes/${ajeno}`).expect(404);
  await pro.get(`/api/v1/nutrition/recipes/${receta.recipeId}?x=1`).expect(400);
  await ase.get(`/api/v1/nutrition/recipes/${receta.recipeId}`).expect(403);
  // REC-04
  const editar = (id: string, extra: Record<string, unknown>) => request(servidor).patch(`/api/v1/nutrition/recipes/${id}`).set('Authorization', `Bearer ${c.pro.token}`).set('Idempotency-Key', claveDeIdempotencia()).send({ ...cuerpo, ...extra });
  const editada = (await editar(receta.recipeId, { expectedVersion: receta.version }).expect(200)).body.data;
  await editar(receta.recipeId, { expectedVersion: receta.version }).expect(409); // VERSION_CONFLICT
  await editar(ajeno, { expectedVersion: 'v1' }).expect(404);
  await editar(receta.recipeId, { expectedVersion: editada.version, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: ajeno }] }).expect(422);
  await editar(receta.recipeId, { expectedVersion: editada.version, extra: true }).expect(400);
  // MED-01 · MED-02
  const intencion = (cuerpoDeIntencion: Record<string, unknown>, parte = pro, clave?: string) =>
    parte.post('/api/v1/me/media/upload-intents', clave).send({ purpose: 'RECIPE_REFERENCE', contentType: 'image/png', byteSize: FOTOS[0]!.length, provenance: 'AI_GENERATED', authorship: null, ...cuerpoDeIntencion });
  const claveDeIntencion = claveDeIdempotencia();
  const subida = (await intencion({}, pro, claveDeIntencion).expect(201)).body.data;
  await intencion({ byteSize: 10 }, pro, claveDeIntencion).expect(409); // IDEMPOTENCY_KEY_REUSED
  await intencion({ contentType: 'image/gif' }).expect(422); // FILE_TYPE_NOT_ALLOWED
  await intencion({ byteSize: 10 * 1024 * 1024 + 1 }).expect(422); // FILE_SIZE_NOT_ALLOWED
  await intencion({ purpose: 'MEAL_EVIDENCE', provenance: 'AI_GENERATED' }, ase).expect(422); // VALIDATION_FAILED
  await intencion({}, ase).expect(403);
  await intencion({ extra: 1 }).expect(400);
  await request(servidor).post('/api/v1/me/media/upload-intents').set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
  const imagen = (await subirBytes(app, subida.uploadPath, FOTOS[0]!, 'image/png').expect(200)).body.data;
  await subirBytes(app, subida.uploadPath, FOTOS[0]!, 'image/png').expect(200); // la misma subida: el mismo medio
  await subirBytes(app, subida.uploadPath, FOTOS[1]!, 'image/png').expect(409); // INVALID_STATE_TRANSITION
  await subirBytes(app, '/media/uploads/no.es-una-ruta', FOTOS[0]!, 'image/png').expect(404);
  const otraSubida = (await intencion({}).expect(201)).body.data;
  await subirBytes(app, otraSubida.uploadPath, FOTOS[0]!, 'image/gif').expect(422); // FILE_TYPE_NOT_ALLOWED
  await subirBytes(app, otraSubida.uploadPath, Buffer.from('no es una imagen'), 'image/png').expect(422); // FILE_CONTENT_INVALID
  await subirBytes(app, otraSubida.uploadPath, Buffer.alloc(10 * 1024 * 1024 + 1, 1), 'image/png').expect(422); // FILE_SIZE_NOT_ALLOWED
  await request(servidor).put(`/api/v1${otraSubida.uploadPath}?x=1`).set('Content-Type', 'image/png').send(FOTOS[0]!).expect(400);
  // REC-05 · REC-06
  const asociada = (await pro.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: imagen.mediaId, expectedVersion: editada.version }).expect(200)).body.data;
  await pro.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: imagen.mediaId, expectedVersion: editada.version }).expect(409); // VERSION_CONFLICT
  await pro.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: ajeno, expectedVersion: asociada.version }).expect(422); // MEDIA_REFERENCE_INVALID
  await pro.put(`/api/v1/nutrition/recipes/${ajeno}/image`).send({ mediaId: imagen.mediaId, expectedVersion: 'v1' }).expect(404);
  await pro.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: imagen.mediaId, expectedVersion: asociada.version, extra: 1 }).expect(400);
  const retirar = (id: string, query: string) => request(servidor).delete(`/api/v1/nutrition/recipes/${id}/image${query}`).set('Authorization', `Bearer ${c.pro.token}`).set('Idempotency-Key', claveDeIdempotencia());
  await retirar(receta.recipeId, '').expect(400);
  await retirar(receta.recipeId, '?expectedVersion=v1').expect(409);
  await retirar(ajeno, '?expectedVersion=v1').expect(404);
  const conImagen = (await pro.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: imagen.mediaId, expectedVersion: asociada.version }).expect(200)).body.data;
  await retirar(receta.recipeId, `?expectedVersion=${conImagen.version}`).expect(200);
  // MED-03 · MED-04
  const acceso = (await pro.get(`/api/v1/media/${imagen.mediaId}/access`).expect(200)).body.data;
  await pro.get(`/api/v1/media/${ajeno}/access`).expect(404);
  await pro.get(`/api/v1/media/${imagen.mediaId}/access?x=1`).expect(400);
  await leerContenido(app, acceso.path).expect(200);
  await leerContenido(app, '/media/content/no.es-una-ruta').expect(404);
  await leerContenido(app, `${acceso.path}?x=1`).expect(400);
  // El plan con la receta: NUT-10 la acepta como opción y la activación la congela.
  const borrador = await crearBorrador(app, c);
  const conReceta = await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${borrador.planId}`)
    .send({ expectedVersion: borrador.version, changes: estructuraConRecetas([{ label: conImagen.name, recipeVersionId: conImagen.recipeVersionId }], c.pollo) })
    .expect(200);
  await patchConSesion(app, c.pro.token, `/api/v1/nutrition/plans/${borrador.planId}`)
    .send({ expectedVersion: conReceta.body.data.version, changes: estructuraConRecetas([{ label: 'Inexistente', recipeVersionId: ajeno }], c.pollo) })
    .expect(422); // NUTRITION_PLAN_STRUCTURE_INVALID
  // DL-258: una plantilla también guarda la receta; la que no existe se rechaza igual que en un plan.
  await pro.post('/api/v1/nutrition/plan-templates').send({ name: 'Plantilla con receta', structure: estructuraConRecetas([{ label: 'R', recipeVersionId: conImagen.recipeVersionId }], c.pollo) }).expect(201);
  await pro.post('/api/v1/nutrition/plan-templates').send({ name: 'Plantilla con receta inexistente', structure: estructuraConRecetas([{ label: 'R', recipeVersionId: ajeno }], c.pollo) }).expect(422);
  await activar(app, c.pro, borrador.planId, conReceta.body.data.version).expect(200);
  // ING-01
  const hoy = (await ase.get('/api/v1/me/nutrition/today/options').expect(200)).body.data;
  await ase.get('/api/v1/me/nutrition/today/options?otro=1').expect(400);
  const sinA3 = await prepararAsesorado(app, 'contrato-ing-sin-a3');
  await conSesion(app, sinA3.token).get('/api/v1/me/nutrition/today/options').expect(403);
  // ING-02
  const dia = hoy.dayTypes[0].dayTypeId as string;
  const almuerzo = hoy.meals[0];
  const ahora = new Date().toISOString();
  const registro = (extra: Record<string, unknown>, clave?: string) =>
    ase.post('/api/v1/me/nutrition/meal-records', clave).send({ kind: 'PLAN_OPTION', activePlanId: borrador.planId, dayTypeId: dia, mealId: almuerzo.mealId, optionId: almuerzo.options[0].optionId, occurredAt: ahora, consumption: { status: 'UNCONFIRMED' }, observation: null, ...extra });
  const claveDeRegistro = claveDeIdempotencia();
  const registrado = (await registro({}, claveDeRegistro).expect(201)).body.data;
  await registro({}).expect(200); // equivalente
  await registro({ consumption: { status: 'PLAN_PORTIONS' } }).expect(409); // EXECUTION_ALREADY_REGISTERED_INCOMPATIBLY
  await registro({ consumption: { status: 'PLAN_PORTIONS' } }, claveDeRegistro).expect(409); // IDEMPOTENCY_KEY_REUSED
  await registro({ activePlanId: ajeno }).expect(404);
  await registro({ optionId: ajeno }).expect(422); // NUTRITION_EXECUTION_INVALID
  await registro({ kind: 'DIFFERENT', approximateQuantity: null, mediaIds: [ajeno], description: 'x', optionId: undefined, consumption: undefined, observation: undefined, mealId: null, dayTypeId: null }).expect(422); // MEDIA_REFERENCE_INVALID
  await registro({ kind: 'DIFFERENT', approximateQuantity: null, description: null, mediaIds: [], optionId: undefined, consumption: undefined, observation: undefined, mealId: null, dayTypeId: null }).expect(400);
  // ING-03 · ING-04
  await ase.get(`/api/v1/nutrition/meal-records/${registrado.recordId}`).expect(200);
  await ase.get(`/api/v1/nutrition/meal-records/${ajeno}`).expect(404);
  await ase.get(`/api/v1/nutrition/meal-records/${registrado.recordId}?x=1`).expect(400);
  await ase.get('/api/v1/me/nutrition/meal-records?from=2026-01-01').expect(200);
  await ase.get('/api/v1/me/nutrition/meal-records?from=ayer').expect(400);
  await ase.get('/api/v1/me/nutrition/meal-records?cursor=zz').expect(400); // INVALID_CURSOR
  await conSesion(app, sinA3.token).get('/api/v1/me/nutrition/meal-records').expect(403);
  // ING-05
  const rectificar = (id: string, extra: Record<string, unknown>) => ase.post(`/api/v1/nutrition/meal-records/${id}/consumed-quantities`).send({ consumption: { status: 'PLAN_PORTIONS' }, expectedVersion: 'v1', ...extra });
  const rectificado = (await rectificar(registrado.recordId, {}).expect(201)).body.data;
  await rectificar(registrado.recordId, {}).expect(409); // VERSION_CONFLICT
  await rectificar(registrado.recordId, { expectedVersion: rectificado.version, consumption: { status: 'REPORTED', items: [{ itemId: ajeno, quantity: null, notEaten: true }] } }).expect(422);
  await rectificar(ajeno, {}).expect(404);
  // ING-06
  const anular = (id: string, expectedVersion: string) => ase.post(`/api/v1/nutrition/meal-records/${id}/annulment`).send({ reason: null, expectedVersion });
  await anular(registrado.recordId, 'v1').expect(409); // VERSION_CONFLICT
  const anulado = (await anular(registrado.recordId, rectificado.version).expect(201)).body.data;
  await anular(registrado.recordId, anulado.version).expect(409); // INVALID_STATE_TRANSITION
  await rectificar(registrado.recordId, { expectedVersion: anulado.version }).expect(409); // INVALID_STATE_TRANSITION
  await anular(ajeno, 'v1').expect(404);
  // ING-02 después de deshacer: 201 otra vez; con un plan que ya no es el vigente, ACTIVE_PLAN_REQUIRED.
  await registro({ consumption: { status: 'PLAN_PORTIONS' } }).expect(201);
  // MED-05
  const foto = (await subirImagen(app, c.ase, FOTOS[2]!, { contentType: 'image/png', purpose: 'MEAL_EVIDENCE' })).mediaId;
  const claveDeSupresion = claveDeIdempotencia();
  const suprimir = (id: string, clave = claveDeIdempotencia()) => request(servidor).delete(`/api/v1/me/media/${id}`).set('Authorization', `Bearer ${c.ase.token}`).set('Idempotency-Key', clave);
  await suprimir(foto, claveDeSupresion).expect(200);
  await suprimir(ajeno, claveDeSupresion).expect(409); // IDEMPOTENCY_KEY_REUSED
  await suprimir(ajeno).expect(404);
  await request(servidor).delete(`/api/v1/me/media/${foto}`).set('Authorization', `Bearer ${c.ase.token}`).expect(400); // sin clave
  // ACTIVE_PLAN_REQUIRED: el profesional activa una sucesora y el pedido cita la anterior.
  const sucesora = await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/plans`).send({ objectiveVersionId: c.objectiveVersionId, basedOnPlanId: borrador.planId }).expect(201);
  await activar(app, c.pro, sucesora.body.data.planId, sucesora.body.data.version).expect(200);
  await registro({ kind: 'DIFFERENT', approximateQuantity: null, description: 'Con el plan anterior', mediaIds: [], optionId: undefined, consumption: undefined, observation: undefined, mealId: null, dayTypeId: null }).expect(422);
});

it('TEST-CT (WP-ENTRENAMIENTO-SERIES): las 9 operaciones SER, TIE y EJE, y MED con la imagen de un ejercicio, con éxitos y errores declarados', async () => {
  // DL-196: el titular nunca declaró capacidades, y el plan se activa igual (TRN-12 ya no declara CLIENT_CAPABILITY_REQUIRED).
  const plan = await borradorDeLaDemo(app, 'contrato-series', [], { apk: false });
  const pro = conSesion(app, plan.pro.token);
  const ase = conSesion(app, plan.ase.token);
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const imagen = IMAGENES_DEL_PAQUETE.find((i) => i.fixtureKey === SESION_DEMO.exercises[0]!.catalogFixtureKey)!;
  const ejercicio = plan.ejercicios.get(imagen.fixtureKey)!;

  // MED-01 · MED-02 con EXERCISE_REFERENCE
  const subida = await subirImagenDeEjercicio(app, plan.pro, imagen);
  const intencion = { purpose: 'EXERCISE_REFERENCE', contentType: 'image/png', byteSize: 100, provenance: 'AI_GENERATED', authorship: 'Autoría declarada' };
  await pro.post('/api/v1/me/media/upload-intents').send({ ...intencion, authorship: null }).expect(422); // VALIDATION_FAILED
  await ase.post('/api/v1/me/media/upload-intents').send(intencion).expect(403);
  // EJE-01
  await pro.get('/api/v1/training/own-exercises').expect(200);
  await ase.get('/api/v1/training/own-exercises').expect(403);
  await request(servidor).get('/api/v1/training/own-exercises').expect(401);
  // EJE-02
  const cuerpo = cuerpoDeImagen(imagen, ejercicio.versionId, subida.mediaId, 0);
  const claveDeImagen = claveDeIdempotencia();
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, cuerpo, claveDeImagen).expect(200);
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, cuerpo, claveDeImagen).expect(200); // reintento
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, { ...cuerpo, altText: 'Otro texto' }, claveDeImagen).expect(409); // IDEMPOTENCY_KEY_REUSED
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, cuerpo).expect(409); // VERSION_CONFLICT
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, { ...cuerpo, expectedImageVersion: 1, exerciseVersionId: ajeno }).expect(422); // EXERCISE_REFERENCE_INVALID
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, { ...cuerpo, expectedImageVersion: 1, mediaId: ajeno }).expect(422); // MEDIA_REFERENCE_INVALID
  await asociarImagen(app, plan.pro, ajeno, cuerpo).expect(404);
  await asociarImagen(app, plan.pro, ejercicio.exerciseId, { ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await asociarImagen(app, plan.ase, ejercicio.exerciseId, { ...cuerpo, expectedImageVersion: 1 }).expect(403);
  await request(servidor).put(`/api/v1/training/exercises/${ejercicio.exerciseId}/image`).set('Authorization', `Bearer ${plan.pro.token}`).send(cuerpo).expect(400); // sin clave
  // SER-01
  await pro.get(`/api/v1/training/plans/${plan.planId}/detail`).expect(200);
  await pro.get(`/api/v1/training/plans/${ajeno}/detail`).expect(404);
  await pro.get(`/api/v1/training/plans/${plan.planId}/detail?x=1`).expect(400);
  await ase.get(`/api/v1/training/plans/${plan.planId}/detail`).expect(404);
  await request(servidor).get(`/api/v1/training/plans/${plan.planId}/detail`).expect(401);
  // SER-02 y MED-03 de la imagen de un ejercicio, con el plan activado
  await activarLaDemo(app, plan).expect(200);
  const ocurrencia = await ocurrenciaDeHoy(app, plan.ase);
  await ase.get(`/api/v1/training/occurrences/${ocurrencia}/session`).expect(200);
  await ase.get('/api/v1/training/occurrences/occ_no-es-una-ocurrencia/session').expect(404);
  await pro.get(`/api/v1/training/occurrences/${ocurrencia}/session`).expect(404);
  await ase.get(`/api/v1/training/occurrences/${ocurrencia}/session?x=1`).expect(400);
  await ase.get(`/api/v1/media/${subida.mediaId}/access`).expect(200);
  await conSesion(app, (await prepararProfesional(app, 'contrato-series-otro', ['ENTRENAMIENTO'])).token).get(`/api/v1/media/${subida.mediaId}/access`).expect(404);
  // TIE-01 · TIE-02 · TIE-04
  const borrador = await abrirBorrador(app, plan.ase, ocurrencia);
  const eventos = corrida(pasosDelEjemplo(prescripcionIdDe(SESION_DEMO.exercises[0]!), prescripcionIdDe(SESION_DEMO.exercises[1]!)), Date.now() - 60 * 60 * 1000, 'corrida-del-contrato');
  await mandarEventos(app, plan.ase, borrador.draftId, eventos.slice(0, 3)).expect(200);
  await ase.get('/api/v1/me/training/session-in-progress').expect(200);
  await request(servidor).get('/api/v1/me/training/session-in-progress').expect(401);
  await mandarEventos(app, plan.ase, borrador.draftId, eventos).expect(200); // los primeros son DUPLICATE
  await mandarEventos(app, plan.ase, ajeno, eventos).expect(404);
  await mandarEventos(app, plan.pro, borrador.draftId, eventos).expect(404);
  await mandarEventos(app, plan.ase, borrador.draftId, []).expect(400); // INVALID_REQUEST
  const eventosDe = (ruta: string, cuerpoDeEventos: unknown, token?: string) => {
    const r = request(servidor).post(ruta);
    return (token ? r.set('Authorization', `Bearer ${token}`) : r).send(cuerpoDeEventos as object);
  };
  await eventosDe(`/api/v1/training/execution-drafts/${borrador.draftId}/timing-events`, { events: eventos, extra: 1 }, plan.ase.token).expect(400); // UNKNOWN_FIELD
  await eventosDe(`/api/v1/training/execution-drafts/${borrador.draftId}/timing-events?x=1`, { events: eventos }, plan.ase.token).expect(400);
  await eventosDe(`/api/v1/training/execution-drafts/${borrador.draftId}/timing-events`, { events: eventos }).expect(401);
  await ase.get(`/api/v1/training/execution-drafts/${borrador.draftId}/timing`).expect(200);
  await pro.get(`/api/v1/training/execution-drafts/${borrador.draftId}/timing`).expect(404);
  await ase.get(`/api/v1/training/execution-drafts/${borrador.draftId}/timing?x=1`).expect(400);
  // TIE-03
  const { executionId } = await registrarYConfirmar(app, plan, borrador);
  await pro.get(`/api/v1/training/executions/${executionId}/timing`).expect(200);
  await ase.get(`/api/v1/training/executions/${executionId}/timing`).expect(200);
  await pro.get(`/api/v1/training/executions/${ajeno}/timing`).expect(404);
  await pro.get(`/api/v1/training/executions/${executionId}/timing?x=1`).expect(400);
  // EJE-03
  const claveDeRetiro = claveDeIdempotencia();
  await retirarImagen(app, plan.pro, ejercicio.exerciseId, '').expect(400);
  await retirarImagen(app, plan.pro, ejercicio.exerciseId, '?expectedImageVersion=5').expect(409); // VERSION_CONFLICT
  await retirarImagen(app, plan.pro, ajeno, '?expectedImageVersion=1').expect(404);
  await retirarImagen(app, plan.ase, ejercicio.exerciseId, '?expectedImageVersion=1').expect(403);
  await retirarImagen(app, plan.pro, ejercicio.exerciseId, '?expectedImageVersion=1', claveDeRetiro).expect(200);
  await retirarImagen(app, plan.pro, ejercicio.exerciseId, '?expectedImageVersion=1', claveDeRetiro).expect(200); // reintento
  await retirarImagen(app, plan.pro, ejercicio.exerciseId, '?expectedImageVersion=2', claveDeRetiro).expect(409); // IDEMPOTENCY_KEY_REUSED
  await conSesion(app, plan.pro.token).delete(`/api/v1/training/exercises/${ejercicio.exerciseId}/image?expectedImageVersion=2`).set('Idempotency-Key', claveDeIdempotencia()).send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  // Un parámetro desconocido en TIE-04 y EJE-01: 400 INVALID_REQUEST.
  await ase.get('/api/v1/me/training/session-in-progress?x=1').expect(400);
  await pro.get('/api/v1/training/own-exercises?x=1').expect(400);
  // Revocado el A3, la historia del titular (SER-02 de una sesión registrada y TIE-03) es 403; la sesión en curso no
  // ofrece ninguna (200), y dejar incompleta una corrida vuelve al PDP, que la deniega (404).
  await ase.post(`/api/v1/me/health-data-consents/${await a3Vigente(app, plan.ase.token)}/revoke`).send({}).expect(200);
  await ase.get(`/api/v1/training/occurrences/${ocurrencia}/session`).expect(403);
  await ase.get(`/api/v1/training/executions/${executionId}/timing`).expect(403);
  // REV-A (DL-134): sin A3 vigente, las revisiones propias tampoco se leen (403), como «Tu historial».
  await ase.get('/api/v1/me/training/reviews').expect(403);
  await ase.get('/api/v1/me/nutrition/reviews').expect(403);
  expect((await ase.get('/api/v1/me/training/session-in-progress').expect(200)).body.data.inProgress).toBeNull();
  const cierre = corrida([{ s: 950, evento: { type: 'SESSION_FINISHED', resolution: 'LEFT_INCOMPLETE' } }], Date.now() - 60 * 60 * 1000, 'corrida-del-contrato', eventos.length + 1);
  await mandarEventos(app, plan.ase, borrador.draftId, cierre).expect(404);
});

it('TEST-CT (WP-CATALOGO-VISUAL): ZON-01, EJE-04 y EJE-05, con éxitos y errores declarados', async () => {
  const proParte = await prepararProfesional(app, 'contrato-zonas', ['ENTRENAMIENTO']);
  const pro = conSesion(app, proParte.token);
  const ase = conSesion(app, (await prepararAsesorado(app, 'contrato-zonas', { a3: true })).token);
  const otro = conSesion(app, (await prepararProfesional(app, 'contrato-zonas-otro', ['ENTRENAMIENTO'])).token);
  const servidor = app.getHttpServer();
  // ZON-01
  await pro.get('/api/v1/training/muscle-zones').expect(200);
  await pro.get('/api/v1/training/muscle-zones?vista=ANTERIOR').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/training/muscle-zones').expect(401);
  // EJE-04
  const creado = (await pro.post('/api/v1/training/exercises').send({ name: 'Ejercicio con zonas del contrato', muscleZones: [{ zoneId: 'pectoral', role: 'PRIMARY' }], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } }).expect(201)).body.data;
  const ruta = `/api/v1/training/exercises/${creado.exerciseId}/muscle-zones`;
  const cuerpo = { exerciseVersionId: creado.versionId, expectedZonesVersion: 1, muscleZones: [{ zoneId: 'pectoral', role: 'PRIMARY' }, { zoneId: 'triceps', role: 'SECONDARY' }] };
  const clave = claveDeIdempotencia();
  await pro.put(ruta, clave).send(cuerpo).expect(200);
  await pro.put(ruta, clave).send(cuerpo).expect(200); // reintento
  await pro.put(ruta, clave).send({ ...cuerpo, muscleZones: [] }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.put(ruta).send(cuerpo).expect(409); // VERSION_CONFLICT
  await pro.put(ruta).send({ ...cuerpo, expectedZonesVersion: 2, exerciseVersionId: randomUUID() }).expect(422); // EXERCISE_REFERENCE_INVALID
  await pro.put(ruta).send({ ...cuerpo, expectedZonesVersion: 2, muscleZones: [{ zoneId: 'pecho', role: 'PRIMARY' }] }).expect(422); // VALIDATION_FAILED
  await pro.put(ruta).send({ ...cuerpo, expectedZonesVersion: 2, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pro.put(`${ruta}?x=1`).send({ ...cuerpo, expectedZonesVersion: 2 }).expect(400); // INVALID_REQUEST
  await otro.put(ruta).send({ ...cuerpo, expectedZonesVersion: 2 }).expect(404);
  await ase.put(ruta).send({ ...cuerpo, expectedZonesVersion: 2 }).expect(403);
  await request(servidor).put(ruta).set('Authorization', `Bearer ${proParte.token}`).send(cuerpo).expect(400); // sin clave
  await request(servidor).put(ruta).send(cuerpo).expect(401);
  // EJE-05
  await pro.post('/api/v1/training/exercises/visual-sheets').send({ exerciseIds: [creado.exerciseId, '4f1b2c6e-7a01-4c01-9e01-6a6d2b6a0e01'] }).expect(200);
  await pro.post('/api/v1/training/exercises/visual-sheets').send({ exerciseIds: [] }).expect(400); // INVALID_REQUEST
  await pro.post('/api/v1/training/exercises/visual-sheets').send({ exerciseIds: [creado.exerciseId], extra: 1 }).expect(400); // UNKNOWN_FIELD
  await ase.post('/api/v1/training/exercises/visual-sheets').send({ exerciseIds: [creado.exerciseId] }).expect(403);
  await request(servidor).post('/api/v1/training/exercises/visual-sheets').send({ exerciseIds: [creado.exerciseId] }).expect(401);
});

it('TEST-CT (DL-125): EVIDENCIA_VISUAL — EVI-01 a 04, y MED-01 con la exigencia activa', async () => {
  const c = await circuitoListoParaPlanificar(app, 'contrato-ev');
  const ase = conSesion(app, c.ase.token);
  const pro = conSesion(app, c.pro.token);
  const servidor = app.getHttpServer();
  const version = VERSION_VIGENTE.EVIDENCIA_VISUAL.id;
  const requisito = `/api/v1/relationships/${c.vinculoId}/visual-evidence-requirement`;
  const actos = `/api/v1/relationships/${c.vinculoId}/visual-evidence-consents`;
  // EVI-01
  await ase.get(requisito).expect(200);
  await ase.get(`${requisito}?x=1`).expect(400);
  await pro.get(requisito).expect(404);
  await request(servidor).get(requisito).expect(401);
  // EVI-02
  const clave = claveDeIdempotencia();
  const acto = (await ase.post(actos, clave).send({ consentVersionId: version }).expect(201)).body.data;
  await ase.post(actos, clave).send({ consentVersionId: 'otra-version' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await ase.post(actos).send({ consentVersionId: version }).expect(200); // ya vigente con esa versión
  await ase.post(actos).send({ consentVersionId: 'acceso-profesional-sanitario-2026-09-demo' }).expect(409); // CONSENT_VERSION_STALE
  await ase.post(actos).send({ consentVersionId: version, professionalId: c.pro.id }).expect(400); // UNKNOWN_FIELD
  await pro.post(actos).send({ consentVersionId: version }).expect(404);
  // EVI-03
  await ase.get('/api/v1/me/visual-evidence-consents?limit=5').expect(200);
  await ase.get('/api/v1/me/visual-evidence-consents?cursor=basura').expect(400); // INVALID_CURSOR
  // EVI-04
  await pro.post(`/api/v1/me/visual-evidence-consents/${acto.consentId}/revoke`).send({}).expect(404);
  await ase.post(`/api/v1/me/visual-evidence-consents/${acto.consentId}/revoke`).send({ extra: 1 }).expect(400);
  await ase.post(`/api/v1/me/visual-evidence-consents/${acto.consentId}/revoke`).send({}).expect(200);
  // Sin B2 vigente no se registra: 422.
  await ase.post(`/api/v1/me/consents/${c.consentId}/revoke`).send({}).expect(200);
  await ase.post(actos).send({ consentVersionId: version }).expect(422); // RELATIONSHIP_NOT_READY_FOR_CONSENT
  // MED-01 con la exigencia activa: sin plan vigente, 422; con plan y sin el acto, 403 con su detalle.
  const conExigencia = await appDePrueba({ evidenciaVisualExigida: true }, observar);
  try {
    const intencion = (token: string) =>
      conSesion(conExigencia, token).post('/api/v1/me/media/upload-intents').send({ purpose: 'MEAL_EVIDENCE', contentType: 'image/jpeg', byteSize: 20_000, provenance: 'PERSON_PROVIDED', authorship: null });
    const sinPlan = await prepararAsesorado(conExigencia, 'contrato-ev-sin-plan', { a3: true });
    await intencion(sinPlan.token).expect(422); // ACTIVE_PLAN_REQUIRED
    const conPlan = await circuitoConPlanActivo(conExigencia, 'contrato-ev-plan');
    await intencion(conPlan.ase.token).expect(403); // VISUAL_EVIDENCE_ACT_REQUIRED
  } finally {
    await conExigencia.close();
  }
});

it('TEST-CT (WP-DASHBOARD-PROFESIONAL): DSH-04, DSH-04-BUSQUEDA, PRJ-01 y VAN-01 a 04, con éxitos y errores declarados', async () => {
  const c = await circuitoConPlanActivo(app, 'contrato-dash');
  const pro = conSesion(app, c.pro.token);
  const tercero = conSesion(app, (await prepararProfesional(app, 'contrato-dash-tercero', ['NUTRICION'])).token);
  const servidor = app.getHttpServer();
  // DSH-04: la línea de tiempo; sin vínculo, el mismo 404 que un asesorado inexistente.
  const linea = `/api/v1/advisees/${c.ase.id}/timeline`;
  await pro.get(`${linea}?limit=5`).expect(200);
  await pro.get(`${linea}?x=1`).expect(400); // INVALID_REQUEST: parámetro desconocido
  await pro.get(`${linea}?periodStart=2026-10-09&periodEnd=2026-10-01`).expect(400); // INVALID_REQUEST: período invertido
  await pro.get(`${linea}?cursor=basura`).expect(400); // INVALID_CURSOR
  await pro.get(`${linea}?q=cena`).expect(400); // INVALID_REQUEST: el texto ya no va en la URL (DL-127)
  // Extensión aditiva: el corte de una revisión (`since`) trae sus conteos; un instante mal formado es 400.
  await pro.get(`${linea}?since=2026-09-20T15:00:00.000Z&limit=5`).expect(200);
  await pro.get(`${linea}?since=ayer`).expect(400); // INVALID_REQUEST: INVALID_FILTER
  // Extensión aditiva (DL-249): los conteos de lo que cumple los filtros. El único valor es `matching`.
  await pro.get(`${linea}?type=MEAL_RECORDED&counts=matching&limit=5`).expect(200);
  await pro.get(`${linea}?counts=period`).expect(400); // INVALID_REQUEST: INVALID_FILTER
  await tercero.get(linea).expect(404);
  await request(servidor).get(linea).expect(401);
  // DSH-04-BUSQUEDA: la búsqueda con el texto en el cuerpo; mismos errores que la consulta, y UNKNOWN_FIELD.
  const busqueda = `${linea}/search`;
  await pro.post(busqueda).send({ q: 'cena', limit: 5 }).expect(200);
  await pro.post(busqueda).send({ q: 'cena', since: '2026-09-20T15:00:00.000Z' }).expect(200);
  await pro.post(busqueda).send({ q: 'cena', orden: 'asc' }).expect(400); // UNKNOWN_FIELD
  await pro.post(busqueda).send({ q: '' }).expect(400); // INVALID_REQUEST: texto vacío
  await pro.post(busqueda).send({ q: 'cena', cursor: 'basura' }).expect(400); // INVALID_CURSOR
  await tercero.post(busqueda).send({ q: 'cena' }).expect(404);
  await request(servidor).post(busqueda).send({ q: 'cena' }).expect(401);
  // PRJ-01: una clave derivada, una sin especificación (200 con INSUFFICIENT_INFORMATION) y una de un alcance que este
  // profesional no tiene con el asesorado (200 con NOT_AVAILABLE_TO_VIEW).
  const proyeccion = (clave: string) => `/api/v1/advisees/${c.ase.id}/projections/${clave}`;
  await pro.get(`${proyeccion('NUTRITION_PRESCRIBED_VS_RECORDED')}?metric=ENERGY`).expect(200);
  await pro.get(proyeccion('TRAINING_PERSONAL_RECORDS')).expect(200);
  await pro.get(proyeccion('TRAINING_PROGRESSION_BY_EXERCISE')).expect(200);
  await pro.get(proyeccion('NO_EXISTE')).expect(400); // INVALID_REQUEST: clave fuera de la taxonomía
  await pro.get(`${proyeccion('NUTRITION_PRESCRIBED_VS_RECORDED')}?metric=ENERGY&setIndex=1`).expect(400); // parámetro que no aplica
  await tercero.get(proyeccion('NUTRITION_PRESCRIBED_VS_RECORDED')).expect(404);
  await request(servidor).get(proyeccion('NUTRITION_PRESCRIBED_VS_RECORDED')).expect(401);
  // VAN-01 a 04: las vistas guardadas, solo de profesionales.
  const vistas = '/api/v1/me/analysis-views';
  const configuracion = {
    schemaVersion: 1,
    metrics: [{ metricId: 'nutricion.energia', exerciseKey: null, setIndex: null, unit: null }],
    mode: 'PANELS',
    grain: 'DAY',
    period: { kind: 'LAST_DAYS', days: 30 },
    layers: { planBands: true, events: false },
    reference: { kind: 'FIRST_DAYS', days: 7 },
    comparison: null,
  };
  const indicadores = { schemaVersion: 1, metrics: [{ metricId: 'nutricion.energia', exerciseKey: null, setIndex: null, unit: null }] };
  const clave = claveDeIdempotencia();
  const vista = (await pro.post(vistas, clave).send({ usage: 'ANALYSIS', name: 'Contrato', configuration: configuracion }).expect(201)).body.data;
  await pro.post(vistas, clave).send({ usage: 'ANALYSIS', name: 'Otra', configuration: configuracion }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(vistas).send({ usage: 'ANALYSIS', name: 'Con datos', configuration: { ...configuracion, adviseeId: c.ase.id } }).expect(400); // UNKNOWN_FIELD
  await pro.post(vistas).send({ usage: 'SUMMARY_INDICATORS', name: 'Indicadores', configuration: indicadores }).expect(201);
  await pro.post(vistas).send({ usage: 'SUMMARY_INDICATORS', name: 'Otros', configuration: indicadores }).expect(409); // RESOURCE_CONFLICT
  await conSesion(app, c.ase.token).post(vistas).send({ usage: 'ANALYSIS', name: 'Mía', configuration: configuracion }).expect(403);
  await pro.get(vistas).expect(200);
  await pro.get(`${vistas}?x=1`).expect(400);
  await conSesion(app, c.ase.token).get(vistas).expect(403);
  await request(servidor).get(vistas).expect(401);
  const ruta = `${vistas}/${vista.viewId}`;
  await pro.put(ruta).send({ expectedVersion: vista.version, name: 'Contrato 2', configuration: configuracion }).expect(200);
  await pro.put(ruta).send({ expectedVersion: vista.version, name: 'Vieja', configuration: configuracion }).expect(409); // VERSION_CONFLICT
  await pro.put(ruta).send({ expectedVersion: 'v2', name: 'Indicadores', configuration: indicadores }).expect(422); // CONFIGURATION_USAGE_MISMATCH
  await tercero.put(ruta).send({ expectedVersion: 'v2', name: 'Ajena', configuration: configuracion }).expect(404);
  await tercero.delete(ruta).set('Idempotency-Key', claveDeIdempotencia()).expect(404);
  await pro.delete(`${ruta}?x=1`).set('Idempotency-Key', claveDeIdempotencia()).expect(400);
  await pro.delete(ruta).set('Idempotency-Key', claveDeIdempotencia()).expect(204);
});

it('TEST-CT (WP-GRAFICOS, GR-27): GRF-01 a 07 — los enfoques y dónde se eligen, con éxitos y errores declarados (DL-174)', async () => {
  const servidor = app.getHttpServer();
  const c = await circuitoConPlanDeEntrenamientoActivo(app, 'contrato-grf');
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const tercero = conSesion(app, (await prepararProfesional(app, 'contrato-grf-tercero', ['ENTRENAMIENTO'])).token);
  const enfoques = '/api/v1/me/chart-sets';
  const grafico = { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'MOST_RECORDED', rank: 1 }, bodyMetric: null };
  const contenido = { schemaVersion: 1, charts: [grafico] };
  // GRF-02: crear, solo de profesionales y solo referencias.
  const clave = claveDeIdempotencia();
  const creado = (await pro.post(enfoques, clave).send({ name: 'Foco en fuerza', content: contenido }).expect(201)).body.data;
  await pro.post(enfoques, clave).send({ name: 'Otro', content: contenido }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(enfoques).send({ name: 'Con un valor', content: { ...contenido, value: 1 } }).expect(400); // UNKNOWN_FIELD
  await pro.post(enfoques).send({ name: 'Siete', content: { schemaVersion: 1, charts: Array.from({ length: 7 }, () => grafico) } }).expect(400); // INVALID_REQUEST
  await ase.post(enfoques).send({ name: 'Mío', content: contenido }).expect(403);
  await request(servidor).post(enfoques).set('Idempotency-Key', claveDeIdempotencia()).send({ name: 'x', content: contenido }).expect(401);
  // GRF-01
  await pro.get(enfoques).expect(200);
  await pro.get(`${enfoques}?x=1`).expect(400);
  await ase.get(enfoques).expect(403);
  await request(servidor).get(enfoques).expect(401);
  // GRF-03: con la versión leída; uno ajeno, el 404 de lo inexistente.
  const uno = `${enfoques}/${creado.setId}`;
  await pro.put(uno).send({ expectedVersion: 'v1', name: 'Foco en fuerza 2', content: contenido }).expect(200);
  await pro.put(uno).send({ expectedVersion: 'v1', name: 'Vieja', content: contenido }).expect(409); // VERSION_CONFLICT
  await pro.put(uno).send({ expectedVersion: 'v2', name: 'Sin contenido' }).expect(400);
  await tercero.put(uno).send({ expectedVersion: 'v2', name: 'Ajeno', content: contenido }).expect(404);
  await ase.put(uno).send({ expectedVersion: 'v2', name: 'Mío', content: contenido }).expect(403);
  await request(servidor).put(uno).send({ expectedVersion: 'v2', name: 'x', content: contenido }).expect(401);
  // GRF-06: la persona y su plan de Entrenamiento (por su identidad); sin vínculo, el 404.
  const elecciones = `/api/v1/advisees/${c.ase.id}/chart-set-choices`;
  const deLaPersona = (await pro.put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: null }).expect(201)).body.data;
  await pro.put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: 'v1' }).expect(200);
  await pro.put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: null }).expect(409); // VERSION_CONFLICT
  await pro.put(elecciones).send({ scope: 'TRAINING_PLAN', trainingPlanId: c.trainingPlanId, setId: creado.setId, expectedVersion: null }).expect(201);
  await pro.put(elecciones).send({ scope: 'TRAINING_PLAN', trainingPlanId: randomUUID(), setId: creado.setId, expectedVersion: null }).expect(404);
  await pro.put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: null, nota: 'x' }).expect(400); // UNKNOWN_FIELD
  await tercero.put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: null }).expect(404);
  await request(servidor).put(elecciones).send({ scope: 'PERSON', setId: creado.setId, expectedVersion: null }).expect(401);
  // GRF-05
  await pro.get(elecciones).expect(200);
  await pro.get(`${elecciones}?x=1`).expect(400);
  await tercero.get(elecciones).expect(404);
  await request(servidor).get(elecciones).expect(401);
  // GRF-07: con Idempotency-Key; la de otro, el 404.
  const quitar = `${elecciones}/${deLaPersona.choiceId}`;
  await pro.delete(quitar).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await tercero.delete(quitar).set('Idempotency-Key', claveDeIdempotencia()).expect(404);
  await pro.delete(quitar).set('Idempotency-Key', claveDeIdempotencia()).expect(204);
  await request(servidor).delete(quitar).set('Idempotency-Key', claveDeIdempotencia()).expect(401);
  // GRF-04: borrarlo quita sus elecciones.
  await pro.delete(uno).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await tercero.delete(uno).set('Idempotency-Key', claveDeIdempotencia()).expect(404);
  await ase.delete(uno).set('Idempotency-Key', claveDeIdempotencia()).expect(403);
  await pro.delete(uno).set('Idempotency-Key', claveDeIdempotencia()).expect(204);
  await request(servidor).delete(uno).set('Idempotency-Key', claveDeIdempotencia()).expect(401);
});

it('TEST-CT (WP-NOVEDADES-Y-AVISOS): NOV-01 a 06, con éxitos y errores declarados', async () => {
  const c = await circuitoConPlanActivo(app, 'contrato-nov');
  const ase = conSesion(app, c.ase.token);
  const pro = conSesion(app, c.pro.token);
  const servidor = app.getHttpServer();
  // NOV-01: las propias; la activación del plan ya dejó una.
  const lista = (await ase.get('/api/v1/me/news?limit=5').expect(200)).body;
  await ase.get('/api/v1/me/news?x=1').expect(400); // INVALID_REQUEST
  await ase.get('/api/v1/me/news?cursor=basura').expect(400); // INVALID_CURSOR
  await request(servidor).get('/api/v1/me/news').expect(401);
  // NOV-02: abrir una propia; la de otro es el mismo 404 que una inexistente.
  const id = lista.data[0].newsId as string;
  await ase.get(`/api/v1/me/news/${id}`).expect(200);
  await ase.get(`/api/v1/me/news/${id}?x=1`).expect(400);
  await pro.get(`/api/v1/me/news/${id}`).expect(404);
  // NOV-03 y 04: un teléfono.
  // Un teléfono nuevo en cada corrida: el contrato no depende de lo que dejó otra en la misma base.
  const telefono = randomUUID();
  const suscripcion = `/api/v1/me/push-subscriptions/${telefono}`;
  await ase.put(suscripcion).send({ expoPushToken: 'ExponentPushToken[contrato-sintetico-1]', platform: 'ANDROID' }).expect(200);
  await ase.put(suscripcion).send({ expoPushToken: 'no-es-un-token', platform: 'ANDROID' }).expect(400); // INVALID_REQUEST
  await ase.put(suscripcion).send({ expoPushToken: 'ExponentPushToken[contrato-sintetico-1]', platform: 'ANDROID', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await ase.put('/api/v1/me/push-subscriptions/no-es-un-uuid').send({ expoPushToken: 'ExponentPushToken[contrato-sintetico-1]', platform: 'ANDROID' }).expect(400);
  await ase.delete(`${suscripcion}?x=1`).expect(400);
  await ase.delete(suscripcion).expect(204);
  await ase.delete(suscripcion).expect(204);
  await request(servidor).delete(suscripcion).expect(401);
  // NOV-05 y 06: las preferencias de los recordatorios.
  const preferencias = '/api/v1/me/notification-preferences';
  await ase.get(preferencias).expect(200);
  await ase.get(`${preferencias}?x=1`).expect(400);
  await ase.put(preferencias).send({ mealLogReminder: true, trainingLogReminder: false }).expect(200);
  await ase.put(preferencias).send({ mealLogReminder: true, trainingLogReminder: false, otro: true }).expect(400); // UNKNOWN_FIELD
  await ase.put(preferencias).send({ mealLogReminder: 'sí', trainingLogReminder: false }).expect(400); // INVALID_REQUEST
  await request(servidor).put(preferencias).send({ mealLogReminder: true, trainingLogReminder: true }).expect(401);
  // NOV-07 y 08 (DL-213): marcar como vistas sin abrirlas.
  await ase.post('/api/v1/me/news/read').send({ newsIds: [id] }).expect(200);
  await ase.post('/api/v1/me/news/read').send({ newsIds: [] }).expect(400); // INVALID_REQUEST
  await ase.post('/api/v1/me/news/read').send({ newsIds: [id], otro: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post('/api/v1/me/news/read').send({ newsIds: [id] }).expect(401);
  await ase.post('/api/v1/me/news/read-all').send({ upTo: lista.data[0].recordedAt }).expect(200);
  await ase.post('/api/v1/me/news/read-all').send({ upTo: 'ayer' }).expect(400); // INVALID_REQUEST
  await ase.post('/api/v1/me/news/read-all').send({ upTo: lista.data[0].recordedAt, otro: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post('/api/v1/me/news/read-all').send({ upTo: lista.data[0].recordedAt }).expect(401);
  // RGU-01 y 02 (DL-195): los recorridos guiados del usuario de la sesión.
  const recorridos = '/api/v1/me/guided-tours';
  await ase.get(recorridos).expect(200);
  await ase.get(`${recorridos}?x=1`).expect(400); // INVALID_REQUEST
  await request(servidor).get(recorridos).expect(401);
  await ase.put(`${recorridos}/training-plan-editor`).send({ state: 'SKIPPED' }).expect(200);
  await ase.put(`${recorridos}/training-plan-editor`).send({ state: 'SKIPPED', otro: 1 }).expect(400); // UNKNOWN_FIELD
  await ase.put(`${recorridos}/training-plan-editor`).send({ state: 'DONE' }).expect(400); // INVALID_REQUEST
  await ase.put(`${recorridos}/no-existe`).send({ state: 'SEEN' }).expect(404); // RESOURCE_NOT_FOUND
  await request(servidor).put(`${recorridos}/training-plan-editor`).send({ state: 'SEEN' }).expect(401);
});

it('TEST-CT (WP-INVITACION): INV-01 a 05, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const pro = await prepararProfesional(app, 'ct-inv', ['NUTRICION']);
  const ase = await prepararAsesorado(app, 'ct-inv');
  const otra = await prepararAsesorado(app, 'ct-inv-2');
  const p = conSesion(app, pro.token);
  const a = conSesion(app, ase.token);
  const o = conSesion(app, otra.token);
  const cuerpo = { scope: { code: 'NUTRICION' }, purpose: 'ACOMPANAMIENTO_NUTRICIONAL' };
  const crear = async () => (await p.post('/api/v1/relationship-invitations').send(cuerpo).expect(201)).body.data as { invitationId: string; token: string; code: string };
  const ver = (token: string, secreto: Record<string, unknown>) =>
    request(servidor).post('/api/v1/relationship-invitations/preview').set('Authorization', `Bearer ${token}`).send(secreto);

  // INV-01
  const clave = claveDeIdempotencia();
  const inv = (await p.post('/api/v1/relationship-invitations', clave).send(cuerpo).expect(201)).body.data as { invitationId: string; token: string; code: string };
  await p.post('/api/v1/relationship-invitations', clave).send({ scope: { code: 'NUTRICION' }, purpose: 'otra' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await p.post('/api/v1/relationship-invitations').send({ ...cuerpo, adviseeId: ase.id }).expect(400); // UNKNOWN_FIELD
  await p.post('/api/v1/relationship-invitations').send({ scope: 'NUTRICION' }).expect(400); // INVALID_REQUEST
  await p.post('/api/v1/relationship-invitations').send({ scope: { code: 'ENTRENAMIENTO' }, purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' }).expect(422); // SCOPE_NOT_AVAILABLE
  await p.post('/api/v1/relationship-invitations').send({ scope: { code: 'NUTRICION' }, purpose: '' }).expect(422); // PURPOSE_REQUIRED
  await p.post('/api/v1/relationship-invitations').send({ scope: { code: 'NUTRICION' }, purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' }).expect(422); // VALIDATION_FAILED
  await request(servidor).post('/api/v1/relationship-invitations').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);

  // INV-02
  await p.get('/api/v1/relationship-invitations?state=PENDING&limit=5').expect(200);
  await p.get('/api/v1/relationship-invitations?x=1').expect(400); // INVALID_REQUEST
  await p.get('/api/v1/relationship-invitations?cursor=basura').expect(400); // INVALID_CURSOR
  await request(servidor).get('/api/v1/relationship-invitations').expect(401);

  // INV-04
  await ver(ase.token, { code: inv.code }).expect(200);
  await ver(ase.token, { code: 'no-es-un-codigo' }).expect(404);
  await ver(ase.token, { token: inv.token, otro: 1 }).expect(400);
  await request(servidor).post('/api/v1/relationship-invitations/preview').send({ token: inv.token }).expect(401);

  // INV-05
  await a.post('/api/v1/relationship-invitations/claim').send({ code: 'no-es-un-codigo' }).expect(404);
  await p.post('/api/v1/relationship-invitations/claim').send({ token: inv.token }).expect(422); // COUNTERPART_NOT_ELIGIBLE
  const claveDeUso = claveDeIdempotencia();
  const creada = await a.post('/api/v1/relationship-invitations/claim', claveDeUso).send({ token: inv.token }).expect(201);
  await a.post('/api/v1/relationship-invitations/claim', claveDeUso).send({ code: inv.code }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await o.post('/api/v1/relationship-invitations/claim').send({ token: inv.token }).expect(422); // INVITATION_USED
  await a.post('/api/v1/relationship-invitations/claim').send({ token: inv.token, code: inv.code }).expect(400); // INVALID_REQUEST
  await request(servidor).post('/api/v1/relationship-invitations/claim').set('Authorization', `Bearer ${ase.token}`).send({ token: inv.token }).expect(400); // sin key
  await request(servidor).post('/api/v1/relationship-invitations/claim').set('Idempotency-Key', claveDeIdempotencia()).send({ token: inv.token }).expect(401);
  // 200: la equivalente pendiente (REG-06-44).
  const segunda = await crear();
  await solicitar(app, pro, otra.id, 'NUTRICION').expect(201);
  await o.post('/api/v1/relationship-invitations/claim').send({ token: segunda.token }).expect(200);
  // 409 RESOURCE_CONFLICT: con un vínculo vigente en ese alcance, como REL-01.
  await aceptar(app, ase, creada.body.data.relationshipRequestId as string).expect(200);
  const tercera = await crear();
  await a.post('/api/v1/relationship-invitations/claim').send({ token: tercera.token }).expect(409);

  // INV-03
  const claveDeAnular = claveDeIdempotencia();
  await p.post(`/api/v1/relationship-invitations/${tercera.invitationId}/revoke`, claveDeAnular).send({}).expect(200);
  await p.post(`/api/v1/relationship-invitations/${segunda.invitationId}/revoke`, claveDeAnular).send({}).expect(409); // IDEMPOTENCY_KEY_REUSED
  await p.post(`/api/v1/relationship-invitations/${tercera.invitationId}/revoke`).send({}).expect(422); // INVITATION_REVOKED
  await p.post(`/api/v1/relationship-invitations/${inv.invitationId}/revoke`).send({}).expect(422); // INVITATION_USED
  await a.post(`/api/v1/relationship-invitations/${tercera.invitationId}/revoke`).send({}).expect(404);
  await p.post(`/api/v1/relationship-invitations/${tercera.invitationId}/revoke`).send({ motivo: 'x' }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post(`/api/v1/relationship-invitations/${tercera.invitationId}/revoke`).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
  await o.post('/api/v1/relationship-invitations/claim').send({ token: tercera.token }).expect(422); // INVITATION_REVOKED
  // Vencida: escrita directo en la base (la tabla solo admite agregar), con la vigencia máxima ya cumplida.
  const vencidaId = randomUUID();
  const tokenVencido = randomBytes(32).toString('base64url');
  // La misma huella con clave que guarda la API (DL-136 D-4), con el secreto de firma del entorno de prueba.
  const sha = (t: string) => huellaDeSecretoDeInvitacion(entornoDePrueba().jwtSecret, t);
  await prisma.$executeRaw`
    INSERT INTO "invitacion_de_vinculo" ("id", "profesional_id", "alcance", "finalidad", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
    VALUES (${vencidaId}::uuid, ${pro.id}::uuid, 'NUTRICION', 'ACOMPANAMIENTO_NUTRICIONAL', ${sha(tokenVencido)}, ${sha(randomUUID())}, '{}'::jsonb,
            now() - interval '8 days', now() - interval '1 day')`;
  await o.post('/api/v1/relationship-invitations/claim').send({ token: tokenVencido }).expect(422); // INVITATION_EXPIRED
  await p.post(`/api/v1/relationship-invitations/${vencidaId}/revoke`).send({}).expect(422); // INVITATION_EXPIRED
});

it('TEST-CT (DL-243): INV-06 a 10, el grupo de invitaciones, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const pro = await prepararProfesional(app, 'ct-invg', ['NUTRICION', 'ANTROPOMETRIA']);
  const ase = await prepararAsesorado(app, 'ct-invg');
  const otra = await prepararAsesorado(app, 'ct-invg-2');
  const p = conSesion(app, pro.token);
  const a = conSesion(app, ase.token);
  const o = conSesion(app, otra.token);
  const GRUPOS = '/api/v1/relationship-invitation-groups';
  const cuerpo = { scopes: [{ code: 'NUTRICION', purpose: 'ACOMPANAMIENTO_NUTRICIONAL' }, { code: 'ANTROPOMETRIA', purpose: 'EVALUACION_ANTROPOMETRICA' }] };
  type Creado = { groupId: string; token: string; code: string };
  const crear = async () => (await p.post(GRUPOS).send(cuerpo).expect(201)).body.data as Creado;

  // INV-06
  const clave = claveDeIdempotencia();
  const grupo = (await p.post(GRUPOS, clave).send(cuerpo).expect(201)).body.data as Creado;
  await p.post(GRUPOS, clave).send({ scopes: [cuerpo.scopes[0]] }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await p.post(GRUPOS).send({ ...cuerpo, adviseeId: ase.id }).expect(400); // UNKNOWN_FIELD
  await p.post(GRUPOS).send({ scopes: [] }).expect(400); // INVALID_REQUEST
  await p.post(GRUPOS).send({ scopes: [{ code: 'ENTRENAMIENTO', purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' }] }).expect(422); // SCOPE_NOT_AVAILABLE
  await p.post(GRUPOS).send({ scopes: [{ code: 'NUTRICION', purpose: ' ' }] }).expect(422); // PURPOSE_REQUIRED
  await p.post(GRUPOS).send({ scopes: [{ code: 'ANTROPOMETRIA', purpose: 'EVALUACION_ANTROPOMETRICA' }] }).expect(422); // VALIDATION_FAILED
  await request(servidor).post(GRUPOS).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);

  // INV-07
  await p.get(`${GRUPOS}/scopes`).expect(200);
  await p.get(`${GRUPOS}/scopes?x=1`).expect(400); // INVALID_REQUEST
  await request(servidor).get(`${GRUPOS}/scopes`).expect(401);

  // INV-08
  await a.post(`${GRUPOS}/preview`).send({ code: grupo.code }).expect(200);
  await a.post(`${GRUPOS}/preview`).send({ code: 'no-es-un-codigo' }).expect(404);
  await a.post(`${GRUPOS}/preview`).send({ token: grupo.token, otro: 1 }).expect(400);
  await request(servidor).post(`${GRUPOS}/preview`).send({ token: grupo.token }).expect(401);

  // INV-09
  await a.post(`${GRUPOS}/claim`).send({ code: 'no-es-un-codigo' }).expect(404);
  await p.post(`${GRUPOS}/claim`).send({ token: grupo.token }).expect(422); // COUNTERPART_NOT_ELIGIBLE
  const claveDeUso = claveDeIdempotencia();
  await a.post(`${GRUPOS}/claim`, claveDeUso).send({ token: grupo.token }).expect(201);
  await a.post(`${GRUPOS}/claim`, claveDeUso).send({ code: grupo.code }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await o.post(`${GRUPOS}/claim`).send({ token: grupo.token }).expect(422); // INVITATION_USED
  await a.post(`${GRUPOS}/claim`).send({ token: grupo.token, code: grupo.code }).expect(400); // INVALID_REQUEST
  await request(servidor).post(`${GRUPOS}/claim`).set('Authorization', `Bearer ${ase.token}`).send({ token: grupo.token }).expect(400); // sin key
  await request(servidor).post(`${GRUPOS}/claim`).set('Idempotency-Key', claveDeIdempotencia()).send({ token: grupo.token }).expect(401);
  // 200: todas ya estaban pendientes (REG-06-44).
  const segundo = await crear();
  await solicitar(app, pro, otra.id, 'NUTRICION').expect(201);
  await solicitar(app, pro, otra.id, 'ANTROPOMETRIA').expect(201);
  await o.post(`${GRUPOS}/claim`).send({ token: segundo.token }).expect(200);
  // 409 RESOURCE_CONFLICT: todas con vínculo.
  const solicitudes = await prisma.solicitudDeVinculo.findMany({ where: { profesionalId: pro.id, asesoradoId: ase.id }, select: { id: true } });
  for (const s of solicitudes) await aceptar(app, ase, s.id).expect(200);
  const tercero = await crear();
  await a.post(`${GRUPOS}/claim`).send({ token: tercero.token }).expect(409);

  // INV-10
  const claveDeAnular = claveDeIdempotencia();
  await p.post(`${GRUPOS}/${tercero.groupId}/revoke`, claveDeAnular).send({}).expect(200);
  await p.post(`${GRUPOS}/${segundo.groupId}/revoke`, claveDeAnular).send({}).expect(409); // IDEMPOTENCY_KEY_REUSED
  await p.post(`${GRUPOS}/${tercero.groupId}/revoke`).send({}).expect(422); // INVITATION_REVOKED
  await p.post(`${GRUPOS}/${grupo.groupId}/revoke`).send({}).expect(422); // INVITATION_USED
  await a.post(`${GRUPOS}/${tercero.groupId}/revoke`).send({}).expect(404);
  await p.post(`${GRUPOS}/${tercero.groupId}/revoke`).send({ motivo: 'x' }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post(`${GRUPOS}/${tercero.groupId}/revoke`).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
  await o.post(`${GRUPOS}/claim`).send({ token: tercero.token }).expect(422); // INVITATION_REVOKED
  // Vencido: escrito directo en la base (la tabla solo admite agregar), con la vigencia máxima ya cumplida.
  const vencidoId = randomUUID();
  const tokenVencido = randomBytes(32).toString('base64url');
  const sha = (t: string) => huellaDeSecretoDeInvitacion(entornoDePrueba().jwtSecret, t);
  await prisma.$executeRaw`
    INSERT INTO "grupo_de_invitaciones" ("id", "profesional_id", "hash_del_token", "hash_del_codigo", "procedencia", "momento_de_ocurrencia", "vence_en")
    VALUES (${vencidoId}::uuid, ${pro.id}::uuid, ${sha(tokenVencido)}, ${sha(randomUUID())}, '{}'::jsonb, now() - interval '8 days', now() - interval '1 day')`;
  await o.post(`${GRUPOS}/claim`).send({ token: tokenVencido }).expect(422); // INVITATION_EXPIRED
  await p.post(`${GRUPOS}/${vencidoId}/revoke`).send({}).expect(422); // INVITATION_EXPIRED
});

it('TEST-CT (WP-ACCESO-GOOGLE): GOO-01 a 03 y la declaración de mayoría de edad de ACC-01, con éxitos y errores declarados (DL-138)', async () => {
  const servidor = app.getHttpServer();
  const RUTA = '/api/v1/auth/federated/google';
  const cuerpoDeAlta = (idToken: string, cambios: Record<string, unknown> = {}) => ({
    idToken,
    registrationIntent: 'ADVISEE',
    profile: { displayName: NOMBRE_SINTETICO },
    termsAcceptance: { versionId: VERSION_VIGENTE.TERMINOS.id },
    privacyAcknowledgement: { versionId: VERSION_VIGENTE.PRIVACIDAD_INFO.id },
    adultDeclaration: { versionId: VERSION_VIGENTE.MAYORIA_DE_EDAD.id, declared: true },
    ...cambios,
  });
  const tokenGoogle = (sub: string, correo: string, cambios: Record<string, unknown> = {}) => idTokenDeGoogle(google, reclamosDeGoogle(sub, correo, cambios));
  const entrar = (a: INestApplication, idToken: string) => request(a.getHttpServer()).post(`${RUTA}/sessions`).send({ idToken });
  const vincular = (idToken: string, credential: string) => request(servidor).post(`${RUTA}/links`).send({ idToken, credential });
  const crear = (a: INestApplication, cuerpo: Record<string, unknown>) => request(a.getHttpServer()).post(`${RUTA}/registrations`).send(cuerpo);

  // ACC-01: sin la declaración (un cliente anterior) y sin marcarla.
  const { adultDeclaration: _sinDeclaracion, ...anterior } = cuerpoDeRegistro(correoSintetico('ct-mayoria'));
  await request(servidor).post('/api/v1/registrations').set('Idempotency-Key', claveDeIdempotencia()).send(anterior).expect(422); // TERMS_VERSION_NOT_ACCEPTABLE
  await request(servidor)
    .post('/api/v1/registrations')
    .set('Idempotency-Key', claveDeIdempotencia())
    .send({ ...anterior, adultDeclaration: { versionId: VERSION_VIGENTE.MAYORIA_DE_EDAD.id, declared: false } })
    .expect(422); // VALIDATION_FAILED

  // GOO-03
  const subNuevo = subSintetico();
  const correoNuevo = correoSintetico('ct-goo');
  const tokenNuevo = tokenGoogle(subNuevo, correoNuevo);
  await crear(app, cuerpoDeAlta(tokenNuevo)).expect(201);
  await crear(app, cuerpoDeAlta(tokenNuevo)).expect(200); // la cuenta de Google ya tiene identidad
  await crear(app, { ...cuerpoDeAlta(tokenNuevo), rol: 'X' }).expect(400); // UNKNOWN_FIELD
  await crear(app, { ...cuerpoDeAlta(tokenNuevo), idToken: '' }).expect(400); // INVALID_REQUEST
  await crear(app, cuerpoDeAlta(tokenNuevo, { adultDeclaration: undefined })).expect(422); // VALIDATION_FAILED
  await crear(app, cuerpoDeAlta(tokenGoogle(subSintetico(), correoSintetico('ct-goo-sin-nombre')), { profile: undefined })).expect(422); // TERMS_VERSION_NOT_ACCEPTABLE (DL-169)
  await crear(app, cuerpoDeAlta(tokenNuevo, { termsAcceptance: { versionId: 'vieja' } })).expect(422); // TERMS_VERSION_NOT_ACCEPTABLE
  await crear(app, cuerpoDeAlta(tokenNuevo, { privacyAcknowledgement: { versionId: 'vieja' } })).expect(422); // PRIVACY_VERSION_NOT_ACCEPTABLE
  await crear(app, cuerpoDeAlta(tokenGoogle(subSintetico(), correoSintetico('ct-goo-nv'), { email_verified: false }))).expect(422); // GOOGLE_EMAIL_NOT_VERIFIED
  await crear(app, cuerpoDeAlta(tokenGoogle(subSintetico(), correoSintetico('ct-goo-aud'), { aud: '000000000009-otraapp.apps.googleusercontent.com', azp: undefined }))).expect(401); // GOOGLE_TOKEN_INVALID
  // Un correo que ya es de otra identidad, con otra cuenta de Google: el 409 neutral del registro.
  await crear(app, cuerpoDeAlta(tokenGoogle(subSintetico(), correoNuevo))).expect(409); // REGISTRATION_NOT_AVAILABLE
  const correoLocal = correoSintetico('ct-goo-local');
  await registrarOk(app, correoLocal);
  const tokenLocal = tokenGoogle(subSintetico(), correoLocal);
  await crear(app, cuerpoDeAlta(tokenLocal)).expect(409); // GOOGLE_LINK_REQUIRED

  // GOO-01
  await entrar(app, tokenNuevo).expect(201);
  await entrar(app, tokenLocal).expect(409); // GOOGLE_LINK_REQUIRED
  await entrar(app, tokenGoogle(subSintetico(), correoSintetico('ct-goo-nadie'))).expect(404); // GOOGLE_ACCOUNT_NOT_FOUND
  await entrar(app, tokenGoogle(subSintetico(), correoSintetico('ct-goo-nv2'), { email_verified: false })).expect(422); // GOOGLE_EMAIL_NOT_VERIFIED
  await entrar(app, `${tokenNuevo.split('.').slice(0, 2).join('.')}.firmaajena`).expect(401); // GOOGLE_TOKEN_INVALID
  await request(servidor).post(`${RUTA}/sessions`).send({ idToken: tokenNuevo, otro: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).post(`${RUTA}/sessions?x=1`).send({ idToken: tokenNuevo }).expect(400); // INVALID_REQUEST
  const subSuspendida = subSintetico();
  const correoSuspendida = correoSintetico('ct-goo-susp');
  const suspendida = (await crear(app, cuerpoDeAlta(tokenGoogle(subSuspendida, correoSuspendida))).expect(201)).body.data.actor.identityId as string;
  await transicionPorServicio(app, suspendida, 'SuspenderCuenta');
  await entrar(app, tokenGoogle(subSuspendida, correoSuspendida)).expect(401); // INVALID_CREDENTIALS

  // GOO-02
  await vincular(tokenLocal, OTRA_CREDENCIAL_SINTETICA).expect(401); // INVALID_CREDENTIALS
  await vincular(tokenLocal, CREDENCIAL_SINTETICA).expect(201);
  await vincular(tokenGoogle(subSintetico(), correoLocal), CREDENCIAL_SINTETICA).expect(409); // GOOGLE_ACCOUNT_ALREADY_LINKED
  await vincular(tokenGoogle(subSintetico(), correoSintetico('ct-goo-nv3'), { email_verified: false }), CREDENCIAL_SINTETICA).expect(422); // GOOGLE_EMAIL_NOT_VERIFIED
  await vincular('no-es-un-token', CREDENCIAL_SINTETICA).expect(401); // GOOGLE_TOKEN_INVALID
  await request(servidor).post(`${RUTA}/links`).send({ idToken: tokenLocal }).expect(400); // INVALID_REQUEST

  // 503: una app sin GOOGLE_CLIENT_IDS, con el mismo observador.
  const sinGoogle = await appDePrueba({}, observar);
  try {
    await entrar(sinGoogle, tokenNuevo).expect(503);
    await request(sinGoogle.getHttpServer()).post(`${RUTA}/links`).send({ idToken: tokenNuevo, credential: CREDENCIAL_SINTETICA }).expect(503);
    await crear(sinGoogle, cuerpoDeAlta(tokenNuevo)).expect(503);
  } finally {
    await sinGoogle.close();
  }
});

it('TEST-CT (WP-NOTAS-DE-COORDINACION): CRD-01, CRD-01-LISTA y CRD-01-PROPIA, con éxitos y errores declarados (DL-140)', async () => {
  const servidor = app.getHttpServer();
  const c = await circuitoConPlanActivo(app, 'ct-crd');
  const ent = await prepararProfesional(app, 'ct-crd-ent', ['ENTRENAMIENTO']);
  await vinculoCompleto(app, ent, c.ase, 'ENTRENAMIENTO');
  const ajeno = await prepararProfesional(app, 'ct-crd-ajeno', ['NUTRICION']);
  const p = conSesion(app, c.pro.token);
  const ruta = `/api/v1/advisees/${c.ase.id}/coordination-notes`;
  const cuerpo = { originScope: 'NUTRICION', purpose: 'CONTEXT_FOR_YOUR_AREA', recipients: { mode: 'ALL' }, text: 'Nota sintética del contrato.' };

  // CRD-01
  const clave = claveDeIdempotencia();
  await p.post(ruta, clave).send({ ...cuerpo, references: [{ type: 'NUTRITION_PLAN_VERSION', id: c.planId }] }).expect(201);
  await p.post(ruta, clave).send({ ...cuerpo, text: 'Otra.' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await p.post(ruta).send({ ...cuerpo, adjunto: 'x' }).expect(400); // UNKNOWN_FIELD
  await p.post(ruta).send({ ...cuerpo, text: '' }).expect(400); // INVALID_REQUEST
  await p.post(`${ruta}?x=1`).send(cuerpo).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).post(ruta).send(cuerpo).expect(404);
  await p.post(ruta).send({ ...cuerpo, recipients: { mode: 'ONE', identityId: ajeno.id } }).expect(422); // COORDINATION_RECIPIENT_NOT_AVAILABLE
  await p.post(ruta).send({ ...cuerpo, references: [{ type: 'NUTRITION_REVIEW', id: randomUUID() }] }).expect(422); // COORDINATION_REFERENCE_INVALID
  await request(servidor).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);

  // CRD-01-LISTA
  await p.get(`${ruta}/recipients`).expect(200);
  await p.get(`${ruta}/recipients?x=1`).expect(400);
  await conSesion(app, ajeno.token).get(`${ruta}/recipients`).expect(404);
  await request(servidor).get(`${ruta}/recipients`).expect(401);

  // CRD-01-PROPIA
  const a = conSesion(app, c.ase.token);
  await a.get('/api/v1/me/coordination-notes?limit=5').expect(200);
  await a.get('/api/v1/me/coordination-notes?x=1').expect(400); // INVALID_REQUEST
  await a.get('/api/v1/me/coordination-notes?cursor=basura').expect(400); // INVALID_CURSOR
  await p.get('/api/v1/me/coordination-notes').expect(403); // ACTION_FORBIDDEN: sin A3 propio
  await request(servidor).get('/api/v1/me/coordination-notes').expect(401);
});

it('TEST-CT (WP-ADMINISTRACION): ADM-01 a 13, con éxitos y errores declarados (DL-155)', async () => {
  const correo = correoSintetico('ct-adm');
  await registrarOk(app, correo, 'WEB');
  const { codigo } = await incorporarAdministrador(prisma, { correo, nombre: 'Admin del contrato', fundamento: 'Prueba de contrato', operador: 'Prueba de contrato', appEnv: 'test' });
  const persona = correoSintetico('ct-adm-persona');
  await registrarOk(app, persona, 'WEB');
  const personal = await tokenDe(app, persona, 'WEB');

  // ADM-01
  const entrada = await primerFactor(app, correo).expect(201);
  const cookie = ([] as string[]).concat(entrada.headers['set-cookie'] ?? []).find((c) => c.startsWith('__Secure-be-admin-reanudacion='))?.split(';')[0] ?? '';
  await primerFactor(app, correo, OTRA_CREDENCIAL_SINTETICA).expect(401); // INVALID_CREDENTIALS
  await adm(app).post('/admin/auth/sessions').send({ identifier: correo, credential: CREDENCIAL_SINTETICA, rol: 'ADMIN' }).expect(400); // UNKNOWN_FIELD
  await adm(app).post('/admin/auth/sessions?x=1').send({ identifier: correo, credential: CREDENCIAL_SINTETICA }).expect(400); // INVALID_REQUEST

  // ADM-02: la sesión se reanuda con su cookie; desde acá se usa el token reanudado.
  const t = (await adm(app).post('/admin/auth/sessions/resume').set('Cookie', cookie).expect(200)).body.data.session.accessToken as string;
  await adm(app).post('/admin/auth/sessions/resume?x=1').set('Cookie', cookie).expect(400);
  await adm(app).post('/admin/auth/sessions/resume').expect(401); // AUTHENTICATION_REQUIRED

  // ADM-04: el estado de la sesión se lee con el primer factor; una sesión personal no es administrativa.
  await adm(app, t).get('/admin/auth/sessions/current').expect(200);
  await adm(app, t).get('/admin/auth/sessions/current?x=1').expect(400);
  await adm(app).get('/admin/auth/sessions/current').expect(401);
  await adm(app, personal).get('/admin/auth/sessions/current').expect(403); // ACTION_FORBIDDEN

  // Con solo el primer factor, nada que lea o decida: MFA_REQUIRED.
  await adm(app, t).post('/admin/professionals/query').send({}).expect(403);
  await adm(app, t).post('/admin/auth/recovery-codes').send({ credential: CREDENCIAL_SINTETICA }).expect(403);

  // ADM-07
  await adm(app, t).post('/admin/auth/second-factor/enrollment').send({ incorporationCode: 'AAAAA-AAAAA-AAAAA-AAAAA' }).expect(422); // INCORPORATION_CODE_INVALID
  await adm(app, t).post('/admin/auth/second-factor/enrollment').send({ incorporationCode: codigo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  const secreto = (await adm(app, t).post('/admin/auth/second-factor/enrollment').send({ incorporationCode: codigo }).expect(200)).body.data.secret as string;

  // ADM-08
  await adm(app, t).post('/admin/auth/second-factor/enrollment/confirm').send({ code: codigoQueNoVale(secreto) }).expect(422); // SECOND_FACTOR_INVALID
  await adm(app, t).post('/admin/auth/second-factor/enrollment/confirm').send({ code: codigoTotp(secreto), extra: 1 }).expect(400); // UNKNOWN_FIELD
  const anteriores = (await adm(app, t).post('/admin/auth/second-factor/enrollment/confirm').send({ code: codigoTotp(secreto) }).expect(200)).body.data.recoveryCodes as string[];

  // ADM-09
  await adm(app, t).post('/admin/auth/recovery-codes').send({ credential: OTRA_CREDENCIAL_SINTETICA }).expect(401); // INVALID_CREDENTIALS
  await adm(app, t).post('/admin/auth/recovery-codes').send({ credential: CREDENCIAL_SINTETICA, extra: 1 }).expect(400); // UNKNOWN_FIELD
  const nuevos = (await adm(app, t).post('/admin/auth/recovery-codes').send({ credential: CREDENCIAL_SINTETICA }).expect(200)).body.data.recoveryCodes as string[];

  // ADM-05, en otra sesión: el código de este paso ya se usó al confirmar; vale el del siguiente.
  const otra = (await primerFactor(app, correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, otra).post('/admin/auth/sessions/current/second-factor').send({ code: codigoQueNoVale(secreto) }).expect(422); // SECOND_FACTOR_INVALID
  await adm(app, otra).post('/admin/auth/sessions/current/second-factor').send({ code: '123456', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, otra).post('/admin/auth/sessions/current/second-factor').send({ code: codigoTotp(secreto, 30_000) }).expect(200);

  // ADM-06, en una tercera: un código del lote anterior ya no vale; uno del nuevo, sí.
  const tercera = (await primerFactor(app, correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, tercera).post('/admin/auth/sessions/current/recovery-code').send({ recoveryCode: anteriores[0] }).expect(422); // SECOND_FACTOR_INVALID
  await adm(app, tercera).post('/admin/auth/sessions/current/recovery-code').send({ recoveryCode: nuevos[0], extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, tercera).post('/admin/auth/sessions/current/recovery-code').send({ recoveryCode: nuevos[0] }).expect(200);

  // ADM-10
  const pendiente = await profesionalPendiente(app, 'ct-adm');
  await adm(app, t).post('/admin/professionals/query').send({ text: 'Pendiente ct-adm', scope: 'NUTRICION', situation: 'PENDING_REVIEW', limit: 5 }).expect(200);
  await adm(app, t).post('/admin/professionals/query').send({ campo: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, t).post('/admin/professionals/query').send({ cursor: 'basura' }).expect(400); // INVALID_CURSOR
  await adm(app, t).post('/admin/professionals/query?x=1').send({}).expect(400); // INVALID_REQUEST
  await adm(app).post('/admin/professionals/query').send({}).expect(401);
  await adm(app, personal).post('/admin/professionals/query').send({}).expect(403); // ACTION_FORBIDDEN

  // ADM-11
  await adm(app, t).get(`/admin/professionals/${pendiente.id}`).expect(200);
  await adm(app, t).get(`/admin/professionals/${pendiente.id}?x=1`).expect(400);
  await adm(app, t).get(`/admin/professionals/${randomUUID()}`).expect(404);

  // ADM-12
  await adm(app, t).get(`/admin/professionals/${pendiente.id}/history?limit=5&scope=NUTRICION`).expect(200);
  await adm(app, t).get(`/admin/professionals/${pendiente.id}/history?cursor=basura`).expect(400); // INVALID_CURSOR
  await adm(app, t).get(`/admin/professionals/${pendiente.id}/history?x=1`).expect(400); // INVALID_REQUEST
  await adm(app, t).get(`/admin/professionals/${randomUUID()}/history`).expect(404);

  // ADM-13
  const versionDe = async () =>
    ((await adm(app, t).get(`/admin/professionals/${pendiente.id}`).expect(200)).body.data.scopes as { scope: string; version: string }[]).find((s) => s.scope === 'NUTRICION')!.version;
  const verificar = { expectedVersion: await versionDe(), decision: 'VERIFY', rationale: 'Fundamento del contrato.' };
  const clave = claveDeIdempotencia();
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', verificar, clave).expect(200);
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', verificar, clave).expect(200); // la misma clave: el resultado original
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', { ...verificar, rationale: 'Otro' }, clave).expect(409); // IDEMPOTENCY_KEY_REUSED
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', verificar).expect(409); // VERSION_CONFLICT: la versión que se vio ya no es la del área
  const ahora = await versionDe();
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', { expectedVersion: ahora, decision: 'REINSTATE', rationale: 'x' }).expect(422); // INVALID_STATE_TRANSITION
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', { expectedVersion: ahora, decision: 'SUSPEND', rationale: '' }).expect(422); // RATIONALE_REQUIRED
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', { expectedVersion: ahora, decision: 'SUSPEND', rationale: 'x' }).expect(422); // VALIDATION_FAILED: falta el texto
  await adm(app, t).decidir(pendiente.id, 'NUTRICION', { ...verificar, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, t).post(`/admin/professionals/${pendiente.id}/scopes/NUTRICION/decisions`).send(verificar).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await adm(app, t).decidir(randomUUID(), 'NUTRICION', verificar).expect(404);

  // ADM-03: cerrar es idempotente.
  await adm(app, tercera).delete('/admin/auth/sessions/current').expect(204);
  await adm(app, tercera).delete('/admin/auth/sessions/current').expect(204);
  await adm(app, tercera).delete('/admin/auth/sessions/current?x=1').expect(400);
  await adm(app).delete('/admin/auth/sessions/current').expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (WP-USO-FINAL, UF-11; DL-177): MFA-01 a 06 — sin la exigencia, el profesional no tiene segundo factor que verificar ni configurar', async () => {
  const ruta = '/api/v1/me/second-factor';
  // DL-177 (2026-11-18): el profesional entra solo con su contraseña. Un profesional recién incorporado y una persona.
  const correo = correoSintetico('ct-mfa');
  const id = await registrarOk(app, correo, 'WEB');
  await app.get(PrismaService).$transaction((tx) => app.get(VerificacionService).prepararProfesional(tx, id, { alcance: 'NUTRICION', tipo: 'SANITARIO', nombreVisible: 'Lic. Contrato MFA' }, new Date()));
  const t = await tokenDe(app, correo, 'WEB');
  const persona = await prepararAsesorado(app, 'ct-mfa');
  // MFA-01.
  expect((await conSesion(app, t).get(ruta).expect(200)).body.data.secondFactor.state).toBe('NOT_REQUIRED');
  await conSesion(app, t).get(`${ruta}?x=1`).expect(400); // INVALID_REQUEST
  await request(app.getHttpServer()).get(ruta).expect(401); // AUTHENTICATION_REQUIRED
  // MFA-02 a 06: nada que verificar ni configurar, para el profesional y para la persona.
  const pasos: readonly [string, Record<string, unknown>][] = [
    ['verification', { code: '123456' }],
    ['recovery-code', { recoveryCode: 'AAAA-AAAA-AAAA' }],
    ['enrollment', {}],
    ['enrollment/confirm', { code: '123456' }],
    ['recovery-codes', {}],
  ];
  for (const [paso, cuerpo] of pasos) {
    await conSesion(app, t).post(`${ruta}/${paso}`).send(cuerpo).expect(422); // INVALID_STATE_TRANSITION
    await conSesion(app, persona.token).post(`${ruta}/${paso}`).send(cuerpo).expect(422); // INVALID_STATE_TRANSITION
    await conSesion(app, t).post(`${ruta}/${paso}`).send({ ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
    await request(app.getHttpServer()).post(`${ruta}/${paso}`).send(cuerpo).expect(401); // AUTHENTICATION_REQUIRED
  }
});

it('TEST-CT (WP-USO-FINAL, UF-04): ADM-14 y ADM-15 — incorporar a un profesional y cambiar su nombre profesional, con éxitos y errores declarados (DL-169)', async () => {
  const a = await administradorListo(app, prisma, `ct-uf04-${randomUUID().slice(0, 6)}`);
  const correo = correoSintetico('ct-uf04');
  const id = await registrarOk(app, correo, 'WEB');
  const cuerpo = { email: correo, professionalName: 'Lic. Contrato Incorporada', profileType: 'HEALTH_PROFESSIONAL', license: { number: 'MN 000001', jurisdiction: 'Provincia sintética' }, scopes: ['NUTRICION'], rationale: 'Verificada en el registro sintético.' };
  const incorporar = (body: Record<string, unknown>, token = a.token) => adm(app, token).post('/admin/professionals').set('Idempotency-Key', claveDeIdempotencia()).send(body);
  // ADM-14.
  await adm(app, a.token).post('/admin/professionals').send(cuerpo).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await incorporar({ ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await incorporar({ ...cuerpo, rationale: '' }).expect(422); // VALIDATION_FAILED
  await incorporar({ ...cuerpo, email: correoSintetico('ct-uf04-nadie') }).expect(404); // RESOURCE_NOT_FOUND
  const persona = await prepararAsesorado(app, 'ct-uf04');
  await incorporar(cuerpo, persona.token).expect(403); // ACTION_FORBIDDEN: una sesión común
  const sinSegundoFactor = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await incorporar(cuerpo, sinSegundoFactor).expect(403); // MFA_REQUIRED
  await adm(app).post('/admin/professionals').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401); // AUTHENTICATION_REQUIRED
  await incorporar(cuerpo).expect(201);
  // ADM-15.
  const cambiar = (body: Record<string, unknown>, profesional = id) => adm(app, a.token).post(`/admin/professionals/${profesional}/name`).set('Idempotency-Key', claveDeIdempotencia()).send(body);
  await cambiar({ professionalName: 'Lic. Contrato', expectedName: 'Otro', rationale: 'Pedido.' }).expect(409); // VERSION_CONFLICT
  await cambiar({ professionalName: '', expectedName: 'Lic. Contrato Incorporada', rationale: 'Pedido.' }).expect(422); // VALIDATION_FAILED
  await cambiar({ professionalName: 'Lic. Contrato', expectedName: 'Lic. Contrato Incorporada', rationale: 'Pedido.', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await cambiar({ professionalName: 'Lic. Contrato', expectedName: 'X', rationale: 'Pedido.' }, randomUUID()).expect(404); // RESOURCE_NOT_FOUND
  await cambiar({ professionalName: 'Lic. Contrato Renombrada', expectedName: 'Lic. Contrato Incorporada', rationale: 'Pedido por el canal.' }).expect(200);
});

it('TEST-CT (DL-210): SPR-01 a 05 — el pedido para ser profesional, desde la cuenta y en Administración, con éxitos y errores declarados', async () => {
  const a = await administradorListo(app, prisma, `ct-spr-${randomUUID().slice(0, 6)}`);
  const correo = correoSintetico('ct-spr');
  await registrarOk(app, correo, 'WEB');
  const token = await tokenDe(app, correo, 'WEB');
  const yo = conSesion(app, token);
  const cuerpo = { professionalName: 'Lic. Contrato Pedido', profileType: 'HEALTH_PROFESSIONAL', license: { number: 'MN 000002', jurisdiction: 'Provincia sintética' }, scopes: ['NUTRICION'], comment: null, replacesRequestId: null };
  // SPR-01 y SPR-02.
  await request(app.getHttpServer()).post('/api/v1/me/professional-access-requests').set('Authorization', `Bearer ${token}`).send(cuerpo).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await yo.post('/api/v1/me/professional-access-requests').send({ ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/me/professional-access-requests').send({ ...cuerpo, scopes: [] }).expect(422); // VALIDATION_FAILED
  await request(app.getHttpServer()).post('/api/v1/me/professional-access-requests').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401); // AUTHENTICATION_REQUIRED
  const primero = (await yo.post('/api/v1/me/professional-access-requests').send(cuerpo).expect(201)).body.data.requestId as string;
  await yo.post('/api/v1/me/professional-access-requests').send(cuerpo).expect(409); // VERSION_CONFLICT: ya hay uno abierto
  const pedido = (await yo.post('/api/v1/me/professional-access-requests').send({ ...cuerpo, replacesRequestId: primero }).expect(201)).body.data.requestId as string;
  await yo.get('/api/v1/me/professional-access-request').expect(200);
  await yo.get('/api/v1/me/professional-access-request?x=1').expect(400); // INVALID_REQUEST
  await request(app.getHttpServer()).get('/api/v1/me/professional-access-request').expect(401); // AUTHENTICATION_REQUIRED
  // SPR-03.
  await adm(app, a.token).post('/admin/professional-access-requests/query').send({ limit: 5 }).expect(200);
  await adm(app, a.token).post('/admin/professional-access-requests/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/professional-access-requests/query').send({ cursor: 'no-es-un-cursor' }).expect(400); // INVALID_CURSOR
  await adm(app, token).post('/admin/professional-access-requests/query').send({}).expect(403); // ACTION_FORBIDDEN: una sesión común
  const sinSegundoFactor = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, sinSegundoFactor).post('/admin/professional-access-requests/query').send({}).expect(403); // MFA_REQUIRED
  await adm(app).post('/admin/professional-access-requests/query').send({}).expect(401); // AUTHENTICATION_REQUIRED
  // SPR-05 y SPR-04.
  const revisado = { professionalName: 'Lic. Contrato Pedido', profileType: 'HEALTH_PROFESSIONAL', license: { number: 'MN 000002', jurisdiction: 'Provincia sintética' }, scopes: ['NUTRICION'], rationale: 'Verificada en el registro sintético.' };
  const resolver = (id: string, que: 'incorporation' | 'rejection', body: Record<string, unknown>) => adm(app, a.token).post(`/admin/professional-access-requests/${id}/${que}`).set('Idempotency-Key', claveDeIdempotencia()).send(body);
  await adm(app, a.token).post(`/admin/professional-access-requests/${pedido}/rejection`).send({ reason: 'No.' }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await resolver(pedido, 'rejection', { reason: 'No.', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await resolver(pedido, 'rejection', { reason: ' ' }).expect(422); // VALIDATION_FAILED
  await resolver(randomUUID(), 'rejection', { reason: 'No.' }).expect(404); // RESOURCE_NOT_FOUND
  await resolver(primero, 'rejection', { reason: 'No.' }).expect(409); // VERSION_CONFLICT: el reemplazado
  await resolver(pedido, 'incorporation', { ...revisado, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await resolver(pedido, 'incorporation', { ...revisado, rationale: '' }).expect(422); // VALIDATION_FAILED
  await resolver(randomUUID(), 'incorporation', revisado).expect(404); // RESOURCE_NOT_FOUND
  await resolver(primero, 'incorporation', revisado).expect(409); // VERSION_CONFLICT
  await adm(app, sinSegundoFactor).post(`/admin/professional-access-requests/${pedido}/incorporation`).set('Idempotency-Key', claveDeIdempotencia()).send(revisado).expect(403); // MFA_REQUIRED
  await resolver(pedido, 'rejection', { reason: 'Falta la matrícula.' }).expect(200);
  const otro = (await yo.post('/api/v1/me/professional-access-requests').send(cuerpo).expect(201)).body.data.requestId as string;
  await resolver(otro, 'incorporation', revisado).expect(201);
  await yo.post('/api/v1/me/professional-access-requests').send(cuerpo).expect(409); // INVALID_STATE_TRANSITION: ya es profesional

  // SPR-06 (DL-218): la intención de subida del certificado, con otra cuenta que todavía no es profesional.
  const intencion = '/api/v1/me/professional-access-request/certificate/upload-intents';
  await yo.post(intencion).send({ contentType: 'application/pdf', byteSize: 100 }).expect(409); // INVALID_STATE_TRANSITION: ya es profesional
  const correoC = correoSintetico('ct-spr-cert');
  await registrarOk(app, correoC, 'WEB');
  const tokenC = await tokenDe(app, correoC, 'WEB');
  const ella = conSesion(app, tokenC);
  await request(app.getHttpServer()).post(intencion).set('Authorization', `Bearer ${tokenC}`).send({ contentType: 'application/pdf', byteSize: 100 }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await ella.post(intencion).send({ contentType: 'application/pdf', byteSize: 100, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await ella.post(intencion).send({ contentType: 'image/gif', byteSize: 100 }).expect(422); // FILE_TYPE_NOT_ALLOWED
  await ella.post(intencion).send({ contentType: 'application/pdf', byteSize: 11 * 1024 * 1024 }).expect(422); // FILE_SIZE_NOT_ALLOWED
  await request(app.getHttpServer()).post(intencion).set('Idempotency-Key', claveDeIdempotencia()).send({ contentType: 'application/pdf', byteSize: 100 }).expect(401); // AUTHENTICATION_REQUIRED
  const pdf = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n', 'latin1');
  const subida = (await ella.post(intencion).send({ contentType: 'application/pdf', byteSize: pdf.length }).expect(201)).body.data;
  await subirBytes(app, subida.uploadPath as string, pdf, 'application/pdf').expect(200);
  const conCertificado = (await ella.post('/api/v1/me/professional-access-requests').send({ ...cuerpo, certificateMediaId: subida.mediaId }).expect(201)).body.data.requestId as string;
  // SPR-07: Administración abre el certificado.
  const acceso = (id: string, t?: string) => adm(app, t).post(`/admin/professional-access-requests/${id}/certificate/access`);
  await acceso(conCertificado, a.token).send({}).expect(200);
  await acceso(conCertificado, a.token).send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await acceso(otro, a.token).send({}).expect(404); // RESOURCE_NOT_FOUND: sin certificado
  await acceso(conCertificado, tokenC).send({}).expect(403); // ACTION_FORBIDDEN: una sesión común
  await acceso(conCertificado, sinSegundoFactor).send({}).expect(403); // MFA_REQUIRED
  await acceso(conCertificado).send({}).expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (WP-USO-FINAL, UF-06): RGT-01 a 03, EXP-01, EXP-02 y su descarga, y ADM-16 y 17 — los derechos de la persona, con éxitos y errores declarados (DL-169)', async () => {
  const persona = await prepararAsesorado(app, 'ct-uf06');
  const otra = await prepararAsesorado(app, 'ct-uf06-otra');
  const yo = conSesion(app, persona.token);
  // RGT-01 a 03.
  await request(app.getHttpServer()).post('/api/v1/me/data-rights-requests').set('Authorization', `Bearer ${persona.token}`).send({ type: 'ACCESS', scope: {} }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await yo.post('/api/v1/me/data-rights-requests').send({ type: 'ACCESS', scope: {}, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/me/data-rights-requests').send({ type: 'ACCESS', scope: { note: 'x'.repeat(1001) } }).expect(422); // VALIDATION_FAILED
  const pedido = (await yo.post('/api/v1/me/data-rights-requests').send({ type: 'RECTIFICATION', scope: { note: 'Mi fecha está mal.' } }).expect(201)).body.data.requestId as string;
  await request(app.getHttpServer()).post('/api/v1/me/data-rights-requests').set('Idempotency-Key', claveDeIdempotencia()).send({ type: 'ACCESS', scope: {} }).expect(401); // AUTHENTICATION_REQUIRED
  await yo.get(`/api/v1/me/data-rights-requests/${pedido}`).expect(200);
  await conSesion(app, otra.token).get(`/api/v1/me/data-rights-requests/${pedido}`).expect(404); // RESOURCE_NOT_FOUND
  await yo.get(`/api/v1/me/data-rights-requests/${pedido}?x=1`).expect(400); // INVALID_REQUEST
  await yo.get('/api/v1/me/data-rights-requests?limit=5').expect(200);
  await yo.get('/api/v1/me/data-rights-requests?cursor=no-es-un-cursor').expect(400); // INVALID_CURSOR
  // EXP-01, EXP-02 y la descarga.
  await yo.post('/api/v1/me/exports').send({ scope: { domains: [], period: null } }).expect(422); // VALIDATION_FAILED
  await yo.post('/api/v1/me/exports').send({ scope: { domains: ['NUTRITION'], period: null }, extra: 1 }).expect(400); // UNKNOWN_FIELD
  const exportacion = (await yo.post('/api/v1/me/exports').send({ scope: { domains: ['NUTRITION', 'TRAINING'], period: null } }).expect(201)).body.data.exportId as string;
  const ruta = (await yo.get(`/api/v1/me/exports/${exportacion}`).expect(200)).body.data.download.path as string;
  await conSesion(app, otra.token).get(`/api/v1/me/exports/${exportacion}`).expect(404); // RESOURCE_NOT_FOUND
  await yo.get(`/api/v1/me/exports/${exportacion}?x=1`).expect(400); // INVALID_REQUEST
  await request(app.getHttpServer()).get(`/api/v1${ruta}`).expect(200);
  await request(app.getHttpServer()).get('/api/v1/exports/content/no.vale').expect(404); // RESOURCE_NOT_FOUND
  await request(app.getHttpServer()).get(`/api/v1${ruta}?x=1`).expect(400); // INVALID_REQUEST
  // ADM-16 y ADM-17.
  const a = await administradorListo(app, prisma, `ct-uf06-${randomUUID().slice(0, 6)}`);
  await adm(app, a.token).post('/admin/data-rights-requests/query').send({ state: 'RECEIVED' }).expect(200);
  await adm(app, a.token).post('/admin/data-rights-requests/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/data-rights-requests/query').send({ cursor: '###' }).expect(400); // INVALID_CURSOR
  await adm(app, persona.token).post('/admin/data-rights-requests/query').send({}).expect(403); // ACTION_FORBIDDEN
  const resolver = (id: string, cuerpo: Record<string, unknown>) => adm(app, a.token).post(`/admin/data-rights-requests/${id}/resolution`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo);
  await resolver(pedido, { outcome: 'RESOLVED', response: 'Corregida.', rationale: '' }).expect(422); // VALIDATION_FAILED
  await resolver(randomUUID(), { outcome: 'RESOLVED', response: 'Corregida.', rationale: 'Pedido por el canal.' }).expect(404); // RESOURCE_NOT_FOUND
  await resolver(pedido, { outcome: 'RESOLVED', response: 'Corregida.', rationale: 'Pedido por el canal.', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await resolver(pedido, { outcome: 'RESOLVED', response: 'Corregida.', rationale: 'Pedido por el canal.' }).expect(200);
  await resolver(pedido, { outcome: 'REJECTED', response: 'Otra vez.', rationale: 'Otra vez.' }).expect(422); // INVALID_STATE_TRANSITION
});

it('TEST-CT (WP-USO-FINAL, UF-03): ACC-P1-01 y 02 y ADM-18 — recuperar el acceso, con éxitos y errores declarados (DL-169)', async () => {
  const servidor = app.getHttpServer();
  const persona = correoSintetico('ct-uf03');
  await registrarOk(app, persona, 'WEB');
  const pedir = (cuerpo: Record<string, unknown>) => request(servidor).post('/api/v1/auth/recovery-requests').send(cuerpo);
  const completar = (id: string, cuerpo: Record<string, unknown>) => request(servidor).post(`/api/v1/auth/recovery-requests/${id}/complete`).send(cuerpo);
  // ACC-P1-01: sin proveedor de correo (como en test), 202 con la entrega asistida.
  const pedido = (await pedir({ identifier: persona }).expect(202)).body.data.recoveryId as string;
  await pedir({ identifier: persona, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pedir({ identifier: 'sin-arroba' }).expect(422); // VALIDATION_FAILED
  await request(servidor).post('/api/v1/auth/recovery-requests?x=1').send({ identifier: persona }).expect(400); // INVALID_REQUEST
  // ADM-18: el código de la recuperación asistida.
  const a = await administradorListo(app, prisma, `ct-uf03-${randomUUID().slice(0, 6)}`);
  const asistida = (cuerpo: Record<string, unknown>) => adm(app, a.token).post('/admin/access-recoveries').send(cuerpo);
  await asistida({ email: persona, rationale: '' }).expect(422); // VALIDATION_FAILED
  await asistida({ email: correoSintetico('ct-uf03-nadie'), rationale: 'Pedido por el canal.' }).expect(404); // RESOURCE_NOT_FOUND
  await asistida({ email: persona, rationale: 'Pedido por el canal.', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app).post('/admin/access-recoveries').send({ email: persona, rationale: 'Pedido por el canal.' }).expect(401); // AUTHENTICATION_REQUIRED
  const sinSegundo = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, sinSegundo).post('/admin/access-recoveries').send({ email: persona, rationale: 'Pedido por el canal.' }).expect(403); // MFA_REQUIRED
  const codigo = (await asistida({ email: persona, rationale: 'Escribió desde el correo de la cuenta.' }).expect(201)).body.data.code as string;
  // ACC-P1-02.
  await completar(pedido, { proof: codigo, newCredential: 'corta' }).expect(422); // VALIDATION_FAILED
  await completar(pedido, { proof: codigo, newCredential: OTRA_CREDENCIAL_SINTETICA, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await completar(randomUUID(), { proof: codigo, newCredential: OTRA_CREDENCIAL_SINTETICA }).expect(422); // RECOVERY_CODE_INVALID
  await completar(pedido, { proof: codigo, newCredential: OTRA_CREDENCIAL_SINTETICA }).expect(204);
});

it('TEST-CT (WP-USO-FINAL, UF-11): ADM-19 — Administración restablece el segundo factor de un profesional (DL-169, UF-T56)', async () => {
  const pro = await prepararProfesional(app, 'ct-uf11-rsf', ['NUTRICION']);
  const persona = correoSintetico('ct-uf11-rsf-persona');
  await registrarOk(app, persona, 'WEB');
  const a = await administradorListo(app, prisma, `ct-uf11-${randomUUID().slice(0, 6)}`);
  const restablecer = (token: string | undefined, cuerpo: Record<string, unknown>) => adm(app, token).post('/admin/professional-second-factor-resets').send(cuerpo);
  const fundamento = 'Escribió desde el correo de la cuenta (sintético).';
  await restablecer(a.token, { email: pro.correo, rationale: fundamento }).expect(200);
  await restablecer(a.token, { email: persona, rationale: fundamento }).expect(422); // VALIDATION_FAILED (no es profesional)
  await restablecer(a.token, { email: correoSintetico('ct-uf11-nadie'), rationale: fundamento }).expect(404); // RESOURCE_NOT_FOUND
  await restablecer(a.token, { email: pro.correo, rationale: fundamento, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await restablecer(undefined, { email: pro.correo, rationale: fundamento }).expect(401); // AUTHENTICATION_REQUIRED
  const sinSegundo = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await restablecer(sinSegundo, { email: pro.correo, rationale: fundamento }).expect(403); // MFA_REQUIRED
});

it('TEST-CT (WP-USO-FINAL, UF-05): ACC-09 — el texto de una versión publicada, sin sesión (DL-169, UF-T57)', async () => {
  await request(app.getHttpServer()).get(`/api/v1/legal-texts/${VERSION_VIGENTE.TERMINOS.id}`).expect(200);
  await request(app.getHttpServer()).get('/api/v1/legal-texts/terminos-que-no-existe').expect(404); // RESOURCE_NOT_FOUND
  await request(app.getHttpServer()).get(`/api/v1/legal-texts/${VERSION_VIGENTE.TERMINOS.id}?x=1`).expect(400); // INVALID_REQUEST
});

it('TEST-CT (WP-USO-FINAL, UF-07): SOP-01 — el canal de ayuda y contacto, sin sesión (DL-169)', async () => {
  await request(app.getHttpServer()).get('/api/v1/support/contact').expect(200);
  await request(app.getHttpServer()).get('/api/v1/support/contact?x=1').expect(400); // INVALID_REQUEST
});

it('TEST-CT (RF-068): INC-01 a 05 — avisar un problema, verlo y gestionarlo en Administración, con éxitos y errores declarados (DL-172)', async () => {
  const persona = await prepararAsesorado(app, 'ct-inc');
  const yo = conSesion(app, persona.token);
  // INC-01 y 02.
  await request(app.getHttpServer()).post('/api/v1/incidents').set('Authorization', `Bearer ${persona.token}`).send({ category: 'ACCESS', description: 'x' }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await yo.post('/api/v1/incidents').send({ category: 'ACCESS', description: 'x', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/incidents').send({ category: 'ACCESS', description: ' ' }).expect(422); // VALIDATION_FAILED
  const clave = claveDeIdempotencia();
  const id = (await yo.post('/api/v1/incidents', clave).send({ category: 'ACCESS', description: 'Sintético: no entra.' }).expect(201)).body.data.incidentId as string;
  await yo.post('/api/v1/incidents', clave).send({ category: 'ACCESS', description: 'Otra cosa.' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await request(app.getHttpServer()).post('/api/v1/incidents').set('Idempotency-Key', claveDeIdempotencia()).send({ category: 'ACCESS', description: 'x' }).expect(401); // AUTHENTICATION_REQUIRED
  await yo.get('/api/v1/me/incidents?limit=5').expect(200);
  await yo.get('/api/v1/me/incidents?cursor=no-es-un-cursor').expect(400); // INVALID_CURSOR
  // INC-03 a 05.
  const a = await administradorListo(app, prisma, `ct-inc-${randomUUID().slice(0, 6)}`);
  await adm(app, a.token).post('/admin/incidents/query').send({ states: ['OPEN'] }).expect(200);
  await adm(app, a.token).post('/admin/incidents/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/incidents/query').send({ cursor: '###' }).expect(400); // INVALID_CURSOR
  await adm(app, persona.token).post('/admin/incidents/query').send({}).expect(403); // ACTION_FORBIDDEN
  await adm(app, a.token).get(`/admin/incidents/${id}`).expect(200);
  await adm(app, a.token).get(`/admin/incidents/${randomUUID()}`).expect(404); // RESOURCE_NOT_FOUND
  await adm(app, a.token).get(`/admin/incidents/${id}?x=1`).expect(400); // INVALID_REQUEST
  const cambiar = (incidencia: string, cuerpo: Record<string, unknown>) => adm(app, a.token).post(`/admin/incidents/${incidencia}/updates`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo);
  await cambiar(id, { state: 'RESOLVED', reason: 'Listo.', expectedVersion: 'v0' }).expect(422); // VALIDATION_FAILED: sin respuesta
  await cambiar(id, { state: 'OPEN', reason: 'Nada.', expectedVersion: 'v0' }).expect(422); // INVALID_STATE_TRANSITION
  await cambiar(id, { state: 'IN_PROGRESS', reason: 'Lo veo.', expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await cambiar(randomUUID(), { state: 'IN_PROGRESS', reason: 'Lo veo.', expectedVersion: 'v0' }).expect(404); // RESOURCE_NOT_FOUND
  await cambiar(id, { state: 'IN_PROGRESS', reason: 'Lo veo.', expectedVersion: 'v0', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await cambiar(id, { state: 'IN_PROGRESS', reason: 'Lo veo.', expectedVersion: 'v0' }).expect(200);
});

it('TEST-CT (RF-004): MET-01 a 03 — los métodos de acceso de la cuenta propia, con éxitos y errores declarados (DL-172)', async () => {
  const correo = correoSintetico('ct-met');
  await registrarOk(app, correo);
  const token = await tokenDe(app, correo);
  const yo = conSesion(app, token);
  const tokenGoogle = (sub: string, c: string, cambios: Record<string, unknown> = {}) => idTokenDeGoogle(google, reclamosDeGoogle(sub, c, cambios));
  // MET-01.
  await yo.get('/api/v1/me/access-methods').expect(200);
  await yo.get('/api/v1/me/access-methods?x=1').expect(400); // INVALID_REQUEST
  await request(app.getHttpServer()).get('/api/v1/me/access-methods').expect(401); // AUTHENTICATION_REQUIRED
  // MET-02.
  const sub = subSintetico();
  const vincular = (cuerpo: Record<string, unknown>) => yo.post('/api/v1/me/access-methods').send({ type: 'GOOGLE', credential: CREDENCIAL_SINTETICA, ...cuerpo });
  await vincular({ idToken: tokenGoogle(sub, correo), extra: 1 }).expect(400); // UNKNOWN_FIELD
  await vincular({ idToken: 'no-es-un-token' }).expect(401); // GOOGLE_TOKEN_INVALID
  await vincular({ idToken: tokenGoogle(sub, correo, { email_verified: false }) }).expect(422); // GOOGLE_EMAIL_NOT_VERIFIED
  await vincular({ idToken: tokenGoogle(sub, correo), credential: OTRA_CREDENCIAL_SINTETICA }).expect(422); // VALIDATION_FAILED
  await vincular({ idToken: tokenGoogle(sub, correoSintetico('ct-met-otro')) }).expect(409); // GOOGLE_EMAIL_MISMATCH
  const metodos = (await vincular({ idToken: tokenGoogle(sub, correo) }).expect(201)).body.data.methods as { methodId: string; type: string }[];
  await vincular({ idToken: tokenGoogle(sub, correo) }).expect(200);
  await vincular({ idToken: tokenGoogle(subSintetico(), correo) }).expect(409); // GOOGLE_ACCOUNT_ALREADY_LINKED
  const pro = await prepararProfesional(app, 'ct-met-pro', ['NUTRICION']);
  // DL-177: el profesional, con una sesión nueva y solo su contraseña, vincula como cualquiera (antes, 403 MFA_REQUIRED).
  await conSesion(app, await tokenDe(app, pro.correo, 'WEB')).post('/api/v1/me/access-methods').send({ type: 'GOOGLE', idToken: tokenGoogle(subSintetico(), pro.correo), credential: CREDENCIAL_SINTETICA }).expect(201);
  // MET-03.
  const deGoogle = metodos.find((m) => m.type === 'GOOGLE')!.methodId;
  const contrasena = metodos.find((m) => m.type === 'PASSWORD')!.methodId;
  await yo.delete(`/api/v1/me/access-methods/${contrasena}`).expect(422); // VALIDATION_FAILED: la contraseña no se retira
  await yo.delete(`/api/v1/me/access-methods/${randomUUID()}`).expect(404); // RESOURCE_NOT_FOUND
  await yo.delete(`/api/v1/me/access-methods/${deGoogle}?x=1`).expect(400); // INVALID_REQUEST
  await yo.delete(`/api/v1/me/access-methods/${deGoogle}`).expect(200);
  await vincular({ idToken: tokenGoogle(subSintetico(), correo) }).expect(409); // GOOGLE_ACCOUNT_REPLACEMENT_NOT_AVAILABLE
  // GOO-01 y 03 con una cuenta de Google desvinculada y sin una contraseña de ese correo: 409 GOOGLE_ACCOUNT_UNLINKED.
  const otroCorreo = correoSintetico('ct-met-unlinked');
  const subOtro = subSintetico();
  const otra = correoSintetico('ct-met-otra');
  await registrarOk(app, otra);
  const deOtra = conSesion(app, await tokenDe(app, otra));
  const suyos = (await deOtra.post('/api/v1/me/access-methods').send({ type: 'GOOGLE', idToken: tokenGoogle(subOtro, otroCorreo), credential: CREDENCIAL_SINTETICA, confirmDifferentEmail: true }).expect(201)).body.data.methods as {
    methodId: string;
    type: string;
  }[];
  await deOtra.delete(`/api/v1/me/access-methods/${suyos.find((m) => m.type === 'GOOGLE')!.methodId}`).expect(200);
  await request(app.getHttpServer()).post('/api/v1/auth/federated/google/sessions').send({ idToken: tokenGoogle(subOtro, otroCorreo) }).expect(409); // GOOGLE_ACCOUNT_UNLINKED
  await request(app.getHttpServer())
    .post('/api/v1/auth/federated/google/registrations')
    .send({
      idToken: tokenGoogle(subOtro, otroCorreo),
      registrationIntent: 'ADVISEE',
      profile: { displayName: NOMBRE_SINTETICO },
      termsAcceptance: { versionId: VERSION_VIGENTE.TERMINOS.id },
      privacyAcknowledgement: { versionId: VERSION_VIGENTE.PRIVACIDAD_INFO.id },
      adultDeclaration: { versionId: VERSION_VIGENTE.MAYORIA_DE_EDAD.id, declared: true },
    })
    .expect(409); // GOOGLE_ACCOUNT_UNLINKED
  // Una cuenta que entra solo con Google no desvincula su único método.
  const soloGoogle = await request(app.getHttpServer())
    .post('/api/v1/auth/federated/google/registrations')
    .send({
      idToken: tokenGoogle(subSintetico(), correoSintetico('ct-met-solo')),
      registrationIntent: 'ADVISEE',
      profile: { displayName: NOMBRE_SINTETICO },
      termsAcceptance: { versionId: VERSION_VIGENTE.TERMINOS.id },
      privacyAcknowledgement: { versionId: VERSION_VIGENTE.PRIVACIDAD_INFO.id },
      adultDeclaration: { versionId: VERSION_VIGENTE.MAYORIA_DE_EDAD.id, declared: true },
    })
    .expect(201);
  const delSolo = conSesion(app, soloGoogle.body.data.session.accessToken as string);
  const unico = (await delSolo.get('/api/v1/me/access-methods').expect(200)).body.data.methods[0].methodId as string;
  await delSolo.delete(`/api/v1/me/access-methods/${unico}`).expect(409); // LAST_ACCESS_METHOD
});

it('TEST-CT (WP-USO-FINAL, UF-05): ACC-08 — aceptar la versión vigente de los términos o de la privacidad (DL-169)', async () => {
  const persona = correoSintetico('ct-uf05');
  await registrarOk(app, persona, 'WEB');
  const yo = conSesion(app, await tokenDe(app, persona, 'WEB'));
  await yo.post('/api/v1/me/legal-acceptances').send({ text: 'TERMS', versionId: VERSION_VIGENTE.TERMINOS.id }).expect(200); // ya aceptada
  await yo.post('/api/v1/me/legal-acceptances').send({ text: 'TERMS', versionId: 'terminos-que-no-existe' }).expect(422); // TERMS_VERSION_NOT_ACCEPTABLE
  await yo.post('/api/v1/me/legal-acceptances').send({ text: 'PRIVACY', versionId: VERSION_VIGENTE.TERMINOS.id }).expect(422); // PRIVACY_VERSION_NOT_ACCEPTABLE
  await yo.post('/api/v1/me/legal-acceptances').send({ text: 'TERMS', versionId: VERSION_VIGENTE.TERMINOS.id, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await request(app.getHttpServer()).post('/api/v1/me/legal-acceptances').send({ text: 'TERMS', versionId: VERSION_VIGENTE.TERMINOS.id }).expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (WP-TABLERO-ALTA-GAMA, TB-47): PLN-07 y PLE-05 — descartar un borrador, con éxitos y errores declarados (DL-163 D-21)', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const sinClave = (token: string, ruta: string) => request(servidor).post(ruta).set('Authorization', `Bearer ${token}`);

  // PLN-07
  const n = await circuitoListoParaPlanificar(app, 'contrato-descarte');
  const pn = conSesion(app, n.pro.token);
  const bn = await crearBorrador(app, n);
  const pln = (id: string) => `/api/v1/nutrition/plans/${id}/discard`;
  await pn.post(pln(bn.planId)).send({ expectedVersion: bn.version, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await sinClave(n.pro.token, pln(bn.planId)).send({ expectedVersion: bn.version }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await request(servidor).post(pln(bn.planId)).send({ expectedVersion: bn.version }).expect(401);
  await pn.post(pln(bn.planId)).send({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await pn.post(pln(ajeno)).send({ expectedVersion: 'v1' }).expect(404);
  const claveN = claveDeIdempotencia();
  await pn.post(pln(bn.planId), claveN).send({ expectedVersion: bn.version }).expect(200);
  await pn.post(pln(bn.planId), claveN).send({ expectedVersion: 'v9' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pn.post(pln(bn.planId)).send({ expectedVersion: 'v2' }).expect(404); // ya descartado
  const an = await crearBorrador(app, n);
  const actN = await activar(app, n.pro, an.planId, an.version).expect(200);
  await pn.post(pln(an.planId)).send({ expectedVersion: actN.body.data.version }).expect(422); // PLAN_NOT_EDITABLE

  // PLE-05
  const e = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-descarte');
  const pe = conSesion(app, e.pro.token);
  const be = await crearBorradorDeEntrenamiento(app, e);
  const ple = (id: string) => `/api/v1/training/plans/${id}/discard`;
  await pe.post(ple(be.planId)).send({ expectedVersion: be.version, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await sinClave(e.pro.token, ple(be.planId)).send({ expectedVersion: be.version }).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await request(servidor).post(ple(be.planId)).send({ expectedVersion: be.version }).expect(401);
  await pe.post(ple(be.planId)).send({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await pe.post(ple(ajeno)).send({ expectedVersion: 'v1' }).expect(404);
  const claveE = claveDeIdempotencia();
  await pe.post(ple(be.planId), claveE).send({ expectedVersion: be.version }).expect(200);
  await pe.post(ple(be.planId), claveE).send({ expectedVersion: 'v9' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pe.post(ple(be.planId)).send({ expectedVersion: 'v2' }).expect(404); // ya descartado
  const ae = await crearBorradorDeEntrenamiento(app, e);
  const actE = await activarPlanDeEntrenamiento(app, e.pro, ae.planId, ae.version).expect(200);
  await pe.post(ple(ae.planId)).send({ expectedVersion: actE.body.data.version }).expect(422); // PLAN_NOT_EDITABLE
});

it('TEST-CT (WP-TABLERO-ALTA-GAMA, TB-52 a TB-56): RES-01 a 04 y 06 a 10 — lo de otras áreas, el plan del otro y el pedido (DL-163 D-13, ampliada)', async () => {
  const c = await circuitoConPlanActivo(app, 'ct-res');
  const ent = await prepararProfesional(app, 'ct-res-ent', ['ENTRENAMIENTO']);
  const ajeno = await prepararProfesional(app, 'ct-res-ajeno', ['ENTRENAMIENTO']);
  await vinculoCompleto(app, ent, c.ase, 'ENTRENAMIENTO');
  const yo = conSesion(app, c.ase.token);
  const delEnt = conSesion(app, ent.token);
  const servidor = app.getHttpServer();
  const PLAN = VERSION_VIGENTE.RESUMENES_Y_PLAN_COMPARTIDOS.id;
  const AMBOS = { summary: VERSION_VIGENTE.RESUMENES_COMPARTIDOS.id, summaryAndPlan: PLAN };
  const OTRAS = `/api/v1/advisees/${c.ase.id}/shared-summaries`;
  const PEDIR = `${OTRAS}/access-requests`;
  const pedido = { scope: 'ENTRENAMIENTO', area: 'NUTRICION' };

  // RES-01 — lo que comparto
  await yo.get('/api/v1/me/summary-sharing').expect(200);
  await yo.get('/api/v1/me/summary-sharing?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/me/summary-sharing').expect(401);

  // RES-04 — las otras áreas, para el profesional
  await delEnt.get(OTRAS).expect(200);
  await delEnt.get(`${OTRAS}?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).get(OTRAS).expect(404);

  // RES-08 — pedir ver el plan
  const clave = claveDeIdempotencia();
  const creado = (await delEnt.post(PEDIR, clave).send(pedido).expect(201)).body.data as { accessRequestId: string };
  await delEnt.post(PEDIR, clave).send(pedido).expect(201); // replay
  await delEnt.post(PEDIR, clave).send({ scope: 'NUTRICION', area: 'ENTRENAMIENTO' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await delEnt.post(PEDIR).send(pedido).expect(422); // PLAN_ACCESS_REQUEST_TOO_SOON
  await delEnt.post(PEDIR).send({ scope: 'ENTRENAMIENTO', area: 'ANTROPOMETRIA' }).expect(400); // INVALID_REQUEST
  await delEnt.post(PEDIR).send({ ...pedido, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await conSesion(app, ajeno.token).post(PEDIR).send(pedido).expect(404);
  await request(servidor).post(PEDIR).set('Authorization', `Bearer ${ent.token}`).send(pedido).expect(400); // sin Idempotency-Key
  const solo = await circuitoDeEntrenamiento(app, 'ct-res-solo');
  await conSesion(app, solo.pro.token).post(`/api/v1/advisees/${solo.ase.id}/shared-summaries/access-requests`).send(pedido).expect(422); // PLAN_ACCESS_NOT_REQUESTABLE

  // RES-09 — los pedidos que esperan
  await yo.get('/api/v1/me/summary-sharing/access-requests').expect(200);
  await yo.get('/api/v1/me/summary-sharing/access-requests?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/me/summary-sharing/access-requests').expect(401);

  // RES-10 — responder
  const responder = (id: string, cuerpo: Record<string, unknown>, k?: string) => yo.post(`/api/v1/me/summary-sharing/access-requests/${id}/answer`, k).send(cuerpo);
  const si = { expectedVersion: 'v1', answer: 'SHARE', sharing: { expectedVersion: null, textVersionId: PLAN } };
  await responder(creado.accessRequestId, { ...si, sharing: null }).expect(400); // INVALID_REQUEST
  await responder(creado.accessRequestId, { ...si, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await responder(randomUUID(), si).expect(404);
  await responder(creado.accessRequestId, { ...si, sharing: { ...si.sharing, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id } }).expect(409); // CONSENT_VERSION_STALE
  await responder(creado.accessRequestId, { ...si, expectedVersion: 'v2' }).expect(409); // VERSION_CONFLICT
  const claveSi = claveDeIdempotencia();
  await responder(creado.accessRequestId, si, claveSi).expect(200);
  await responder(creado.accessRequestId, si, claveSi).expect(200); // replay
  await responder(creado.accessRequestId, { ...si, answer: 'NOT_NOW', sharing: null }, claveSi).expect(409); // IDEMPOTENCY_KEY_REUSED
  await request(servidor).post(`/api/v1/me/summary-sharing/access-requests/${creado.accessRequestId}/answer`).set('Authorization', `Bearer ${c.ase.token}`).send(si).expect(400); // sin Idempotency-Key
  await delEnt.post(PEDIR).send(pedido).expect(422); // PLAN_ALREADY_SHARED

  // RES-06 — el plan del otro
  await delEnt.get(`${OTRAS}/NUTRICION/plan`).expect(200);
  await delEnt.get(`${OTRAS}/NUTRICION/plan?x=1`).expect(400); // INVALID_REQUEST
  await delEnt.get(`${OTRAS}/OTRA/plan`).expect(404);
  await conSesion(app, ajeno.token).get(`${OTRAS}/NUTRICION/plan`).expect(404);
  await request(servidor).get(`${OTRAS}/NUTRICION/plan`).expect(401);

  // RES-07 — con quién se comparte lo de mi área
  await conSesion(app, c.pro.token).get(`${OTRAS}/outgoing`).expect(200);
  await conSesion(app, c.pro.token).get(`${OTRAS}/outgoing?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).get(`${OTRAS}/outgoing`).expect(404);

  // RES-02 — compartir, o cambiar con quiénes y en qué nivel
  const compartir = (cambios: Record<string, unknown>, k?: string) =>
    yo.put('/api/v1/me/summary-sharing', k).send({ expectedVersion: 'v1', acceptedTexts: AMBOS, grants: [{ professionalId: ent.id, area: 'NUTRICION', level: 'SUMMARY' }], ...cambios });
  await compartir({ grants: [{ professionalId: ajeno.id, area: 'NUTRICION', level: 'SUMMARY' }] }).expect(422); // SUMMARY_RECIPIENT_NOT_AVAILABLE
  await compartir({ grants: [{ professionalId: ent.id, area: 'ANTROPOMETRIA', level: 'SUMMARY_AND_PLAN' }] }).expect(400); // INVALID_REQUEST
  await compartir({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await compartir({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await compartir({ acceptedTexts: { summary: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, summaryAndPlan: null } }).expect(409); // CONSENT_VERSION_STALE
  await request(servidor).put('/api/v1/me/summary-sharing').set('Authorization', `Bearer ${c.ase.token}`).send({ expectedVersion: 'v1', acceptedTexts: AMBOS, grants: [] }).expect(400); // sin Idempotency-Key
  await compartir({}).expect(200); // bajar a «resumen»: v2
  await compartir({ expectedVersion: 'v2', grants: [{ professionalId: ent.id, area: 'NUTRICION', level: 'SUMMARY_AND_PLAN' }], acceptedTexts: { summary: null, summaryAndPlan: null } }).expect(422); // SHARING_TEXT_REQUIRED
  const claveDos = claveDeIdempotencia();
  await compartir({ expectedVersion: 'v2', grants: [{ professionalId: ent.id, area: 'NUTRICION', level: 'SUMMARY_AND_PLAN' }] }, claveDos).expect(200); // v3
  await compartir({ expectedVersion: 'v2' }, claveDos).expect(409); // IDEMPOTENCY_KEY_REUSED

  // RES-03 — dejar de compartir
  await yo.post('/api/v1/me/summary-sharing/withdrawal').send({ expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await yo.post('/api/v1/me/summary-sharing/withdrawal').send({ expectedVersion: 'v3', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/me/summary-sharing/withdrawal').send({ expectedVersion: 'v3' }).expect(200);

  // Sin el A3 vigente: 403 en lo propio (retirar y bajar no lo exigen).
  await conSesion(app, c.ase.token).post(`/api/v1/me/health-data-consents/${await a3Vigente(app, c.ase.token)}/revoke`).send({}).expect(200);
  await yo.get('/api/v1/me/summary-sharing').expect(403);
  await yo.get('/api/v1/me/summary-sharing/access-requests').expect(403);
  await compartir({ expectedVersion: 'v4' }).expect(403); // ampliar, después de retirar
});

it('TEST-CT (WP-EDITORES-PROFESIONAL): FZA-01 a 03, HAB-06 a 08, HAN-06 a 08 y PLN-01, con éxitos y errores declarados (DL-167 y DL-171)', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const sinClave = (token: string, ruta: string) => request(servidor).post(ruta).set('Authorization', `Bearer ${token}`);
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  // FZA-01 a 03 (ED-72): la serie observada.
  const e = await circuitoDeEntrenamiento(app, 'ct-fuerza');
  const pe = conSesion(app, e.pro.token);
  const tercero = conSesion(app, (await prepararProfesional(app, 'ct-fuerza-tercero', ['ENTRENAMIENTO'])).token);
  const observadas = `/api/v1/advisees/${e.ase.id}/training/observed-sets`;
  const serie = { exerciseId: 'b5a3ddca-2d35-5d67-833b-cedfe0f6b1d7', localDate: hoy, timeZone: 'America/Argentina/Buenos_Aires', load: { value: 85, unit: 'kg' }, completedRepetitions: 5, rir: 1 };
  const clave = claveDeIdempotencia();
  const creada = await pe.post(observadas, clave).send(serie).expect(201);
  await pe.post(observadas, clave).send({ ...serie, rir: 2 }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pe.post(observadas).send({ ...serie, rir: 3 }).expect(422); // STRENGTH_OBSERVATION_NOT_ESTIMABLE
  await pe.post(observadas).send({ ...serie, localDate: '2999-01-01' }).expect(422); // VALIDATION_FAILED
  await pe.post(observadas).send({ ...serie, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await sinClave(e.pro.token, observadas).send(serie).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await request(servidor).post(observadas).send(serie).expect(401);
  await tercero.post(observadas).send(serie).expect(404);
  await pe.get(observadas).expect(200);
  await pe.get(`${observadas}?exerciseId=no`).expect(400);
  await tercero.get(observadas).expect(404);
  await request(servidor).get(observadas).expect(401);
  const sucesoras = (id: string) => `/api/v1/training/observed-sets/${id}/successors`;
  const id = creada.body.data.observationId as string;
  const corregir = { action: 'CORRECT', expectedVersion: 'v1', reason: 'Eran 4.', observation: { ...serie, completedRepetitions: 4, exerciseId: undefined } };
  await pe.post(sucesoras(id)).send({ ...corregir, expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await pe.post(sucesoras(id)).send({ ...corregir, observation: { ...corregir.observation, rir: null } }).expect(422);
  await pe.post(sucesoras(id)).send({ action: 'BORRAR', expectedVersion: 'v1', reason: 'x' }).expect(400);
  await sinClave(e.pro.token, sucesoras(id)).send(corregir).expect(400);
  await request(servidor).post(sucesoras(id)).send(corregir).expect(401);
  await pe.post(sucesoras(ajeno)).send(corregir).expect(404);
  const claveS = claveDeIdempotencia();
  const nueva = await pe.post(sucesoras(id), claveS).send(corregir).expect(201);
  await pe.post(sucesoras(id), claveS).send({ ...corregir, reason: 'Otro motivo' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pe.post(sucesoras(nueva.body.data.observation.observationId)).send({ action: 'VOID', expectedVersion: 'v2', reason: 'No era de esta persona.' }).expect(201);

  // HAB-06 a 08 (ED-13): la prescripción habitual.
  const fuerza = { sets: [{ repetitions: { value: 3 }, rir: 1 }], intensity: { criterion: 'RIR', target: { value: 1 } } };
  const prescripciones = '/api/v1/training/prescription-presets';
  const guardada = await pe.post(prescripciones).send({ name: 'Fuerza de contrato', prescription: fuerza }).expect(201);
  await pe.post(prescripciones).send({ name: 'fuerza de contrato', prescription: fuerza }).expect(409); // PRESET_NAME_TAKEN
  await pe.post(prescripciones).send({ name: 'Otra', prescription: fuerza, replaces: ajeno, expectedVersion: 'v1' }).expect(404);
  await pe.post(prescripciones).send({ name: 'Fuerza de contrato', prescription: fuerza, replaces: guardada.body.data.presetId, expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await pe.post(prescripciones).send({ name: 'RPE', prescription: { ...fuerza, intensity: { criterion: 'RPE', target: { value: 8 } } } }).expect(422);
  await pe.post(prescripciones).send({ name: 'Con carga', prescription: { ...fuerza, sets: [{ repetitions: { value: 3 }, suggestedLoad: { value: 100, unit: 'kg' } }] } }).expect(400);
  await sinClave(e.pro.token, prescripciones).send({ name: 'Sin clave', prescription: fuerza }).expect(400);
  await request(servidor).post(prescripciones).send({ name: 'x', prescription: fuerza }).expect(401);
  await conSesion(app, e.ase.token).post(prescripciones).send({ name: 'x', prescription: fuerza }).expect(403);
  await pe.get(prescripciones).expect(200);
  await pe.get(`${prescripciones}?x=1`).expect(400);
  await request(servidor).get(prescripciones).expect(401);
  await conSesion(app, e.ase.token).get(prescripciones).expect(403);
  const unaPrescripcion = `${prescripciones}/${guardada.body.data.presetId}`;
  await pe.patch(unaPrescripcion).send({ expectedVersion: 'v9', name: 'Otro' }).expect(409);
  await pe.patch(unaPrescripcion).send({ expectedVersion: 'v1' }).expect(400);
  await pe.patch(`${prescripciones}/${ajeno}`).send({ expectedVersion: 'v1', name: 'Otro' }).expect(404);
  await request(servidor).patch(unaPrescripcion).send({ expectedVersion: 'v1', name: 'Otro' }).expect(401);
  await conSesion(app, e.ase.token).patch(unaPrescripcion).send({ expectedVersion: 'v1', name: 'Otro' }).expect(403);
  await pe.patch(unaPrescripcion).send({ expectedVersion: 'v1', state: 'REMOVED' }).expect(200);

  // HAN-06 a 08 (ED-13): el reparto habitual, en gramos por día.
  const n = await circuitoListoParaPlanificar(app, 'ct-repartos');
  const pn = conSesion(app, n.pro.token);
  const reparto = { protein: { value: 140, unit: 'g/day' }, carbohydrate: { value: 250, unit: 'g/day' }, fat: { value: 70, unit: 'g/day' } };
  const repartos = '/api/v1/nutrition/macro-presets';
  const guardado = await pn.post(repartos).send({ name: 'Reparto de contrato', distribution: reparto }).expect(201);
  await pn.post(repartos).send({ name: 'reparto de contrato', distribution: reparto }).expect(409);
  await pn.post(repartos).send({ name: 'Otro', distribution: reparto, replaces: ajeno, expectedVersion: 'v1' }).expect(404);
  await pn.post(repartos).send({ name: 'Reparto de contrato', distribution: reparto, replaces: guardado.body.data.presetId, expectedVersion: 'v9' }).expect(409);
  await pn.post(repartos).send({ name: 'En proporción', distribution: { ...reparto, fat: { value: 30, unit: 'energy_share' } } }).expect(400);
  await sinClave(n.pro.token, repartos).send({ name: 'Sin clave', distribution: reparto }).expect(400);
  await request(servidor).post(repartos).send({ name: 'x', distribution: reparto }).expect(401);
  await conSesion(app, n.ase.token).post(repartos).send({ name: 'x', distribution: reparto }).expect(403);
  await pn.get(repartos).expect(200);
  await pn.get(`${repartos}?x=1`).expect(400);
  await request(servidor).get(repartos).expect(401);
  await conSesion(app, n.ase.token).get(repartos).expect(403);
  const unReparto = `${repartos}/${guardado.body.data.presetId}`;
  await pn.patch(unReparto).send({ expectedVersion: 'v9', name: 'Otro' }).expect(409);
  await pn.patch(unReparto).send({ expectedVersion: 'v1' }).expect(400);
  await pn.patch(`${repartos}/${ajeno}`).send({ expectedVersion: 'v1', name: 'Otro' }).expect(404);
  await request(servidor).patch(unReparto).send({ expectedVersion: 'v1', name: 'Otro' }).expect(401);
  await conSesion(app, n.ase.token).patch(unReparto).send({ expectedVersion: 'v1', name: 'Otro' }).expect(403);
  await pn.patch(unReparto).send({ expectedVersion: 'v1', state: 'REMOVED' }).expect(200);

  // PLN-01: los totales del plan, del profesional del plan.
  const b = await crearBorrador(app, n);
  const totales = (planId: string) => `/api/v1/nutrition/plans/${planId}/option-estimates`;
  await pn.get(totales(b.planId)).expect(200);
  await pn.get(`${totales(b.planId)}?x=1`).expect(400);
  await pn.get(totales(ajeno)).expect(404);
  await conSesion(app, n.ase.token).get(totales(b.planId)).expect(404);
  await request(servidor).get(totales(b.planId)).expect(401);

  // PLN-02 y 03: los rangos de macronutrientes, con el peso a mano (este profesional no tiene Antropometría).
  const rangos = (planId: string) => `/api/v1/nutrition/plans/${planId}/ranges`;
  const dayTypeId = (b.body.dayTypes as { dayTypeId: string }[])[0]!.dayTypeId;
  const conRangos = { expectedRevision: 0, bodyWeight: { source: 'MANUAL', valueKg: 70, measuredOn: hoy }, dayTypes: [{ dayTypeId, day: { protein: { unit: 'g_per_kg', min: 1.6, max: 2 } }, meals: [] }] };
  await pn.get(rangos(b.planId)).expect(200);
  await pn.get(`${rangos(b.planId)}?x=1`).expect(400);
  await pn.get(rangos(ajeno)).expect(404);
  await conSesion(app, n.ase.token).get(rangos(b.planId)).expect(404);
  await request(servidor).get(rangos(b.planId)).expect(401);
  await pn.put(rangos(b.planId)).send(conRangos).expect(200);
  await pn.put(rangos(b.planId)).send(conRangos).expect(409);
  await pn.put(rangos(b.planId)).send({ ...conRangos, expectedRevision: 1, bodyWeight: { source: 'RECORDED', measurementId: ajeno } }).expect(422);
  await pn.put(rangos(b.planId)).send({ ...conRangos, extra: 1 }).expect(400);
  await pn.put(rangos(ajeno)).send(conRangos).expect(404);
  await request(servidor).put(rangos(b.planId)).send(conRangos).expect(401);
});

it('TEST-CT (WP-PULIDO-GRANDES, DL-173): la nota para tu profe (TRN-25, LISTA y PROPIA) y las notas propias del profesional (NPP-01 a 03)', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  // PG-15: una sesión registrada por la persona.
  const c = await circuitoConPlanDeEntrenamientoActivo(app, 'contrato-notas');
  const ase = conSesion(app, c.ase.token);
  const pro = conSesion(app, c.pro.token);
  const hoy = (await ase.get('/api/v1/me/training/today').expect(200)).body.data;
  const borrador = (await ase.put(`/api/v1/training/occurrences/${hoy.occurrences[0].occurrenceId}/execution-draft`).send({}).expect(201)).body.data;
  const serie = { setIndex: 1, load: { value: 60, unit: 'kg' }, completedRepetitions: 8, rir: 2, perceivedExertion: null };
  const guardado = (
    await ase
      .patch(`/api/v1/training/execution-drafts/${borrador.draftId}`)
      .send({ expectedVersion: borrador.version, changes: { granularity: 'SET', exercises: [{ prescriptionId: 'rx-banca', performedExerciseVersionId: CATALOGO_DE_EJERCICIOS.pressDeBanca, sets: [serie] }], sessionCondition: 'COMPLETED' } })
      .expect(200)
  ).body.data;
  const executionId = (await ase.post(`/api/v1/training/execution-drafts/${borrador.draftId}/confirm`).send({ expectedVersion: guardado.version }).expect(201)).body.data.executionId as string;
  // TRN-25
  const notas = `/api/v1/training/executions/${executionId}/notes`;
  const clave = claveDeIdempotencia();
  await ase.post(notas, clave).send({ text: 'Algo me molestó.' }).expect(201);
  await ase.post(notas, clave).send({ text: 'Otra cosa' }).expect(409);
  await ase.post(notas).send({ text: 'x'.repeat(281) }).expect(400);
  await ase.post(notas).send({ text: 'ok', extra: 1 }).expect(400);
  await pro.post(notas).send({ text: 'Por ella' }).expect(404);
  await ase.post(`/api/v1/training/executions/${ajeno}/notes`).send({ text: 'Nada' }).expect(404);
  await request(servidor).post(notas).set('Idempotency-Key', claveDeIdempotencia()).send({ text: 'Sin sesión' }).expect(401);
  for (let i = 0; i < 19; i++) await ase.post(notas).send({ text: `Nota ${i}` }).expect(201);
  await ase.post(notas).send({ text: 'La 21' }).expect(422);
  // TRN-25-PROPIA
  await ase.get(`/api/v1/me/training/executions/${executionId}/notes`).expect(200);
  await ase.get(`/api/v1/me/training/executions/${executionId}/notes?x=1`).expect(400);
  await ase.get(`/api/v1/me/training/executions/${ajeno}/notes`).expect(404);
  await request(servidor).get(`/api/v1/me/training/executions/${executionId}/notes`).expect(401);
  // TRN-25-LISTA
  const delPeriodo = `/api/v1/advisees/${c.ase.id}/training/execution-notes`;
  await pro.get(`${delPeriodo}?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(200);
  await pro.get(delPeriodo).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/training/execution-notes?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(404);
  await request(servidor).get(`${delPeriodo}?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(401);
  // PG-16: NPP-01
  const propias = `/api/v1/advisees/${c.ase.id}/professional-notes`;
  const claveDeLaNota = claveDeIdempotencia();
  const nota = (await pro.post(propias, claveDeLaNota).send({ text: 'Le molesta la rodilla' }).expect(201)).body.data;
  await pro.post(propias, claveDeLaNota).send({ text: 'Otra' }).expect(409);
  await pro.post(propias).send({ text: 'x'.repeat(1001) }).expect(400);
  await pro.post(propias).send({ text: 'x', anchor: { type: 'EXERCISE', exerciseId: ajeno } }).expect(422);
  await pro.post(`/api/v1/advisees/${ajeno}/professional-notes`).send({ text: 'x' }).expect(404);
  await request(servidor).post(propias).set('Idempotency-Key', claveDeIdempotencia()).send({ text: 'x' }).expect(401);
  // NPP-02
  await pro.get(propias).expect(200);
  await pro.get(`${propias}?x=1`).expect(400);
  await ase.get(propias).expect(404);
  await request(servidor).get(propias).expect(401);
  // NPP-03
  const archivo = `/api/v1/professional-notes/${nota.noteId}/archive`;
  const claveDelArchivo = claveDeIdempotencia();
  await pro.post(archivo, claveDelArchivo).send({}).expect(200);
  await pro.post(archivo, claveDelArchivo).send({ extra: 1 }).expect(400);
  await pro.post(archivo).send({}).expect(200);
  await ase.post(archivo).send({}).expect(404);
  await pro.post(`/api/v1/professional-notes/${ajeno}/archive`).send({}).expect(404);
  await request(servidor).post(archivo).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
});

it('TEST-CT (WP-CONTEXTO-DE-LA-PERSONA, DL-179): CTX-01 y CTX-02 — el contexto de la persona, con éxitos y errores declarados', async () => {
  const c = await circuitoV2(app, prisma, 'ct-ctx', 'NUTRICION');
  await fri(app, c.ase.token).responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(201);
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  const servidor = app.getHttpServer();
  // CTX-01
  const respuestas = `/api/v1/advisees/${c.ase.id}/person-context/answers`;
  await pro.get(respuestas).expect(200);
  await pro.get(`${respuestas}?x=1`).expect(400);
  await ase.get(respuestas).expect(404);
  await pro.get(`/api/v1/advisees/${ajeno}/person-context/answers`).expect(404);
  await request(servidor).get(respuestas).expect(401);
  // CTX-02: quien lleva Antropometría (200); quien no la lleva y no la recibe compartida (404).
  const ant = await circuitoAntropometrico(app, prisma, 'ct-ctx-cuerpo');
  const cuerpo = `/api/v1/advisees/${ant.ase.id}/person-context/body`;
  await conSesion(app, ant.pro.token).get(cuerpo).expect(200);
  await conSesion(app, ant.pro.token).get(`${cuerpo}?x=1`).expect(400);
  await pro.get(`/api/v1/advisees/${c.ase.id}/person-context/body`).expect(404);
  await request(servidor).get(cuerpo).expect(401);
});

it('TEST-CT (WP-EVALUACION-Y-FORMULARIOS, DL-185): EVF-01 a 04 — los formularios vinculados a la evaluación, con éxitos y errores declarados', async () => {
  const c = await circuitoV2(app, prisma, 'ct-evf', 'NUTRICION');
  const formResponseId = (await fri(app, c.ase.token).responder(c.formRequestId, { answers: RESPUESTAS_V2, fromProposal: null }).expect(201)).body.data.formResponseId as string;
  const pro = conSesion(app, c.pro.token);
  const ase = conSesion(app, c.ase.token);
  const ajeno = randomUUID();
  const servidor = app.getHttpServer();
  const evaluationId = (await pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/evaluations`).send(cuerpoDeEvaluacion()).expect(201)).body.data.evaluationId as string;
  const vinculados = `/api/v1/nutrition/evaluations/${evaluationId}/linked-forms`;
  // EVF-02
  const clave = claveDeIdempotencia();
  const links = [{ formResponseId, expectedVersion: 'v1' }];
  const linkId = (await pro.post(vinculados, clave).send({ links }).expect(201)).body.data.links[0].linkId as string;
  await pro.post(vinculados, clave).send({ links: [{ formResponseId: ajeno, expectedVersion: 'v1' }] }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(vinculados).send({ links }).expect(200); // ya vinculado en esa versión
  await pro.post(vinculados).send({ links: [{ formResponseId, expectedVersion: 'v9' }] }).expect(409); // VERSION_CONFLICT
  await pro.post(vinculados).send({ links: [{ formResponseId: ajeno, expectedVersion: 'v1' }] }).expect(422); // NUTRITION_EVALUATION_INVALID
  await pro.post(vinculados).send({ links, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pro.post(vinculados).send({ links: [] }).expect(400); // INVALID_REQUEST
  await ase.post(vinculados).send({ links }).expect(404);
  await request(servidor).post(vinculados).set('Idempotency-Key', claveDeIdempotencia()).send({ links }).expect(401);
  // TRN: el 422 de Entrenamiento.
  const t = await circuitoV2(app, prisma, 'ct-evf-trn', 'ENTRENAMIENTO');
  const evaluacionDeEntrenamiento = (await conSesion(app, t.pro.token).post(`/api/v1/advisees/${t.ase.id}/training/evaluations`).send(cuerpoDeEvaluacionDeEntrenamiento()).expect(201)).body.data.evaluationId as string;
  await conSesion(app, t.pro.token).post(`/api/v1/training/evaluations/${evaluacionDeEntrenamiento}/linked-forms`).send({ links: [{ formResponseId: ajeno, expectedVersion: 'v1' }] }).expect(422); // TRAINING_EVALUATION_INVALID
  // EVF-01
  await pro.get(vinculados).expect(200);
  await pro.get(`${vinculados}?x=1`).expect(400);
  await ase.get(vinculados).expect(404);
  await pro.get(`/api/v1/nutrition/evaluations/${ajeno}/linked-forms`).expect(404);
  await request(servidor).get(vinculados).expect(401);
  // EVF-04
  await pro.get(`${vinculados}/${linkId}`).expect(200);
  await pro.get(`${vinculados}/${linkId}?x=1`).expect(400);
  await pro.get(`${vinculados}/${ajeno}`).expect(404);
  await request(servidor).get(`${vinculados}/${linkId}`).expect(401);
  // EVF-03
  const quitar = `${vinculados}/${linkId}/removal`;
  const claveDeQuitar = claveDeIdempotencia();
  await pro.post(quitar, claveDeQuitar).send({}).expect(200);
  await pro.post(quitar, claveDeQuitar).send({ extra: 1 }).expect(400);
  await pro.post(quitar).send({}).expect(200);
  await ase.post(quitar).send({}).expect(404);
  await pro.post(`${vinculados}/${ajeno}/removal`).send({}).expect(404);
  await request(servidor).post(quitar).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
});

it('TEST-CT (WP-HISTORIA-ANTERIOR, DL-175): HIA-01 a 04 — la historia anterior de un área, para el profesional nuevo, con éxitos y errores declarados', async () => {
  const c = await circuitoConPlanActivo(app, 'ct-hia');
  await finalizar(app, c.ase.token, c.vinculoId, await versionDeVinculo(app, c.ase.token, c.vinculoId)).expect(200);
  const nuevo = await prepararProfesional(app, 'ct-hia-nuevo', ['NUTRICION']);
  const ajeno = await prepararProfesional(app, 'ct-hia-ajeno', ['NUTRICION']);
  const { vinculoId } = await vinculoCompleto(app, nuevo, c.ase, 'NUTRICION');
  const yo = conSesion(app, c.ase.token);
  const delNuevo = conSesion(app, nuevo.token);
  const servidor = app.getHttpServer();
  const LEER = `/api/v1/advisees/${c.ase.id}/previous-history/NUTRICION`;
  const AUTORIZAR = `/api/v1/me/previous-history/${vinculoId}`;
  const RETIRAR = `${AUTORIZAR}/withdrawal`;

  // HIA-01 — lo que decidí
  const texto = (await yo.get('/api/v1/me/previous-history').expect(200)).body.data.text.id as string;
  await yo.get('/api/v1/me/previous-history?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get('/api/v1/me/previous-history').expect(401);

  // HIA-04 sin la autorización de la persona: el 404 de lo inexistente
  await delNuevo.get(LEER).expect(404);

  // HIA-02 — autorizar
  const clave = claveDeIdempotencia();
  await yo.put(AUTORIZAR, clave).send({ expectedVersion: null, textVersionId: texto }).expect(200);
  await yo.put(AUTORIZAR, clave).send({ expectedVersion: null, textVersionId: texto }).expect(200); // replay
  await yo.put(AUTORIZAR, clave).send({ expectedVersion: 'v1', textVersionId: texto }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.put(AUTORIZAR).send({ expectedVersion: null, textVersionId: texto }).expect(409); // VERSION_CONFLICT
  await yo.put(AUTORIZAR).send({ expectedVersion: 'v1', textVersionId: 'otro-texto' }).expect(409); // CONSENT_VERSION_STALE
  await yo.put(AUTORIZAR).send({ expectedVersion: 'v1', textVersionId: texto, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.put(AUTORIZAR).send({ expectedVersion: 'v1' }).expect(400); // INVALID_REQUEST
  await yo.put(`/api/v1/me/previous-history/${c.vinculoId}`).send({ expectedVersion: null, textVersionId: texto }).expect(404); // terminado
  await request(servidor).put(AUTORIZAR).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: null, textVersionId: texto }).expect(401);

  // HIA-04 — la historia anterior, para el profesional
  await delNuevo.get(LEER).expect(200);
  await delNuevo.get(`${LEER}?periodStart=2026-01-01`).expect(400); // INVALID_REQUEST
  await delNuevo.get(`${LEER}?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, ajeno.token).get(LEER).expect(404);
  await request(servidor).get(LEER).expect(401);

  // HIA-03 — retirar
  const claveDelRetiro = claveDeIdempotencia();
  await yo.post(RETIRAR, claveDelRetiro).send({ expectedVersion: 'v1' }).expect(200);
  await yo.post(RETIRAR, claveDelRetiro).send({ expectedVersion: 'v1' }).expect(200); // replay
  await yo.post(RETIRAR, claveDelRetiro).send({ expectedVersion: 'v2' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.post(RETIRAR).send({ expectedVersion: 'v2' }).expect(409); // VERSION_CONFLICT: ya está retirada
  await yo.post(RETIRAR).send({ expectedVersion: null }).expect(400); // INVALID_REQUEST
  await yo.post(RETIRAR).send({ expectedVersion: 'v2', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post(`/api/v1/me/previous-history/${randomUUID()}/withdrawal`).send({ expectedVersion: 'v1' }).expect(404);
  await request(servidor).post(RETIRAR).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: 'v2' }).expect(401);

  // HIA-02 sin el A3: 403
  await yo.post(`/api/v1/me/health-data-consents/${await a3Vigente(app, c.ase.token)}/revoke`).send({}).expect(200);
  await yo.put(AUTORIZAR).send({ expectedVersion: 'v2', textVersionId: texto }).expect(403); // ACTION_FORBIDDEN
});

it('TEST-CT (WP-COMPARTIR, DL-176): CMP-01 a 03 — la pantalla única de consentimiento, con éxitos y errores declarados', async () => {
  const ase = await prepararAsesorado(app, 'ct-cmp');
  const otra = await prepararAsesorado(app, 'ct-cmp-otra');
  const ruiz = await prepararProfesional(app, 'ct-cmp-ruiz', ['ENTRENAMIENTO']);
  const paz = await prepararProfesional(app, 'ct-cmp-paz', ['NUTRICION']);
  const ajeno = await prepararProfesional(app, 'ct-cmp-ajeno', ['NUTRICION']);
  await vinculoCompleto(app, ruiz, ase, 'ENTRENAMIENTO');
  const { vinculoId } = await vinculoCompleto(app, paz, ase, 'NUTRICION', { b2: false });
  const deOtra = await vinculoCompleto(app, ajeno, otra, 'NUTRICION', { b2: false });
  const yo = conSesion(app, ase.token);
  const servidor = app.getHttpServer();
  const PROPUESTA = '/api/v1/me/sharing-proposal';
  const ELEGIR = '/api/v1/me/sharing-choices';
  const RETIRAR = '/api/v1/me/sharing-choices/withdrawal';

  // CMP-01 — lo que puedo compartir
  const p = (await yo.get(`${PROPUESTA}?relationshipId=${vinculoId}`).expect(200)).body.data as { version: string; items: { key: string; kind: string; textId: string; offered: boolean }[] };
  await yo.get(PROPUESTA).expect(200);
  await yo.get(`${PROPUESTA}?x=1`).expect(400); // INVALID_REQUEST
  await yo.get(`${PROPUESTA}?relationshipId=${deOtra.vinculoId}`).expect(404); // ajeno
  await yo.get(`${PROPUESTA}?relationshipId=${randomUUID()}`).expect(404); // inexistente
  await request(servidor).get(PROPUESTA).expect(401);

  // CMP-02 — un toque
  const resumen = p.items.find((i) => i.kind === 'SUMMARY')!;
  const area = p.items.find((i) => i.kind === 'AREA_CONSENT')!;
  const a3 = p.items.find((i) => i.kind === 'HEALTH_DATA')!;
  const cuerpo = (choices: string[], extra: Record<string, unknown> = {}) => ({ relationshipId: vinculoId, expectedVersion: p.version, acceptedTextIds: [...new Set(p.items.filter((i) => choices.includes(i.key)).map((i) => i.textId))], choices, ...extra });
  await yo.post(ELEGIR).send(cuerpo([resumen.key])).expect(403); // ACTION_FORBIDDEN: sin el A3
  await yo.post(ELEGIR).send(cuerpo([`HABITS:${ajeno.id}`])).expect(422); // SHARING_CHOICE_NOT_AVAILABLE
  await yo.post(ELEGIR).send({ ...cuerpo([a3.key, resumen.key]), acceptedTextIds: [a3.textId] }).expect(422); // SHARING_TEXT_REQUIRED
  await yo.post(ELEGIR).send({ ...cuerpo([a3.key]), acceptedTextIds: ['otro-texto'] }).expect(409); // CONSENT_VERSION_STALE
  await yo.post(ELEGIR).send({ ...cuerpo([a3.key]), expectedVersion: 'p0' }).expect(409); // VERSION_CONFLICT
  await yo.post(ELEGIR).send(cuerpo([a3.key], { extra: 1 })).expect(400); // UNKNOWN_FIELD
  await yo.post(ELEGIR).send(cuerpo([])).expect(400); // INVALID_REQUEST
  await yo.post(ELEGIR).send({ ...cuerpo([a3.key]), relationshipId: deOtra.vinculoId }).expect(404); // ajeno
  const clave = claveDeIdempotencia();
  const todo = cuerpo([a3.key, area.key, resumen.key]);
  await yo.post(ELEGIR, clave).send(todo).expect(200);
  await yo.post(ELEGIR, clave).send(todo).expect(200); // replay
  await yo.post(ELEGIR, clave).send(cuerpo([a3.key])).expect(409); // IDEMPOTENCY_KEY_REUSED
  await request(servidor).post(ELEGIR).set('Idempotency-Key', claveDeIdempotencia()).send(todo).expect(401);

  // CMP-03 — dejar de compartir una cosa
  const claveDelRetiro = claveDeIdempotencia();
  await yo.post(RETIRAR, claveDelRetiro).send({ key: resumen.key }).expect(200);
  await yo.post(RETIRAR, claveDelRetiro).send({ key: resumen.key }).expect(200); // replay
  await yo.post(RETIRAR, claveDelRetiro).send({ key: `HABITS:${ruiz.id}` }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.post(RETIRAR).send({ key: resumen.key }).expect(200); // ya no se compartía: withdrawn false
  await yo.post(RETIRAR).send({ key: 'HEALTH_DATA' }).expect(400); // INVALID_REQUEST: el A3 se retira en Privacidad
  await yo.post(RETIRAR).send({ key: resumen.key, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post(RETIRAR).send({ key: `HABITS:${ajeno.id}` }).expect(404); // un profesional que nunca la acompañó
  await request(servidor).post(RETIRAR).set('Idempotency-Key', claveDeIdempotencia()).send({ key: resumen.key }).expect(401);
});

it('TEST-CT (DL-180): ALI-01 a 09 — los alimentos cargados a mano y su revisión por Administración, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const pro = await prepararProfesional(app, `ct-ali-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  const otro = await prepararProfesional(app, `ct-ali-otro-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  const persona = await prepararAsesorado(app, 'ct-ali');
  const yo = conSesion(app, pro.token);
  const composicion = { referenceAmount: '100g', energyKcal: 380, proteinG: 75, carbohydrateG: 8, fatG: 5 };
  const cargar = async (nombre: string) => (await yo.post('/api/v1/nutrition/catalog-items').send({ name: nombre, itemType: 'FOOD', composition: composicion, group: 'DAIRY' }).expect(201)).body.data as { catalogItemId: string; versionId: string };
  const uno = await cargar('Proteína en polvo del contrato');
  const dos = await cargar('Galleta del contrato');
  // ALI-01.
  await yo.get('/api/v1/nutrition/catalog-items/mine').expect(200);
  await yo.get('/api/v1/nutrition/catalog-items/mine?x=1').expect(400); // INVALID_REQUEST
  await yo.get('/api/v1/nutrition/catalog-items/mine?cursor=no-es-un-cursor').expect(400); // INVALID_CURSOR
  await conSesion(app, persona.token).get('/api/v1/nutrition/catalog-items/mine').expect(403); // ACTION_FORBIDDEN
  await request(servidor).get('/api/v1/nutrition/catalog-items/mine').expect(401); // AUTHENTICATION_REQUIRED
  // ALI-02.
  const corregir = (token: string, id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) =>
    request(servidor).patch(`/api/v1/nutrition/catalog-items/${id}`).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', clave).send(cuerpo);
  const correccion = { expectedVersion: 'v1', name: 'Proteína en polvo del contrato', composition: { ...composicion, energyKcal: 120 } };
  const clave = claveDeIdempotencia();
  await corregir(pro.token, uno.catalogItemId, correccion, clave).expect(200);
  await corregir(pro.token, uno.catalogItemId, { ...correccion, name: 'Otro' }, clave).expect(409); // IDEMPOTENCY_KEY_REUSED
  await corregir(pro.token, uno.catalogItemId, correccion).expect(409); // VERSION_CONFLICT
  await corregir(pro.token, uno.catalogItemId, { ...correccion, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).patch(`/api/v1/nutrition/catalog-items/${uno.catalogItemId}`).set('Authorization', `Bearer ${pro.token}`).send(correccion).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await corregir(otro.token, uno.catalogItemId, correccion).expect(404); // RESOURCE_NOT_FOUND: ajeno
  await corregir(persona.token, uno.catalogItemId, correccion).expect(403); // ACTION_FORBIDDEN
  // ALI-03.
  const retirar = (token: string, id: string, cuerpo: Record<string, unknown>) => conSesion(app, token).post(`/api/v1/nutrition/catalog-items/${id}/retirement`).send(cuerpo);
  await retirar(pro.token, dos.catalogItemId, { expectedVersion: 'v1', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await retirar(pro.token, dos.catalogItemId, { expectedVersion: 'v9' }).expect(409); // VERSION_CONFLICT
  await retirar(otro.token, dos.catalogItemId, { expectedVersion: 'v1' }).expect(404); // RESOURCE_NOT_FOUND
  await retirar(persona.token, dos.catalogItemId, { expectedVersion: 'v1' }).expect(403); // ACTION_FORBIDDEN
  await retirar(pro.token, dos.catalogItemId, { expectedVersion: 'v1' }).expect(200);
  await corregir(pro.token, dos.catalogItemId, { ...correccion, expectedVersion: 'v2', name: 'Galleta del contrato' }).expect(422); // INVALID_STATE_TRANSITION: retirado
  // ALI-04.
  const consultar = (token: string, cuerpo: Record<string, unknown>) => request(servidor).post('/api/v1/nutrition/catalog-items/lookup').set('Authorization', `Bearer ${token}`).send(cuerpo);
  await consultar(pro.token, { catalogItemIds: [uno.catalogItemId, dos.catalogItemId] }).expect(200);
  await consultar(pro.token, { catalogItemIds: [uno.catalogItemId], extra: 1 }).expect(400); // UNKNOWN_FIELD
  await consultar(persona.token, { catalogItemIds: [uno.catalogItemId] }).expect(403); // ACTION_FORBIDDEN
  // ALI-05 a 07.
  const a = await administradorListo(app, prisma, `ct-ali-${randomUUID().slice(0, 6)}`);
  await adm(app, a.token).post('/admin/foods/query').send({ q: 'contrato' }).expect(200);
  await adm(app, a.token).post('/admin/foods/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/foods/query').send({ cursor: '###' }).expect(400); // INVALID_CURSOR
  await adm(app, pro.token).post('/admin/foods/query').send({}).expect(403); // ACTION_FORBIDDEN
  const verificados = (await adm(app, a.token).post('/admin/foods/verified/query').send({ q: 'arroz blanco de grano largo cocido' }).expect(200)).body.data as { catalogItemId: string }[];
  await adm(app, a.token).post('/admin/foods/verified/query').send({ q: 'arroz', extra: 1 }).expect(400); // UNKNOWN_FIELD
  const decidir = (id: string, cuerpo: Record<string, unknown>) => adm(app, a.token).post(`/admin/foods/${id}/decisions`).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo);
  await decidir(uno.catalogItemId, { expectedVersion: 'v2', decision: 'CERTIFY' }).expect(422); // VALIDATION_FAILED: sin fuente
  await decidir(uno.catalogItemId, { expectedVersion: 'v2', decision: 'CLEAR' }).expect(422); // INVALID_STATE_TRANSITION: nada decidido
  await decidir(uno.catalogItemId, { expectedVersion: 'v1', decision: 'CERTIFY', source: 'Rótulo' }).expect(409); // VERSION_CONFLICT
  await decidir(randomUUID(), { expectedVersion: 'v1', decision: 'CERTIFY', source: 'Rótulo' }).expect(404); // RESOURCE_NOT_FOUND
  await decidir(uno.catalogItemId, { expectedVersion: 'v2', decision: 'CERTIFY', source: 'Rótulo', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await decidir(uno.catalogItemId, { expectedVersion: 'v2', decision: 'EQUIVALENT', equivalentCatalogItemId: verificados[0]!.catalogItemId }).expect(200);
  // ALI-08 y 09 (segundo tramo): los parecidos y sumar al canon.
  await adm(app, a.token).post('/admin/foods/similar/query').send({ q: 'contrato' }).expect(200);
  await adm(app, a.token).post('/admin/foods/similar/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/foods/similar/query').send({ minProfessionals: 0 }).expect(400); // INVALID_REQUEST
  await adm(app, pro.token).post('/admin/foods/similar/query').send({}).expect(403); // ACTION_FORBIDDEN
  const canon = { name: 'Galleta verificada del contrato', composition: composicion, source: 'Rótulo sintético del contrato' };
  const claveDeCanon = claveDeIdempotencia();
  await adm(app, a.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeCanon).send(canon).expect(201);
  await adm(app, a.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeCanon).send({ ...canon, name: 'Otra' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await adm(app, a.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send({ ...canon, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send({ ...canon, source: undefined }).expect(400); // INVALID_REQUEST: sin fuente
  await adm(app, a.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send({ ...canon, fromCatalogItemId: randomUUID() }).expect(422); // VALIDATION_FAILED
  await adm(app, pro.token).post('/admin/foods/canon').set('Idempotency-Key', claveDeIdempotencia()).send(canon).expect(403); // ACTION_FORBIDDEN
});

it('TEST-CT (pedido de Dirección del 2026-12-02, DL-215): ALI-10 a 14 — el catálogo de alimentos de BE en Administración, con éxitos y errores', async () => {
  const servidor = app.getHttpServer();
  const a = await administradorListo(app, prisma, `ct-aba-${randomUUID().slice(0, 6)}`);
  const admin = adm(app, a.token);
  const composicion = { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5 };
  // ALI-10
  await admin.post('/admin/food-catalog/query').send({ q: 'avena', state: 'ALL', limit: 5 }).expect(200);
  await admin.post('/admin/food-catalog/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await admin.post('/admin/food-catalog/query').send({ cursor: 'no-es-un-cursor' }).expect(400); // INVALID_CURSOR
  await request(servidor).post('/api/v1/admin/food-catalog/query').send({}).expect(401); // AUTHENTICATION_REQUIRED
  const sinSegundo = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, sinSegundo).post('/admin/food-catalog/query').send({}).expect(403); // MFA_REQUIRED
  // ALI-12
  const nombre = `Avena instantánea CT ${randomUUID().slice(0, 6)}`;
  const clave = claveDeIdempotencia();
  const alta = (await admin.post('/admin/food-catalog').set('Idempotency-Key', clave).send({ name: nombre, composition: composicion, source: 'Rótulo sintético' }).expect(201)).body.data as { catalogItemId: string; version: string };
  await admin.post('/admin/food-catalog').set('Idempotency-Key', clave).send({ name: `${nombre} bis`, composition: composicion, source: 'Rótulo sintético' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await admin.post('/admin/food-catalog').set('Idempotency-Key', claveDeIdempotencia()).send({ name: nombre, composition: composicion, source: 'Otra' }).expect(422); // VALIDATION_FAILED: nombre repetido
  await admin.post('/admin/food-catalog').set('Idempotency-Key', claveDeIdempotencia()).send({ name: nombre, composition: composicion }).expect(400); // INVALID_REQUEST: sin fuente
  await admin.post('/admin/food-catalog').set('Idempotency-Key', claveDeIdempotencia()).send({ name: `${nombre} x`, composition: composicion, source: 'R', extra: 1 }).expect(400); // UNKNOWN_FIELD
  // ALI-11
  await admin.get(`/admin/food-catalog/${alta.catalogItemId}`).expect(200);
  await admin.get(`/admin/food-catalog/${randomUUID()}`).expect(404);
  await admin.get(`/admin/food-catalog/${alta.catalogItemId}?x=1`).expect(400);
  // ALI-13
  const cambiar = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia(), id = alta.catalogItemId) => admin.post(`/admin/food-catalog/${id}/changes`).set('Idempotency-Key', k).send(cuerpo);
  const cambiado = (await cambiar({ expectedVersion: alta.version, name: `${nombre} fortificada`, group: 'GRAINS' }).expect(200)).body.data as { version: string };
  await cambiar({ expectedVersion: alta.version, name: `${nombre} otra` }).expect(409); // VERSION_CONFLICT
  await cambiar({ expectedVersion: cambiado.version, composition: { ...composicion, energyKcal: 390 } }).expect(422); // VALIDATION_FAILED: SOURCE_REQUIRED
  await cambiar({ expectedVersion: cambiado.version, name: 'X' }, claveDeIdempotencia(), randomUUID()).expect(404);
  await cambiar({ expectedVersion: cambiado.version, extra: 1 }).expect(400);
  // ALI-14
  const disponibilidad = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia()) => admin.post(`/admin/food-catalog/${alta.catalogItemId}/availability`).set('Idempotency-Key', k).send(cuerpo);
  const claveDeLaBaja = claveDeIdempotencia();
  const baja = (await disponibilidad({ expectedVersion: cambiado.version, decision: 'RETIRE', reason: 'Prueba del contrato' }, claveDeLaBaja).expect(200)).body.data as { version: string };
  await disponibilidad({ expectedVersion: cambiado.version, decision: 'REINSTATE' }, claveDeLaBaja).expect(409); // IDEMPOTENCY_KEY_REUSED
  await disponibilidad({ expectedVersion: cambiado.version, decision: 'REINSTATE' }).expect(409); // VERSION_CONFLICT
  await disponibilidad({ expectedVersion: baja.version, decision: 'RETIRE' }).expect(422); // INVALID_STATE_TRANSITION
  await cambiar({ expectedVersion: baja.version, name: `${nombre} dada de baja` }).expect(422); // INVALID_STATE_TRANSITION
  await disponibilidad({ expectedVersion: baja.version, decision: 'DELETE' }).expect(400);
  await disponibilidad({ expectedVersion: baja.version, decision: 'REINSTATE' }).expect(200);
});

it('TEST-CT (WP-OBJETIVO-Y-CALCULADOR, DL-186): OBC-01 a 03 — el objetivo con una toma de referencia y el calculador, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const n = await circuitoListoParaPlanificar(app, 'ct-objetivo-y-calculador');
  const pn = conSesion(app, n.pro.token);
  // OBC-01 (este profesional no tiene Antropometría: ninguna toma).
  const tomas = `/api/v1/advisees/${n.ase.id}/nutrition/objective-reference/measurements`;
  await pn.get(tomas).expect(200);
  await pn.get(`${tomas}?x=1`).expect(400); // INVALID_REQUEST
  await pn.get(`/api/v1/advisees/${ajeno}/nutrition/objective-reference/measurements`).expect(404);
  await request(servidor).get(tomas).expect(401);
  // OBC-02
  const conReferencia = `/api/v1/advisees/${n.ase.id}/nutrition/objectives/with-reference`;
  const cuerpo = {
    objective: cuerpoDeObjetivo(n.evaluationId, 1800),
    reference: { source: 'MANUAL', measuredOn: hoy, weightKg: 70, heightCm: 175, ageYears: 30, leanMassKg: null, leanMassNote: null },
    parameters: { sex: 'MALE', restingMethod: 'MIFFLIN_ST_JEOR', activity: { factor: 1.4, restDayFactor: null }, adjustment: null, macros: { base: 'BODY_WEIGHT', proteinPerKg: 1.6, fatPerKg: 0.8 } },
  };
  const clave = claveDeIdempotencia();
  const creado = await pn.post(conReferencia, clave).send(cuerpo).expect(201);
  await pn.post(conReferencia, clave).send({ ...cuerpo, parameters: null }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pn.post(conReferencia).send({ ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pn.post(conReferencia).send({ ...cuerpo, reference: { source: 'RECORDED', evaluationId: ajeno, leanMassCalculationId: null, additions: { heightCm: null, ageYears: null } } }).expect(422); // VALIDATION_FAILED
  await pn.post(conReferencia).send({ ...cuerpo, objective: cuerpoDeObjetivo(ajeno) }).expect(422); // EVALUATION_NOT_COMPATIBLE
  await pn.post(`/api/v1/advisees/${ajeno}/nutrition/objectives/with-reference`).send(cuerpo).expect(404);
  await request(servidor).post(conReferencia).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);
  // OBC-03
  const referencia = (versionId: string) => `/api/v1/nutrition/objective-versions/${versionId}/reference`;
  await pn.get(referencia(creado.body.data.objective.versionId as string)).expect(200);
  await pn.get(referencia(n.objectiveVersionId)).expect(200);
  await pn.get(`${referencia(n.objectiveVersionId)}?x=1`).expect(400);
  await pn.get(referencia(ajeno)).expect(404);
  await conSesion(app, n.ase.token).get(referencia(n.objectiveVersionId)).expect(404);
  await request(servidor).get(referencia(n.objectiveVersionId)).expect(401);
});

it('TEST-CT (WP-RECETARIO-E-IMAGENES, DL-191): RCT-01 a 05 y MED-03 con la variante, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const autora = await prepararProfesional(app, `ct-rct-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  const otra = await prepararProfesional(app, `ct-rct-otra-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  const persona = await prepararAsesorado(app, 'ct-rct');
  const yo = conSesion(app, autora.token);
  const ajeno = randomUUID();
  const receta = (await yo.post('/api/v1/nutrition/recipes').send({ ...cuerpoDeReceta(RECETAS[0]!, await alimentosUsda(app, autora)), name: 'Receta del contrato del recetario' }).expect(201)).body.data;
  const imagen = await subirImagen(app, autora, FOTOS[2]!);
  const conImagen = (await yo.put(`/api/v1/nutrition/recipes/${receta.recipeId}/image`).send({ mediaId: imagen.mediaId, expectedVersion: receta.version }).expect(200)).body.data;
  // MED-03 con la variante.
  await yo.get(`/api/v1/media/${imagen.mediaId}/access?variant=thumbnail`).expect(200);
  await yo.get(`/api/v1/media/${imagen.mediaId}/access?variant=large`).expect(200);
  await yo.get(`/api/v1/media/${imagen.mediaId}/access?variant=enorme`).expect(400); // INVALID_REQUEST
  // RCT-03.
  const cesion = { textVersion: CESION_DE_LA_FOTO.version, accepted: true };
  const proponer = (cuerpo: Record<string, unknown>, token = autora.token, clave = claveDeIdempotencia()) =>
    request(servidor).post(`/api/v1/nutrition/recipes/${receta.recipeId}/proposals`).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', clave).send(cuerpo);
  await proponer({ expectedVersion: conImagen.version, photoAssignment: null }).expect(422); // VALIDATION_FAILED: falta la cesión
  await proponer({ expectedVersion: receta.version, photoAssignment: cesion }).expect(409); // VERSION_CONFLICT
  await proponer({ expectedVersion: conImagen.version, photoAssignment: cesion, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await proponer({ expectedVersion: conImagen.version, photoAssignment: cesion }, otra.token).expect(404); // ajena
  await proponer({ expectedVersion: conImagen.version, photoAssignment: cesion }, persona.token).expect(403);
  const claveDePropuesta = claveDeIdempotencia();
  const propuesta = (await proponer({ expectedVersion: conImagen.version, photoAssignment: cesion }, autora.token, claveDePropuesta).expect(201)).body.data;
  await proponer({ expectedVersion: conImagen.version, photoAssignment: null }, autora.token, claveDePropuesta).expect(409); // IDEMPOTENCY_KEY_REUSED
  await proponer({ expectedVersion: conImagen.version, photoAssignment: cesion }).expect(422); // INVALID_STATE_TRANSITION: ya espera
  await request(servidor).post(`/api/v1/nutrition/recipes/${receta.recipeId}/proposals`).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401);
  // RCT-04.
  const a = await administradorListo(app, prisma, `ct-rct-${randomUUID().slice(0, 6)}`);
  await adm(app, a.token).post('/admin/recipe-proposals/query').send({ state: 'PENDING', limit: 5 }).expect(200);
  await adm(app, a.token).post('/admin/recipe-proposals/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/recipe-proposals/query').send({ cursor: '###' }).expect(400); // INVALID_CURSOR
  await adm(app, autora.token).post('/admin/recipe-proposals/query').send({}).expect(403); // ACTION_FORBIDDEN
  // RCT-05.
  const decidir = (id: string, cuerpo: Record<string, unknown>, clave = claveDeIdempotencia()) => adm(app, a.token).post(`/admin/recipe-proposals/${id}/decisions`).set('Idempotency-Key', clave).send(cuerpo);
  await decidir(propuesta.proposalId, { decision: 'ADD', reason: 'Sobra' }).expect(422); // VALIDATION_FAILED
  await decidir(propuesta.proposalId, { decision: 'ADD', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await decidir(ajeno, { decision: 'ADD' }).expect(404);
  const claveDeDecision = claveDeIdempotencia();
  const sumada = (await decidir(propuesta.proposalId, { decision: 'ADD' }, claveDeDecision).expect(200)).body.data;
  await decidir(propuesta.proposalId, { decision: 'REJECT' }, claveDeDecision).expect(409); // IDEMPOTENCY_KEY_REUSED
  await decidir(propuesta.proposalId, { decision: 'REJECT' }).expect(422); // INVALID_STATE_TRANSITION
  // RCT-01.
  const deOtra = conSesion(app, otra.token);
  await deOtra.get('/api/v1/nutrition/recipe-book?limit=5').expect(200);
  await deOtra.get(`/api/v1/nutrition/recipe-book?q=${encodeURIComponent('contrato del recetario')}`).expect(200);
  await deOtra.get('/api/v1/nutrition/recipe-book?orden=asc').expect(400); // INVALID_REQUEST
  await deOtra.get('/api/v1/nutrition/recipe-book?cursor=basura!').expect(400); // INVALID_CURSOR
  await conSesion(app, persona.token).get('/api/v1/nutrition/recipe-book').expect(403);
  await request(servidor).get('/api/v1/nutrition/recipe-book').expect(401);
  // RCT-02.
  const copiar = (id: string, cuerpo: Record<string, unknown>, token = otra.token, clave = claveDeIdempotencia()) =>
    request(servidor).post(`/api/v1/nutrition/recipe-book/${id}/copies`).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', clave).send(cuerpo);
  const claveDeCopia = claveDeIdempotencia();
  await copiar(sumada.recipeBookRecipeId as string, {}, otra.token, claveDeCopia).expect(201);
  await copiar(receta.recipeId as string, {}, otra.token, claveDeCopia).expect(409); // IDEMPOTENCY_KEY_REUSED: otra receta con la misma clave
  await copiar(sumada.recipeBookRecipeId as string, { extra: 1 }).expect(400); // UNKNOWN_FIELD
  await copiar(receta.recipeId as string, {}).expect(404); // una propia no es del recetario
  await copiar(sumada.recipeBookRecipeId as string, {}, persona.token).expect(403);
  await request(servidor).post(`/api/v1/nutrition/recipe-book/${sumada.recipeBookRecipeId}/copies`).set('Authorization', `Bearer ${otra.token}`).send({}).expect(400); // sin clave
});

it('TEST-CT (ABM del Recetario de BE, 2026-12-01): RCT-06 a 12, con éxitos y errores declarados', async () => {
  const pro = await prepararProfesional(app, `ct-abm-${randomUUID().slice(0, 6)}`, ['NUTRICION']);
  const a = await administradorListo(app, prisma, `ct-abm-${randomUUID().slice(0, 6)}`);
  const ajeno = randomUUID();
  const cuerpo = { ...cuerpoDeReceta(RECETAS[0]!, await alimentosUsda(app, pro)), name: `Receta del contrato del ABM ${randomUUID().slice(0, 6)}` };
  const escribir = (ruta: string, datos: Record<string, unknown>, clave = claveDeIdempotencia(), token = a.token) => adm(app, token).post(ruta).set('Idempotency-Key', clave).send(datos);
  // RCT-07.
  const claveDeAlta = claveDeIdempotencia();
  const creada = (await escribir('/admin/recipe-book', cuerpo, claveDeAlta).expect(201)).body.data;
  await escribir('/admin/recipe-book', { ...cuerpo, name: 'Otra' }, claveDeAlta).expect(409); // IDEMPOTENCY_KEY_REUSED
  await escribir('/admin/recipe-book', { ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await escribir('/admin/recipe-book', { ...cuerpo, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: ajeno }] }).expect(422); // CATALOG_REFERENCE_INVALID
  await adm(app, a.token).post('/admin/recipe-book').send(cuerpo).expect(400); // INVALID_REQUEST: sin clave
  await escribir('/admin/recipe-book', cuerpo, claveDeIdempotencia(), pro.token).expect(403); // ACTION_FORBIDDEN
  await adm(app).post('/admin/recipe-book').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);
  // RCT-12.
  await adm(app, a.token).post('/admin/recipe-book/calculations').send({ servings: cuerpo.servings, ingredients: cuerpo.ingredients }).expect(200);
  await adm(app, a.token).post('/admin/recipe-book/calculations').send({ servings: 1, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: ajeno }] }).expect(422); // CATALOG_REFERENCE_INVALID
  await adm(app, a.token).post('/admin/recipe-book/calculations').send({ servings: 1 }).expect(400); // INVALID_REQUEST
  // RCT-08.
  const claveDeVersion = claveDeIdempotencia();
  const v2 = (await escribir(`/admin/recipe-book/${creada.recipeId}/versions`, { ...cuerpo, description: 'Versión 2', expectedVersion: creada.version }, claveDeVersion).expect(200)).body.data;
  await escribir(`/admin/recipe-book/${creada.recipeId}/versions`, { ...cuerpo, description: 'Otra', expectedVersion: creada.version }, claveDeVersion).expect(409); // IDEMPOTENCY_KEY_REUSED
  await escribir(`/admin/recipe-book/${creada.recipeId}/versions`, { ...cuerpo, expectedVersion: creada.version }).expect(409); // VERSION_CONFLICT
  await escribir(`/admin/recipe-book/${ajeno}/versions`, { ...cuerpo, expectedVersion: 'v1' }).expect(404);
  await escribir(`/admin/recipe-book/${creada.recipeId}/versions`, { ...cuerpo, ingredients: [{ ...cuerpo.ingredients[0]!, catalogItemVersionId: ajeno }], expectedVersion: v2.version }).expect(422); // CATALOG_REFERENCE_INVALID
  await escribir(`/admin/recipe-book/${creada.recipeId}/versions`, { ...cuerpo }).expect(400); // INVALID_REQUEST: sin expectedVersion
  // RCT-11 y RCT-09.
  const foto = FOTOS[1]!;
  const claveDeIntencion = claveDeIdempotencia();
  const intencion = (await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: foto.length, provenance: 'AI_GENERATED', authorship: null }, claveDeIntencion).expect(201)).body.data;
  await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: foto.length + 1, provenance: 'AI_GENERATED', authorship: null }, claveDeIntencion).expect(409); // IDEMPOTENCY_KEY_REUSED
  await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/gif', byteSize: 10, provenance: 'AI_GENERATED', authorship: null }).expect(422); // FILE_TYPE_NOT_ALLOWED
  await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: 50 * 1024 * 1024, provenance: 'AI_GENERATED', authorship: null }).expect(422); // FILE_SIZE_NOT_ALLOWED
  await escribir('/admin/recipe-book/image-upload-intents', { contentType: 'image/png', byteSize: 10, provenance: 'AI_GENERATED', authorship: null, purpose: 'RECIPE_REFERENCE' }).expect(400); // UNKNOWN_FIELD
  const subida = (await subirBytes(app, intencion.uploadPath as string, foto, 'image/png').expect(200)).body.data;
  const claveDeFoto = claveDeIdempotencia();
  const conFoto = (await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: subida.mediaId, expectedVersion: v2.version }, claveDeFoto).expect(200)).body.data;
  await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: ajeno, expectedVersion: v2.version }, claveDeFoto).expect(409); // IDEMPOTENCY_KEY_REUSED
  await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: subida.mediaId, expectedVersion: v2.version }).expect(409); // VERSION_CONFLICT
  await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: ajeno, expectedVersion: conFoto.version }).expect(422); // MEDIA_REFERENCE_INVALID
  await escribir(`/admin/recipe-book/${ajeno}/image`, { mediaId: subida.mediaId, expectedVersion: 'v1' }).expect(404);
  await escribir(`/admin/recipe-book/${creada.recipeId}/image`, { mediaId: subida.mediaId }).expect(400); // INVALID_REQUEST
  // RCT-13 (DL-212): quitar la foto.
  const quitar = (datos: Record<string, unknown>, clave = claveDeIdempotencia(), id = creada.recipeId) => escribir(`/admin/recipe-book/${id}/image/removal`, datos, clave);
  const claveDeQuitar = claveDeIdempotencia();
  const sinFoto = (await quitar({ expectedVersion: conFoto.version }, claveDeQuitar).expect(200)).body.data;
  await quitar({ expectedVersion: 'v1' }, claveDeQuitar).expect(409); // IDEMPOTENCY_KEY_REUSED
  await quitar({ expectedVersion: conFoto.version }).expect(409); // VERSION_CONFLICT
  await quitar({ expectedVersion: 'v1' }, claveDeIdempotencia(), ajeno).expect(404);
  await quitar({}).expect(400); // INVALID_REQUEST
  // RCT-10.
  const claveDeBaja = claveDeIdempotencia();
  const baja = (await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'WITHDRAW', reason: 'Del contrato', expectedVersion: sinFoto.version }, claveDeBaja).expect(200)).body.data;
  await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'RESTORE', expectedVersion: baja.version }, claveDeBaja).expect(409); // IDEMPOTENCY_KEY_REUSED
  await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: conFoto.version }).expect(409); // VERSION_CONFLICT
  await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'WITHDRAW', expectedVersion: baja.version }).expect(422); // INVALID_STATE_TRANSITION
  await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'RESTORE', reason: 'No va', expectedVersion: baja.version }).expect(422); // VALIDATION_FAILED
  await escribir(`/admin/recipe-book/${ajeno}/availability`, { decision: 'WITHDRAW', expectedVersion: 'v1' }).expect(404);
  await escribir(`/admin/recipe-book/${creada.recipeId}/availability`, { decision: 'BORRAR', expectedVersion: baja.version }).expect(400); // INVALID_REQUEST
  // RCT-06.
  await adm(app, a.token).post('/admin/recipe-book/query').send({ availability: 'WITHDRAWN', q: 'contrato del ABM', limit: 5 }).expect(200);
  await adm(app, a.token).post('/admin/recipe-book/query').send({}).expect(200);
  await adm(app, a.token).post('/admin/recipe-book/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await adm(app, a.token).post('/admin/recipe-book/query').send({ cursor: '###' }).expect(400); // INVALID_CURSOR
  await adm(app, pro.token).post('/admin/recipe-book/query').send({}).expect(403); // ACTION_FORBIDDEN
  await adm(app).post('/admin/recipe-book/query').send({}).expect(401);
});

it('TEST-CT (WP-EDITOR-ENTRENAMIENTO-TANDA-2, DL-198): RMX-01 y 02, ESF-01 y 02 y EJE-06, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const c = await circuitoConPlanDeEntrenamientoActivo(app, 'contrato-tanda-2');
  const ase = conSesion(app, c.ase.token);
  const pro = conSesion(app, c.pro.token);
  const detalle = (await pro.get(`/api/v1/training/plans/${c.planId}/detail`).expect(200)).body.data;
  const exerciseId = detalle.blocks[0].sessions[0].prescriptions[0].exerciseId as string;
  // RMX-01
  const rm = `/api/v1/advisees/${c.ase.id}/training/one-rep-max`;
  await pro.get(`${rm}?exerciseIds=${exerciseId}`).expect(200);
  await pro.get(rm).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/training/one-rep-max?exerciseIds=${exerciseId}`).expect(404);
  await request(servidor).get(`${rm}?exerciseIds=${exerciseId}`).expect(401);
  // RMX-02
  const hoy = (await ase.get('/api/v1/me/training/today').expect(200)).body.data;
  const calibracion = { origin: 'CALIBRATION', exerciseId, localDate: hoy.date, load: { value: 30, unit: 'kg' }, completedRepetitions: 8, rir: 1 };
  const claveDelRm = claveDeIdempotencia();
  await pro.post(rm, claveDelRm).send(calibracion).expect(201);
  await pro.post(rm, claveDelRm).send({ ...calibracion, rir: 2 }).expect(409);
  await pro.post(rm).send({ ...calibracion, completedRepetitions: 15 }).expect(422);
  await pro.post(rm).send({ ...calibracion, extra: 1 }).expect(400);
  await pro.post(`/api/v1/advisees/${ajeno}/training/one-rep-max`).send(calibracion).expect(404);
  await request(servidor).post(rm).set('Idempotency-Key', claveDeIdempotencia()).send(calibracion).expect(401);
  // ESF-01: una sesión registrada por la persona.
  const borrador = (await ase.put(`/api/v1/training/occurrences/${hoy.occurrences[0].occurrenceId}/execution-draft`).send({}).expect(201)).body.data;
  const serie = { setIndex: 1, load: { value: 60, unit: 'kg' }, completedRepetitions: 8, rir: 2, perceivedExertion: null };
  const guardado = (
    await ase
      .patch(`/api/v1/training/execution-drafts/${borrador.draftId}`)
      .send({ expectedVersion: borrador.version, changes: { granularity: 'SET', exercises: [{ prescriptionId: 'rx-banca', performedExerciseVersionId: CATALOGO_DE_EJERCICIOS.pressDeBanca, sets: [serie] }], sessionCondition: 'COMPLETED' } })
      .expect(200)
  ).body.data;
  const executionId = (await ase.post(`/api/v1/training/execution-drafts/${borrador.draftId}/confirm`).send({ expectedVersion: guardado.version }).expect(201)).body.data.executionId as string;
  const esfuerzo = `/api/v1/training/executions/${executionId}/session-effort`;
  const cuerpo = { rating: 7, durationMinutes: 60, durationSource: 'TIMER' };
  const claveDelEsfuerzo = claveDeIdempotencia();
  await ase.post(esfuerzo).send({ rating: 11, durationMinutes: null, durationSource: null }).expect(400);
  await pro.post(esfuerzo).send(cuerpo).expect(404);
  await ase.post(`/api/v1/training/executions/${ajeno}/session-effort`).send(cuerpo).expect(404);
  await ase.post(esfuerzo, claveDelEsfuerzo).send(cuerpo).expect(201);
  await ase.post(esfuerzo, claveDelEsfuerzo).send({ ...cuerpo, rating: 6 }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await ase.post(esfuerzo).send(cuerpo).expect(409); // RESOURCE_CONFLICT: ya tiene su esfuerzo
  await request(servidor).post(esfuerzo).set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401);
  // ESF-02
  const esfuerzos = `/api/v1/advisees/${c.ase.id}/training/session-efforts`;
  await pro.get(`${esfuerzos}?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(200);
  await pro.get(esfuerzos).expect(400);
  await pro.get(`/api/v1/advisees/${ajeno}/training/session-efforts?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(404);
  await request(servidor).get(`${esfuerzos}?periodStart=${hoy.date}&periodEnd=${hoy.date}`).expect(401);
  // EJE-06
  const propio = (await pro.post('/api/v1/training/exercises').send({ name: 'Remo del contrato', muscleZones: [], didacticResources: [], provenance: { type: 'MANUAL_ENTRY' } }).expect(201)).body.data;
  const clasificacion = { expectedClassificationVersion: 0, classification: { muscleGroup: 'BACK', equipment: ['DUMBBELL'], movementPattern: 'PULL', joints: 'MULTI' } };
  const ruta = `/api/v1/training/exercises/${propio.exerciseId}/classification`;
  await pro.put(ruta).send(clasificacion).expect(200);
  await pro.put(ruta).send(clasificacion).expect(409);
  await pro.put(ruta).send({ ...clasificacion, extra: 1 }).expect(400);
  await pro.put(`/api/v1/training/exercises/${ajeno}/classification`).send(clasificacion).expect(404);
  await request(servidor).put(ruta).set('Idempotency-Key', claveDeIdempotencia()).send(clasificacion).expect(401);
});

it('TEST-CT (WP-EDITOR-ENTRENAMIENTO-TANDA-3, DL-199): TPB-01 a 04 — las Plantillas de BE, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const ajeno = randomUUID();
  const c = await circuitoListoParaPlanificarEntrenamiento(app, 'contrato-tpb');
  const pro = conSesion(app, c.pro.token);
  // TPB-01
  const lista = (await pro.get('/api/v1/training/be-templates').expect(200)).body.data as { key: string; version: number; phases: { sessions: { exercises: { exerciseId: string | null }[] }[] }[] }[];
  await pro.get('/api/v1/training/be-templates?x=1').expect(400);
  await conSesion(app, c.ase.token).get('/api/v1/training/be-templates').expect(403);
  await request(servidor).get('/api/v1/training/be-templates').expect(401);
  // TPB-02, con el 1RM de la sentadilla (las aproximaciones «Por %» entran resueltas).
  const cuerpoCompleto = lista.find((p) => p.key === 'BE-CUERPO-COMPLETO')!;
  const sentadilla = cuerpoCompleto.phases[0]!.sessions[0]!.exercises[0]!.exerciseId!;
  await pro.post(`/api/v1/advisees/${c.ase.id}/training/one-rep-max`).send({ origin: 'DECLARED', exerciseId: sentadilla, localDate: fechaLocalEn(new Date(), ZONA_POR_DEFECTO), value: { value: 100, unit: 'kg' }, note: null }).expect(201);
  const ruta = `/api/v1/advisees/${c.ase.id}/training/plans/from-be-template`;
  const pedido = { objectiveVersionId: c.objectiveVersionId, templateKey: cuerpoCompleto.key, templateVersion: cuerpoCompleto.version };
  await pro.post(ruta).send({ ...pedido, extra: 1 }).expect(400);
  await pro.post(`/api/v1/advisees/${ajeno}/training/plans/from-be-template`).send(pedido).expect(404);
  await pro.post(ruta).send({ ...pedido, templateKey: 'BE-NO-EXISTE' }).expect(404);
  await pro.post(ruta).send({ ...pedido, templateVersion: cuerpoCompleto.version + 1 }).expect(409); // RESOURCE_CONFLICT: otra versión
  await request(servidor).post(ruta).set('Idempotency-Key', claveDeIdempotencia()).send(pedido).expect(401);
  // TPB-03 y 04: Administración retira una (TPB-02 da 422 TEMPLATE_ARCHIVED) y la vuelve a ofrecer.
  const a = await administradorListo(app, prisma, `ct-tpb-${randomUUID().slice(0, 6)}`);
  const admin = adm(app, a.token);
  await admin.post('/admin/training-templates/query').send({}).expect(200);
  await admin.post('/admin/training-templates/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  const clave = 'BE-EMPUJE-TRACCION-PIERNA';
  const decidir = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia(), cual = clave) => admin.post(`/admin/training-templates/${cual}/decisions`).set('Idempotency-Key', k).send(cuerpo);
  const claveDelRetiro = claveDeIdempotencia();
  const empuje = lista.find((p) => p.key === clave)!;
  try {
    await decidir({ decision: 'WITHDRAW', reason: 'Contrato' }, claveDelRetiro).expect(200);
    await decidir({ decision: 'WITHDRAW', reason: 'Otro motivo' }, claveDelRetiro).expect(409); // IDEMPOTENCY_KEY_REUSED
    await decidir({ decision: 'WITHDRAW' }).expect(422); // INVALID_STATE_TRANSITION
    await decidir({ decision: 'PUBLISH', reason: 'no va' }).expect(422); // VALIDATION_FAILED
    await decidir({ decision: 'WITHDRAW' }, claveDeIdempotencia(), 'BE-NO-EXISTE').expect(404);
    await decidir({ decision: 'WITHDRAW', extra: 1 }).expect(400);
    await pro.post(ruta).send({ ...pedido, templateKey: clave, templateVersion: empuje.version }).expect(422); // TEMPLATE_ARCHIVED
  } finally {
    await decidir({ decision: 'PUBLISH' }).expect(200);
  }
  // TPB-05 y 06 (DL-212): el alta y una versión nueva, con sus errores. Al final se retira: no se ofrece a nadie.
  const contenido = (nombre: string) => ({
    name: nombre,
    description: 'Del contrato',
    split: 'FULL_BODY',
    daysPerWeek: 2,
    suggestedDays: 'lun · jue',
    intensity: 'PERCENT_RM',
    phases: [{ name: 'Base', purpose: 'Contrato', weeks: 3, progression: null, sessions: [{ label: 'A', exercises: [{ wger: '615', name: 'Sentadilla trasera con barra', sets: 3, repetitions: 8, oneRepMaxShare: 70, restSeconds: 120, warmUpSets: 2 }] }] }],
  });
  const nombreDelContrato = `Plantilla del contrato ${randomUUID().slice(0, 6)}`;
  const claveDelAlta = claveDeIdempotencia();
  const nueva = (await admin.post('/admin/training-templates').set('Idempotency-Key', claveDelAlta).send({ content: contenido(nombreDelContrato) }).expect(201)).body.data as { key: string; version: number };
  try {
    await admin.post('/admin/training-templates').set('Idempotency-Key', claveDelAlta).send({ content: contenido(`${nombreDelContrato} bis`) }).expect(409); // IDEMPOTENCY_KEY_REUSED
    await admin.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido(nombreDelContrato.toUpperCase()) }).expect(422); // VALIDATION_FAILED: nombre repetido
    await admin.post('/admin/training-templates').set('Idempotency-Key', claveDeIdempotencia()).send({ content: contenido('Otra'), extra: 1 }).expect(400);
    const versionar = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia(), cual = nueva.key) => admin.post(`/admin/training-templates/${cual}/versions`).set('Idempotency-Key', k).send(cuerpo);
    const claveDeLaVersion = claveDeIdempotencia();
    const v2 = (await versionar({ expectedVersion: nueva.version, content: { ...contenido(nombreDelContrato), daysPerWeek: 3 } }, claveDeLaVersion).expect(200)).body.data as { version: number };
    await versionar({ expectedVersion: nueva.version, content: { ...contenido(nombreDelContrato), daysPerWeek: 4 } }, claveDeLaVersion).expect(409); // IDEMPOTENCY_KEY_REUSED
    await versionar({ expectedVersion: nueva.version, content: contenido(nombreDelContrato) }).expect(409); // VERSION_CONFLICT
    await versionar({ expectedVersion: v2.version, content: { ...contenido(nombreDelContrato), intensity: 'NONE' } }).expect(422); // VALIDATION_FAILED
    await versionar({ expectedVersion: 1, content: contenido(nombreDelContrato) }, claveDeIdempotencia(), 'BE-NO-EXISTE').expect(404);
    await versionar({ content: contenido(nombreDelContrato) }).expect(400);
  } finally {
    await decidir({ decision: 'WITHDRAW' }, claveDeIdempotencia(), nueva.key).expect(200);
  }
  // TPB-02: el borrador, y un segundo es 409 (un solo borrador por plan).
  const claveDelBorrador = claveDeIdempotencia();
  await pro.post(ruta, claveDelBorrador).send(pedido).expect(201);
  await pro.post(ruta, claveDelBorrador).send({ ...pedido, effortNotation: 'RPE' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post(ruta).send(pedido).expect(409); // RESOURCE_CONFLICT
});

it('TEST-CT (pedido de Dirección del 2026-12-01, DL-207): CEJ-01 a 05 — el catálogo de ejercicios de todos en Administración, con éxitos y errores', async () => {
  const servidor = app.getHttpServer();
  const a = await administradorListo(app, prisma, `ct-cej-${randomUUID().slice(0, 6)}`);
  const admin = adm(app, a.token);
  // CEJ-01
  await admin.post('/admin/exercises/query').send({ q: 'press', limit: 5 }).expect(200);
  await admin.post('/admin/exercises/query').send({ extra: 1 }).expect(400); // UNKNOWN_FIELD
  await admin.post('/admin/exercises/query').send({ cursor: 'no-es-un-cursor' }).expect(400); // INVALID_CURSOR
  await request(servidor).post('/api/v1/admin/exercises/query').send({}).expect(401);
  // CEJ-03
  const nombre = `Remo Pendlay CT ${randomUUID().slice(0, 6)}`;
  const clave = claveDeIdempotencia();
  const alta = (await admin.post('/admin/exercises').set('Idempotency-Key', clave).send({ name: nombre, muscleZones: [{ zoneId: 'dorsal', role: 'PRIMARY' }] }).expect(201)).body.data as { exerciseId: string; version: string };
  await admin.post('/admin/exercises').set('Idempotency-Key', clave).send({ name: `${nombre} bis` }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await admin.post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: nombre }).expect(422); // VALIDATION_FAILED
  await admin.post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: nombre, extra: 1 }).expect(400);
  // CEJ-02
  await admin.get(`/admin/exercises/${alta.exerciseId}`).expect(200);
  await admin.get(`/admin/exercises/${randomUUID()}`).expect(404);
  await admin.get(`/admin/exercises/${alta.exerciseId}?x=1`).expect(400);
  // CEJ-04
  const cambiar = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia(), id = alta.exerciseId) => admin.post(`/admin/exercises/${id}/changes`).set('Idempotency-Key', k).send(cuerpo);
  const cambiado = (await cambiar({ expectedVersion: alta.version, name: `${nombre} con barra` }).expect(200)).body.data as { version: string };
  await cambiar({ expectedVersion: alta.version, name: `${nombre} otra` }).expect(409); // VERSION_CONFLICT
  await cambiar({ expectedVersion: cambiado.version, muscleZones: [{ zoneId: 'nuca', role: 'PRIMARY' }] }).expect(422); // VALIDATION_FAILED
  await cambiar({ expectedVersion: cambiado.version, name: 'X' }, claveDeIdempotencia(), randomUUID()).expect(404);
  await cambiar({ expectedVersion: cambiado.version, extra: 1 }).expect(400);
  // CEJ-05
  const disponibilidad = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia()) => admin.post(`/admin/exercises/${alta.exerciseId}/availability`).set('Idempotency-Key', k).send(cuerpo);
  const claveDeLaBaja = claveDeIdempotencia();
  const baja = (await disponibilidad({ expectedVersion: cambiado.version, decision: 'RETIRE' }, claveDeLaBaja).expect(200)).body.data as { version: string };
  await disponibilidad({ expectedVersion: cambiado.version, decision: 'REINSTATE' }, claveDeLaBaja).expect(409); // IDEMPOTENCY_KEY_REUSED
  await disponibilidad({ expectedVersion: cambiado.version, decision: 'REINSTATE' }).expect(409); // VERSION_CONFLICT
  await disponibilidad({ expectedVersion: baja.version, decision: 'RETIRE' }).expect(422); // INVALID_STATE_TRANSITION
  await cambiar({ expectedVersion: baja.version, name: `${nombre} dada de baja` }).expect(422); // INVALID_STATE_TRANSITION
  // DL-212: con el nombre tomado por otro disponible, volver a darlo de alta es 422 VALIDATION_FAILED (NAME_ALREADY_IN_CATALOG).
  const tocayo = (await admin.post('/admin/exercises').set('Idempotency-Key', claveDeIdempotencia()).send({ name: `${nombre} con barra` }).expect(201)).body.data as { exerciseId: string; version: string };
  await disponibilidad({ expectedVersion: baja.version, decision: 'REINSTATE' }).expect(422); // VALIDATION_FAILED
  await admin.post(`/admin/exercises/${tocayo.exerciseId}/availability`).set('Idempotency-Key', claveDeIdempotencia()).send({ expectedVersion: tocayo.version, decision: 'RETIRE' }).expect(200);
  await admin.post('/admin/exercises/query').send({ q: nombre, state: 'ALL' }).expect(200);
  const alta2 = (await disponibilidad({ expectedVersion: baja.version, decision: 'REINSTATE' }).expect(200)).body.data as { version: string };
  // CEJ-06 y 07: la imagen, subida por API-MED-02.
  const intencion = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia(), id = alta.exerciseId) => admin.post(`/admin/exercises/${id}/image-upload-intents`).set('Idempotency-Key', k).send(cuerpo);
  const pedidoDeSubida = { contentType: 'image/png', byteSize: FOTOS[0]!.length, provenance: 'PERSON_PROVIDED', authorship: 'Equipo de BE' };
  const claveDeLaSubida = claveDeIdempotencia();
  const subida = (await intencion(pedidoDeSubida, claveDeLaSubida).expect(201)).body.data as { mediaId: string; uploadPath: string };
  await intencion({ ...pedidoDeSubida, authorship: 'Otra' }, claveDeLaSubida).expect(409); // IDEMPOTENCY_KEY_REUSED
  await intencion(pedidoDeSubida, claveDeIdempotencia(), randomUUID()).expect(404);
  await intencion({ ...pedidoDeSubida, extra: 1 }).expect(400);
  await subirBytes(app, subida.uploadPath, FOTOS[0]!, 'image/png').expect(200);
  const imagen = (cuerpo: Record<string, unknown>, k = claveDeIdempotencia()) => admin.post(`/admin/exercises/${alta.exerciseId}/image`).set('Idempotency-Key', k).send(cuerpo);
  const datosDeLaImagen = { altText: 'Remo con barra desde el piso', license: { kind: 'NO_EXTERNAL_LICENSE', usage: 'Uso dentro de BE' }, technicalReview: 'PENDING_PROFESSIONAL_REVIEW' };
  await imagen({ expectedVersion: alta2.version, mediaId: subida.mediaId, altText: 'x' }).expect(422); // VALIDATION_FAILED
  await imagen({ expectedVersion: alta2.version, mediaId: randomUUID(), ...datosDeLaImagen }).expect(422); // MEDIA_REFERENCE_INVALID
  await imagen({ expectedVersion: alta.version, mediaId: subida.mediaId, ...datosDeLaImagen }).expect(409); // VERSION_CONFLICT
  await imagen({ expectedVersion: alta2.version, mediaId: subida.mediaId, ...datosDeLaImagen, extra: 1 }).expect(400);
  const conImagen = (await imagen({ expectedVersion: alta2.version, mediaId: subida.mediaId, ...datosDeLaImagen }).expect(200)).body.data as { version: string };
  const baja2 = (await disponibilidad({ expectedVersion: conImagen.version, decision: 'RETIRE' }).expect(200)).body.data as { version: string };
  await intencion(pedidoDeSubida).expect(422); // INVALID_STATE_TRANSITION: dado de baja
  await imagen({ expectedVersion: baja2.version, mediaId: null }).expect(422); // INVALID_STATE_TRANSITION
});

it('TEST-CT (DL-209): las tres operaciones DIA del registro diario, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const ase = await prepararAsesorado(app, 'ct-dia', { a3: true });
  const sinA3 = await prepararAsesorado(app, 'ct-dia-sin-a3');
  const pro = await prepararProfesional(app, 'ct-dia', ['NUTRICION']);
  await vinculoCompleto(app, pro, ase, 'NUTRICION');
  const yo = conSesion(app, ase.token);
  // DIA-01
  const hoy = (await yo.get('/api/v1/me/daily-log').expect(200)).body.data.today as string;
  await yo.get('/api/v1/me/daily-log?days=30').expect(400);
  await conSesion(app, sinA3.token).get('/api/v1/me/daily-log').expect(403);
  await request(servidor).get('/api/v1/me/daily-log').expect(401);
  // DIA-02
  const dia = `/api/v1/me/daily-log/${hoy}`;
  const cuerpo = (extra: object) => ({ expectedVersion: null, steps: null, weightKg: null, sleepHours: null, ...extra });
  const clave = claveDeIdempotencia();
  await yo.put(dia, clave).send(cuerpo({ steps: 100 })).expect(200);
  await yo.put(dia, clave).send(cuerpo({ steps: 200 })).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.put(dia).send(cuerpo({ steps: 200 })).expect(409); // VERSION_CONFLICT
  await yo.put(dia).send(cuerpo({ expectedVersion: 'v1', steps: 200, extra: 1 })).expect(400); // UNKNOWN_FIELD
  await yo.put(dia).send(cuerpo({ expectedVersion: 'v1', steps: -1 })).expect(400); // INVALID_REQUEST
  await conSesion(app, sinA3.token).put(dia).send(cuerpo({ steps: 1 })).expect(403);
  await request(servidor).put(dia).send(cuerpo({ steps: 1 })).expect(401);
  // DIA-03
  const deLaPersona = (q: string) => conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/daily-log${q}`);
  await deLaPersona(`?periodStart=${hoy}&periodEnd=${hoy}`).expect(404);
  await yo.put('/api/v1/me/habits/sharing').send({ expectedVersion: null, textVersionId: VERSION_VIGENTE.HABITOS_COMPARTIDOS.id, professionalIds: [pro.id], declinedProfessionalIds: [] }).expect(200);
  await deLaPersona(`?periodStart=${hoy}&periodEnd=${hoy}`).expect(200);
  await deLaPersona('').expect(400);
  await request(servidor).get(`/api/v1/advisees/${ase.id}/daily-log?periodStart=${hoy}&periodEnd=${hoy}`).expect(401);
});

it('TEST-CT (DL-219): FPF-01 a 04 — la foto de perfil, la de varias, la de una, quitarla y la de Administración, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const a = await administradorListo(app, prisma, `ct-fpf-${randomUUID().slice(0, 6)}`);
  const pro = await prepararProfesional(app, 'ct-fpf', ['NUTRICION']);
  const ase = await prepararAsesorado(app, 'ct-fpf');
  const yo = conSesion(app, ase.token);
  const subirFoto = async (parte: typeof ase) =>
    (await subirImagen(app, parte, FOTOS[0]!, { contentType: 'image/png', purpose: 'PROFILE_PHOTO', provenance: 'PERSON_PROVIDED' })).mediaId;
  await subirFoto(ase);
  await subirFoto(pro);
  // FPF-01
  await yo.get(`/api/v1/profile-photos?identityIds=${ase.id},${pro.id}`).expect(200);
  await yo.get('/api/v1/profile-photos').expect(400); // INVALID_REQUEST: sin identidades
  await yo.get('/api/v1/profile-photos?identityIds=no-es-un-id').expect(400); // INVALID_REQUEST
  await request(servidor).get(`/api/v1/profile-photos?identityIds=${ase.id}`).expect(401); // AUTHENTICATION_REQUIRED
  // FPF-02
  await yo.get(`/api/v1/identities/${ase.id}/profile-photo`).expect(200);
  await yo.get(`/api/v1/identities/${pro.id}/profile-photo`).expect(404); // RESOURCE_NOT_FOUND: sin vínculo, como sin foto
  await yo.get('/api/v1/identities/no-es-un-id/profile-photo').expect(404); // RESOURCE_NOT_FOUND: un identificador que no es, como sin foto
  await yo.get(`/api/v1/identities/${ase.id}/profile-photo?x=1`).expect(400); // INVALID_REQUEST
  await request(servidor).get(`/api/v1/identities/${ase.id}/profile-photo`).expect(401); // AUTHENTICATION_REQUIRED
  // FPF-04
  await adm(app, a.token).get(`/admin/profile-photos?identityIds=${pro.id},${ase.id}`).expect(200);
  await adm(app, a.token).get('/admin/profile-photos?identityIds=no-es-un-id').expect(400); // INVALID_REQUEST
  await adm(app, ase.token).get(`/admin/profile-photos?identityIds=${pro.id}`).expect(403); // ACTION_FORBIDDEN: una sesión común
  const sinSegundoFactor = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, sinSegundoFactor).get(`/admin/profile-photos?identityIds=${pro.id}`).expect(403); // MFA_REQUIRED
  await adm(app).get(`/admin/profile-photos?identityIds=${pro.id}`).expect(401); // AUTHENTICATION_REQUIRED
  // FPF-03
  const quitar = (k = claveDeIdempotencia(), cuerpo: Record<string, unknown> = {}) => yo.delete('/api/v1/me/profile-photo').set('Idempotency-Key', k).send(cuerpo);
  await quitar(claveDeIdempotencia(), { extra: 1 }).expect(400); // UNKNOWN_FIELD
  await request(servidor).delete('/api/v1/me/profile-photo').set('Authorization', `Bearer ${ase.token}`).send({}).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  const clave = claveDeIdempotencia();
  await quitar(clave).expect(200);
  await quitar(clave).expect(200); // la misma clave: la misma respuesta
  await quitar().expect(200); // sin foto: removedMediaId null
  await request(servidor).delete('/api/v1/me/profile-photo').set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (DL-235): FCH-01 a 07 — las fotos de chequeo de la persona y lo que compara el profesional, con éxitos y errores declarados', async () => {
  const servidor = app.getHttpServer();
  const pro = await prepararProfesional(app, 'ct-fch', ['ANTROPOMETRIA']);
  const ase = await prepararAsesorado(app, 'ct-fch', { a3: true });
  const sinA3 = await prepararAsesorado(app, 'ct-fch-sin-a3');
  await vinculoCompleto(app, pro, ase, 'ANTROPOMETRIA');
  const yo = conSesion(app, ase.token);
  const subir = async () => {
    const i = await yo.post('/api/v1/me/media/upload-intents').send({ purpose: 'CHECK_IN_PHOTO', contentType: 'image/png', byteSize: FOTOS[0]!.length, provenance: 'PERSON_PROVIDED', authorship: null }).expect(201);
    return (await subirBytes(app, i.body.data.uploadPath as string, FOTOS[0]!, 'image/png').expect(200)).body.data.mediaId as string;
  };
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  // FCH-02
  const clave = claveDeIdempotencia();
  const cuerpo = { takenOn: hoy, photos: [{ pose: 'FRONT', mediaId: await subir() }, { pose: 'SIDE', mediaId: await subir() }] };
  const guardado = (await yo.post('/api/v1/me/check-in-photos', clave).send(cuerpo).expect(201)).body.data.checkIn;
  await yo.post('/api/v1/me/check-in-photos', clave).send(cuerpo).expect(201); // la misma clave: la misma respuesta
  await yo.post('/api/v1/me/check-in-photos', clave).send({ ...cuerpo, takenOn: '2020-01-01' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.post('/api/v1/me/check-in-photos').send({ ...cuerpo, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/me/check-in-photos').send({ takenOn: hoy, photos: [] }).expect(400); // INVALID_REQUEST
  await yo.post('/api/v1/me/check-in-photos').send({ takenOn: '2099-01-01', photos: [{ pose: 'FRONT', mediaId: await subir() }] }).expect(422); // VALIDATION_FAILED
  await conSesion(app, sinA3.token).post('/api/v1/me/check-in-photos').send(cuerpo).expect(403); // ACTION_FORBIDDEN: sin el A3
  await request(servidor).post('/api/v1/me/check-in-photos').set('Idempotency-Key', claveDeIdempotencia()).send(cuerpo).expect(401); // AUTHENTICATION_REQUIRED
  // FCH-01
  await yo.get('/api/v1/me/check-in-photos').expect(200);
  await yo.get('/api/v1/me/check-in-photos?x=1').expect(400); // INVALID_REQUEST
  await conSesion(app, sinA3.token).get('/api/v1/me/check-in-photos').expect(403); // ACTION_FORBIDDEN: sin el A3
  await request(servidor).get('/api/v1/me/check-in-photos').expect(401); // AUTHENTICATION_REQUIRED
  // FCH-05 y 06: sin el permiso, el 404 de lo inexistente; con él, 200.
  const deLaPersona = (q = '') => conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos${q}`);
  const paraMirar = (q: string) => conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos/access${q}`);
  await deLaPersona().expect(404); // RESOURCE_NOT_FOUND
  await paraMirar(`?photoIds=${guardado.photos[0].photoId}`).expect(404); // RESOURCE_NOT_FOUND
  const propuesta = (await yo.get('/api/v1/me/sharing-proposal').set('X-BE-Capabilities', CAPACIDAD_FOTOS_DE_CHEQUEO).expect(200)).body.data;
  const cosa = propuesta.items.find((i: { kind: string }) => i.kind === 'CHECK_IN_PHOTOS');
  await yo.post('/api/v1/me/sharing-choices').set('X-BE-Capabilities', CAPACIDAD_FOTOS_DE_CHEQUEO).send({ relationshipId: null, expectedVersion: propuesta.version, acceptedTextIds: [cosa.textId], choices: [cosa.key] }).expect(200);
  await deLaPersona().expect(200);
  await deLaPersona('?x=1').expect(400); // INVALID_REQUEST
  await request(servidor).get(`/api/v1/advisees/${ase.id}/check-in-photos`).expect(401); // AUTHENTICATION_REQUIRED
  const mirada = (await paraMirar(`?photoIds=${guardado.photos[0].photoId},${randomUUID()}`).expect(200)).body.data.photos[0];
  // FCH-07 (revisión del PR 381): los bytes, con la sesión del profesional.
  await conSesion(app, pro.token).get(`/api/v1${mirada.image}`).expect(200);
  await conSesion(app, pro.token).get(`/api/v1${mirada.image}?x=1`).expect(400); // INVALID_REQUEST
  await conSesion(app, pro.token).get(`/api/v1/advisees/${ase.id}/check-in-photos/content/no-es-una-ruta`).expect(404); // RESOURCE_NOT_FOUND
  await request(servidor).get(`/api/v1${mirada.image}`).expect(401); // AUTHENTICATION_REQUIRED
  await paraMirar('').expect(400); // INVALID_REQUEST: sin fotos
  await request(servidor).get(`/api/v1/advisees/${ase.id}/check-in-photos/access?photoIds=${guardado.photos[0].photoId}`).expect(401); // AUTHENTICATION_REQUIRED
  // FCH-04
  const borrarFoto = (fotoId: string, k = claveDeIdempotencia(), c: Record<string, unknown> = {}) => yo.delete(`/api/v1/me/check-in-photos/${guardado.checkInId}/photos/${fotoId}`).set('Idempotency-Key', k).send(c);
  await borrarFoto(guardado.photos[0].photoId, claveDeIdempotencia(), { extra: 1 }).expect(400); // UNKNOWN_FIELD
  await borrarFoto(randomUUID()).expect(404); // RESOURCE_NOT_FOUND
  await borrarFoto(guardado.photos[0].photoId).expect(200);
  await request(servidor).delete(`/api/v1/me/check-in-photos/${guardado.checkInId}/photos/${guardado.photos[0].photoId}`).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401); // AUTHENTICATION_REQUIRED
  // FCH-03
  const borrar = (id: string, k = claveDeIdempotencia()) => yo.delete(`/api/v1/me/check-in-photos/${id}`).set('Idempotency-Key', k).send({});
  await borrar(randomUUID()).expect(404); // RESOURCE_NOT_FOUND
  await request(servidor).delete(`/api/v1/me/check-in-photos/${guardado.checkInId}`).set('Authorization', `Bearer ${ase.token}`).send({}).expect(400); // INVALID_REQUEST: sin Idempotency-Key
  await borrar(guardado.checkInId).expect(200);
  await request(servidor).delete(`/api/v1/me/check-in-photos/${guardado.checkInId}`).set('Idempotency-Key', claveDeIdempotencia()).send({}).expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (DL-222): ADM-20 — las cuentas por área, con éxitos y errores declarados', async () => {
  const a = await administradorListo(app, prisma, `ct-adm20-${randomUUID().slice(0, 6)}`);
  const ase = await prepararAsesorado(app, 'ct-adm20');
  await adm(app, a.token).get('/admin/scope-totals').expect(200);
  await adm(app, a.token).get('/admin/scope-totals?x=1').expect(400); // INVALID_REQUEST
  await adm(app, ase.token).get('/admin/scope-totals').expect(403); // ACTION_FORBIDDEN: una sesión común
  const sinSegundoFactor = (await primerFactor(app, a.correo).expect(201)).body.data.session.accessToken as string;
  await adm(app, sinSegundoFactor).get('/admin/scope-totals').expect(403); // MFA_REQUIRED
  await adm(app).get('/admin/scope-totals').expect(401); // AUTHENTICATION_REQUIRED
});

it('TEST-CT (WP-INFORME-REVISION): la familia INF y la revisión con informe, con el interruptor prendido (DL-236)', async () => {
  const prendida = await appDePrueba({ informeDeRevision: { modo: 'TODOS', profesionales: [] } }, observar);
  try {
    const c = await circuitoConPlanActivo(prendida, 'ct-inf');
    const pro = conSesion(prendida, c.pro.token);
    const ase = conSesion(prendida, c.ase.token);
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    const hace = (n: number) => {
      const d = new Date(`${hoy}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const periodo = { start: hace(10), end: hoy };
    const hallazgo = {
      title: 'Del 1 al 4, los registros se cortaron',
      explanation: 'En el tramo A registraste solo 2 de los 4 días.',
      evidence: { kind: 'CHARTS', charts: [{ kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null }], period: periodo },
      signals: [{ kind: 'RANGE', start: hace(6), end: hace(3), label: null }],
    };
    const borrador = `/api/v1/advisees/${c.ase.id}/review-report-drafts/nutrition`;

    // INF-01
    await pro.get('/api/v1/review-reports/availability').expect(200);
    await pro.get('/api/v1/review-reports/availability?x=1').expect(400); // INVALID_REQUEST
    // INF-02
    await pro.get(borrador).expect(200);
    await pro.get(`/api/v1/advisees/${c.ase.id}/review-report-drafts/anthropometry`).expect(404);
    // INF-03
    const cuerpo = { expectedVersion: 0, period: periodo, report: { findings: [hallazgo] }, decision: null };
    await pro.put(borrador).send(cuerpo).expect(200);
    await pro.put(borrador).send(cuerpo).expect(409); // VERSION_CONFLICT
    await pro.put(borrador).send({ ...cuerpo, expectedVersion: 1, extra: 1 }).expect(400); // UNKNOWN_FIELD
    await pro.put(borrador).send({ ...cuerpo, expectedVersion: 1, report: { findings: [{ ...hallazgo, signals: [{ kind: 'RANGE', start: hace(40), end: hace(30), label: null }] }] } }).expect(422); // VALIDATION_FAILED
    // INF-04
    await pro.post(`${borrador}/discard`).send({ expectedVersion: 9 }).expect(409); // VERSION_CONFLICT
    await pro.post(`${borrador}/discard`).send({ expectedVersion: 1 }).expect(200);

    // API-NUT-18 con el informe: incompleto, 422; completo, 201.
    const revision = (informe: unknown) => ({ ...cuerpoDeRevision([], 'ADJUST'), period: { ...periodo, timeZone: 'America/Argentina/Buenos_Aires' }, interpretation: '', report: informe });
    const registrar = (informe: unknown) => pro.post(`/api/v1/advisees/${c.ase.id}/nutrition/reviews`, claveDeIdempotencia()).send(revision(informe));
    await registrar({ findings: [{ ...hallazgo, explanation: ' ' }] }).expect(422); // VALIDATION_FAILED
    const reviewId = (await registrar({ findings: [hallazgo] }).expect(201)).body.data.reviewId as string;

    // INF-05
    const versiones = `/api/v1/reviews/${reviewId}/report/versions`;
    const clave = claveDeIdempotencia();
    await pro.post(versiones, clave).send({ expectedVersion: 1, reason: 'Corrijo el título.', report: { findings: [{ ...hallazgo, title: 'Los registros se cortaron' }] } }).expect(201);
    await pro.post(versiones, clave).send({ expectedVersion: 1, reason: 'Otra.', report: { findings: [hallazgo] } }).expect(409); // IDEMPOTENCY_KEY_REUSED
    await pro.post(versiones).send({ expectedVersion: 1, reason: 'Vieja.', report: { findings: [hallazgo] } }).expect(409); // VERSION_CONFLICT
    await pro.post(versiones).send({ expectedVersion: 2, reason: 'Sin hallazgos.', report: { findings: [] } }).expect(422); // VALIDATION_FAILED
    await pro.post(versiones).send({ expectedVersion: 2, reason: 'x', report: { findings: [hallazgo] }, extra: 1 }).expect(400); // UNKNOWN_FIELD
    await pro.post(`/api/v1/reviews/${c.ase.id}/report/versions`).send({ expectedVersion: 1, reason: 'x', report: { findings: [hallazgo] } }).expect(404);
    // INF-06
    await pro.get(`/api/v1/reviews/${reviewId}/report`).expect(200);
    await pro.get(`/api/v1/reviews/${reviewId}/report?x=1`).expect(400); // INVALID_REQUEST
    await pro.get(`/api/v1/reviews/${c.ase.id}/report`).expect(404);
    // INF-07
    await ase.get(`/api/v1/me/reviews/${reviewId}/report`).expect(200);
    await ase.get(`/api/v1/me/reviews/${reviewId}/report?x=1`).expect(400); // INVALID_REQUEST
    await ase.get(`/api/v1/me/reviews/${c.ase.id}/report`).expect(404);
    await pro.get(`/api/v1/me/reviews/${reviewId}/report`); // el profesional no es la persona: lo que responda, declarado
  } finally {
    await prendida.close();
  }
});

it('TEST-CT (DL-265): las cinco operaciones ACT, con éxitos y errores declarados', async () => {
  const ase = await prepararAsesorado(app, 'ct-act', { a3: true });
  const ent = await prepararProfesional(app, 'ct-act', ['ENTRENAMIENTO']);
  await vinculoCompleto(app, ent, ase, 'ENTRENAMIENTO');
  const [pro, yo] = [conSesion(app, ent.token), conSesion(app, ase.token)];
  const mias = '/api/v1/me/other-activities';
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  const una = { date: hoy, kind: 'RUN', name: null, minutes: 45, effort: 6, note: null };
  // ACT-02
  const clave = claveDeIdempotencia();
  const { activityId, version } = (await yo.post(mias, clave).send(una).expect(201)).body.data;
  await yo.post(mias, clave).send({ ...una, minutes: 50 }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await yo.post(mias).send({ ...una, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post(mias).send({ ...una, date: '2020-01-05' }).expect(400); // DATE_OUT_OF_RANGE
  await pro.post(mias).send(una).expect(403); // sin A3
  // ACT-01
  await yo.get(mias).expect(200);
  await yo.get(`${mias}?x=1`).expect(400);
  await pro.get(mias).expect(403);
  // ACT-03
  await yo.put(`${mias}/${activityId}`).send({ ...una, minutes: 50, expectedVersion: version }).expect(200);
  await yo.put(`${mias}/${activityId}`).send({ ...una, minutes: 55, expectedVersion: version }).expect(409); // VERSION_CONFLICT
  await yo.put(`${mias}/${randomUUID()}`).send({ ...una, expectedVersion: 'v1' }).expect(404);
  await yo.put(`${mias}/${activityId}`).send({ ...una, minutes: 0, expectedVersion: 'v2' }).expect(400);
  await pro.put(`${mias}/${activityId}`).send({ ...una, expectedVersion: 'v2' }).expect(403);
  // ACT-05
  const suyas = `/api/v1/advisees/${ase.id}/other-activities`;
  await pro.get(`${suyas}?periodStart=${hoy}&periodEnd=${hoy}`).expect(200);
  await pro.get(suyas).expect(400); // PERIOD_REQUIRED
  await pro.get(`/api/v1/advisees/${randomUUID()}/other-activities?periodStart=${hoy}&periodEnd=${hoy}`).expect(404);
  // ACT-04
  await yo.post(`${mias}/${activityId}/removal`).send({ expectedVersion: version }).expect(409); // VERSION_CONFLICT
  await yo.post(`${mias}/${activityId}/removal`).send({ expectedVersion: 'v2', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post(`${mias}/${randomUUID()}/removal`).send({ expectedVersion: 'v1' }).expect(404);
  await yo.post(`${mias}/${activityId}/removal`).send({ expectedVersion: 'v2' }).expect(200);
  await pro.post(`${mias}/${activityId}/removal`).send({ expectedVersion: 'v3' }).expect(403);
});

it('TEST-CT (DL-272): las ocho operaciones MAQ, con éxitos y errores declarados', async () => {
  const ent = await prepararProfesional(app, 'ct-maq', ['ENTRENAMIENTO']);
  const ase = await prepararAsesorado(app, 'ct-maq');
  const [pro, yo] = [conSesion(app, ent.token), conSesion(app, ase.token)];
  const nadie = request(app.getHttpServer());
  const una = { name: 'Prensa', spot: '4', exerciseIds: ['b68abbb0-6043-5e9d-b12a-c44447f40d61'] };
  // MAQ-02
  const clave = claveDeIdempotencia();
  const { gymId } = (await pro.post('/api/v1/gyms', clave).send({ name: 'Gimnasio sintético' }).expect(201)).body.data;
  await pro.post('/api/v1/gyms', clave).send({ name: 'Otro' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.post('/api/v1/gyms').send({ name: 'x', extra: 1 }).expect(400); // UNKNOWN_FIELD
  await yo.post('/api/v1/gyms').send({ name: 'x' }).expect(403);
  // MAQ-01
  await pro.get('/api/v1/gyms').expect(200);
  await pro.get('/api/v1/gyms?x=1').expect(400);
  await yo.get('/api/v1/gyms').expect(403);
  // MAQ-04
  await pro.patch(`/api/v1/gyms/${gymId}`).send({ name: 'Con otro nombre' }).expect(200);
  await pro.patch(`/api/v1/gyms/${gymId}`).send({ floorPlanForScanners: 'VISIBLE' }).expect(200);
  await pro.patch(`/api/v1/gyms/${gymId}`).send({}).expect(400);
  await pro.patch(`/api/v1/gyms/${gymId}`).send({ name: '' }).expect(400);
  await pro.patch(`/api/v1/gyms/${randomUUID()}`).send({ name: 'x' }).expect(404);
  await yo.patch(`/api/v1/gyms/${gymId}`).send({ name: 'x' }).expect(403);
  // MAQ-05
  const maquinas = `/api/v1/gyms/${gymId}/machines`;
  const [{ machineId, code }] = (await pro.post(maquinas).send({ machines: [una] }).expect(201)).body.data;
  await pro.post(maquinas).send({ machines: [] }).expect(400);
  await pro.post(maquinas).send({ machines: [{ ...una, exerciseIds: [randomUUID()] }] }).expect(422); // EXERCISE_REFERENCE_INVALID
  await pro.post(`/api/v1/gyms/${randomUUID()}/machines`).send({ machines: [una] }).expect(404);
  await yo.post(maquinas).send({ machines: [una] }).expect(403);
  // MAQ-06
  const suya = `${maquinas}/${machineId}`;
  await pro.patch(suya).send({ spot: null }).expect(200);
  await pro.patch(suya).send({}).expect(400);
  await pro.patch(suya).send({ exerciseIds: [randomUUID()] }).expect(422);
  await pro.patch(`${maquinas}/${randomUUID()}`).send({ state: 'ACTIVE' }).expect(404);
  await yo.patch(suya).send({ state: 'ACTIVE' }).expect(403);
  // MAQ-03
  await pro.get(`/api/v1/gyms/${gymId}`).expect(200);
  await pro.get(`/api/v1/gyms/${gymId}?x=1`).expect(400);
  await pro.get(`/api/v1/gyms/${randomUUID()}`).expect(404);
  await yo.get(`/api/v1/gyms/${gymId}`).expect(403);
  // MAQ-07 y 08, sin sesión
  await nadie.get(`/api/v1/machines/${code}`).expect(200);
  await nadie.get(`/api/v1/machines/${code}?x=1`).expect(400);
  await nadie.get('/api/v1/machines/23456789').expect(404);
  await nadie.post(`/api/v1/machines/${code}/openings`).expect(204);
  await nadie.post(`/api/v1/machines/${code}/openings?x=1`).expect(400);
  await nadie.post('/api/v1/machines/23456789/openings').expect(404);
});

it('TEST-CT (DL-273): las tres operaciones MAQ del salón, con éxitos y errores declarados', async () => {
  const ent = await prepararProfesional(app, 'ct-sal', ['ENTRENAMIENTO']);
  const ase = await prepararAsesorado(app, 'ct-sal');
  const [pro, yo] = [conSesion(app, ent.token), conSesion(app, ase.token)];
  const nadie = request(app.getHttpServer());
  const { gymId } = (await pro.post('/api/v1/gyms').send({ name: 'Con salón' }).expect(201)).body.data;
  const [{ machineId, code }] = (await pro.post(`/api/v1/gyms/${gymId}/machines`).send({ machines: [{ name: 'Prensa', spot: null, exerciseIds: ['b68abbb0-6043-5e9d-b12a-c44447f40d61'] }] }).expect(201)).body.data;
  const T = [{ t: 'listones', c: 1 }, { t: 'ventanal' }, { t: 'liso', e: 0.5 }, { t: 'espejo' }];
  const plan = { modelo: 'club', nombre: 'Gimnasio', ancho: 10, fondo: 8, alto: 3, acento: '#27d5f9', marco: 'negro', color: null, P: [[-5, -4], [5, -4], [5, 4], [-5, 4]], T, pisos: [{}], escaleras: [], columnas: [], zonas: [], muros: [], eq: [{ id: 1, k: 'prensa', x: 0, z: 0, r: 0, p: 0, maq: machineId }] };
  const salon = `/api/v1/gyms/${gymId}/floor-plan`;
  // MAQ-09, sin armar
  await pro.get(salon).expect(200);
  // MAQ-10
  await pro.put(salon).send({ expectedVersion: 'v0', plan }).expect(200);
  await pro.put(salon).send({ expectedVersion: 'v0', plan: { ...plan, nombre: 'Otro' } }).expect(409); // VERSION_CONFLICT
  await pro.put(salon).send({ expectedVersion: 'v1', plan, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pro.put(salon).send({ expectedVersion: 'v1', plan: { ...plan, eq: [{ ...plan.eq[0], maq: randomUUID() }] } }).expect(422); // VALIDATION_FAILED
  await pro.put(`/api/v1/gyms/${randomUUID()}/floor-plan`).send({ expectedVersion: 'v0', plan }).expect(404);
  await yo.put(salon).send({ expectedVersion: 'v1', plan }).expect(403);
  // MAQ-09
  await pro.get(salon).expect(200);
  await pro.get(`${salon}?x=1`).expect(400);
  await pro.get(`/api/v1/gyms/${randomUUID()}/floor-plan`).expect(404);
  await yo.get(salon).expect(403);
  // MAQ-11, sin sesión: oculto hasta que el gimnasio elige mostrarlo
  await nadie.get(`/api/v1/machines/${code}/floor-plan`).expect(404);
  await pro.patch(`/api/v1/gyms/${gymId}`).send({ floorPlanForScanners: 'VISIBLE' }).expect(200);
  await nadie.get(`/api/v1/machines/${code}/floor-plan`).expect(200);
  await nadie.get(`/api/v1/machines/${code}/floor-plan?x=1`).expect(400);
  await nadie.get('/api/v1/machines/23456789/floor-plan').expect(404);
});

it('TEST-CT (DL-261): las cuatro operaciones CHS, con éxitos y errores declarados', async () => {
  const ase = await prepararAsesorado(app, 'ct-chs', { a3: true });
  const nut = await prepararProfesional(app, 'ct-chs', ['NUTRICION']);
  await vinculoCompleto(app, nut, ase, 'NUTRICION');
  const [pro, yo] = [conSesion(app, nut.token), conSesion(app, ase.token)];
  const suyo = `/api/v1/advisees/${ase.id}/weekly-check-in`;
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  const weekday = ((new Date(`${hoy}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
  // CHS-01
  await pro.get(suyo).expect(200);
  await pro.get(`${suyo}?x=1`).expect(400);
  await pro.get(`/api/v1/advisees/${randomUUID()}/weekly-check-in`).expect(404);
  // CHS-02
  const clave = claveDeIdempotencia();
  await pro.put(suyo, clave).send({ status: 'ON', weekday }).expect(200);
  await pro.put(suyo, clave).send({ status: 'OFF' }).expect(409); // IDEMPOTENCY_KEY_REUSED
  await pro.put(suyo).send({ status: 'ON', weekday, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pro.put(`/api/v1/advisees/${randomUUID()}/weekly-check-in`).send({ status: 'OFF' }).expect(404);
  // CHS-03
  await yo.get('/api/v1/me/weekly-check-in').expect(200);
  await yo.get('/api/v1/me/weekly-check-in?x=1').expect(400);
  await pro.get('/api/v1/me/weekly-check-in').expect(403); // sin A3
  // CHS-04
  const respuesta = { date: hoy, hunger: 'MEDIUM', energy: 'LOW', rest: 'HIGH', hardest: 'NOTHING', message: null };
  await yo.post('/api/v1/me/weekly-check-in/answers').send(respuesta).expect(201);
  await yo.post('/api/v1/me/weekly-check-in/answers').send({ ...respuesta, date: '2020-01-05' }).expect(409); // VERSION_CONFLICT
  await yo.post('/api/v1/me/weekly-check-in/answers').send({ ...respuesta, extra: 1 }).expect(400); // UNKNOWN_FIELD
  await pro.post('/api/v1/me/weekly-check-in/answers').send(respuesta).expect(403);
});

it('TEST-CT: todo (status, código) observado está declarado para su operación; los éxitos coinciden con el contrato', () => {
  const noDeclaradas: string[] = [];
  const porOperacion = new Map<string, Set<string>>();
  for (const o of observadas) {
    const op = operacionDe(o.metodo, o.ruta);
    if (!op) {
      noDeclaradas.push(`${o.metodo.toUpperCase()} ${o.ruta} (operación fuera del contrato)`);
      continue;
    }
    const vistos = porOperacion.get(op.id) ?? new Set<string>();
    vistos.add(`${o.status}${o.codigo ? ` ${o.codigo}` : ''}`);
    porOperacion.set(op.id, vistos);
    if (o.status < 400) {
      if (!op.exitos.some((e) => e.status === o.status)) noDeclaradas.push(`${op.id}: éxito ${o.status} (declarados ${op.exitos.map((e) => e.status).join(', ')})`);
      continue;
    }
    const declarados = erroresDeclarados(op.id)[String(o.status)] ?? [];
    if (!o.codigo || !declarados.includes(o.codigo)) noDeclaradas.push(`${op.id}: ${o.status} ${o.codigo ?? '(sin ErrorEnvelope)'}`);
  }
  process.stdout.write(`${JSON.stringify({ prueba: 'TEST-CT', observadas: Object.fromEntries([...porOperacion].map(([k, v]) => [k, [...v].sort()])) })}\n`);
  expect(noDeclaradas).toEqual([]);
  expect([...porOperacion.keys()].filter((id) => EN_CONSTRUCCION.has(id))).toEqual([]);
  expect([...porOperacion.keys()].sort()).toEqual(OPERACIONES.map((o) => o.id).filter((id) => !EN_CONSTRUCCION.has(id)).sort());
});
