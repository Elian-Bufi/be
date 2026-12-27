'use client';

/**
 * Las novedades de la cuenta (API-NOV-01, 07 y 08): qué pasó, quién y cuándo. El contenido está en la pantalla a la que lleva cada una.
 * - **De a treinta,** con lo de la vez anterior a la vista mientras se vuelve a leer.
 * - **Al marcar, la barra se entera** de cuántas quedan sin ver, sin esperar a cambiar de página.
 */
import { useCallback, useState } from 'react';
import { EVENTO_NOVEDADES_SIN_LEER } from '../../../components/centro-de-novedades';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import { alVolverALeer, conOtraPagina, marcadas, type Cuales, type LasNovedades } from '../novedades/lectura';
import { insistir, useGuardar } from './guardar';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODAS = 'todas';
const DE_A = '30';
const novedades = estanteDeLaApi<LasNovedades>(1);
alSalirDeLaSesion(() => novedades.olvidar());

async function unaPagina(token: string, cursor: string | null) {
  const r = await api.consultarNovedades(token, { limit: DE_A, ...(cursor ? { cursor } : {}) });
  return r.ok ? { r, pagina: { items: r.datos.data, siguiente: r.datos.page.nextCursor, sinLeer: r.datos.unreadCount } satisfies LasNovedades } : { r, pagina: null };
}

export function useLasNovedades(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const { r, pagina } = await unaPagina(token, null);
    if (sesionPerdida(r)) return null;
    if (!pagina) return { tipo: 'falla', motivo: porQueNo(r) } as const;
    const hay = novedades.ver(TODAS);
    return { tipo: 'lista', valor: alVolverALeer(hay?.tipo === 'lista' ? hay.valor : null, pagina) } as const;
  }, [token, sesionPerdida]);
  const { lectura, releer } = useDelEstante<LasNovedades, PorQueNo>(novedades, TODAS, leer, 'de-nuevo');

  const [mas, setMas] = useState<'quieto' | 'leyendo' | 'falla'>('quieto');
  const verMas = useCallback(
    async (cursor: string) => {
      setMas('leyendo');
      const { r, pagina } = await unaPagina(token, cursor);
      if (sesionPerdida(r)) return;
      if (pagina) novedades.retocar(TODAS, (hay) => (hay.siguiente === cursor ? conOtraPagina(hay, pagina) : hay));
      setMas(pagina ? 'quieto' : 'falla');
    },
    [token, sesionPerdida],
  );

  const { guardando, guardar } = useGuardar();
  /** Si quedó. Repetirlo no cambia nada: si se corta, se manda otra vez. */
  const marcar = useCallback(
    (cuales: Cuales): Promise<boolean> =>
      guardar(async () => {
        const dejar = novedades.paraDejar();
        const r = await insistir(() => ('ids' in cuales ? api.marcarNovedadesVistas(token, cuales.ids) : api.marcarTodasLasNovedadesVistas(token, cuales.hasta)));
        if (sesionPerdida(r) || !r.ok) return false;
        const { unreadCount } = r.datos.data;
        // Una lectura que venía de antes la trae sin ver: no la pisa, y se vuelve a leer.
        const hay = novedades.ver(TODAS);
        if (hay?.tipo === 'lista') dejar(TODAS, marcadas(hay.valor, cuales, new Date().toISOString(), unreadCount));
        releer(true);
        window.dispatchEvent(new CustomEvent(EVENTO_NOVEDADES_SIN_LEER, { detail: unreadCount }));
        return true;
      }),
    [token, sesionPerdida, guardar, releer],
  );
  return { lectura, releer, mas, verMas, marcar, marcando: guardando };
}
