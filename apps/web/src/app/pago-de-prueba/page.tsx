import type { Metadata } from 'next';
import { Encabezado } from '../../components/encabezado';
import { PagoDePrueba } from './pago-de-prueba';

export const metadata: Metadata = { title: 'Pago simulado · BE' };

/**
 * Website `/pago-de-prueba` (WP-SUSCRIPCIONES, DL-206; SUS-D06): la página que hace de Mercado Pago mientras el ambiente
 * no tiene credenciales. Sin sesión: el id aleatorio del enlace es la autorización, como el de Mercado Pago. Se abre desde
 * el QR o el enlace de «Tu suscripción»; aprobar o rechazar no mueve dinero.
 */
export default function PaginaDelPagoDePrueba() {
  return (
    <>
      <Encabezado />
      <main id="contenido" className="contenido">
        <PagoDePrueba />
      </main>
    </>
  );
}
