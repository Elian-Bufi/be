import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { Clinica } from './clinica';

export const metadata: Metadata = { title: 'Clínica · BE', robots: { index: false, follow: false } };

/** Website `/nuevo/clinica`: la historia de una persona, cómo explicarle un resultado y quién ve qué. No hay ningún enlace que traiga acá. */
export default function PaginaDeClinica() {
  return (
    <Suspense fallback={<Cargando />}>
      <Clinica />
    </Suspense>
  );
}
