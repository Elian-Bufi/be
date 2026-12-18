import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type AreasParaInvitarResponse, type VistaPreviaDelGrupoResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { GruposDeInvitacionesService } from './grupos-de-invitaciones.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * DL-243 (ratificada por Dirección el 2026-12-18): API-INV-06 a 10, invitar a varias áreas a la vez con un solo código y
 * un solo QR. Familia INV, propia de BE. Todas con AuthN SESSION; el token y el código viajan siempre en el cuerpo, nunca
 * en la URL. Prefijo global /api/v1.
 */
@Controller()
@UseGuards(SesionGuard)
export class GruposDeInvitacionesController {
  constructor(private readonly grupos: GruposDeInvitacionesService) {}

  /** API-INV-06 — Idempotency-Key requerida. */
  @Post('relationship-invitation-groups')
  async crear(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.grupos.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-INV-07 — las áreas en las que el profesional puede invitar hoy. */
  @Get('relationship-invitation-groups/scopes')
  areas(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<AreasParaInvitarResponse> {
    sinParametrosDeQuery(query);
    return this.grupos.areasParaInvitar(actorDe(req));
  }

  /** API-INV-08 — una lectura con el secreto en el cuerpo: responde 200, no 201. */
  @Post('relationship-invitation-groups/preview')
  @HttpCode(200)
  ver(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<VistaPreviaDelGrupoResponse> {
    sinParametrosDeQuery(query);
    return this.grupos.ver(actorDe(req), cuerpo, contextoDe(req));
  }

  /** API-INV-09 — Idempotency-Key requerida. 201 si nació al menos una solicitud; 200 si todas ya estaban pendientes. */
  @Post('relationship-invitation-groups/claim')
  async usar(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.grupos.usar(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-INV-10 — solo el propio; Idempotency-Key requerida. */
  @Post('relationship-invitation-groups/:groupId/revoke')
  async anular(
    @Param('groupId') groupId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.grupos.anular(actorDe(req), groupId, cuerpo, clave, contextoDe(req)));
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
