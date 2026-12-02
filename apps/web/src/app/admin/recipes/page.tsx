import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PuertaAdministrativa } from '../puerta';
import { RecetasDeAdministracion } from './recetas-de-administracion';

export const metadata: Metadata = { title: 'Recetario de BE · Administración · BE' };

/**
 * Website `/admin/recipes`: el Recetario de BE en Administración. Desde el ABM del Recetario (pedido de Dirección del
 * 2026-12-01), dos vistas: las recetas del recetario (crear, editar, cargar la foto, dar de baja y de alta) y las que
 * propusieron los profesionales (DL-191, REC-08), con su autor y las parecidas, para sumarlas o no.
 */
export default function PaginaDelRecetario() {
  return (
    <main id="contenido" className="contenido contenido--ancho">
      <PuertaAdministrativa>
        <Suspense fallback={null}>
          <RecetasDeAdministracion />
        </Suspense>
      </PuertaAdministrativa>
    </main>
  );
}
