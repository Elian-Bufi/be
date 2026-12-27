'use client';

/** Dos versiones del plan de entrenamiento, una al lado de la otra: qué cambió, sin juzgarlo, y qué trabaja una semana de cada una. */
import type { VersionDelHistorial } from '@be/domain';
import { useMemo } from 'react';
import { COPY_COMPARAR_CON_LA_ANTERIOR as C } from '../../../../../pro/advisees/comparar-con-la-anterior';
import { useLoIndicado } from '../../../../datos/entrenamiento';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { DosLecturas } from '../../../../plantillas/lado-a-lado';
import { leerPlan, semanaDeHoy } from '../../../../plantillas/lectura';
import { contados, loQueCambio } from '../../revisiones/que-cambio';
import { useFicha } from '../../usar-ficha';
import { Cambios, VentanaDeDosVersiones, type UnaParaComparar } from '../../versiones/piezas';

export function VentanaDeComparar({ historial, alCerrar }: { historial: readonly VersionDelHistorial[]; alCerrar: () => void }) {
  return (
    <VentanaDeDosVersiones historial={historial} alCerrar={alCerrar}>
      {(vieja, nueva) => <LasDosVersiones key={`${vieja.planId}-${nueva.planId}`} vieja={vieja} nueva={nueva} />}
    </VentanaDeDosVersiones>
  );
}

function LasDosVersiones({ vieja, nueva }: { vieja: UnaParaComparar; nueva: UnaParaComparar }) {
  const ficha = useFicha();
  const { token, sesionPerdida, hoy } = ficha;
  const { lectura, releer } = useLoIndicado(ficha, useMemo(() => [vieja.planId, nueva.planId], [vieja.planId, nueva.planId]));
  const [antes, despues] = [vieja, nueva].map((x) => (lectura.tipo === 'lista' ? (lectura.valor.get(x.planId) ?? null) : null));
  const las = useMemo(() => {
    if (!antes || !despues) return null;
    const una = (plan: typeof antes) => {
      const leida = leerPlan(plan);
      return { leida, primera: semanaDeHoy(plan, leida, hoy) };
    };
    return { a: una(antes), b: una(despues), cambios: loQueCambio({ area: 'entrenamiento', antes, despues }) };
  }, [antes, despues, hoy]);
  const a = useMemo(() => las && { nombre: `Versión ${vieja.numero}`, ...las.a }, [las, vieja.numero]);
  const b = useMemo(() => las && { nombre: `Versión ${nueva.numero}`, ...las.b }, [las, nueva.numero]);
  if (lectura.tipo === 'falla' || (lectura.tipo === 'lista' && !las)) return <Falla texto={textoDelPorQue(lectura.tipo === 'falla' ? lectura.motivo : 'OTRO', 'una de las dos versiones')} reintentar={() => releer(true)} />;
  if (!las || !a || !b) return <span className="be-espera be-plan__leyendo" role="status" aria-label="Leyendo las dos versiones" />;
  const { lista } = las.cambios;
  return (
    <>
      <section className="be-plan__cambios" aria-labelledby="plan-que-cambio">
        <h3 id="plan-que-cambio">{lista.length === 0 ? C.planSinCambios : `De la ${vieja.numero} a la ${nueva.numero}: ${contados(las.cambios)}`}</h3>
        <p className="be-nota">{antes!.objectiveVersionId === despues!.objectiveVersionId ? C.mismoObjetivo : 'Cambió el objetivo.'}</p>
        {lista.length > 0 ? <Cambios lista={lista} /> : null}
      </section>
      <DosLecturas token={token} sesionPerdida={sesionPerdida} a={a} b={b} />
    </>
  );
}
