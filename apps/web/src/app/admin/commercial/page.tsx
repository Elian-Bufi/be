import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PuertaAdministrativa } from '../puerta';
import { Comercial } from './comercial';

export const metadata: Metadata = { title: 'Comercial · Administración · BE' };

/**
 * Website `/admin/commercial` (WP-SUSCRIPCIONES, DL-206): lo comercial en la consola de Administración, en tres vistas
 * (`?vista=resumen|suscripciones|tarifa`; el detalle de una suscripción, `&id=…`). Habilita, pero no mira: cuentas,
 * suscripciones, cobros y la tarifa; ningún dato de salud.
 */
export default function PaginaComercial() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <Suspense fallback={null}>
          <Comercial />
        </Suspense>
      </PuertaAdministrativa>
    </main>
  );
}
