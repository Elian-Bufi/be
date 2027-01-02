'use client';

/** Cómo se toma una medida, en una ventana encima de lo que se estaba haciendo: desde una toma se mira y se sigue cargando. */
import { useState } from 'react';
import { Ventana } from '../piezas/ventana';
import { LaMedida } from './medir';
import { MEDIDAS } from './medidas';

export function ComoSeToma({ clave, alCerrar }: { clave: string; alCerrar: () => void }) {
  const medida = MEDIDAS.find((m) => m.clave === clave);
  const [forma, setForma] = useState<string | null>(null);
  if (!medida) return null;
  return (
    <Ventana titulo={medida.nombre} ancho="grande" alCerrar={alCerrar}>
      <div className="be-clinica be-medir">
        <LaMedida medida={medida} forma={forma} alElegirForma={setForma} />
      </div>
    </Ventana>
  );
}
