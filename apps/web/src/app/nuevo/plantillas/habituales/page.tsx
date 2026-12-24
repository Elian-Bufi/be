import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { Habituales } from './habituales';

export const metadata: Metadata = { title: 'Habituales · BE' };

/** Website `/nuevo/plantillas/habituales`: lo que tenés a mano para armar un plan (PF-09 bis). */
export default function PaginaDeHabituales() {
  return (
    <Suspense fallback={<Cargando />}>
      <Habituales />
    </Suspense>
  );
}
