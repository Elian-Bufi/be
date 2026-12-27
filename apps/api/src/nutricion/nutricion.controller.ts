import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { BusquedaEnCatalogoRequestSchema, HEADER_IDEMPOTENCY_KEY } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { comoConsultaDeLista } from '../http/paginacion';
import { sinParametrosDeQuery, validarCuerpo } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { CatalogoService } from './catalogo.service';
import { EvaluacionesService } from './evaluaciones.service';
import { ImportacionNutricionalService } from './importacion.service';
import { IngestasService } from './ingestas.service';
import { PlanesService } from './planes.service';
import { PlantillasNutricionalesService } from './plantillas.service';
import { PreparacionesDePlantillaDeComidasService } from './preparaciones-de-plantilla.service';
import { RangosDeNutricionService } from './rangos.service';
import { RevisionesService } from './revisiones.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;

/**
 * Familia NUT (09v9; CONS §11.2) y API-INT-NUT-01 a 03 (09v12; la importación de Open Food Facts es WP-08). AuthN SESSION en la demo sintética (08 §25; WP-04 §4).
 * Ningún handler decide autorización: cada servicio invoca al PDP dentro de su transacción (EjecutorNutricional).
 * Las lecturas de datos de salud consumen el límite de consultas protegidas del actor, como API-DSH-03.
 */
@Controller()
@UseGuards(SesionGuard)
export class NutricionController {
  constructor(
    private readonly evaluaciones: EvaluacionesService,
    private readonly planes: PlanesService,
    private readonly catalogo: CatalogoService,
    private readonly ingestas: IngestasService,
    private readonly revisiones: RevisionesService,
    private readonly limitador: LimitadorService,
    private readonly importacion: ImportacionNutricionalService,
    private readonly plantillas: PlantillasNutricionalesService,
    private readonly preparaciones: PreparacionesDePlantillaDeComidasService,
    private readonly rangos: RangosDeNutricionService,
  ) {}

