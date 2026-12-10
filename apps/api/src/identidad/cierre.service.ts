import { Inject, Injectable } from '@nestjs/common';
import {
  SolicitarCierreRequestSchema,
  vencimientoEfectivo,
  VENTANA_DE_STEP_UP_MS,
  type ContextoDeTransicionDeCuenta,
  type MotivoDeRechazoDeTransicion,
  type SolicitarCierreResponse,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { retirarAutorizacionDeHabitosPorCierre } from '../formularios/habitos-de-la-persona';
import { retirarAutorizacionDeResumenesPorCierre } from '../resumenes/resumenes-de-la-persona';
import { retirarHistoriaAnteriorPorCierre } from '../historia-anterior/autorizaciones';
import { retirarPropuestasPendientesDelTitular } from '../formularios/propuestas-del-titular';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { ALMACEN_DE_MEDIOS, type AlmacenDeMedios } from '../medios/almacen-de-medios';
import { bloquearCertificados } from '../medios/cerrojos-de-la-cuenta';
import { bloquearFotoDePerfil, suprimirFotoDePerfil } from '../medios/fotos-de-perfil';
import { retirarLosPermisosPorCierre } from '../fotos-de-chequeo/persistencia';
import { MediosService } from '../medios/medios.service';
import { validarCuerpo } from '../http/validacion';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { extraerBearer, TokensService, vencimientoDelToken } from '../sesion/tokens.service';
import { SolicitudesService } from '../vinculo/solicitudes.service';
import { VinculosService } from '../vinculo/vinculos.service';
import { EstadoDeCuentaService } from './estado-de-cuenta.service';

const OPERACION = 'API-ACC-P1-03';

/**
 * UC-P27 / RF-069 — Solicitar cierre de cuenta (API-ACC-P1-03, P1). Cierre síncrono (DEUDA_LEGAJO DL-016):
 * en una transacción, CerrarCuenta (06 §5.7.4) + efectos §5.8 + SolicitudDeCierreDeCuenta + auditoría.
 * AuthN SESSION_STEP_UP = sesión autenticada hace ≤ 10 min (DL-017).
 */
@Injectable()
export class CierreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly estadoDeCuenta: EstadoDeCuentaService,
    private readonly vinculos: VinculosService,
    private readonly solicitudes: SolicitudesService,
    @Inject(ALMACEN_DE_MEDIOS) private readonly almacen: AlmacenDeMedios,
    private readonly medios: MediosService,
  ) {}

  async solicitar(
    encabezadoAuthorization: string | undefined,
    cuerpo: unknown,
    claveDeIdempotencia: string | undefined,
    ctx: ContextoDeSolicitud,
  ): Promise<ResultadoIdempotente> {
    if (!IdempotenciaService.claveValida(claveDeIdempotencia)) {
      throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    }
    const autenticacion = await this.autenticar(encabezadoAuthorization, claveDeIdempotencia);
    const solicitud = validarCuerpo(SolicitarCierreRequestSchema, cuerpo);
    const huella = IdempotenciaService.huella(solicitud);
    if (autenticacion.tipo === 'replay') {
      // Mismo contrato que IdempotenciaService: misma key con otro request lógico → 409, nunca el resultado guardado.
      if (autenticacion.huella !== huella) throw errores.claveDeIdempotenciaReutilizada();
      return autenticacion.resultado;
    }
    const actor = autenticacion.actor;
    const procedencia = procedenciaDe(ctx, 'UC-P27', OPERACION);

    try {
      return await this.idempotencia.ejecutar(
        { operacion: OPERACION, ambito: actor.identidadId, clave: claveDeIdempotencia, huella },
        async (tx) => {
          const contexto: ContextoDeTransicionDeCuenta = {
            transicion: 'CerrarCuenta',
            actor: 'TITULAR',
            sesionDelTitularValida: true, // el guard de sesión ya verificó sesión ACTIVA del titular
            autenticacionReciente: ctx.momentoDeRecepcion.getTime() - actor.momentoDeAutenticacion.getTime() <= VENTANA_DE_STEP_UP_MS,
            versionDeConsecuenciasPresentada: solicitud.consequencesAcknowledgement.versionId,
            confirmacionExplicita: solicitud.confirmed === true,
          };
          const evaluacion = await this.estadoDeCuenta.transicionar(
            tx,
            actor.identidadId,
            contexto,
            { identidadId: actor.identidadId },
            procedencia,
            ctx.momentoDeRecepcion,
          );
          if (!evaluacion.permitida) throw errorDeRechazo(evaluacion.motivo);

          // REG-06-24 inc. 5 y 08 §14.1: en esta misma transacción, el cierre invalida las solicitudes pendientes y
          // finaliza los vínculos por eventos (FinalizarAlcance con actor sistema y motivo CIERRE_DE_CUENTA). Primero las
          // solicitudes: una aceptación concurrente espera ese bloqueo y después ya no encuentra nada que aceptar. Los
          // consentimientos quedan como evidencia (REG-06-52). Cierra DEUDA_LEGAJO DL-018 (TEST-AUTH-013 a).
          await this.solicitudes.invalidarPorCierre(tx, actor.identidadId, procedencia, ctx.momentoDeRecepcion);
          await this.vinculos.finalizarPorCierre(tx, actor.identidadId, procedencia);
          // Lo que un profesional cargó y la persona nunca confirmó se borra (DL-164 D-6): con la cuenta cerrada ya no
          // lo va a poder confirmar ni descartar. Después de los vínculos: una confirmación concurrente espera su PDP y
          // después ya no encuentra nada pendiente. Si la persona es profesional, lo que ella cargó para otros queda en
          // manos de cada persona, que lo puede descartar (API-FRI-08 no pasa por el PDP).
          await retirarPropuestasPendientesDelTitular(tx, {
            titularId: actor.identidadId,
            actorId: actor.identidadId,
            procedencia,
            // Hora de la base, no la de llegada: la propuesta se cargó con la de la base y el CHECK `resuelta_en >= cargada_en`
            // no admite que un reloj de Node atrasado deje el retiro antes (prisma/concurrencia.ts).
            momento: await momentoDeLaBase(tx),
          });
          // DL-165 D-9 (FR-10; §4.5): cerrar la cuenta retira la autorización para compartir sus hábitos. Al final, con el
          // cerrojo de la autorización: una lectura de API-HBT-05 que empieza después ya la ve retirada.
          // Los pedidos de acceso pendientes se resuelven con la hora de la base: `resuelto_en >= pedido_en` y el pedido nació con ella.
          await retirarAutorizacionDeHabitosPorCierre(tx, { personaId: actor.identidadId, procedencia, momento: await momentoDeLaBase(tx) });
          // DL-163 D-13, ampliada (TB-55): también la de lo de otras áreas, con su cerrojo, después de la de los hábitos.
          await retirarAutorizacionDeResumenesPorCierre(tx, { personaId: actor.identidadId, procedencia, momento: await momentoDeLaBase(tx) });
          // DL-175 (WP-HISTORIA-ANTERIOR): y cada autorización de su historia anterior, con su cerrojo, al final. La hora del
          // retiro es la de la base con el cerrojo tomado, no la de llegada (prisma/concurrencia.ts): una lectura que estaba en
          // curso queda antes del retiro también en el tiempo.
          await retirarHistoriaAnteriorPorCierre(tx, { personaId: actor.identidadId, procedencia });
          // DL-219: la foto de perfil se suprime con la cuenta (08:451): se borran sus bytes y queda el registro, en el
          // registro de supresiones. Con su cerrojo: una subida que termina a la vez espera y después ya no reemplaza nada.
          await bloquearFotoDePerfil(tx, actor.identidadId);
          await suprimirFotoDePerfil(tx, this.almacen, actor.identidadId, {
            motivo: 'CIERRE_DE_CUENTA',
            fundamento: '08:451 · 06 §5.8 · DL-219 · la foto de perfil, suprimida al cerrar la cuenta',
            ejecutor: OPERACION,
          });
          // DL-235: el permiso de las fotos de chequeo se retira con cada profesional, y sus fotos se borran de verdad (08:451):
          // se borran los bytes y queda el registro de cada una. Con el cerrojo de sus fotos: una lectura del profesional que
          // empieza después ya no encuentra nada.
          await retirarLosPermisosPorCierre(tx, { personaId: actor.identidadId, procedencia, momento: await momentoDeLaBase(tx) });
          await this.medios.suprimirFotosDeChequeoDeLaPersona(tx, actor.identidadId, {
            sujetoId: actor.identidadId,
            motivo: 'CIERRE_DE_CUENTA',
            fundamento: '08:451 · 06 §5.8 · DL-235 · las fotos de chequeo, suprimidas al cerrar la cuenta',
            ejecutor: OPERACION,
          });
          // DL-218: y los certificados de sus pedidos para ser profesional, citados o no (08:451): se borran los bytes y
          // queda el registro de cada uno. El pedido sigue citándolo, sin el archivo. Con su cerrojo (revisión de código de
          // #365): una subida que termina a la vez espera y después encuentra la cuenta cerrada.
          await bloquearCertificados(tx, actor.identidadId);
          const certificados = await tx.medio.findMany({
            where: { propietarioId: actor.identidadId, finalidad: 'CERTIFICADO_PROFESIONAL', estado: 'DISPONIBLE' },
            select: { id: true },
          });
          await this.medios.suprimirCertificados(
            tx,
            certificados.map((c) => c.id),
            { sujetoId: actor.identidadId, actorId: actor.identidadId, motivo: 'CIERRE_DE_CUENTA', fundamento: '08:451 · 06 §5.8 · DL-218 · el certificado, suprimido al cerrar la cuenta', ejecutor: OPERACION },
            ctx,
          );

          const registrada = await tx.solicitudDeCierreDeCuenta.create({
            data: {
              identidadId: actor.identidadId,
              actorId: actor.identidadId,
              versionDeConsecuenciasId: solicitud.consequencesAcknowledgement.versionId,
              procedencia: procedencia as unknown as Prisma.InputJsonValue,
              momentoDeOcurrencia: ctx.momentoDeRecepcion,
            },
          });
          await this.auditoria.registrar(
            {
              operacion: OPERACION,
              resultado: 'EXITO',
              actorId: actor.identidadId,
              sujetoId: actor.identidadId,
              recursoTipo: 'SolicitudDeCierreDeCuenta',
              recursoId: registrada.id,
              superficie: ctx.superficie,
              requestId: ctx.requestId,
              momentoDeOcurrencia: ctx.momentoDeRecepcion,
            },
            tx,
          );
          const respuesta: SolicitarCierreResponse = {
            data: {
              id: registrada.id,
              identityId: actor.identidadId,
              accountOperationalState: 'CERRADA',
              requestedAt: registrada.momentoDeOcurrencia.toISOString(),
            },
          };
          return { estadoHttp: 201, cuerpo: respuesta as unknown as Prisma.InputJsonValue };
        },
      );
    } catch (e) {
      if (e instanceof ErrorDeApi) {
        await this.auditoria.registrar({
          operacion: OPERACION,
          resultado: 'RECHAZO',
          motivo: e.code,
          actorId: actor.identidadId,
          sujetoId: actor.identidadId,
          superficie: ctx.superficie,
          requestId: ctx.requestId,
          momentoDeOcurrencia: ctx.momentoDeRecepcion,
        });
      }
      throw e;
    }
  }

  /**
   * SESSION normal, con una sola excepción: si la sesión fue revocada por ESTE cierre (motivo CIERRE_DE_CUENTA) y
   * existe el registro de idempotencia de la misma key, se devuelve el mismo resultado (09v7 T07/T08: un POST con
   * Idempotency-Key se reintenta ante incertidumbre de red). Cualquier otro caso responde como el guard SESSION.
   */
  private async autenticar(
    encabezado: string | undefined,
    clave: string,
  ): Promise<{ tipo: 'actor'; actor: ActorAutenticado } | { tipo: 'replay'; huella: string; resultado: ResultadoIdempotente }> {
    const token = extraerBearer(encabezado);
    if (!token) throw errores.autenticacionRequerida();
    const reclamos = this.tokens.verificar(token);
    const sesion = await this.prisma.sesion.findUnique({
      where: { id: reclamos.sid },
      select: {
        identidadId: true,
        estado: true,
        motivoDeRevocacion: true,
        expiraEn: true,
        momentoDeOcurrencia: true,
        versionDeControl: true,
        clase: true,
        // DL-229: como en SesionGuard, una sesión renovada vale hasta el último acceso de su cadena.
        renovaciones: { orderBy: { accesoHasta: 'desc' }, take: 1, select: { accesoHasta: true, renovableHasta: true } },
        identidad: { select: { estadoOperativoDeCuenta: true, controlDeSesion: { select: { version: true } } } },
      },
    });
    if (!sesion || sesion.identidadId !== reclamos.sub) throw errores.sesionInvalida();
    // WP-ADMINISTRACION (DL-155): como en SesionGuard, una sesión administrativa no sirve fuera de la consola.
    if (sesion.clase !== 'PERSONAL') throw errores.sesionInvalida();

    if (sesion.estado === 'REVOCADA' && sesion.motivoDeRevocacion === 'CIERRE_DE_CUENTA') {
      const previo = await this.prisma.registroDeIdempotencia.findUnique({
        where: { operacion_ambito_clave: { operacion: OPERACION, ambito: sesion.identidadId, clave } },
      });
      if (previo) {
        return { tipo: 'replay', huella: previo.huella, resultado: { estadoHttp: previo.estadoHttp, cuerpo: previo.cuerpo as Prisma.InputJsonValue } };
      }
      throw errores.sesionRevocada();
    }
    if (sesion.estado !== 'ACTIVA') throw errores.sesionRevocada();
    const expiraEn = vencimientoEfectivo(sesion.expiraEn, sesion.renovaciones[0], vencimientoDelToken(reclamos));
    if (expiraEn.getTime() <= Date.now()) throw errores.sesionExpirada();
    const version = sesion.identidad.controlDeSesion?.version;
    if (version !== reclamos.tv || sesion.versionDeControl !== reclamos.tv) throw errores.sesionRevocada();
    if (sesion.identidad.estadoOperativoDeCuenta !== 'OPERATIVA') throw errores.sesionRevocada();
    return {
      tipo: 'actor',
      actor: {
        identidadId: sesion.identidadId,
        sesionId: reclamos.sid,
        momentoDeAutenticacion: sesion.momentoDeOcurrencia,
        expiraEn,
        // UF-11: el cierre es de la persona sobre su propia cuenta; con este actor no se hace nada como profesional.
        segundoFactor: { estado: 'NO_REQUERIDO' },
      },
    };
  }
}

function errorDeRechazo(motivo: MotivoDeRechazoDeTransicion): ErrorDeApi {
  switch (motivo) {
    case 'STEP_UP_REQUERIDO':
      return errores.stepUpRequerido();
    case 'CONSECUENCIAS_NO_PRESENTADAS':
      return errores.validacionFallida([{ code: 'CONSEQUENCES_NOT_PRESENTED', path: 'consequencesAcknowledgement.versionId' }]);
    case 'SIN_CONFIRMACION_EXPLICITA':
      return errores.validacionFallida([{ code: 'EXPLICIT_CONFIRMATION_REQUIRED', path: 'confirmed' }]);
    case 'SESION_NO_VALIDA':
      return errores.sesionInvalida();
    default:
      return errores.transicionNoPermitida();
  }
}
