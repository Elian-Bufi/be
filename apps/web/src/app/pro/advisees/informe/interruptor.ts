'use client';

/**
 * RF-INF-19 (DL-236) · si el informe de revisión está prendido para el profesional (API-INF-01). Se lee una vez por
 * sesión; mientras se lee, `null`. Ante una falla, apagado: la revisión de hoy, idéntica (CA-07). Aparte del armado, para
 * que una revisión con el interruptor apagado no baje el armado ni el registro de los gráficos.
 */
import { useEffect, useState } from 'react';
import { api } from '../../../../lib/api';

let disponibilidad: { token: string; prendido: Promise<boolean> } | null = null;

export function useInformePrendido(token: string): boolean | null {
  const [prendido, setPrendido] = useState<boolean | null>(null);
  useEffect(() => {
    if (!disponibilidad || disponibilidad.token !== token) disponibilidad = { token, prendido: api.disponibilidadDelInforme(token).then((r) => r.ok && r.datos.data.enabled) };
    let vigente = true;
    void disponibilidad.prendido.then((p) => {
      if (vigente) setPrendido(p);
    });
    return () => {
      vigente = false;
    };
  }, [token]);
  return prendido;
}