import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type AccesoAMedioResponse, type ListaDePedidosParaSerProfesionalResponse, type MiPedidoParaSerProfesionalResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { PedidosParaSerProfesionalService } from './pedidos-para-ser-profesional.service';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from './sesion-administrativa.guard';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;
type SolicitudDeAdministracion = SolicitudAdministrativa & SolicitudConContexto;

/**
 * DL-210 (pedido de Dirección del 2026-12-02): el pedido para ser profesional, la familia API-SPR. Prefijo global /api/v1.
 * - La cuenta, con su sesión común (`SesionGuard`): pedir o corregir (SPR-01) y ver su estado (SPR-02). Siempre lo propio.
 * - Administración, con su sesión, el rol vigente y el segundo factor (SESSION_MFA): los pendientes (SPR-03), incorporar
 *   desde un pedido (SPR-04) y no habilitarlo (SPR-05).
 */
@Controller()
export class PedidosParaSerProfesionalController {
  constructor(private readonly pedidos: PedidosParaSerProfesionalService) {}

  /** API-SPR-01 — SESSION, Idempotency-Key requerida. */
  @Post('me/professional-access-requests')
  @UseGuards(SesionGuard)
  async pedir(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.pedidos.pedir(actorDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SPR-02 — SESSION. */
  @Get('me/professional-access-request')
  @UseGuards(SesionGuard)
  miPedido(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MiPedidoParaSerProfesionalResponse> {
    sinParametrosDeQuery(query);
    return this.pedidos.miPedido(actorDe(req));
  }

  /** API-SPR-06 (DL-218) — SESSION, Idempotency-Key requerida: la intención de subida del certificado. */
  @Post('me/professional-access-request/certificate/upload-intents')
  @UseGuards(SesionGuard)
  async intencionDeCertificado(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.pedidos.intencionDeCertificado(actorDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SPR-07 (DL-218) — SESSION_MFA: la ruta de lectura del certificado de un pedido; la lectura queda registrada. */
  @Post('admin/professional-access-requests/:requestId/certificate/access')
  @HttpCode(200)
  @OperacionAdministrativa('API-SPR-07')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  accesoAlCertificado(@Param('requestId') pedidoId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: SolicitudDeAdministracion): Promise<AccesoAMedioResponse> {
    sinParametrosDeQuery(query);
    return this.pedidos.accesoAlCertificado(actorAdministrativoDe(req), pedidoId, cuerpo, contextoDe(req));
  }

  /** API-SPR-03 — SESSION_MFA. La página va en el cuerpo. */
  @Post('admin/professional-access-requests/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-SPR-03')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: SolicitudDeAdministracion): Promise<ListaDePedidosParaSerProfesionalResponse> {
    sinParametrosDeQuery(query);
    return this.pedidos.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-SPR-04 — SESSION_MFA, Idempotency-Key requerida. */
  @Post('admin/professional-access-requests/:requestId/incorporation')
  @OperacionAdministrativa('API-SPR-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async incorporar(
    @Param('requestId') pedidoId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudDeAdministracion,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.pedidos.incorporar(actorAdministrativoDe(req), pedidoId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-SPR-05 — SESSION_MFA, Idempotency-Key requerida. */
  @Post('admin/professional-access-requests/:requestId/rejection')
  @OperacionAdministrativa('API-SPR-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async noHabilitar(
    @Param('requestId') pedidoId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: SolicitudDeAdministracion,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.pedidos.noHabilitar(actorAdministrativoDe(req), pedidoId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }
}
