import type { Metadata } from 'next';
import { EnLaAnterior } from '../en-la-anterior';

export const metadata: Metadata = { title: 'Nutrición · BE' };

export default function PaginaDeNutricion() {
  return <EnLaAnterior area="nutricion" />;
}
