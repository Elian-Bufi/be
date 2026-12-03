'use client';

/**
 * «Para la revisión» (DL-220, ampliada en DL-221): los gráficos del Resumen de un área que el profesional elige para su
 * próxima revisión, hasta tres, cada uno con su nota. Es un borrador **de la pestaña**: vive en memoria mientras se navega
 * por el área (de Resumen a Revisiones y de vuelta) y no se guarda en el navegador, porque la nota puede hablar de la
 * salud de la persona. Lo elegido es configuración (qué gráfico y qué período), nunca datos.
 *
 * - **Cada gráfico, con su período.** El período es el de la ficha en el momento de elegirlo (DL-220 guarda `period` por
 *   gráfico): si se eligió uno con 4 semanas y otro con 12, cada uno viaja con el suyo, y la nota habla del tramo que se
 *   miró.
 * - **Se vacía sola cuando ya no corresponde** (observación de la revisión de código sobre PR 367): al salir de la sesión de
 *   la pestaña, o al entrar otra cuenta (`al-salir-de-la-sesion.ts`), y cuando el acceso a esa persona, o a esa área, deja
 *   de estar disponible (`vaciarSegunElAcceso`). Así el formulario de otra cuenta nunca empieza con las notas de la
 *   anterior.
 *
 * «Usar en la revisión» abre el formulario de la revisión, que empieza con lo de la bandeja; al registrar la revisión, la
 * bandeja se vacía.
 */
import { MAXIMO_DE_GRAFICOS_ADJUNTOS, type GraficoAdjunto, type GraficoDeLaRevision } from '@be/domain';
import { useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../../lib/al-salir-de-la-sesion';

export type AreaDeLaBandeja = 'NUTRICION' | 'ENTRENAMIENTO';

export interface PeriodoDeLaBandeja {
  readonly start: string;
  readonly end: string;
}

export interface ElegidoDeLaBandeja {
  readonly chart: GraficoDeLaRevision;
  /** El período de la ficha cuando se eligió este gráfico: viaja con él a la revisión. */
  readonly period: PeriodoDeLaBandeja;
  readonly note: string;
}

export interface Bandeja {
  readonly elegidos: readonly ElegidoDeLaBandeja[];
}

const VACIA: Bandeja = { elegidos: [] };
const AREAS: readonly AreaDeLaBandeja[] = ['NUTRICION', 'ENTRENAMIENTO'];
const bandejas = new Map<string, Bandeja>();
const oyentes = new Set<() => void>();
const claveDe = (asesoradoId: string, area: AreaDeLaBandeja): string => `${asesoradoId}|${area}`;

function avisar(): void {
  for (const f of oyentes) f();
}

function escribir(asesoradoId: string, area: AreaDeLaBandeja, b: Bandeja): void {
  if (b.elegidos.length === 0) bandejas.delete(claveDe(asesoradoId, area));
  else bandejas.set(claveDe(asesoradoId, area), b);
  avisar();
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

/**
 * Suma o saca un gráfico. Al sumarlo, guarda el período con que se lo está mirando; los que ya estaban conservan el suyo.
 * Con tres elegidos, uno nuevo no entra (la pantalla lo dice).
 */
export function alternarEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, chart: GraficoDeLaRevision, periodo: PeriodoDeLaBandeja): void {
  const b = leerLaBandeja(asesoradoId, area);
  if (b.elegidos.some((e) => e.chart === chart)) return sacarDeLaBandeja(asesoradoId, area, chart);
  if (b.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS) return;
  escribir(asesoradoId, area, { elegidos: [...b.elegidos, { chart, period: { start: periodo.start, end: periodo.end }, note: '' }] });
}

/** Saca un gráfico de la bandeja, si estaba. */
export function sacarDeLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, chart: GraficoDeLaRevision): void {
  const b = leerLaBandeja(asesoradoId, area);
  if (!b.elegidos.some((e) => e.chart === chart)) return;
  escribir(asesoradoId, area, { elegidos: b.elegidos.filter((e) => e.chart !== chart) });
}

export function notaEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, chart: GraficoDeLaRevision, note: string): void {
  const b = leerLaBandeja(asesoradoId, area);
  escribir(asesoradoId, area, { elegidos: b.elegidos.map((e) => (e.chart === chart ? { ...e, note } : e)) });
}

export function vaciarLaBandeja(asesoradoId: string, area: AreaDeLaBandeja): void {
  if (!bandejas.has(claveDe(asesoradoId, area))) return;
  escribir(asesoradoId, area, VACIA);
}

/** Vacía las bandejas de todas las personas y de todas las áreas: al salir de la sesión o al entrar otra cuenta. */
export function vaciarTodasLasBandejas(): void {
  if (bandejas.size === 0) return;
  bandejas.clear();
  avisar();
}

/**
 * Lo que la API dijo del acceso a la persona (API-DSH-03): `'nada'` si la persona entera no está disponible (el 404 de
 * acceso), o lo que deja leer área por área. Lo que ya no se puede ver se vacía; una falla de red no dice nada y no toca
 * nada (quien llama no la pasa).
 */
export function vaciarSegunElAcceso(asesoradoId: string, acceso: 'nada' | { readonly nutrition: { readonly available: boolean }; readonly training: { readonly available: boolean } }): void {
  for (const area of AREAS) {
    const disponible = acceso !== 'nada' && (area === 'NUTRICION' ? acceso.nutrition.available : acceso.training.available);
    if (!disponible) vaciarLaBandeja(asesoradoId, area);
  }
}

/** Lo de la bandeja como gráficos adjuntos (DL-220), cada uno con su período, para empezar el formulario de la revisión. */
export function graficosDeLaBandeja(asesoradoId: string, area: AreaDeLaBandeja): GraficoAdjunto[] {
  return leerLaBandeja(asesoradoId, area).elegidos.map((e) => ({ chart: e.chart, period: { start: e.period.start, end: e.period.end }, note: e.note }));
}

alSalirDeLaSesion(vaciarTodasLasBandejas);
