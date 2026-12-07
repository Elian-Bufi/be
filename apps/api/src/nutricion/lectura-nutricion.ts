import {
  estadoDeVersionDePlanApi,
  RESULTADO_HACIA_API,
  resolverVistaEfectiva,
  type ContenidoDeInstantanea,
  type ContenidoDePlan,
  type DiaTipoDelProfesional,
  type EvaluacionNutricional,
  type Ingesta,
  type RecetaDeOpcion,
  type RecetaDeOpcionDelProfesional,
  type Revision,
  type VersionDeObjetivo,
  type VersionDePlan,
} from '@be/domain';
import type {
  AplicacionDeRevision,
  CorreccionDeIngesta,
  EvaluacionNutricional as FilaDeEvaluacion,
  IngestaNutricional,
  InstantaneaDePlanNutricional,
  PlanNutricional,
  Prisma,
  RectificacionDeCantidades,
  RevisionNutricional,
  VersionDeObjetivoNutricional,
  VersionDePlanNutricional,
} from '@prisma/client';
import { nombreDeProfesional, token } from '../vinculo/lectura';
import { itemsConsumidosV1 } from './cantidades-consumidas';
import { referenciaDeReceta } from './lectura-recetas';
import { recetaAdaptada, recetaCongelada, recetaDeLaOpcion, versionCitadaDelItem } from './opciones-de-receta';

/**
 * Modelos de lectura de NUT (09v9; contratos-nutricion.ts). Un plan ACTIVADO se lee de su instantánea, nunca del catálogo
 * vivo (REG-06-13, 105; 09v9:519). Las fechas locales viajan como YYYY-MM-DD.
 */

type Cliente = Prisma.TransactionClient;

export const fechaLocal = (d: Date): string => d.toISOString().slice(0, 10);

export async function nombreVisibleDe(cliente: Cliente, identidadId: string): Promise<string> {
  const perfil = await cliente.perfilProfesional.findUnique({ where: { identidadId }, select: { nombreVisible: true } });
  return nombreDeProfesional(perfil);
}

// ─── Evaluación ──────────────────────────────────────────────────────────────────────────────────

/** DL-179: `citas`, las respuestas citadas ya resueltas (`citasResueltasDeNutricion`); `[]` si no cita ninguna. */
export function evaluacionApi(e: FilaDeEvaluacion, nombreProfesional: string, citas: EvaluacionNutricional['formResponseReferences'] = []): EvaluacionNutricional {
  return {
    evaluationId: e.id,
    version: token(1),
    adviseeId: e.asesoradoId,
    professional: { identityId: e.profesionalId, displayName: nombreProfesional },
    occurredAt: e.momentoDeOcurrencia.toISOString(),
    recordedAt: e.momentoDeRegistro.toISOString(),
    context: e.contexto,
    assessment: e.valoracion as EvaluacionNutricional['assessment'],
    evidenceReferences: e.referencias as string[],
    professionalNotes: e.notas,
    formResponseReferences: citas,
  };
}

// ─── Objetivo ────────────────────────────────────────────────────────────────────────────────────

export function versionDeObjetivoApi(
  v: VersionDeObjetivoNutricional,
  o: { profesionalId: string; asesoradoId: string },
  esEfectiva: boolean,
  nombreProfesional: string,
): VersionDeObjetivo {
  return {
    objectiveId: v.objetivoId,
    versionId: v.id,
    predecessorVersionId: v.predecesoraId,
    adviseeId: o.asesoradoId,
    evaluationId: v.evaluacionId,
    effectiveFrom: v.vigenteDesde.toISOString(),
    effectiveUntil: v.vigenteHasta?.toISOString() ?? null,
    estimatedEnergyRequirement: v.requerimientoEnergetico as VersionDeObjetivo['estimatedEnergyRequirement'],
    macronutrientDistribution: v.distribucionDeMacronutrientes as VersionDeObjetivo['macronutrientDistribution'],
    mealDistribution: v.distribucionPorComida,
    rationale: v.fundamento,
    methodStatement: v.declaracionDeMetodo,
    authoredBy: { identityId: v.autorId, displayName: nombreProfesional },
    createdAt: v.momentoDeRegistro.toISOString(),
    isEffective: esEfectiva,
  };
}

// ─── Plan ────────────────────────────────────────────────────────────────────────────────────────

