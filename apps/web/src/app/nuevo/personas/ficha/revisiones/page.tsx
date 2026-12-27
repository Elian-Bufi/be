import type { Metadata } from 'next';
import { Revisiones } from './revisiones';
import './revisiones.css';

export const metadata: Metadata = { title: 'Revisiones · BE' };

/** Website `/nuevo/personas/ficha/revisiones`: las revisiones de una persona (`?revision=…` abre una, `?preparar=nutricion` prepara otra) y su bitácora (`?vista=bitacora`). */
export default function PaginaDeRevisiones() {
  return <Revisiones />;
}
