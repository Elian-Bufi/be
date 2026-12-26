import { Body, Controller, Get, Param, Patch, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { FavoritasDeEntrenamientoService } from './favoritas.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * API-FAV-04 a 06 — Las favoritas de Entrenamiento del profesional (DL-251). Ningún handler decide autorización: el servicio la
 * resuelve dentro de su transacción. No llevan nada de una persona, así que no consumen el límite de consultas protegidas.
 */
@Controller()
@UseGuards(SesionGuard)
export class FavoritasDeEntrenamientoController {
  constructor(private readonly favoritas: FavoritasDeEntrenamientoService) {}

  /** API-FAV-04. */
  @Get('training/favorites')
  listar(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.favoritas.listar(actorDe(req), contextoDe(req));
  }

  /** API-FAV-05. Sin Idempotency-Key: marcar y quitar son idempotentes por naturaleza. */
  @Patch('training/favorites/templates/:templateId')
  async marcarPlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.favoritas.plantillas.marcar(actorDe(req), templateId, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-FAV-06. Como API-FAV-05, con una Plantilla de BE, por su clave. */
  @Patch('training/favorites/base-templates/:key')
  async marcarPlantillaDeBe(@Param('key') key: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.favoritas.plantillasDeBe.marcar(actorDe(req), key, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }
}
