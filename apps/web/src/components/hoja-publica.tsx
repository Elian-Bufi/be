import type { ReactNode } from 'react';
import { LETRAS_DE_LA_VERSION_NUEVA } from '../letra/letra-de-la-version-nueva';
import '../app/hoja-publica.css';
import { Encabezado } from './encabezado';
import { Pie } from './pie';

/** Las páginas públicas que se leen —la ayuda, los textos legales, las fuentes y «Esta página no existe»—, con la cara nueva. */
export function HojaPublica({ children, campana = true, clase = '' }: { readonly children: ReactNode; readonly campana?: boolean; readonly clase?: string }) {
  return (
    <div className={`cara-publica be-publica ${LETRAS_DE_LA_VERSION_NUEVA}`}>
      <Encabezado campana={campana} />
      <main id="contenido" className={`contenido ${clase}`.trim()}>
        {children}
      </main>
      <Pie />
    </div>
  );
}
