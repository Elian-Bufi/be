import type { Metadata } from 'next';
import { Suspense } from 'react';
import isotipo from '../../../marca/isotipo-96.webp';
import { Enlace } from '../../../components/enlace';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../../../letra/letra-de-la-version-nueva';
import { LaMaquina } from './la-maquina';
import { Primero } from './primero';
import '../../nuevo/nuevo.css';
import '../../portada.css';
import './maquina.css';

export const metadata: Metadata = { title: 'Máquina · BE', robots: { index: false, follow: false } };

/**
 * Website `/abrir/maquina?c=…` (DL-272): lo que se abre al escanear el QR de una máquina, o al apoyar el teléfono en su etiqueta. Es
 * pública y pensada para el teléfono: qué se hace ahí, con el cuerpo haciéndolo. Con la app instalada, la misma dirección es suya.
 */
export default function PaginaDeLaMaquina() {
  return (
    <div className={`be po maq ${LETRAS_DE_LA_VERSION_NUEVA}`} data-tema="azul-noche">
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="maq-arriba">
        {/* Sin adelantar la portada: pesa, y con mala señal le saca lugar a la foto. */}
        <Enlace className="be-marca" href="/" aria-label="BE, inicio" prefetch={false}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={isotipo.src} width={30} height={30} alt="" />
          BE
        </Enlace>
      </header>
      <main id="contenido">
        <Suspense fallback={<Primero />}>
          <LaMaquina />
        </Suspense>
      </main>
    </div>
  );
}
