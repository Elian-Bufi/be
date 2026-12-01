import type { Metadata } from 'next';
import { ListaDeProfesionales } from './lista';
import { LoPendiente } from './lo-pendiente-en-pantalla';
import { PuertaAdministrativa } from './puerta';

export const metadata: Metadata = { title: 'Profesionales · Administración · BE' };

/**
 * Website `/admin` — la entrada de la consola y, con el segundo factor vigente, su inicio: lo que espera una acción (con
 * el enlace a cada sección) y, debajo, la lista de profesionales (UC-ADM-01).
 */
export default function PaginaDeAdministracion() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <LoPendiente />
        <ListaDeProfesionales />
      </PuertaAdministrativa>
    </main>
  );
}
