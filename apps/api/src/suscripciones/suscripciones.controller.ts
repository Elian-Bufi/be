import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type MiSuscripcionResponse, type PagoSimuladoResponse, type SuscripcionResponse, type TarifaVigenteResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { NotificacionesDePagosService } from './notificaciones.service';
import { PagoSimuladoService } from './pago-simulado.service';
import { SuscripcionesService } from './suscripciones.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * WP-SUSCRIPCIONES (DL-206) · API-SUS-01 a 08 (prefijo global /api/v1):
 * - con sesión (`SesionGuard`) y perfil profesional: la tarifa, la suscripción propia, suscribirse, sincronizar y la baja;
 * - sin sesión: la notificación de Mercado Pago (la autoriza su firma) y el pago simulado (lo autoriza su id aleatorio).
 */
@Controller()
export class SuscripcionesController {
  constructor(
    private readonly suscripciones: SuscripcionesService,
    private readonly notificaciones: NotificacionesDePagosService,
    private readonly pagoSimulado: PagoSimuladoService,
  ) {}

  /** API-SUS-01. */
  @Get('subscription-tariff')
  @UseGuards(SesionGuard)
  tarifa(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<TarifaVigenteResponse> {
    sinParametrosDeQuery(query);
    return this.suscripciones.tarifa(actorDe(req));
  }

  /** API-SUS-02. */
  @Get('me/subscription')
  @UseGuards(SesionGuard)
  mia(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MiSuscripcionResponse> {
    sinParametrosDeQuery(query);
    return this.suscripciones.mia(actorDe(req));
  }

  /** API-SUS-03. Idempotency-Key requerida. */
  @Post('me/subscription')
  @UseGuards(SesionGuard)
  async suscribirse(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.suscripciones.suscribirse(actorDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SUS-04. Sin Idempotency-Key: repetirla no cambia más de lo que ya cambió. */
  @Post('me/subscription/sync')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  sincronizar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<SuscripcionResponse> {
    sinParametrosDeQuery(query);
    return this.suscripciones.sincronizar(actorDe(req), cuerpo, contextoDe(req));
  }

  /** API-SUS-05. El botón de baja, de un paso. Sin Idempotency-Key: repetirla no cambia más. */
  @Post('me/subscription/cancellation')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  darDeBaja(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<SuscripcionResponse> {
    sinParametrosDeQuery(query);
    return this.suscripciones.darDeBaja(actorDe(req), cuerpo, contextoDe(req));
  }

  /** API-SUS-06. PUBLIC: la autoriza la firma `x-signature`. La consulta trae `data.id` y `type`. */
  @Post('payments/mercadopago/notifications')
  @HttpCode(200)
  notificacion(
    @Body() cuerpo: unknown,
    @Headers('x-signature') firma: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
  ): Promise<{ data: { status: 'RECEIVED' | 'DUPLICATE' | 'IGNORED' } }> {
    return this.notificaciones.recibir(query, { firma, requestId }, cuerpo, contextoDe(req));
  }

  /** API-SUS-07. PUBLIC: lo autoriza el id aleatorio del pago simulado. */
  @Get('payments/simulated/checkouts/:checkoutId')
  verPagoSimulado(@Param('checkoutId') checkoutId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<PagoSimuladoResponse> {
    sinParametrosDeQuery(query);
    return this.pagoSimulado.leer(checkoutId, contextoDe(req));
  }

  /** API-SUS-08. PUBLIC, como API-SUS-07. */
  @Post('payments/simulated/checkouts/:checkoutId/decision')
  @HttpCode(200)
  decidirPagoSimulado(@Param('checkoutId') checkoutId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<PagoSimuladoResponse> {
    sinParametrosDeQuery(query);
    return this.pagoSimulado.decidir(checkoutId, cuerpo, contextoDe(req));
  }
}
