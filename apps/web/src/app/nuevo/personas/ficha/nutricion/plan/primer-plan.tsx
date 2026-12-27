'use client';

/**
 * El primer plan de una persona, en sus tres pasos: evaluación, objetivo y plan. Cada uno parte del anterior y se hace acá mismo; el que
 * toca es el único con el botón lleno. Los pasos hechos dicen cuándo, y se pueden rehacer desde Cómo viene.
 */
import { fechaCivil } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Icono } from '../../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { useEvaluacionesDeNutricion } from '../../../../datos/objetivo-de-comidas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { useFicha } from '../../usar-ficha';
import { laUltima, SIN_VINCULAR } from '../evaluacion/anotar';
import { VentanaDeLaEvaluacion } from '../evaluacion/evaluacion';
import { VentanaDeSusEvaluaciones } from '../evaluacion/su-evaluacion';
import { loQueIndica } from '../objetivo/escribir';
import { useFijarElObjetivo } from '../objetivo/fijarlo';
import type { ElPlan } from '../usar-lo-de-nutricion';
import { VentanaDeLoQueCome } from './lo-que-come';

export function ElPrimerPlan({ plan, creando, alArmar, alUsarPlantilla }: { plan: ElPlan; creando: boolean; alArmar: () => void; alUsarPlantilla: () => void }) {
  const ficha = useFicha();
  const { nombre, hoy, zona, avisar } = ficha;
  const { lectura, releer } = useEvaluacionesDeNutricion(ficha);
  const fijar = useFijarElObjetivo(plan);
  const [ventana, setVentana] = useState<'evaluar' | 'evaluaciones' | 'come' | null>(null);
  const evaluacion = lectura.tipo === 'lista' ? laUltima(lectura.valor) : null;
  const objetivo = plan.suObjetivo?.version ?? null;
  const cerrar = () => {
    setVentana(null);
    releer(true);
  };
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'sus evaluaciones')} reintentar={() => releer(true)} />;
  if (lectura.tipo === 'cargando' || plan.suObjetivo === undefined) return <span className="be-espera be-plan__leyendo" role="status" aria-label="Leyendo por dónde va" />;
  const toca = !evaluacion ? 1 : !objetivo ? 2 : 3;
  return (
    <>
      <ol className="be-plan__pasos">
        <UnPaso numero={1} toca={toca} titulo="La evaluación" dice={evaluacion ? `Del ${diaDelAnioEnCurso(fechaCivil(evaluacion.occurredAt, zona), hoy)}` : 'De dónde parte: sus medidas, cómo vive y lo que contó.'}>
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setVentana('evaluar')}>
            Registrar la evaluación
          </button>
        </UnPaso>
        <UnPaso numero={2} toca={toca} titulo="Su objetivo" dice={objetivo ? `${loQueIndica(objetivo).kcal}, ${loQueIndica(objetivo).macros}` : 'Las calorías y los macros de un día. Se pueden calcular con lo que ya se midió.'}>
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={fijar.abrir}>
            Definir su objetivo
          </button>
        </UnPaso>
        <UnPaso numero={3} toca={toca} titulo="El plan" dice={`Las comidas y sus opciones. ${nombre} no ve nada hasta que lo actives.`}>
          <button type="button" className="be-boton" {...siNoEspera(creando, alArmar)}>
            {creando ? 'Creando…' : 'Armar el plan'}
          </button>
          <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alUsarPlantilla}>
            Desde una plantilla
          </button>
        </UnPaso>
      </ol>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setVentana('come')}>
        Ver lo que come hoy
      </button>
      {fijar.ventana}
      {ventana === 'come' ? <VentanaDeLoQueCome alCerrar={() => setVentana(null)} /> : null}
      {ventana === 'evaluaciones' ? <VentanaDeSusEvaluaciones alCerrar={() => setVentana(null)} /> : null}
      {ventana === 'evaluar' ? (
        <VentanaDeLaEvaluacion
          quien={ficha}
          alCerrar={cerrar}
          alGuardar={({ sinVincular }) => {
            cerrar();
            avisar(sinVincular ? { texto: SIN_VINCULAR, accion: { texto: 'Vincularlos', alTocar: () => setVentana('evaluaciones') } } : { texto: 'La evaluación quedó registrada. Sigue su objetivo.' });
          }}
        />
      ) : null}
    </>
  );
}

function UnPaso({ numero, toca, titulo, dice, children }: { numero: number; toca: number; titulo: string; dice: string; children: ReactNode }) {
  const como = numero < toca ? 'hecho' : numero === toca ? 'toca' : 'despues';
  return (
    <li data-como={como} aria-current={como === 'toca' ? 'step' : undefined}>
      <i aria-hidden="true">{como === 'hecho' ? <Icono nombre="tilde" tamano={15} /> : numero}</i>
      <div>
        <h3>
          {titulo}
          {como === 'hecho' ? <span className="visualmente-oculto">, hecho</span> : null}
        </h3>
        <p>{dice}</p>
        {como === 'toca' ? <div className="be-plan__empezar">{children}</div> : null}
      </div>
    </li>
  );
}
