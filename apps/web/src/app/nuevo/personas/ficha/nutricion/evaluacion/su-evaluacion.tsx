'use client';

/** Su última evaluación en Cómo viene: lo que decía, tus anotaciones, las anteriores y registrar otra. */
import { fechaCivil, type EvaluacionNutricional } from '@be/domain';
import { useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { useEvaluacionesDeNutricion } from '../../../../datos/objetivo-de-comidas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { Ventana } from '../../../../piezas/ventana';
import { Caja } from '../../general/debajo';
import { useFicha } from '../../usar-ficha';
import { deLaUltimaAtras, elValor, laUltima } from './anotar';
import { VentanaDeLaEvaluacion } from './evaluacion';
import './evaluacion.css';

const ALGUNOS = 5;

export function SuEvaluacion() {
  const ficha = useFicha();
  const { hoy, zona } = ficha;
  const { lectura, releer } = useEvaluacionesDeNutricion(ficha);
  const [ventana, setVentana] = useState<'nueva' | 'todas' | null>(null);
  const cerrar = () => setVentana(null);
  const todas = lectura.tipo === 'lista' ? lectura.valor : [];
  const ultima = laUltima(todas);
  return (
    <Caja
      titulo="Su última evaluación"
      bajada={ultima ? `Del ${diaDelAnioEnCurso(fechaCivil(ultima.occurredAt, zona), hoy)}.` : lectura.tipo === 'lista' ? 'Todavía no tiene ninguna. De ahí parten su objetivo y su plan.' : null}
      pie={
        lectura.tipo === 'lista' ? (
          <div className="be-evaluacion__pie">
            {ultima ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setVentana('todas')}>
                {todas.length > 1 ? `Ver las ${todas.length}` : 'Verla entera'}
              </button>
            ) : null}
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setVentana('nueva')}>
              {ultima ? 'Evaluar de nuevo' : 'Registrar la primera'}
            </button>
          </div>
        ) : null
      }
    >
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'sus evaluaciones')} reintentar={() => releer(true)} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-evaluar__espera" role="status" aria-label="Leyendo su evaluación" /> : null}
      {ultima ? (
        <>
          <Datos de={ultima} hasta={ALGUNOS} />
          {ultima.professionalNotes ? <p className="be-evaluacion__notas be-evaluacion__notas--corta">{ultima.professionalNotes}</p> : null}
        </>
      ) : null}
      {ventana === 'todas' ? (
        <Ventana titulo="Sus evaluaciones" bajada="Las anotaciones son solo para vos." alCerrar={cerrar}>
          <ol className="be-evaluaciones">
            {deLaUltimaAtras(todas).map((e) => (
              <li key={e.evaluationId}>
                <h3>{diaDelAnioEnCurso(fechaCivil(e.occurredAt, zona), hoy)}</h3>
                {e.context ? <p className="be-nota">{e.context}</p> : null}
                <Datos de={e} hasta={100} />
                {e.professionalNotes ? <p className="be-evaluacion__notas">{e.professionalNotes}</p> : null}
                {e.evidenceReferences.length > 0 || e.formResponseReferences.length > 0 ? (
                  <details>
                    <summary>De dónde salió</summary>
                    <ul className="be-evaluaciones__de-donde">
                      {e.evidenceReferences.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                      {e.formResponseReferences.length > 0 ? <li>{e.formResponseReferences.length === 1 ? 'Citaste una de sus respuestas.' : `Citaste ${e.formResponseReferences.length} de sus respuestas.`}</li> : null}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </Ventana>
      ) : null}
      {ventana === 'nueva' ? (
        <VentanaDeLaEvaluacion
          quien={ficha}
          alCerrar={() => {
            cerrar();
            releer(true);
          }}
          alGuardar={(aviso) => {
            cerrar();
            releer(true);
            ficha.avisar({ texto: aviso ?? 'La evaluación quedó registrada.' });
          }}
        />
      ) : null}
    </Caja>
  );
}

function Datos({ de, hasta }: { de: EvaluacionNutricional; hasta: number }) {
  return (
    <dl className="be-evaluacion__datos">
      {de.assessment.entries.slice(0, hasta).map((x, i) => (
        <div key={`${x.concept}-${i}`}>
          <dt>{x.concept}</dt>
          <dd>{elValor(x)}</dd>
        </div>
      ))}
    </dl>
  );
}
