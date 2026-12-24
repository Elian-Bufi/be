import type { Metadata } from 'next';
import { AlComienzo } from './al-comienzo';

export const metadata: Metadata = { title: 'BE' };

/** Website `/nuevo`: el comienzo de la versión nueva. Hoy lleva a Plantillas, la primera pantalla que se pasó. */
export default function ComienzoDeLaVersionNueva() {
  return <AlComienzo />;
}
