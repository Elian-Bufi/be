'use client';

/**
 * El recordatorio llega por WhatsApp, que también se abre en una computadora o en un iPhone: ahí «Abrir BE» no abre nada. En la computadora
 * se ofrece esta misma dirección como código, para seguir en el teléfono; en un iPhone se dice que la app es para Android. No se sabe hasta
 * estar en el navegador: mientras tanto va lo del teléfono (`children`).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { COPY_INVITACION } from '@be/domain';
import { CodigoQr } from '../../components/codigo-qr';
import { direccionParaSeguir, queAparato, type Aparato } from '../../lib/que-aparato';

const LEYENDA = 'Escaneá este código con la cámara de tu teléfono y seguí ahí.';

export function SegunElAparato({ children }: { readonly children: ReactNode }) {
  const [donde, setDonde] = useState<{ aparato: Aparato; direccion: string } | null>(null);
  useEffect(() => {
    setDonde({ aparato: queAparato(navigator.userAgent, navigator.maxTouchPoints), direccion: direccionParaSeguir(window.location) });
  }, []);
  if (donde?.aparato === 'otro-telefono') return <p>{COPY_INVITACION.soloAndroid}</p>;
  if (donde?.aparato !== 'computadora') return <>{children}</>;
  return (
    <figure className="invitar__qr">
      <CodigoQr texto={donde.direccion} etiqueta={LEYENDA} />
      <figcaption>{LEYENDA}</figcaption>
    </figure>
  );
}
