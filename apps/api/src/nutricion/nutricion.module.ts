import { InformeEnLaRevisionModule } from '../informe/informe-en-la-revision.module';
import { Module } from '@nestjs/common';
import { IntegracionesModule } from '../integraciones/integraciones.module';
import { MediosModule } from '../medios/medios.module';
import { SesionModule } from '../sesion/sesion.module';
import { AlimentosController } from './alimentos.controller';
import { AlimentosService } from './alimentos.service';
import { CatalogoDeBeAdministradoService } from './catalogo-de-be-administrado.service';
import { CatalogoService } from './catalogo.service';
import { EjecutorNutricional } from './ejecutor';
import { EvaluacionesService } from './evaluaciones.service';
import { FavoritasDeNutricionController } from './favoritas.controller';
import { FavoritasDeNutricionService } from './favoritas.service';
import { HabitualesNutricionalesController } from './habituales.controller';
import { HabitualesNutricionalesService } from './habituales.service';
import { ImportacionNutricionalService } from './importacion.service';
import { IngestasService } from './ingestas.service';
import { NutricionController } from './nutricion.controller';
import { ObjetivoYCalculadorController } from './objetivo-y-calculador.controller';
import { ObjetivoYCalculadorService } from './objetivo-y-calculador.service';
import { PlanesService } from './planes.service';
import { PlantillasNutricionalesService } from './plantillas.service';
import { PreparacionesDePlantillaDeComidasService } from './preparaciones-de-plantilla.service';
import { RangosDeNutricionService } from './rangos.service';
import { RecetasController } from './recetas.controller';
import { RecetasService } from './recetas.service';
import { RegistroDeComidasController } from './registro-de-comidas.controller';
import { RegistroDeComidasService } from './registro-de-comidas.service';
import { RevisionDeAlimentosService } from './revision-de-alimentos.service';
import { PropuestasAlRecetarioService } from './propuestas-al-recetario.service';
import { RecetarioAdministradoService } from './recetario-administrado.service';
import { RevisionesService } from './revisiones.service';

/**
 * B-07 — Circuito nutricional (06 §10). El PDP (AutorizacionModule) y el Proceso (ProcesoModule) son globales: este
 * módulo no decide autorización ni gestiona el ciclo del Proceso por su cuenta. Las recetas (DL-119) y el registro v2
 * (DL-121) citan medios privados (DL-120), que viven en su propio módulo.
 */
@Module({
  imports: [SesionModule, IntegracionesModule, MediosModule, InformeEnLaRevisionModule],
  controllers: [NutricionController, HabitualesNutricionalesController, FavoritasDeNutricionController, RecetasController, RegistroDeComidasController, AlimentosController, ObjetivoYCalculadorController],
  providers: [
    EjecutorNutricional,
    CatalogoService,
    EvaluacionesService,
    PlanesService,
    PlantillasNutricionalesService,
    // DL-266: preparar una plantilla de comidas sin persona (API-TPN-06 a 13).
    PreparacionesDePlantillaDeComidasService,
    RangosDeNutricionService,
    HabitualesNutricionalesService,
    // DL-251: la estrella de sus recetas y de sus plantillas (API-FAV-01 a 03).
    FavoritasDeNutricionService,
    IngestasService,
    RevisionesService,
    ImportacionNutricionalService,
    RecetasService,
    RegistroDeComidasService,
    AlimentosService,
    RevisionDeAlimentosService,
    // DL-191 (WP-RECETARIO-E-IMAGENES): Administración revisa las propuestas al Recetario de BE.
    PropuestasAlRecetarioService,
    // ABM del Recetario de BE (2026-12-01): Administración crea, modifica, da de baja y carga la foto.
    RecetarioAdministradoService,
    // DL-186 (WP-OBJETIVO-Y-CALCULADOR): el objetivo con una toma de referencia y el calculador de macros.
    ObjetivoYCalculadorService,
    // DL-215: el catálogo de alimentos de BE en Administración (alta, cambios y baja).
    CatalogoDeBeAdministradoService,
  ],
  // DL-163 D-13, ampliada (TB-52): el plan compartido (API-RES-06) se lee con la misma lectura que usa la persona.
  // DL-180 (NUA-04): Administración revisa los alimentos cargados a mano desde su controlador, como las incidencias.
  // DL-191 (REC-08): las propuestas al Recetario de BE, también desde el controlador de Administración.
  // ABM del Recetario de BE (2026-12-01): lo mismo para crear, modificar y dar de baja las recetas del recetario.
  // DL-215: el catálogo de alimentos de BE, desde su controlador de Administración.
  exports: [PlanesService, EvaluacionesService, RevisionDeAlimentosService, PropuestasAlRecetarioService, RecetarioAdministradoService, CatalogoDeBeAdministradoService],
})
export class NutricionModule {}
