'use client';

/**
 * Los seguimientos (API-CAR-02): de cada persona y cada área que ves, cuándo fue su último registro y cuándo es la próxima revisión. Es
 * la fuente de esas dos fechas en toda la versión nueva: Personas, Tu semana y la persona abierta dicen lo mismo.
 * - **Se lee entero:** las páginas son de personas, y `partialView` habla de las de esa página. Alcanza con que una lo diga.
 * - Una API anterior a esta lectura responde que no existe: queda lo que dice la cartera, y no es una falla.
 */
import { todasLasPaginas } from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api } from '../../../lib/api';
import type { LosSeguimientos } from '../personas/lectura';
import type { Terminada } from './estante';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

const TODOS = 'todos';
const seguimientos = estanteDeLaApi<LosSeguimientos | null>(1);
alSalirDeLaSesion(() => seguimientos.olvidar());

/** `null`: esta API todavía no tiene la lectura. */
export function useLosSeguimientos(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async (): Promise<Terminada<LosSeguimientos | null, PorQueNo> | null> => {
    let parcial = false;
    const r = await todasLasPaginas(async (filtro) => {
      const pagina = await api.consultarSeguimientos(token, filtro);
      if (!pagina.ok) return pagina;
      const { items, ...con } = pagina.datos.data;
      parcial ||= con.partialView;
      return { ...pagina, datos: { data: items, page: pagina.datos.page, con } };
    });
    if (sesionPerdida(r)) return null;
    if (!r.ok) return r.tipo === 'API' && r.status === 404 ? { tipo: 'lista', valor: null } : { tipo: 'falla', motivo: porQueNo(r) };
    const { today, timeZone } = r.datos.primera.con;
    return { tipo: 'lista', valor: { hoy: today, zona: timeZone, filas: r.datos.data, completos: r.datos.completa, parcial } };
  }, [token, sesionPerdida]);
  return useDelEstante<LosSeguimientos | null, PorQueNo>(seguimientos, TODOS, leer, 'de-nuevo');
}
