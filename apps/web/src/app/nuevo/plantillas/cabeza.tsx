/**
 * La cabeza de las tres páginas de Plantillas —de entrenamiento, de comidas y tus habituales—: el título, el paso de una a
 * otra y, a la derecha, lo que se puede hacer en cada una.
 */
import type { ReactNode } from 'react';
import { SegmentoDePaginas } from '../piezas/segmento';

export const PAGINAS_DE_PLANTILLAS = [
  { href: '/nuevo/plantillas', texto: 'Entrenamiento', quienVe: 'Las tuyas solo las ves vos.' },
  { href: '/nuevo/plantillas/comidas', texto: 'Comidas', quienVe: 'Las tuyas solo las ves vos.' },
  { href: '/nuevo/plantillas/habituales', texto: 'Habituales', quienVe: 'Tus habituales solo los ves vos.' },
] as const;

export function CabezaDePlantillas({ actual, children }: { actual: (typeof PAGINAS_DE_PLANTILLAS)[number]['href']; children?: ReactNode }) {
  return (
    <header className="be-cabeza">
      <h1>Plantillas</h1>
      <SegmentoDePaginas etiqueta="Qué plantillas" paginas={PAGINAS_DE_PLANTILLAS} actual={actual} />
      <p className="be-nota">{PAGINAS_DE_PLANTILLAS.find((p) => p.href === actual)?.quienVe}</p>
      {children ? <div className="be-cabeza__acciones">{children}</div> : null}
    </header>
  );
}