/** Nombre y versión de cada elemento de catálogo, para mostrar un borrador (la instantánea trae los suyos). */
export type NombresDeCatalogo = ReadonlyMap<string, { versionId: string; nombre: string }>;

/**
 * DL-119 · la receta de una opción solo sale en las lecturas del profesional (API-NUT-07, 09, 10 y 12): la APK instalada
 * lee «Hoy» y su plan con esquemas estrictos que no la conocen.
 */
export interface RecetasEnLaLectura {
  readonly conReceta: boolean;
  /** La referencia de cada versión de receta que cita un borrador (en una activada sale de la instantánea). */
  readonly delBorrador?: ReadonlyMap<string, RecetaDeOpcion>;
  /** DL-228: las recetas citadas que son del Recetario de BE, por `recipeId` (las demás son de Mis recetas). */
  readonly delRecetario?: ReadonlySet<string>;
}

/** DL-228: la receta de una opción para el profesional, con de dónde es y si la opción se adaptó para la persona. */
function recetaParaElProfesional(r: RecetaDeOpcion, recetas: RecetasEnLaLectura, adaptada: boolean): RecetaDeOpcionDelProfesional {
  return { ...referenciaDeReceta(r), origin: recetas.delRecetario?.has(r.recipeId) ? 'BE_RECIPE_BOOK' : 'OWN', adapted: adaptada };
}

/** Jerarquía de salida desde la instantánea (activada) o desde el contenido y el catálogo actual (borrador). */
export function diasTipoApi(contenido: ContenidoDePlan, instantanea: ContenidoDeInstantanea | null, catalogo: NombresDeCatalogo, recetas: RecetasEnLaLectura = { conReceta: false }): DiaTipoDelProfesional[] {
  // NUA-08 (DL-180, segundo tramo): la medida casera con la que se escribió cada cantidad, solo para el profesional (`conReceta`).
  // La instantánea no la guarda (lo que lee la persona no cambia); en una versión activada sale de su contenido, por ítem.
  const medidas = new Map(
    recetas.conReceta ? contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.flatMap((it) => (it.householdMeasure ? [[it.itemId, it.householdMeasure] as const] : []))))) : [],
  );
  const conMedida = (itemId: string) => (medidas.has(itemId) ? { householdMeasure: medidas.get(itemId)! } : {});
  // DL-228: si cada opción de receta se adaptó para la persona. La instantánea no lo guarda (lo que lee la persona no
  // cambia); en una versión activada sale de su contenido, por opción.
  const adaptadas = new Set(recetas.conReceta ? contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => (recetaAdaptada(o) ? [o.optionId] : [])))) : []);
  if (instantanea) {
    return instantanea.dayTypes.map((d, i) => ({
      dayTypeId: d.dayTypeId,
      label: d.label,
      order: i + 1,
      meals: d.meals.map((m, j) => ({
        mealId: m.mealId,
        label: m.label,
        order: j + 1,
        prescriptionMode: m.prescriptionMode,
        options: m.options.map((o, k) => ({
          optionId: o.optionId,
          label: o.label,
          order: k + 1,
          ...(recetas.conReceta && recetaCongelada(o) ? { recipe: recetaParaElProfesional(recetaCongelada(o)!, recetas, adaptadas.has(o.optionId)) } : {}),
          items: o.items.map((it) => ({
            itemId: it.itemId,
            catalogItemId: it.catalogItemId,
            catalogItemVersionId: it.catalogItemVersionId,
            name: it.name,
            quantity: it.quantity,
            preparationState: it.preparationState,
            note: it.note,
            ...conMedida(it.itemId),
          })),
        })),
      })),
    }));
  }
  return contenido.dayTypes.map((d, i) => ({
    dayTypeId: d.dayTypeId,
    label: d.label,
    order: i + 1,
    meals: d.meals.map((m, j) => ({
      mealId: m.mealId,
      label: m.label,
      order: j + 1,
      prescriptionMode: m.prescriptionMode,
      options: m.options.map((o, k) => {
        const receta = recetas.conReceta ? recetas.delBorrador?.get(recetaDeLaOpcion(o) ?? '') : undefined;
        return {
          optionId: o.optionId,
          label: o.label,
          order: k + 1,
          ...(receta ? { recipe: recetaParaElProfesional(receta, recetas, adaptadas.has(o.optionId)) } : {}),
          items: o.items.map((it) => ({
            itemId: it.itemId,
            catalogItemId: it.catalogItemId,
            // Un ítem nacido de una receta ya tiene su versión del catálogo: la que cita la receta (DL-119).
            catalogItemVersionId: versionCitadaDelItem(it)?.catalogItemVersionId ?? null,
            name: versionCitadaDelItem(it)?.name ?? catalogo.get(it.catalogItemId)?.nombre ?? 'Elemento no disponible',
            quantity: it.quantity,
            preparationState: it.preparationState,
            note: it.note,
            ...conMedida(it.itemId),
          })),
        };
      }),
    })),
  }));
}

