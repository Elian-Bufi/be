import { Controller, Get, HttpCode, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { SinTipoDeSerieInterceptor } from '../http/sin-tipo-de-serie.interceptor';
import { SinSeriesPorTiempoInterceptor } from '../http/sin-series-por-tiempo.interceptor';
import { SinBloquesDeLaSesionInterceptor } from '../http/sin-bloques-de-la-sesion.interceptor';
import type { Prisma } from '@prisma/client';
import {
  conteosDelPeriodo,
  conteosDesde,
  cumpleFiltros,
  ordenarEntradas,
  paginarEntradas,
  PROYECCIONES_DERIVADAS,
  puedenAparecer,
  estimacionDeFuerzaDelPeriodo,
  entrenamientoIndicadoYRegistrado,
  type EstimacionDeFuerzaApi,
  type Alcance,
  type DominioDeAnalisis,
  type EntradaDeLineaDeTiempo,
  type FiltrosDeLineaDeTiempo,
  type LineaDeTiempoResponse,
  type ProyeccionResponse,
  type TipoDeEvento,
} from '@be/domain';
import { decisionesDe, OperacionProtegida, PdpGuard, type SolicitudAutorizada } from '../autorizacion/pdp.guard';
import { leerFilas } from '../antropometria/evolucion.service';
import { EjecucionesDeEntrenamientoService } from '../entrenamiento/ejecuciones.service';
import { instantaneasDe } from '../nutricion/lectura-registro';
import { fechaLocalEn } from '../nutricion/zona';
import { conReintento, momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { actorDe, SesionGuard } from '../sesion/sesion.guard';
import { nombreDeAsesoradoPara } from '../vinculo/lectura';
import { leerBusquedaDeLineaDeTiempo, leerConsultaDeLineaDeTiempo, leerConsultaDeProyeccion, type ConsultaDeLineaDeTiempo, type ConsultaDeProyeccion } from './consultas';
import { ejecucionesDelPeriodo, hayRegistrosDeOtros, registrosDeComidaDelPeriodo, versionesActivadas, versionesDeObjetivo, vigenciasEnElPeriodo, ZONA } from './fuentes';
import {
  entradasDeComidas,
  entradasDeFormularios,
  entradasDeNotas,
  entradasDeObjetivos,
  entradasDeRevisiones,
  entradasDeSeguimientos,
  entradasDeSesiones,
  entradasDeTomas,
  entradasDeVersiones,
  NombresDeAutores,
} from './lectura-linea-de-tiempo';
import {
  basesDeLasVersiones,
  DERIVACION,
  instantaneasDeEntrenamiento,
  objetivosDeLasVersiones,
  proyeccionAntropometrica,
  proyeccionDeEntrenamiento,
  proyeccionNutricional,
  versionesParaLasComidas,
} from './lectura-proyecciones';
import { gruposDeEjercicios, zonasDeEjercicios } from '../entrenamiento/catalogo-visual';
import { vigentesDe } from '../entrenamiento/series-observadas.service';
import { nombreVisibleDe } from '../entrenamiento/lectura-entrenamiento';

/** El dominio de cada clave de proyección, para decidir con el PDP (las cinco sin especificación son de Entrenamiento). */
const ALCANCE_DE_LA_CLAVE: Readonly<Record<ConsultaDeProyeccion['clave'], Alcance>> = {
  NUTRITION_PRESCRIBED_VS_RECORDED: 'NUTRICION',
  TRAINING_PROGRESSION_BY_EXERCISE: 'ENTRENAMIENTO',
  ANTHROPOMETRY_LONGITUDINAL: 'ANTROPOMETRIA',
  TRAINING_VOLUME_BY_EXERCISE: 'ENTRENAMIENTO',
  TRAINING_VOLUME_BY_MUSCLE_ZONE: 'ENTRENAMIENTO',
  TRAINING_EFFECTIVE_VS_TOTAL_VOLUME: 'ENTRENAMIENTO',
  TRAINING_PERSONAL_RECORDS: 'ENTRENAMIENTO',
  TRAINING_WORK_DISTRIBUTION_BY_MUSCLE_ZONE: 'ENTRENAMIENTO',
  TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE: 'ENTRENAMIENTO',
  TRAINING_PRESCRIBED_VS_RECORDED: 'ENTRENAMIENTO',
};

/** Las claves que BE deriva además de las tres del 09 con derivación (DL-171 y DL-217). */
const DERIVADAS_DE_BE: readonly string[] = ['TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE', 'TRAINING_PRESCRIBED_VS_RECORDED'];

const DOMINIO: Readonly<Record<Alcance, DominioDeAnalisis>> = { NUTRICION: 'NUTRITION', ENTRENAMIENTO: 'TRAINING', ANTROPOMETRIA: 'ANTHROPOMETRY' };

/**
 * El entorno profesional de seguimiento (WP-DASHBOARD-PROFESIONAL): API-DSH-04 y API-DSH-04-BUSQUEDA (línea de tiempo y
 * búsqueda en ella; DL-127) y API-PRJ-01 (proyecciones; DL-126). Igual que API-DSH-03:
 * - `SesionGuard` autentica y `PdpGuard` valida la consulta, consume el límite de lecturas protegidas y decide por
 *   alcance, registrando cada decisión. Sin ningún alcance permitido ya respondió 404, idéntico a un asesorado inexistente.
 * - Este controlador no decide: lee **solo** los alcances permitidos, en una transacción de lectura (una foto), y siempre
 *   acotado a los planes, procesos y evaluaciones del profesional que consulta. Un alcance denegado no aporta ni un dato,
 *   ni un conteo, ni una coincidencia de búsqueda (TEST-DSH-002).
 * - Las notas de coordinación (DL-140) no son datos de un área: se suman para su autor y sus destinatarios, con el área
 *   desde la que se escribieron, mientras quien consulta tenga algún alcance permitido con la persona (09 §11.6).
 * - `partialView` es un aviso único (B10-08 §8.4).
 */
@Controller()
// DL-178: el tipo de cada serie sale explícito solo para el cliente que declara `training-set-kinds-1`.
@UseInterceptors(SinTipoDeSerieInterceptor, SinBloquesDeLaSesionInterceptor, SinSeriesPorTiempoInterceptor)
export class AnalisisController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ejecuciones: EjecucionesDeEntrenamientoService,
  ) {}

  // ─── API-DSH-04 ────────────────────────────────────────────────────────────────────────────
  @Get('advisees/:adviseeId/timeline')
  @UseGuards(SesionGuard, PdpGuard)
  @OperacionProtegida({ operacion: 'API-DSH-04', parametroDelTitular: 'adviseeId', validarConsulta: leerConsultaDeLineaDeTiempo })
  async lineaDeTiempo(@Param('adviseeId') _adviseeId: string, @Req() req: SolicitudAutorizada): Promise<LineaDeTiempoResponse> {
    return this.leerLineaDeTiempo(req);
  }

  /**
   * API-DSH-04-BUSQUEDA: la línea de tiempo con un texto a buscar. Es una lectura (no crea ni cambia nada, por eso 200 y
   * sin Idempotency-Key); usa POST solo para que el texto viaje en el cuerpo y nunca en una URL, que queda en historiales,
   * proxies y bitácoras (DL-127). Mismo PDP, mismos filtros, misma paginación y la búsqueda sobre todo el período.
   */
  @Post('advisees/:adviseeId/timeline/search')
  @HttpCode(200)
  @UseGuards(SesionGuard, PdpGuard)
  @OperacionProtegida({ operacion: 'API-DSH-04-BUSQUEDA', parametroDelTitular: 'adviseeId', validarConsulta: leerBusquedaDeLineaDeTiempo })
  async busquedaEnLineaDeTiempo(@Param('adviseeId') _adviseeId: string, @Req() req: SolicitudAutorizada): Promise<LineaDeTiempoResponse> {
    return this.leerLineaDeTiempo(req);
  }

  private async leerLineaDeTiempo(req: SolicitudAutorizada): Promise<LineaDeTiempoResponse> {
    const consulta = req.consultaValidada as ConsultaDeLineaDeTiempo;
    const decisiones = decisionesDe(req);
    const titularId = decisiones.titularId as string;
    const profesionalId = actorDe(req).identidadId;
    const permitidos = decisiones.porAlcance.filter((d) => d.decision.permitida).map((d) => d.alcance);
    const { desde, hasta } = consulta.periodo;
    const filtros: FiltrosDeLineaDeTiempo = {
      dominios: consulta.dominios ?? undefined,
      tipos: consulta.tipos ?? undefined,
      estados: consulta.estados ?? undefined,
      calidades: consulta.calidades ?? undefined,
      planVersionId: consulta.planVersionId ?? undefined,
      exerciseKey: consulta.exerciseKey ?? undefined,
      q: consulta.q ?? undefined,
      soloTardias: consulta.soloTardias,
      novedadesDesde: consulta.novedadesDesde ?? undefined,
    };
    // DL-249: los conteos del período obligan a leer todas las fuentes. Con `counts=matching` son de lo que cumple los
    // filtros, y la fuente que los filtros descartan entera no se lee: menos tiempo en la transacción y la misma respuesta.
    const hayQueLeer = (...tipos: TipoDeEvento[]) => !consulta.contarSoloLoFiltrado || puedenAparecer(tipos, filtros);
    const comidasNuevasDesde = consulta.contarSoloLoFiltrado ? consulta.novedadesDesde : null;

    const { entradas, generatedAt } = await conReintento(() =>
      this.prisma.$transaction(async (tx) => {
        const nombres = new NombresDeAutores(tx);
        // El autor de las comidas y de las sesiones es la persona: con su nombre si el vínculo está vigente (DL-040).
        const nombreDelTitular = await nombreDeAsesoradoPara(tx, profesionalId, titularId);
        const todas: EntradaDeLineaDeTiempo[] = [];
        if (permitidos.includes('NUTRICION')) {
          // Las versiones son entradas y, además, dicen el número del plan de cada comida.
          const versiones = hayQueLeer('NUTRITION_PLAN_ACTIVATED', 'MEAL_RECORDED') ? await versionesActivadas(tx, 'NUTRICION', profesionalId, titularId) : [];
          if (hayQueLeer('NUTRITION_PLAN_ACTIVATED')) todas.push(...(await entradasDeVersiones(versiones, 'NUTRICION', desde, hasta, nombres)));
          if (hayQueLeer('NUTRITION_OBJECTIVE_SET')) todas.push(...(await entradasDeObjetivos(await versionesDeObjetivo(tx, 'NUTRICION', profesionalId, titularId), 'NUTRICION', desde, hasta, nombres)));
          if (hayQueLeer('MEAL_RECORDED')) todas.push(...entradasDeComidas(await registrosDeComidaDelPeriodo(tx, profesionalId, titularId, desde, hasta, comidasNuevasDesde), titularId, versiones, nombreDelTitular));
          if (hayQueLeer('NUTRITION_REVIEW_RECORDED')) todas.push(...(await entradasDeRevisiones(tx, 'NUTRICION', profesionalId, titularId, desde, hasta, nombres)));
        }
        if (permitidos.includes('ENTRENAMIENTO')) {
          const versiones = hayQueLeer('TRAINING_PLAN_ACTIVATED', 'TRAINING_SESSION_RECORDED') ? await versionesActivadas(tx, 'ENTRENAMIENTO', profesionalId, titularId) : [];
          if (hayQueLeer('TRAINING_PLAN_ACTIVATED')) todas.push(...(await entradasDeVersiones(versiones, 'ENTRENAMIENTO', desde, hasta, nombres)));
          if (hayQueLeer('TRAINING_OBJECTIVE_SET')) todas.push(...(await entradasDeObjetivos(await versionesDeObjetivo(tx, 'ENTRENAMIENTO', profesionalId, titularId), 'ENTRENAMIENTO', desde, hasta, nombres)));
          // Las sesiones se leen siempre del período entero: la identidad de cada ejercicio (`exerciseKeys`) sale de todas.
          if (hayQueLeer('TRAINING_SESSION_RECORDED')) todas.push(...entradasDeSesiones(await ejecucionesDelPeriodo(tx, this.ejecuciones, profesionalId, titularId, desde, hasta), versiones, nombreDelTitular));
          if (hayQueLeer('TRAINING_REVIEW_RECORDED')) todas.push(...(await entradasDeRevisiones(tx, 'ENTRENAMIENTO', profesionalId, titularId, desde, hasta, nombres)));
        }
        if (permitidos.includes('ANTROPOMETRIA') && hayQueLeer('ANTHROPOMETRIC_EVALUATION_RECORDED')) todas.push(...(await entradasDeTomas(tx, profesionalId, titularId, desde, hasta, nombres)));
        if (hayQueLeer('FOLLOW_UP_OPENED', 'FOLLOW_UP_CLOSED')) todas.push(...(await entradasDeSeguimientos(tx, permitidos, profesionalId, titularId, desde, hasta, nombres)));
        // DL-140: las notas de coordinación que este profesional escribió o recibió, con algún alcance permitido (el guard).
        if (hayQueLeer('COORDINATION_NOTE_RECORDED')) todas.push(...(await entradasDeNotas(tx, profesionalId, titularId, desde, hasta)));
        // DL-165 D-8: los formularios que este profesional le pidió a la persona, en los alcances permitidos.
        if (hayQueLeer('FORM_REQUESTED', 'FORM_RESPONDED', 'FORM_LOADED', 'FORM_CONFIRMED', 'FORM_REJECTED'))
          todas.push(...(await entradasDeFormularios(tx, permitidos, profesionalId, titularId, desde, hasta, nombres, nombreDelTitular)));
        return { entradas: todas, generatedAt: (await momentoDeLaBase(tx)).toISOString() };
      }),
    );

    // Los filtros y la búsqueda recorren **todo el período** del conjunto autorizado, no solo lo cargado en pantalla.
    const coinciden = ordenarEntradas(entradas.filter((e) => cumpleFiltros(e, filtros)));
    const contadas = consulta.contarSoloLoFiltrado ? coinciden : entradas;
    const pagina = paginarEntradas(coinciden, consulta.cursor, consulta.limite);
    return {
      data: {
        period: { start: desde, end: hasta, timeZone: ZONA },
        partialView: decisiones.porAlcance.some((d) => !d.decision.permitida),
        generatedAt,
        sourceDomains: permitidos.map((a) => DOMINIO[a]),
        totalMatching: coinciden.length,
        periodCounts: conteosDelPeriodo(contadas),
        sinceCounts: consulta.novedadesDesde ? conteosDesde(contadas, consulta.novedadesDesde) : null,
        searchScope: 'WHOLE_PERIOD',
        entries: [...pagina.entradas],
      },
      page: { limit: consulta.limite, nextCursor: pagina.siguiente, hasMore: pagina.hayMas },
    };
  }

  // ─── API-PRJ-01 ────────────────────────────────────────────────────────────────────────────
  @Get('advisees/:adviseeId/projections/:projectionKey')
  @UseGuards(SesionGuard, PdpGuard)
  @OperacionProtegida({ operacion: 'API-PRJ-01', parametroDelTitular: 'adviseeId', validarConsulta: leerConsultaDeProyeccion })
  async proyeccion(@Param('adviseeId') _adviseeId: string, @Req() req: SolicitudAutorizada): Promise<ProyeccionResponse> {
    const consulta = req.consultaValidada as ConsultaDeProyeccion;
    const decisiones = decisionesDe(req);
    const titularId = decisiones.titularId as string;
    const profesionalId = actorDe(req).identidadId;
    const alcance = ALCANCE_DE_LA_CLAVE[consulta.clave];
    const permitida = decisiones.porAlcance.some((d) => d.alcance === alcance && d.decision.permitida);
    const { desde, hasta } = consulta.periodo;
    const base = { projectionKey: consulta.clave, period: { start: desde, end: hasta, timeZone: ZONA } };

    // El profesional ve al asesorado por otro alcance, pero no por el de esta clave: el dominio es legítimo de nombrar y
    // no se revela ni un dato ni un conteo (09 v0.11 §22).
    if (!permitida) {
      return { data: { ...base, partialView: true, generatedAt: new Date().toISOString(), dataState: 'NOT_AVAILABLE_TO_VIEW', reason: null, derivation: null, sourceDomains: [], result: null } };
    }
    // Las cinco claves sin especificación: el 09 exige una que BE no tiene. No se inventan datos ni una pantalla operativa.
    if (!(PROYECCIONES_DERIVADAS as readonly string[]).includes(consulta.clave) && !DERIVADAS_DE_BE.includes(consulta.clave)) {
      return {
        data: { ...base, partialView: false, generatedAt: new Date().toISOString(), dataState: 'INSUFFICIENT_INFORMATION', reason: 'SPECIFICATION_PENDING', derivation: null, sourceDomains: [DOMINIO[alcance]], result: null },
      };
    }

    const sourceDomains = [DOMINIO[alcance]];
    // La transacción decide la foto y lee; las series se arman después del COMMIT, con lo leído (como API-ANT-06: armar
    // adentro retenía la conexión y bajo carga agotaba el pool, EVIDENCIA/P2028).
    const leer = <T>(lectura: (tx: Prisma.TransactionClient) => Promise<T>) => conReintento(() => this.prisma.$transaction(lectura));
    const respuesta = (generatedAt: string, hay: boolean, resultado: NonNullable<ProyeccionResponse['data']['result']>, otrasFuentes = false): ProyeccionResponse => ({
      data: {
        ...base,
        // La vista parcial de una proyección habla de su área: hay datos de ese dominio que el profesional no ve.
        partialView: otrasFuentes,
        generatedAt,
        dataState: hay ? 'AVAILABLE' : 'NO_DATA',
        reason: hay ? null : 'NO_RECORDS_IN_PERIOD',
        derivation: DERIVACION[consulta.clave as keyof typeof DERIVACION],
        sourceDomains,
        result: resultado,
      },
    });

    switch (consulta.clave) {
      case 'NUTRITION_PRESCRIBED_VS_RECORDED': {
        const d = await leer(async (tx) => {
          const ahora = await momentoDeLaBase(tx);
          const registros = await registrosDeComidaDelPeriodo(tx, profesionalId, titularId, desde, hasta);
          const versiones = await versionesActivadas(tx, 'NUTRICION', profesionalId, titularId);
          return {
            ahora,
            registros,
            versiones,
            // DL-153: el plan de cada versión, para saber qué comidas indicaba cada día (una sola consulta).
            instantaneas: await instantaneasDe(tx, versionesParaLasComidas(versiones, registros, desde, hasta)),
            objetivos: await versionesDeObjetivo(tx, 'NUTRICION', profesionalId, titularId),
            deOtros: await hayRegistrosDeOtros(tx, 'NUTRICION', profesionalId, titularId, desde, hasta),
          };
        });
        const resultado = proyeccionNutricional(consulta, { ...d, hoy: fechaLocalEn(d.ahora, ZONA) });
        return respuesta(d.ahora.toISOString(), resultado.coverage.records > 0 || resultado.coverage.annulledExcluded > 0, resultado, d.deOtros);
      }
      case 'TRAINING_PROGRESSION_BY_EXERCISE': {
        const d = await leer(async (tx) => {
          const ejecuciones = await ejecucionesDelPeriodo(tx, this.ejecuciones, profesionalId, titularId, desde, hasta);
          return {
            ahora: await momentoDeLaBase(tx),
            ejecuciones,
            versiones: await versionesActivadas(tx, 'ENTRENAMIENTO', profesionalId, titularId),
            objetivosPorVersion: await objetivosDeLasVersiones(tx, ejecuciones),
            deOtros: await hayRegistrosDeOtros(tx, 'ENTRENAMIENTO', profesionalId, titularId, desde, hasta),
          };
        });
        const resultado = proyeccionDeEntrenamiento(consulta, d);
        return respuesta(d.ahora.toISOString(), resultado.progression ? resultado.progression.series.points.length > 0 : resultado.exercises.length > 0, resultado, d.deOtros);
      }
      case 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE': {
        // ED-74 (DL-171): se calcula al leer, desde el registro vigente de cada sesión y las observaciones del profesional
        // (ED-72). Nunca la clave de las marcas, nunca desde la prescripción y nunca para la persona (el PdpGuard).
        const d = await leer(async (tx) => {
          const ejecuciones = await ejecucionesDelPeriodo(tx, this.ejecuciones, profesionalId, titularId, desde, hasta);
          const observaciones = await vigentesDe(tx, profesionalId, titularId, null, null, { desde, hasta });
          return {
            ahora: await momentoDeLaBase(tx),
            ejecuciones,
            observaciones,
            bases: await basesDeLasVersiones(tx, ejecuciones),
            versiones: await versionesActivadas(tx, 'ENTRENAMIENTO', profesionalId, titularId),
            nombreDelTitular: await nombreDeAsesoradoPara(tx, profesionalId, titularId),
            nombreDelProfesional: await nombreVisibleDe(tx, profesionalId),
            deOtros: await hayRegistrosDeOtros(tx, 'ENTRENAMIENTO', profesionalId, titularId, desde, hasta),
          };
        });
        const resultado = estimacionDeFuerzaDelPeriodo({
          ejecuciones: d.ejecuciones,
          bases: d.bases,
          observaciones: d.observaciones.map((o) => ({
            observationId: o.id,
            exerciseId: o.ejercicioId,
            localDate: o.fechaLocal.toISOString().slice(0, 10),
            estimate: o.estimacion as unknown as EstimacionDeFuerzaApi,
            observedBy: { identityId: o.profesionalId, displayName: d.nombreDelProfesional },
          })),
          persona: { identityId: titularId, displayName: d.nombreDelTitular },
          exerciseId: consulta.exerciseId,
          unidad: consulta.unidad,
          incluirOrientativas: consulta.incluirOrientativas,
          otrosProfesionales: d.deOtros,
          vigencias: vigenciasEnElPeriodo(d.versiones, 'TRAINING', desde, hasta),
        });
        const hay = resultado.estimate ? resultado.estimate.points.length > 0 : resultado.exercises.length > 0;
        return respuesta(d.ahora.toISOString(), hay, resultado, d.deOtros);
      }
      case 'TRAINING_PRESCRIBED_VS_RECORDED': {
        // DL-217: lo indicado (la agenda y el plan de cada versión) y lo registrado (las sesiones y sus series), en una
        // foto. Las zonas son las vigentes del catálogo para cada ejercicio, el de la prescripción o el sustituto.
        const d = await leer(async (tx) => {
          const ejecuciones = await ejecucionesDelPeriodo(tx, this.ejecuciones, profesionalId, titularId, desde, hasta);
          const versiones = await versionesActivadas(tx, 'ENTRENAMIENTO', profesionalId, titularId);
          const tocan = versiones.filter((v) => v.desde <= hasta && (v.hasta === null || v.hasta > desde));
          const instantaneas = await instantaneasDeEntrenamiento(tx, tocan);
          const realizadas = [...new Set(ejecuciones.flatMap((x) => [...x.original.exercises, ...x.corrections.flatMap((c) => c.correction.exercises)].map((e) => e.performedExerciseVersionId)))];
          const deLasVersiones = realizadas.length > 0 ? await tx.versionDeEjercicio.findMany({ where: { id: { in: realizadas } }, select: { id: true, ejercicioId: true } }) : [];
          const delPlan = [...instantaneas.values()].flatMap((i) => (i ? Object.values(i.ejercicios).map((e) => e.exerciseId) : []));
          const ejercicioIds = [...new Set([...ejecuciones.flatMap((x) => x.plannedSession.prescriptions.map((p) => p.exerciseId)), ...deLasVersiones.map((v) => v.ejercicioId), ...delPlan])];
          return {
            ahora: await momentoDeLaBase(tx),
            ejecuciones,
            versiones,
            tocan,
            instantaneas,
            ejercicioDeLaVersion: new Map(deLasVersiones.map((v) => [v.id.toLowerCase(), v.ejercicioId.toLowerCase()])),
            zonas: await zonasDeEjercicios(tx, ejercicioIds),
            grupos: await gruposDeEjercicios(tx, ejercicioIds),
            deOtros: await hayRegistrosDeOtros(tx, 'ENTRENAMIENTO', profesionalId, titularId, desde, hasta),
          };
        });
        const resultado = entrenamientoIndicadoYRegistrado({
          desde,
          hasta,
          ejecuciones: d.ejecuciones,
          versiones: d.tocan.map((v) => ({ id: v.id, desde: v.desde, hasta: v.hasta, instantanea: d.instantaneas.get(v.id) ?? null })),
          vigencias: vigenciasEnElPeriodo(d.versiones, 'TRAINING', desde, hasta),
          zonasDe: (exerciseId) => d.zonas.get(exerciseId.toLowerCase())?.zonas ?? [],
          ejercicioDeLaVersion: (versionId) => d.ejercicioDeLaVersion.get(versionId.toLowerCase()) ?? null,
          grupoDe: (exerciseId) => d.grupos.get(exerciseId.toLowerCase()) ?? null,
        });
        const hay = resultado.sessions.length > 0 || resultado.plannedDates.length > 0;
        return respuesta(d.ahora.toISOString(), hay, resultado, d.deOtros);
      }
      case 'ANTHROPOMETRY_LONGITUDINAL': {
        const d = await leer(async (tx) => ({ ahora: await momentoDeLaBase(tx), filas: await leerFilas(tx, titularId, profesionalId, desde, hasta) }));
        const { resultado, otrasFuentes } = proyeccionAntropometrica(consulta, d.filas);
        return respuesta(d.ahora.toISOString(), resultado.available.length > 0, resultado, otrasFuentes);
      }
      default:
        throw new Error(`clave sin lectura: ${consulta.clave}`);
    }
  }
}
