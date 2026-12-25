import type { Metadata } from 'next';
import { EnLaAnterior } from './en-la-anterior';

export const metadata: Metadata = { title: 'Ficha · BE' };

export default function PaginaGeneralDeLaFicha() {
  return <EnLaAnterior />;
}
