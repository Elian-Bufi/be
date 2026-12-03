import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Encabezado } from '../../../components/encabezado';
import { Cargando } from '../../../components/estados';
import { Migas } from '../../../components/migas';
import { NavegacionProfesional } from '../../../components/navegacion';
import { MisRecetas } from './mis-recetas';

export const metadata: Metadata = { title: 'Recetas · BE' };

/** Website `/pro/recipes` — las recetas propias del profesional de Nutrición (DL-119; WP-NUTRICION-RECETAS). */
export default function PaginaDeRecetas() {
  return (
    <>
      <Encabezado navegacion={<NavegacionProfesional />} />
      <main id="contenido" className="contenido contenido--ancho">
        <Migas pasos={[{ texto: 'Espacio profesional', href: '/pro' }, { texto: 'Recetas' }]} />
        <h1>Recetas</h1>
        <Suspense fallback={<Cargando forma="lista" filas={3} />}>
          <MisRecetas />
        </Suspense>
      </main>
    </>
  );
}
