import type { Metadata } from 'next';
import { Novedades } from './novedades';

export const metadata: Metadata = { title: 'Novedades · BE' };

/** Website `/nuevo/novedades`: lo que pasó mientras no estabas. */
export default function PaginaDeNovedades() {
  return <Novedades />;
}
