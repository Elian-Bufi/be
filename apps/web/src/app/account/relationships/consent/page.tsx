import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Encabezado } from '../../../../components/encabezado';
import { Cargando } from '../../../../components/estados';
import { NavegacionDeCuenta } from '../../../../components/navegacion';
import { Consentimiento } from './consentimiento';

export const metadata: Metadata = { title: 'Consentimiento · BE' };

/** Website `/account/relationships/consent?id=…` — pantalla previa y acto B2 (CAND-10-CON-01/02). */
export default function PaginaDeConsentimiento() {
  return (
    <>
      <Encabezado navegacion={<NavegacionDeCuenta />} />
      <main id="contenido" className="contenido">
        <h1>Revisar consentimiento</h1>
        <Suspense fallback={<Cargando forma="tarjeta" filas={2} />}>
          <Consentimiento />
        </Suspense>
      </main>
    </>
  );
}
