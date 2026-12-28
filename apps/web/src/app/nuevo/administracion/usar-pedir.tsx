'use client';

/**
 * Pedirle algo a la API de Administración con la sesión que haya en ese momento.
 * - **El segundo factor vence a los 15 minutos sin actividad,** y puede ser en el medio de algo. Entonces se pide el código encima de
 *   la página (`codigo-de-nuevo.tsx`) y, al confirmarlo, **el mismo pedido sigue solo**: nadie vuelve a escribir ni a tocar «Guardar».
 *   La API no lo había hecho, así que repetirlo con la misma clave no lo hace dos veces.
 * - Dos pedidos que se encuentran con lo mismo esperan el mismo código. El que vuelve tarde, cuando el código ya se confirmó, se
 *   repite sin volver a pedirlo.
 * - Si la sesión se perdió, devuelve `null`: la página ya está yendo a la entrada y no hay nada que decir.
 */
import type { ResultadoAdministrativo } from '@be/domain';
import { createContext, useCallback, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useAdministracion } from '../../../lib/sesion-administrativa';

export type Pedir = <T>(hacer: (token: string) => Promise<ResultadoAdministrativo<T>>) => Promise<ResultadoAdministrativo<T> | null>;

const Contexto = createContext<Pedir | null>(null);

export function ProveedorDePedidos({ children }: { children: ReactNode }) {
  const { sesion, revisar } = useAdministracion();
  // Se anota al dibujar y no en un efecto: lo de adentro pide apenas aparece, antes de que corran los de acá.
  const ahora = useRef(sesion);
  ahora.current = sesion;
  const antes = useRef(sesion);
  /** Cuántas veces se confirmó el segundo factor en esta página. */
  const confirmados = useRef(0);
  const esperan = useRef<(() => void)[]>([]);
  useLayoutEffect(() => {
    const estaba = antes.current?.segundoFactor.state === 'VERIFIED';
    antes.current = sesion;
    if (sesion && sesion.segundoFactor.state !== 'VERIFIED') return;
    if (sesion && !estaba) confirmados.current += 1;
    for (const seguir of esperan.current.splice(0)) seguir();
  }, [sesion]);

  const pedir = useCallback<Pedir>(
    async (hacer) => {
      const esperar = () => new Promise<void>((seguir) => esperan.current.push(seguir));
      for (;;) {
        const con = ahora.current;
        if (!con) return null;
        if (con.segundoFactor.state !== 'VERIFIED') {
          await esperar();
          continue;
        }
        const van = confirmados.current;
        const r = await hacer(con.token);
        if (!r.ok && r.tipo === 'API' && r.codigo === 'MFA_REQUIRED') {
          if (van === confirmados.current) {
            revisar(r);
            await esperar();
          }
          continue;
        }
        return revisar(r) ? null : r;
      }
    },
    [revisar],
  );
  return <Contexto value={pedir}>{children}</Contexto>;
}

export function usePedir(): Pedir {
  const pedir = useContext(Contexto);
  if (!pedir) throw new Error('usePedir fuera de ProveedorDePedidos');
  return pedir;
}
