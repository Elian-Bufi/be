import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Incidencias } from './incidencias';

export const metadata: Metadata = { title: 'Incidencias · Administración · BE' };

export default function PaginaDeIncidencias() {
  return (
    <Suspense fallback={<Cargando />}>
      <Incidencias />
    </Suspense>
  );
}
