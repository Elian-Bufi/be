'use client';

/**
 * El recordatorio llega por WhatsApp, que también se abre en una computadora: ahí «Abrir BE» no abre nada. Entonces se ofrece esta misma
 * dirección como código, para seguir en el teléfono. No se sabe hasta estar en el navegador, y en un teléfono no aparece.
 */
import { useEffect, useState } from 'react';
import { CodigoQr } from '../../components/codigo-qr';

const LEYENDA = 'Si estás en una computadora, escaneá este código con la cámara de tu teléfono.';

export function QrParaElTelefono() {
  const [direccion, setDireccion] = useState<string | null>(null);
  useEffect(() => {
    // La tablet de Apple se presenta como una Mac: la delata el dedo.
    const conElDedo = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    if (!conElDedo) setDireccion(window.location.origin + window.location.pathname);
  }, []);
  if (direccion === null) return null;
  return (
    <figure className="invitar__qr">
      <CodigoQr texto={direccion} etiqueta={LEYENDA} tamano={144} />
      <figcaption className="nota">{LEYENDA}</figcaption>
    </figure>
  );
}
