import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { LaMesaDeAntes } from '../en-la-anterior';

export const metadata: Metadata = { title: 'Plan de entrenamiento · BE' };

export default function PaginaDeLaMesaDeEntrenamiento() {
  return (
    <Suspense fallback={<Cargando />}>
      <LaMesaDeAntes mesa="entrenamiento" />
    </Suspense>
  );
}
