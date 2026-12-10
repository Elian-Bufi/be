import { Body, Controller, Get, Headers, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type BorradorDeInformeResponse, type DisponibilidadDelInformeResponse, type InformeParaLasSalidasResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { InformeDeRevisionService } from './informe.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * Familia INF (DL-236, WP-INFORME-REVISION): el informe de revisión. Propia de BE: el 09 no la tiene. Registrar el informe
 * va con la revisión (API-NUT-18 y API-TRN-22). Como en DIA, ningún handler autoriza: el servicio decide con el PDP del
 * área (el profesional) o con el A3 de la persona (lo suyo). Las lecturas consumen el límite de consultas protegidas.
 */
@Controller()
@UseGuards(SesionGuard)
export class InformeController {
  constructor(
    private readonly informe: InformeDeRevisionService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-INF-01. Si el informe de revisión está prendido para mí (RF-INF-19). */
  @Get('review-reports/availability')
  disponibilidad(@Query() query: Record<string, unknown>, @Req() req: Solicitud): DisponibilidadDelInformeResponse {
    sinParametrosDeQuery(query);
    return this.informe.disponibilidad(actorDe(req));
  }

  /** API-INF-02. El borrador del informe de esa persona y esa área (`nutrition` o `training`), o `null`. */
  @Get('advisees/:adviseeId/review-report-drafts/:area')
  borrador(@Param('adviseeId') adviseeId: string, @Param('area') area: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<BorradorDeInformeResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.informe.borrador(actorDe(req), adviseeId, area, contextoDe(req));
  }

  /** API-INF-03. Guardarlo entero, con la versión que se vio (0 si todavía no hay). */
  @Put('advisees/:adviseeId/review-report-drafts/:area')
  async guardar(@Param('adviseeId') adviseeId: string, @Param('area') area: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.informe.guardar(actorDe(req), adviseeId, area, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-INF-04. Descartarlo, con la versión que se vio. */
  @Post('advisees/:adviseeId/review-report-drafts/:area/discard')
  async descartar(@Param('adviseeId') adviseeId: string, @Param('area') area: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.informe.descartar(actorDe(req), adviseeId, area, cuerpo, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-INF-05. Corregir el informe registrado: una versión nueva que remite a la anterior, con su motivo. */
  @Post('reviews/:reviewId/report/versions')
  async corregir(
    @Param('reviewId') reviewId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.informe.corregir(actorDe(req), reviewId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-INF-06. El informe registrado, listo para la presentación, el PDF y el recap (el profesional del seguimiento). */
  @Get('reviews/:reviewId/report')
  delProfesional(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<InformeParaLasSalidasResponse> {
    // Revisión del PR 397: `photos=none` (el recap) no pide las fotos: ni rutas ni filas en la auditoría.
    const { photos, ...resto } = query ?? {};
    sinParametrosDeQuery(resto);
    if (photos !== undefined && photos !== 'none') throw errores.solicitudInvalida([{ code: 'INVALID_VALUE', path: 'photos' }]);
    this.limitar(req);
    return this.informe.delProfesional(actorDe(req), reviewId, contextoDe(req), photos === 'none');
  }

  /** API-INF-07. El informe de una revisión mía, listo para la app y mi recap. */
  @Get('me/reviews/:reviewId/report')
  deLaPersona(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<InformeParaLasSalidasResponse> {
    sinParametrosDeQuery(query);
    this.limitar(req);
    return this.informe.deLaPersona(actorDe(req), reviewId, contextoDe(req));
  }

  private limitar(req: Solicitud): void {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
  }
}
