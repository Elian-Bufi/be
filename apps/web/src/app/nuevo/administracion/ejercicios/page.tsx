import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Ejercicios } from './ejercicios';

export const metadata: Metadata = { title: 'Ejercicios · Administración · BE' };

export default function PaginaDeEjercicios() {
  return (
    <Suspense fallback={<Cargando />}>
      <Ejercicios />
    </Suspense>
  );
}
