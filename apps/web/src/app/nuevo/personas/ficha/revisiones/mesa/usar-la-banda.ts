'use client';

/**
 * Los datos de una banda, para dibujarla grande en la mesa o chica al lado de lo que se vio. Se lee una vez para todo el tiempo que se
 * mira, y lo que ya se leyó para la página alcanza: elegir otra ventana de semanas no pide nada.
 */
import { useMemo } from 'react';
import { useLoQueComio, useSuPeso } from '../../../../datos/revisiones';
import type { PorQueNo } from '../../../../datos/usar-estante';
import { laLinea, losEscalones, type EjercicioQueSeMira } from '../series';
import { useLaUltimaSerie } from '../usar-la-ultima-serie';
import type { LoLeido } from '../usar-lo-leido';
import { esDeComidas, esDelEjercicio, type Banda } from './bandas';
import type { DatosDeLaBanda } from './dibujos';

export type LecturaDeLaBanda =
  | { readonly tipo: 'espera' }
  | { readonly tipo: 'lista'; readonly datos: DatosDeLaBanda }
  | { readonly tipo: 'falla'; readonly motivo: PorQueNo; readonly reintentar: () => void }
  /** Es de un área que no se ve, o de un ejercicio que ya no se sabe cuál es. */
  | { readonly tipo: 'no-se-ve' };

export function useLaBanda({ quien, tramos, areas, verAntropometria }: LoLeido, banda: Banda | null, ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'unidad'> | null): LecturaDeLaBanda {
  const todo = tramos[0] ?? null;
  const metrica = banda && esDeComidas(banda) && areas.includes('nutricion') ? banda : null;
  const suya = banda && esDelEjercicio(banda) && ejercicio && areas.includes('entrenamiento') ? banda : null;
  const conPeso = banda === 'peso' && verAntropometria;
  const comidas = useLoQueComio(quien, metrica ? todo : null, metrica ?? 'ENERGY', 'si-falta');
  const peso = useSuPeso(quien, conPeso ? todo : null, 'si-falta');
  const series = useLaUltimaSerie(quien, suya ? todo : null, ejercicio, 'si-falta');
  const deLasComidas = useMemo<DatosDeLaBanda | null>(() => (metrica && comidas.lectura.tipo === 'lista' ? { tipo: 'comidas', metrica, puntos: comidas.lectura.valor.puntos, objetivo: losEscalones(comidas.lectura.valor.objetivo) } : null), [metrica, comidas.lectura]);
  const deLaLinea = useMemo<DatosDeLaBanda | null>(() => {
    if (conPeso) return peso.lectura.tipo === 'lista' ? { tipo: 'linea', puntos: laLinea(peso.lectura.valor.puntos), unidad: 'kg', cada: ['toma', 'tomas'], indicado: [] } : null;
    if (!suya || !series.serie) return null;
    return { tipo: 'linea', ...series.serie[suya], unidad: suya === 'carga' ? (ejercicio?.unidad ?? 'kg') : suya === 'repeticiones' ? 'rep.' : 'RIR', cada: ['sesión', 'sesiones'] };
  }, [conPeso, peso.lectura, suya, series.serie, ejercicio?.unidad]);
  const de = metrica ? comidas : conPeso ? peso : suya ? series : null;
  if (!de) return { tipo: 'no-se-ve' };
  if (de.lectura.tipo === 'falla') return { tipo: 'falla', motivo: de.lectura.motivo, reintentar: () => de.releer() };
  const datos = metrica ? deLasComidas : deLaLinea;
  return datos ? { tipo: 'lista', datos } : { tipo: 'espera' };
}
