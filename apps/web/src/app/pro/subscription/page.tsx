import type { Metadata } from 'next';
import { Encabezado } from '../../../components/encabezado';
import { Migas } from '../../../components/migas';
import { NavegacionProfesional } from '../../../components/navegacion';
import { TuSuscripcion } from './tu-suscripcion';

export const metadata: Metadata = { title: 'Tu suscripción · BE' };

/**
 * Website `/pro/subscription` (WP-SUSCRIPCIONES, DL-206): el plan del profesional, cobrado con Mercado Pago (también por
 * QR), y su baja de un paso. Se llega desde el menú «Cuenta». La persona que acompaña no paga nada.
 */
export default function PaginaDeTuSuscripcion() {
  return (
    <>
      <Encabezado navegacion={<NavegacionProfesional />} />
      <main id="contenido" className="contenido">
        <Migas pasos={[{ texto: 'Espacio profesional', href: '/pro' }, { texto: 'Tu suscripción' }]} />
        <TuSuscripcion />
      </main>
    </>
  );
}
