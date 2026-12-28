'use client';

/**
 * Cerrar la sesión de Administración: la cierra la API, que borra la cookie, y la olvidan esta pestaña y las demás. Si no se pudo, se
 * dice y sigue abierta: creer que se cerró en una computadora compartida es lo que no puede pasar.
 */
import { CODIGOS_DE_SESION_ADMINISTRATIVA_NO_VALIDA, COPY } from '@be/domain';
import { useCallback, useState } from 'react';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { useAdministracion } from '../../../lib/sesion-administrativa';

export function useCerrarLaSesion() {
  const { sesion, olvidar } = useAdministracion();
  const [cerrando, setCerrando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const token = sesion?.token ?? null;
  const cerrar = useCallback(async () => {
    if (!token || cerrando) return;
    setCerrando(true);
    setProblema(null);
    const r = await apiAdministrativa.cerrarSesion(token);
    setCerrando(false);
    if (r.ok || (r.tipo === 'API' && CODIGOS_DE_SESION_ADMINISTRATIVA_NO_VALIDA.has(r.codigo))) return olvidar('cerrada');
    setProblema(r.tipo === 'RED' ? COPY.resultadoIncierto : COPY.noDisponible);
  }, [token, cerrando, olvidar]);
  return { cerrar, cerrando, problema, olvidarElProblema: useCallback(() => setProblema(null), []) };
}
