import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { RecuperarElAcceso } from './recuperar';

export const metadata: Metadata = { title: 'Recuperar el acceso · Administración · BE' };

export default function PaginaDeRecuperarElAcceso() {
  return (
    <Suspense fallback={<Cargando />}>
      <RecuperarElAcceso />
    </Suspense>
  );
}
