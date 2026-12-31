import type { Metadata } from 'next';
import { Maquinas } from './maquinas';

export const metadata: Metadata = { title: 'Máquinas · BE' };

/** Website `/nuevo/maquinas` (DL-272): las máquinas de tu gimnasio, cada una con su código. */
export default function PaginaDeMaquinas() {
  return <Maquinas />;
}
