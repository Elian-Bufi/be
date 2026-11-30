import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type DetalleDeSuscripcionResponse, type ListaAdministrativaDeSuscripcionesResponse, type ResumenComercialResponse, type ResumenDeCuentasResponse, type TarifasResponse } from '@be/domain';
import type { Response } from 'express';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from '../administracion/sesion-administrativa.guard';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { ComercialService } from './comercial.service';

type Solicitud = SolicitudAdministrativa & SolicitudConContexto;

/**
 * WP-SUSCRIPCIONES (DL-206) · lo comercial en la consola de Administración, API-SUS-09 a 15, con la misma autorización que
 * el resto de /admin: `SesionAdministrativaGuard` + `SegundoFactorGuard` (SESSION_MFA) en cada ruta. El cliente no aporta
 * nada a la autorización.
 */
@Controller('admin')
@UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
export class ComercialController {
  constructor(private readonly comercial: ComercialService) {}

  /** API-SUS-09. */
  @Get('commercial-summary')
  @OperacionAdministrativa('API-SUS-09')
  resumen(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ResumenComercialResponse> {
    sinParametrosDeQuery(query);
    return this.comercial.resumen(actorAdministrativoDe(req), contextoDe(req));
  }

  /** API-SUS-10. Los filtros van en el cuerpo. */
  @Post('subscriptions/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-SUS-10')
  consultar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaAdministrativaDeSuscripcionesResponse> {
    sinParametrosDeQuery(query);
    return this.comercial.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-SUS-11. */
  @Get('subscriptions/:subscriptionId')
  @OperacionAdministrativa('API-SUS-11')
  detalle(@Param('subscriptionId') id: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<DetalleDeSuscripcionResponse> {
    sinParametrosDeQuery(query);
    return this.comercial.detalle(actorAdministrativoDe(req), id, contextoDe(req));
  }

  /** API-SUS-12. Idempotency-Key requerida. */
  @Post('subscriptions/:subscriptionId/cancellation')
  @OperacionAdministrativa('API-SUS-12')
  async cancelar(
    @Param('subscriptionId') id: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.comercial.cancelar(actorAdministrativoDe(req), id, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SUS-13. */
  @Get('subscription-tariffs')
  @OperacionAdministrativa('API-SUS-13')
  tarifas(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<TarifasResponse> {
    sinParametrosDeQuery(query);
    return this.comercial.tarifas(actorAdministrativoDe(req), contextoDe(req));
  }

  /** API-SUS-14. Idempotency-Key requerida. */
  @Post('subscription-tariffs')
  @OperacionAdministrativa('API-SUS-14')
  async fijarTarifa(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.comercial.fijarTarifa(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SUS-15. */
  @Get('accounts-summary')
  @OperacionAdministrativa('API-SUS-15')
  cuentas(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ResumenDeCuentasResponse> {
    sinParametrosDeQuery(query);
    return this.comercial.cuentas(actorAdministrativoDe(req), contextoDe(req));
  }
}
