import { Injectable } from '@nestjs/common';
import {
  AbrirSesionDeConexionRequestSchema,
  actuaComoProfesional,
  CrearClaveDeConexionRequestSchema,
  DIAS_DE_LA_CLAVE_DE_CONEXION,
  FORMA_DE_LA_CLAVE_DE_CONEXION,
  MAXIMO_DE_CLAVES_DE_CONEXION,
  PREFIJO_DE_LA_CLAVE_DE_CONEXION,
  VENTANA_DE_STEP_UP_MS,
  type ClaveDeConexion,
  type ClaveDeConexionCreadaResponse,
  type ClavesDeConexionResponse,
  type IniciarSesionResponse,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores, type ErrorDeApi } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { LimitadorService } from '../plataforma/limitador.service';
import { PrismaService } from '../prisma/prisma.service';
import { huellaDelSecreto, secretoAlAzar } from '../sesion/secretos-de-sesion';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { SesionService } from '../sesion/sesion.service';

type Tx = Prisma.TransactionClient;
type Lector = Pick<Tx, 'claveDeConexion'>;

/** Corta la transacción con el rechazo que hay que auditar. */
class Rechazo extends Error {
  constructor(
    readonly error: ErrorDeApi,
    readonly motivo: string,
  ) {
    super(motivo);
  }
}

/**
 * DL-262 · Las claves de conexión (familia CNX): entrar desde un asistente sin la contraseña ni la cuenta de Google.
 * - **Crear una** pide ser profesional y una entrada de los últimos 10 minutos (DL-017). La clave viaja una vez; la base guarda su huella.
 * - **Quitarla** cierra también las sesiones que abrió. Cerrar todas las sesiones, cambiar la contraseña con un código, o que se
 *   suspenda o se cierre la cuenta las quita todas (`revocarSesiones`).
 * - **Con la clave** se abre una sesión de una hora, de la clase CONEXION: `SesionGuard` la deja pasar solo a lo de
 *   `LO_QUE_PUEDE_UNA_CONEXION`. Una clave que no existe, quitada o vencida responde el mismo 401 que una contraseña equivocada.
 */
