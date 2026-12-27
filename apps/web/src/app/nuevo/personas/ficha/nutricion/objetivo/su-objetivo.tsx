'use client';

/** El objetivo de hoy en Cómo viene: cuánto indica, por qué se fijó, los anteriores y fijar uno nuevo. */
import { fechaCivil } from '@be/domain';
import { useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { Caja } from '../../general/debajo';
import { useFicha } from '../../usar-ficha';
import type { ElPlan } from '../usar-lo-de-nutricion';
import { loQueIndica } from './escribir';
import { useFijarElObjetivo } from './fijarlo';
import { VentanaDeSusObjetivos } from './historia';

export function SuObjetivo({ plan }: { plan: ElPlan }) {
  const { hoy, zona } = useFicha();
  const fijar = useFijarElObjetivo(plan);
  const [viendo, setViendo] = useState(false);
  const o = plan.suObjetivo?.version ?? null;
  return (
    <Caja
      titulo="Su objetivo"
      bajada={o ? `Desde el ${diaDelAnioEnCurso(fechaCivil(o.effectiveFrom, zona), hoy)}.` : 'Todavía no tiene uno. De ahí sale su plan.'}
      pie={
        <div className="be-objetivo-hoy__pie">
          {o ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setViendo(true)}>
              Los anteriores
            </button>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={fijar.abrir}>
            {o ? 'Cambiarlo' : 'Definirlo'}
          </button>
        </div>
      }
    >
      {o ? (
        <div className="be-objetivo-hoy">
          <p>
            <strong>{loQueIndica(o).kcal}</strong>
            {loQueIndica(o).macros}
          </p>
          <p>{o.rationale}</p>
        </div>
      ) : null}
      {viendo ? <VentanaDeSusObjetivos vigenteId={plan.suObjetivo?.versionId ?? null} alCerrar={() => setViendo(false)} /> : null}
      {fijar.ventana}
    </Caja>
  );
}
