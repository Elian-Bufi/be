'use client';

/**
 * De quién es la ficha que se mira y qué se puede ver de esa persona. Lo lee el marco (`marco-de-la-ficha.tsx`), una sola vez para
 * todas las pestañas, y cada una lo toma de acá. Una pestaña se dibuja recién cuando esto está leído.
 */
import type { Vinculo } from '@be/domain';
import { createContext, useContext } from 'react';
import type { TableroDeUnaPersona } from '../../datos/personas';
import type { SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import type { Area, Persona } from '../lectura';
import type { QueConElVinculo } from './cabeza/permisos';
import type { QueAbrir } from './cabeza/que-abrir';

/** `en-duda`: se cortó, y no se sabe si quedó. */
export type AlCambiarElVinculo = (cual: { readonly area: Area; readonly vinculoId: string }, que: QueConElVinculo, como: 'quedo' | 'no' | 'en-duda') => void;

export interface FichaAbierta {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  /** La cuenta de quien mira. */
  readonly identidadId: string;
  /** La persona. */
  readonly id: string;
  /** Como se la ve: con «Ocultar nombres», su referencia. Nunca en el título de la pestaña del navegador ni en la dirección. */
  readonly nombre: string;
  /** La persona como la conoce la lista: sus áreas, sus vínculos y lo que tiene pendiente (`pendientes: null`, no se pudo leer). */
  readonly persona: Persona;
  /** Sus vínculos con quien mira, de todos los estados, como los da la API. */
  readonly vinculos: readonly Vinculo[];
  /** Las áreas que se pueden ver hoy. */
  readonly areas: readonly Area[];
  /** API-DSH-03, sin período: el plan activo, el objetivo, la última revisión y el último registro de cada área. */
  readonly tablero: TableroDeUnaPersona;
  /** El día de hoy y la zona con que BE clasifica los días. */
  readonly hoy: string;
  readonly zona: string;
  /** Después de guardar algo que cambia lo de arriba (se activó un plan, se aplicó una revisión): vuelve a leer, sin tapar nada. */
  readonly releer: () => void;
  /** Una lectura o un guardado respondió que no está (`NO_ESTA`): pudo cambiar el permiso. Vuelve a preguntar qué se puede ver. */
  readonly avisarSinAcceso: () => void;
  /**
   * Abre lo que es de toda la ficha, desde cualquier pestaña y sin salir de ella: el contexto en una de sus partes, pedir información,
   * una nota de coordinación, la historia anterior, qué comparte (`cabeza/que-abrir.ts`).
   */
  readonly abrir: (que: QueAbrir) => void;
  /** Dice, abajo de la pantalla, el resultado de lo que se acaba de hacer. Es uno para toda la ficha: así no se tapan dos. */
  readonly avisar: (aviso: AvisoDeLaPagina) => void;
  /**
   * Sube cuando quien mira toca «Ver» en «Hay datos nuevos». Una pestaña que lee algo de la persona lo vuelve a leer cuando cambia: va
   * en las dependencias de su lectura, o en la `key` de lo que lee.
   */
  readonly vuelta: number;
  /** Lo que pasó al pausar, reanudar o terminar un área: se vuelve a leer, se dice cómo quedó y no se le avisa como una novedad. */
  readonly alCambiarElVinculo: AlCambiarElVinculo;
}

const Contexto = createContext<FichaAbierta | null>(null);
export const ProveedorDeLaFicha = Contexto.Provider;

export function useFicha(): FichaAbierta {
  const ficha = useContext(Contexto);
  if (!ficha) throw new Error('useFicha se usa adentro de la ficha (personas/ficha/layout.tsx).');
  return ficha;
}
