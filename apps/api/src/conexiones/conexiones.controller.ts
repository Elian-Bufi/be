import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { ClaveDeConexionCreadaResponse, ClavesDeConexionResponse, IniciarSesionResponse } from '@be/domain';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { ConexionesService } from './conexiones.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/** API-CNX-01 a 04 (DL-262). Con una sesión de conexión no se llega a ninguna de las tres primeras: una clave no crea otra. */
@Controller()
export class ConexionesController {
  constructor(private readonly conexiones: ConexionesService) {}

  /** API-CNX-01. */
  @Get('me/connection-keys')
  @UseGuards(SesionGuard)
  listar(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ClavesDeConexionResponse> {
    sinParametrosDeQuery(query);
    return this.conexiones.listar(actorDe(req), contextoDe(req));
  }

  /** API-CNX-02 — SESSION_STEP_UP. */
  @Post('me/connection-keys')
  @HttpCode(201)
  @UseGuards(SesionGuard)
  crear(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ClaveDeConexionCreadaResponse> {
    sinParametrosDeQuery(query);
    return this.conexiones.crear(actorDe(req), cuerpo, contextoDe(req));
  }

  /** API-CNX-03. */
  @Delete('me/connection-keys/:keyId')
  @HttpCode(200)
  @UseGuards(SesionGuard)
  quitar(@Param('keyId') claveId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ClavesDeConexionResponse> {
    sinParametrosDeQuery(query);
    return this.conexiones.quitar(actorDe(req), claveId, contextoDe(req));
  }

  /** API-CNX-04 — PUBLIC. */
  @Post('auth/connection-sessions')
  @HttpCode(201)
  abrirSesion(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: SolicitudConContexto): Promise<IniciarSesionResponse> {
    sinParametrosDeQuery(query);
    return this.conexiones.abrirSesion(cuerpo, contextoDe(req));
  }
}
