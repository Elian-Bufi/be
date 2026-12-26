import { Body, Controller, Get, Headers, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type ChequeoDeLaPersonaResponse, type MiChequeoResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { ChequeoSemanalService } from './chequeo-semanal.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/** Familia CHS (DL-261): el chequeo semanal. Ningún handler autoriza: decide el servicio, con el PDP o con el A3 de la persona. */
@Controller()
@UseGuards(SesionGuard)
export class ChequeoSemanalController {
  constructor(
    private readonly chequeo: ChequeoSemanalService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-CHS-01. El profesional: si lo tiene encendido y sus últimas semanas. */
  @Get('advisees/:adviseeId/weekly-check-in')
  deLaPersona(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ChequeoDeLaPersonaResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.chequeo.deLaPersona(actorDe(req), adviseeId, contextoDe(req));
  }

  /** API-CHS-02. El profesional: encenderlo, cambiar el día o apagarlo. */
  @Put('advisees/:adviseeId/weekly-check-in')
  async configurar(
    @Param('adviseeId') adviseeId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.chequeo.configurar(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-CHS-03. La persona: el de hoy, quiénes lo leen y lo último que contó. */
  @Get('me/weekly-check-in')
  mio(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MiChequeoResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.chequeo.mio(actorDe(req), contextoDe(req));
  }

  /** API-CHS-04. La persona: responderlo, o corregir el que sigue abierto. */
  @Post('me/weekly-check-in/answers')
  async responder(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.chequeo.responder(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  private limitar(req: Solicitud): void {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
