import type { Metadata } from 'next';
import '../general/banda.css';
import '../general/general.css';
import { Nutricion } from './nutricion';
import './nutricion.css';

export const metadata: Metadata = { title: 'Nutrición · BE' };

export default function PaginaDeNutricion() {
  return <Nutricion />;
}
