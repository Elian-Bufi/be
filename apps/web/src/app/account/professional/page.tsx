import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Encabezado } from '../../../components/encabezado';
import { NavegacionDeCuenta } from '../../../components/navegacion';
import { PedidoComoProfesional } from './pedido-como-profesional';

export const metadata: Metadata = { title: 'Pedido como profesional · BE' };

/** Website `/account/professional` (DL-218): el pedido para ser profesional, en su página, con ancho de lectura. */
export default function PaginaDelPedidoComoProfesional() {
  return (
    <>
      <Encabezado navegacion={<NavegacionDeCuenta />} />
      <main id="contenido" className="contenido contenido--lectura pedido-como-profesional">
        <h1>Pedido como profesional</h1>
        <Suspense>
          <PedidoComoProfesional />
        </Suspense>
      </main>
    </>
  );
}
