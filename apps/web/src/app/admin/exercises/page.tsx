import type { Metadata } from 'next';
import { COPY_EJERCICIOS_EN_ADMINISTRACION as C } from '@be/domain';
import { PuertaAdministrativa } from '../puerta';
import { EjerciciosDeTodosEnAdministracion } from './ejercicios-de-todos';

export const metadata: Metadata = { title: 'Ejercicios · Administración · BE' };

/**
 * Website `/admin/exercises` (DL-207, pedido de Dirección del 2026-12-01): los ejercicios del catálogo de todos, para darlos
 * de alta, cambiarlos y darlos de baja sin borrar nada.
 */
export default function PaginaDeLosEjercicios() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <h1>{C.titulo}</h1>
        <p className="bajada">{C.bajada}</p>
        <EjerciciosDeTodosEnAdministracion />
      </PuertaAdministrativa>
    </main>
  );
}
