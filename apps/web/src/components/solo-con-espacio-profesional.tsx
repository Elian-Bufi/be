'use client';

/**
 * DL-218 (Elián, 2026-12-03) · la compuerta de `/pro`: una cuenta sin el espacio profesional nunca entra. Una cuenta nueva
 * cayó en «Espacio profesional», con la barra del profesional y «No encontramos un recurso disponible para esta acción».
 * - **Con el espacio profesional** (la API lo informa, `useRoles`): va la página, como siempre.
 * - **Sin él:** a su Inicio de persona (`/account/home`), que muestra arriba su pedido para ser profesional si lo tiene. Se
 *   dice en una línea mientras va, sin la barra del profesional. Si iba a «Tu cuenta», a la suya (`/account`).
 * - **Mientras se lee,** el encabezado sin barra: ninguna de las dos barras es todavía la que corresponde.
 * - **Sin sesión, o sin respuesta de la API,** cada página hace lo de siempre (mandar a entrar, o «Reintentar»).
 * - **Adentro de un marco ya puesto** (la versión nueva, `marco-de-la-espera.tsx`), va solo la línea o la espera.
 * Lo que se muestra no autoriza nada: cada lectura del espacio la decide la API.
 */
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { inicioSinEspacio } from '../lib/copy';
import { useRoles } from '../lib/roles';
import { useSesion } from '../lib/sesion';
import { Encabezado } from './encabezado';
import { adelantarElSegundoFactor } from './segundo-factor-del-profesional';
import { Cargando } from './estados';
import { useMarcoPuesto } from './marco-de-la-espera';

export const TE_LLEVAMOS_A_TU_INICIO = 'Tu cuenta todavía no tiene el Espacio profesional: te llevamos a tu Inicio…';
export const TE_LLEVAMOS_A_TU_CUENTA = 'Te llevamos a tu cuenta…';

export function SoloConEspacioProfesional({ children }: { children: ReactNode }) {
  const router = useRouter();
  const destino = inicioSinEspacio(usePathname());
  const { sesion } = useSesion();
  const { lectura } = useRoles();
  const sinEspacio = lectura.tipo === 'listo' && !lectura.roles.esProfesional;
  const token = sesion?.token ?? null;
  const marco = useMarcoPuesto();

  // La carga rápida (2026-12-09; revisión del PR 389): las tres compuertas de `/pro` preguntaban una detrás de otra (los
  // roles, lo que falta para seguir, el segundo factor). Con los roles leídos y solo si la cuenta es profesional, el
  // segundo factor se pide a la vez que «Antes de seguir» pregunta lo suyo (esa compuerta se monta en este mismo momento,
  // así que adelantarla no ganaría nada). Cada compuerta sigue decidiendo con su propia respuesta, en el mismo orden.
  const esProfesional = lectura.tipo === 'listo' && lectura.roles.esProfesional;
  useEffect(() => {
    if (token && esProfesional) adelantarElSegundoFactor(token);
  }, [token, esProfesional]);

  useEffect(() => {
    if (sinEspacio) router.replace(destino);
  }, [sinEspacio, destino, router]);

  if (!sesion || lectura.tipo === 'error' || (lectura.tipo === 'listo' && lectura.roles.esProfesional)) return <>{children}</>;
  const mientras = sinEspacio ? (
    <p className="nota" role="status">
      {destino === '/account' ? TE_LLEVAMOS_A_TU_CUENTA : TE_LLEVAMOS_A_TU_INICIO}
    </p>
  ) : (
    <Cargando forma="tarjeta" filas={3} />
  );
  if (marco) return mientras;
  return (
    <>
      <Encabezado campana={false} />
      <main id="contenido" className="contenido">
        {mientras}
      </main>
    </>
  );
}
