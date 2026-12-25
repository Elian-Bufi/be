import type { Metadata } from 'next';
import { EnLaAnterior } from '../en-la-anterior';

export const metadata: Metadata = { title: 'Antropometría · BE' };

export default function PaginaDeAntropometria() {
  return <EnLaAnterior area="antropometria" />;
}