@Injectable()
export class ConexionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sesiones: SesionService,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-CNX-01. */
  async listar(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<ClavesDeConexionResponse> {
    return { data: await this.lasDe(this.prisma, actor.identidadId, ctx.momentoDeRecepcion) };
  }

  /** API-CNX-02. Sin Idempotency-Key: repetir la respuesta obligaría a guardar la clave. Si se pierde, se quita y se crea otra. */
  async crear(actor: ActorAutenticado, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ClaveDeConexionCreadaResponse> {
    const OPERACION = 'API-CNX-02';
    const pedido = validarCuerpo(CrearClaveDeConexionRequestSchema, cuerpo);
    if (!actuaComoProfesional(actor.segundoFactor)) {
      return this.rechazar(OPERACION, errores.segundoFactorRequerido(`SEGUNDO_FACTOR_${actor.segundoFactor.estado}`), actor, ctx, `MFA_REQUERIDO:${actor.segundoFactor.estado}`);
    }
    if (ctx.momentoDeRecepcion.getTime() - actor.momentoDeAutenticacion.getTime() > VENTANA_DE_STEP_UP_MS) {
      return this.rechazar(OPERACION, errores.stepUpRequerido(), actor, ctx, 'ENTRADA_NO_RECIENTE');
    }
    const secret = `${PREFIJO_DE_LA_CLAVE_DE_CONEXION}${secretoAlAzar()}`;
    const ahora = ctx.momentoDeRecepcion;
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        // Dos altas a la vez se ordenan: la segunda ya cuenta la primera. Serializa también con el cierre y la suspensión.
        await tx.$queryRaw`SELECT 1 FROM "identidad" WHERE "id" = ${actor.identidadId}::uuid FOR NO KEY UPDATE`;
        const sesion = await tx.sesion.findUnique({ where: { id: actor.sesionId }, select: { estado: true } });
        if (sesion?.estado !== 'ACTIVA') throw new Rechazo(errores.sesionRevocada(), 'SESION_YA_NO_ACTIVA');
        if ((await tx.perfilProfesional.count({ where: { identidadId: actor.identidadId } })) === 0) throw new Rechazo(errores.accionNoPermitida(), 'SIN_PERFIL_PROFESIONAL');
        if ((await tx.claveDeConexion.count({ where: { identidadId: actor.identidadId, momentoDeRevocacion: null, venceEn: { gt: ahora } } })) >= MAXIMO_DE_CLAVES_DE_CONEXION) {
          throw new Rechazo(errores.validacionFallida([{ code: 'TOO_MANY_CONNECTION_KEYS', path: '' }]), 'MAXIMO_DE_CLAVES');
        }
        const creada = await tx.claveDeConexion.create({
          data: {
            identidadId: actor.identidadId,
            nombre: pedido.name,
            huella: huellaDelSecreto(secret),
            terminacion: secret.slice(-4),
            alcance: pedido.canSave ? 'CONSULTA_Y_GUARDA' : 'CONSULTA',
            momentoDeRegistro: ahora,
            venceEn: new Date(ahora.getTime() + DIAS_DE_LA_CLAVE_DE_CONEXION * 24 * 60 * 60 * 1000),
          },
          select: { id: true },
        });
        await this.anotar(OPERACION, 'EXITO', actor.identidadId, ctx, { recursoId: creada.id }, tx);
        return creada.id;
      });
      const key = (await this.lasDe(this.prisma, actor.identidadId, ahora)).find((c) => c.keyId === id);
      if (!key) throw errores.sesionRevocada(); // Se quitaron todas justo después de crearla.
      return { data: { key, secret } };
    } catch (e) {
      if (e instanceof Rechazo) return this.rechazar(OPERACION, e.error, actor, ctx, e.motivo);
      throw e;
    }
  }

  /** API-CNX-03. Quitar una ya quitada responde lo mismo; una ajena o inexistente, 404. */
  async quitar(actor: ActorAutenticado, claveId: string, ctx: ContextoDeSolicitud): Promise<ClavesDeConexionResponse> {
    const OPERACION = 'API-CNX-03';
    const id = esUuid(claveId) ? claveId.toLowerCase() : null;
    if (!id || (await this.prisma.claveDeConexion.count({ where: { id, identidadId: actor.identidadId } })) === 0) {
      return this.rechazar(OPERACION, errores.recursoNoEncontrado(), actor, ctx, 'CLAVE_NO_ENCONTRADA');
    }
    await this.prisma.$transaction(async (tx) => {
      // Primero la clave: una sesión que se está abriendo con ella termina antes, y entra en las que se cierran acá.
      const quitadas = await tx.$executeRaw`
        UPDATE "clave_de_conexion" SET "momento_de_revocacion" = GREATEST(${ctx.momentoDeRecepcion}::timestamptz, "momento_de_registro")
         WHERE "id" = ${id}::uuid AND "momento_de_revocacion" IS NULL`;
      if (quitadas === 0) return;
      await tx.$executeRaw`
        UPDATE "sesion" SET "estado" = 'REVOCADA', "motivo_de_revocacion" = 'CLAVE_DE_CONEXION_QUITADA',
               "momento_de_finalizacion" = GREATEST(${ctx.momentoDeRecepcion}::timestamptz, "momento_de_ocurrencia")
         WHERE "estado" = 'ACTIVA' AND "id" IN (SELECT "sesion_id" FROM "sesion_de_conexion" WHERE "clave_id" = ${id}::uuid)`;
      await this.anotar(OPERACION, 'EXITO', actor.identidadId, ctx, { recursoId: id }, tx);
    });
    return this.listar(actor, ctx);
  }

  /** API-CNX-04 — PUBLIC: autentica con la clave. La respuesta es la de API-ACC-02. */
  async abrirSesion(cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<IniciarSesionResponse> {
    const OPERACION = 'API-CNX-04';
    // La clave tiene 256 bits al azar: alcanza con el cupo por red.
    this.limitador.consumir('loginPorIp', ctx.direccionIp);
    const { key } = validarCuerpo(AbrirSesionDeConexionRequestSchema, cuerpo);
    const clave = FORMA_DE_LA_CLAVE_DE_CONEXION.test(key) ? await this.prisma.claveDeConexion.findUnique({ where: { huella: huellaDelSecreto(key) }, select: { id: true, identidadId: true } }) : null;
    const rechazar = async (motivo: string): Promise<never> => {
      await this.anotar(OPERACION, 'RECHAZO', null, ctx, { motivo, sujetoId: clave?.identidadId ?? null, recursoId: clave?.id ?? null });
      throw errores.credencialesInvalidas();
    };
    if (!clave) return rechazar('CLAVE_INEXISTENTE');
    try {
      const abierta = await this.prisma.$transaction(async (tx) => {
        // Primero la cuenta (la bloquea `abrirEn`) y después la clave, en el mismo orden que el cierre y la suspensión.
        const sesion = await this.sesiones.abrirEn(tx, clave.identidadId, ctx, OPERACION, 'CONEXION');
        if ('estado' in sesion) throw new Rechazo(errores.credencialesInvalidas(), `CUENTA_${sesion.estado}`);
        const [vale] = await tx.$queryRaw<{ vigente: boolean }[]>`
          SELECT "momento_de_revocacion" IS NULL AND "vence_en" > ${ctx.momentoDeRecepcion}::timestamptz AS "vigente"
            FROM "clave_de_conexion" WHERE "id" = ${clave.id}::uuid FOR SHARE`;
        if (!vale?.vigente) throw new Rechazo(errores.credencialesInvalidas(), 'CLAVE_QUITADA_O_VENCIDA');
        await tx.sesionDeConexion.create({ data: { sesionId: sesion.sesionId, claveId: clave.id, momentoDeRegistro: ctx.momentoDeRecepcion } });
        return sesion;
      });
      return this.sesiones.respuesta(clave.identidadId, abierta);
    } catch (e) {
      if (e instanceof Rechazo) return rechazar(e.motivo);
      throw e;
    }
  }

  /** Las que no se quitaron, la más nueva primero. */
  private async lasDe(db: Lector, identidadId: string, ahora: Date): Promise<ClaveDeConexion[]> {
    const filas = await db.claveDeConexion.findMany({
      where: { identidadId, momentoDeRevocacion: null },
      orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        nombre: true,
        terminacion: true,
        alcance: true,
        momentoDeRegistro: true,
        venceEn: true,
        sesiones: { orderBy: { momentoDeRegistro: 'desc' }, take: 1, select: { momentoDeRegistro: true } },
      },
    });
    return filas.map((f) => ({
      keyId: f.id,
      name: f.nombre,
      ending: f.terminacion,
      canSave: f.alcance === 'CONSULTA_Y_GUARDA',
      state: f.venceEn > ahora ? 'ACTIVE' : 'EXPIRED',
      createdAt: f.momentoDeRegistro.toISOString(),
      expiresAt: f.venceEn.toISOString(),
      lastUsedAt: f.sesiones[0]?.momentoDeRegistro.toISOString() ?? null,
    }));
  }

  private async rechazar(operacion: string, error: ErrorDeApi, actor: ActorAutenticado, ctx: ContextoDeSolicitud, motivo: string): Promise<never> {
    await this.anotar(operacion, 'RECHAZO', actor.identidadId, ctx, { motivo });
    throw error;
  }

  private anotar(
    operacion: string,
    resultado: 'EXITO' | 'RECHAZO',
    actorId: string | null,
    ctx: ContextoDeSolicitud,
    { motivo = null, sujetoId = actorId, recursoId = null }: { motivo?: string | null; sujetoId?: string | null; recursoId?: string | null },
    tx?: Tx,
  ): Promise<unknown> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId, recursoTipo: 'ClaveDeConexion', recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      tx,
    );
  }
}
