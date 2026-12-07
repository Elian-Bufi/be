'use client';

/**
 * DL-235 (a ratificar) · el hook de las fotos de chequeo de una persona para el profesional: lee lo que puede comparar
 * (API-FCH-05) y, cuando el comparador lo pide, las fotos que mira (API-FCH-06). Lo usa la sección «Fotos de chequeo» de
 * Antropometría y lo puede usar el informe de la revisión con el mismo `ComparadorDeFotos`.
 *
 * Cada lectura queda auditada en la API (una fila por foto servida): el hook pide solo las fotos que se muestran, y vuelve
 * a pedir una recién cuando su ruta está por vencer.
 */
import type { Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { chequeosParaElComparador, fotosDeLaRespuesta, fotosQueFaltan, type ChequeoDelComparador, type FotoDelComparador } from './fotos-de-chequeo';

export type LecturaDeLasFotos =
  | { readonly tipo: 'cargando' }
  /** Sin la función, sin el permiso de la persona o sin acceso: no se muestra nada. */
  | { readonly tipo: 'no-disponible' }
  | { readonly tipo: 'error'; readonly resultado: Resultado<unknown> }
  | { readonly tipo: 'lista'; readonly chequeos: readonly ChequeoDelComparador[]; readonly compartidasDesde: string };

export interface FotosParaComparar {
  readonly lectura: LecturaDeLasFotos;
  readonly foto: (fotoId: string) => FotoDelComparador;
  readonly pedirFotos: (fotoIds: readonly (string | null | undefined)[]) => void;
  readonly volverALeer: () => void;
}

export function useFotosParaComparar(token: string | null, asesoradoId: string, sesionPerdida?: (r: Resultado<unknown>) => boolean): FotosParaComparar {
  const [lectura, setLectura] = useState<LecturaDeLasFotos>({ tipo: 'cargando' });
  const [fotos, setFotos] = useState<ReadonlyMap<string, FotoDelComparador>>(new Map());
  const [vuelta, setVuelta] = useState(0);
  const enCurso = useRef(new Set<string>());
  const vivo = useRef(true);
  useEffect(
    () => () => {
      vivo.current = false;
    },
    [],
  );

  useEffect(() => {
    if (!token || !asesoradoId) return;
    let cancelada = false;
    setLectura({ tipo: 'cargando' });
    void api.chequeosDeLaPersona(token, asesoradoId).then((r) => {
      if (cancelada || !vivo.current) return;
      if (sesionPerdida?.(r)) return;
      if (r.ok) setLectura({ tipo: 'lista', chequeos: chequeosParaElComparador(r.datos.data), compartidasDesde: r.datos.data.sharedSince });
      else if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') setLectura({ tipo: 'no-disponible' });
      else setLectura({ tipo: 'error', resultado: r });
    });
    return () => {
      cancelada = true;
    };
  }, [token, asesoradoId, vuelta, sesionPerdida]);

  const pedirFotos = useCallback(
    (ids: readonly (string | null | undefined)[]) => {
      if (!token) return;
      const faltan = fotosQueFaltan(ids, fotos, Date.now()).filter((id) => !enCurso.current.has(id));
      if (faltan.length === 0) return;
      for (const id of faltan) enCurso.current.add(id);
      setFotos((antes) => new Map([...antes, ...faltan.map((id) => [id, { estado: 'cargando' as const }] as const)]));
      void api.fotosParaComparar(token, asesoradoId, faltan).then((r) => {
        for (const id of faltan) enCurso.current.delete(id);
        if (!vivo.current || sesionPerdida?.(r)) return;
        const nuevas = fotosDeLaRespuesta(faltan, r, (ruta) => api.urlDe(ruta));
        setFotos((antes) => new Map([...antes, ...nuevas]));
      });
    },
    [token, asesoradoId, fotos, sesionPerdida],
  );

  const foto = useCallback((id: string): FotoDelComparador => fotos.get(id) ?? { estado: 'cargando' }, [fotos]);
  const volverALeer = useCallback(() => {
    setFotos(new Map());
    setVuelta((v) => v + 1);
  }, []);
  return { lectura, foto, pedirFotos, volverALeer };
}
