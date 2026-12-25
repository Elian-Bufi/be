import { Body, Controller, Get, Param, Patch, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { FavoritasDeNutricionService } from './favoritas.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * API-FAV-01 a 03 — Las favoritas de Nutrición del profesional (DL-251). Ningún handler decide autorización: el servicio la
 * resuelve dentro de su transacción. No llevan nada de una persona, así que no consumen el límite de consultas protegidas.
 */
@Controller()
@UseGuards(SesionGuard)
export class FavoritasDeNutricionController {
  constructor(private readonly favoritas: FavoritasDeNutricionService) {}

  /** API-FAV-01. */
  @Get('nutrition/favorites')
  listar(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.favoritas.listar(actorDe(req), contextoDe(req));
  }

  /** API-FAV-02. Sin Idempotency-Key: marcar y quitar son idempotentes por naturaleza. */
  @Patch('nutrition/favorites/recipes/:recipeId')
  async marcarReceta(@Param('recipeId') recipeId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.favoritas.recetas.marcar(actorDe(req), recipeId, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-FAV-03. Como API-FAV-02, con una plantilla propia. */
  @Patch('nutrition/favorites/meal-templates/:templateId')
  async marcarPlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.favoritas.plantillas.marcar(actorDe(req), templateId, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }
}
