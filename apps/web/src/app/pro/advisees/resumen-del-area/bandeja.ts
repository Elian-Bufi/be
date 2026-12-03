'use client';

/**
 * «Para la revisión» (DL-220, ampliada en DL-221): los gráficos del Resumen de un área que el profesional elige para su
 * próxima revisión, hasta tres, cada uno con su nota. Es un borrador **de la pestaña**: vive en memoria mientras se navega
 * por el área (de Resumen a Revisiones y de vuelta) y no se guarda en el navegador, porque la nota puede hablar de la
 * salud de la persona. Lo elegido es configuración (qué gráfico y qué período), nunca datos.
 *
 * «Usar en la revisión» abre el formulario de la revisión, que empieza con lo de la bandeja; al registrar la revisión, la
 * bandeja se vacía.
 */
import { MAXIMO_DE_GRAFICOS_ADJUNTOS, type GraficoAdjunto, type GraficoDeLaRevision } from '@be/domain';
import { useSyncExternalStore } from 'react';

export type AreaDeLaBandeja = 'NUTRICION' | 'ENTRENAMIENTO';

export interface ElegidoDeLaBandeja {
  readonly chart: GraficoDeLaRevision;
  readonly note: string;
}

export interface Bandeja {
  readonly elegidos: readonly ElegidoDeLaBandeja[];
  /** El período de los gráficos cuando se eligieron (el de la ficha): viaja con ellos a la revisión. */
  readonly periodo: { readonly start: string; readonly end: string } | null;
}

const VACIA: Bandeja = { elegidos: [], periodo: null };
const bandejas = new Map<string, Bandeja>();
const oyentes = new Set<() => void>();
const claveDe = (asesoradoId: string, area: AreaDeLaBandeja): string => `${asesoradoId}|${area}`;

function escribir(asesoradoId: string, area: AreaDeLaBandeja, b: Bandeja): void {
  bandejas.set(claveDe(asesoradoId, area), b);
  for (const f of oyentes) f();
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

export const leerLaBandeja = (asesoradoId: string, area: AreaDeLaBandeja): Bandeja => bandejas.get(claveDe(asesoradoId, area)) ?? VACIA;

export function useBandeja(asesoradoId: string, area: AreaDeLaBandeja): Bandeja {
  return useSyncExternalStore(
    suscribir,
    () => leerLaBandeja(asesoradoId, area),
    () => VACIA,
  );
}

/** Suma o saca un gráfico. Con tres elegidos, uno nuevo no entra (la pantalla lo dice). */
export function alternarEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, chart: GraficoDeLaRevision, periodo: { readonly start: string; readonly end: string }): void {
  const b = leerLaBandeja(asesoradoId, area);
  if (b.elegidos.some((e) => e.chart === chart)) return escribir(asesoradoId, area, { ...b, elegidos: b.elegidos.filter((e) => e.chart !== chart) });
  if (b.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS) return;
  escribir(asesoradoId, area, { elegidos: [...b.elegidos, { chart, note: '' }], periodo });
}

export function notaEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, chart: GraficoDeLaRevision, note: string): void {
  const b = leerLaBandeja(asesoradoId, area);
  escribir(asesoradoId, area, { ...b, elegidos: b.elegidos.map((e) => (e.chart === chart ? { ...e, note } : e)) });
}

export function vaciarLaBandeja(asesoradoId: string, area: AreaDeLaBandeja): void {
  escribir(asesoradoId, area, VACIA);
}

/** Lo de la bandeja como gráficos adjuntos (DL-220), para empezar el formulario de la revisión. Vacía si no hay nada. */
export function graficosDeLaBandeja(asesoradoId: string, area: AreaDeLaBandeja): GraficoAdjunto[] {
  const b = leerLaBandeja(asesoradoId, area);
  if (!b.periodo) return [];
  const periodo = b.periodo;
  return b.elegidos.map((e) => ({ chart: e.chart, period: { start: periodo.start, end: periodo.end }, note: e.note }));
}
