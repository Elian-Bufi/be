import { Body, Controller, Get, Headers, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type ActividadesDeLaPersonaResponse, type MisActividadesResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { OtraActividadService } from './otra-actividad.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/** Familia ACT (DL-265): «Hice otra actividad». Ningún handler autoriza: decide el servicio, con el A3 de la persona o con el PDP. */
@Controller()
@UseGuards(SesionGuard)
export class OtraActividadController {
  constructor(
    private readonly actividades: OtraActividadService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-ACT-01. La persona: lo que anotó y quiénes lo ven. */
  @Get('me/other-activities')
  mias(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MisActividadesResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.actividades.mias(actorDe(req), contextoDe(req));
  }

  /** API-ACT-02. La persona: anotar una. */
  @Post('me/other-activities')
  async anotar(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.actividades.anotar(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-ACT-03. La persona: corregirla, o volver a ponerla. */
  @Put('me/other-activities/:activityId')
  async corregir(
    @Param('activityId') activityId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.actividades.corregir(actorDe(req), activityId, cuerpo, clave, contextoDe(req)));
  }

  /** API-ACT-04. La persona: quitarla. */
  @Post('me/other-activities/:activityId/removal')
  async quitar(
    @Param('activityId') activityId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.actividades.quitar(actorDe(req), activityId, cuerpo, clave, contextoDe(req)));
  }

  /** API-ACT-05. Quien la acompaña en Entrenamiento. */
  @Get('advisees/:adviseeId/other-activities')
  deLaPersona(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ActividadesDeLaPersonaResponse> {
    this.limitar(req);
    return this.actividades.deLaPersona(actorDe(req), adviseeId, query, contextoDe(req));
  }

  private limitar(req: Solicitud): void {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
