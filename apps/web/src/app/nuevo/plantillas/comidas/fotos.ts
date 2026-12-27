'use client';

/** Las fotos de los platos de uno o más días: las de las recetas que citan sus opciones. Un plato sin receta, o sin foto, queda con sus dibujos. */
import { useMemo } from 'react';
import { useFotosDeLasRecetasDelPlan } from '../../../pro/advisees/nutrition/fotos-del-plan-activo';
import type { SesionPerdida } from '../../datos/usar-estante';
import type { FotoDelPlato } from '../../piezas/foto';
import { recetasDeLosDias, type DiaLeido, type OpcionLeida } from './lectura';

export function useFotosDeLosPlatos(token: string, sesionPerdida: SesionPerdida, dias: readonly DiaLeido[]): (o: Pick<OpcionLeida, 'receta'>) => FotoDelPlato | null {
  const fotoDe = useFotosDeLasRecetasDelPlan(
    token,
    sesionPerdida,
    useMemo(() => recetasDeLosDias(dias), [dias]),
  );
  return (o) => {
    const foto = o.receta ? fotoDe(o.receta.recipeId) : null;
    return foto && { ...foto, token, sesionPerdida };
  };
}
