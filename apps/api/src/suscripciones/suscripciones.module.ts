import { Module } from '@nestjs/common';
import { SegundoFactorGuard, SesionAdministrativaGuard } from '../administracion/sesion-administrativa.guard';
import { SesionModule } from '../sesion/sesion.module';
import { ComercialController } from './comercial.controller';
import { ComercialService } from './comercial.service';
import { NotificacionesDePagosService } from './notificaciones.service';
import { PagoSimuladoService } from './pago-simulado.service';
import { ProveedoresDePagos } from './proveedores.service';
import { SuscripcionesController } from './suscripciones.controller';
import { SuscripcionesService } from './suscripciones.service';

/**
 * WP-SUSCRIPCIONES (DL-206; docs/paquetes/WP-SUSCRIPCIONES.md): las suscripciones de los profesionales con Mercado Pago
 * (o el proveedor simulado), sus notificaciones y lo comercial de Administración, familia SUS (API-SUS-01 a 15). Nada de
 * este módulo toca habilitaciones, permisos ni consentimientos: sin pago no se bloquea nada (SUS-D01). La auditoría, la
 * idempotencia y el límite vienen de la plataforma; las personas activas, del Proceso (global).
 */
@Module({
  imports: [SesionModule],
  controllers: [SuscripcionesController, ComercialController],
  providers: [ProveedoresDePagos, SuscripcionesService, NotificacionesDePagosService, PagoSimuladoService, ComercialService, SesionAdministrativaGuard, SegundoFactorGuard],
})
export class SuscripcionesModule {}
