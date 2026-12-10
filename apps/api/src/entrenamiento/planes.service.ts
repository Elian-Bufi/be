import { Injectable } from '@nestjs/common';
import {
  armarPlantillaDeBe,
  conLasCargasDeLaPlantillaDeBe,
  CrearPlanDesdePlantillaDeBeRequestSchema,
  type PlanificacionDeLaPlantilla,
  type PlanDesdePlantillaDeBeResponse,
  planificacionDesdeLaPlantilla,
  CodigoDeError,
  CrearPlanDeEntrenamientoRequestSchema,
  EditarPlanDeEntrenamientoRequestSchema,
  VersionEsperadaRequestSchema,
  cadenaSinDescartadas,
  construirInstantaneaDeEntrenamiento,
  esVersionVisible,
  evaluarDescarteDeBorrador,
  evaluarSucesion,
  evaluarTransicionDePlanDeEntrenamiento,
  normalizarEstructuraDeEntrenamiento,
  agendaPodada,
  conElUnoRMDeLaActivacion,
  conLaNotacion,
  notacionDe,
  unoRMDeLaActivacion,
  notacionInicial,
  planificacionPodada,
  prescripcionesDelPlan,
  problemasDeAgenda,
  problemasDeCompletitud,
  problemasDeReferencias,
  sesionesDelPlan,
  referenciasDeEjercicio,
  serializacionCanonica,
  type AgendaDeEntrenamiento,
  type ContenidoDePlanDeEntrenamiento,
  type EjercicioCitable,
  type EstadoDeVersionConDescarte,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type NotacionDelEsfuerzo,
  type OrigenDePlanEnPlantilla,
  type PlanificacionDelPlan,
  type Procedencia,
  type ValidationIssue,
  type VersionDePlanDeEntrenamiento,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PdpService } from '../autorizacion/pdp.service';
import { esCopiaSinTocar } from '../cartera/borrador-sin-tocar';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { despuesDelCursor, leerConsultaDeLista, ORDEN_DE_LISTA, paginar } from '../http/paginacion';
import { sinParametrosDeQuery } from '../http/validacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { ZONA_POR_DEFECTO, fechaLocalEn } from '../nutricion/zona';
import { PublicadorDeNovedades } from '../novedades/publicador';
import { ProcesoService } from '../proceso/proceso.service';
import { PlantillasDeEntrenamientoService } from './plantillas.service';
import { catalogoDeLasPlantillasDeBe, plantillaDeBeParaAplicar } from './plantillas-de-be';
import { UnoRMService } from './uno-rm.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { esToken } from '../vinculo/lectura';
import { CatalogoDeEjerciciosService } from './catalogo.service';
import { muestraLaNotacionDelEsfuerzo } from './compatibilidad-de-clientes';
import { EjecutorDeEntrenamiento, esUuid, exigirA3Vigente } from './ejecutor';
import { EvaluacionesDeEntrenamientoService } from './evaluaciones.service';
import { registrarEventoDeEntrenamiento } from './eventos';
import { INCLUIR_PLAN_DE_ENTRENAMIENTO, nombreVisibleDe, notacionDeLaVersion, seguimientoAbierto, versionDePlanApi, type VersionConPlan } from './lectura-entrenamiento';

type Tx = Prisma.TransactionClient;

interface VersionBloqueada {
  id: string;
  planId: string;
  predecesoraId: string | null;
  estado: 'BORRADOR' | 'ACTIVADA';
  version: number;
  versionDeObjetivoId: string;
  contenido: ContenidoDePlanDeEntrenamiento;
  proximaRevision: Date | null;
  profesionalId: string;
  asesoradoId: string;
}

const RECURSO = 'VersionDePlanDeEntrenamiento';

/** Los identificadores de las sesiones de un contenido, para validar su agenda (DL-137). */
const sesionesDe = (c: ContenidoDePlanDeEntrenamiento): Set<string> => new Set(sesionesDelPlan(c).map((s) => s.sesion.sessionId));

/** La agenda que pide el profesional, si se puede guardar con esta estructura; `null` la quita (DL-137). */
function agendaValida(agenda: AgendaDeEntrenamiento | null, estructura: ContenidoDePlanDeEntrenamiento): AgendaDeEntrenamiento | null {
  if (agenda === null) return null;
  const problemas = problemasDeAgenda(agenda, sesionesDe(estructura));
  // La agenda es parte de lo que se guarda del plan: el mismo código que una estructura que no se puede guardar.
  if (problemas.length > 0) {
    throw new ErrorDeApi(422, CodigoDeError.TRAINING_PLAN_STRUCTURE_INVALID, 'La agenda del plan no se puede guardar.', { issues: problemas.map((p) => ({ code: p.code, path: p.path })) });
  }
  return agenda;
}

/**
 * DL-196: la planificación que queda guardada con esta estructura. Sin el campo, la que había; `null`, ninguna. En los dos
 * casos, sin las fases, las anotaciones ni las aproximaciones de lo que ya no está en el plan (`planificacionPodada`).
 */
function planificacionDelBorrador(
  pedida: PlanificacionDelPlan | null | undefined,
  anterior: PlanificacionDelPlan | null | undefined,
  estructura: ContenidoDePlanDeEntrenamiento,
): PlanificacionDelPlan | null {
  if (pedida === null) return null;
  const bloques = estructura.blocks.map((b) => b.blockId);
  const prescripciones = prescripcionesDelPlan(estructura).map((p) => p.prescripcion.prescriptionId);
  // DL-201 (PE-D16): la regla propia queda solo con los ejercicios que siguen en su fase.
  const faseDe = new Map(sesionesDelPlan(estructura).flatMap((s) => s.sesion.prescriptions.map((p) => [p.prescriptionId, s.bloque.blockId] as const)));
  return planificacionPodada(pedida === undefined ? anterior : pedida, bloques, prescripciones, faseDe);
}

const noEditable = () =>
  new ErrorDeApi(422, CodigoDeError.PLAN_NOT_EDITABLE, 'Esta versión está activada y no se puede editar. Para cambiarla, creá una nueva versión a partir de esta.');
