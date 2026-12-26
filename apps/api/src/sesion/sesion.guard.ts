import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import {
  cuentaPermiteOperar,
  estadoDelSegundoFactorDelProfesional,
  puedeConUnaConexion,
  SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO,
  vencimientoEfectivo,
  type EstadoDelSegundoFactorDelProfesional,
  type EstadoOperativoDeCuenta,
} from '@be/domain';
import type { Request } from 'express';
import { errores } from '../http/errores';
import { PrismaService } from '../prisma/prisma.service';
import { METODO_API } from '../administracion/sesion-administrativa.guard';
import { anotarLaSesionDelPedido } from './sesion-de-la-solicitud';
import { extraerBearer, TokensService, vencimientoDelToken } from './tokens.service';

/** Actor autenticado. Sale siempre del token verificado + la base, nunca del cliente (07:883-897). */
export interface ActorAutenticado {
  readonly identidadId: string;
  readonly sesionId: string;
  readonly momentoDeAutenticacion: Date;
  readonly expiraEn: Date;
  /**
   * UF-11 (DL-169): el segundo factor del profesional en esta sesión, leído de la base en este pedido. Sin perfil
   * profesional, NO_REQUERIDO; desde DL-177 (2026-11-18), también con él, mientras la política no lo exija. Lo
   * profesional lo pregunta con `puedeActuarComoProfesional` (sesion-de-la-solicitud.ts).
   */
  readonly segundoFactor: EstadoDelSegundoFactorDelProfesional;
}

export type SolicitudAutenticada = Request & { actor?: ActorAutenticado };

/**
 * AuthN `SESSION` (09v7 T14): «Sesión activa y cuenta operativa». Se evalúa en CADA request contra la base, así
 * la revocación afecta «la siguiente request» (09v7 T15) aunque el token no haya expirado (07:2977, TEST-AUTH-012).
 */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService, private readonly tokens: TokensService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<SolicitudAutenticada>();
    const token = extraerBearer(req.get('authorization'));
    if (!token) throw errores.autenticacionRequerida();
    const reclamos = this.tokens.verificar(token);

    const sesion = await this.prisma.sesion.findUnique({
      where: { id: reclamos.sid },
      select: {
        identidadId: true,
        estado: true,
        expiraEn: true,
        momentoDeOcurrencia: true,
        versionDeControl: true,
        clase: true,
        // DL-262: la clave con la que se abrió una sesión de conexión.
        conexion: { select: { clave: { select: { alcance: true, momentoDeRevocacion: true } } } },
        // DL-229: el último acceso que dio la cadena de renovación de una sesión de la APK (ninguno, si no es renovable).
        renovaciones: { orderBy: { accesoHasta: 'desc' }, take: 1, select: { accesoHasta: true, renovableHasta: true } },
        // UF-11: el segundo factor de esta sesión y lo que lo decide (perfil profesional y autenticador activo).
        segundoFactor: { select: { verificadoEn: true, metodo: true } },
        identidad: {
          select: {
            estadoOperativoDeCuenta: true,
            controlDeSesion: { select: { version: true } },
            perfilProfesional: { select: { id: true } },
            factoresTotp: { where: { estado: 'ACTIVO' }, select: { id: true } },
          },
        },
      },
    });
    if (!sesion || sesion.identidadId !== reclamos.sub) throw errores.sesionInvalida();
    if (sesion.estado !== 'ACTIVA') throw errores.sesionRevocada();
    // WP-ADMINISTRACION (DL-155): una sesión administrativa solo sirve en la consola de Administración (su propio guard).
    // Acá es una sesión que no vale: el administrador no opera como persona ni como profesional, ni lee datos de salud.
    if (sesion.clase === 'ADMINISTRATIVA') throw errores.sesionInvalida();
    // DL-229: una sesión renovada vale hasta el último acceso que dio su cadena (o el del token que se volvió a firmar en
    // un reintento); la fila de la sesión no cambia.
    const expiraEn = vencimientoEfectivo(sesion.expiraEn, sesion.renovaciones[0], vencimientoDelToken(reclamos));
    if (expiraEn.getTime() <= Date.now()) throw errores.sesionExpirada();
    const versionVigente = sesion.identidad.controlDeSesion?.version;
    if (versionVigente !== reclamos.tv || sesion.versionDeControl !== reclamos.tv) throw errores.sesionRevocada();
    // INV-06-28 / REG-06-23: SUSPENDIDA y CERRADA no operan, aunque la sesión siga marcada ACTIVA.
    if (!cuentaPermiteOperar(sesion.identidad.estadoOperativoDeCuenta as EstadoOperativoDeCuenta)) throw errores.sesionRevocada();
    // DL-262: una sesión de conexión llega solo a lo de su lista. Todo lo demás, también lo que se sume después, queda afuera.
    if (sesion.clase !== 'PERSONAL') {
      const clave = sesion.conexion?.clave;
      if (!clave || clave.momentoDeRevocacion) throw errores.sesionRevocada();
      if (!puedeConUnaConexion(req.method, rutaDeLaApi(req), clave.alcance === 'CONSULTA_Y_GUARDA')) throw errores.accionNoPermitida();
    }

    // DL-177: hoy el profesional entra solo con su contraseña (o Google); la política la fija el dominio, no el cliente.
    const segundoFactor = estadoDelSegundoFactorDelProfesional({
      exigido: SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO,
      esProfesional: sesion.identidad.perfilProfesional !== null,
      inicioDeLaSesion: sesion.momentoDeOcurrencia,
      verificadoEn: sesion.segundoFactor?.verificadoEn ?? null,
      metodo: sesion.segundoFactor?.metodo ? METODO_API[sesion.segundoFactor.metodo] : null,
      tieneAutenticadorActivo: sesion.identidad.factoresTotp.length > 0,
      ahora: new Date(),
    });
    req.actor = {
      identidadId: sesion.identidadId,
      sesionId: reclamos.sid,
      momentoDeAutenticacion: sesion.momentoDeOcurrencia,
      expiraEn,
      segundoFactor,
    };
    // UF-11: lo profesional de este pedido se decide con esto (el PDP, las áreas y las listas del profesional).
    anotarLaSesionDelPedido({ identidadId: sesion.identidadId, sesionId: reclamos.sid, segundoFactor });
    return true;
  }
}

/** El camino que pidió el cliente, tal como llegó, sin el prefijo de la API ni la consulta. */
const rutaDeLaApi = (req: Request): string => req.originalUrl.split('?', 1)[0]!.replace(/^\/api\/v1(?=\/)/, '');

export function actorDe(req: SolicitudAutenticada): ActorAutenticado {
  if (!req.actor) throw errores.autenticacionRequerida();
  return req.actor;
}
