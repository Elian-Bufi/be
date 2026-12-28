import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Hoy } from './hoy';

export const metadata: Metadata = { title: 'Hoy · Administración · BE' };

export default function PaginaDeHoy() {
  return (
    <Suspense fallback={<Cargando />}>
      <Hoy />
    </Suspense>
  );
}
