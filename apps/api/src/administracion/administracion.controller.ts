import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  HEADER_IDEMPOTENCY_KEY,
  type CodigosDeRecuperacionResponse,
  type DetalleDeIncidenciaResponse,
  type EjercicioDeAdministracionResponse,
  type ListaDeEjerciciosDeTodosResponse,
  type ConfiguracionConfirmadaResponse,
  type CuentasPorAreaResponse,
  type ConfiguracionDelAutenticadorResponse,
  type EstadoDeSesionAdministrativaResponse,
  type FichaDeProfesionalResponse,
  type HistorialAdministrativoResponse,
  type ListaAdministrativaDeIncidenciasResponse,
  type ListaDeAlimentosParaRevisarResponse,
  type ListaDePropuestasParaRevisarResponse,
  type ListaDeParecidosResponse,
  type ListaDeVerificadosResponse,
  type ListaAdministrativaDePedidosDeDerechoResponse,
  type ListaDeProfesionalesResponse,
  type RecuperacionAsistidaResponse,
  type SegundoFactorRestablecidoResponse,
  type SegundoFactorVerificadoResponse,
  type SesionAdministrativaResponse,
} from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import { borrarCookieDeReanudacion, PERFIL_ADMINISTRATIVO } from '../sesion/reanudacion.service';
import { DerechosService } from '../derechos/derechos.service';
import { IncidenciasService } from '../incidencias/incidencias.service';
import { PropuestasAlRecetarioService } from '../nutricion/propuestas-al-recetario.service';
import { RevisionDeAlimentosService } from '../nutricion/revision-de-alimentos.service';
import { RecuperacionService } from '../recuperacion/recuperacion.service';
import { AccesoAdministrativoService } from './acceso-administrativo.service';
import { AdministracionService } from './administracion.service';
import { EjerciciosDeTodosService } from './ejercicios-de-todos.service';
import { PlantillasDeBeAdminService } from './plantillas-de-be-admin.service';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from './sesion-administrativa.guard';

type Solicitud = SolicitudAdministrativa & SolicitudConContexto;

/**
 * WP-ADMINISTRACION (DL-155): la familia ADM, API-ADM-01 a 13; desde UF-04 de WP-USO-FINAL (DL-169), también API-ADM-14
 * (incorporar un profesional) y 15 (cambiar su nombre profesional); desde UF-06, 16 y 17 (los pedidos de derechos), y desde
 * UF-03, 18 (la recuperación asistida). Desde RF-068 (DL-172), las incidencias: API-INC-03 a 05. Desde DL-180, la revisión
 * de los alimentos cargados a mano: API-ALI-05 a 09; desde DL-191, las propuestas al Recetario de BE: API-RCT-04 y 05; desde
 * DL-207, el catálogo de ejercicios de todos: API-CEJ-01 a 07.
 * Prefijo global /api/v1.
 * - Sin guard: abrir y reanudar la sesión (el primer factor y la cookie) y cerrarla (idempotente).
 * - `SesionAdministrativaGuard`: una sesión administrativa válida, con el rol vigente. Alcanza solo para el segundo factor
 *   y para el estado de la propia sesión.
 * - `SesionAdministrativaGuard` + `SegundoFactorGuard` (SESSION_MFA): todo lo que lee o decide.
 * El cliente no aporta nada a la autorización: ni rol, ni nivel, ni el estado de su segundo factor.
 */
@Controller('admin')
export class AdministracionController {
  constructor(
    private readonly acceso: AccesoAdministrativoService,
    private readonly administracion: AdministracionService,
    private readonly derechos: DerechosService,
    private readonly recuperacion: RecuperacionService,
    private readonly incidencias: IncidenciasService,
    private readonly alimentos: RevisionDeAlimentosService,
    private readonly propuestas: PropuestasAlRecetarioService,
    private readonly plantillasDeBe: PlantillasDeBeAdminService,
    private readonly ejercicios: EjerciciosDeTodosService,
  ) {}

