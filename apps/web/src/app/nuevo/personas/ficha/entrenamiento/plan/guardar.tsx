'use client';

/**
 * Guardar su plan, o una de sus fases, como plantilla tuya. Lo que escribiste vos pasa solo si se marca: puede nombrar a la persona. Las
 * cargas, igual.
 */
import { planificacionParaLaPlantilla, type PlanConObjetivos } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useGuardarUnaNueva } from '../../../../datos/las-tuyas';
import { Campo, Casilla } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { LoQueEscribiste } from '../../../../piezas/lo-que-escribiste';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { estructuraDelPlan, loQuePasaSiempre, sinLosTextos, textosDelPlan } from '../../../../plantillas/desde-un-plan';
import { FALTA_EL_NOMBRE, TOPE_DEL_NOMBRE } from '../../../../plantillas/nombre';
import { useFicha } from '../../usar-ficha';
import { lasFases, soloLaFase } from './plan';

const TODO = 'todo';

export function VentanaDeGuardar({ plan, alQuedar, alCerrar }: { plan: PlanConObjetivos; alQuedar: (p: { readonly templateId: string; readonly name: string }) => void; alCerrar: () => void }) {
  const { token, sesionPerdida, hoy } = useFicha();
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState('');
  const [que, setQue] = useState(TODO);
  const [llevar, setLlevar] = useState<ReadonlySet<string> | null>(null);
  const [conCargas, setConCargas] = useState(false);
  const [falta, setFalta] = useState(false);
  const { guardando, error, guardar } = useGuardarUnaNueva(token, sesionPerdida, alQuedar);
  const loQueVa = useMemo(() => (que === TODO ? plan : soloLaFase(plan, Number(que))), [plan, que]);
  const textos = useMemo(() => textosDelPlan(loQueVa), [loQueVa]);
  const seLlevan = useMemo(() => llevar ?? new Set(textos.filter((t) => t.medida).map((t) => t.lugar)), [llevar, textos]);
  const fases = plan.blocks.length > 1 ? lasFases(plan, hoy) : [];

  const alGuardar = (e: FormEvent) => {
    e.preventDefault();
    const n = nombre.trim();
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    void guardar({ name: n, description: null, structure: sinLosTextos(estructuraDelPlan(loQueVa), seLlevan), planning: planificacionParaLaPlantilla(loQueVa.planning), copySuggestedLoads: conCargas, origin: { planVersionId: plan.planId } }, `«${n}» ya está entre las tuyas.`);
  };
  return (
    <Ventana
      titulo="Guardar como plantilla"
      bajada="Queda entre las tuyas, para usarla con otras personas. En su plan no cambia nada."
      enviando={guardando}
      sinGuardar={nombre.trim() !== '' || que !== TODO || llevar !== null || conCargas ? 'la plantilla nueva' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar la plantilla'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={alGuardar} noValidate>
        {fases.length > 0 ? (
          <div className="be-campo">
            <span aria-hidden="true">Qué se guarda</span>
            <Desplegable
              etiqueta="Qué se guarda"
              valor={que}
              opciones={[{ valor: TODO, texto: 'Todo el plan', detalle: `Sus ${fases.length} fases` }, ...fases.map((f) => ({ valor: String(f.posicion), texto: f.nombre, detalle: 'Solo esta fase' }))]}
              deshabilitado={guardando}
              alElegir={(v) => {
                setQue(v);
                // Lo marcado era de otra parte del plan.
                setLlevar(null);
              }}
            />
          </div>
        ) : null}
        <Campo
          etiqueta="Cómo se va a llamar"
          valor={nombre}
          maximo={TOPE_DEL_NOMBRE}
          referencia={campo}
          deshabilitado={guardando}
          error={falta && !nombre.trim() ? FALTA_EL_NOMBRE : null}
          ayuda={loQuePasaSiempre(loQueVa)}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
        />
        {textos.length > 0 ? <LoQueEscribiste textos={textos} seLlevan={seLlevan} alCambiar={setLlevar} deshabilitado={guardando} /> : null}
        <Casilla marcada={conCargas} alCambiar={setConCargas} deshabilitada={guardando} detalle="Los kilos de su plan, para tenerlos a mano. Sin marcar no se copian: las cargas son de cada persona.">
          Conservar las cargas como referencia
        </Casilla>
        {error ? <Falla texto={error} /> : null}
      </form>
    </Ventana>
  );
}
