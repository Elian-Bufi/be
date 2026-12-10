import { Body, Controller, Delete, Get, Headers, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type ChequeosDeLaPersonaResponse, type FotosParaElProfesionalResponse, type MisFotosDeChequeoResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { FotosDeChequeoService } from './fotos-de-chequeo.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * Familia FCH (DL-235, ratificada por Dirección el 2026-12-10): las fotos de chequeo. Propia de BE: el 09 no la tiene (lo nuevo va en operaciones
 * nuevas, DL-137 D-7). Ningún handler autoriza: decide el servicio, con el PDP y el permiso propio de las fotos, en su
 * transacción. Cada lectura consume el límite de consultas protegidas del actor. Con la función apagada, todo es 404.
 */
@Controller()
@UseGuards(SesionGuard)
export class FotosDeChequeoController {
  constructor(
    private readonly fotos: FotosDeChequeoService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-FCH-01. */
  @Get('me/check-in-photos')
  mias(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<MisFotosDeChequeoResponse> {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    return this.fotos.mias(actorDe(req), query, contextoDe(req));
  }

  /** API-FCH-02. */
  @Post('me/check-in-photos')
  async guardar(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.fotos.guardar(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-FCH-03. */
  @Delete('me/check-in-photos/:checkInId')
  async borrarChequeo(
    @Param('checkInId') chequeoId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.fotos.borrarChequeo(actorDe(req), chequeoId, cuerpo, clave, contextoDe(req)));
  }

  /** API-FCH-04. */
  @Delete('me/check-in-photos/:checkInId/photos/:photoId')
  async borrarFoto(
    @Param('checkInId') chequeoId: string,
    @Param('photoId') fotoId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.fotos.borrarFoto(actorDe(req), chequeoId, fotoId, cuerpo, clave, contextoDe(req)));
  }

  /** API-FCH-05. */
  @Get('advisees/:adviseeId/check-in-photos')
  deLaPersona(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ChequeosDeLaPersonaResponse> {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    return this.fotos.deLaPersona(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /**
   * API-FCH-07: los bytes de una foto para el profesional, con su sesión y el acceso decidido otra vez en cada entrega
   * (revisión del PR 381). Sin caché.
   */
  @Get('advisees/:adviseeId/check-in-photos/content/:token')
  async contenido(@Param('adviseeId') adviseeId: string, @Param('token') token: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res() res: Response): Promise<void> {
    // Como API-FCH-05 y 06: cada entrega descuenta del límite de consultas protegidas del actor.
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    const { bytes, tipo } = await this.fotos.contenidoParaElProfesional(actorDe(req), adviseeId, token, query, contextoDe(req));
    res.status(200);
    res.setHeader('Content-Type', tipo);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.end(bytes);
  }

  /** API-FCH-06. */
  @Get('advisees/:adviseeId/check-in-photos/access')
  paraMirar(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<FotosParaElProfesionalResponse> {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
    return this.fotos.paraMirar(actorDe(req), adviseeId, query, contextoDe(req));
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
