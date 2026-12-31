/**
 * Soporte e2e de WP-02: AppModule completo (guards + filtro + prefijo) con supertest contra PostgreSQL real
 * (07:1702). Solo datos sintéticos: correos en el dominio reservado `example.invalid` (RFC 2606) y credenciales
 * de prueba evidentemente ficticias.
 */
import type { INestApplication } from '@nestjs/common';
import { VERSION_VIGENTE, type Procedencia } from '@be/domain';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import request from 'supertest';
import { crearApp } from '../../apps/api/src/bootstrap';
import type { Entorno } from '../../apps/api/src/config/entorno';
import { EstadoDeCuentaService } from '../../apps/api/src/identidad/estado-de-cuenta.service';
import { PrismaService } from '../../apps/api/src/prisma/prisma.service';
import { RAIZ } from './soporte';

export const CREDENCIAL_SINTETICA = 'clave-sintetica-de-prueba-01';
export const OTRA_CREDENCIAL_SINTETICA = 'otra-clave-sintetica-de-prueba';

export function entornoDePrueba(cambios: Partial<Entorno> = {}): Entorno {
  return {
    appEnv: 'test',
    port: 0,
    databaseUrl: process.env.DATABASE_URL as string,
    corsAllowedOrigins: [],
    jwtSecret: 'secreto-sintetico-de-integracion-de-32-caracteres',
    costoBcrypt: 10,
    // Límites altos: las pruebas de límite usan su propia app con límites bajos.
    limites: {
      login: { maximo: 10_000, ventanaMs: 60_000 },
      loginPorIp: { maximo: 10_000, ventanaMs: 60_000 },
      loginPorIdentificador: { maximo: 10_000, ventanaMs: 60_000 },
      registro: { maximo: 10_000, ventanaMs: 60_000 },
      consultaProtegida: { maximo: 10_000, ventanaMs: 60_000 },
      invitacion: { maximo: 10_000, ventanaMs: 60_000 },
      reanudacion: { maximo: 10_000, ventanaMs: 60_000 },
      renovacion: { maximo: 30, ventanaMs: 900_000 },
      renovacionPorIp: { maximo: 10_000, ventanaMs: 60_000 },
      loginAdministrativo: { maximo: 10_000, ventanaMs: 60_000 },
      segundoFactor: { maximo: 10_000, ventanaMs: 60_000 },
      recuperacion: { maximo: 10_000, ventanaMs: 60_000 },
      recuperacionPorIp: { maximo: 10_000, ventanaMs: 60_000 },
      completarRecuperacion: { maximo: 10_000, ventanaMs: 60_000 },
      derechos: { maximo: 10_000, ventanaMs: 60_000 },
      maquina: { maximo: 10_000, ventanaMs: 60_000 },
      aperturaDeMaquina: { maximo: 10_000, ventanaMs: 60_000 },
    },
    saltosDeProxy: 0,
    caducidadDeSolicitudMs: 30 * 24 * 60 * 60 * 1000,
    demoProfesionales: [],
    // WP-08 D-H: por defecto, un proveedor que no responde. Una prueba que se olvide del proveedor falso recibe 503;
    // nunca hace una llamada real.
    proveedores: { openFoodFactsUrl: 'http://127.0.0.1:9', wgerUrl: 'http://127.0.0.1:9', presupuestoMs: 2_000 },
    // DL-120: los bytes de los medios, en la misma base de la prueba.
    mediosAlmacen: 'postgres',
    // DL-125: como el despliegue, sin exigir el acto EVIDENCIA_VISUAL. Su prueba levanta su propia app con la exigencia.
    evidenciaVisualExigida: false,
    // DL-133: sin canal de avisos y sin la ruta interna, salvo la prueba que los configura.
    avisos: { canal: 'desactivado', expoUrl: 'http://127.0.0.1:1', expoToken: null, presupuestoMs: 2000 },
    secretoDeTareas: null,
    // DL-138: sin client IDs, la familia GOO responde 503. La prueba de Google levanta su propia app con claves locales;
    // ninguna prueba consulta a Google.
    google: { clientIds: [], jwksUrl: 'http://127.0.0.1:9/certs', presupuestoMs: 2000 },
    // WP-ADMINISTRACION (DL-155): una clave sintética del segundo factor; la prueba de «no configurada» levanta su app sin ella.
    claveDelSegundoFactor: Buffer.alloc(32, 9),
    // UF-03 (DL-169): sin proveedor de correo, como hoy en test: rige la recuperación asistida. La prueba de la recuperación
    // levanta su app con un proveedor falso local; ninguna prueba manda un correo de verdad.
    correo: null,
    // UF-07 (DL-169): sin el canal de contacto, como hoy en test; la prueba del canal levanta su app con direcciones sintéticas.
    contacto: { soporte: null, privacidad: null },
    // DL-236: el informe de revisión apagado, como hoy; su prueba levanta su app con el interruptor prendido.
    informeDeRevision: { modo: 'APAGADO', profesionales: [] },
    ...cambios,
  };
}

