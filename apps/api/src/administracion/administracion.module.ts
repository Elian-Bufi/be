import { Module } from '@nestjs/common';
import { DerechosModule } from '../derechos/derechos.module';
import { IncidenciasModule } from '../incidencias/incidencias.module';
import { MediosModule } from '../medios/medios.module';
import { NutricionModule } from '../nutricion/nutricion.module';
import { RecuperacionModule } from '../recuperacion/recuperacion.module';
import { ProfesionalModule } from '../profesional/profesional.module';
import { SesionModule } from '../sesion/sesion.module';
import { AccesoAdministrativoService } from './acceso-administrativo.service';
import { AdministracionController } from './administracion.controller';
import { AdministracionService } from './administracion.service';
import { EjerciciosDeTodosService } from './ejercicios-de-todos.service';
import { PlantillasDeBeAdminService } from './plantillas-de-be-admin.service';
import { SegundoFactorGuard, SesionAdministrativaGuard } from './sesion-administrativa.guard';

/**
 * WP-ADMINISTRACION (DL-155; docs/paquetes/WP-ADMINISTRACION.md): la administración de profesionales por área, con
 * identidad administrativa separada y segundo factor TOTP. El rol lo asigna solo el comando interno
 * (`administracion/comando.ts`, D-3): nada de este módulo concede ni retira el rol.
 */
@Module({
  imports: [SesionModule, ProfesionalModule, DerechosModule, RecuperacionModule, IncidenciasModule, NutricionModule, MediosModule],
  controllers: [AdministracionController],
  providers: [AccesoAdministrativoService, AdministracionService, SesionAdministrativaGuard, SegundoFactorGuard, PlantillasDeBeAdminService, EjerciciosDeTodosService],
})
export class AdministracionModule {}
