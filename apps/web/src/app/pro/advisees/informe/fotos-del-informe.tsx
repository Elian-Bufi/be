'use client';

/**
 * Las fotos de chequeo en las salidas del informe de revisión (pedido de Dirección del 2026-12-10: las fotos reales,
 * comparables y con cortina). Van en la presentación y en el PDF; en el recap no (DL-237, regla 3).
 *
 * La lectura del informe (API-INF-06) trae, por cada foto de un hallazgo, si se puede mostrar y su ruta de API-FCH-07. Esa
 * ruta no es al portador. Por eso cada foto se **baja con la sesión** del profesional, como blob, y se muestra desde la
 * memoria de la pestaña como data URL: la política de contenido solo deja imágenes `'self'` y `data:`, y no se usa
 * `<img src>` contra la API. La foto en memoria **vence con su enlace**: antes de que venza, se vuelve a leer el informe
 * (con el acceso de ese momento) y se bajan de nuevo. Una foto que la persona borró dice «foto retirada»; sin el permiso,
 * «no disponible», como si no hubiera chequeos (DL-235, puntos 2 y 3). Nunca otra foto en su lugar.
 */
import { NOMBRE_DE_LA_POSE, type HallazgoLeido, type InformeParaLasSalidas } from '@be/domain';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DosFotos, type ModoDeComparar } from '../../../../components/comparador-de-fotos';
import { api } from '../../../../lib/api';
import type { FotoDelComparador } from '../../../../lib/fotos-de-chequeo';
import { bajarFotoConLaSesion } from '../../../../lib/use-fotos-para-comparar';

/** Cómo se compara, del informe al comparador. */
export const MODO_EN_EL_COMPARADOR: Readonly<Record<'SIDE_BY_SIDE' | 'CURTAIN', ModoDeComparar>> = { SIDE_BY_SIDE: 'lado-a-lado', CURTAIN: 'cortina' };

/** La ruta vale 15 minutos desde que se lee el informe: un minuto antes, se vuelve a leer. */
export const VIDA_DE_LAS_FOTOS_MS = 14 * 60_000;

/** Una foto de un hallazgo: su clave (el número del hallazgo y el lado), cómo viene y su ruta. */
export interface FotoDelInforme {
  readonly clave: string;
  readonly estado: 'AVAILABLE' | 'WITHDRAWN' | 'UNAVAILABLE';
  readonly ruta: string | null;
}

export const claveDeLaFoto = (numero: number, lado: 'A' | 'B'): string => `${numero}-${lado}`;

/** Las fotos de los hallazgos con fotos de un informe, en el orden de los hallazgos. */
export function fotosDelInforme(informe: Pick<InformeParaLasSalidas, 'findings'>): FotoDelInforme[] {
  return informe.findings.flatMap((h) => {
    const e = h.evidence;
    if (e.kind !== 'PHOTOS') return [];
    return [
      { clave: claveDeLaFoto(h.number, 'A'), estado: e.checkA.state, ruta: e.checkA.imagePath },
      { clave: claveDeLaFoto(h.number, 'B'), estado: e.checkB.state, ruta: e.checkB.imagePath },
    ];
  });
}

/** Lo que se muestra de una foto antes de bajarla (o si no se puede): cargando, retirada o no disponible. */
export function estadoSinBajar(f: FotoDelInforme): FotoDelComparador {
  if (f.estado === 'WITHDRAWN') return { estado: 'retirada' };
  if (f.estado === 'UNAVAILABLE' || !f.ruta) return { estado: 'no-disponible' };
  return { estado: 'cargando' };
}

/** El tamaño de la foto bajada (para que el marco guarde su proporción). Si no se puede leer, 3 × 4. */
function medidas(url: string): Promise<[number, number]> {
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () => resolver([imagen.naturalWidth || 3, imagen.naturalHeight || 4]);
    imagen.onerror = () => resolver([3, 4]);
    imagen.src = url;
  });
}