/** `antesDeIniciar` permite montar middleware de observación (p. ej. el contract test) antes de las rutas. */
export async function appDePrueba(cambios: Partial<Entorno> = {}, antesDeIniciar?: (app: INestApplication) => void): Promise<INestApplication> {
  const app = await crearApp({
    entorno: entornoDePrueba(cambios),
    version: { aplicacion: '0.1.0', commit: 'integracion', construidoEn: null },
    directorioMigraciones: join(RAIZ, 'prisma', 'migrations'),
  });
  antesDeIniciar?.(app);
  await app.init();
  // Escucha en un puerto propio. Sin esto, supertest abre y cierra el servidor en cada request, y con requests
  // concurrentes las que siguen en vuelo reciben ECONNRESET: la prueba mediría el harness, no la API.
  await app.listen(0);
  return app;
}

/** Correo sintético único por prueba, en un dominio que nunca resuelve. */
export function correoSintetico(etiqueta: string): string {
  return `persona-${etiqueta}-${randomUUID().slice(0, 8)}@example.invalid`;
}

export function claveDeIdempotencia(): string {
  return `prueba-${randomUUID()}`;
}

/** Desde DL-138 toda alta declara la mayoría de edad (08 §24.7 a): las personas sintéticas de las pruebas son adultas. */
export const DECLARACION_DE_MAYORIA = { versionId: VERSION_VIGENTE.MAYORIA_DE_EDAD.id, declared: true } as const;

/**
 * Desde DL-169 (WP-USO-FINAL, UF-01) toda alta lleva el nombre: las cuentas sintéticas nacen con este. Es distintivo a
 * propósito, para que una prueba pueda exigir que no aparezca donde no tiene que aparecer (un aviso del teléfono, una
 * novedad para alguien sin vínculo). Una cuenta anterior, sin nombre, se arma con `cuentaAnteriorSinNombre`
 * (`soporte-nombre.ts`).
 */
export const NOMBRE_SINTETICO = 'Persona Sintética';

export function cuerpoDeRegistro(correo: string, credencial = CREDENCIAL_SINTETICA): Record<string, unknown> {
  return {
    registrationIntent: 'ADVISEE',
    identity: { localIdentifier: correo, localCredential: credencial },
    profile: { displayName: NOMBRE_SINTETICO },
    termsAcceptance: { versionId: VERSION_VIGENTE.TERMINOS.id },
    privacyAcknowledgement: { versionId: VERSION_VIGENTE.PRIVACIDAD_INFO.id },
    adultDeclaration: DECLARACION_DE_MAYORIA,
  };
}

export function registrar(app: INestApplication, correo: string, opciones: { clave?: string; superficie?: 'WEB' | 'APK'; credencial?: string } = {}) {
  const req = request(app.getHttpServer())
    .post('/api/v1/registrations')
    .set('Idempotency-Key', opciones.clave ?? claveDeIdempotencia());
  if (opciones.superficie) req.set('X-BE-Surface', opciones.superficie);
  return req.send(cuerpoDeRegistro(correo, opciones.credencial));
}

export function login(app: INestApplication, identificador: string, credencial = CREDENCIAL_SINTETICA, superficie?: 'WEB' | 'APK') {
  const req = request(app.getHttpServer()).post('/api/v1/auth/sessions');
  if (superficie) req.set('X-BE-Surface', superficie);
  return req.send({ method: 'LOCAL', identifier: identificador, credential: credencial });
}

