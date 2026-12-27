'use client';

/**
 * Lo que leen las vistas de Nutrición: el plan de hoy con las fotos de sus recetas, el objetivo, y lo que registró en unas fechas al
 * lado de las comidas del plan de cada día. Se lee una vez (`nutricion.tsx`) y se pasa de vista en vista.
 */
import type { EstimacionDeLasOpcionesResponse } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { useFotosDeLasRecetasDelPlan, type RecetaDelPlanActivo } from '../../../../pro/advisees/nutrition/fotos-del-plan-activo';
import { useObjetivoDeComidas, usePlanDeComidasDeHoy, type ObjetivoDeComidas, type PlanConLoQueAporta, type ResumenDeVersionDelPlan } from '../../../datos/comidas';
import { useLosPlanesDeComidas } from '../../../datos/revisiones';
import { tramosDe, useElContraste, useSusComidas } from '../../../datos/seguimiento';
import type { PorQueNo } from '../../../datos/usar-estante';
import type { FotoDelPlato } from '../../../piezas/foto';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { leerPlanDeComidas, type ComidasLeidas, type OpcionLeida } from '../../../plantillas/comidas/lectura';
import type { Rango } from '../general/mirada';
import { comoLlego, type ComoLlego } from '../general/usar-datos';
import { useFicha } from '../usar-ficha';
import { hrefDeMirando, leerMirando, type Mirando } from './mirando';
import { deTodosLosDias, losDias, planesConDiasSinSaber, type Contexto } from './registros';
import type { PorDia } from './un-dia';

const EN_LA_DIRECCION: EnLaDireccion<Mirando> = { parametro: 'dia', leer: leerMirando, href: hrefDeMirando };
export const useMirando = () => useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
export type QueSeMiraAca = ReturnType<typeof useMirando>;

export interface ElPlan {
  readonly tipo: 'cargando' | 'falla' | 'lista';
  readonly motivo: PorQueNo | null;
  /** `null`: no tiene un plan activo, o todavía no llegó. */
  readonly leido: ComidasLeidas | null;
  /** Lo mismo, como lo da la API. */
  readonly vigente: PlanConLoQueAporta | null;
  readonly versiones: readonly ResumenDeVersionDelPlan[];
  /** `null`: no tiene, todavía no llegó, o no se pudo leer (`sinObjetivo`). */
  readonly objetivo: PorDia | null;
  /** El objetivo entero. `null`: no tiene. `undefined`: no se sabe todavía. */
  readonly suObjetivo: ObjetivoDeComidas | null | undefined;
  readonly sinObjetivo: PorQueNo | null;
  readonly fotoDe: (o: Pick<OpcionLeida, 'receta'>) => FotoDelPlato | null;
  /** La opción del plan de hoy que se llama así, en esa comida: de ahí salen su foto y su dibujo. */
  readonly laQueSeLlama: (comida: string | null, nombre: string) => OpcionLeida | null;
  readonly releer: () => void;
  readonly releerElObjetivo: () => void;
}

const SIN_VERSIONES: readonly ResumenDeVersionDelPlan[] = [];

export function useElPlan(): ElPlan {
  const { token, id, sesionPerdida } = useFicha();
  const { lectura, releer } = usePlanDeComidasDeHoy(token, id, sesionPerdida);
  const objetivo = useObjetivoDeComidas(token, id, sesionPerdida);
  const vigente = lectura.tipo === 'lista' ? lectura.valor.vigente : null;
  const leido = useMemo(() => (vigente ? leerPlanDeComidas(vigente.plan, vigente.estimacion satisfies EstimacionDeLasOpcionesResponse['data']) : null), [vigente]);
  const opciones = useMemo(() => leido?.dias.flatMap((d) => d.comidas.flatMap((c) => c.opciones.map((o) => ({ comida: c.nombre, o })))) ?? [], [leido]);
  const recetas = useMemo(() => {
    const todas = new Map<string, RecetaDelPlanActivo>();
    for (const { o } of opciones) if (o.receta) todas.set(o.receta.recipeId, o.receta);
    return [...todas.values()];
  }, [opciones]);
  const imagenDe = useFotosDeLasRecetasDelPlan(token, sesionPerdida, recetas);
  const { lectura: loDelObjetivo, releer: releerElObjetivo } = objetivo;
  return {
    tipo: lectura.tipo,
    motivo: lectura.tipo === 'falla' ? lectura.motivo : null,
    leido,
    vigente,
    versiones: lectura.tipo === 'lista' ? lectura.valor.versiones : SIN_VERSIONES,
    suObjetivo: loDelObjetivo.tipo === 'lista' ? loDelObjetivo.valor : undefined,
    objetivo: loDelObjetivo.tipo === 'lista' ? (loDelObjetivo.valor?.porDia ?? null) : null,
    sinObjetivo: loDelObjetivo.tipo === 'falla' ? loDelObjetivo.motivo : null,
    fotoDe: (o) => {
      const foto = o.receta ? imagenDe(o.receta.recipeId) : null;
      return foto && { ...foto, token, sesionPerdida };
    },
    laQueSeLlama: useCallback((comida, nombre) => (opciones.find((x) => x.comida === comida && x.o.nombre === nombre) ?? opciones.find((x) => x.o.nombre === nombre))?.o ?? null, [opciones]),
    releer: () => releer(true),
    releerElObjetivo: () => releerElObjetivo(true),
  };
}

export interface LoRegistrado {
  readonly dias: ReturnType<typeof losDias>;
  readonly contextos: readonly Contexto[];
  readonly como: ComoLlego;
  /** Llegó qué fue cada comida: sin eso no se sabe qué opción eligió ni si cambió las cantidades. */
  readonly conLoQueFue: boolean;
  /** Cómo llegó qué fue cada comida. */
  readonly comoFue: ComoLlego;
  /** Se estimó una comida de esas fechas. */
  readonly releer: () => void;
}

/** Lo que registró en esas fechas. Se lee por trimestres, y cambiar las fechas reusa lo leído. */
export function useLoRegistrado({ desde, hasta }: Rango): LoRegistrado {
  const ficha = useFicha();
  const { hoy, vuelta } = ficha;
  const tramos = useMemo(() => tramosDe({ desde, hasta }, hoy), [desde, hasta, hoy]);
  const contraste = useElContraste(ficha, tramos, vuelta);
  const comidas = useSusComidas(ficha, tramos, vuelta);
  const contextos = useMemo(() => contraste.tramos.map((t) => t.valor), [contraste.tramos]);
  // De un plan de varios días, qué comidas van en todos. Si no se puede leer, esos días quedan sin contar, y se dice.
  const { lectura: planes } = useLosPlanesDeComidas(ficha, useMemo(() => planesConDiasSinSaber(contextos), [contextos]));
  const porPlan = useMemo(() => (planes.tipo === 'lista' ? new Map([...planes.valor].map(([id, plan]) => [id, deTodosLosDias(plan)])) : undefined), [planes]);
  const dias = useMemo(
    () =>
      losDias(
        contraste.tramos.map((t) => ({ contexto: t.valor, entradas: comidas.tramos.find((c) => c.tramo.desde === t.tramo.desde)?.valor.entradas ?? null })),
        { desde, hasta },
        porPlan,
      ),
    [contraste.tramos, comidas.tramos, desde, hasta, porPlan],
  );
  return {
    dias,
    contextos,
    como: comoLlego(contraste),
    conLoQueFue: comidas.tramos.length === tramos.length && comidas.tramos.every((t) => t.valor.completas),
    comoFue: comoLlego(comidas),
    releer: contraste.releer,
  };
}
