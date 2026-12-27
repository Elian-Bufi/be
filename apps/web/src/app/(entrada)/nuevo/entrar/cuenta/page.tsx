import type { Metadata } from 'next';
import { FormularioDeRegistro } from '../../../../register/formulario-de-registro';

export const metadata: Metadata = { title: 'Crear cuenta · BE' };

export default function Pagina() {
  return (
    <>
      <h1>Creá tu cuenta</h1>
      <FormularioDeRegistro />
    </>
  );
}
