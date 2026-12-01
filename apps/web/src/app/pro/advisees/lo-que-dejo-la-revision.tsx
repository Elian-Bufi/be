'use client';

/**
 * RR-10 y RR-14 (WP-RESUMEN-Y-REVISIONES): lo que dejó una revisión aplicada, en Nutrición y en Entrenamiento, debajo de
 * «Aplicada el …», en pasado y con un destino que no se presta a confusión:
 * - **Una versión del plan que sigue en borrador** se abre en la pestaña Plan: hay un solo borrador por plan (REG-06-12),
 *   así que es ese. El lector histórico no sirve para un borrador: supone una versión activada.
 * - **Una versión que ya se activó** (la que rige o una reemplazada) se abre por su id, en el panel, con el lector
 *   histórico de cada área: la pestaña Plan mostraría la de hoy. Si ya no figura entre las versiones del plan, se dice y
 *   no se ofrece un enlace.
 * - **Una versión del objetivo** se abre por su id, en el panel: la del momento, no la que rige hoy.
 * - **Un cierre** se dice: la historia se conserva.
 * - **RR-14:** si la versión que preparó y la que la precedía están activadas, «¿Qué cambió entre dos etapas?» abre
 *   Analizar con esas dos etapas elegidas (`pregunta=comparar-etapas`, `etapaA`, `etapaB`). La comparación y su criterio
 *   son de Analizar: acá no se resta nada, y menos el objetivo a lo registrado (DL-153).
 * Las versiones del plan se leen una sola vez para toda la lista (`useVersionesDelPlan`), no una por revisión.
 */
import { COPY_LO_QUE_DEJO as T, destinoDelPlanCreado, etapasDeLaRevision, type AreaDeLasRevisiones, type VersionDelPlanLeida } from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { Panel } from '../../../components/panel';
import type { Resultado } from '../../../lib/api';
import { diaSinElAnioEnCurso } from '../../../lib/formato';

/** Las versiones del plan del área, leídas una vez para toda la lista. Una falla no se lee como «no hay». */
export type VersionesDelPlan<V extends VersionDelPlanLeida = VersionDelPlanLeida> =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'falla'; readonly reintentar: () => void }
  | { readonly tipo: 'lista'; readonly versiones: readonly V[] };

/**
 * Las versiones del plan y cómo volver a leerlas: después de aplicar una revisión que prepara una versión, la lista se
 * vuelve a leer, o esa versión diría que no figura.
 */
export function useVersionesDelPlan<V extends VersionDelPlanLeida>(
  leer: () => Promise<Resultado<{ data: readonly V[] }>>,
  sesionPerdida: (r: Resultado<unknown>) => boolean,
): { readonly versiones: VersionesDelPlan<V>; readonly recargar: () => void } {
  const [estado, setEstado] = useState<{ readonly tipo: 'cargando' } | { readonly tipo: 'falla' } | { readonly tipo: 'lista'; readonly versiones: readonly V[] }>({ tipo: 'cargando' });
  const turno = useRef(0);
  const cargar = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const r = await leer();
    if (este !== turno.current || sesionPerdida(r)) return;
    setEstado(r.ok ? { tipo: 'lista', versiones: r.datos.data } : { tipo: 'falla' });
  }, [leer, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  const recargar = useCallback(() => void cargar(), [cargar]);
  return { versiones: estado.tipo === 'falla' ? { tipo: 'falla', reintentar: recargar } : estado, recargar };
}

/** La versión vigente del plan entre las leídas, para lo que va con el plan entero (los patrones, RR-13). */
export const vigenteEntre = <V extends VersionDelPlanLeida>(v: VersionesDelPlan<V>): V | null => (v.tipo === 'lista' ? (v.versiones.find((x) => x.isEffective) ?? null) : null);

/** RR-14: la dirección de Analizar con «¿Qué cambió entre dos etapas?» y las dos versiones ya elegidas. */
export function hrefDeLasDosEtapas(asesoradoId: string, area: AreaDeLasRevisiones, antes: string, despues: string): string {
  const p = new URLSearchParams({ id: asesoradoId, vista: 'analizar', pregunta: 'comparar-etapas', area, etapaA: antes, etapaB: despues });
  return `/pro/advisees?${p.toString()}`;
}

interface Aplicacion {
  readonly processStateAfter: 'ABIERTO' | 'CERRADO';
  readonly createdPlanId: string | null;
  readonly createdObjectiveVersionId: string | null;
}

type Abierto = { readonly tipo: 'plan'; readonly planId: string; readonly numero: number } | { readonly tipo: 'objetivo'; readonly versionId: string } | null;

