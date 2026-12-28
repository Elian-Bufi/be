import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { TuAcceso } from './tu-acceso';

export const metadata: Metadata = { title: 'Seguridad de tu acceso · Administración · BE' };

export default function PaginaDeTuAcceso() {
  return (
    <Suspense fallback={<Cargando />}>
      <TuAcceso />
    </Suspense>
  );
}
