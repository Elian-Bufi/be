import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Aprender } from './aprender';

export const metadata: Metadata = { title: 'Aprender · BE' };

/** Website `/nuevo/aprender`: las palabras de BE y los temas de comida, movimiento y salud, en dibujos que se tocan. */
export default function PaginaDeAprender() {
  return (
    <Suspense fallback={<Cargando />}>
      <Aprender />
    </Suspense>
  );
}