  /** API-ADM-01 — PUBLIC. */
  @Post('auth/sessions')
  @HttpCode(201)
  iniciar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<SesionAdministrativaResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.iniciar(cuerpo, contextoDe(req), res);
  }

  /** API-ADM-02 — con la cookie de reanudación de Administración. */
  @Post('auth/sessions/resume')
  @HttpCode(200)
  reanudar(@Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<SesionAdministrativaResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.reanudar(req.get('cookie'), req.get('origin'), contextoDe(req), res);
  }

  /** API-ADM-03 — idempotente; borra la cookie. */
  @Delete('auth/sessions/current')
  @HttpCode(204)
  async cerrar(@Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<void> {
    sinParametrosDeQuery(query);
    await this.acceso.cerrar(req.get('authorization'), contextoDe(req));
    borrarCookieDeReanudacion(res, PERFIL_ADMINISTRATIVO);
  }

  /** API-ADM-04 — primer factor. */
  @Get('auth/sessions/current')
  @OperacionAdministrativa('API-ADM-04')
  @UseGuards(SesionAdministrativaGuard)
  estado(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<EstadoDeSesionAdministrativaResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.estado(actorAdministrativoDe(req));
  }

  /** API-ADM-05 — primer factor. */
  @Post('auth/sessions/current/second-factor')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-05')
  @UseGuards(SesionAdministrativaGuard)
  verificarCodigo(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<SegundoFactorVerificadoResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.verificarCodigo(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-06 — primer factor. */
  @Post('auth/sessions/current/recovery-code')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-06')
  @UseGuards(SesionAdministrativaGuard)
  usarCodigoDeRecuperacion(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<SegundoFactorVerificadoResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.usarCodigoDeRecuperacion(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-07 — primer factor (más el código de incorporación, o el segundo factor y la contraseña para reemplazar). */
  @Post('auth/second-factor/enrollment')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-07')
  @UseGuards(SesionAdministrativaGuard)
  iniciarConfiguracion(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ConfiguracionDelAutenticadorResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.iniciarConfiguracion(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-08 — primer factor. */
  @Post('auth/second-factor/enrollment/confirm')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-08')
  @UseGuards(SesionAdministrativaGuard)
  confirmarConfiguracion(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ConfiguracionConfirmadaResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.confirmarConfiguracion(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-09 — SESSION_MFA más la contraseña. */
  @Post('auth/recovery-codes')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-09')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  regenerarCodigos(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<CodigosDeRecuperacionResponse> {
    sinParametrosDeQuery(query);
    return this.acceso.regenerarCodigos(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-10 — SESSION_MFA. La búsqueda va en el cuerpo, no en la URL. */
  @Post('professionals/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-10')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultar(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDeProfesionalesResponse> {
    sinParametrosDeQuery(query);
    return this.administracion.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-20 — SESSION_MFA (DL-222): cuántas personas y cuántos profesionales hay en cada área. */
  @Get('scope-totals')
  @OperacionAdministrativa('API-ADM-20')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  cuentasPorArea(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<CuentasPorAreaResponse> {
    sinParametrosDeQuery(query);
    return this.administracion.cuentasPorArea(actorAdministrativoDe(req), contextoDe(req));
  }

  /** API-ADM-11 — SESSION_MFA. */
  @Get('professionals/:professionalId')
  @OperacionAdministrativa('API-ADM-11')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  ficha(@Param('professionalId') profesionalId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<FichaDeProfesionalResponse> {
    sinParametrosDeQuery(query);
    return this.administracion.ficha(actorAdministrativoDe(req), profesionalId, contextoDe(req));
  }

  /** API-ADM-12 — SESSION_MFA. */
  @Get('professionals/:professionalId/history')
  @OperacionAdministrativa('API-ADM-12')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  historial(@Param('professionalId') profesionalId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<HistorialAdministrativoResponse> {
    return this.administracion.historial(actorAdministrativoDe(req), profesionalId, query, contextoDe(req));
  }

  /** API-ADM-13 — SESSION_MFA, Idempotency-Key requerida. */
  @Post('professionals/:professionalId/scopes/:scope/decisions')
  @OperacionAdministrativa('API-ADM-13')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async decidir(
    @Param('professionalId') profesionalId: string,
    @Param('scope') alcance: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.administracion.decidir(actorAdministrativoDe(req), profesionalId, alcance, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-ADM-14 — SESSION_MFA, Idempotency-Key requerida (UF-04 de WP-USO-FINAL, DL-169). */
  @Post('professionals')
  @OperacionAdministrativa('API-ADM-14')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async incorporar(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.administracion.incorporar(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-ADM-15 — SESSION_MFA, Idempotency-Key requerida (UF-04 de WP-USO-FINAL, DL-169). */
  @Post('professionals/:professionalId/name')
  @OperacionAdministrativa('API-ADM-15')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async cambiarNombre(
    @Param('professionalId') profesionalId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.administracion.cambiarNombre(actorAdministrativoDe(req), profesionalId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-ADM-16 — SESSION_MFA. Los pedidos de derechos de las personas (UF-06 de WP-USO-FINAL, DL-169). */
  @Post('data-rights-requests/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-16')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  pedidosDeDerecho(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaAdministrativaDePedidosDeDerechoResponse> {
    sinParametrosDeQuery(query);
    return this.derechos.consultarParaAdministracion(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ADM-17 — SESSION_MFA, Idempotency-Key requerida. Resolver un pedido de derechos (UF-06). */
  @Post('data-rights-requests/:requestId/resolution')
  @OperacionAdministrativa('API-ADM-17')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async resolverPedidoDeDerecho(
    @Param('requestId') pedidoId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.derechos.resolver(actorAdministrativoDe(req), pedidoId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /**
   * API-ADM-18 — SESSION_MFA, sin Idempotency-Key: la recuperación asistida (UF-03 de WP-USO-FINAL, UF-D9). Cada pedido
   * emite un código nuevo y anula el anterior; el código no se guarda en ningún lado en claro.
   */
  @Post('access-recoveries')
  @HttpCode(201)
  @OperacionAdministrativa('API-ADM-18')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  recuperacionAsistida(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<RecuperacionAsistidaResponse> {
    sinParametrosDeQuery(query);
    return this.recuperacion.emitirAsistida(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /**
   * API-ADM-19 — SESSION_MFA, sin Idempotency-Key: restablecer el segundo factor de un profesional (UF-11 de WP-USO-FINAL,
   * UF-T56). Repetirlo no cambia más de lo que ya cambió.
   */
  @Post('professional-second-factor-resets')
  @HttpCode(200)
  @OperacionAdministrativa('API-ADM-19')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  restablecerSegundoFactor(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<SegundoFactorRestablecidoResponse> {
    sinParametrosDeQuery(query);
    return this.administracion.restablecerSegundoFactor(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  // ─── RF-068 (DL-172): las incidencias administrativas mínimas ─────────────────────────────────────

  /** API-INC-03 — SESSION_MFA. Los filtros van en el cuerpo. */
  @Post('incidents/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-INC-03')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarIncidencias(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaAdministrativaDeIncidenciasResponse> {
    sinParametrosDeQuery(query);
    return this.incidencias.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-INC-04 — SESSION_MFA. */
  @Get('incidents/:incidentId')
  @OperacionAdministrativa('API-INC-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  incidencia(@Param('incidentId') incidenciaId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<DetalleDeIncidenciaResponse> {
    sinParametrosDeQuery(query);
    return this.incidencias.detalle(actorAdministrativoDe(req), incidenciaId, contextoDe(req));
  }

  /** API-INC-05 — SESSION_MFA, Idempotency-Key requerida. */
  @Post('incidents/:incidentId/updates')
  @OperacionAdministrativa('API-INC-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async cambiarEstadoDeIncidencia(
    @Param('incidentId') incidenciaId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.incidencias.cambiarEstado(actorAdministrativoDe(req), incidenciaId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  // ─── DL-180 (WP-NUTRICION-ALIMENTOS, NUA-04): la revisión de los alimentos cargados a mano ─────────────────────

  /** API-ALI-05 — SESSION_MFA. El texto y el estado van en el cuerpo. */
  @Post('foods/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ALI-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarAlimentos(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDeAlimentosParaRevisarResponse> {
    sinParametrosDeQuery(query);
    return this.alimentos.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ALI-07 — SESSION_MFA. Los verificados, para elegir el equivalente. */
  @Post('foods/verified/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ALI-07')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  buscarVerificados(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDeVerificadosResponse> {
    sinParametrosDeQuery(query);
    return this.alimentos.buscarVerificados(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ALI-08 — SESSION_MFA. Las cargas a mano agrupadas por nombre parecido (NUA-D15). */
  @Post('foods/similar/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-ALI-08')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarParecidos(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDeParecidosResponse> {
    sinParametrosDeQuery(query);
    return this.alimentos.parecidos(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-ALI-09 — SESSION_MFA, Idempotency-Key requerida. Sumar al canon (NUA-D16). */
  @Post('foods/canon')
  @OperacionAdministrativa('API-ALI-09')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async sumarAlCanon(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.alimentos.sumarAlCanon(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  // ─── DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-05): las Plantillas de BE de Entrenamiento ─────────────────────────

  /** API-TPB-03 — SESSION_MFA. Todas, con su estado y su historia. */
  @Post('training-templates/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-TPB-03')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarPlantillasDeBe(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.plantillasDeBe.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-TPB-04 — SESSION_MFA, Idempotency-Key requerida. Ofrecer o retirar una. */
  @Post('training-templates/:templateKey/decisions')
  @OperacionAdministrativa('API-TPB-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async decidirSobrePlantillaDeBe(
    @Param('templateKey') templateKey: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.plantillasDeBe.decidir(actorAdministrativoDe(req), templateKey, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-TPB-05 (DL-212) — SESSION_MFA, Idempotency-Key requerida. Dar de alta una plantilla. */
  @Post('training-templates')
  @OperacionAdministrativa('API-TPB-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async crearPlantillaDeBe(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Record<string, unknown>, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.plantillasDeBe.crear(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-TPB-06 (DL-212) — SESSION_MFA, Idempotency-Key requerida. Una versión nueva del contenido, contra la vista. */
  @Post('training-templates/:templateKey/versions')
  @OperacionAdministrativa('API-TPB-06')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async versionarPlantillaDeBe(
    @Param('templateKey') templateKey: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.plantillasDeBe.versionar(actorAdministrativoDe(req), templateKey, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  // ─── DL-207 (pedido de Dirección del 2026-12-01): el catálogo de ejercicios de todos ─────────────────────────────

  /** API-CEJ-01 — SESSION_MFA. El texto, el estado y la página van en el cuerpo. */
  @Post('exercises/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-CEJ-01')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarEjercicios(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDeEjerciciosDeTodosResponse> {
    sinParametrosDeQuery(query);
    return this.ejercicios.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-CEJ-02 — SESSION_MFA. */
  @Get('exercises/:exerciseId')
  @OperacionAdministrativa('API-CEJ-02')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  ejercicio(@Param('exerciseId') exerciseId: string, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<EjercicioDeAdministracionResponse> {
    sinParametrosDeQuery(query);
    return this.ejercicios.detalle(actorAdministrativoDe(req), exerciseId, contextoDe(req));
  }

  /** API-CEJ-03 — SESSION_MFA, Idempotency-Key requerida. El alta. */
  @Post('exercises')
  @OperacionAdministrativa('API-CEJ-03')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async crearEjercicio(
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.ejercicios.crear(actorAdministrativoDe(req), cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-CEJ-04 — SESSION_MFA, Idempotency-Key requerida. Cambiar el nombre, los otros nombres, la clasificación o las zonas. */
  @Post('exercises/:exerciseId/changes')
  @OperacionAdministrativa('API-CEJ-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async cambiarEjercicio(
    @Param('exerciseId') exerciseId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.ejercicios.cambiar(actorAdministrativoDe(req), exerciseId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-CEJ-05 — SESSION_MFA, Idempotency-Key requerida. Dar de baja o volver a dar de alta. */
  @Post('exercises/:exerciseId/availability')
  @OperacionAdministrativa('API-CEJ-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async disponibilidadDeEjercicio(
    @Param('exerciseId') exerciseId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.ejercicios.cambiarDisponibilidad(actorAdministrativoDe(req), exerciseId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-CEJ-06 — SESSION_MFA, Idempotency-Key requerida. La intención de subir su imagen (los bytes van por API-MED-02). */
  @Post('exercises/:exerciseId/image-upload-intents')
  @OperacionAdministrativa('API-CEJ-06')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async intencionDeImagenDeEjercicio(
    @Param('exerciseId') exerciseId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.ejercicios.intencionDeImagen(actorAdministrativoDe(req), exerciseId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-CEJ-07 — SESSION_MFA, Idempotency-Key requerida. Asociar la imagen subida o retirarla. */
  @Post('exercises/:exerciseId/image')
  @OperacionAdministrativa('API-CEJ-07')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async imagenDeEjercicio(
    @Param('exerciseId') exerciseId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.ejercicios.cambiarImagen(actorAdministrativoDe(req), exerciseId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  // ─── DL-191 (WP-RECETARIO-E-IMAGENES, REC-08): las propuestas al Recetario de BE ─────────────────────────────────

  /** API-RCT-04 — SESSION_MFA. El estado y la página van en el cuerpo. */
  @Post('recipe-proposals/query')
  @HttpCode(200)
  @OperacionAdministrativa('API-RCT-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  consultarPropuestas(@Body() cuerpo: unknown, @Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<ListaDePropuestasParaRevisarResponse> {
    sinParametrosDeQuery(query);
    return this.propuestas.consultar(actorAdministrativoDe(req), cuerpo, contextoDe(req));
  }

  /** API-RCT-05 — SESSION_MFA, Idempotency-Key requerida. Sumar o no sumar una propuesta. */
  @Post('recipe-proposals/:proposalId/decisions')
  @OperacionAdministrativa('API-RCT-05')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async decidirPropuesta(
    @Param('proposalId') proposalId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.propuestas.decidir(actorAdministrativoDe(req), proposalId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }

  /** API-ALI-06 — SESSION_MFA, Idempotency-Key requerida. */
  @Post('foods/:catalogItemId/decisions')
  @OperacionAdministrativa('API-ALI-06')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  async decidirSobreAlimento(
    @Param('catalogItemId') catalogItemId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Record<string, unknown>,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    const r = await this.alimentos.decidir(actorAdministrativoDe(req), catalogItemId, cuerpo, clave, contextoDe(req));
    res.status(r.estadoHttp);
    return r.cuerpo;
  }
}
