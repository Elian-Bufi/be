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
import { CatalogoDeAlimentosController } from './catalogo-de-alimentos.controller';
import { EjerciciosDeTodosService } from './ejercicios-de-todos.service';
import { PlantillasDeBeAdminService } from './plantillas-de-be-admin.service';
import { RecetarioAdministradoController } from './recetario-administrado.controller';
import { SegundoFactorGuard, SesionAdministrativaGuard } from './sesion-administrativa.guard';

/**
 * WP-ADMINISTRACION (DL-155; docs/paquetes/WP-ADMINISTRACION.md): la administración de profesionales por área, con
 * identidad administrativa separada y segundo factor TOTP. El rol lo asigna solo el comando interno
 * (`administracion/comando.ts`, D-3): nada de este módulo concede ni retira el rol.
 */
@Module({
  imports: [SesionModule, ProfesionalModule, DerechosModule, RecuperacionModule, IncidenciasModule, NutricionModule, MediosModule],
  // El ABM del Recetario de BE (2026-12-01) va en su propio controlador, con el mismo prefijo y los mismos guardias.
  // DL-215: el catálogo de alimentos de BE (API-ALI-10 a 14), también en su propio controlador.
  controllers: [AdministracionController, RecetarioAdministradoController, CatalogoDeAlimentosController],
  providers: [AccesoAdministrativoService, AdministracionService, SesionAdministrativaGuard, SegundoFactorGuard, PlantillasDeBeAdminService, EjerciciosDeTodosService],
})
export class AdministracionModule {}
