'use client';

/**
 * El marco de Administración: el mismo de la versión nueva (`marco/marco.tsx`), con su barra y su puerta.
 * - **Las secciones están solo adentro.** Mientras se entra, la barra es la marca.
 * - **Al volver a la pestaña** se vuelve a leer lo que está a la vista.
 * - **El resultado de lo que se hizo** se dice acá, una sola vez, y sigue a la vista aunque se cambie de página (`useAvisar`). Con el código pedido de nuevo no se ve: puede nombrar a alguien.
 */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { algoCambio } from '../datos/administracion';
import { BarraYHoja } from '../marco/marco';
import { Aviso, type AvisoDeLaPagina } from '../piezas/aviso';
import { useAlVolver } from '../piezas/usar-al-volver';
import { BarraDeAdministracion } from './barra';
import { Puerta, useQueFalta } from './puerta';
import { ProveedorDePedidos } from './usar-pedir';

type Avisar = (aviso: AvisoDeLaPagina) => void;
const Avisos = createContext<Avisar>(() => {});
export const useAvisar = (): Avisar => useContext(Avisos);

export function MarcoDeAdministracion({ children }: { children: ReactNode }) {
  const falta = useQueFalta();
  const [aviso, setAviso] = useState<AvisoDeLaPagina | null>(null);
  const adentro = falta === null || falta === 'codigo-de-nuevo';
  useAlVolver(algoCambio);
  return (
    <ProveedorDePedidos>
      <Avisos value={setAviso}>
        <BarraYHoja conSecciones={adentro} barra={(lado) => <BarraDeAdministracion conSecciones={adentro} {...lado} />}>
          <Puerta falta={falta}>{children}</Puerta>
        </BarraYHoja>
        <Aviso aviso={falta === null ? aviso : null} alCerrar={() => setAviso(null)} />
      </Avisos>
    </ProveedorDePedidos>
  );
}
