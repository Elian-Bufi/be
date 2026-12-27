import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { MesaDeComidas } from './mesa';

export const metadata: Metadata = { title: 'Plan de comidas · BE' };

export default function PaginaDeLaMesaDeComidas() {
  return (
    <Suspense fallback={<Cargando />}>
      <MesaDeComidas />
    </Suspense>
  );
}
