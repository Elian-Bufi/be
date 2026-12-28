import type { Metadata } from 'next';
import { FormularioDeRecuperacion } from '../../../../recover/formulario-de-recuperacion';

export const metadata: Metadata = { title: 'Recuperar el acceso · BE' };

export default function Pagina() {
  return (
    <>
      <h1>Una contraseña nueva</h1>
      <FormularioDeRecuperacion />
    </>
  );
}
