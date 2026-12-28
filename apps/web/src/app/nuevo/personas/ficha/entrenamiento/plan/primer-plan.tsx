'use client';

/** El primer plan de entrenamiento, en sus tres pasos: evaluación, objetivo y plan. El que toca es el único con el botón lleno. */
import { fechaCivil } from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { laUltima } from '../../nutricion/evaluacion/anotar';
import { useFicha } from '../../usar-ficha';
import { UnPaso } from '../../versiones/piezas';
import type { AntesDelPlan } from './antes-del-plan';
import type { ElPlan } from './usar-el-plan';

export function ElPrimerPlan({ plan, antes, creando, alArmar, alUsarPlantilla }: { plan: ElPlan; antes: AntesDelPlan; creando: boolean; alArmar: () => void; alUsarPlantilla: () => void }) {
  const { nombre, hoy, zona } = useFicha();
  const { lectura, releer } = antes.evaluaciones;
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'sus evaluaciones')} reintentar={() => releer(true)} />;
  if (lectura.tipo === 'cargando' || plan.objetivo === undefined) return <span className="be-espera be-plan__leyendo" role="status" aria-label="Leyendo por dónde va" />;
  const evaluacion = laUltima(lectura.valor);
  const toca = !evaluacion ? 1 : !plan.objetivo ? 2 : 3;
  return (
    <ol className="be-plan__pasos" data-tono="entrenamiento">
      <UnPaso numero={1} toca={toca} titulo="La evaluación" dice={evaluacion ? `Del ${diaDelAnioEnCurso(fechaCivil(evaluacion.occurredAt, zona), hoy)}` : 'De dónde parte: qué quiere lograr, cuántos días tiene, dónde entrena y qué le molesta.'}>
        <button type="button" className="be-boton" aria-haspopup="dialog" onClick={antes.evaluar}>
          Registrar la evaluación
        </button>
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={antes.hacerLaPrimera}>
          {antes.primeraEmpezada ? 'Seguir con la primera sesión' : 'Hacer la primera sesión'}
        </button>
      </UnPaso>
      <UnPaso numero={2} toca={toca} titulo="Su objetivo" dice={plan.objetivo ? plan.objetivo.enunciado : 'Para qué entrena, en una frase, y por qué.'}>
        <button type="button" className="be-boton" aria-haspopup="dialog" onClick={antes.fijarElObjetivo}>
          Definir su objetivo
        </button>
      </UnPaso>
      <UnPaso numero={3} toca={toca} titulo="El plan" dice={`Las sesiones y sus ejercicios. ${nombre} no ve nada hasta que lo actives.`}>
        <button type="button" className="be-boton" {...siNoEspera(creando, alArmar)}>
          {creando ? 'Creando…' : 'Armar el plan'}
        </button>
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alUsarPlantilla}>
          Desde una plantilla
        </button>
      </UnPaso>
    </ol>
  );
}
