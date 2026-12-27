'use client';

/** Abrir la ventana del objetivo desde la ficha, y qué se vuelve a leer cuando se guarda. */
import { useState, type ReactNode } from 'react';
import { useFicha } from '../../usar-ficha';
import type { ElPlan } from '../usar-lo-de-nutricion';
import { VentanaDelObjetivo } from './objetivo';

export function useFijarElObjetivo(plan: Pick<ElPlan, 'suObjetivo' | 'releerElObjetivo' | 'vigente'>): { readonly abrir: () => void; readonly ventana: ReactNode } {
  const ficha = useFicha();
  const [abierta, setAbierta] = useState(false);
  return {
    abrir: () => setAbierta(true),
    ventana: abierta ? (
      <VentanaDelObjetivo
        quien={ficha}
        vigente={plan.suObjetivo?.version ?? null}
        // Cancelar no cambió nada: releer sacaría de la pantalla lo que se estaba mirando.
        alCerrar={(puedeHaberQuedado) => {
          setAbierta(false);
          if (puedeHaberQuedado) plan.releerElObjetivo();
        }}
        alGuardar={() => {
          setAbierta(false);
          plan.releerElObjetivo();
          ficha.releer();
          ficha.avisar({ texto: plan.vigente ? 'El objetivo quedó guardado. El plan activo sigue igual: para usarlo, armá una versión nueva.' : 'El objetivo quedó guardado. Ya podés armar el plan.' });
        }}
      />
    ) : null,
  };
}
