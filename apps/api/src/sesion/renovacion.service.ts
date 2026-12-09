import { Injectable, Logger } from '@nestjs/common';
import {
  CAPACIDAD_RENOVACION_DE_SESION,
  cuentaPermiteOperar,
  estadoDeLaRenovacion,
  RenovarSesionRequestSchema,
  vigenciaDeLaRenovacion,
  VENTANA_DE_RENOVACIONES_SIMULTANEAS_MS,
  type EstadoOperativoDeCuenta,
  type IniciarSesionResponse,
  type RenovarSesionResponse,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import type { ContextoDeSolicitud } from '../http/contexto';
import { errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { PrismaService } from '../prisma/prisma.service';
import { huellaDelSecreto, secretoAlAzar } from './secretos-de-sesion';
import { TokensService } from './tokens.service';

/**
 * DL-229 — La sesión de la APK se renueva sola mientras se usa (decisión de Dirección del 2026-12-07). Es el «refresh
 * rotativo» que el 07 prevé para la APK (07:789 y §43-bis: «SecureStore para APK»), con la rotación y la detección de
 * reuso que pide el BCP de OAuth para clientes públicos (RFC 9700 §4.14.2). Reusa la sesión de siempre: la misma fila, la
 * misma revocación, el mismo tokenVersion y el mismo guard. Lo nuevo es la cadena de secretos de `renovacion_de_sesion`.
 *
 * **Quién la recibe.** Solo una sesión común (PERSONAL) abierta desde la APK que declara `session-renewal-1`. La APK
 * anterior no la declara: su sesión sigue durando 12 h desde que entró, como siempre. El website sigue con la cookie de
 * reanudación (DL-147) y la sesión administrativa (8 h) no se renueva.
 *
 * **Qué da cada renovación.** Un token nuevo de la MISMA sesión, de 12 h, y la ventana de inactividad corrida a 7 días
 * desde ese momento. La ventana nunca pasa el tope absoluto desde el inicio de sesión (90 días, a ratificar): llegado el
 * tope no se renueva más, pero el último token dura sus 12 h, para no cortar un entrenamiento en el medio. Renovar no es
 * volver a autenticarse: el inicio de la sesión no cambia, así que lo sensible sigue pidiendo una sesión reciente (step-up).
 *
 * **La rotación, y por qué el siguiente secreto lo propone el teléfono.** Cada renovación presenta el secreto vigente y el
 * siguiente; el siguiente queda como vigente. Si la respuesta se pierde (el teléfono quedó sin red justo después), la APK
 * repite el MISMO par y recibe un token sin rotar de nuevo: un reintento nunca cierra la sesión. Un secreto ya reemplazado
 * que llega con otro siguiente es una copia: se revoca la sesión entera (`RENOVACION_REUTILIZADA`), con su cadena y sus
 * tokens. El siguiente lo genera el teléfono con su generador criptográfico, con la misma forma que los del servidor.
 *
 * **El servidor decide.** Una sesión finalizada, revocada, de otra superficie o clase, con otra versión de control o de una
 * cuenta que ya no opera no se renueva; vencida (7 días sin uso o el tope) responde `SESSION_EXPIRED`, lo demás
 * `SESSION_INVALID`, sin decir si el secreto existió. Cada renovación se audita (API-ACC-02-RENOVACION) y tiene dos cupos:
 * por secreto (30 cada 15 minutos, desde cualquier red) y por red (3000 cada 15 minutos, amplio).
 */
type Rechazo =
  | 'RENOVACION_DESCONOCIDA'
  | 'SESION_NO_ACTIVA'
  | 'SESION_VENCIDA_POR_INACTIVIDAD'
  | 'SESION_VENCIDA_POR_TOPE'
  | 'SESION_NO_VIGENTE'
  | 'RENOVACION_REUTILIZADA'
  | 'RENOVACION_SIMULTANEA'
  | 'SECRETO_SIGUIENTE_EN_USO';
type Resultado =
  | {
      readonly tipo: 'renovada';
      readonly identidadId: string;
      readonly sesionId: string;
      readonly version: number;
      readonly accesoHasta: Date;
      readonly renovableHasta: Date;
    }
  | { readonly tipo: 'rechazada'; readonly motivo: Rechazo; readonly identidadId: string | null; readonly sesionId: string | null };

export const OPERACION_DE_RENOVACION = 'API-ACC-02-RENOVACION';

@Injectable()
export class RenovacionService {
  private readonly registro = new Logger(RenovacionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly auditoria: AuditoriaService,
    private readonly limitador: LimitadorService,
  ) {}

  /**
   * Al abrir una sesión de la APK (API-ACC-02 y la familia GOO): si la APK declara `session-renewal-1`, el primer secreto,
   * en el cuerpo, y la sesión queda renovable. Su primer acceso es el de la sesión (12 h desde que entró). Si no se pudiera
   * guardar, la sesión sigue igual, sin renovación: vence a las 12 h, como antes de DL-229.
   */
  async emitir(respuesta: IniciarSesionResponse, ctx: ContextoDeSolicitud): Promise<IniciarSesionResponse> {
    if (ctx.superficie !== 'APK' || !ctx.capacidades.has(CAPACIDAD_RENOVACION_DE_SESION)) return respuesta;
    const sesionId = respuesta.data.session.id;
    const secreto = secretoAlAzar();
    let renovableHasta: Date;
    try {
      renovableHasta = await this.prisma.$transaction(async (tx) => {
        const [sesion] = await tx.$queryRaw<{ inicio: Date; expiraEn: Date }[]>`
          SELECT "momento_de_ocurrencia" AS "inicio", "expira_en" AS "expiraEn" FROM "sesion" WHERE "id" = ${sesionId}::uuid FOR SHARE`;
        if (!sesion) throw new Error('la sesión recién abierta no está');
        const vigencia = vigenciaDeLaRenovacion(sesion.inicio, sesion.inicio);
        await tx.renovacionDeSesion.create({
          data: { sesionId, huella: huellaDelSecreto(secreto), momentoDeRegistro: sesion.inicio, accesoHasta: sesion.expiraEn, renovableHasta: vigencia.renovableHasta },
        });
        return vigencia.renovableHasta;
      });
    } catch (e) {
      this.registro.warn(`sin renovación para la sesión (requestId ${ctx.requestId ?? '-'}): ${e instanceof Error ? e.message.slice(0, 200) : 'error'}`);
      return respuesta;
    }
    return {
      data: {
        ...respuesta.data,
        session: { ...respuesta.data.session, renewable: true, renewal: { secret: secreto, renewableUntil: renovableHasta.toISOString() } },
      },
    };
  }

  /** API-ACC-02-RENOVACION. Un rechazo es neutral: no dice si el secreto existió. */
  async renovar(cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<RenovarSesionResponse> {
    // Revisión del PR 378: un cupo amplio por red (muchas personas salen por la misma IP de la operadora o del gimnasio) y
    // otro por secreto, desde cualquier red.
    this.limitador.consumir('renovacionPorIp', ctx.direccionIp);
    if (ctx.superficie !== 'APK') throw errores.autenticacionRequerida();
    const pedido = validarCuerpo(RenovarSesionRequestSchema, cuerpo);
    this.limitador.consumir('renovacion', null, huellaDelSecreto(pedido.secret));
    if (pedido.secret === pedido.nextSecret) throw errores.solicitudInvalida([{ code: 'NEXT_SECRET_NOT_NEW', path: 'nextSecret' }]);

    const resultado = await this.prisma.$transaction((tx) => this.renovarEn(tx, huellaDelSecreto(pedido.secret), huellaDelSecreto(pedido.nextSecret), ctx));
    if (resultado.tipo === 'rechazada') {
      await this.auditoria.registrar({
        operacion: OPERACION_DE_RENOVACION,
        resultado: 'RECHAZO',
        motivo: resultado.motivo,
        actorId: resultado.identidadId,
        sujetoId: resultado.identidadId,
        recursoTipo: resultado.sesionId ? 'Sesion' : null,
        recursoId: resultado.sesionId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      });
      // Dos pedidos a la vez: un conflicto que se reintenta, sin revocar. Vencida se dice como tal, para que la APK explique
      // qué pasó; lo demás, como sesión no válida.
      if (resultado.motivo === 'RENOVACION_SIMULTANEA') throw errores.conflictoConcurrente();
      throw resultado.motivo === 'SESION_VENCIDA_POR_INACTIVIDAD' || resultado.motivo === 'SESION_VENCIDA_POR_TOPE' ? errores.sesionExpirada() : errores.sesionInvalida();
    }
    return {
      data: {
        session: {
          id: resultado.sesionId,
          expiresAt: resultado.accesoHasta.toISOString(),
          renewable: true,
          accessToken: this.tokens.firmar({ sub: resultado.identidadId, sid: resultado.sesionId, tv: resultado.version }, resultado.accesoHasta),
          tokenType: 'Bearer',
          renewableUntil: resultado.renovableHasta.toISOString(),
        },
        actor: { identityId: resultado.identidadId, accountOperationalState: 'OPERATIVA' },
      },
    };
  }

  /**
   * Dentro de una transacción: la sesión se bloquea (FOR UPDATE) para serializar las renovaciones de una misma sesión entre
   * sí y con su finalización o revocación. El éxito se audita en la misma transacción; el rechazo, afuera (y la revocación
   * por reuso queda hecha aunque el pedido se rechace).
   */
  private async renovarEn(tx: Prisma.TransactionClient, huella: string, huellaSiguiente: string, ctx: ContextoDeSolicitud): Promise<Resultado> {
    const presentada = await tx.renovacionDeSesion.findUnique({ where: { huella }, select: { id: true, sesionId: true, renovableHasta: true } });
    if (!presentada) return { tipo: 'rechazada', motivo: 'RENOVACION_DESCONOCIDA', identidadId: null, sesionId: null };
    const [sesion] = await tx.$queryRaw<{ identidadId: string; estado: string; superficie: string | null; clase: string; inicio: Date; version: number }[]>`
      SELECT "identidad_id" AS "identidadId", "estado"::text AS "estado", "superficie"::text AS "superficie", "clase"::text AS "clase",
             "momento_de_ocurrencia" AS "inicio", "version_de_control" AS "version"
        FROM "sesion" WHERE "id" = ${presentada.sesionId}::uuid FOR UPDATE`;
    const base = { identidadId: sesion?.identidadId ?? null, sesionId: presentada.sesionId };
    if (!sesion || sesion.estado !== 'ACTIVA' || sesion.superficie !== 'APK' || sesion.clase !== 'PERSONAL') return { tipo: 'rechazada', motivo: 'SESION_NO_ACTIVA', ...base };

    // Ya reemplazada: vale solo si la reemplazó el mismo siguiente que se presenta ahora y ese sigue vigente (la APK repite
    // el pedido cuya respuesta se perdió). Con otro siguiente, o con una cadena que ya siguió, es una copia: se revoca.
    const sucesora = await tx.renovacionDeSesion.findUnique({ where: { predecesoraId: presentada.id }, select: { id: true, huella: true, momentoDeRegistro: true, accesoHasta: true, renovableHasta: true } });
    if (sucesora) {
      const ultimaDeLaCadena = (await tx.renovacionDeSesion.count({ where: { predecesoraId: sucesora.id } })) === 0;
      const repetido = sucesora.huella === huellaSiguiente && ultimaDeLaCadena;
      // Revisión del PR 378: el mismo secreto con OTRO siguiente, segundos después de rotar y sin que la cadena haya
      // seguido, es casi seguro el mismo teléfono con dos pedidos a la vez: un conflicto que se reintenta, no una copia.
      if (!repetido && ultimaDeLaCadena && ctx.momentoDeRecepcion.getTime() - sucesora.momentoDeRegistro.getTime() < VENTANA_DE_RENOVACIONES_SIMULTANEAS_MS) {
        return { tipo: 'rechazada', motivo: 'RENOVACION_SIMULTANEA', ...base };
      }
      if (!repetido) {
        await tx.$executeRaw`
          UPDATE "sesion" SET "estado" = 'REVOCADA', "motivo_de_revocacion" = 'RENOVACION_REUTILIZADA',
                 "momento_de_finalizacion" = GREATEST(${ctx.momentoDeRecepcion}::timestamptz, "momento_de_ocurrencia")
           WHERE "id" = ${presentada.sesionId}::uuid AND "estado" = 'ACTIVA'`;
        return { tipo: 'rechazada', motivo: 'RENOVACION_REUTILIZADA', ...base };
      }
    }

    // La ventana del secreto que queda vigente (7 días sin uso) y el tope absoluto desde el inicio de sesión.
    const ventana = estadoDeLaRenovacion({ inicioDeLaSesion: sesion.inicio, renovableHasta: (sucesora ?? presentada).renovableHasta, ahora: ctx.momentoDeRecepcion });
    if (ventana !== 'vigente') return { tipo: 'rechazada', motivo: ventana === 'vencida-por-tope' ? 'SESION_VENCIDA_POR_TOPE' : 'SESION_VENCIDA_POR_INACTIVIDAD', ...base };
    const control = await tx.controlDeSesion.findUnique({ where: { identidadId: sesion.identidadId }, select: { version: true } });
    const [cuenta] = await tx.$queryRaw<{ estado: EstadoOperativoDeCuenta }[]>`
      SELECT "estado_operativo_de_cuenta" AS "estado" FROM "identidad" WHERE "id" = ${sesion.identidadId}::uuid FOR SHARE`;
    if (!control || control.version !== sesion.version || !cuenta || !cuentaPermiteOperar(cuenta.estado)) return { tipo: 'rechazada', motivo: 'SESION_NO_VIGENTE', ...base };

    // Un reintento devuelve lo que ya dio la renovación que se perdió; si no, la rotación: el siguiente queda vigente.
    // Revisión del PR 378: si el acceso de esa renovación ya venció (la app volvió horas después), el token se vuelve a
    // firmar desde ahora, sin una fila nueva en la cadena; el guard lo acepta hasta su vencimiento (`vencimientoEfectivo`).
    // Ese vencimiento va en segundos enteros, como en el token: es lo único que lo registra, y /me lo dice igual.
    const reintentoVencido = sucesora !== null && sucesora.accesoHasta.getTime() <= ctx.momentoDeRecepcion.getTime();
    const refirmado = () => new Date(Math.floor(vigenciaDeLaRenovacion(sesion.inicio, ctx.momentoDeRecepcion).accesoHasta.getTime() / 1000) * 1000);
    const vigencia = sucesora
      ? { accesoHasta: reintentoVencido ? refirmado() : sucesora.accesoHasta, renovableHasta: sucesora.renovableHasta }
      : vigenciaDeLaRenovacion(sesion.inicio, ctx.momentoDeRecepcion);
    if (!sucesora) {
      // El siguiente tiene que ser nuevo: una huella que ya está en alguna cadena no se vuelve a usar.
      if (await tx.renovacionDeSesion.findUnique({ where: { huella: huellaSiguiente }, select: { id: true } })) return { tipo: 'rechazada', motivo: 'SECRETO_SIGUIENTE_EN_USO', ...base };
      await tx.renovacionDeSesion.create({
        data: { sesionId: presentada.sesionId, predecesoraId: presentada.id, huella: huellaSiguiente, momentoDeRegistro: ctx.momentoDeRecepcion, accesoHasta: vigencia.accesoHasta, renovableHasta: vigencia.renovableHasta },
      });
    }
    await this.auditoria.registrar(
      {
        operacion: OPERACION_DE_RENOVACION,
        resultado: 'EXITO',
        motivo: sucesora ? 'REINTENTO' : null,
        actorId: sesion.identidadId,
        sujetoId: sesion.identidadId,
        recursoTipo: 'Sesion',
        recursoId: presentada.sesionId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: ctx.momentoDeRecepcion,
      },
      tx,
    );
    return { tipo: 'renovada', identidadId: sesion.identidadId, sesionId: presentada.sesionId, version: sesion.version, ...vigencia };
  }
}
