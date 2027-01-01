import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ElSalon } from './salon';

export const metadata: Metadata = { title: 'El salón en 3D · BE' };

/** Website `/nuevo/maquinas/salon?gimnasio=…` (DL-273): el salón de un gimnasio, con sus máquinas en su lugar. */
export default function PaginaDelSalon() {
  return (
    <Suspense fallback={null}>
      <ElSalon />
    </Suspense>
  );
}
