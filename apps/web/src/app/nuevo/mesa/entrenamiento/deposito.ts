/**
 * Dónde se guarda lo que se edita en la mesa. La mesa es una; lo que cambia entre el plan de una persona y una plantilla es de dónde se
 * lee y con qué operación se guarda, y eso va acá. `usar-borrador.ts` hace lo demás igual para los dos: guardar solo, la versión
 * esperada, el choque con otra pestaña y deshacer.
 */
import { planificacionParaLaPlantilla, type PlanConObjetivos, type PreparacionDePlantilla } from '@be/domain';
import { api, type Resultado } from '../../../../lib/api';
import { citadosDe, citadosDeLaPreparacion, estadoDe, estadoDeLaPreparacion, type Citados, type Estado, type LoQueViaja } from './borrador';

/** Lo último que se sabe guardado. */
export interface Guardado {
  /** Con qué versión hay que escribir el próximo cambio. */
  readonly version: string;
  readonly estado: Estado;
  readonly citados: Citados;
  /** Para qué objetivo es el plan. Una plantilla no tiene. */
  readonly objetivo: string | null;
  readonly plan: PlanConObjetivos | null;
  /** La plantilla que se prepara; en el plan de una persona, ninguna. */
  readonly preparacion?: PreparacionDePlantilla;
  /** Falso si se guardó y no se pudo volver a leer: vale lo que se mandó. */
  readonly releido: boolean;
}

export interface Deposito {
  /** Qué se perdería al salir: «el plan en preparación». */
  readonly que: string;
  readonly leer: () => Promise<Resultado<Guardado>>;
  readonly guardar: (sobre: Guardado, lo: LoQueViaja) => Promise<Resultado<Guardado>>;
  /** Con qué objetivo queda lo que se guarda: para reconocerlo si la respuesta se pierde. */
  readonly objetivoAlGuardar: (sobre: Guardado) => string | null;
}

const guardadoDelPlan = (plan: PlanConObjetivos): Guardado => ({ version: plan.version, estado: estadoDe(plan), citados: citadosDe(plan), objetivo: plan.objectiveVersionId, plan, releido: true });

/** El plan de una persona, en preparación (API-SER-01 y API-TRN-10). Si su objetivo cambió, al guardar pasa a usar el de ahora. */
export function depositoDelPlan(token: string, planId: string, objetivoDeHoy: string | null): Deposito {
  const leer = async (): Promise<Resultado<Guardado>> => {
    const r = await api.planConObjetivos(token, planId);
    return r.ok ? { ...r, datos: guardadoDelPlan(r.datos.data) } : r;
  };
  const objetivoAlGuardar = (sobre: Guardado): string | null => objetivoDeHoy ?? sobre.objetivo;
  return {
    que: 'el plan en preparación',
    leer,
    objetivoAlGuardar,
    guardar: async (sobre, lo) => {
      const objetivo = objetivoAlGuardar(sobre);
      const r = await api.editarPlanDeEntrenamiento(token, planId, {
        expectedVersion: sobre.version,
        changes: { blocks: lo.bloques },
        nextReviewAt: lo.proximaRevision,
        agenda: lo.agenda,
        effortNotation: lo.notacion,
        planning: lo.planificacion,
        ...(objetivo && objetivo !== sobre.objetivo ? { objectiveVersionId: objetivo } : {}),
      });
      if (!r.ok) return r;
      // La respuesta no trae los objetivos por serie: se vuelve a leer. Si eso falla, igual quedó guardado lo que se mandó.
      const releido = await leer();
      if (releido.ok || (releido.tipo === 'API' && releido.status === 401)) return releido;
      const { version, nextReviewAt, objectiveVersionId } = r.datos.data;
      return { ...r, datos: { ...sobre, version, objetivo: objectiveVersionId, plan: sobre.plan && { ...sobre.plan, version, nextReviewAt, objectiveVersionId }, releido: false } };
    },
  };
}

const guardadoDeLaPreparacion = (p: PreparacionDePlantilla): Guardado => ({ version: p.version, estado: estadoDeLaPreparacion(p), citados: citadosDeLaPreparacion(p), objetivo: null, plan: null, preparacion: p, releido: true });

/** Una plantilla en preparación (API-TPL-09 y 10). Guardarla acá no cambia ninguna versión de la plantilla. */
export function depositoDeLaPreparacion(token: string, draftId: string): Deposito {
  return {
    que: 'la plantilla en preparación',
    leer: async () => {
      const r = await api.consultarPreparacionDePlantilla(token, draftId);
      return r.ok ? { ...r, datos: guardadoDeLaPreparacion(r.datos.data) } : r;
    },
    objetivoAlGuardar: () => null,
    guardar: async (sobre, { bloques, planificacion, plantilla }) => {
      const r = await api.guardarPreparacionDePlantilla(token, draftId, {
        expectedVersion: sobre.version,
        structure: { blocks: bloques },
        planning: planificacionParaLaPlantilla(planificacion),
        ...(plantilla?.nueva ? { name: plantilla.nombre.trim(), description: plantilla.descripcion.trim() || null } : {}),
        ...(plantilla ? { copySuggestedLoads: plantilla.conCargas } : {}),
      });
      if (!r.ok) return r;
      const g = guardadoDeLaPreparacion(r.datos.data);
      // El nombre vuelve sin los espacios del final: a quien lo está escribiendo no se le cambia.
      return { ...r, datos: plantilla ? { ...g, estado: { ...g.estado, plantilla } } : g };
    },
  };
}
