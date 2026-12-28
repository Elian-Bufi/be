'use client';

/**
 * Qué falta para estar adentro, y lo que se muestra mientras tanto. La dirección no cambia: al completar el paso se ve la página que
 * se había pedido.
 * - **El segundo factor que vence en el medio** no desmonta nada: el código se pide encima, y lo que se estaba haciendo queda como
 *   estaba, tapado (`acceso/segundo-factor.tsx`). Al recargar no hay nada atrás: se pide en la página, como al entrar.
 */
import { useState, type ReactNode } from 'react';
import { Cargando } from '../../../components/estados';
import { useAdministracion } from '../../../lib/sesion-administrativa';
import { CodigosParaGuardar } from './acceso/codigos';
import { ConfigurarElAutenticador } from './acceso/configurar';
import { Entrada } from './acceso/entrada';
import { CodigoDeNuevo, SegundoFactor } from './acceso/segundo-factor';

type Falta = 'saber' | 'entrar' | 'guardar-los-codigos' | 'configurar' | 'codigo' | 'codigo-de-nuevo' | null;

export function useQueFalta(): Falta {
  const { sesion, restaurando, codigosPorGuardar } = useAdministracion();
  /** Quién ya estuvo adentro en esta carga de la página. */
  const [estuvo, setEstuvo] = useState<string | null>(null);
  const quien = sesion?.administrador.identidadId ?? null;
  const paso = sesion?.segundoFactor.state ?? null;
  if (quien !== estuvo && (quien === null || paso === 'VERIFIED')) setEstuvo(quien);
  if (restaurando) return 'saber';
  if (!sesion) return 'entrar';
  if (codigosPorGuardar) return 'guardar-los-codigos';
  if (paso === 'ENROLLMENT_REQUIRED') return 'configurar';
  if (paso === 'REQUIRED') return estuvo === quien ? 'codigo-de-nuevo' : 'codigo';
  return null;
}

export function Puerta({ falta, children }: { falta: Falta; children: ReactNode }) {
  const { aviso, avisar } = useAdministracion();
  if (falta === 'saber') return <Cargando />;
  if (falta === 'entrar') return <Entrada />;
  if (falta === 'guardar-los-codigos') return <CodigosParaGuardar />;
  if (falta === 'configurar') return <ConfigurarElAutenticador />;
  if (falta === 'codigo') return <SegundoFactor />;
  return (
    <>
      <div className="be-admin-adentro" data-tapado={falta ? '' : undefined}>
        {aviso ? (
          <p className="be-aparte" role="status">
            <span>{aviso}</span>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => avisar(null)}>
              Entendido
            </button>
          </p>
        ) : null}
        {children}
      </div>
      {falta ? <CodigoDeNuevo /> : null}
    </>
  );
}
