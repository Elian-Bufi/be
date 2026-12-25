import type { Metadata } from 'next';
import { EnLaAnterior } from '../en-la-anterior';

export const metadata: Metadata = { title: 'Entrenamiento · BE' };

export default function PaginaDeEntrenamiento() {
  return <EnLaAnterior area="entrenamiento" />;
}
