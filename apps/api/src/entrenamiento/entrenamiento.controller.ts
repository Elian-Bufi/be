import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, Req, Res, UseGuards, UseInterceptors } from '@nestjs/common';
import { BusquedaDeEjerciciosRequestSchema, FichasVisualesRequestSchema, HEADER_IDEMPOTENCY_KEY, zonasMuscularesApi, type ZonaMuscular } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { comoConsultaDeLista } from '../http/paginacion';
import { SinTipoDeSerieInterceptor } from '../http/sin-tipo-de-serie.interceptor';
import { SinSeriesPorTiempoInterceptor } from '../http/sin-series-por-tiempo.interceptor';
import { SinBloquesDeLaSesionInterceptor } from '../http/sin-bloques-de-la-sesion.interceptor';
import { sinParametrosDeQuery, validarCuerpo } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { CatalogoDeEjerciciosService } from './catalogo.service';
import { EjecucionesDeEntrenamientoService } from './ejecuciones.service';
import { EvaluacionesDeEntrenamientoService } from './evaluaciones.service';
import { ImportacionDeEjerciciosService } from './importacion.service';
import { PlanesDeEntrenamientoService } from './planes.service';
import { PlantillasDeEntrenamientoService } from './plantillas.service';
import { PreparacionesDePlantillaService } from './preparaciones-de-plantilla.service';
import { RevisionesDeEntrenamientoService } from './revisiones.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * Familia TRN (09v10), API-INT-TRN-01 a 03 (09v12; la importación de wger es WP-08) y la lectura por período (DL-078). AuthN SESSION en la demo sintética,
 * como NUT y ANT (08 §25). Ningún handler decide autorización: cada servicio invoca al PDP dentro de su transacción.
 * Las lecturas de datos de salud consumen el límite de consultas protegidas del actor.
 */
@Controller()
@UseGuards(SesionGuard)
@UseInterceptors(SinTipoDeSerieInterceptor, SinBloquesDeLaSesionInterceptor, SinSeriesPorTiempoInterceptor)
export class EntrenamientoController {
  constructor(
    private readonly evaluaciones: EvaluacionesDeEntrenamientoService,
    private readonly catalogo: CatalogoDeEjerciciosService,
    private readonly planes: PlanesDeEntrenamientoService,
    private readonly ejecuciones: EjecucionesDeEntrenamientoService,
    private readonly revisiones: RevisionesDeEntrenamientoService,
    private readonly limitador: LimitadorService,
    private readonly importacion: ImportacionDeEjerciciosService,
    private readonly plantillas: PlantillasDeEntrenamientoService,
    private readonly preparaciones: PreparacionesDePlantillaService,
  ) {}

