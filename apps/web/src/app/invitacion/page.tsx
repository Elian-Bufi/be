import type { Metadata } from 'next';
import { tarjeta } from '../../lib/tarjeta';
import { Escena } from '../(entrada)/nuevo/entrar/escena';
import { AbrirInvitacion } from './abrir-invitacion';

const DESCRIPCION = 'Un profesional te invitó a hacer tu seguimiento en BE. Abrí la invitación desde tu teléfono.';

export const metadata: Metadata = {
  title: 'Te invitaron a BE · BE',
  description: DESCRIPCION,
  ...tarjeta('Te invitaron a BE', DESCRIPCION),
  robots: { index: false, follow: false },
};

/**
 * Website `/invitacion` (WP-INVITACION; DEUDA_LEGAJO DL-136): donde cae el enlace de una invitación si el teléfono no lo
 * abrió directo en la APK, o si se abrió en una computadora. El token viaja en el fragmento (`#t=`), que el navegador no
 * manda al servidor, y esta página no llama a la API: solo ofrece abrir la app, descargarla o escanear el QR.
 */
export default function Invitacion() {
  return (
    <Escena paraQuienInvitan>
      <AbrirInvitacion />
    </Escena>
  );
}
