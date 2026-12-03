import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type AlimentoDeBeAdministradoResponse, type ListaDelCatalogoDeAlimentosResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { CatalogoDeBeAdministradoService } from '../nutricion/catalogo-de-be-administrado.service';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from './sesion-administrativa.guard';

type Solicitud = SolicitudAdministrativa & SolicitudConContexto;

/**
 * DL-215 (pedido de Dirección del 2026-12-02): el catálogo de alimentos de BE en Administración, API-ALI-10 a 14, con la
 * misma autorización que el resto de la consola (sesión administrativa con el segundo factor vigente, SESSION_MFA). Va en su
 * propio controlador, con el mismo prefijo `/admin`, como el del Recetario de BE. Las rutas van bajo `/admin/food-catalog`
 * para no chocar con la revisión de las cargas a mano (`/admin/foods/...`, API-ALI-05 a 09). Prefijo global /api/v1. El
 * cliente no aporta nada a la autorización.
 */
@Controller('admin')
@UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
export class CatalogoDeAlimentosController {
  constructor(private readonly catalogo: CatalogoDeBeAdministradoService) {}

  /** API-ALI-10 — SESSION_MFA. La búsqueda, los filtros y la página van en el cuerpo. */
  @Post('food-catalog/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ALI-10')
  consultar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDelCatalogoDeAlimentosResponse> {
    sinParametrosDeQuery(query);
    return this.catalogo.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ALI-11 — SESSION_MFA. Uno, con su historia y lo que lo usa. */
  @Get('food-catalog/:catalogItemId')
  @OperacionAdministrativa('API-ALI-11')
  detalle(@Param('catalogItemId') catalogItemId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<AlimentoDeBeAdministradoResponse> {
    sinParametrosDeQuery(query);
    return this.catalogo.detalle(actorAdministrativoDe(req), catalogItemId, contextoDe(req));
  }

  /** API-ALI-12 — SESSION_MFA, Idempotency-Key requerida. El alta, en el canon. */
  @Post('food-catalog')
  @OperacionAdministrativa('API-ALI-12')
  async crear(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.catalogo.crear(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-ALI-13 — SESSION_MFA, Idempotency-Key requerida. Cambiar contra la versión vista. */
  @Post('food-catalog/:catalogItemId/changes')
  @OperacionAdministrativa('API-ALI-13')
  async cambiar(
    @Param('catalogItemId') catalogItemId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.catalogo.cambiar(actorAdministrativoDe(req), catalogItemId, cuerpo, clave, contextoDe(req)));
  }

  /** API-ALI-14 — SESSION_MFA, Idempotency-Key requerida. Dar de baja o volver a dar de alta. */
  @Post('food-catalog/:catalogItemId/availability')
  @OperacionAdministrativa('API-ALI-14')
  async cambiarDisponibilidad(
    @Param('catalogItemId') catalogItemId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.catalogo.cambiarDisponibilidad(actorAdministrativoDe(req), catalogItemId, cuerpo, clave, contextoDe(req)));
  }
}

function responder(res: Response, r: ResultadoIdempotente): unknown {
  res.status(r.estadoHttp);
  return r.cuerpo;
}
