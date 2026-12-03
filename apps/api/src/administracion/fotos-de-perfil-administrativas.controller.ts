import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { FotosDePerfilResponse } from '@be/domain';
import { contextoDe, type SolicitudConContexto } from '../http/contexto';
import { FotosDePerfilService } from '../medios/fotos-de-perfil.service';
import { LimitadorService } from '../plataforma/limitador.service';
import { actorAdministrativoDe, OperacionAdministrativa, SegundoFactorGuard, SesionAdministrativaGuard, type SolicitudAdministrativa } from './sesion-administrativa.guard';

type Solicitud = SolicitudAdministrativa & SolicitudConContexto;

/**
 * DL-219 · API-FPF-04: Administración ve la foto de perfil de un profesional (la ficha y la lista) y la de quien pidió
 * serlo (los pedidos), con su sesión, el rol vigente y el segundo factor. La de una persona que no es ni pidió ser
 * profesional, no. Prefijo global /api/v1.
 */
@Controller()
export class FotosDePerfilAdministrativasController {
  constructor(
    private readonly servicio: FotosDePerfilService,
    private readonly limitador: LimitadorService,
  ) {}

  /** API-FPF-04 — SESSION_MFA. */
  @Get('admin/profile-photos')
  @OperacionAdministrativa('API-FPF-04')
  @UseGuards(SesionAdministrativaGuard, SegundoFactorGuard)
  fotos(@Query() query: Record<string, unknown>, @Req() req: Solicitud): Promise<FotosDePerfilResponse> {
    const actor = actorAdministrativoDe(req);
    this.limitador.consumir('consultaProtegida', null, actor.identidadId);
    return this.servicio.deAdministracion(actor.identidadId, query, contextoDe(req));
  }
}
