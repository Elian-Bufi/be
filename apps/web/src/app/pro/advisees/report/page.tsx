import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PorAsesorado } from '../por-asesorado';
import { SalidasDelInforme } from '../informe/salidas';

export const metadata: Metadata = { title: 'Informe de revisión · BE' };

/**
 * Website `/pro/advisees/report?id=…&review=…&salida=presentacion|pdf|recap` — las salidas del informe de revisión
 * (DL-236): la presentación a pantalla completa, el PDF y el recap. Sin el encabezado: cada salida es la pantalla entera.
 * La persona y la revisión van por query, como el resto de la ficha (DL-041).
 */
export default function PaginaDeLasSalidasDelInforme() {
  return (
    <main id="contenido">
      <Suspense fallback={null}>
        <PorAsesorado>
          <SalidasDelInforme />
        </PorAsesorado>
      </Suspense>
    </main>
  );
}
