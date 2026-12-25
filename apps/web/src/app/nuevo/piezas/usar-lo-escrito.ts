'use client';

/**
 * Lo que se escribe en un buscador, y cuándo preguntarle a BE: con dos letras o más, y recién cuando se deja de escribir. Se le
 * pregunta siempre, también si acá ya hay: ella sabe los otros nombres de cada uno.
 */
import { useState } from 'react';
import { hayQueBuscar, PAUSA_DEL_BUSCADOR } from '../../pro/advisees/nutrition/opcion-en-un-cuadro';
import type { EnElEstante } from '../datos/estante';
import type { PorQueNo } from '../datos/usar-estante';
import { usePausa } from './usar-pausa';

export interface LoQueContestoBe<R> {
  readonly preguntando: boolean;
  /** Por qué no se le pudo preguntar. */
  readonly sinRespuesta: PorQueNo | null;
  readonly contesto: readonly R[];
}

export function useLoEscrito(leyendo: boolean) {
  const [texto, setTexto] = useState('');
  const buscado = texto.trim();
  const quieto = usePausa(buscado, PAUSA_DEL_BUSCADOR);
  const seLePregunta = hayQueBuscar(buscado);
  /** `nada` tiene que ser siempre la misma lista: si no, lo que se arma con ella se vuelve a armar en cada dibujo. */
  const loQueContesto = <R>(lectura: EnElEstante<readonly R[], PorQueNo>, nada: readonly R[]): LoQueContestoBe<R> => {
    const preguntando = seLePregunta && (quieto !== buscado || lectura.tipo === 'cargando');
    const llego = seLePregunta && !preguntando;
    return { preguntando, sinRespuesta: llego && lectura.tipo === 'falla' ? lectura.motivo : null, contesto: llego && lectura.tipo === 'lista' ? lectura.valor : nada };
  };
  return { texto, setTexto, buscado, /** `null`: todavía no hay qué preguntar. */ paraPreguntar: seLePregunta && !leyendo && quieto === buscado ? buscado : null, loQueContesto };
}
