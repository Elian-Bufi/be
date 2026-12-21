'use client';

/**
 * «Para la revisión» (DL-220, ampliada en DL-221): los gráficos del Resumen de un área que el profesional elige para su
 * próxima revisión, cada uno con su nota. Desde el pedido del 2026-12-04 (a ratificar): **hasta ocho**, también los de
 * Analizar (los sugeridos del registro, los de un enfoque y los armados con «Armá tu gráfico»), y **en el orden que elige**
 * («Subir» y «Bajar»): el primero es el que la revisión muestra abierto. Es un borrador **de la pestaña**: vive en memoria mientras se navega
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
 * - **Cada elegido se reconoce por su clave** (`claveDelGraficoAdjunto`): el código de un gráfico del Resumen, o el de
 *   Analizar con lo que lo define (el gráfico, el ejercicio, la medida o las series y el modo). Uno de Analizar lleva
 *   además el título con que se lo vio (con su ejercicio), solo para decirlo en la bandeja: no viaja a la revisión.
 *
 * «Usar en la revisión» abre el formulario de la revisión, que empieza con lo de la bandeja; con el informe prendido, el
 * paso «Empezar» del armado lo pone arriba y tildado (`deLaBandeja`), y cada uno entra como hallazgo con su nota. Las
 * piezas del Resumen no entran en el informe (lleva gráficos de Analizar) y se dice. Al registrar la revisión, con informe
 * o sin él, la bandeja se vacía.
 */
import { claveDelGraficoAdjunto, MAXIMO_DE_GRAFICOS_ADJUNTOS, type GraficoAdjunto, type CapaQueNoSeDibuja, type GraficoAdjuntable, type GraficoDelEnfoque } from '@be/domain';
import { useSyncExternalStore } from 'react';
import { alSalirDeLaSesion } from '../../../../lib/al-salir-de-la-sesion';

export type AreaDeLaBandeja = 'NUTRICION' | 'ENTRENAMIENTO';

export interface PeriodoDeLaBandeja {
  readonly start: string;
  readonly end: string;
}

export interface ElegidoDeLaBandeja {
  readonly chart: GraficoAdjuntable;
  /** Solo los de Analizar (`chart: 'ANALYSIS'`): cuál es. */
  readonly graph?: GraficoDelEnfoque;
  /** Solo los de Analizar: el título con que se lo vio, para la bandeja. No viaja a la revisión. */
  readonly titulo?: string;
  /** Solo un armado de Analizar: las capas que se veían y la revisión no dibuja (viaja, y la revisión lo dice). */
  readonly omittedLayers?: readonly CapaQueNoSeDibuja[];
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

/** La clave de un elegido: la de su gráfico (`claveDelGraficoAdjunto`). */
export const claveDelElegido = (e: Pick<ElegidoDeLaBandeja, 'chart' | 'graph'>): string => claveDelGraficoAdjunto(e);

/** Lo que se suma: el código de un gráfico del Resumen, o uno de Analizar con lo que lo define y su título. */
export type GraficoParaLaBandeja = GraficoAdjuntable | { readonly chart: 'ANALYSIS'; readonly graph: GraficoDelEnfoque; readonly titulo: string; readonly omittedLayers?: readonly CapaQueNoSeDibuja[] };

/**
 * Suma o saca un gráfico. Al sumarlo, va al final y guarda el período con que se lo está mirando; los que ya estaban
 * conservan el suyo. Con `MAXIMO_DE_GRAFICOS_ADJUNTOS` elegidos, uno nuevo no entra (la pantalla lo dice).
 */
export function alternarEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, grafico: GraficoParaLaBandeja, periodo: PeriodoDeLaBandeja): void {
  const nuevo: ElegidoDeLaBandeja =
    typeof grafico === 'string'
      ? { chart: grafico, period: { start: periodo.start, end: periodo.end }, note: '' }
      : { chart: grafico.chart, graph: grafico.graph, titulo: grafico.titulo, ...(grafico.omittedLayers ? { omittedLayers: grafico.omittedLayers } : {}), period: { start: periodo.start, end: periodo.end }, note: '' };
  const clave = claveDelElegido(nuevo);
  const b = leerLaBandeja(asesoradoId, area);
  if (b.elegidos.some((e) => claveDelElegido(e) === clave)) return sacarDeLaBandeja(asesoradoId, area, clave);
  if (b.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS) return;
  escribir(asesoradoId, area, { elegidos: [...b.elegidos, nuevo] });
}

/** Si un gráfico (por su clave) ya está en la bandeja. */
export const estaEnLaBandeja = (b: Bandeja, clave: string): boolean => b.elegidos.some((e) => claveDelElegido(e) === clave);

/** Saca un gráfico de la bandeja (por su clave: la de un gráfico del Resumen es su código), si estaba. */
export function sacarDeLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, clave: string): void {
  const b = leerLaBandeja(asesoradoId, area);
  if (!estaEnLaBandeja(b, clave)) return;
  escribir(asesoradoId, area, { elegidos: b.elegidos.filter((e) => claveDelElegido(e) !== clave) });
}

export function notaEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, clave: string, note: string): void {
  const b = leerLaBandeja(asesoradoId, area);
  escribir(asesoradoId, area, { elegidos: b.elegidos.map((e) => (claveDelElegido(e) === clave ? { ...e, note } : e)) });
}

/**
 * Cambia un elemento de lugar con su vecino: `-1` lo sube, `+1` lo baja. En un borde no hace nada. Es puro: lo usan la
 * bandeja y el formulario de la revisión.
 */
export function moverEnLaLista<T>(lista: readonly T[], indice: number, paso: -1 | 1): T[] {
  const destino = indice + paso;
  if (indice < 0 || indice >= lista.length || destino < 0 || destino >= lista.length) return [...lista];
  const copia = [...lista];
  [copia[indice], copia[destino]] = [copia[destino]!, copia[indice]!];
  return copia;
}

/** «Subir» o «Bajar» un gráfico de la bandeja (por su clave). */
export function moverEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, clave: string, paso: -1 | 1): void {
  const b = leerLaBandeja(asesoradoId, area);
  const i = b.elegidos.findIndex((e) => claveDelElegido(e) === clave);
  if (i < 0) return;
  escribir(asesoradoId, area, { elegidos: moverEnLaLista(b.elegidos, i, paso) });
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

/**
 * Lo de la bandeja como gráficos adjuntos (DL-220), en su orden y cada uno con su período, para empezar el formulario de
 * la revisión. El título de uno de Analizar se queda en la bandeja: el contrato no lo lleva.
 */
export function graficosDeLaBandeja(asesoradoId: string, area: AreaDeLaBandeja): GraficoAdjunto[] {
  return leerLaBandeja(asesoradoId, area).elegidos.map((e) => ({ chart: e.chart, ...(e.graph ? { graph: e.graph } : {}), ...(e.omittedLayers ? { omittedLayers: [...e.omittedLayers] } : {}), period: { start: e.period.start, end: e.period.end }, note: e.note }));
}

/** El título con que se vio un gráfico de Analizar que está (o estuvo hasta registrar) en la bandeja, por su clave. */
export function tituloEnLaBandeja(asesoradoId: string, area: AreaDeLaBandeja, clave: string): string | null {
  return leerLaBandeja(asesoradoId, area).elegidos.find((e) => claveDelElegido(e) === clave)?.titulo ?? null;
}

alSalirDeLaSesion(vaciarTodasLasBandejas);
