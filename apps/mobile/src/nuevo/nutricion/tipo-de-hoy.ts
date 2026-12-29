/**
 * El tipo de día de hoy se elige una vez y vale hasta que termina el día (OK de Elián del 2026-12-29). Antes, al abrir la app
 * de nuevo se volvía a preguntar aunque ya hubiera comidas anotadas, y era fácil elegir otro sin darse cuenta.
 *
 * BE sigue sin elegirlo por la persona (DL-049): repite lo que ella eligió hoy en este aparato o, si no hay nada, lee el de lo
 * que ya anotó hoy. Al cambiar el día se vuelve a preguntar. Si pide cambiarlo, se le muestran las opciones y no se repite nada.
 *
 * Puro: sin React ni el teléfono. Lo prueba `tipo-de-hoy.test.ts`.
 */
import type { RegistroDeComida } from '@be/domain';
import { tipoDeDiaDeLosRegistros } from './un-dia';

export interface TipoRecordado {
  /** El día civil para el que se eligió. */
  readonly fecha: string;
  readonly tipo: string;
}

export interface LoRecordado {
  /** Ya se leyó lo guardado en el aparato. */
  readonly leido: boolean;
  readonly guardado: TipoRecordado | null;
  /** La persona pidió elegir otro: hasta que elija, no se repite el anterior. */
  readonly cambiando: boolean;
}

export type PasoDelTipo = { readonly que: 'nada' } | { readonly que: 'esperar' } | { readonly que: 'elegir'; readonly tipo: string } | { readonly que: 'olvidar' };

export interface HoyConTipos {
  readonly date: string;
  readonly dayTypes: readonly { readonly dayTypeId: string }[];
  readonly selectedDayTypeId: string | null;
  readonly records: readonly Pick<RegistroDeComida, 'dayTypeId' | 'annulment'>[];
}

export function pasoDelTipo(hoy: HoyConTipos | null, { leido, guardado, cambiando }: LoRecordado): PasoDelTipo {
  if (!hoy || hoy.dayTypes.length < 2) return { que: 'nada' };
  if (hoy.selectedDayTypeId !== null) return guardado !== null && guardado.fecha < hoy.date && guardado.tipo === hoy.selectedDayTypeId ? { que: 'olvidar' } : { que: 'nada' };
  if (cambiando) return { que: 'nada' };
  if (!leido) return { que: 'esperar' };
  const tipos = hoy.dayTypes.map((d) => d.dayTypeId);
  const elegido = guardado?.fecha === hoy.date && tipos.includes(guardado.tipo) ? guardado.tipo : tipoDeDiaDeLosRegistros(hoy.records, tipos);
  return elegido === null ? { que: 'nada' } : { que: 'elegir', tipo: elegido };
}

/** Lo guardado en el aparato, o `null` si no hay nada o no se entiende. */
export function leerElTipoGuardado(texto: string | null): TipoRecordado | null {
  try {
    const { fecha, tipo } = JSON.parse(texto ?? 'null') as { readonly fecha?: unknown; readonly tipo?: unknown };
    return typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && typeof tipo === 'string' && tipo !== '' ? { fecha, tipo } : null;
  } catch {
    return null;
  }
}
