import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import './ficha.css';
import { MarcoDeLaFicha } from './marco-de-la-ficha';

export default function LayoutDeLaFicha({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Cargando />}>
      <MarcoDeLaFicha>{children}</MarcoDeLaFicha>
    </Suspense>
  );
}