  // ─── Evaluación y objetivo (UC-P14) ─────────────────────────────────────────────────────────
  /** API-TRN-01. */
  @Post('advisees/:adviseeId/training/evaluations')
  async crearEvaluacion(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.evaluaciones.crearEvaluacion(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TRN-02. */
  @Get('advisees/:adviseeId/training/evaluations')
  listarEvaluaciones(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.listarEvaluaciones(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-TRN-03. */
  @Get('training/evaluations/:evaluationId')
  consultarEvaluacion(@Param('evaluationId') evaluationId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.consultarEvaluacion(actorDe(req), evaluationId, query, contextoDe(req));
  }

  /** API-TRN-04. */
  @Post('advisees/:adviseeId/training/objectives')
  async crearObjetivo(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.evaluaciones.crearObjetivo(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TRN-06. Subrecurso con nombre propio: el efectivo no se resuelve con un filtro (09v10:645). */
  @Get('advisees/:adviseeId/training/objectives/effective')
  objetivoEfectivo(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.objetivoEfectivo(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-TRN-05. */
  @Get('advisees/:adviseeId/training/objectives')
  listarObjetivos(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.listarObjetivos(actorDe(req), adviseeId, query, contextoDe(req));
  }

  // ─── Plan (UC-P15, UC-P16) ──────────────────────────────────────────────────────────────────
  /** API-TRN-07. El borrador es el mismo recurso del plan: no existe /training/plan-drafts (09v10:238-245). */
  @Post('advisees/:adviseeId/training/plans')
  async crearPlan(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.crearBorrador(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TRN-08. */
  @Get('advisees/:adviseeId/training/plans')
  listarPlanes(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.planes.listar(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-TRN-09. */
  @Get('training/plans/:planId')
  consultarPlan(@Param('planId') planId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.planes.consultar(actorDe(req), planId, query, contextoDe(req));
  }

  /** API-TRN-10. Sin Idempotency-Key: concurrencia por expectedVersion (09v10 §42). */
  @Patch('training/plans/:planId')
  async editarPlan(@Param('planId') planId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.editarBorrador(actorDe(req), planId, cuerpo, contextoDe(req)));
  }

  /** API-TRN-11. */
  @Post('training/plans/:planId/validate')
  async validarPlan(@Param('planId') planId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.validar(actorDe(req), planId, cuerpo, contextoDe(req)));
  }

  /** API-TRN-12. */
  @Post('training/plans/:planId/activate')
  async activarPlan(@Param('planId') planId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.activar(actorDe(req), planId, cuerpo, clave, contextoDe(req)));
  }

  /** API-PLE-05 (DL-163 D-21; TB-47): descartar un borrador que nunca se activó. */
  @Post('training/plans/:planId/discard')
  async descartarBorrador(@Param('planId') planId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.descartar(actorDe(req), planId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Catálogo (RF-037) ──────────────────────────────────────────────────────────────────────
  /** API-TRN-13. Contrato legado: `q` en la URL. La web busca con API-TRN-13-BUSQUEDA. */
  @Get('training/exercises')
  listarEjercicios(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.catalogo.listar(actorDe(req), query);
  }

  /**
   * API-TRN-13-BUSQUEDA (DL-130): la misma lectura con el texto en el cuerpo. Es una lectura: 200, sin Idempotency-Key.
   * El registro de requests guarda solo la ruta, nunca el cuerpo. Cada ejercicio suma el nombre alternativo que
   * coincidió (DL-141): esta operación es del website, no de la APK instalada.
   */
  @Post('training/exercises/search')
  @HttpCode(200)
  buscarEjercicios(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    const b = validarCuerpo(BusquedaDeEjerciciosRequestSchema, cuerpo);
    return this.catalogo.buscar(actorDe(req), comoConsultaDeLista(b), b.zoneId ?? null, b.withClassification === true);
  }

  /** API-INT-TRN-01. */
  @Post('training/exercises')
  async crearEjercicio(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.catalogo.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /**
   * API-EJE-05 (DL-081, DL-162): la ficha visual de varios ejercicios, para el website. Es una lectura: 200, sin
   * Idempotency-Key; el cuerpo lleva identificadores, nunca un texto.
   */
  @Post('training/exercises/visual-sheets')
  @HttpCode(200)
  fichasVisuales(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.catalogo.fichas(actorDe(req), validarCuerpo(FichasVisualesRequestSchema, cuerpo));
  }

  /** API-ZON-01 (DL-081): el catálogo de las 17 zonas. Es del dominio: no lee la base ni datos de nadie. */
  @Get('training/muscle-zones')
  zonasMusculares(@Query() query: Record<string, unknown>): { data: ZonaMuscular[] } {
    sinParametrosDeQuery(query);
    return { data: zonasMuscularesApi() };
  }

  // ─── Plantillas de plan del profesional (PF-09; DL-108) ─────────────────────────────────────────
  /** API-TPL-01. */
  @Post('training/plan-templates')
  async crearPlantilla(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-TPL-02. */
  @Get('training/plan-templates')
  listarPlantillas(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.plantillas.listar(actorDe(req), query, contextoDe(req));
  }

  /** API-TPL-03. */
  @Get('training/plan-templates/:templateId')
  consultarPlantilla(@Param('templateId') templateId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.plantillas.consultar(actorDe(req), templateId, contextoDe(req));
  }

  /** API-TPL-04. */
  @Post('training/plan-templates/:templateId/versions')
  async nuevaVersionDePlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.nuevaVersion(actorDe(req), templateId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TPL-05. */
  @Patch('training/plan-templates/:templateId')
  async editarPlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.editar(actorDe(req), templateId, cuerpo, contextoDe(req)));
  }

  // ─── PLT (DL-182): la preparación de una plantilla, sin persona ──────────────────────────────────
  /** API-TPL-06. */
  @Post('training/plan-template-drafts')
  async crearPreparacion(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-TPL-07. `PUT`: una preparación por plantilla; 201 si la abrió, 200 si ya estaba. */
  @Put('training/plan-templates/:templateId/draft')
  async abrirPreparacion(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.abrir(actorDe(req), templateId, cuerpo, contextoDe(req)));
  }

  /** API-TPL-08. */
  @Get('training/plan-template-drafts')
  listarPreparaciones(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.preparaciones.listar(actorDe(req), query, contextoDe(req));
  }

  /** API-TPL-09. */
  @Get('training/plan-template-drafts/:draftId')
  consultarPreparacion(@Param('draftId') draftId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.preparaciones.consultar(actorDe(req), draftId, query, contextoDe(req));
  }

  /** API-TPL-10. Sin Idempotency-Key: concurrencia por expectedVersion, como API-TRN-10. */
  @Patch('training/plan-template-drafts/:draftId')
  async guardarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.guardar(actorDe(req), draftId, cuerpo, contextoDe(req)));
  }

  /** API-TPL-11. */
  @Post('training/plan-template-drafts/:draftId/review')
  async revisarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.revisar(actorDe(req), draftId, cuerpo, contextoDe(req)));
  }

  /** API-TPL-12. */
  @Post('training/plan-template-drafts/:draftId/publish')
  async publicarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.publicar(actorDe(req), draftId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TPL-13. */
  @Post('training/plan-template-drafts/:draftId/discard')
  async descartarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.descartar(actorDe(req), draftId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TPL-14. */
  @Get('training/plan-templates/:templateId/versions')
  versionesDePlantilla(@Param('templateId') templateId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.preparaciones.versiones(actorDe(req), templateId, query, contextoDe(req));
  }

  // ─── Importación controlada de wger (UC-I07; WP-08) ─────────────────────────────────────────
  /** API-INT-TRN-02. */
  @Post('training/catalog-import-candidates')
  async crearCandidato(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.importacion.crearCandidato(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-INT-TRN-03. */
  @Post('training/catalog-import-candidates/:candidateId/resolve')
  async resolverCandidato(
    @Param('candidateId') candidateId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.importacion.resolver(actorDe(req), candidateId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Ejecución del asesorado (UC-P17) ───────────────────────────────────────────────────────
  /** API-TRN-14. */
  @Get('me/training/today')
  hoy(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ejecuciones.hoy(actorDe(req), query, contextoDe(req));
  }

  /** API-AGE-01 (DL-137): la agenda del día; «Hoy» no cambia de forma. */
  @Get('me/training/agenda')
  agenda(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ejecuciones.agenda(actorDe(req), query, contextoDe(req));
  }

  /** DL-078: la lectura que falta para registrar en diferido. */
  @Get('me/training/occurrences')
  ocurrencias(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ejecuciones.ocurrenciasDelPeriodo(actorDe(req), query, contextoDe(req));
  }

  /** API-TRN-19-LISTA (DL-096): «Tu historial» — sesiones registradas propias por período, solo con A3. */
  @Get('me/training/executions')
  historia(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.ejecuciones.listarHistoriaPropia(actorDe(req), query, contextoDe(req));
  }

  /** API-TRN-15. `PUT`: la ocurrencia tiene a lo sumo un borrador; 201 si lo creó, 200 si ya existía (09v10:927-945). */
  @Put('training/occurrences/:occurrenceId/execution-draft')
  async abrirBorrador(@Param('occurrenceId') occurrenceId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ejecuciones.abrirBorrador(actorDe(req), occurrenceId, cuerpo, contextoDe(req)));
  }

  /** API-TRN-16. */
  @Get('training/execution-drafts/:draftId')
  consultarBorrador(@Param('draftId') draftId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ejecuciones.consultarBorrador(actorDe(req), draftId, query, contextoDe(req));
  }

  /** API-TRN-17. Sin Idempotency-Key: concurrencia por expectedVersion (09v10 §42). */
  @Patch('training/execution-drafts/:draftId')
  async guardarBorrador(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ejecuciones.editarBorrador(actorDe(req), draftId, cuerpo, contextoDe(req)));
  }

  /** API-TRN-18. */
  @Post('training/execution-drafts/:draftId/confirm')
  async confirmar(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ejecuciones.confirmar(actorDe(req), draftId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TRN-19. */
  @Get('training/executions/:executionId')
  consultarEjecucion(@Param('executionId') executionId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.ejecuciones.consultarEjecucion(actorDe(req), executionId, query, contextoDe(req));
  }

  /** API-TRN-20. */
  @Post('training/executions/:executionId/corrections')
  async corregir(@Param('executionId') executionId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ejecuciones.corregir(actorDe(req), executionId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Revisión (UC-P18, UC-I05, UC-I06) ──────────────────────────────────────────────────────
  /** API-TRN-21. */
  @Get('advisees/:adviseeId/training/review-context')
  contextoDeRevision(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.contexto(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-TRN-22. */
  @Post('advisees/:adviseeId/training/reviews')
  async registrarRevision(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.revisiones.registrar(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TRN-23. */
  @Get('training/reviews/:reviewId')
  consultarRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.consultar(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-TRN-23-EVIDENCIA (DL-154): la evidencia que guardó la revisión, resuelta con el permiso de hoy. */
  @Get('training/reviews/:reviewId/evidence')
  evidenciaDeRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.evidencia(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-TRN-23-LISTA (REV-A, DL-134): las revisiones de Entrenamiento propias, completas. */
  @Get('me/training/reviews')
  misRevisiones(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.listarPropias(actorDe(req), query, contextoDe(req));
  }

  /** API-TRN-23-PROPIA (REV-A, DL-134). */
  @Get('me/training/reviews/:reviewId')
  miRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.consultarPropia(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-TRN-24. */
  @Post('training/reviews/:reviewId/apply')
  async aplicarRevision(@Param('reviewId') reviewId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.revisiones.aplicar(actorDe(req), reviewId, cuerpo, clave, contextoDe(req)));
  }

  /** Límite de consultas protegidas por actor, desde cualquier red (como API-DSH-03). */
  private limitar(req: Solicitud): void {
    this.limitador.consumir('consultaProtegida', null, actorDe(req).identidadId);
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
