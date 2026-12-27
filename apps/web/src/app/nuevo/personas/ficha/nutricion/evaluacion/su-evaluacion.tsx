'use client';

/** Su última evaluación en Cómo viene: lo que decía, tus anotaciones, las anteriores y registrar otra. */
import { fechaCivil, type EvaluacionDeEntrenamiento, type EvaluacionNutricional } from '@be/domain';
import { useRef, useState } from 'react';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { useEvaluacionesDeNutricion } from '../../../../datos/objetivo-de-comidas';
import type { EnElEstante } from '../../../../datos/estante';
import { textoDelPorQue, type PorQueNo } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { Ventana } from '../../../../piezas/ventana';
import { Caja } from '../../general/debajo';
import { useFicha } from '../../usar-ficha';
import { comoSeSabe, deLaUltimaAtras, elValor, laUltima, SIN_VINCULAR } from './anotar';
import { VentanaDeLaEvaluacion } from './evaluacion';
import { Vinculados, type AreaDeLosVinculos } from './vinculados';
import './evaluacion.css';

/** Las dos áreas registran lo mismo de una evaluación. */
type Evaluacion = EvaluacionNutricional | EvaluacionDeEntrenamiento;

const ALGUNOS = 5;

export function SuEvaluacion() {
  const ficha = useFicha();
  const { hoy, zona } = ficha;
  const { lectura, releer } = useEvaluacionesDeNutricion(ficha);
  const [ventana, setVentana] = useState<'nueva' | 'todas' | null>(null);
  const cerrar = () => setVentana(null);
  /** Al registrar una se vuelven a leer: mientras tanto siguen a la vista las que había, y quien tocó un botón no pierde el lugar. */
  const leidas = useRef<readonly EvaluacionNutricional[] | null>(null);
  if (lectura.tipo === 'lista') leidas.current = lectura.valor;
  const seSabe = lectura.tipo !== 'falla' && leidas.current !== null;
  const todas = (seSabe && leidas.current) || [];
  const ultima = laUltima(todas);
  return (
    <Caja
      titulo="Su última evaluación"
      bajada={ultima ? `Del ${diaDelAnioEnCurso(fechaCivil(ultima.occurredAt, zona), hoy)}.` : seSabe ? 'Todavía no tiene ninguna. De ahí parten su objetivo y su plan.' : null}
      pie={
        seSabe ? (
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
      {lectura.tipo === 'cargando' && !seSabe ? <span className="be-espera be-evaluar__espera" role="status" aria-label="Leyendo su evaluación" /> : null}
      {ultima ? (
        <>
          <Datos de={ultima} hasta={ALGUNOS} />
          {ultima.professionalNotes ? <p className="be-evaluacion__notas be-evaluacion__notas--corta">{ultima.professionalNotes}</p> : null}
        </>
      ) : null}
      {ventana === 'todas' ? (
        <VentanaDeSusEvaluaciones alCerrar={cerrar} />
      ) : null}
      {ventana === 'nueva' ? (
        <VentanaDeLaEvaluacion
          quien={ficha}
          alCerrar={() => {
            cerrar();
            releer(true);
          }}
          alGuardar={({ sinVincular }) => {
            cerrar();
            releer(true);
            ficha.avisar(sinVincular ? { texto: SIN_VINCULAR, accion: { texto: 'Vincularlos', alTocar: () => setVentana('todas') } } : { texto: 'La evaluación quedó registrada.' });
          }}
        />
      ) : null}
    </Caja>
  );
}

/** Todas, de la última a la primera, con lo que quedó vinculado a cada una. */
export function VentanaDeSusEvaluaciones({ alCerrar }: { alCerrar: () => void }) {
  return <LasEvaluaciones {...useEvaluacionesDeNutricion(useFicha())} area="nutrition" alCerrar={alCerrar} />;
}

/** Igual en las dos áreas. `alEvaluar`: registrar otra desde acá. */
export function LasEvaluaciones({ lectura, releer, area, alEvaluar, alCerrar }: { lectura: EnElEstante<readonly Evaluacion[], PorQueNo>; releer: (deNuevo?: unknown) => void; area: AreaDeLosVinculos; alEvaluar?: () => void; alCerrar: () => void }) {
  const { hoy, zona } = useFicha();
  return (
    <Ventana
      titulo="Sus evaluaciones"
      bajada="Las anotaciones son solo para vos."
      alCerrar={alCerrar}
      pie={
        alEvaluar ? (
          <button type="button" className="be-boton" onClick={alEvaluar}>
            Evaluar de nuevo
          </button>
        ) : undefined
      }
    >
      {lectura.tipo === 'lista' && lectura.valor.length === 0 ? <p className="be-vacio">Todavía no tiene ninguna.</p> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'sus evaluaciones')} reintentar={() => releer(true)} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-evaluar__espera" role="status" aria-label="Leyendo sus evaluaciones" /> : null}
      <ol className="be-evaluaciones">
        {deLaUltimaAtras(lectura.tipo === 'lista' ? lectura.valor : []).map((e) => (
          <li key={e.evaluationId}>
            <h3>{diaDelAnioEnCurso(fechaCivil(e.occurredAt, zona), hoy)}</h3>
            {e.context ? <p className="be-nota">{e.context}</p> : null}
            <Datos de={e} hasta={100} conComoSeSabe />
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
            <Vinculados evaluationId={e.evaluationId} area={area} />
          </li>
        ))}
      </ol>
    </Ventana>
  );
}

function Datos({ de, hasta, conComoSeSabe = false }: { de: Evaluacion; hasta: number; conComoSeSabe?: boolean }) {
  return (
    <dl className="be-evaluacion__datos">
      {de.assessment.entries.slice(0, hasta).map((x, i) => (
        <div key={`${x.concept}-${i}`}>
          <dt>{x.concept}</dt>
          <dd>
            {elValor(x)}
            {conComoSeSabe ? <small>{comoSeSabe(x)}</small> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
