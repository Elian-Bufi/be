import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { HEADER_IDEMPOTENCY_KEY, type MaquinaEnElSalonResponse, type MaquinaPublicaResponse } from '@be/domain';
import type { Response } from 'express';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorDe, SesionGuard, type SolicitudAutenticada } from '../sesion/sesion.guard';
import { MaquinasService } from './maquinas.service';

type Solicitud = SolicitudAutenticada & SolicitudConContexto;
type Consulta = Record<string, unknown>;

/** API-MAQ-01 a 06 (DL-272), 09 y 10 (DL-273): quien administra un gimnasio. No llevan nada de una persona. Decide el servicio, en su transacción. */
@Controller('gyms')
@UseGuards(SesionGuard)
export class MaquinasController {
  constructor(private readonly maquinas: MaquinasService) {}

  /** API-MAQ-01. */
  @Get()
  listar(@Query() query: Consulta, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.maquinas.listar(actorDe(req), contextoDe(req));
  }

  /** API-MAQ-02. */
  @Post()
  async crear(@Body() cuerpo: unknown, @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined, @Query() query: Consulta, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.maquinas.crear(actorDe(req), cuerpo, clave, contextoDe(req)));
  }

  /** API-MAQ-03. */
  @Get(':gymId')
  consultar(@Param('gymId') gymId: string, @Query() query: Consulta, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.maquinas.consultar(actorDe(req), gymId, contextoDe(req));
  }

  /** API-MAQ-04. Va solo lo que cambia: repetirlo da lo mismo. */
  @Patch(':gymId')
  async cambiarGimnasio(@Param('gymId') gymId: string, @Body() cuerpo: unknown, @Query() query: Consulta, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.maquinas.cambiarGimnasio(actorDe(req), gymId, cuerpo, contextoDe(req)));
  }

  /** API-MAQ-05. */
  @Post(':gymId/machines')
  async sumar(
    @Param('gymId') gymId: string,
    @Body() cuerpo: unknown,
    @Headers(HEADER_IDEMPOTENCY_KEY) clave: string | undefined,
    @Query() query: Consulta,
    @Req() req: Solicitud,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.maquinas.sumar(actorDe(req), gymId, cuerpo, clave, contextoDe(req)));
  }

  /** API-MAQ-06. Va solo lo que cambia: repetirlo da lo mismo. */
  @Patch(':gymId/machines/:machineId')
  async cambiar(@Param('gymId') gymId: string, @Param('machineId') machineId: string, @Body() cuerpo: unknown, @Query() query: Consulta, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.maquinas.cambiar(actorDe(req), gymId, machineId, cuerpo, contextoDe(req)));
  }

  /** API-MAQ-09. */
  @Get(':gymId/floor-plan')
  salon(@Param('gymId') gymId: string, @Query() query: Consulta, @Req() req: Solicitud): Promise<unknown> {
    sinParametrosDeQuery(query);
    return this.maquinas.salon(actorDe(req), gymId, contextoDe(req));
  }

  /** API-MAQ-10. Sin Idempotency-Key: va contra la versión que se vio, y repetir lo que ya quedó da lo mismo. */
  @Put(':gymId/floor-plan')
  async guardarSalon(@Param('gymId') gymId: string, @Body() cuerpo: unknown, @Query() query: Consulta, @Req() req: Solicitud, @Res({ passthrough: true }) res: Response): Promise<unknown> {
    sinParametrosDeQuery(query);
    return responder(res, await this.maquinas.guardarSalon(actorDe(req), gymId, cuerpo, contextoDe(req)));
  }
}

/** API-MAQ-07 y 08 (DL-272), y 11 (DL-273): lo que abre quien escanea. Sin sesión, y sin guardar quién ni desde dónde. */
@Controller('machines')
export class MaquinasPublicasController {
  constructor(
    private readonly maquinas: MaquinasService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-MAQ-07 — PUBLIC. */
  @Get(':code')
  consultar(@Param('code') code: string, @Query() query: Consulta, @Req() req: SolicitudConContexto): Promise<MaquinaPublicaResponse> {
    sinParametrosDeQuery(query);
    this.limitador.consumir('maquina', contextoDe(req).direccionIp);
    return this.maquinas.publica(code);
  }

  /** API-MAQ-08 — PUBLIC. */
  @Post(':code/openings')
  @HttpCode(204)
  async abrir(@Param('code') code: string, @Query() query: Consulta, @Req() req: SolicitudConContexto): Promise<void> {
    sinParametrosDeQuery(query);
    const red = contextoDe(req).direccionIp;
    this.limitador.consumir('maquina', red);
    this.limitador.consumir('aperturaDeMaquina', red, code);
    await this.maquinas.contarApertura(code);
  }

  /** API-MAQ-11 — PUBLIC. */
  @Get(':code/floor-plan')
  dondeEsta(@Param('code') code: string, @Query() query: Consulta, @Req() req: SolicitudConContexto): Promise<MaquinaEnElSalonResponse> {
    sinParametrosDeQuery(query);
    this.limitador.consumir('maquina', contextoDe(req).direccionIp);
    return this.maquinas.dondeEsta(code);
  }
}

function responder(res: Response, resultado: ResultadoIdempotente): unknown {
  res.status(resultado.estadoHttp);
  return resultado.cuerpo;
}