/**
 * Baja las fotos del informe con la sesión y las olvida cuando vence su enlace (entonces pide `releer`, que vuelve a leer
 * el informe con el acceso de ese momento).
 */
export function useFotosDelInforme(token: string, informe: InformeParaLasSalidas, releer: () => void): (clave: string) => FotoDelComparador {
  const lista = useMemo(() => fotosDelInforme(informe), [informe]);
  const [fotos, setFotos] = useState<ReadonlyMap<string, FotoDelComparador>>(() => new Map(lista.map((f) => [f.clave, estadoSinBajar(f)] as const)));

  useEffect(() => {
    let vivo = true;
    const venceMs = Date.now() + VIDA_DE_LAS_FOTOS_MS;
    setFotos(new Map(lista.map((f) => [f.clave, estadoSinBajar(f)] as const)));
    for (const f of lista) {
      if (f.estado !== 'AVAILABLE' || !f.ruta) continue;
      void bajarFotoConLaSesion(token, { estado: 'disponible', url: api.urlDe(f.ruta), ancho: 3, alto: 4, venceMs }).then(async (bajada) => {
        const conMedidas = bajada.estado === 'disponible' ? await medidas(bajada.url).then(([ancho, alto]) => ({ ...bajada, ancho, alto })) : bajada;
        if (vivo) setFotos((antes) => new Map([...antes, [f.clave, conMedidas]]));
      });
    }
    // Vence con su enlace: se olvidan y se vuelve a leer el informe (si alguna se podía mostrar).
    const reloj = lista.some((f) => f.estado === 'AVAILABLE')
      ? setTimeout(() => {
          setFotos(new Map(lista.map((f) => [f.clave, estadoSinBajar(f)] as const)));
          releer();
        }, VIDA_DE_LAS_FOTOS_MS)
      : null;
    return () => {
      vivo = false;
      if (reloj) clearTimeout(reloj);
    };
  }, [lista, token, releer]);

  return (clave) => fotos.get(clave) ?? { estado: 'cargando' };
}

const FotosDelInformeContexto = createContext<(clave: string) => FotoDelComparador>(() => ({ estado: 'cargando' }));

/** Baja una vez las fotos del informe para todas las piezas de la salida. */
export function ProveedorDeFotosDelInforme({ token, informe, releer, children }: { token: string; informe: InformeParaLasSalidas; releer: () => void; children: ReactNode }) {
  const foto = useFotosDelInforme(token, informe, releer);
  return <FotosDelInformeContexto.Provider value={foto}>{children}</FotosDelInformeContexto.Provider>;
}

const nada = () => undefined;

/**
 * Las dos fotos de un hallazgo con fotos, como las eligió el profesional: lado a lado o con la cortina (en la
 * presentación). En el PDF, siempre lado a lado: una cortina no se imprime.
 */
export function FotosDelHallazgo({ hallazgo, paraImprimir = false }: { hallazgo: HallazgoLeido; paraImprimir?: boolean }) {
  const foto = useContext(FotosDelInformeContexto);
  const e = hallazgo.evidence;
  if (e.kind !== 'PHOTOS') return null;
  return (
    <div className="salida__fotos" data-fotos={e.mode} data-pose={e.pose} aria-label={`Fotos de chequeo · ${NOMBRE_DE_LA_POSE[e.pose]}`}>
      <DosFotos
        pose={e.pose}
        antes={{ fotoId: claveDeLaFoto(hallazgo.number, 'A'), fecha: e.checkA.date ?? '' }}
        despues={{ fotoId: claveDeLaFoto(hallazgo.number, 'B'), fecha: e.checkB.date ?? '' }}
        foto={foto}
        pedirFotos={nada}
        modo={paraImprimir ? 'lado-a-lado' : MODO_EN_EL_COMPARADOR[e.mode]}
      />
    </div>
  );
}
