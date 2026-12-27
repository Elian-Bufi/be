import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormularioDeLogin } from '../../../login/formulario-de-login';

export const metadata: Metadata = { title: 'Entrar · BE' };

export default function Pagina() {
  return (
    <>
      <h1>El seguimiento de tus personas, <em>en el tiempo.</em></h1>
      <Suspense fallback={null}>
        <FormularioDeLogin />
      </Suspense>
    </>
  );
}
