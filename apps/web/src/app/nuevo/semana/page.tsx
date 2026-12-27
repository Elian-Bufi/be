import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { TuSemana } from './semana';

export const metadata: Metadata = { title: 'Tu semana · BE' };

/** Website `/nuevo/semana`: la primera pantalla de cada día. */
export default function PaginaDeLaSemana() {
  return (
    <Suspense fallback={<Cargando />}>
      <TuSemana />
    </Suspense>
  );
}
