import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../components/estados';
import { PlantillasDeEntrenamiento } from './plantillas';

export const metadata: Metadata = { title: 'Plantillas · BE' };

/** Website `/nuevo/plantillas`: las plantillas de entrenamiento, y una abierta con `?plantilla=…` (tuya) o `?be=…` (de BE). */
export default function PaginaDePlantillas() {
  return (
    <Suspense fallback={<Cargando />}>
      <PlantillasDeEntrenamiento />
    </Suspense>
  );
}
