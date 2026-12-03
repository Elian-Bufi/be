import type { Metadata } from 'next';
import { Encabezado } from '../../../components/encabezado';
import { NavegacionDeCuenta } from '../../../components/navegacion';
import { InicioDeLaPersona } from './inicio-de-la-persona';

export const metadata: Metadata = { title: 'Inicio · BE' };

/**
 * Website `/account/home` — el Inicio de la persona (DL-211; decisión de Dirección del 2026-12-02). Vive bajo `/account`,
 * como todo el espacio de la persona (DL-025), y pasa por «Antes de seguir» con el resto.
 */
export default function PaginaDeInicioDeLaPersona() {
  return (
    <>
      <Encabezado navegacion={<NavegacionDeCuenta />} />
      <main id="contenido" className="contenido">
        <h1>Inicio</h1>
        <InicioDeLaPersona />
      </main>
    </>
  );
}
