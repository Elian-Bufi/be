import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Medir } from './medir';

export const metadata: Metadata = { title: 'Medir bien · BE', robots: { index: false, follow: false } };

/** Website `/nuevo/medir`: dónde se toma cada medida y cómo, sobre el cuerpo. */
export default function PaginaDeMedir() {
  return (
    <Suspense fallback={<Cargando />}>
      <Medir />
    </Suspense>
  );
}
