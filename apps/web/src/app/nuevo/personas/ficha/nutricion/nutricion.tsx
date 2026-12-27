'use client';

/**
 * Nutrición, adentro de la ficha: cómo viene, el plan y lo que registró. Lee una vez y elige qué se mira (`?vista=`); un día abierto
 * (`&dia=`) va en un cajón encima de cualquiera de las vistas.
 */
import { useEffect, useState } from 'react';
import { esFechaCivil } from '../../../../../lib/fecha-en-palabras';
import { elPrimerDia } from '../general/mirada';
import { EnLaAnterior } from '../en-la-anterior';
import { useFicha } from '../usar-ficha';
import { ComoViene, type LoArmado } from './como-viene';
import { ElDiaAbierto } from './el-dia-abierto';
import { Registros } from './registros-vista';
import { useElPlan, useMirando } from './usar-lo-de-nutricion';

export function Nutricion() {
  const { hoy, avisarSinAcceso } = useFicha();
  const mira = useMirando();
  const plan = useElPlan();
  const armado = useState<LoArmado>({});
  // Se dejó de poder ver mientras se miraba: el marco vuelve a preguntar qué se comparte.
  const noEsta = plan.motivo === 'NO_ESTA' || plan.sinObjetivo === 'NO_ESTA';
  useEffect(() => {
    if (noEsta) avisarSinAcceso();
  }, [noEsta, avisarSinAcceso]);
  const { vista } = mira.filtros;
  const pedido = mira.abierto;
  const dia = pedido && esFechaCivil(pedido) && pedido <= hoy && pedido >= elPrimerDia(hoy) ? pedido : null;
  return (
    <div className="be-general be-nutri">
      {vista === 'plan' ? <EnLaAnterior area="nutricion" /> : vista === 'registros' ? <Registros mira={mira} plan={plan} /> : <ComoViene mira={mira} plan={plan} armado={armado} />}
      {dia ? <ElDiaAbierto dia={dia} plan={plan} alIr={(otro) => mira.abrir(otro)} alCerrar={mira.cerrar} /> : null}
    </div>
  );
}
