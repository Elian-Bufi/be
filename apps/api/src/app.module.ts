import { DynamicModule, Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import type { Entorno } from './config/entorno';
import { AccesoGoogleModule } from './acceso-google/acceso-google.module';
import { ConexionesModule } from './conexiones/conexiones.module';
import { AdministracionModule } from './administracion/administracion.module';
import { DerechosModule } from './derechos/derechos.module';
import { IncidenciasModule } from './incidencias/incidencias.module';
import { MaquinasModule } from './maquinas/maquinas.module';
import { RecorridosModule } from './recorridos/recorridos.module';
import { RecuperacionModule } from './recuperacion/recuperacion.module';
import { ContactoModule } from './contacto/contacto.module';
import { ENTORNO, VERSION } from './config/tokens';
import type { VersionDesplegada } from './config/version';
import { AutorizacionModule } from './autorizacion/autorizacion.module';
import { ConsentimientoModule } from './consentimiento/consentimiento.module';
import { CarteraModule } from './cartera/cartera.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AnalisisModule } from './analisis/analisis.module';
import { GraficosModule } from './graficos/graficos.module';
import { DIRECTORIO_MIGRACIONES } from './health/health.service';
import { HealthModule } from './health/health.module';
import { FiltroDeErrores } from './http/filtro-de-errores';
import { IdentidadModule } from './identidad/identidad.module';
import { PlataformaModule } from './plataforma/plataforma.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfesionalModule } from './profesional/profesional.module';
import { SesionModule } from './sesion/sesion.module';
import { VinculoModule } from './vinculo/vinculo.module';
import { AntropometriaModule } from './antropometria/antropometria.module';
import { EntrenamientoModule } from './entrenamiento/entrenamiento.module';
import { FormulariosModule } from './formularios/formularios.module';
import { NovedadesModule } from './novedades/novedades.module';
import { CoordinacionModule } from './coordinacion/coordinacion.module';
import { NotasPropiasModule } from './notas-propias/notas-propias.module';
import { ContextoDeLaPersonaModule } from './contexto-de-la-persona/contexto-de-la-persona.module';
import { EvaluacionYFormulariosModule } from './evaluacion-y-formularios/evaluacion-y-formularios.module';
import { MediosModule } from './medios/medios.module';
import { NutricionModule } from './nutricion/nutricion.module';
import { ProcesoModule } from './proceso/proceso.module';
import { ResumenesModule } from './resumenes/resumenes.module';
import { HistoriaAnteriorModule } from './historia-anterior/historia-anterior.module';
import { CompartirModule } from './compartir/compartir.module';
import { RegistroDiarioModule } from './registro-diario/registro-diario.module';
import { FotosDeChequeoModule } from './fotos-de-chequeo/fotos-de-chequeo.module';
import { InformeModule } from './informe/informe.module';

export interface OpcionesApp {
  readonly entorno: Entorno;
  readonly version: VersionDesplegada;
  readonly directorioMigraciones: string;
}

@Global()
@Module({})
class ConfiguracionModule {
  static con(opciones: OpcionesApp): DynamicModule {
    return {
      module: ConfiguracionModule,
      providers: [
        { provide: ENTORNO, useValue: opciones.entorno },
        { provide: VERSION, useValue: opciones.version },
        { provide: DIRECTORIO_MIGRACIONES, useValue: opciones.directorioMigraciones },
      ],
      exports: [ENTORNO, VERSION, DIRECTORIO_MIGRACIONES],
    };
  }
}

/**
 * Monolito modular (07 CAND-07-A).
 * - WP-01: salud.
 * - WP-02: identidad, sesiones y requisito A3.
 * - WP-03: autorización contextual (PDP único), M-02 mínimo, vínculos, consentimientos A3 y B2, y DSH-03 mínimo.
 * - WP-04: circuito nutricional (evaluación, objetivo, plan versionado, ingesta, revisión), Proceso y capacidad.
 * - WP-NUTRICION-RECETAS: recetas, medios privados y registro v2 de comidas (DL-119 a DL-121).
 */
@Module({})
export class AppModule {
  static con(opciones: OpcionesApp): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfiguracionModule.con(opciones),
        PrismaModule,
        PlataformaModule,
        HealthModule,
        SesionModule,
        // DL-138: entrar con Google, verificado por la API.
        AccesoGoogleModule,
        // DL-262: las claves de conexión (familia CNX).
        ConexionesModule,
        AutorizacionModule,
        ProfesionalModule,
        IdentidadModule,
        VinculoModule,
        ConsentimientoModule,
        DashboardModule,
        AnalisisModule,
        // WP-GRAFICOS (DL-174): GR-27, los enfoques del profesional (familia GRF).
        GraficosModule,
        CarteraModule,
        ProcesoModule,
        MediosModule,
        NutricionModule,
        AntropometriaModule,
        EntrenamientoModule,
        FormulariosModule,
        NovedadesModule,
        // DL-140: las notas de coordinación entre los profesionales de una persona.
        CoordinacionModule,
        // PG-16 de WP-PULIDO-GRANDES (DL-173): las notas propias del profesional, que solo lee su autor.
        NotasPropiasModule,
        ContextoDeLaPersonaModule,
        // WP-EVALUACION-Y-FORMULARIOS (DL-185): los formularios vinculados a la evaluación inicial.
        EvaluacionYFormulariosModule,
        // WP-ADMINISTRACION (DL-155): la administración de profesionales por área, con segundo factor.
        AdministracionModule,
        // UF-06 de WP-USO-FINAL (DL-169): los derechos de la persona.
        DerechosModule,
        // UF-03 de WP-USO-FINAL (DL-169): recuperar el acceso local.
        RecuperacionModule,
        // UF-07 de WP-USO-FINAL (DL-169): el canal de ayuda y contacto.
        ContactoModule,
        // DL-163 D-13, ampliada (WP-TABLERO-ALTA-GAMA TB-52 a TB-56): lo que la persona comparte de otras áreas.
        ResumenesModule,
        // WP-HISTORIA-ANTERIOR (DL-175): la historia anterior de un área, para el profesional nuevo, con el permiso de la persona.
        HistoriaAnteriorModule,
        // WP-COMPARTIR (DL-176): compartir casi por omisión, con una sola pantalla de consentimiento al aceptar el vínculo.
        CompartirModule,
        // RF-068 (DL-172): las incidencias administrativas mínimas.
        IncidenciasModule,
        // WP-RECORRIDOS-GUIADOS (DL-195): los recorridos guiados que vio u omitió cada usuario (familia RGU).
        RecorridosModule,
        // DL-272: las máquinas de un gimnasio y su página pública (familia MAQ).
        MaquinasModule,
        // DL-209: el registro diario de la persona, pasos, peso y horas de sueño (familia DIA).
        RegistroDiarioModule,
        // DL-235 (ratificada por Dirección el 2026-12-10): las fotos de chequeo (familia FCH), detrás de BE_FOTOS_DE_CHEQUEO.
        FotosDeChequeoModule,
        InformeModule,
      ],
      // 09v7 T16: todo error sale como ErrorEnvelope, sin detalle interno (DL-005).
      providers: [{ provide: APP_FILTER, useClass: FiltroDeErrores }],
    };
  }
}
