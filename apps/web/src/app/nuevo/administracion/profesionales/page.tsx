import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Profesionales } from './profesionales';

export const metadata: Metadata = { title: 'Profesionales · Administración · BE' };

export default function PaginaDeProfesionales() {
  return (
    <Suspense fallback={<Cargando />}>
      <Profesionales />
    </Suspense>
  );
}