/** Registra y devuelve el id de la identidad creada. */
export async function registrarOk(app: INestApplication, correo: string, superficie?: 'WEB' | 'APK'): Promise<string> {
  const res = await registrar(app, correo, { superficie }).expect(201);
  return res.body.data.identityId as string;
}

/** Inicia sesión y devuelve el access token. */
export async function tokenDe(app: INestApplication, correo: string, superficie?: 'WEB' | 'APK'): Promise<string> {
  const res = await login(app, correo, CREDENCIAL_SINTETICA, superficie).expect(201);
  return res.body.data.session.accessToken as string;
}

export function conSesion(app: INestApplication, token: string) {
  const servidor = app.getHttpServer();
  return {
    get: (ruta: string) => request(servidor).get(ruta).set('Authorization', `Bearer ${token}`),
    delete: (ruta: string) => request(servidor).delete(ruta).set('Authorization', `Bearer ${token}`),
    post: (ruta: string, clave = claveDeIdempotencia()) =>
      request(servidor).post(ruta).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', clave),
    /** PATCH con `expectedVersion`, sin Idempotency-Key (09v9:1051-1068). */
    patch: (ruta: string) => request(servidor).patch(ruta).set('Authorization', `Bearer ${token}`),
    put: (ruta: string, clave = claveDeIdempotencia()) =>
      request(servidor).put(ruta).set('Authorization', `Bearer ${token}`).set('Idempotency-Key', clave),
  };
}

/**
 * Una respuesta en texto, sin sus identificadores ni sus horas, para buscar en ella un dato que no tiene que estar. Un UUID
 * («201158c9-…») o los milisegundos de una hora («…:41.512Z») pueden contener los dígitos que se buscan, y la prueba
 * fallaba al azar (CI del 30/11: «158», la talla retenida, apareció dentro de un calculationId).
 */
export function sinIdsNiHoras(valor: unknown): string {
  return JSON.stringify(valor)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/g, '<hora>');
}

export function cuerpoDeCierre(cambios: Record<string, unknown> = {}): Record<string, unknown> {
  return { consequencesAcknowledgement: { versionId: VERSION_VIGENTE.CONSECUENCIAS_DE_CIERRE.id }, confirmed: true, ...cambios };
}

const PROCEDENCIA_DE_SERVICIO: Procedencia = {
  fuente: 'PROPIA',
  casoDeUso: 'PRUEBA',
  operacion: 'SERVICIO_INTERNO',
  superficie: null,
  requestId: null,
};

/** SuspenderCuenta / RestablecerCuenta: solo servicio interno (DL-020). */
export async function transicionPorServicio(
  app: INestApplication,
  identidadId: string,
  transicion: 'SuspenderCuenta' | 'RestablecerCuenta',
  motivo = 'motivo sintético de prueba',
) {
  const prisma = app.get(PrismaService);
  const servicio = app.get(EstadoDeCuentaService);
  const contexto =
    transicion === 'SuspenderCuenta'
      ? ({ transicion, actor: 'SERVICIO_INTERNO', fundamento: motivo } as const)
      : ({ transicion, actor: 'SERVICIO_INTERNO', resolucion: motivo } as const);
  return prisma.$transaction((tx: Prisma.TransactionClient) =>
    servicio.transicionar(tx, identidadId, contexto, { servicio: 'SERVICIO_INTERNO' }, PROCEDENCIA_DE_SERVICIO, new Date()),
  );
}

export function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

/**
 * `n` pedidos lanzados a la vez (sin esperar uno para mandar el siguiente), para probar lo que decide la base entre
 * escrituras simultáneas: una verificación previa en el servicio no alcanza entre dos transacciones.
 */
export function simultaneos<T>(n: number, pedido: (i: number) => PromiseLike<T>): Promise<T[]> {
  return Promise.all(Array.from({ length: n }, (_, i) => pedido(i)));
}

/** Estado y código de cada respuesta, ordenados: se comparan sin depender de cuál ganó. */
export function resumenDeRespuestas(respuestas: readonly { status: number; body: { error?: { code?: string } } }[]): string[] {
  return respuestas.map((r) => (r.status >= 400 ? `${r.status} ${r.body?.error?.code ?? ''}` : String(r.status))).sort();
}
