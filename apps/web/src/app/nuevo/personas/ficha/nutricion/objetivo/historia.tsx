'use client';

/**
 * Sus objetivos, del de hoy para atrás: cuánto indicaba cada uno, por qué y, si se guardó, con qué cuenta. Ninguno se edita ni se borra.
 */
import { CITA_DEL_FACTOR_DE_ACTIVIDAD, fechaCivil, FICHA_DEL_METODO_DE_REPOSO, numero, type VersionDeObjetivo } from '@be/domain';
import { Fragment, useMemo, useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { ajusteEnPalabras, avisosDeLaReferencia, datoEnPalabras, masaEnPalabras, parteEnPalabras, PROBLEMA_DEL_CALCULO, reposoEnPalabras } from '../../../../../pro/advisees/nutrition/calculador-del-objetivo';
import { useLosObjetivosDeComidas } from '../../../../datos/comidas';
import { useCuentaDelObjetivo } from '../../../../datos/objetivo-de-comidas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { Ventana } from '../../../../piezas/ventana';
import { useFicha } from '../../usar-ficha';
import { deNuevoAViejo, loQueIndica } from './escribir';
import './objetivo.css';

export function VentanaDeSusObjetivos({ vigenteId, alCerrar }: { vigenteId: string | null; alCerrar: () => void }) {
  const { token, id, sesionPerdida, hoy, zona } = useFicha();
  const { lectura, releer } = useLosObjetivosDeComidas(token, id, sesionPerdida);
  const [abierto, setAbierto] = useState<string | null>(null);
  const todos = useMemo(() => (lectura.tipo === 'lista' ? deNuevoAViejo(lectura.valor, vigenteId) : []), [lectura, vigenteId]);
  return (
    <Ventana titulo="Sus objetivos" bajada="Cada uno queda como se guardó, con su porqué." alCerrar={alCerrar}>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'sus objetivos')} reintentar={() => releer(true)} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-objetivo__espera" role="status" aria-label="Leyendo sus objetivos" /> : null}
      <ol className="be-objetivo-historia">
        {todos.map((o) => (
          <li key={o.versionId}>
            <h3>
              {loQueIndica(o).kcal} {o.versionId === vigenteId ? <span className="be-pastilla">El de hoy</span> : null}
            </h3>
            <p className="be-nota">
              Desde el {diaDelAnioEnCurso(fechaCivil(o.effectiveFrom, zona), hoy)} · {loQueIndica(o).macros}
            </p>
            <p>{o.rationale}</p>
            {o.mealDistribution ? <p className="be-nota">Entre las comidas: {o.mealDistribution}</p> : null}
            {o.methodStatement ? <p className="be-nota">{o.methodStatement}</p> : null}
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-expanded={abierto === o.versionId} onClick={() => setAbierto(abierto === o.versionId ? null : o.versionId)}>
              Con qué cuenta<span className="visualmente-oculto"> se fijó el de {loQueIndica(o).kcal}</span>
            </button>
            {abierto === o.versionId ? <SuCuenta de={o} /> : null}
          </li>
        ))}
      </ol>
    </Ventana>
  );
}

const LOS_TRES = [
  ['protein', 'Proteínas'],
  ['carbohydrate', 'Carbohidratos'],
  ['fat', 'Grasas'],
] as const;

