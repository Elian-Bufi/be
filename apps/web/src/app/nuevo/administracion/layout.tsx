import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SalidaSegura } from '../../../components/salida-segura';
import { FotosDeAdministracion } from '../../../lib/fotos-de-perfil';
import { ProveedorDeSesionAdministrativa } from '../../../lib/sesion-administrativa';
import './administracion.css';
import { MarcoDeAdministracion } from './marco';

export const metadata: Metadata = { title: 'Administración · BE' };

/**
 * `/nuevo/administracion`: Administración en la versión nueva, con la misma sesión y las mismas reglas que `/admin`, que sigue
 * entera. No comparte nada con el espacio profesional (`marco/segun-donde.tsx`): otra cuenta, otra cookie y un segundo factor. Lo
 * que acá se muestra o se esconde no autoriza nada: la API exige el rol y el segundo factor en cada pedido.
 */
export default function LayoutDeAdministracion({ children }: { children: ReactNode }) {
  return (
    <SalidaSegura>
      <ProveedorDeSesionAdministrativa>
        <FotosDeAdministracion>
          <MarcoDeAdministracion>{children}</MarcoDeAdministracion>
        </FotosDeAdministracion>
      </ProveedorDeSesionAdministrativa>
    </SalidaSegura>
  );
}
