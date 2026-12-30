'use client';

/**
 * Empezar un borrador en el servidor. Lo que nace es lo mismo que nacía desde el editor anterior y desde «Usarla con alguien»: en
 * blanco, una fase vacía; el plan de hoy, su copia; una plantilla, la copia con las cargas que BE puede calcular.
 *
 * Reintentar después de un corte manda la misma clave: si el primero había quedado, BE contesta ese y no hace otro.
 */
import { COPY_PLANTILLAS, COPY_PLANTILLAS_DE_BE, type PlantillaDeBeApi, type PresetDeEstructura, type ResumenDePlantillaDeEntrenamiento } from '@be/domain';
import { useCallback, useState } from 'react';
import { api } from '../../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { olvidarLosPlanes } from '../../datos/personas';
import { useSigueAca, type SesionPerdida } from '../../datos/usar-estante';
import { nacioDeUnaTuya } from './al-nacer';

export type Punto =
  | { readonly tipo: 'hoy' }
  | { readonly tipo: 'blanco' }
  /** Los nombres y los días de las sesiones, sin ejercicios. */
  | { readonly tipo: 'estructura'; readonly preset: PresetDeEstructura }
  | { readonly tipo: 'tuya'; readonly plantilla: ResumenDePlantillaDeEntrenamiento }
  | { readonly tipo: 'be'; readonly plantilla: PlantillaDeBeApi };

export type ComoNacio =
  | { readonly tipo: 'nacio'; readonly planId: string; readonly aviso: string | null }
  | { readonly tipo: 'sesion-perdida' }
  /** `cambio`: puede que ya haya otro borrador. Se vuelve a leer antes de decir nada. */
  | { readonly tipo: 'no'; readonly texto: string; readonly cambio: boolean };

const no = (texto: string, cambio = false): ComoNacio => ({ tipo: 'no', texto, cambio });
const SU_PLAN_CAMBIO = 'Su plan o su objetivo cambió hace un momento: fijate cómo quedó y volvé a elegir.';

export function useCrear(token: string, personaId: string, sesionPerdida: SesionPerdida) {
  const intento = useClaveDeIntento();
  const sigueAca = useSigueAca();
  const [creando, setCreando] = useState(false);

  const pedir = useCallback(
    async (p: Punto, objectiveVersionId: string, planDeHoy: string | null): Promise<ComoNacio> => {
      const clave = (que: object) => intento.actual(`${personaId}|${JSON.stringify(que)}`);
      if (p.tipo === 'be') {
        const que = { objectiveVersionId, templateKey: p.plantilla.key, templateVersion: p.plantilla.version };
        const r = await api.crearPlanDesdePlantillaDeBe(token, personaId, que, clave(que));
        intento.registrar(r);
        if (sesionPerdida(r)) return { tipo: 'sesion-perdida' };
        if (r.ok) {
          const { loads, unavailableExercises } = r.datos.beTemplate;
          const sinSu1RM = new Set(loads.filter((l) => l.status === 'WITHOUT_ONE_REP_MAX').map((l) => l.exerciseName)).size;
          return {
            tipo: 'nacio',
            planId: r.datos.data.planId,
            aviso: [COPY_PLANTILLAS_DE_BE.aplicada, ...(sinSu1RM > 0 ? [COPY_PLANTILLAS_DE_BE.paraCompletarCuenta(sinSu1RM)] : []), ...(unavailableExercises.length > 0 ? [COPY_PLANTILLAS_DE_BE.noEntraron(unavailableExercises)] : [])].join(' '),
          };
        }
        if (r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED') return no('BE retiró esa plantilla: ya no se puede usar.');
        if (r.tipo === 'API' && r.codigo === 'RESOURCE_CONFLICT') return no('Esa plantilla de BE cambió, o ya empezaste otro borrador: fijate y volvé a elegir.', true);
        if (r.tipo === 'API' && r.codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE') return no(SU_PLAN_CAMBIO, true);
        return no(mensajeDeFallo(r));
      }
      const que =
        p.tipo === 'tuya'
          ? { objectiveVersionId, fromTemplateVersionId: p.plantilla.versionId }
          : p.tipo === 'hoy' && planDeHoy
            ? { objectiveVersionId, basedOnPlanId: planDeHoy }
            : { objectiveVersionId, initialStructure: { blocks: [{ label: 'Fase 1', sessions: [] }] } };
      const r = await api.crearPlanDeEntrenamiento(token, personaId, que, clave(que));
      intento.registrar(r);
      if (sesionPerdida(r)) return { tipo: 'sesion-perdida' };
      if (r.ok) {
        const { planId } = r.datos.data;
        if (p.tipo === 'tuya') nacioDeUnaTuya(planId);
        return { tipo: 'nacio', planId, aviso: p.tipo === 'tuya' ? COPY_PLANTILLAS.aplicada : null };
      }
      if (r.tipo === 'API' && r.codigo === 'TEMPLATE_ARCHIVED') return no('Esa plantilla está retirada: volvé a ponerla en uso para empezar con ella.');
      if (r.tipo === 'API' && (r.codigo === 'RESOURCE_CONFLICT' || r.codigo === 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE')) return no(SU_PLAN_CAMBIO, true);
      return no(mensajeDeFallo(r));
    },
    [token, personaId, sesionPerdida, intento],
  );

  /** `null`: ya se fue de la pantalla. Mientras se abre lo que nació, sigue «creando»: un segundo toque no pide otro. */
  const crear = useCallback(
    async (p: Punto, objectiveVersionId: string, planDeHoy: string | null): Promise<ComoNacio | null> => {
      setCreando(true);
      const r = await pedir(p, objectiveVersionId, planDeHoy);
      if (r.tipo === 'nacio') olvidarLosPlanes();
      if (!sigueAca()) return null;
      if (r.tipo === 'no') setCreando(false);
      return r;
    },
    [pedir, sigueAca],
  );
  return { creando, crear };
}
