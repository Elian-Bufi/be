'use client';

/**
 * DL-236 · en una revisión registrada con informe, los caminos a sus salidas (la presentación, el recap y el PDF), cada
 * una en una pestaña nueva. Aparte del armado para no bajar los gráficos en la lista de revisiones.
 */
import { hrefDeLaSalida, type Salida } from './salidas-reglas';

const ENLACES: readonly { readonly salida: Salida; readonly texto: string }[] = [
  { salida: 'presentacion', texto: 'Presentar' },
  { salida: 'recap', texto: 'Armar el recap' },
  { salida: 'pdf', texto: 'Descargar PDF' },
];

export function EnlacesALasSalidas({ asesoradoId, reviewId, version, area }: { asesoradoId: string; reviewId: string; version: number; area: 'nutrition' | 'training' }) {
  return (
    <p className="acciones acciones--izquierda" data-salidas-del-informe>
      <span className="nota">Informe{version > 1 ? `, versión ${version}` : ''}:</span>
      {ENLACES.map((e) => (
        <a key={e.salida} className="boton boton--secundario boton--compacto" href={hrefDeLaSalida(e.salida, asesoradoId, reviewId, area)} target="_blank" rel="noopener" data-abrir-salida={e.salida}>
          {e.texto}
        </a>
      ))}
    </p>
  );
}
