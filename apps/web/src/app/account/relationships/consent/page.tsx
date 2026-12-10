import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Encabezado } from '../../../../components/encabezado';
import { Cargando } from '../../../../components/estados';
import { NavegacionDeCuenta } from '../../../../components/navegacion';
import { Consentimiento } from './consentimiento';

export const metadata: Metadata = { title: 'Qué compartís · BE' };

/**
 * Website `/account/relationships/consent?id=…` — la pantalla única de consentimiento (WP-COMPARTIR, DL-176): todos los
 * permisos del vínculo juntos, con un toque (API-CMP-01 y 02). El título lo pone la pantalla, con el nombre del profesional.
 */
export default function PaginaDeConsentimiento() {
  return (
    <>
      <Encabezado navegacion={<NavegacionDeCuenta />} />
      <main id="contenido" className="contenido">
        <Suspense fallback={<Cargando forma="tarjeta" filas={2} />}>
          <Consentimiento />
        </Suspense>
      </main>
    </>
  );
}
