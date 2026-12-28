'use client';

/**
 * Crear el borrador (API-NUT-07), desde cualquiera de los puntos de partida. Los pedidos son los del editor anterior, y uno más: una
 * versión que ya no rige se empieza con su estructura, porque BE solo copia la vigente.
 * - **Doble clic y corte de luz valen por uno:** la clave es la del mismo intento hasta que haya respuesta.
 * - **Lo que lo impide se dice con su salida:** ya hay uno abierto, el objetivo cambió, o un alimento ya no está en el catálogo.
 */
import type { CrearPlanRequest, VersionDePlan } from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { api } from '../../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { esDeLaApi, insistir } from '../../datos/guardar';
import { olvidarLosPlanesDeAlguien } from '../../datos/mesa-comidas';
import type { SesionPerdida } from '../../datos/usar-estante';
import { lugarDelProblema } from '@be/domain';
import { enBlanco, sinIdentificadores, type Estructura } from './estructura';

export type PuntoDePartida =
  /** El plan de hoy, con sus rangos: lo copia BE. */
  | { readonly tipo: 'vigente'; readonly planId: string }
  | { readonly tipo: 'en-blanco' }
  | { readonly tipo: 'plantilla'; readonly versionId: string }
  /** Otra versión, o lo que quedó en pantalla de un borrador que ya no está. */
  | { readonly tipo: 'estructura'; readonly estructura: Estructura };

export type ComoSalioCrear =
  | { readonly tipo: 'listo'; readonly borrador: VersionDePlan }
  /** Mientras tanto se abrió otro borrador: es uno a la vez. */
  | { readonly tipo: 'ya-hay' }
  /** Estos alimentos ya no están: su lugar, para nombrarlos y poder empezar sin ellos. */
  | { readonly tipo: 'faltan'; readonly donde: readonly { readonly i: number; readonly j: number; readonly k: number; readonly l: number }[] }
  | { readonly tipo: 'falla'; readonly texto: string };

const QUE: { readonly [T in PuntoDePartida['tipo']]: (p: Extract<PuntoDePartida, { tipo: T }>) => Omit<CrearPlanRequest, 'objectiveVersionId'> } = {
  vigente: (p) => ({ basedOnPlanId: p.planId }),
  'en-blanco': () => ({ initialStructure: { dayTypes: enBlanco() } }),
  plantilla: (p) => ({ fromTemplateVersionId: p.versionId }),
  estructura: (p) => ({ initialStructure: { dayTypes: sinIdentificadores(p.estructura) } }),
};
export const pedidoDeCrear = (p: PuntoDePartida, objectiveVersionId: string): CrearPlanRequest => ({ objectiveVersionId, ...(QUE[p.tipo] as (x: PuntoDePartida) => Omit<CrearPlanRequest, 'objectiveVersionId'>)(p) });

export function useCrearElBorrador({ token, personaId, sesionPerdida }: { token: string; personaId: string; sesionPerdida: SesionPerdida }) {
  const intento = useClaveDeIntento();
  const enCurso = useRef(false);
  const [creando, setCreando] = useState(false);
  /** `null`: se perdió la sesión, o ya se estaba creando uno. */
  const crear = useCallback(
    async (desde: PuntoDePartida, objectiveVersionId: string): Promise<ComoSalioCrear | null> => {
      // El estado llega con el dibujo siguiente: dos toques seguidos son antes.
      if (enCurso.current) return null;
      enCurso.current = true;
      setCreando(true);
      const pedido = pedidoDeCrear(desde, objectiveVersionId);
      const clave = intento.actual(`${personaId}|${JSON.stringify(pedido)}`);
      const r = await insistir(() => api.crearBorradorDePlan(token, personaId, pedido, clave));
      intento.registrar(r);
      if (sesionPerdida(r)) return null;
      enCurso.current = false;
      setCreando(false);
      if (r.ok) {
        olvidarLosPlanesDeAlguien();
        return { tipo: 'listo', borrador: r.datos.data };
      }
      if (esDeLaApi(r, 'RESOURCE_CONFLICT')) return { tipo: 'ya-hay' };
      if (esDeLaApi(r, 'OBJECTIVE_NOT_EFFECTIVE_OR_COMPATIBLE')) return { tipo: 'falla', texto: 'Su objetivo cambió hace un momento. Volvé a leerlo y probá de nuevo.' };
      if (esDeLaApi(r, 'TEMPLATE_ARCHIVED')) return { tipo: 'falla', texto: 'Esa plantilla se retiró. Elegí otra.' };
      const faltan = r.tipo === 'API' ? r.issues.filter((x) => x.code === 'CATALOG_REFERENCE_INVALID').map((x) => lugarDelProblema(x.path.replace(/^initialStructure\./, ''))) : [];
      const donde = faltan.flatMap((l) => (l.dia !== null && l.comida !== null && l.opcion !== null && l.item !== null ? [{ i: l.dia, j: l.comida, k: l.opcion, l: l.item }] : []));
      if (donde.length > 0) return { tipo: 'faltan', donde };
      return { tipo: 'falla', texto: mensajeDeFallo(r) };
    },
    [token, personaId, sesionPerdida, intento],
  );
  return { creando, crear };
}