export function LoQueDejoLaRevision({
  area,
  asesoradoId,
  aplicacion,
  versiones,
  onAbrirElBorrador,
  versionDelPlan,
  versionDelObjetivo,
}: {
  area: AreaDeLasRevisiones;
  asesoradoId: string;
  aplicacion: Aplicacion;
  versiones: VersionesDelPlan;
  /** Lleva a la pestaña Plan, donde está el borrador (`irA('plan')`). */
  onAbrirElBorrador: () => void;
  /** El lector histórico de una versión activada, para el panel. */
  versionDelPlan: (planId: string, numero: number) => ReactNode;
  /** Esa versión del objetivo, por su id, para el panel. */
  versionDelObjetivo: (versionId: string) => ReactNode;
}) {
  const [abierto, setAbierto] = useState<Abierto>(null);
  const { createdPlanId, createdObjectiveVersionId } = aplicacion;
  const cierre = aplicacion.processStateAfter === 'CERRADO';
  if (!createdPlanId && !createdObjectiveVersionId && !cierre) return null;

  return (
    <div className="lo-que-dejo" data-lo-que-dejo>
      {createdObjectiveVersionId ? (
        <p data-dejo="objetivo">
          {T.objetivo}{' '}
          <button type="button" className="boton boton--discreto boton--compacto" onClick={() => setAbierto({ tipo: 'objetivo', versionId: createdObjectiveVersionId })}>
            {T.verElObjetivo}
          </button>
        </p>
      ) : null}
      {createdPlanId ? <ElPlan planId={createdPlanId} area={area} asesoradoId={asesoradoId} versiones={versiones} onAbrirElBorrador={onAbrirElBorrador} onVer={(numero) => setAbierto({ tipo: 'plan', planId: createdPlanId, numero })} /> : null}
      {cierre ? <p data-dejo="cierre">{T.cierre}</p> : null}
      <Panel abierto={abierto !== null} titulo={abierto?.tipo === 'plan' ? `Versión ${abierto.numero} del plan` : 'Versión del objetivo'} onCerrar={() => setAbierto(null)}>
        {abierto?.tipo === 'plan' ? versionDelPlan(abierto.planId, abierto.numero) : null}
        {abierto?.tipo === 'objetivo' ? versionDelObjetivo(abierto.versionId) : null}
      </Panel>
    </div>
  );
}

function ElPlan({
  planId,
  area,
  asesoradoId,
  versiones,
  onAbrirElBorrador,
  onVer,
}: {
  planId: string;
  area: AreaDeLasRevisiones;
  asesoradoId: string;
  versiones: VersionesDelPlan;
  onAbrirElBorrador: () => void;
  onVer: (numero: number) => void;
}) {
  if (versiones.tipo === 'cargando') return <p data-dejo="plan">{T.planSinLeer}</p>;
  if (versiones.tipo === 'falla') {
    return (
      <p data-dejo="plan" data-dejo-sin-leer>
        {T.planSinLeer} <span className="tenue">{T.noSeLeyoElPlan}</span>{' '}
        <button type="button" className="boton boton--discreto boton--compacto" onClick={versiones.reintentar}>
          Reintentar<span className="visualmente-oculto"> la lectura de las versiones del plan</span>
        </button>
      </p>
    );
  }
  const destino = destinoDelPlanCreado(planId, versiones.versiones);
  if (destino.tipo === 'NO_FIGURA') return <p data-dejo="plan">{T.planQueNoFigura}</p>;
  if (destino.tipo === 'BORRADOR') {
    return (
      <p data-dejo="plan" data-dejo-borrador>
        {T.planEnBorrador}{' '}
        <button type="button" className="boton boton--discreto boton--compacto boton--con-flecha" data-navega onClick={onAbrirElBorrador}>
          {T.abrirElBorrador}
        </button>
      </p>
    );
  }
  const cuando = diaSinElAnioEnCurso(destino.activadaEl);
  // RR-14: solo con dos etapas identificables (las dos versiones activadas); Analizar compara con su criterio.
  const etapas = etapasDeLaRevision(planId, versiones.versiones);
  return (
    <>
      <p data-dejo="plan" data-dejo-version={destino.numero}>
        {destino.tipo === 'VIGENTE' ? T.planVigente(destino.numero, cuando) : T.planReemplazado(destino.numero, cuando)}{' '}
        <button type="button" className="boton boton--discreto boton--compacto" onClick={() => onVer(destino.numero)}>
          {T.verLaVersion(destino.numero)}
        </button>
      </p>
      {etapas ? (
        <p data-dejo="etapas">
          <Enlace className="boton boton--discreto boton--compacto boton--con-flecha" href={hrefDeLasDosEtapas(asesoradoId, area, etapas.antes.planId, etapas.despues.planId)}>
            {T.queCambio}
            <span className="visualmente-oculto">: {T.lasDosEtapas(etapas.antes.numero, etapas.despues.numero)}</span>
          </Enlace>{' '}
          <span className="tenue" aria-hidden="true">
            {T.lasDosEtapas(etapas.antes.numero, etapas.despues.numero)}
          </span>
        </p>
      ) : null}
    </>
  );
}
