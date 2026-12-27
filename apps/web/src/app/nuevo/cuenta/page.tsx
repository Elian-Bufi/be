import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Cuenta } from './cuenta';

export const metadata: Metadata = { title: 'Tu cuenta · BE' };

/** Website `/nuevo/cuenta`: cómo te ven, con qué entrás, tus datos y lo que avisaste. */
export default function PaginaDeLaCuenta() {
  return (
    <Suspense fallback={<Cargando />}>
      <Cuenta />
    </Suspense>
  );
}
