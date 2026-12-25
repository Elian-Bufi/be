import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Personas } from './personas';

export const metadata: Metadata = { title: 'Personas · BE' };

export default function PaginaDePersonas() {
  return (
    <Suspense fallback={<Cargando />}>
      <Personas />
    </Suspense>
  );
}
