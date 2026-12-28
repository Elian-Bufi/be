import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Recetas } from './recetas';

export const metadata: Metadata = { title: 'Recetas · Administración · BE' };

export default function PaginaDeRecetas() {
  return (
    <Suspense fallback={<Cargando />}>
      <Recetas />
    </Suspense>
  );
}
