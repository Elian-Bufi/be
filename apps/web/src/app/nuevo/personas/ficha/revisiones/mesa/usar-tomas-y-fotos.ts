'use client';

/**
 * Sus tomas y sus fotos, para contar lo que se vio en dos de ellas.
 * - **Se leen recién cuando hacen falta:** si ya hay algo que se vio ahí, o al tocar para comparar dos. Cada lectura de fotos queda
 *   registrada, y abrir la mesa no es mirarlas.
 * - **Al tocar para comparar dos se espera la lectura** y entonces se suma, o se dice por qué no se puede.
 */
import { COPY_FOTOS_DE_CHEQUEO, type Hallazgo } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChequeoDelComparador } from '../../../../../../lib/fotos-de-chequeo';
import { useLoMedido, type LoMedido } from '../../../../datos/antropometria';
import { useLosChequeos } from '../../../../datos/fotos-de-chequeo';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { lasMedidas, lasTomas, type Medida } from '../../antropometria/lectura';
import type { LoLeido } from '../usar-lo-leido';
import { vistoEnFotos, vistoEnTomas, type LoQueHay } from './dos-tomas-y-dos-fotos';
import type { Visto } from './reglas';

export type QueDos = 'tomas' | 'fotos';
const NINGUNA: readonly Medida[] = [];
const SIN_FOTOS: readonly ChequeoDelComparador[] = [];

export interface TomasYFotos extends LoQueHay {
  readonly medidas: readonly Medida[];
  /** Lo que se leyó de sus medidas, si se leyó: dice con qué figura se la mira. */
  readonly evolucion: LoMedido['evolucion'] | null;
  /** Lo que no se pudo leer, con cómo reintentar. */
  readonly sinLeer: Readonly<Record<QueDos, { readonly texto: string; readonly reintentar: () => void } | null>>;
  /** Lo que se tocó y se está leyendo. */
  readonly buscando: QueDos | null;
  /** Por qué no se pudieron comparar dos. */
  readonly noHay: string | null;
  readonly comparar: (que: QueDos) => void;
}

export function useTomasYFotos({ quien, hoy, verAntropometria }: LoLeido, vistos: readonly Pick<Hallazgo, 'evidence'>[], hasta: string, alSumar: (v: Visto) => void): TomasYFotos {
  const { token, sesionPerdida, id, zona } = quien;
  const [pedidas, setPedidas] = useState<ReadonlySet<QueDos>>(new Set());
  const [buscando, setBuscando] = useState<QueDos | null>(null);
  const [noHay, setNoHay] = useState<string | null>(null);
  const [conTomas, conFotos] = (['FIGURE', 'PHOTOS'] as const).map((k) => vistos.some((v) => v.evidence?.kind === k)) as [boolean, boolean];

  const medido = useLoMedido(token, id, hoy, zona, sesionPerdida, verAntropometria && (conTomas || pedidas.has('tomas')));
  const suyos = useLosChequeos(token, id, sesionPerdida, conFotos || pedidas.has('fotos'));
  const [m, f] = [medido.lectura, suyos.lectura];
  const tomas = useMemo(() => (m.tipo === 'lista' ? lasTomas(m.valor.tomas, zona) : null), [m, zona]);
  const medidas = useMemo(() => (m.tipo === 'lista' && tomas ? lasMedidas(m.valor.evolucion, tomas) : NINGUNA), [m, tomas]);
  // Que no las comparta no es una falla: es que no hay ninguna.
  const chequeos = f.tipo === 'lista' ? f.valor.chequeos : f.tipo === 'falla' && f.motivo === 'NO_ESTA' ? SIN_FOTOS : null;
  const sinLeer = {
    tomas: m.tipo === 'falla' ? { texto: textoDelPorQue(m.motivo, 'sus tomas'), reintentar: () => medido.releer() } : null,
    fotos: f.tipo === 'falla' && chequeos === null ? { texto: textoDelPorQue(f.motivo, 'sus fotos'), reintentar: () => suyos.releer() } : null,
  };

  const comparar = useCallback((que: QueDos) => {
    setNoHay(null);
    setPedidas((p) => new Set([...p, que]));
    setBuscando(que);
  }, []);
  const falloLoQueSeBusca = buscando !== null && sinLeer[buscando] !== null;
  useEffect(() => {
    if (!buscando) return;
    // La falla se muestra con su «Reintentar».
    if (falloLoQueSeBusca) return setBuscando(null);
    if (buscando === 'tomas' ? !tomas : !chequeos) return;
    setBuscando(null);
    const nuevo = buscando === 'tomas' ? vistoEnTomas(tomas ?? [], medidas, hasta) : vistoEnFotos(chequeos ?? []);
    if (nuevo) alSumar(nuevo);
    else setNoHay(buscando === 'tomas' ? 'Para comparar hacen falta dos tomas registradas.' : chequeos?.length ? COPY_FOTOS_DE_CHEQUEO.informe.faltanDos : COPY_FOTOS_DE_CHEQUEO.comparar.sinCompartir);
  }, [buscando, falloLoQueSeBusca, tomas, medidas, chequeos, hasta, alSumar]);

  return { tomas, medidas, evolucion: m.tipo === 'lista' ? m.valor.evolucion : null, chequeos, sinLeer, buscando, noHay, comparar };
}
