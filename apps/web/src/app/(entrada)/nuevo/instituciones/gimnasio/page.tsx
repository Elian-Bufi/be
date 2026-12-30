import type { Metadata } from 'next';
import { Enlace } from '../../../../../components/enlace';
import { ElGimnasio } from './el-gimnasio';

export const metadata: Metadata = {
  title: 'El gimnasio en 3D · BE',
  description: 'Armá tu salón, recorrelo y mirá qué se hace en cada máquina.',
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <main id="contenido" className="be-inst-3d" data-tema="azul-noche">
      <div className="be-inst-3d__arriba">
        <h1>El gimnasio en 3D</h1>
        <Enlace className="be-boton be-boton--secundario be-boton--compacto" href="/nuevo/instituciones">Volver</Enlace>
      </div>
      <ElGimnasio />
    </main>
  );
}
