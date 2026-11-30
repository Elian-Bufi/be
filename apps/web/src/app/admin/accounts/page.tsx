import type { Metadata } from 'next';
import { PuertaAdministrativa } from '../puerta';
import { CuentasYPermisos } from './cuentas-y-permisos';

export const metadata: Metadata = { title: 'Cuentas y permisos · Administración · BE' };

/**
 * Website `/admin/accounts` (WP-SUSCRIPCIONES, DL-206): las cuentas por rol (API-SUS-15) y la matriz profesional × área
 * con la situación de cada habilitación, la misma de la lista y la ficha (API-ADM-10), con la suscripción al lado
 * (API-SUS-10). Habilita, pero no mira: ningún dato de salud.
 */
export default function PaginaDeCuentasYPermisos() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <CuentasYPermisos />
      </PuertaAdministrativa>
    </main>
  );
}