/** TB-47 (DL-163 D-21): una versión activada no se descarta nunca. El mismo código que editarla, con su texto. */
const noDescartable = () => new ErrorDeApi(422, CodigoDeError.PLAN_NOT_EDITABLE, 'Esta versión ya se activó: no se descarta nunca.');
const noLista = (issues: ValidationIssue[]) => new ErrorDeApi(422, CodigoDeError.OPERATION_NOT_READY, 'Hay elementos por corregir antes de activar.', { issues });
const objetivoNoAplicable = () =>
  new ErrorDeApi(422, CodigoDeError.OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE, 'El objetivo indicado no es el objetivo vigente de este asesorado.', {
    issues: [{ code: 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE', path: 'objectiveVersionId' }],
  });

/**
 * UC-P15 y UC-P16 — Plan de entrenamiento (API-TRN-07 a 12; RF-039, RF-040, RF-041).
 *
 * - Una sola colección: el borrador es la misma versión con `state: "DRAFT"` (09v10:238-245). No hay colección de
 *   borradores de plan, y eso es deliberado.
 * - La máquina es BORRADOR → ACTIVADA y nada más. **No existe VALIDADO**: validar es una condición de activar, no un
 *   estado (06:4330). La base rechaza cualquier cambio sobre una ACTIVADA aunque este servicio se equivocara.
 * - Un borrador que nunca se activó se puede descartar (API-PLE-05; DL-163 D-21; TB-47): queda DESCARTADA, terminal, y
 *   desde ahí no existe para nadie. No se lista, no se lee y no se escribe: el mismo 404 que lo inexistente.
 * - Validar la forma no es juzgar el programa: ni volumen, ni frecuencia, ni selección de ejercicios (09v10:738-744).
 * - La activación es la transacción del 09 (09v10:807-823): versión esperada, PDP, validación, instantánea **antes**
 *   de la vigencia, vigencia única, Proceso nuevo con capacidad o continuidad, hecho y auditoría. Si algo falla, no
 *   cambia nada. El Proceso es el mismo de nutrición (06:5164), desatado de ese dominio en la base (§9.7).
 * - DL-196 (punto 5): la versión de la app del titular no traba nada. Un plan con objetivos distintos por serie o con
 *   series de calentamiento se activa aunque el titular nunca haya declarado capacidades, y se le entrega a cualquier
 *   pedido. Lo que declara el cliente solo moldea la forma (`compatibilidad-de-clientes.ts`).
 */
@Injectable()
export class PlanesDeEntrenamientoService {
  constructor(
    private readonly ejecutor: EjecutorDeEntrenamiento,
    private readonly pdp: PdpService,
    private readonly catalogo: CatalogoDeEjerciciosService,
    private readonly evaluaciones: EvaluacionesDeEntrenamientoService,
    private readonly procesos: ProcesoService,
    private readonly plantillas: PlantillasDeEntrenamientoService,
    private readonly novedades: PublicadorDeNovedades,
    private readonly unoRM: UnoRMService,
  ) {}

  // ─── API-TRN-07 ────────────────────────────────────────────────────────────────────────────
  crearBorrador(actor: ActorAutenticado, adviseeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TRN-07',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      clave,
      esquema: CrearPlanDeEntrenamientoRequestSchema,
      cuerpo,
      huellaExtra: { adviseeId },
      efecto: async (tx, pedido, procedencia) => {
        const asesoradoId = await this.decidir(tx, 'API-TRN-07', actor, actor.identidadId, adviseeId, { tipo: 'Asesorado', id: adviseeId }, ctx);
        if (pedido.basedOnPlanId && pedido.initialStructure) {
          throw errores.validacionFallida([{ code: 'BASED_ON_AND_STRUCTURE_ARE_EXCLUSIVE', path: 'initialStructure' }]);
        }
        // PF-09: una plantilla es una tercera fuente, excluyente con las otras dos.
        if (pedido.fromTemplateVersionId && (pedido.basedOnPlanId || pedido.initialStructure)) {
          throw errores.validacionFallida([{ code: 'PLAN_SOURCE_CONFLICT', path: 'fromTemplateVersionId' }]);
        }
        const version = await this.crearVersionBorrador(tx, {
          profesionalId: actor.identidadId,
          asesoradoId,
          objetivoVersionId: pedido.objectiveVersionId,
          estructura: pedido.initialStructure ?? null,
          basadaEn: pedido.basedOnPlanId ?? null,
          desdePlantilla: pedido.fromTemplateVersionId ?? null,
          proximaRevision: pedido.nextReviewAt ?? null,
          revisionDeOrigenId: null,
          procedencia,
          notacion: pedido.effortNotation ?? null,
        });
        return { estadoHttp: 201, cuerpo: { data: await this.leerVersion(tx, version, true) }, sujetoId: asesoradoId, recurso: { tipo: RECURSO, id: version } };
      },
    });
  }

  // ─── API-TPB-02 (DL-199) ───────────────────────────────────────────────────────────────────
  /**
   * DL-199 (ET3-02 a ET3-04) · el borrador del plan de la persona desde una Plantilla de BE: la misma creación que API-TRN-07
   * (el PDP de Entrenamiento con la persona, el objetivo efectivo, un solo borrador, el hecho y la auditoría), con la
   * estructura y la planificación de la plantilla armadas con el catálogo de este entorno y **las cargas en % RM resueltas
   * con el 1RM de referencia de la persona** que tiene este profesional (DL-198). Responde además qué cargas salieron del 1RM
   * (con su base), cuáles quedan para completar y qué ejercicios no entraron.
   */
  crearDesdePlantillaDeBe(actor: ActorAutenticado, adviseeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPB-02',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      clave,
      esquema: CrearPlanDesdePlantillaDeBeRequestSchema,
      cuerpo,
      huellaExtra: { adviseeId },
      efecto: async (tx, pedido, procedencia) => {
        const asesoradoId = await this.decidir(tx, 'API-TPB-02', actor, actor.identidadId, adviseeId, { tipo: 'Asesorado', id: adviseeId }, ctx);
        const plantilla = await plantillaDeBeParaAplicar(tx, pedido.templateKey, pedido.templateVersion);
        const catalogo = await catalogoDeLasPlantillasDeBe(tx, [plantilla]);
        const armada = armarPlantillaDeBe(plantilla, catalogo);
        const porVersion = new Map([...catalogo.values()].map((c) => [c.exerciseVersionId, { exerciseId: c.exerciseId, nombre: c.nombre }]));
        const vigentes = await this.unoRM.vigentesDe(tx, actor.identidadId, asesoradoId, [...catalogo.values()].map((c) => c.exerciseId));
        const { estructura, planificacion, cargas } = conLasCargasDeLaPlantillaDeBe(armada, porVersion, vigentes);
        const version = await this.crearVersionBorrador(tx, {
          profesionalId: actor.identidadId,
          asesoradoId,
          objetivoVersionId: pedido.objectiveVersionId,
          estructura: null,
          basadaEn: null,
          desdePlantillaDeBe: { estructura, planificacion },
          proximaRevision: null,
          revisionDeOrigenId: null,
          procedencia,
          notacion: pedido.effortNotation ?? null,
        });
        const leida = await this.leerVersion(tx, version, true);
        // Los identificadores de la plantilla pasan a los del plan nuevo por su lugar (como la planificación).
        const delPlan = new Map<string, string>();
        const deLaPlantilla = estructura.blocks.flatMap((b) => (b.sessions ?? []).flatMap((s) => s.prescriptions.map((x) => x.prescriptionId ?? '')));
        const nuevas = leida.blocks.flatMap((b) => b.sessions.flatMap((s) => s.prescriptions.map((x) => x.prescriptionId)));
        deLaPlantilla.forEach((id, n) => {
          const nueva = nuevas[n];
          if (id && nueva) delPlan.set(id, nueva);
        });
        const respuesta: PlanDesdePlantillaDeBeResponse = {
          data: leida,
          beTemplate: {
            key: plantilla.clave,
            version: plantilla.version,
            loads: cargas.map((c) =>
              c.estado === 'RESUELTA'
                ? { prescriptionId: delPlan.get(c.prescriptionId) ?? c.prescriptionId, exerciseName: c.nombre, oneRepMaxShare: c.porcentaje, status: 'RESOLVED' as const, load: c.carga, basis: c.base }
                : { prescriptionId: delPlan.get(c.prescriptionId) ?? c.prescriptionId, exerciseName: c.nombre, oneRepMaxShare: c.porcentaje, status: 'WITHOUT_ONE_REP_MAX' as const },
            ),
            unavailableExercises: [...armada.noDisponibles],
          },
        };
        return { estadoHttp: 201, cuerpo: respuesta, sujetoId: asesoradoId, recurso: { tipo: RECURSO, id: version } };
      },
    });
  }

  /**
   * CrearBorrador (06:5157): versión editable, no vigente, sucesora de la efectiva si la hay. Un solo borrador por plan
   * (la base lo exige con un índice parcial). La usan API-TRN-07 y la aplicación de AJUSTAR o SUSTITUIR.
   */
  async crearVersionBorrador(
    tx: Tx,
    p: {
      profesionalId: string;
      asesoradoId: string;
      objetivoVersionId: string;
      estructura: EstructuraDePlanDeEntrenamientoEntrada | null;
      /** `planId` de la versión efectiva a copiar (DL-047, por homología), o `null`. */
      basadaEn: string | null;
      /** PF-09 (DL-108): versión de plantilla propia desde la que nace el borrador, o `null`. */
      desdePlantilla?: string | null;
      /** DL-199: la estructura (con sus cargas resueltas) y la planificación de una Plantilla de BE, armadas. */
      desdePlantillaDeBe?: { readonly estructura: EstructuraDePlanDeEntrenamientoEntrada; readonly planificacion: PlanificacionDeLaPlantilla } | null;
      proximaRevision: string | null;
      revisionDeOrigenId: string | null;
      procedencia: Procedencia;
      /**
       * DL-192 (RPE-D01): la notación del esfuerzo que pidió el profesional. Sin ella, la de la versión de la que parte; si
       * no parte de una, la última que usó con cualquier persona; si nunca eligió, RIR.
       */
      notacion?: NotacionDelEsfuerzo | null;
    },
  ): Promise<string> {
    await this.exigirObjetivoEfectivo(tx, p.profesionalId, p.asesoradoId, p.objetivoVersionId);
    const plan = await this.planBloqueado(tx, p.profesionalId, p.asesoradoId);
    // Lo descartado no ocupa lugar en la cadena (TB-47): el borrador nuevo vuelve a ser la raíz o la sucesora de la efectiva.
    let versiones = cadenaSinDescartadas(
      await tx.versionDePlanDeEntrenamiento.findMany({
        where: { planId: plan.id },
        select: { id: true, planId: true, predecesoraId: true, estado: true, version: true, contenido: true, momentoDeRegistro: true, revisionDeOrigenId: true, instantanea: { select: { contenido: true } } },
      }),
    );
    const borrador = versiones.find((v) => v.estado === 'BORRADOR');
    if (borrador) {
      // DL-232 D-2: una copia sin tocar de la vigente (la que deja «Ajustar el plan» si se sale sin cambiar nada) no se ve
      // como pendiente, y tampoco frena: se descarta, como con API-PLE-05, y le deja su lugar a lo que se pide (una
      // versión nueva, una plantilla o la aplicación de AJUSTAR o SUSTITUIR). Un borrador con algo cambiado sigue frenando.
      // Revisión del PR 377: lo leído es firme porque toda escritura sobre un borrador del plan (guardar, los rangos,
      // activar, descartar) toma primero la fila del plan, que esta operación ya tiene (`planBloqueado`). Igual, el descarte
      // exige la versión y el estado leídos: si no coincide ninguna fila, nada se descarta ni se crea (el 409 de siempre).
      const sinTocar = await esCopiaSinTocar(tx, 'ENTRENAMIENTO', borrador.id);
      if (!sinTocar || !(await this.descartarCopiaSinTocar(tx, borrador.id, borrador.version, p))) {
        throw new ErrorDeApi(409, CodigoDeError.RESOURCE_CONFLICT, 'Ya hay un borrador de este plan. Seguí trabajando sobre ese borrador.', {
          draftPlanId: borrador.id,
          // Para decir la causa con su salida al aplicar una revisión: desde cuándo está y si ya es el de otra revisión.
          draftSince: borrador.momentoDeRegistro.toISOString(),
          draftFromReviewId: borrador.revisionDeOrigenId,
        });
      }
      versiones = versiones.filter((v) => v.id !== borrador.id);
    }
    let contenido: ContenidoDePlanDeEntrenamiento;
    let origenDePlantilla: OrigenDePlanEnPlantilla | null = null;
    if (p.desdePlantillaDeBe) {
      // DL-199: como una plantilla propia, con identificadores nuevos; la planificación pasa a cada fase y ejercicio por su lugar.
      contenido = await this.normalizarYVerificar(tx, p.profesionalId, p.desdePlantillaDeBe.estructura);
      const planificacion = planificacionDesdeLaPlantilla(p.desdePlantillaDeBe.planificacion, p.desdePlantillaDeBe.estructura, contenido);
      if (planificacion) contenido = { ...contenido, planning: planificacion };
    } else if (p.desdePlantilla) {
      // La plantilla se vuelve a normalizar con identificadores nuevos: el plan es de la persona, no del molde.
      const plantilla = await this.plantillas.versionParaAplicar(tx, p.profesionalId, p.desdePlantilla);
      contenido = await this.normalizarYVerificar(tx, p.profesionalId, plantilla.estructura);
      // DL-198 (ET2-10): la planificación de la plantilla, con cada fase y cada ejercicio en el suyo del plan nuevo. La fecha
      // de inicio la pone el profesional.
      const planificacion = planificacionDesdeLaPlantilla(plantilla.planificacion, plantilla.estructura, contenido);
      if (planificacion) contenido = { ...contenido, planning: planificacion };
      origenDePlantilla = { templateId: plantilla.plantillaId, templateVersionId: plantilla.versionId };
    } else if (p.basadaEn) {
      if (p.basadaEn !== plan.versionEfectivaId) throw errores.validacionFallida([{ code: 'BASED_ON_MUST_BE_EFFECTIVE_VERSION', path: 'basedOnPlanId' }]);
      // La sucesora parte de lo que se activó —la instantánea—, con los mismos identificadores de nodo: una ejecución
      // registrada contra la anterior sigue apuntando a una sesión identificable (REG-06-111).
      const base = versiones.find((v) => v.id === p.basadaEn);
      contenido = JSON.parse(JSON.stringify((base?.instantanea?.contenido as { contenido?: unknown } | undefined)?.contenido ?? base?.contenido)) as ContenidoDePlanDeEntrenamiento;
    } else {
      contenido = await this.normalizarYVerificar(tx, p.profesionalId, p.estructura ?? { blocks: [] });
    }
    // DL-192 (RPE-D01): la notación con la que nace. La sucesora trae la de su base en el contenido copiado; lo demás toma
    // la última que usó el profesional, leída antes de crear esta versión.
    const ultimaDelProfesional = p.notacion || p.basadaEn ? null : await this.ultimaNotacionDelProfesional(tx, p.profesionalId);
    contenido = conLaNotacion(
      contenido,
      notacionInicial({ pedida: p.notacion ?? null, deLaBase: p.basadaEn ? notacionDe(contenido.effortNotation) : null, ultimaDelProfesional }),
    );
    const sucesion = evaluarSucesion(
      versiones.map((v) => ({ id: v.id, objetoId: v.planId, predecesoraId: v.predecesoraId })),
      { objetoId: plan.id, predecesoraId: plan.versionEfectivaId },
    );
    if (!sucesion.valida) throw errores.conflictoDeVersion();
    const evaluacion = evaluarTransicionDePlanDeEntrenamiento(null, { transicion: 'CrearBorrador', evaluacionYObjetivoIdentificables: true });
    if (!evaluacion.permitida) throw errores.estadoNoPermite();
    const momento = await momentoDeLaBase(tx);
    const version = await tx.versionDePlanDeEntrenamiento.create({
      data: {
        planId: plan.id,
        predecesoraId: plan.versionEfectivaId,
        versionDeObjetivoId: p.objetivoVersionId,
        contenido: contenido as unknown as Prisma.InputJsonValue,
        proximaRevision: p.proximaRevision ? new Date(`${p.proximaRevision}T00:00:00.000Z`) : null,
        revisionDeOrigenId: p.revisionDeOrigenId,
        autorId: p.profesionalId,
        procedencia: p.procedencia as unknown as Prisma.InputJsonValue,
        ...(origenDePlantilla ? { origenDePlantilla: origenDePlantilla as unknown as Prisma.InputJsonValue } : {}),
      },
      select: { id: true },
    });
    await registrarEventoDeEntrenamiento(tx, {
      tipo: 'BorradorDePlanDeEntrenamientoCreado',
      profesionalId: p.profesionalId,
      asesoradoId: p.asesoradoId,
      recurso: { tipo: RECURSO, id: version.id },
      estadoPrevio: null,
      estadoPosterior: 'BORRADOR',
      actorId: p.profesionalId,
      procedencia: p.procedencia,
      momento,
    });
    return version.id;
  }

  // ─── API-TRN-08 ────────────────────────────────────────────────────────────────────────────
  listar(actor: ActorAutenticado, adviseeId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ data: Omit<VersionDePlanDeEntrenamiento, 'blocks'>[]; page: unknown }> {
    const consulta = leerConsultaDeLista(query, { state: ['DRAFT', 'ACTIVATED'] });
    return this.ejecutor.leer({
      operacion: 'API-TRN-08',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: { tipo: 'Asesorado', id: adviseeId },
      lectura: async (tx) => {
        // «Proyección profesional/asesorado según actor» (09v10:696). El asesorado titular ve solo lo ACTIVADO de cada
        // plan cuyo profesional conserva el acceso: un borrador no existe para él (09v10:683), igual que en TRN-09.
        if (adviseeId === actor.identidadId) return this.listarComoTitular(tx, actor, consulta, ctx);
        const asesoradoId = await this.decidir(tx, 'API-TRN-08', actor, actor.identidadId, adviseeId, null, ctx);
        const estado = consulta.filtros.state === 'DRAFT' ? 'BORRADOR' : consulta.filtros.state === 'ACTIVATED' ? 'ACTIVADA' : undefined;
        // Sin filtro, lo descartado tampoco se lista (TB-47).
        const filas = await tx.versionDePlanDeEntrenamiento.findMany({
          where: { plan: { profesionalId: actor.identidadId, asesoradoId }, estado: estado ?? { not: 'DESCARTADA' }, ...despuesDelCursor(consulta.cursor) },
          include: INCLUIR_PLAN_DE_ENTRENAMIENTO,
          orderBy: ORDEN_DE_LISTA,
          take: consulta.limit + 1,
        });
        const { pagina, page } = paginar(filas, consulta.limit);
        const nombre = await nombreVisibleDe(tx, actor.identidadId);
        const abierto = await seguimientoAbierto(tx, actor.identidadId, asesoradoId);
        return {
          data: pagina.map((v) => {
            // DL-192: con la notación de cada versión, para leer el historial en la del plan vigente.
            const { blocks: _b, ...resumen } = {
              ...versionDePlanApi(v, nombre, new Map(), abierto),
              templateOrigin: (v.origenDePlantilla as OrigenDePlanEnPlantilla | null) ?? null,
              effortNotation: notacionDeLaVersion(v),
            };
            return resumen;
          }),
          page,
        };
      },
    });
  }

  // ─── API-TRN-09 ────────────────────────────────────────────────────────────────────────────
  /**
   * El profesional autor ve sus versiones. El asesorado titular ve solo las ACTIVADAS («no visible como vigente al
   * asesorado» mientras es borrador, 09v10:683), desde la instantánea.
   *
   * Para el titular, una versión ACTIVADA es su plan **tal como lo aceptó**: historia propia, no acceso de un tercero.
   * Alcanza con su A3 vigente, como en nutrición y antropometría (DL-089 opción A; 08:199, 08:58, 08:406). Lo que
   * *opera* sobre el plan vigente —«Hoy», abrir un borrador, confirmar, corregir— sigue bajo el PDP de su profesional
   * (UC-P17 E03).
   *
   * DL-196: se entrega a cualquier pedido del titular, declare o no capacidades.
   */
  consultar(actor: ActorAutenticado, planId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ data: VersionDePlanDeEntrenamiento }> {
    sinParametrosDeQuery(query);
    const recurso = { tipo: RECURSO, id: planId };
    return this.ejecutor.leer({
      operacion: 'API-TRN-09',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        const v = esUuid(planId) ? await tx.versionDePlanDeEntrenamiento.findUnique({ where: { id: planId }, include: INCLUIR_PLAN_DE_ENTRENAMIENTO }) : null;
        // Una versión descartada es, para todos, una que no existe (TB-47).
        if (!v || !esVersionVisible(v.estado)) throw this.ejecutor.noRevelable({ operacion: 'API-TRN-09', actorId: actor.identidadId, recurso }, ctx);
        const titular = v.plan.asesoradoId;
        if (titular === actor.identidadId) {
          if (v.estado !== 'ACTIVADA') throw this.ejecutor.noRevelable({ operacion: 'API-TRN-09', actorId: actor.identidadId, recurso, sujetoId: titular }, ctx);
          await exigirA3Vigente(tx, actor.identidadId);
        } else {
          await this.decidir(tx, 'API-TRN-09', actor, actor.identidadId, titular, recurso, ctx);
          if (v.plan.profesionalId !== actor.identidadId) throw this.ejecutor.noRevelable({ operacion: 'API-TRN-09', actorId: actor.identidadId, recurso, sujetoId: titular }, ctx);
        }
        // DL-192 (RPE-D08): al titular, la notación solo si su cliente la declara.
        // DL-198 (ET2-05): al titular, cada sesión con la carga de la semana de hoy de su fase.
        const hoy = titular === actor.identidadId ? fechaLocalEn(await momentoDeLaBase(tx), ZONA_POR_DEFECTO) : null;
        return { data: await this.leerVersion(tx, v.id, titular !== actor.identidadId, titular !== actor.identidadId || muestraLaNotacionDelEsfuerzo(ctx), hoy) };
      },
    });
  }

  // ─── API-TRN-10 ────────────────────────────────────────────────────────────────────────────
  editarBorrador(actor: ActorAutenticado, planId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: planId };
    return this.ejecutor.escribir({
      operacion: 'API-TRN-10',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: EditarPlanDeEntrenamientoRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        const v = await this.versionDelAutor(tx, 'API-TRN-10', actor, planId, ctx);
        // La inmutabilidad se informa antes que la versión: editar una ACTIVADA nunca es posible (adversarial 8).
        if (v.estado !== 'BORRADOR') throw noEditable();
        if (!esToken(pedido.expectedVersion, v.version)) throw errores.conflictoDeVersion();
        const objetivo = pedido.objectiveVersionId ?? v.versionDeObjetivoId;
        if (pedido.objectiveVersionId) await this.exigirObjetivoEfectivo(tx, v.profesionalId, v.asesoradoId, objetivo);
        const estructura = await this.normalizarYVerificar(tx, v.profesionalId, pedido.changes);
        // DL-137: sin el campo, la agenda que había sigue, sin las sesiones que ya no están; `null` la quita.
        const agenda = pedido.agenda === undefined ? agendaPodada(v.contenido.agenda, sesionesDe(estructura)) : agendaValida(pedido.agenda, estructura);
        // DL-192 (RPE-D01): sin el campo, la notación que tenía el borrador sigue.
        const notacion = pedido.effortNotation ?? notacionDe(v.contenido.effortNotation);
        // DL-196: la planificación (fechas, semanas de las fases, objetivo, aproximaciones y anotaciones), como la agenda.
        const planificacion = planificacionDelBorrador(pedido.planning, v.contenido.planning, estructura);
        const conAgenda: ContenidoDePlanDeEntrenamiento = agenda ? { ...estructura, agenda } : estructura;
        const contenido: ContenidoDePlanDeEntrenamiento = conLaNotacion(planificacion ? { ...conAgenda, planning: planificacion } : conAgenda, notacion);
        const evaluacion = evaluarTransicionDePlanDeEntrenamiento(v.estado, { transicion: 'GuardarBorrador', cambiosValidosComoBorrador: true });
        if (!evaluacion.permitida) throw noEditable();
        // Revisión del PR 377: se escribe solo sobre el borrador leído (la misma versión, todavía BORRADOR). La fila ya está
        // tomada (`versionDelAutor`); esto lo dice también en la escritura.
        const { count: guardadas } = await tx.versionDePlanDeEntrenamiento.updateMany({
          where: { id: v.id, version: v.version, estado: 'BORRADOR' },
          data: {
            contenido: contenido as unknown as Prisma.InputJsonValue,
            versionDeObjetivoId: objetivo,
            proximaRevision: pedido.nextReviewAt === undefined ? v.proximaRevision : pedido.nextReviewAt ? new Date(`${pedido.nextReviewAt}T00:00:00.000Z`) : null,
            version: v.version + 1,
          },
        });
        if (guardadas !== 1) throw noEditable();
        await registrarEventoDeEntrenamiento(tx, {
          tipo: 'BorradorDePlanDeEntrenamientoGuardado',
          profesionalId: v.profesionalId,
          asesoradoId: v.asesoradoId,
          recurso,
          estadoPrevio: 'BORRADOR',
          estadoPosterior: 'BORRADOR',
          actorId: actor.identidadId,
          procedencia,
          momento: await momentoDeLaBase(tx),
        });
        return { estadoHttp: 200, cuerpo: { data: await this.leerVersion(tx, v.id, true) }, sujetoId: v.asesoradoId, recurso };
      },
    });
  }

  // ─── API-TRN-11 ────────────────────────────────────────────────────────────────────────────
  /** Validar no activa y no es un estado: `200` aunque haya problemas (09v10:784). */
  validar(actor: ActorAutenticado, planId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: planId };
    return this.ejecutor.escribir({
      operacion: 'API-TRN-11',
      casoDeUso: 'UC-I04',
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: VersionEsperadaRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const v = await this.versionDelAutor(tx, 'API-TRN-11', actor, planId, ctx);
        if (v.estado !== 'BORRADOR') throw noEditable();
        if (!esToken(pedido.expectedVersion, v.version)) throw errores.conflictoDeVersion();
        const { issues } = await this.problemasParaActivar(tx, v);
        return { estadoHttp: 200, cuerpo: { data: { valid: issues.length === 0, version: `v${v.version}`, issues } }, sujetoId: v.asesoradoId, recurso };
      },
    });
  }

  // ─── API-TRN-12 ────────────────────────────────────────────────────────────────────────────
  activar(actor: ActorAutenticado, planId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: planId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TRN-12',
      casoDeUso: 'UC-P16',
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: VersionEsperadaRequestSchema,
      cuerpo,
      huellaExtra: { planId },
      efecto: async (tx, pedido, procedencia) => {
        // 1-3. Versión esperada, PDP actual, alcance y B2 (09v10:810-812).
        const v = await this.versionDelAutor(tx, 'API-TRN-12', actor, planId, ctx);
        if (!esToken(pedido.expectedVersion, v.version)) throw errores.conflictoDeVersion();
        if (v.estado !== 'BORRADOR') throw new ErrorDeApi(422, CodigoDeError.OPERATION_NOT_READY, 'Esta versión ya está activada.');
        const plan = await tx.planDeEntrenamiento.findUniqueOrThrow({ where: { id: v.planId } });
        // La sucesora se activa sobre la efectiva de la que partió; si cambió, el borrador quedó viejo.
        if (v.predecesoraId !== plan.versionEfectivaId) throw errores.conflictoDeVersion();
        // RF-041: sin vigencias contradictorias. Otro profesional con un seguimiento de entrenamiento abierto con el
        // mismo asesorado es ACTIVE_PLAN_CONFLICT (09v10:830). Las activaciones del asesorado se serializan.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`activacion-entrenamiento|${v.asesoradoId}`}, 0))`;
        const [otro] = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id"::text AS "id" FROM "proceso_operativo"
           WHERE "asesorado_id" = ${v.asesoradoId}::uuid AND "alcance" = 'ENTRENAMIENTO' AND "estado" = 'ABIERTO' AND "profesional_id" <> ${v.profesionalId}::uuid`;
        if (otro) throw new ErrorDeApi(409, CodigoDeError.ACTIVE_PLAN_CONFLICT, 'El asesorado ya tiene un plan de entrenamiento vigente con otro profesional.');
        // 5. Validar (UC-I04).
        const { issues, catalogo } = await this.problemasParaActivar(tx, v);
        if (issues.length > 0) throw noLista(issues);
        // DL-196 (punto 5): la versión de la app del titular ya no traba la activación (antes, un 409
        // CLIENT_CAPABILITY_REQUIRED para los objetivos por serie y el calentamiento). Todos usan la última APK.
        // ET2-D18 (ratificada): el 1RM de cada ejercicio en % RM queda congelado en la instantánea, con su origen y su fecha,
        // como los nombres de los ejercicios: activar no cambia el contenido validado (la base lo exige, REG-06-104); lo que
        // se lee de la versión activa, y de lo que parte la siguiente, es la instantánea. Un 1RM posterior no cambia las
        // cargas de esta versión ni su vista; rige para la siguiente.
        const momento = await momentoDeLaBase(tx);
        const contenido = await this.conElUnoRMCongelado(tx, v, catalogo, fechaLocalEn(momento, ZONA_POR_DEFECTO));
        // 6. Preservar la instantánea ANTES de la vigencia (REG-06-104).
        const instantanea = construirInstantaneaDeEntrenamiento(contenido, catalogo);
        const evaluacion = evaluarTransicionDePlanDeEntrenamiento(v.estado, { transicion: 'ActivarVersion', borradorValido: true, instantaneaPreservable: instantanea !== null });
        if (!evaluacion.permitida || !instantanea) throw noLista([{ code: 'SNAPSHOT_NOT_PRESERVABLE', path: 'blocks' }]);
        const huella = createHash('sha256').update(serializacionCanonica(instantanea)).digest('hex');
        await tx.instantaneaDePlanDeEntrenamiento.create({ data: { versionDePlanId: v.id, contenido: instantanea as unknown as Prisma.InputJsonValue, huella } });
        // 7. Conmutar la vigencia única: la versión se vuelve inmutable y el plan apunta a ella (INV-06-110).
        await tx.versionDePlanDeEntrenamiento.update({ where: { id: v.id }, data: { estado: 'ACTIVADA', version: v.version + 1, momentoDeActivacion: momento } });
        // 9. El hecho, en la misma transacción (la base lo exige).
        await registrarEventoDeEntrenamiento(tx, {
          tipo: 'VersionDePlanDeEntrenamientoActivada',
          profesionalId: v.profesionalId,
          asesoradoId: v.asesoradoId,
          recurso,
          estadoPrevio: 'BORRADOR',
          estadoPosterior: 'ACTIVADA',
          actorId: actor.identidadId,
          procedencia,
          momento,
        });
        await tx.planDeEntrenamiento.update({ where: { id: plan.id }, data: { versionEfectivaId: v.id } });
        // 4 y 8. Capacidad y Proceso: continuidad, o NUEVO con admisión (06:5164 «ActivarVersion reutiliza B-04»).
        const apertura = await this.procesos.abrirOContinuar(tx, {
          profesionalId: v.profesionalId,
          asesoradoId: v.asesoradoId,
          alcance: 'ENTRENAMIENTO',
          versionDeAperturaId: v.id,
          actorId: actor.identidadId,
          procedencia,
          momento,
        });
        if (v.proximaRevision) {
          await this.procesos.fijarProximaRevision(tx, {
            procesoId: apertura.procesoId,
            fecha: v.proximaRevision.toISOString().slice(0, 10),
            fuente: { versionDePlanDeEntrenamientoId: v.id },
            actorId: actor.identidadId,
            procedencia,
            momento,
          });
        }
        // DL-133 · la novedad para el asesorado, en esta transacción (RF-061); el aviso push sale después de confirmar.
        await this.novedades.publicar(
          tx,
          [{ tipo: 'PLAN_ACTIVADO', destinatarioId: v.asesoradoId, alcance: 'ENTRENAMIENTO', fuenteId: actor.identidadId, referencia: recurso, identidadDelHecho: v.id, momentoDeOcurrencia: momento }],
          procedencia,
        );
        return {
          estadoHttp: 200,
          cuerpo: {
            data: {
              planId: v.id,
              trainingPlanId: plan.id,
              state: 'ACTIVATED',
              version: `v${v.version + 1}`,
              activatedAt: momento.toISOString(),
              snapshotDigest: huella,
              processId: apertura.procesoId,
              processOpened: apertura.abierto,
              supersededPlanId: plan.versionEfectivaId,
            },
          },
          sujetoId: v.asesoradoId,
          recurso,
        };
      },
    });
  }

  /**
   * DL-232 D-2: descarta una copia sin tocar de la vigente como lo hace API-PLE-05 (DESCARTADA, terminal, con su evento y
   * quién lo hizo), dentro de la operación que necesita el lugar del borrador. No se pierde nada: era igual a la vigente.
   */
  private async descartarCopiaSinTocar(tx: Tx, versionId: string, versionLeida: number, p: { readonly profesionalId: string; readonly asesoradoId: string; readonly procedencia: Procedencia }): Promise<boolean> {
    const momento = await momentoDeLaBase(tx);
    const { count } = await tx.versionDePlanDeEntrenamiento.updateMany({ where: { id: versionId, version: versionLeida, estado: 'BORRADOR' }, data: { estado: 'DESCARTADA', version: versionLeida + 1 } });
    if (count !== 1) return false;
    // La auditoría, como la de API-PLE-05 (TA-63): quién descartó y cuándo, con la solicitud que lo pidió (la que necesitaba el
    // lugar del borrador). `motivo` dice que fue el descarte de una copia sin tocar.
    await tx.registroDeAuditoria.create({
      data: {
        operacion: 'API-PLE-05',
        resultado: 'EXITO',
        motivo: 'COPIA_SIN_TOCAR',
        actorId: p.profesionalId,
        sujetoId: p.asesoradoId,
        recursoTipo: RECURSO,
        recursoId: versionId,
        superficie: p.procedencia.superficie,
        requestId: p.procedencia.requestId,
        momentoDeOcurrencia: momento,
      },
    });
    await registrarEventoDeEntrenamiento(tx, {
      tipo: 'BorradorDePlanDeEntrenamientoDescartado',
      profesionalId: p.profesionalId,
      asesoradoId: p.asesoradoId,
      recurso: { tipo: RECURSO, id: versionId },
      estadoPrevio: 'BORRADOR',
      estadoPosterior: 'DESCARTADA',
      actorId: p.profesionalId,
      procedencia: p.procedencia,
      momento,
    });
    return true;
  }

  // ─── API-PLE-05 ────────────────────────────────────────────────────────────────────────────
  /**
   * TB-47 (DL-163 D-21): el par de API-PLN-07. Descarta un borrador que nunca se activó («no visible como vigente al
   * asesorado» mientras es borrador, 09v10:683). La versión pasa a DESCARTADA, terminal, sin cambiar nada más; la fila se
   * guarda (06 §4.4), y quién y cuándo quedan en el evento y en la auditoría (TA-63).
   * - Lo ajeno, lo inexistente y lo ya descartado: el mismo 404 (`versionDelAutor`).
   * - Una ACTIVADA: 422, antes de mirar la versión esperada, como al editar (TA-66).
   * - Libera el lugar del borrador: después se puede empezar otro o aplicar una revisión AJUSTAR o SUSTITUIR.
   */
  descartar(actor: ActorAutenticado, planId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: planId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-PLE-05',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: VersionEsperadaRequestSchema,
      cuerpo,
      huellaExtra: { planId },
      efecto: async (tx, pedido, procedencia) => {
        const v = await this.versionDelAutor(tx, 'API-PLE-05', actor, planId, ctx);
        const evaluacion = evaluarDescarteDeBorrador(v.estado);
        if (!evaluacion.permitido) {
          if (evaluacion.motivo === 'YA_ACTIVADA') throw noDescartable();
          throw this.ejecutor.noRevelable({ operacion: 'API-PLE-05', actorId: actor.identidadId, recurso, sujetoId: v.asesoradoId }, ctx);
        }
        if (!esToken(pedido.expectedVersion, v.version)) throw errores.conflictoDeVersion();
        const momento = await momentoDeLaBase(tx);
        await tx.versionDePlanDeEntrenamiento.update({ where: { id: v.id }, data: { estado: 'DESCARTADA', version: v.version + 1 } });
        await registrarEventoDeEntrenamiento(tx, {
          tipo: 'BorradorDePlanDeEntrenamientoDescartado',
          profesionalId: v.profesionalId,
          asesoradoId: v.asesoradoId,
          recurso,
          estadoPrevio: 'BORRADOR',
          estadoPosterior: 'DESCARTADA',
          actorId: actor.identidadId,
          procedencia,
          momento,
        });
        return { estadoHttp: 200, cuerpo: { data: { planId: v.id, discardedAt: momento.toISOString() } }, sujetoId: v.asesoradoId, recurso };
      },
    });
  }

  // ─── Auxiliares ─────────────────────────────────────────────────────────────────────────────

  /**
   * `incluirOrigen`: es una lectura del profesional. `conNotacion` (DL-192): suma `effortNotation`; por omisión, en las del
   * profesional, y al titular solo si su cliente declara `training-effort-notation-1`.
   */
  async leerVersion(tx: Tx, id: string, incluirOrigen = false, conNotacion = incluirOrigen, fechaDeLaSemana: string | null = null): Promise<VersionDePlanDeEntrenamiento> {
    const v = (await tx.versionDePlanDeEntrenamiento.findUniqueOrThrow({ where: { id }, include: INCLUIR_PLAN_DE_ENTRENAMIENTO })) as VersionConPlan;
    const catalogo =
      v.estado === 'BORRADOR'
        ? await this.catalogo.citables(tx, v.plan.profesionalId, 'PROFESIONAL', referenciasDeEjercicio(v.contenido as unknown as ContenidoDePlanDeEntrenamiento))
        : new Map();
    const api = versionDePlanApi(v, await nombreVisibleDe(tx, v.plan.profesionalId), aCitables(catalogo), await seguimientoAbierto(tx, v.plan.profesionalId, v.plan.asesoradoId), fechaDeLaSemana);
    const notacion = conNotacion ? { effortNotation: notacionDeLaVersion(v) } : {};
    // El origen de plantilla solo lo ve el profesional: la APK instalada valida con esquemas estrictos que no lo conocen.
    return incluirOrigen ? { ...api, templateOrigin: (v.origenDePlantilla as OrigenDePlanEnPlantilla | null) ?? null, ...notacion } : { ...api, ...notacion };
  }

  /** DL-192 (RPE-D01): la notación de la versión más nueva que escribió este profesional, con cualquier persona; `null` si no hay. */
  private async ultimaNotacionDelProfesional(tx: Tx, profesionalId: string): Promise<string | null> {
    const filas = await tx.$queryRaw<{ notacion: string | null }[]>`
      SELECT "contenido"->>'effortNotation' AS "notacion" FROM "version_de_plan_de_entrenamiento"
       WHERE "autor_id" = ${profesionalId}::uuid AND "estado" <> 'DESCARTADA'
       ORDER BY "momento_de_registro" DESC LIMIT 1`;
    return filas[0]?.notacion ?? null;
  }

  /**
   * TRN-08 para el titular: las versiones ACTIVADAS de sus planes, sin borradores. Es su historia, así que se listan
   * todas con su A3 vigente, sin depender de que el profesional conserve el acceso (DL-089 opción A; 08:199, 08:58).
   * Si no se listaran, `API-TRN-09` devolvería 200 sobre una versión que la pantalla ya no puede ofrecer: el titular
   * vería una lista vacía de algo que sí conserva.
   */
  private async listarComoTitular(
    tx: Tx,
    actor: ActorAutenticado,
    consulta: ReturnType<typeof leerConsultaDeLista>,
    ctx: ContextoDeSolicitud,
  ): Promise<{ data: Omit<VersionDePlanDeEntrenamiento, 'blocks'>[]; page: unknown }> {
    await exigirA3Vigente(tx, actor.identidadId);
    const visibles = await tx.planDeEntrenamiento.findMany({ where: { asesoradoId: actor.identidadId }, select: { id: true, profesionalId: true } });
    const filas = consulta.filtros.state === 'DRAFT' || visibles.length === 0
      ? []
      : await tx.versionDePlanDeEntrenamiento.findMany({
          where: { planId: { in: visibles.map((p) => p.id) }, estado: 'ACTIVADA', ...despuesDelCursor(consulta.cursor) },
          include: INCLUIR_PLAN_DE_ENTRENAMIENTO,
          orderBy: ORDEN_DE_LISTA,
          take: consulta.limit + 1,
        });
    const { pagina, page } = paginar(filas, consulta.limit);
    const nombres = new Map<string, string>();
    const abiertos = new Map<string, boolean>();
    for (const p of visibles) {
      nombres.set(p.profesionalId, await nombreVisibleDe(tx, p.profesionalId));
      abiertos.set(p.profesionalId, await seguimientoAbierto(tx, p.profesionalId, actor.identidadId));
    }
    return {
      data: pagina.map((v) => {
        const { blocks: _b, ...resumen } = versionDePlanApi(v, nombres.get(v.plan.profesionalId) ?? '', new Map(), abiertos.get(v.plan.profesionalId) ?? false);
        return resumen;
      }),
      page,
    };
  }

  /**
   * Normaliza la estructura y rechaza lo que no se puede guardar ni siquiera como borrador, con el código que declara
   * el 09 para cada cosa (09v10:748-754). Lo incompleto sí se guarda: lo informa validar.
   */
  private async normalizarYVerificar(tx: Tx, profesionalId: string, entrada: EstructuraDePlanDeEntrenamientoEntrada): Promise<ContenidoDePlanDeEntrenamiento> {
    const r = normalizarEstructuraDeEntrenamiento(entrada, randomUUID);
    if (!r.ok) {
      const codigo = r.tipo === 'ESTRUCTURA' ? CodigoDeError.TRAINING_PLAN_STRUCTURE_INVALID : CodigoDeError.INTENSITY_CRITERION_INVALID;
      throw new ErrorDeApi(422, codigo, 'Hay elementos del plan que no se pueden guardar.', { issues: [...r.issues] });
    }
    const catalogo = await this.catalogo.citables(tx, profesionalId, 'PROFESIONAL', referenciasDeEjercicio(r.contenido));
    const referencias = problemasDeReferencias(r.contenido, aCitables(catalogo));
    if (referencias.length > 0) throw new ErrorDeApi(422, CodigoDeError.EXERCISE_REFERENCE_INVALID, 'Hay ejercicios que no se pueden usar en el plan.', { issues: referencias });
    return r.contenido;
  }

  /**
   * ET2-D18: el contenido con el 1RM vigente de cada ejercicio en % RM, congelado en la planificación de la versión. Sin
   * ejercicios en % RM con 1RM, el contenido tal cual (sin el 1RM que pudo traer de la versión anterior).
   */
  private async conElUnoRMCongelado(tx: Tx, v: VersionBloqueada, catalogo: Map<string, EjercicioCitable>, hoy: string): Promise<ContenidoDePlanDeEntrenamiento> {
    const ejercicioDe = (versionId: string): string | null => catalogo.get(versionId)?.ejercicioId ?? null;
    const enPorcentaje = prescripcionesDelPlan(v.contenido)
      .map((x) => x.prescripcion)
      .filter((x) => x.intensity?.criterion === 'PERCENT_RM');
    const anterior = v.contenido.planning?.oneRepMaxAtActivation;
    if (enPorcentaje.length === 0 && !anterior) return v.contenido;
    const ids = [...new Set(enPorcentaje.map((x) => ejercicioDe(x.exerciseVersionId)).filter((x): x is string => x !== null))];
    const vigentes = await this.unoRM.vigentesDe(tx, v.profesionalId, v.asesoradoId, ids);
    const congelados = unoRMDeLaActivacion(v.contenido.blocks, ejercicioDe, vigentes, hoy);
    const planning = conElUnoRMDeLaActivacion(v.contenido.planning, congelados);
    const { planning: _antes, ...sin } = v.contenido;
    return planning ? { ...sin, planning } : sin;
  }

  private async problemasParaActivar(tx: Tx, v: VersionBloqueada): Promise<{ issues: ValidationIssue[]; catalogo: Map<string, EjercicioCitable> }> {
    const catalogo = aCitables(await this.catalogo.citables(tx, v.profesionalId, 'PROFESIONAL', referenciasDeEjercicio(v.contenido)));
    const issues = [
      ...problemasDeCompletitud(v.contenido),
      ...problemasDeReferencias(v.contenido, catalogo),
      ...(v.contenido.agenda ? problemasDeAgenda(v.contenido.agenda, sesionesDe(v.contenido)) : []),
    ];
    const objetivoEfectivo = await this.objetivoEfectivoId(tx, v.profesionalId, v.asesoradoId);
    if (objetivoEfectivo !== v.versionDeObjetivoId) issues.push({ code: 'OBJECTIVE_NOT_EFFECTIVE', path: 'objectiveVersionId' });
    return { issues, catalogo };
  }

  /**
   * La versión del profesional autor, bloqueada, con el PDP decidido. Si no existe, es de otro profesional o se descartó,
   * el mismo 404 (DL-057; TB-47). Orden de bloqueos: PDP → plan → versión (prisma/concurrencia.ts). El estado se mira con
   * la fila bloqueada: de dos descartes simultáneos, el segundo ya la encuentra descartada.
   */
  private async versionDelAutor(tx: Tx, operacion: string, actor: ActorAutenticado, planId: string, ctx: ContextoDeSolicitud): Promise<VersionBloqueada> {
    const recurso = { tipo: RECURSO, id: planId };
    const dueño = esUuid(planId)
      ? await tx.versionDePlanDeEntrenamiento.findUnique({ where: { id: planId }, select: { plan: { select: { id: true, profesionalId: true, asesoradoId: true } } } })
      : null;
    if (!dueño) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso }, ctx);
    await this.decidir(tx, operacion, actor, actor.identidadId, dueño.plan.asesoradoId, recurso, ctx);
    if (dueño.plan.profesionalId !== actor.identidadId) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso, sujetoId: dueño.plan.asesoradoId }, ctx);
    await tx.$queryRaw`SELECT 1 FROM "plan_de_entrenamiento" WHERE "id" = ${dueño.plan.id}::uuid FOR NO KEY UPDATE`;
    const [v] = await tx.$queryRaw<(Omit<VersionBloqueada, 'profesionalId' | 'asesoradoId' | 'estado'> & { estado: EstadoDeVersionConDescarte })[]>`
      SELECT "id"::text AS "id", "plan_id"::text AS "planId", "predecesora_id"::text AS "predecesoraId", "estado"::text AS "estado",
             "version", "version_de_objetivo_id"::text AS "versionDeObjetivoId", "contenido", "proxima_revision" AS "proximaRevision"
        FROM "version_de_plan_de_entrenamiento" WHERE "id" = ${planId}::uuid FOR NO KEY UPDATE`;
    if (!v) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso }, ctx);
    if (!esVersionVisible(v.estado)) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso, sujetoId: dueño.plan.asesoradoId }, ctx);
    return { ...v, estado: v.estado, profesionalId: dueño.plan.profesionalId, asesoradoId: dueño.plan.asesoradoId };
  }

  /** El plan de la terna, creado si no existe, y bloqueado. */
  private async planBloqueado(tx: Tx, profesionalId: string, asesoradoId: string): Promise<{ id: string; versionEfectivaId: string | null }> {
    await tx.$executeRaw`
      INSERT INTO "plan_de_entrenamiento" ("id", "profesional_id", "asesorado_id")
      VALUES (gen_random_uuid(), ${profesionalId}::uuid, ${asesoradoId}::uuid)
      ON CONFLICT ("profesional_id", "asesorado_id") DO NOTHING`;
    const [fila] = await tx.$queryRaw<{ id: string; versionEfectivaId: string | null }[]>`
      SELECT "id"::text AS "id", "version_efectiva_id"::text AS "versionEfectivaId" FROM "plan_de_entrenamiento"
       WHERE "profesional_id" = ${profesionalId}::uuid AND "asesorado_id" = ${asesoradoId}::uuid FOR NO KEY UPDATE`;
    if (!fila) throw new Error('plan no creado');
    return fila;
  }

  private async objetivoEfectivoId(tx: Tx, profesionalId: string, asesoradoId: string): Promise<string | null> {
    const objetivo = await tx.objetivoDeEntrenamiento.findUnique({ where: { profesionalId_asesoradoId: { profesionalId, asesoradoId } }, select: { id: true } });
    return objetivo ? ((await this.evaluaciones.efectivaDe(tx, objetivo.id))?.id ?? null) : null;
  }

  /** «Objetivo compatible obligatorio» (09v10:686): el efectivo de esta terna. */
  private async exigirObjetivoEfectivo(tx: Tx, profesionalId: string, asesoradoId: string, versionId: string): Promise<void> {
    if ((await this.objetivoEfectivoId(tx, profesionalId, asesoradoId)) !== versionId) throw objetivoNoAplicable();
  }

  /** PDP en la transacción, alcance ENTRENAMIENTO. Devuelve el titular resuelto. */
  private async decidir(tx: Tx, operacion: string, actor: ActorAutenticado, profesionalId: string, titularId: string, recurso: { tipo: string; id: string } | null, ctx: ContextoDeSolicitud): Promise<string> {
    const d = await this.pdp.decidirEnTransaccion(tx, { operacion, actorDeLaDecision: actor.identidadId, profesionalId, titularId, alcance: 'ENTRENAMIENTO', recurso }, ctx);
    return d.hechos.titular?.identidadId as string;
  }
}

/** Del catálogo de la API a la forma que usan las reglas puras. */
function aCitables(filas: ReadonlyMap<string, { ejercicioId: string; nombre: string; disponible: boolean }>): Map<string, EjercicioCitable> {
  return new Map([...filas].map(([k, f]) => [k, { ejercicioId: f.ejercicioId, nombre: f.nombre, disponible: f.disponible }]));
}
