import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Plantillas } from './plantillas';

export const metadata: Metadata = { title: 'Plantillas · Administración · BE' };

export default function PaginaDePlantillas() {
  return (
    <Suspense fallback={<Cargando />}>
      <Plantillas />
    </Suspense>
  );
}
