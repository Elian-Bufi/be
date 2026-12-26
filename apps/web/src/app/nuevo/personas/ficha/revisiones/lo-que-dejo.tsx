'use client';

/**
 * Lo que dejó una revisión al aplicarse, o una decisión de la bitácora: el objetivo, la versión del plan y en qué quedó cada uno. Qué
 * cambió en el plan se lee recién al pedirlo: son dos versiones enteras. Se dice qué cambió, sin juzgarlo.
 */
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { textoDeLosContadores } from '../../../../pro/advisees/comparar-versiones';
import { useDosVersiones, type DeQuien } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { hrefDeFicha } from '../rutas';
import { paraSeguirElBorrador } from './caminos';
import type { AreaConRevision, VersionDelObjetivo, VersionDelPlan } from './lectura';
import { loQueCambio } from './que-cambio';
import { elDiaCorto } from './tiempo';

/** De entrada, los primeros: un plan rehecho tiene decenas de renglones. */
const DE_ENTRADA = 6;

export function ElObjetivoQueDejo({ version, antes, hoy }: { version: VersionDelObjetivo; antes: VersionDelObjetivo | null; hoy: string }) {
  return (
    <div className="be-rev-dejo">
      <p>
        <strong>{version.dice}</strong>
        <small>
          {version.vigente ? 'Rige' : 'Rigió'} desde el {elDiaCorto(version.dia, hoy)}
        </small>
        {antes && antes.reparto.length === 0 ? <small>Antes, «{antes.dice}»</small> : null}
      </p>
      <ElReparto version={version} antes={antes} />
    </div>
  );
}

/** Los tres macros del objetivo, con los de antes al lado. Entrenamiento no tiene. */
export function ElReparto({ version, antes }: { version: VersionDelObjetivo; antes: VersionDelObjetivo | null }) {
  if (version.reparto.length === 0) return null;
  const elDeAntes = antes && antes.reparto.length > 0 ? antes : null;
  return (
    <table className="be-rev-reparto">
      <caption className="visualmente-oculto">Los macros del objetivo{elDeAntes ? ', antes y después' : ''}</caption>
      {elDeAntes ? (
        <thead>
          <tr>
            <td />
            <th scope="col">Antes</th>
            <th scope="col">Después</th>
          </tr>
        </thead>
      ) : null}
      <tbody>
        {version.reparto.map(({ nombre, dice }) => (
          <tr key={nombre}>
            <th scope="row">{nombre}</th>
            {elDeAntes ? <td>{elDeAntes.reparto.find((x) => x.nombre === nombre)?.dice ?? 'Sin dato'}</td> : null}
            <td>{dice}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ElPlanQueDejo({ quien, area, plan, planes, hoy }: { quien: DeQuien; area: AreaConRevision; plan: VersionDelPlan; planes: readonly VersionDelPlan[]; hoy: string }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const antes = planes.find((p) => p.planId === plan.predecessorPlanId) ?? null;
  const borrador = plan.numero === null || plan.dia === null;
  return (
    <div className="be-rev-dejo">
      <p>
        <strong>{borrador ? 'Una versión nueva del plan' : `La versión ${plan.numero} del plan`}</strong>
        <small>{borrador ? 'Sigue en borrador: rige recién al activarla' : `${plan.isEffective ? 'Activa' : 'Rigió'} desde el ${elDiaCorto(plan.dia as string, hoy)}`}</small>
      </p>
      <span className="be-rev-dejo__acciones">
        {antes && !borrador ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)}>
            {abierto ? 'Ocultar qué cambió' : 'Qué cambió'}
          </button>
        ) : null}
        {borrador ? (
          <Enlace href={paraSeguirElBorrador(quien.id, area, plan.planId)} className="be-boton be-boton--compacto">
            Seguir el borrador
          </Enlace>
        ) : (
          <Enlace href={hrefDeFicha(quien.id, area, 'plan', { version: plan.planId })} className="be-boton be-boton--secundario be-boton--compacto">
            Ver el plan<span className="visualmente-oculto">, la versión {plan.numero}</span>
          </Enlace>
        )}
      </span>
      <div id={id} hidden={!abierto} className="be-rev-dejo__cambios">
        {abierto && antes ? <QueCambio quien={quien} area={area} antes={antes} despues={plan} /> : null}
      </div>
    </div>
  );
}

function QueCambio({ quien, area, antes, despues }: { quien: DeQuien; area: AreaConRevision; antes: VersionDelPlan; despues: VersionDelPlan }): ReactNode {
  const [todos, setTodos] = useState(false);
  const { lectura, releer } = useDosVersiones(quien, area, useMemo(() => ({ antes: antes.planId, despues: despues.planId }), [antes.planId, despues.planId]));
  const cambios = useMemo(() => (lectura.tipo === 'lista' ? loQueCambio(lectura.valor) : null), [lectura]);
  if (lectura.tipo === 'falla') return lectura.motivo === 'NO_ESTA' ? <p className="be-nota">Una de las dos versiones ahora no se puede ver.</p> : <Falla texto={textoDelPorQue(lectura.motivo, 'las dos versiones del plan')} reintentar={releer} />;
  if (!cambios) return <span className="be-espera be-rev-registros--que-vienen" aria-hidden="true" />;
  if (cambios.lista.length === 0) return <p className="be-nota">El plan es el mismo que en la versión {antes.numero}: cambió solo el objetivo.</p>;
  return (
    <>
      <p className="be-nota">
        Frente a la versión {antes.numero}: {textoDeLosContadores(cambios)}
      </p>
      <ul>
        {(todos ? cambios.lista : cambios.lista.slice(0, DE_ENTRADA)).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
      {!todos && cambios.lista.length > DE_ENTRADA ? (
        <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => setTodos(true)}>
          Ver los {cambios.lista.length}
        </button>
      ) : null}
    </>
  );
}
