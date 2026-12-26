'use client';

/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · el hook de las fotos de chequeo de una persona para el profesional: lee lo que puede comparar
 * (API-FCH-05) y, cuando el comparador lo pide, las fotos que mira (API-FCH-06). Lo usa la sección «Fotos de chequeo» de
 * Antropometría y lo puede usar el informe de la revisión con el mismo `ComparadorDeFotos`.
 *
 * Cada lectura queda auditada en la API (una fila por foto servida y otra por entrega): el hook pide solo las fotos que se
 * muestran, las baja a la memoria de la pestaña (nunca al disco) y las olvida cuando vence su enlace.
 *
 * `pedirFotos` no cambia cuando cambian las fotos: el comparador la llama cada vez que cambia y cada medio minuto. Si
 * dependiera de ellas, cada falla la volvería a llamar en el momento, sin pausa. Cambia solo al empezar otra tanda: al
 * volver a leer o al olvidar las vencidas.
 */
import type { Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { chequeosParaElComparador, fotosDeLaRespuesta, fotosQueFaltan, type ChequeoDelComparador, type FotoDelComparador } from './fotos-de-chequeo';
import { leerComoDataUrl } from './medios';

/**
 * Los bytes de una foto (API-FCH-07), como data URL, sin guardar nada en el navegador (`no-store`). La política de
 * contenido del website solo deja imágenes `'self'` y `data:` (render.yaml): las fotos se bajan con `fetch`
 * (connect-src) y se muestran desde la memoria de la pestaña, como las demás imágenes privadas (`medios.ts`).
 * Revisión del PR 381: la ruta no es al portador, así que va con la sesión del profesional (y la API vuelve a decidir el
 * acceso en cada entrega). La foto en memoria **vence con su enlace** (`venceMs` de API-FCH-06): después se vuelve a
 * pedir, y si la persona dejó de compartirla, un 403 o un 404 la deja como «foto retirada».
 */
async function bajarComoDato(token: string, foto: FotoDelComparador): Promise<FotoDelComparador> {
  if (foto.estado !== 'disponible') return foto;
  return bajarFotoConLaSesion(token, foto);
}

/**
 * Una foto de chequeo (API-FCH-07, o la de lo propio), bajada con la sesión como data URL y sin guardarse: la usan el
 * comparador y las salidas del informe. Un 403 o un 404 la dejan como «foto retirada»; otra falla, como error.
 */
export async function bajarFotoConLaSesion(token: string, foto: Extract<FotoDelComparador, { estado: 'disponible' }>): Promise<FotoDelComparador> {
  try {
    const r = await fetch(foto.url, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return r.status === 404 || r.status === 403 ? { estado: 'retirada' } : { estado: 'error' };
    return { ...foto, url: await leerComoDataUrl(await r.blob()) };
  } catch {
    return { estado: 'error' };
  }
}

/** Revisión del PR 381: cada cuánto se olvidan las fotos cuyo enlace venció (después se vuelven a pedir). */
const REVISAR_VENCIDAS_MS = 30_000;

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
  const [tanda, setTanda] = useState(0);
  const fotosDeAhora = useRef(fotos);
  fotosDeAhora.current = fotos;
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
      const faltan = fotosQueFaltan(ids, fotosDeAhora.current, Date.now()).filter((id) => !enCurso.current.has(id));
      if (faltan.length === 0) return;
      for (const id of faltan) enCurso.current.add(id);
      setFotos((antes) => new Map([...antes, ...faltan.map((id) => [id, { estado: 'cargando' as const }] as const)]));
      void api
        .fotosParaComparar(token, asesoradoId, faltan)
        .then(async (r) => {
          if (sesionPerdida?.(r)) return null;
          const conRutas = fotosDeLaRespuesta(faltan, r, (ruta) => api.urlDe(ruta), Date.now());
          return new Map(await Promise.all([...conRutas].map(async ([id, f]) => [id, await bajarComoDato(token, f)] as const)));
        })
        .then((nuevas) => {
          for (const id of faltan) enCurso.current.delete(id);
          if (!vivo.current || !nuevas) return;
          setFotos((antes) => new Map([...antes, ...nuevas]));
        });
    },
    [token, asesoradoId, sesionPerdida, tanda],
  );

  // La foto en memoria vence con su enlace: se olvida, y el comparador la vuelve a pedir (con el acceso decidido otra vez).
  useEffect(() => {
    const reloj = setInterval(() => {
      const ahora = Date.now();
      const vencida = (f: FotoDelComparador | undefined) => f?.estado === 'disponible' && f.venceMs <= ahora;
      if (![...fotosDeAhora.current.values()].some(vencida)) return;
      setFotos((antes) => new Map([...antes].filter(([, f]) => !vencida(f))));
      setTanda((t) => t + 1);
    }, REVISAR_VENCIDAS_MS);
    return () => clearInterval(reloj);
  }, []);

  const foto = useCallback((id: string): FotoDelComparador => {
    const f = fotos.get(id);
    // Vencida y todavía sin olvidar: no se muestra.
    if (f?.estado === 'disponible' && f.venceMs <= Date.now()) return { estado: 'cargando' };
    return f ?? { estado: 'cargando' };
  }, [fotos]);
  const volverALeer = useCallback(() => {
    setFotos(new Map());
    setTanda((t) => t + 1);
    setVuelta((v) => v + 1);
  }, []);
  return { lectura, foto, pedirFotos, volverALeer };
}
