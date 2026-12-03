import { Body, Controller, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type CalculoDeRecetaResponse, type ListaDelRecetarioAdministradoResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { RecetarioAdministradoService } from '../nutricion/recetario-administrado.service';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from './sesion-administrativa.guard';

type Solicitud = SolicitudAdministrativa & SolicitudConContexto;

/**
 * El ABM del Recetario de BE en Administración (pedido de Dirección del 2026-12-01): API-RCT-06 a 13 (13: DL-212), con la misma
 * autorización que el resto de la consola (sesión administrativa con el segundo factor vigente, SESSION_MFA). Va en su
 * propio controlador, con el mismo prefijo `/admin`, para que el de Administración no crezca más. Prefijo global /api/v1.
 * El cliente no aporta nada a la autorización.
 */
@Controller('admin')
@UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
export class RecetarioAdministradoController {
  constructor(private readonly recetario: RecetarioAdministradoService) {}

  /** API-RCT-06 — SESSION_MFA. La disponibilidad, la búsqueda y la página van en el cuerpo. */
  @Post('recipe-book/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-RCT-06')
  consultar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDelRecetarioAdministradoResponse> {
    sinParametrosDeQuery(query);
    return this.recetario.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-RCT-12 — SESSION_MFA. El cálculo sin guardar, mientras se edita. */
  @Post('recipe-book/calculations')
  @HttpCode(200)
  @OperacionAdministrativa('API-RCT-12')
  calcular(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<CalculoDeRecetaResponse> {
    sinParametrosDeQuery(query);
    return this.recetario.calcular(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-RCT-11 — SESSION_MFA, Idempotency-Key requerida. La intención de subida de la foto. */
  @Post('recipe-book/image-upload-intents')
  @OperacionAdministrativa('API-RCT-11')
  async intencionDeFoto(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.intencionDeFoto(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-RCT-07 — SESSION_MFA, Idempotency-Key requerida. Una receta nueva del recetario. */
  @Post('recipe-book')
  @OperacionAdministrativa('API-RCT-07')
  async crear(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.crear(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-RCT-08 — SESSION_MFA, Idempotency-Key requerida. Una versión nueva. */
  @Post('recipe-book/:recipeId/versions')
  @OperacionAdministrativa('API-RCT-08')
  async versionar(
    @Param('recipeId') recipeId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.versionar(actorAdministrativoDe(req), recipeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-RCT-09 — SESSION_MFA, Idempotency-Key requerida. Cargar o cambiar la foto. */
  @Post('recipe-book/:recipeId/image')
  @OperacionAdministrativa('API-RCT-09')
  async asociarFoto(
    @Param('recipeId') recipeId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.asociarFoto(actorAdministrativoDe(req), recipeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-RCT-13 (DL-212) — SESSION_MFA, Idempotency-Key requerida. Quitar la foto. */
  @Post('recipe-book/:recipeId/image/removal')
  @OperacionAdministrativa('API-RCT-13')
  async quitarFoto(
    @Param('recipeId') recipeId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.quitarFoto(actorAdministrativoDe(req), recipeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-RCT-10 — SESSION_MFA, Idempotency-Key requerida. Dar de baja o volver a dar de alta. */
  @Post('recipe-book/:recipeId/availability')
  @OperacionAdministrativa('API-RCT-10')
  async cambiarDisponibilidad(
    @Param('recipeId') recipeId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.recetario.cambiarDisponibilidad(actorAdministrativoDe(req), recipeId, cuerpo, clave, contextoDe(req)));
  }
}

function responder(res: Response, r: ResultadoIdempotente): unknown {
  res.status(r.estadoHttp);
  return r.cuerpo;
}
