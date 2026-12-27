import type { Metadata } from 'next';
import { Ayuda } from './ayuda';

export const metadata: Metadata = { title: 'Ayuda · BE' };

/** Website `/nuevo/ayuda`: cómo se hace cada cosa, con un buscador, y a quién escribirle. */
export default function PaginaDeLaAyuda() {
  return <Ayuda />;
}