export type VersionConPlan = VersionDePlanNutricional & { plan: PlanNutricional; instantanea: InstantaneaDePlanNutricional | null };
export const INCLUIR_PLAN = { plan: true, instantanea: true } as const;

export function versionDePlanApi(v: VersionConPlan, nombreProfesional: string, catalogo: NombresDeCatalogo, conJerarquia = true, recetas: RecetasEnLaLectura = { conReceta: false }): VersionDePlan {
  return {
    planId: v.id,
    nutritionPlanId: v.planId,
    version: token(v.version),
    // Una versión descartada no se lee nunca: si llegara acá, falla cerrado y no se muestra como borrador (TB-47).
    state: estadoDeVersionDePlanApi(v.estado),
    adviseeId: v.plan.asesoradoId,
    professional: { identityId: v.plan.profesionalId, displayName: nombreProfesional },
    objectiveVersionId: v.versionDeObjetivoId,
    predecessorPlanId: v.predecesoraId,
    isEffective: v.plan.versionEfectivaId === v.id,
    createdAt: v.momentoDeRegistro.toISOString(),
    activatedAt: v.momentoDeActivacion?.toISOString() ?? null,
    snapshotDigest: v.instantanea?.huella ?? null,
    nextReviewAt: v.proximaRevision ? fechaLocal(v.proximaRevision) : null,
    dayTypes: conJerarquia
      ? diasTipoApi(v.contenido as unknown as ContenidoDePlan, (v.instantanea?.contenido as unknown as ContenidoDeInstantanea | undefined) ?? null, catalogo, recetas)
      : [],
  };
}

/**
 * Nombres actuales del catálogo para los ítems de un contenido (lectura de borradores de `profesionalId`).
 * DL-180, segundo tramo (NUA-D14): lo cargado a mano es de quien lo cargó. De uno de otro profesional (lo que se pudo citar
 * mientras se compartía, en el primer tramo) no se lee ningún nombre: su autor puede haberlo corregido para él solo, y la
 * lectura dice «Elemento no disponible» (validar y activar lo señalan).
 */
export async function nombresDeCatalogo(cliente: Cliente, contenido: ContenidoDePlan, profesionalId: string): Promise<NombresDeCatalogo> {
  const ids = [...new Set(contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((i) => i.catalogItemId)))))].filter((id) =>
    /^[0-9a-f-]{36}$/i.test(id),
  );
  if (ids.length === 0) return new Map();
  const filas = await cliente.$queryRaw<{ elementoId: string; versionId: string; nombre: string }[]>`
    SELECT v."elemento_id"::text AS "elementoId", v."id"::text AS "versionId", v."nombre"
      FROM "version_de_elemento_nutricional" v
      JOIN "elemento_de_catalogo_nutricional" e ON e."id" = v."elemento_id"
     WHERE v."elemento_id" = ANY(${ids}::uuid[])
       AND NOT EXISTS (SELECT 1 FROM "version_de_elemento_nutricional" s WHERE s."predecesora_id" = v."id")
       AND NOT (e."procedencia" = 'PROFESSIONAL_MANUAL' AND e."creado_por_id" IS DISTINCT FROM ${profesionalId}::uuid)`;
  return new Map(filas.map((f) => [f.elementoId, { versionId: f.versionId, nombre: f.nombre }]));
}

// ─── Ingesta ─────────────────────────────────────────────────────────────────────────────────────

/**
 * La ingesta en la forma v1 (API-NUT-14, 15, 16, 16-LISTA y el contexto de revisión), que lee la APK instalada con esquemas
 * estrictos. Un registro v2 se proyecta (DL-121): las porciones del plan confirmadas o las cantidades informadas, en su
 * vista efectiva; una comida diferente con solo foto, sin descripción. Nada nuevo entra en esta forma.
 */
