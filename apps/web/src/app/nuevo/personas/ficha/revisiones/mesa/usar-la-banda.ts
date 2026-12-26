'use client';

/**
 * Los datos de una banda, para dibujarla grande en la mesa o chica al lado de lo que se vio. Se lee una vez para todo el tiempo que se
 * mira, y lo que ya se leyó para la página alcanza: elegir otra ventana de semanas no pide nada.
 */
import { useMemo } from 'react';
import { useLoQueComio, useSuCarga, useSuPeso } from '../../../../datos/revisiones';
import type { PorQueNo } from '../../../../datos/usar-estante';
import { laLinea, losEscalones, type EjercicioQueSeMira } from '../series';
import type { LoLeido } from '../usar-lo-leido';
import { esDeComidas, esDelEjercicio, type Banda, type BandaDelEjercicio } from './bandas';
import type { DatosDeLaBanda, Franja } from './dibujos';

const QUE_PIDE: Readonly<Record<BandaDelEjercicio, 'LOAD' | 'REPETITIONS' | 'RIR'>> = { carga: 'LOAD', repeticiones: 'REPETITIONS', rir: 'RIR' };
const SIN_INDICAR: readonly Franja[] = [];

export type LecturaDeLaBanda =
  | { readonly tipo: 'espera' }
  | { readonly tipo: 'lista'; readonly datos: DatosDeLaBanda }
  | { readonly tipo: 'falla'; readonly motivo: PorQueNo; readonly reintentar: () => void }
  /** Es de un área que no se ve, o de un ejercicio que ya no se sabe cuál es. */
  | { readonly tipo: 'no-se-ve' };

export function useLaBanda({ quien, tramos, areas, verAntropometria }: LoLeido, banda: Banda | null, ejercicio: Pick<EjercicioQueSeMira, 'clave' | 'unidad'> | null, indicado: readonly Franja[] = SIN_INDICAR): LecturaDeLaBanda {
  const todo = tramos[0] ?? null;
  const metrica = banda && esDeComidas(banda) && areas.includes('nutricion') ? banda : null;
  const suya = banda && esDelEjercicio(banda) && ejercicio && areas.includes('entrenamiento') ? banda : null;
  const conPeso = banda === 'peso' && verAntropometria;
  const comidas = useLoQueComio(quien, metrica ? todo : null, metrica ?? 'ENERGY', 'si-falta');
  const peso = useSuPeso(quien, conPeso ? todo : null, 'si-falta');
  const carga = useSuCarga(quien, suya ? todo : null, ejercicio?.clave ?? null, ejercicio?.unidad ?? 'kg', 'si-falta', suya ? QUE_PIDE[suya] : 'LOAD');
  const unidad = suya === 'carga' ? (ejercicio?.unidad ?? 'kg') : suya === 'repeticiones' ? 'rep.' : suya === 'rir' ? 'RIR' : 'kg';
  const deLasComidas = useMemo<DatosDeLaBanda | null>(() => (metrica && comidas.lectura.tipo === 'lista' ? { tipo: 'comidas', metrica, puntos: comidas.lectura.valor.puntos, objetivo: losEscalones(comidas.lectura.valor.objetivo) } : null), [metrica, comidas.lectura]);
  const serie = conPeso ? peso : suya ? carga : null;
  const deLaLinea = useMemo<DatosDeLaBanda | null>(
    () => (serie?.lectura.tipo === 'lista' ? { tipo: 'linea', puntos: laLinea(serie.lectura.valor.puntos), unidad, cada: conPeso ? ['toma', 'tomas'] : ['sesión', 'sesiones'], indicado } : null),
    [serie?.lectura, unidad, conPeso, indicado],
  );
  const de = metrica ? comidas : serie;
  if (!de) return { tipo: 'no-se-ve' };
  if (de.lectura.tipo === 'falla') return { tipo: 'falla', motivo: de.lectura.motivo, reintentar: () => de.releer() };
  const datos = metrica ? deLasComidas : deLaLinea;
  return datos ? { tipo: 'lista', datos } : { tipo: 'espera' };
}
