import { Body, Controller, Delete, Get, Headers, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type FotoDePerfilResponse, type FotosDePerfilResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { FotosDePerfilService } from './fotos-de-perfil.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * DL-219 · la foto de perfil con la sesión común (API-FPF-01 a 03). Ningún handler decide quién ve qué: lo decide el
 * servicio, en su transacción. Cada lectura consume el límite de consultas protegidas del actor, como API-MED-03; una
 * lista pide todas sus fotos en una sola lectura.
 */
@Controller()
@UseGuards(SesionGuard)
export class FotosDePerfilController {
  constructor(
    private readonly fotos: FotosDePerfilService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-FPF-01. */
  @Get('profile-photos')
  varias(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<FotosDePerfilResponse> {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    return this.fotos.varias(actorDe(req), query, contextoDe(req));
  }

  /** API-FPF-02. */
  @Get('identities/:identityId/profile-photo')
  una(@Param('identityId') identidadId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<FotoDePerfilResponse> {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    return this.fotos.una(actorDe(req), identidadId, query, contextoDe(req));
  }

  /** API-FPF-03. */
  @Delete('me/profile-photo')
  async quitar(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.fotos.quitar(actorDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }
}