export function ingestaApi(i: IngestaNutricional & { correcciones: CorreccionDeIngesta[]; rectificaciones?: RectificacionDeCantidades[] }, nombres: ReadonlyMap<string, string>): Ingesta {
  const vista = resolverVistaEfectiva(
    i.id,
    i.correcciones.map((c) => ({ id: c.id, originalId: c.ingestaId, correccionPreviaId: c.correccionPreviaId })),
  );
  return {
    executionId: i.id,
    planId: i.versionDePlanId,
    adviseeId: i.asesoradoId,
    origin: i.origen === 'PRESCRIPTA' ? 'PRESCRIBED' : 'OUTSIDE_PRESCRIPTION',
    mode: i.modo === 'OPCIONES_DE_PLATO' ? 'DISH_OPTIONS' : 'FREE_DESCRIPTION',
    occurredAt: i.momentoDeOcurrencia.toISOString(),
    recordedAt: i.momentoDeRegistro.toISOString(),
    localDate: fechaLocal(i.fechaLocal),
    timeZone: i.zonaHoraria,
    dayTypeId: i.diaTipoId,
    mealId: i.comidaId,
    optionId: i.opcionId,
    consumedItems: itemsConsumidosV1(i),
    observation: i.observacion,
    description: i.descripcion,
    portionDescription: i.descripcionDePorcion,
    corrections: [...i.correcciones]
      .sort((a, b) => a.momentoDeRegistro.getTime() - b.momentoDeRegistro.getTime() || a.id.localeCompare(b.id))
      .map((c) => ({
        correctionId: c.id,
        previousCorrectionId: c.correccionPreviaId,
        reason: 'STRUCTURE_FREE_DESCRIPTION' as const,
        nature: 'ESTIMATE' as const,
        structuredEstimate: c.estimacion as Ingesta['corrections'][number]['structuredEstimate'],
        estimationStatement: c.declaracion,
        author: { identityId: c.autorId, displayName: nombres.get(c.autorId) ?? 'Profesional' },
        recordedAt: c.momentoDeRegistro.toISOString(),
      })),
    effectiveView: vista.tipo === 'ORIGINAL' ? { kind: 'ORIGINAL' } : vista.tipo === 'CORREGIDA' ? { kind: 'CORRECTED', correctionId: vista.id } : { kind: 'NOT_RESOLVABLE' },
  };
}

// ─── Revisión ────────────────────────────────────────────────────────────────────────────────────

export function revisionApi(
  r: RevisionNutricional & { aplicacion: AplicacionDeRevision | null },
  proceso: { asesoradoId: string },
  nombreAutor: string,
  procesoIdAplicado: string,
): Revision {
  return {
    reviewId: r.id,
    version: token(1),
    adviseeId: proceso.asesoradoId,
    processId: r.procesoId,
    period: { start: fechaLocal(r.periodoInicio), end: fechaLocal(r.periodoFin), timeZone: r.zonaHoraria },
    evidenceReferences: r.evidencias as Revision['evidenceReferences'],
    interpretation: r.interpretacion,
    result: RESULTADO_HACIA_API[r.resultado],
    rationale: r.fundamento,
    nextAction: r.proximaAccion as Revision['nextAction'],
    author: { identityId: r.autorId, displayName: nombreAutor },
    recordedAt: r.momentoDeRegistro.toISOString(),
    application: r.aplicacion
      ? {
          appliedAt: r.aplicacion.momentoDeRegistro.toISOString(),
          eventId: r.aplicacion.eventoId,
          type: r.aplicacion.tipo,
          processId: procesoIdAplicado,
          processStateAfter: r.aplicacion.estadoDeProcesoPosterior,
          createdPlanId: r.aplicacion.versionDePlanCreadaId,
          createdObjectiveVersionId: r.aplicacion.versionDeObjetivoCreadaId,
        }
      : null,
    // DL-220: solo si la revisión adjuntó gráficos; las de antes responden igual que siempre.
    ...(Array.isArray(r.graficosAdjuntos) && r.graficosAdjuntos.length > 0 ? { attachedCharts: r.graficosAdjuntos as unknown as NonNullable<Revision['attachedCharts']> } : {}),
  };
}