  // ─── Evaluación y objetivo (UC-P09) ─────────────────────────────────────────────────────────
  /** API-NUT-01. */
  @Post('advisees/:adviseeId/nutrition/evaluations')
  async crearEvaluacion(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.evaluaciones.crearEvaluacion(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-NUT-02. */
  @Get('advisees/:adviseeId/nutrition/evaluations')
  listarEvaluaciones(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.listarEvaluaciones(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-NUT-03. */
  @Get('nutrition/evaluations/:evaluationId')
  consultarEvaluacion(@Param('evaluationId') evaluationId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.consultarEvaluacion(actorDe(req), evaluationId, query, contextoDe(req));
  }

  /** API-NUT-04. */
  @Post('advisees/:adviseeId/nutrition/objectives')
  async crearObjetivo(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.evaluaciones.crearObjetivo(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-NUT-06. Declarada antes que NUT-05 no hace falta: son rutas distintas. */
  @Get('advisees/:adviseeId/nutrition/objectives/effective')
  objetivoEfectivo(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.objetivoEfectivo(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-NUT-05. */
  @Get('advisees/:adviseeId/nutrition/objectives')
  listarObjetivos(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.evaluaciones.listarObjetivos(actorDe(req), adviseeId, query, contextoDe(req));
  }

  // ─── Plan (UC-P10, UC-P11) ──────────────────────────────────────────────────────────────────
  /** API-NUT-07. */
  @Post('advisees/:adviseeId/nutrition/plans')
  async crearBorrador(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.crearBorrador(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-NUT-08. */
  @Get('advisees/:adviseeId/nutrition/plans')
  listarPlanes(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.planes.listar(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-NUT-09. */
  @Get('nutrition/plans/:planId')
  consultarPlan(@Param('planId') planId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.planes.consultar(actorDe(req), planId, query, contextoDe(req));
  }

  /** API-NUT-10. Sin Idempotency-Key: concurrencia por `expectedVersion` (09v9:523-562). */
  @Patch('nutrition/plans/:planId')
  async editarBorrador(@Param('planId') planId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.editarBorrador(actorDe(req), planId, cuerpo, contextoDe(req)));
  }

  /** API-NUT-11. */
  @Post('nutrition/plans/:planId/validate')
  async validarPlan(@Param('planId') planId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.validar(actorDe(req), planId, cuerpo, contextoDe(req)));
  }

  /** API-NUT-12. */
  @Post('nutrition/plans/:planId/activate')
  async activarPlan(@Param('planId') planId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.activar(actorDe(req), planId, cuerpo, clave, contextoDe(req)));
  }

  /** API-PLN-01 (TB-38; ED-31): la estimación de cada opción del plan, calculada por el servidor. */
  @Get('nutrition/plans/:planId/option-estimates')
  estimacionesDeLasOpciones(@Param('planId') planId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.planes.estimacionesDeLasOpciones(actorDe(req), planId, query, contextoDe(req));
  }

  /** API-PLN-02 (TB-39; ED-34): los rangos de macronutrientes del plan, con los gramos y el peso del que salieron. */
  @Get('nutrition/plans/:planId/ranges')
  rangosDelPlan(@Param('planId') planId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.rangos.leer(actorDe(req), planId, query, contextoDe(req));
  }

  /** API-PLN-03 (TB-39; ED-34): escribe los rangos de un borrador. Sin Idempotency-Key: concurrencia por `expectedRevision`. */
  @Put('nutrition/plans/:planId/ranges')
  async escribirRangos(@Param('planId') planId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.rangos.escribir(actorDe(req), planId, cuerpo, contextoDe(req)));
  }

  /** API-PLN-07 (DL-163 D-21; TB-47): descartar un borrador que nunca se activó. */
  @Post('nutrition/plans/:planId/discard')
  async descartarBorrador(@Param('planId') planId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.planes.descartar(actorDe(req), planId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Catálogo ───────────────────────────────────────────────────────────────────────────────
  /** API-NUT-13. Contrato legado: `q` en la URL. La web busca con API-NUT-13-BUSQUEDA. */
  @Get('nutrition/catalog-items')
  listarCatalogo(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.catalogo.listar(actorDe(req), query);
  }

  /**
   * API-NUT-13-BUSQUEDA (DL-130): la misma lectura con el texto en el cuerpo. Es una lectura: 200, sin Idempotency-Key.
   * El registro de requests guarda solo la ruta, nunca el cuerpo. Cada alimento suma el nombre alternativo que coincidió
   * (DL-141).
   */
  @Post('nutrition/catalog-items/search')
  @HttpCode(200)
  buscarEnCatalogo(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    const b = validarCuerpo(BusquedaEnCatalogoRequestSchema, cuerpo);
    return this.catalogo.buscar(actorDe(req), comoConsultaDeLista(b));
  }

  /** API-INT-NUT-01. */
  @Post('nutrition/catalog-items')
  async crearElemento(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.catalogo.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  // ─── Plantillas de plan de comidas del profesional (PF-09; DL-108) ─────────────────────────────
  /** API-TPN-01. */
  @Post('nutrition/plan-templates')
  async crearPlantilla(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-TPN-02. */
  @Get('nutrition/plan-templates')
  listarPlantillas(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.plantillas.listar(actorDe(req), query, contextoDe(req));
  }

  /** API-TPN-03. */
  @Get('nutrition/plan-templates/:templateId')
  consultarPlantilla(@Param('templateId') templateId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.plantillas.consultar(actorDe(req), templateId, contextoDe(req));
  }

  /** API-TPN-04. */
  @Post('nutrition/plan-templates/:templateId/versions')
  async nuevaVersionDePlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.nuevaVersion(actorDe(req), templateId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TPN-05. */
  @Patch('nutrition/plan-templates/:templateId')
  async editarPlantilla(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.plantillas.editar(actorDe(req), templateId, cuerpo, contextoDe(req)));
  }

  // ─── DL-266: la preparación de una plantilla de comidas, sin persona ─────────────────────────────
  /** API-TPN-06. */
  @Post('nutrition/plan-template-drafts')
  async crearPreparacion(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-TPN-07. `PUT`: una preparación por plantilla; 201 si la abrió, 200 si ya estaba. */
  @Put('nutrition/plan-templates/:templateId/draft')
  async abrirPreparacion(@Param('templateId') templateId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.abrir(actorDe(req), templateId, cuerpo, contextoDe(req)));
  }

  /** API-TPN-08. */
  @Get('nutrition/plan-template-drafts')
  listarPreparaciones(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.preparaciones.listar(actorDe(req), query, contextoDe(req));
  }

  /** API-TPN-09. */
  @Get('nutrition/plan-template-drafts/:draftId')
  consultarPreparacion(@Param('draftId') draftId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.preparaciones.consultar(actorDe(req), draftId, contextoDe(req));
  }

  /** API-TPN-10. Sin Idempotency-Key: concurrencia por expectedVersion, como API-NUT-10. */
  @Patch('nutrition/plan-template-drafts/:draftId')
  async guardarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.guardar(actorDe(req), draftId, cuerpo, contextoDe(req)));
  }

  /** API-TPN-11. */
  @Post('nutrition/plan-template-drafts/:draftId/review')
  async revisarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.revisar(actorDe(req), draftId, cuerpo, contextoDe(req)));
  }

  /** API-TPN-12. */
  @Post('nutrition/plan-template-drafts/:draftId/publish')
  async publicarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.publicar(actorDe(req), draftId, cuerpo, clave, contextoDe(req)));
  }

  /** API-TPN-13. */
  @Post('nutrition/plan-template-drafts/:draftId/discard')
  async descartarPreparacion(@Param('draftId') draftId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.preparaciones.descartar(actorDe(req), draftId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Importación controlada de Open Food Facts (UC-I07; WP-08) ──────────────────────────────
  /** API-INT-NUT-02. */
  @Post('nutrition/catalog-import-candidates')
  async crearCandidato(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.importacion.crearCandidato(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-INT-NUT-03. */
  @Post('nutrition/catalog-import-candidates/:candidateId/resolve')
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
  // ─── Ingesta (UC-P12) ───────────────────────────────────────────────────────────────────────
  /** API-NUT-14. */
  @Get('me/nutrition/today')
  hoy(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ingestas.hoy(actorDe(req), query, contextoDe(req));
  }

  /** API-NUT-15. */
  @Post('me/nutrition/executions')
  async registrarIngesta(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ingestas.registrar(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** Registros propios del asesorado (B10-05 NUT-11; DL-055). */
  @Get('me/nutrition/executions')
  listarIngestasPropias(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    return this.ingestas.listarPropias(actorDe(req), query, contextoDe(req));
  }

  /** API-NUT-16. */
  @Get('nutrition/executions/:executionId')
  consultarIngesta(@Param('executionId') executionId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.ingestas.consultar(actorDe(req), executionId, query, contextoDe(req));
  }

  /** API-NUT-21. */
  @Post('nutrition/executions/:executionId/corrections')
  async corregirIngesta(@Param('executionId') executionId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.ingestas.corregir(actorDe(req), executionId, cuerpo, clave, contextoDe(req)));
  }

  // ─── Revisión (UC-P13, UC-I05, UC-I06) ──────────────────────────────────────────────────────
  /** API-NUT-17. */
  @Get('advisees/:adviseeId/nutrition/review-context')
  contextoDeRevision(@Param('adviseeId') adviseeId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.contexto(actorDe(req), adviseeId, query, contextoDe(req));
  }

  /** API-NUT-18. */
  @Post('advisees/:adviseeId/nutrition/reviews')
  async registrarRevision(@Param('adviseeId') adviseeId: string, @Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.revisiones.registrar(actorDe(req), adviseeId, cuerpo, clave, contextoDe(req)));
  }

  /** API-NUT-19. */
  @Get('nutrition/reviews/:reviewId')
  consultarRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.consultar(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-NUT-19-EVIDENCIA (DL-154): la evidencia que guardó la revisión, resuelta con el permiso de hoy. */
  @Get('nutrition/reviews/:reviewId/evidence')
  evidenciaDeRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.evidencia(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-NUT-19-LISTA (REV-A, DL-134): las revisiones de Nutrición propias, completas. */
  @Get('me/nutrition/reviews')
  misRevisiones(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.listarPropias(actorDe(req), query, contextoDe(req));
  }

  /** API-NUT-19-PROPIA (REV-A, DL-134). */
  @Get('me/nutrition/reviews/:reviewId')
  miRevision(@Param('reviewId') reviewId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    this.limitar(req);
    return this.revisiones.consultarPropia(actorDe(req), reviewId, query, contextoDe(req));
  }

  /** API-NUT-20. */
  @Post('nutrition/reviews/:reviewId/apply')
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