function SuCuenta({ de }: { de: VersionDeObjetivo }) {
  const ficha = useFicha();
  const { lectura, releer } = useCuentaDelObjetivo(ficha, de.versionId);
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'su cuenta')} reintentar={() => releer(true)} />;
  if (lectura.tipo === 'cargando') return <span className="be-espera be-objetivo__espera" role="status" aria-label="Leyendo la cuenta" />;
  const { calculation: c, anthropometry } = lectura.valor;
  if (!c) return <p className="be-nota">Se fijó sin una cuenta guardada.</p>;
  const { data, parameters: p, result: r, reference } = c;
  const elDia = reference.measuredOn && diaDelAnioEnCurso(reference.measuredOn, ficha.hoy);
  const porKilo = r?.macros?.base === 'LEAN_MASS' ? 'g por kilo magro' : 'g por kilo';
  return (
    <div className="be-objetivo-historia__cuenta">
      <p className="be-nota">{reference.source === 'RECORDED' ? (elDia ? `Con la toma del ${elDia}.` : 'Con una toma de Antropometría.') : elDia ? `Con datos a mano del ${elDia}.` : 'Con datos a mano.'}</p>
      {avisosDeLaReferencia(c, anthropometry).map((a) => (
        <p key={a} className="be-nota">
          {a}
        </p>
      ))}
      <dl className="be-objetivo-calculo__datos">
        {data ? (
          <>
            <Renglon que="Peso" dice={datoEnPalabras(data.weightKg, 'kg')} />
            <Renglon que="Talla" dice={datoEnPalabras(data.heightCm, 'cm')} />
            <Renglon que="Edad" dice={datoEnPalabras(data.ageYears, 'años')} />
            {data.leanMassKg ? <Renglon que="Masa libre de grasa" dice={masaEnPalabras(data.leanMassKg, data.weightKg?.value ?? null)} /> : null}
          </>
        ) : null}
        {p ? <Renglon que="Método" dice={FICHA_DEL_METODO_DE_REPOSO[p.restingMethod].nombre} /> : null}
        {r ? <Renglon que="En reposo" dice={reposoEnPalabras(r.resting)} /> : null}
        {p && r?.totals ? <Renglon que={`Con la actividad, × ${numero(p.activity.factor, 2)}`} dice={`${numero(r.totals.day, 0)} kcal`} /> : null}
        {p && r?.energy ? <Renglon que="Ajuste" dice={ajusteEnPalabras(p.adjustment, r.totals?.day ?? null, numero)} /> : null}
        {r?.energy ? <Renglon que="Daba" dice={`${numero(r.energy.day, 0)} kcal`} /> : null}
        {p && r?.energy && r.energy.restDay !== null ? <Renglon que={`El día de descanso${p.activity.restDayFactor === null ? '' : `, × ${numero(p.activity.restDayFactor, 2)}`}`} dice={`${numero(r.energy.restDay, 0)} kcal`} /> : null}
      </dl>
      {r?.macros
        ? ([['Los macros de un día', r.macros.day], ['Los del día de descanso', r.macros.restDay]] as const).map(([titulo, m]) =>
            m ? (
              <Fragment key={titulo}>
                <h4>{titulo}</h4>
                <dl className="be-objetivo-calculo__datos">
                  {LOS_TRES.map(([cual, nombre]) => (
                    <Renglon key={cual} que={nombre} dice={`${numero(m[cual].grams, 0)} g · ${numero(m[cual].perKg, 2)} ${porKilo} · ${parteEnPalabras(m[cual].energyShare, m.energyKcal)}`} />
                  ))}
                </dl>
              </Fragment>
            ) : null,
          )
        : null}
      {r?.issues.map((i) => (
        <p key={i} className="be-nota">
          {PROBLEMA_DEL_CALCULO[i]}
        </p>
      ))}
      {p ? (
        <details className="be-objetivo-calculo__fuente">
          <summary>La ecuación y de dónde sale</summary>
          {r?.resting.state === 'CALCULATED' ? (
            <>
              <p className="be-nota">{r.resting.equation}</p>
              <p className="be-nota">{r.resting.applied}</p>
            </>
          ) : null}
          <p className="be-nota">{FICHA_DEL_METODO_DE_REPOSO[p.restingMethod].cita}</p>
          <p className="be-nota">{CITA_DEL_FACTOR_DE_ACTIVIDAD}</p>
        </details>
      ) : null}
    </div>
  );
}
function Renglon({ que, dice }: { que: string; dice: string }) {
  return (
    <div>
      <dt>{que}</dt>
      <dd>{dice}</dd>
    </div>
  );
}
