import { Body, Controller, Get, Headers, Param, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type MiRegistroDiarioResponse, type RegistroDiarioDeLaPersonaResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { RegistroDiarioService } from './registro-diario.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * Familia DIA (DL-208, pedido de Dirección del 2026-12-02): el registro diario de la persona, con pasos, peso y horas de
 * sueño. Familia propia de BE: el 09 no la tiene. Como en HBT, ningún handler autoriza: el servicio decide con el A3 de la
 * persona (lo suyo) y con el PDP y la autorización de los hábitos (el profesional). Las lecturas consumen el límite de
 * consultas protegidas del actor.
 */
@Controller()
@UseGuards(SesionGuard)
export class RegistroDiarioController {
  constructor(
    private readonly registro: RegistroDiarioService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-DIA-01. Lo vigente de mis últimos 14 días, el «hoy» de la API y si comparto mis hábitos. */
  @Get('me/daily-log')
  mio(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MiRegistroDiarioResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.registro.mio(actorDe(req), contextoDe(req));
  }

  /** API-DIA-02. Guardar o corregir un día: una versión nueva, con la que se vio. */
  @Put('me/daily-log/:date')
  async guardar(
    @Param('date') fecha: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const resultado = await this.registro.guardar(actorDe(req), fecha, cuerpo, clave, contextoDe(req));
    res.status(resultado.estadoHttp);
    return resultado.cuerpo;
  }

  /** API-DIA-03. El registro diario de la persona en el período, si le comparte sus hábitos a este profesional. */
  @Get('advisees/:adviseeId/daily-log')
  deLaPersona(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<RegistroDiarioDeLaPersonaResponse> {
    this.limitar(req);
    return this.registro.deLaPersona(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** Límite de consultas protegidas por actor, desde cualquier red (como HBT-01 y HBT-05). */
  private limitar(req: Solicitud): void {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
  }
}
