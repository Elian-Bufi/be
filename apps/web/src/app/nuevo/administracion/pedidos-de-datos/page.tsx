import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { PedidosDeDatos } from './pedidos';

export const metadata: Metadata = { title: 'Pedidos de datos · Administración · BE' };

export default function PaginaDePedidosDeDatos() {
  return (
    <Suspense fallback={<Cargando />}>
      <PedidosDeDatos />
    </Suspense>
  );
}
