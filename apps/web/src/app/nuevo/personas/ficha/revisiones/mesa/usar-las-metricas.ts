'use client';

/**
 * Las calorías y los tres macros de todo el tiempo que se mira, cada uno con su objetivo: para ponerlos en números y para leer un día. Es la
 * misma lectura que usan las bandas, así que elegir después los macros no pide nada.
 */
import { useMemo } from 'react';
import { useLoQueComio } from '../../../../datos/revisiones';
import { losEscalones } from '../series';
import type { LoLeido } from '../usar-lo-leido';

export function useLasMetricas({ quien, tramos }: LoLeido, haceFalta: boolean) {
  const entre = haceFalta ? (tramos[0] ?? null) : null;
  const kcal = useLoQueComio(quien, entre, 'ENERGY', 'si-falta');
  const proteinas = useLoQueComio(quien, entre, 'PROTEIN', 'si-falta');
  const carbohidratos = useLoQueComio(quien, entre, 'CARBOHYDRATE', 'si-falta');
  const grasas = useLoQueComio(quien, entre, 'FAT', 'si-falta');
  const [k, p, c, g] = [kcal.lectura, proteinas.lectura, carbohidratos.lectura, grasas.lectura];
  /** Las que ya llegaron, en su orden. */
  const series = useMemo(() => {
    const cada = [
      { metrica: 'ENERGY', lectura: k },
      { metrica: 'PROTEIN', lectura: p },
      { metrica: 'CARBOHYDRATE', lectura: c },
      { metrica: 'FAT', lectura: g },
    ] as const;
    return cada.flatMap(({ metrica, lectura }) => (lectura.tipo === 'lista' ? [{ metrica, puntos: lectura.valor.puntos, objetivo: losEscalones(lectura.valor.objetivo) }] : []));
  }, [k, p, c, g]);
  const fallaron = [kcal, proteinas, carbohidratos, grasas].filter((x) => x.lectura.tipo === 'falla');
  const primera = fallaron[0]?.lectura;
  return { series, falla: primera?.tipo === 'falla' ? { motivo: primera.motivo, reintentar: () => fallaron.forEach((x) => x.releer()) } : null };
}
