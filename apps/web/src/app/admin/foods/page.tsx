import type { Metadata } from 'next';
import { COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION } from '@be/domain';
import { Suspense } from 'react';
import { PuertaAdministrativa } from '../puerta';
import { ConsolaDeAlimentos } from './alimentos-para-revisar';

export const metadata: Metadata = { title: 'Alimentos · Administración · BE' };

/**
 * Website `/admin/foods`: los alimentos del catálogo de BE. Desde DL-215 (pedido de Dirección del 2026-12-02), tres vistas,
 * con la vista en la dirección (`?vista=`): el catálogo de BE, con su alta, sus cambios y su baja (por omisión); y la
 * revisión de lo que los profesionales cargaron a mano (DL-180, NUA-04): agrupado por nombre parecido, con «Sumar al
 * canon» (NUA-D15 y D16), y una por una.
 */
export default function PaginaDeAlimentos() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <h1>{COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION.titulo}</h1>
        <p className="bajada">{COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION.bajada}</p>
        <Suspense fallback={null}>
          <ConsolaDeAlimentos />
        </Suspense>
      </PuertaAdministrativa>
    </main>
  );
}
