import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ProveedorDeSesionAdministrativa } from '../../lib/sesion-administrativa';
import { FotosDeAdministracion } from '../../lib/fotos-de-perfil';
import { EncabezadoAdministrativo } from './encabezado-administrativo';

export const metadata: Metadata = { title: 'Administración · BE' };

/**
 * Website `/admin` — la consola de Administración (WP-ADMINISTRACION, DL-155; UC-ADM-01 a 05). Tiene su propia sesión
 * (`ProveedorDeSesionAdministrativa`), con segundo factor, y su propia barra: no comparte nada con la sesión de
 * profesionales y personas. El servidor exige el rol y el segundo factor en cada operación; lo que esta consola muestra u
 * oculta no autoriza nada.
 */
export default function LayoutDeAdministracion({ children }: { children: ReactNode }) {
  return (
    <ProveedorDeSesionAdministrativa>
      {/* Pasada final M01: la misma escala fina que el escritorio profesional (14 px), para que la consola no se vea más grande. */}
      {/* DL-219: las fotos de perfil de la consola salen de su sesión (API-FPF-04). */}
      <FotosDeAdministracion>
        <div className="superficie-escritorio">
          <EncabezadoAdministrativo />
          {children}
        </div>
      </FotosDeAdministracion>
    </ProveedorDeSesionAdministrativa>
  );
}
