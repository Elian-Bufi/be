import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { LaMesaDeAntes } from '../en-la-anterior';

export const metadata: Metadata = { title: 'Plan de comidas · BE' };

export default function PaginaDeLaMesaDeComidas() {
  return (
    <Suspense fallback={<Cargando />}>
      <LaMesaDeAntes mesa="comidas" />
    </Suspense>
  );
}
