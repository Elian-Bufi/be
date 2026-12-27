'use client';

/**
 * La línea de tiempo de una persona, de hoy para atrás y de a cincuenta hechos (API-DSH-04). Vive en la ventana que la muestra: al
 * cerrarla no queda nada.
 * - **Lo que se busca viaja en el cuerpo del pedido,** nunca en una dirección (DL-127): es de la salud de alguien.
 * - **La respuesta de lo que ya no se mira se descarta:** cambiar un filtro no mezcla dos listas.
 * - **Un año vacío se saltea,** hasta encontrar algo o llegar al final.
 */
import type { EntradaDeLineaDeTiempo } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import { aniosDe, sumarEntradas, type LoQueSePide } from '../personas/ficha/general/linea';
import type { DeQuien } from './contexto';
import type { Tramo } from './seguimiento';
import { porQueNo, type PorQueNo } from './usar-estante';

const DE_A = 50;

interface Leido {
  readonly entradas: readonly EntradaDeLineaDeTiempo[];
  /** Cuántos hay en los años que se miraron. */
  readonly total: number;
  /** El año que sigue por leer, y desde dónde: `null`, desde su comienzo. */
  readonly anio: number;
  readonly cursor: string | null;
}
interface Estado extends Leido {
  readonly leyendo: boolean;
  /** Lo que está a la vista es de lo que se miraba antes. */
  readonly esDeAntes: boolean;
  readonly falla: PorQueNo | null;
}
const NADA: Leido = { entradas: [], total: 0, anio: 0, cursor: null };

export interface LaLineaEntera extends Omit<Estado, 'anio' | 'cursor'> {
  /** Cuántos años se miraron ya. */
  readonly anios: number;
  /** Del último día leído puede faltar algo. */
  readonly aMitadDeUnDia: boolean;
  readonly hayMas: boolean;
  readonly seguir: () => void;
}

export function useLaLineaEntera({ token, id, sesionPerdida }: DeQuien, pide: LoQueSePide, buscado: string, hoy: string, vuelta: number): LaLineaEntera {
  const anios = useMemo(() => aniosDe(hoy), [hoy]);
  const filtros = JSON.stringify(pide);
  const clave = `${id}|${hoy}|${filtros}|${buscado}|${vuelta}`;
  const actual = useRef<string | null>(null);
  const [lo, setLo] = useState<Estado>({ ...NADA, leyendo: true, esDeAntes: false, falla: null });

  const pagina = useCallback(
    ({ desde, hasta }: Tramo, cursor: string | null) => {
      const { late, ...resto } = JSON.parse(filtros) as LoQueSePide;
      const comun = { ...resto, periodStart: desde, periodEnd: hasta, ...(cursor ? { cursor } : {}) };
      return buscado ? api.buscarEnLineaDeTiempo(token, id, { ...comun, q: buscado, limit: DE_A, ...(late ? { late } : {}) }) : api.lineaDeTiempo(token, id, { ...comun, counts: 'matching', limit: String(DE_A), ...(late ? { late: 'true' } : {}) });
    },
    [token, id, filtros, buscado],
  );
  const leer = useCallback(
    async (desde: Leido) => {
      let ahora = desde;
      while (ahora.anio < anios.length) {
        const r = await pagina(anios[ahora.anio]!, ahora.cursor);
        if (actual.current !== clave || sesionPerdida(r)) return;
        if (!r.ok) return setLo({ ...ahora, leyendo: false, esDeAntes: false, falla: porQueNo(r) });
        const { entries, totalMatching } = r.datos.data;
        const sigue = r.datos.page.nextCursor;
        ahora = { entradas: sumarEntradas(ahora.entradas, entries), total: ahora.cursor === null ? ahora.total + totalMatching : ahora.total, anio: sigue === null ? ahora.anio + 1 : ahora.anio, cursor: sigue };
        if (entries.length > 0) break;
      }
      setLo({ ...ahora, leyendo: false, esDeAntes: false, falla: null });
    },
    [anios, pagina, clave, sesionPerdida],
  );
  useEffect(() => {
    actual.current = clave;
    setLo((antes) => ({ ...antes, leyendo: true, esDeAntes: antes.entradas.length > 0, falla: null }));
    void leer(NADA);
    return () => {
      actual.current = null;
    };
  }, [clave, leer]);

  const seguir = useCallback(() => {
    if (lo.leyendo) return;
    setLo({ ...lo, leyendo: true, falla: null });
    void leer(lo);
  }, [lo, leer]);
  return { entradas: lo.entradas, total: lo.total, leyendo: lo.leyendo, esDeAntes: lo.esDeAntes, falla: lo.falla, anios: Math.min(anios.length, lo.anio + (lo.cursor === null ? 0 : 1)), aMitadDeUnDia: lo.cursor !== null, hayMas: lo.anio < anios.length, seguir };
}
