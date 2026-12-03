import { Body, Controller, Get, Headers, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type MeResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { CierreService } from './cierre.service';
import { CuentaPropiaService } from './cuenta-propia.service';
import { PerfilPropioService } from './perfil-propio.service';
import { RegistroService } from './registro.service';

/**
 * API-ACC-01, ACC-05, ACC-06 (con su lectura, ACC-06-PROPIA), ACC-07 y ACC-08 (DL-169), ACC-10 (DL-208) y ACC-P1-03 (09v8
 * §4; 09v12). Prefijo global /api/v1.
 */
@Controller()
export class IdentidadController {
  constructor(
    private readonly registro: RegistroService,
    private readonly cuentaPropia: CuentaPropiaService,
    private readonly perfilPropio: PerfilPropioService,
    private readonly cierre: CierreService,
  ) {}

  /** API-ACC-01 — PUBLIC, Idempotency-Key requerida. */
  @Post('registrations')
  async registrar(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.registro.registrar(cuerpo, clave, contextoDe(req)));
  }

  /** API-ACC-05 — SESSION. */
  @Get('me')
  @UseGuards(SesionGuard)
  consultar(@Query() query: Record<string, unknown>, @Req() req: SolicitudAutenticada): Promise<MeResponse> {
    sinParametrosDeQuery(query);
    return this.cuentaPropia.consultar(actorDe(req));
  }

  /** API-ACC-06-PROPIA — SESSION. El perfil propio con su versión efectiva (DL-009 y DL-040). */
  @Get('me/profile')
  @UseGuards(SesionGuard)
  consultarPerfil(@Query() query: Record<string, unknown>, @Req() req: SolicitudAutenticada & SolicitudConContexto): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.perfilPropio.consultar(actorDe(req), contextoDe(req));
  }

  /** API-ACC-07 — SESSION. Lo que falta para seguir (DL-169, UF-D4): hoy, el nombre de una cuenta anterior. */
  @Get('me/pending-steps')
  @UseGuards(SesionGuard)
  loQueFalta(@Query() query: Record<string, unknown>, @Req() req: SolicitudAutenticada & SolicitudConContexto): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.perfilPropio.loQueFaltaParaSeguir(actorDe(req), contextoDe(req));
  }

  /**
   * API-ACC-08 — SESSION. Aceptar la versión vigente de los términos o de la privacidad (UF-05, DL-169). Sin
   * Idempotency-Key: idempotente por naturaleza (201 con el acto nuevo, 200 si ya estaba aceptada).
   */
  @Post('me/legal-acceptances')
  @UseGuards(SesionGuard)
  async aceptarVersionVigente(
    @Body() cuerpo: unknown,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudAutenticada & SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.perfilPropio.aceptarVersionVigente(actorDe(req), cuerpo, contextoDe(req)));
  }

  /** API-ACC-06 — SESSION. Sin Idempotency-Key: concurrencia por `expectedVersion` (09v8:509-554). */
  @Patch('me/profile')
  @UseGuards(SesionGuard)
  async editarPerfil(
    @Body() cuerpo: unknown,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudAutenticada & SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.perfilPropio.editar(actorDe(req), cuerpo, contextoDe(req)));
  }

  /**
   * API-ACC-10 — SESSION. Los datos para tus profesionales (DL-208): el sexo para los cálculos y el teléfono celular. Sin
   * Idempotency-Key: concurrencia por `expectedVersion`, como API-ACC-06.
   */
  @Patch('me/profile/personal-data')
  @UseGuards(SesionGuard)
  async guardarDatosDelPerfil(
    @Body() cuerpo: unknown,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudAutenticada & SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.perfilPropio.guardarDatos(actorDe(req), cuerpo, contextoDe(req)));
  }

  /** API-ACC-P1-03 — SESSION_STEP_UP, Idempotency-Key requerida. La autenticación la resuelve el servicio (replay). */
  @Post('me/account-closure-requests')
  async solicitarCierre(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudConContexto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.cierre.solicitar(req.get('authorization'), cuerpo, clave, contextoDe(req)));
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
