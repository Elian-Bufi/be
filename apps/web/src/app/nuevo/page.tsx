import type { Metadata } from 'next';
import { AlComienzo } from './al-comienzo';

export const metadata: Metadata = { title: 'BE' };

/** Website `/nuevo`: el comienzo de la versión nueva. Lleva a Tu semana, la primera pantalla de cada día. */
export default function ComienzoDeLaVersionNueva() {
  return <AlComienzo />;
}
