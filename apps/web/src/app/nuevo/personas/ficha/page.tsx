import type { Metadata } from 'next';
import { General } from './general/general';

export const metadata: Metadata = { title: 'Ficha · BE' };

export default function PaginaGeneralDeLaFicha() {
  return <General />;
}
