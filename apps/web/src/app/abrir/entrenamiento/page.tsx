import type { Metadata } from 'next';
import { tarjeta } from '../../../lib/tarjeta';
import { AbrirBe } from '../abrir-be';

export const metadata: Metadata = { title: 'Abrí BE en tu teléfono · BE', ...tarjeta('Abrí BE en tu teléfono', 'Lo que te toca hoy, en la app de BE.'), robots: { index: false, follow: false } };

/** Website /abrir/entrenamiento: el enlace del recordatorio del área; abre la app en su pantalla principal. */
export default function Abrir() {
  return <AbrirBe area="entrenamiento" />;
}