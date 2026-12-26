'use client';

/**
 * Las fotos de chequeo que una persona comparte: cuáles hay (API-FCH-05) y, de las que se miran, la imagen (API-FCH-06 y 07).
 * - **Con su permiso, y nada más.** Si no las comparte, si dejó de hacerlo o si no hay, la respuesta es la misma (404): no se dice cuál.
 * - **Cada foto que se pide queda registrada:** se piden solo las que están a la vista, y ninguna de más.
 * - **Viven en la memoria de la pestaña y vencen** a los quince minutos. Un minuto antes se piden de nuevo con la que hay todavía
 *   dibujada: se cambia una por otra igual y no parpadea. Si no llega a tiempo, la vencida se saca; si la persona dejó de compartirla,
 *   queda «foto retirada», nunca otra en su lugar.
 *
 * Las reglas de qué falta pedir y de qué dice cada respuesta son las de `lib/fotos-de-chequeo.ts`, las mismas de la versión anterior.
 */
import { LIMITES_DE_FOTOS_DE_CHEQUEO } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { chequeosParaElComparador, fotosDeLaRespuesta, fotosQueFaltan, type ChequeoDelComparador, type FotoDelComparador } from '../../../lib/fotos-de-chequeo';
import { bajarFotoConLaSesion } from '../../../lib/use-fotos-para-comparar';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export interface LosChequeos {
  /** Como los da la API: el orden lo pone quien los muestra. */
  readonly chequeos: readonly ChequeoDelComparador[];
  /** El instante desde el que te las comparte. */
  readonly desde: string;
}

const chequeos = estanteDeLaApi<LosChequeos>(1);
alSalirDeLaSesion(() => chequeos.olvidar());

/** Qué chequeos comparte. Una falla `NO_ESTA` es que no hay fotos para mostrar. */
export function useLosChequeos(token: string, personaId: string, sesionPerdida: SesionPerdida, haceFalta = true) {
  const leer = useCallback(async () => {
    const r = await api.chequeosDeLaPersona(token, personaId);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: { chequeos: chequeosParaElComparador(r.datos.data), desde: r.datos.data.sharedSince } } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, personaId, sesionPerdida]);
  const { lectura, releer } = useDelEstante<LosChequeos, PorQueNo>(chequeos, haceFalta ? personaId : null, leer, 'de-cero');
  const enSilencio = useCallback(() => chequeos.pedir(personaId, leer, 'de-nuevo'), [personaId, leer]);
  return { lectura, releer, enSilencio };
}

/** Cada cuánto se mira si alguna está por vencer. */
const CADA_TANTO = 20_000;
const enTandas = (ids: readonly string[]): string[][] => ids.reduce<string[][]>((t, id, i) => (i % LIMITES_DE_FOTOS_DE_CHEQUEO.fotosPorAcceso === 0 ? [...t, [id]] : [...t.slice(0, -1), [...t[t.length - 1]!, id]]), []);

/**
 * Las imágenes de las fotos que están a la vista (`mirando`). Devuelve cómo está cada una y cómo volver a pedir las que fallaron.
 * Al irse de la pantalla se olvidan todas.
 */
export function useLasFotos(token: string, personaId: string, mirando: readonly string[], sesionPerdida: SesionPerdida): { readonly foto: (id: string) => FotoDelComparador; readonly reintentar: () => void } {
  const [fotos, setFotos] = useState<ReadonlyMap<string, FotoDelComparador>>(new Map());
  const deAhora = useRef(fotos);
  const enCurso = useRef(new Set<string>());
  const sigue = useRef(true);
  const cuales = mirando.join(' ');

  const poner = useCallback((cambio: (antes: ReadonlyMap<string, FotoDelComparador>) => ReadonlyMap<string, FotoDelComparador>) => {
    if (!sigue.current) return;
    deAhora.current = cambio(deAhora.current);
    setFotos(deAhora.current);
  }, []);

  const pedir = useCallback(
    (ids: readonly string[], tambienLasQueFallaron: boolean) => {
      const ahora = Date.now();
      // Una vencida no se muestra más, aunque la nueva no haya llegado.
      if ([...deAhora.current.values()].some((f) => f.estado === 'disponible' && f.venceMs <= ahora)) {
        poner((antes) => new Map([...antes].filter(([, f]) => !(f.estado === 'disponible' && f.venceMs <= ahora))));
      }
      const faltan = fotosQueFaltan(ids, deAhora.current, ahora).filter((id) => !enCurso.current.has(id) && (tambienLasQueFallaron || deAhora.current.get(id)?.estado !== 'error'));
      if (faltan.length === 0) return;
      for (const id of faltan) enCurso.current.add(id);
      // La que se renueva sigue dibujada: solo la que no está se dice «cargando».
      poner((antes) => new Map([...antes, ...faltan.filter((id) => antes.get(id)?.estado !== 'disponible').map((id) => [id, { estado: 'cargando' as const }] as const)]));
      for (const tanda of enTandas(faltan)) {
        void (async () => {
          const r = await api.fotosParaComparar(token, personaId, tanda);
          if (sesionPerdida(r)) return;
          const conRutas = fotosDeLaRespuesta(tanda, r, (ruta) => api.urlDe(ruta), Date.now());
          const nuevas = await Promise.all([...conRutas].map(async ([id, f]) => [id, f.estado === 'disponible' ? await bajarFotoConLaSesion(token, f) : f] as const));
          for (const id of tanda) enCurso.current.delete(id);
          // Si renovar falló y la que hay todavía vale, sigue: se vuelve a probar en un rato.
          poner((antes) => new Map([...antes, ...nuevas.filter(([id, f]) => !(f.estado === 'error' && antes.get(id)?.estado === 'disponible'))]));
        })();
      }
    },
    [token, personaId, sesionPerdida, poner],
  );

  useEffect(() => {
    sigue.current = true;
    return () => {
      sigue.current = false;
    };
  }, []);
  useEffect(() => {
    const ids = cuales ? cuales.split(' ') : [];
    pedir(ids, false);
    const reloj = setInterval(() => pedir(ids, false), CADA_TANTO);
    return () => clearInterval(reloj);
  }, [cuales, pedir]);

  const foto = useCallback((id: string): FotoDelComparador => fotos.get(id) ?? { estado: 'cargando' }, [fotos]);
  const reintentar = useCallback(() => pedir(cuales ? cuales.split(' ') : [], true), [cuales, pedir]);
  return { foto, reintentar };
}
