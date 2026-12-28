import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Alimentos } from './alimentos';

export const metadata: Metadata = { title: 'Alimentos · Administración · BE' };

export default function PaginaDeAlimentos() {
  return (
    <Suspense fallback={<Cargando />}>
      <Alimentos />
    </Suspense>
  );
}
