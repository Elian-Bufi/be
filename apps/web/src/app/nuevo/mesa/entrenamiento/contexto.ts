'use client';

/**
 * Lo que comparten las partes de la mesa abierta: el borrador, qué se está mirando, cómo se cambia y cómo se abre una ventana. Cada
 * parte pide lo suyo con `useMesa` y no hace falta pasárselo de mano en mano.
 */
import { createContext, useContext } from 'react';
import type { LosEjercicios } from '../../datos/plantillas';
import type { PorQueNo, SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import type { BloqueE, SesionE } from './borrador';
import type { FaseDeLaFranja } from './franja';
import type { Lugar } from './historia';
import type { LasNotas, LasVeces } from './la-ultima-vez';
import type { Borrador, ComoSeCambia, Hacer } from './usar-borrador';

/** De quién es el plan. Una plantilla no tiene. */
export interface DeQuien {
  readonly id: string;
  readonly nombre: string | null;
  /** El número que va a tener esta versión al activarse. `null`: no se pudieron contar las anteriores. */
  readonly numero: number | null;
  /** La que ve hoy. */
  readonly vigente: { readonly planId: string; readonly numero: number; readonly activadaEl: string } | null;
  readonly objetivo: { readonly versionId: string; readonly enunciado: string } | null;
}

export type Ventana =
  | { readonly que: 'configurar' | 'dias' | 'almanaque' | 'desde' | 'descartar' | 'nombre' | 'habituales' | 'agregar' | 'activar' | 'kilos' | 'subir' | 'recibe' }
  /** Guardar la sesión que se mira (`null`), o un bloque que empieza por ese ejercicio. */
  | { readonly que: 'guardar-habitual'; readonly ejercicio: number | null }
  | { readonly que: 'fase'; readonly fase: number }
  /** Una fecha de una sesión, para pasarla a otro día. */
  | { readonly que: 'fecha'; readonly sesion: string; readonly fecha: string }
  | { readonly que: 'llevar' | 'ejercicio' | 'uno-rm'; readonly ejercicio: number }
  /** La de la fase, o la propia de un ejercicio de la sesión que se mira. */
  | { readonly que: 'progresion'; readonly fase: number; readonly ejercicio: number | null }
  /** Los que van juntos: una superserie, un circuito. */
  | { readonly que: 'grupo'; readonly grupo: string };

/** Lo que registró con los ejercicios del borrador. Mientras se lee, o si no se pudo, no hay nada que mostrar al lado. */
export interface LoQueHizoAntes {
  readonly veces: LasVeces;
  readonly listo: boolean;
  readonly falla: PorQueNo | null;
  readonly releer: () => void;
  /** Lo que escribió al terminar cada sesión, aparte: que no se pueda leer no tapa lo que hizo. */
  readonly notas: LasNotas;
  readonly fallaDeLasNotas: PorQueNo | null;
  readonly releerLasNotas: () => void;
}

export interface LaMesaAbierta {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  /** El día de hoy, civil. */
  readonly hoy: string;
  readonly persona: DeQuien | null;
  readonly borrador: Borrador;
  readonly lugar: Lugar;
  readonly mirar: (l: Lugar) => void;
  readonly fase: BloqueE | null;
  readonly sesiones: readonly SesionE[];
  readonly sesion: SesionE | null;
  /** Cada fase con sus semanas, sus kilos y sus fechas. */
  readonly franja: readonly FaseDeLaFranja[];
  /** Las fotos y las zonas de los ejercicios del borrador. */
  readonly ejercicios: LosEjercicios;
  readonly loQueHizo: LoQueHizoAntes;
  readonly nombreDe: (exerciseVersionId: string) => string;
  /** Cambia el borrador. Con `que`, además lo dice abajo, con «Deshacer». */
  readonly cambiar: (f: Hacer, como?: ComoSeCambia) => void;
  readonly avisar: (a: AvisoDeLaPagina) => void;
  readonly abrir: (v: Ventana) => void;
}

const Contexto = createContext<LaMesaAbierta | null>(null);
export const ProveedorDeLaMesa = Contexto.Provider;

export function useMesa(): LaMesaAbierta {
  const mesa = useContext(Contexto);
  if (!mesa) throw new Error('useMesa va adentro de la mesa abierta');
  return mesa;
}
