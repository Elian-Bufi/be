'use client';

/**
 * Dos versiones del plan de comidas, una al lado de la otra: qué cambió, sin juzgarlo, y cuánto da un día de cada una con la misma
 * escala. Se abre con la que rige y la anterior; se puede elegir cualquier otra.
 */
import type { VersionDelHistorial } from '@be/domain';
import { useMemo, useState } from 'react';
import { diaSinElAnioEnCurso } from '../../../../../../lib/formato';
import { COPY_COMPARAR_CON_LA_ANTERIOR as C } from '../../../../../pro/advisees/comparar-con-la-anterior';
import { porDiaDe, useLosObjetivosDeComidas, useVersionDelPlan, type ObjetivoDeComidas } from '../../../../datos/comidas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { Ventana } from '../../../../piezas/ventana';
import { DosLecturas } from '../../../../plantillas/comidas/lado-a-lado';
import { conSuUnidad, leerPlanDeComidas, type QueSeMira } from '../../../../plantillas/comidas/lectura';
import { contados, loQueCambio } from '../../revisiones/que-cambio';
import { useFicha } from '../../usar-ficha';

const JUNTO = '\u00a0';
/** Hasta cuántos cambios se listan sin plegar. */
const A_LA_VISTA = 6;

export function VentanaDeComparar({ historial, objetivo, alCerrar }: { historial: readonly VersionDelHistorial[]; /** El que rige hoy. */ objetivo: ObjetivoDeComidas | null; alCerrar: () => void }) {
  const [vieja, setVieja] = useState(historial[1]!.planId);
  const [nueva, setNueva] = useState(historial[0]!.planId);
  const opciones = (menos: string) => historial.filter((v) => v.planId !== menos).map((v) => ({ valor: v.planId, texto: `Versión${JUNTO}${v.numero}`, detalle: `desde el ${diaSinElAnioEnCurso(v.activadaEl)}${v.vigente ? ', la que rige' : ''}` }));
  const numeroDe = (planId: string) => historial.find((v) => v.planId === planId)!.numero;
  return (
    <Ventana titulo="Comparar versiones" ancho="grande" alCerrar={alCerrar}>
      <div className="be-plan__cuales">
        <Desplegable etiqueta="La primera" valor={vieja} opciones={opciones(nueva)} alElegir={setVieja} />
        <Desplegable etiqueta="La segunda" valor={nueva} opciones={opciones(vieja)} alElegir={setNueva} />
      </div>
      <LasDosVersiones key={`${vieja}-${nueva}`} vieja={{ planId: vieja, numero: numeroDe(vieja) }} nueva={{ planId: nueva, numero: numeroDe(nueva) }} objetivo={objetivo} />
    </Ventana>
  );
}

interface Una {
  readonly planId: string;
  readonly numero: number;
}

function LasDosVersiones({ vieja, nueva, objetivo }: { vieja: Una; nueva: Una; objetivo: ObjetivoDeComidas | null }) {
  const { token, sesionPerdida, id } = useFicha();
  const a = useVersionDelPlan(token, vieja.planId, sesionPerdida);
  const b = useVersionDelPlan(token, nueva.planId, sesionPerdida);
  const [mira, setMira] = useState<QueSeMira>('kcal');
  const [planA, planB] = [a, b].map((x) => (x.lectura.tipo === 'lista' ? x.lectura.valor : null));
  const cambioElObjetivo = planA && planB ? planA.plan.objectiveVersionId !== planB.plan.objectiveVersionId : false;
  const objetivos = useLosObjetivosDeComidas(token, cambioElObjetivo ? id : null, sesionPerdida);
  const lecturas = useMemo(() => (planA && planB ? { a: leerPlanDeComidas(planA.plan, planA.estimacion), b: leerPlanDeComidas(planB.plan, planB.estimacion), cambios: loQueCambio({ area: 'nutricion', antes: planA.plan, despues: planB.plan }) } : null), [planA, planB]);
  const falla = [a, b].find((x) => x.lectura.tipo === 'falla');
  if (falla?.lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(falla.lectura.motivo, 'una de las dos versiones')} reintentar={() => [a, b].forEach((x) => x.lectura.tipo === 'falla' && x.releer(true))} />;
  if (!lecturas || !planA || !planB) return <span className="be-espera be-nutri__espera" role="status" aria-label="Leyendo las dos versiones" />;
  const kcalDe = (versionId: string): string | null => {
    const o = objetivos.lectura.tipo === 'lista' ? objetivos.lectura.valor.find((x) => x.versionId === versionId) : undefined;
    return o ? conSuUnidad(String(porDiaDe(o).energyKcal), 'energyKcal') : null;
  };
  const [antes, despues] = [kcalDe(planA.plan.objectiveVersionId), kcalDe(planB.plan.objectiveVersionId)];
  const { lista } = lecturas.cambios;
  // El objetivo se marca solo si las dos salieron del mismo, y es el de hoy: si no, sería el de una sola.
  const delMismo = !cambioElObjetivo && objetivo?.versionId === planB.plan.objectiveVersionId ? objetivo : null;
  return (
    <>
      <section className="be-plan__cambios" aria-labelledby="plan-que-cambio">
        <h3 id="plan-que-cambio">{lista.length === 0 ? C.planSinCambios : `De la ${vieja.numero} a la ${nueva.numero}: ${contados(lecturas.cambios)}`}</h3>
        <p className="be-nota">{!cambioElObjetivo ? C.mismoObjetivo : antes && despues && antes !== despues ? `Cambió el objetivo: de ${antes} a ${despues}.` : 'Cambió el objetivo.'}</p>
        {lista.length > 0 ? <Cambios lista={lista} /> : null}
      </section>
      <DosLecturas token={token} sesionPerdida={sesionPerdida} a={{ nombre: `Versión ${vieja.numero}`, leida: lecturas.a }} b={{ nombre: `Versión ${nueva.numero}`, leida: lecturas.b }} mira={mira} alMirar={setMira} objetivo={delMismo} />
    </>
  );
}

function Cambios({ lista }: { lista: readonly string[] }) {
  const [todos, setTodos] = useState(false);
  const quedan = lista.length - A_LA_VISTA;
  return (
    <>
      <ul>
        {(todos ? lista : lista.slice(0, A_LA_VISTA)).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
      {quedan > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : quedan === 1 ? 'Ver el que falta' : `Ver los otros ${quedan}`}
        </button>
      ) : null}
    </>
  );
}
