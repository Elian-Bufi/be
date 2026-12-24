import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { PlantillasDeComidas } from './comidas';

export const metadata: Metadata = { title: 'Plantillas de comidas · BE' };

/** Website `/nuevo/plantillas/comidas`: las plantillas de comidas, y una abierta con `?plantilla=…`. */
export default function PaginaDePlantillasDeComidas() {
  return (
    <Suspense fallback={<Cargando />}>
      <PlantillasDeComidas />
    </Suspense>
  );
}
