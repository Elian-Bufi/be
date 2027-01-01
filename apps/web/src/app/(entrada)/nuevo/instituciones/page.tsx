import type { Metadata } from 'next';
import { tarjeta } from '../../../../lib/tarjeta';
import { Arranque } from './arranque';
import { Cobros } from './cobros';
import { Empezar } from './empezar';
import { Equipo } from './equipo';
import { Permanencia } from './permanencia';
import { QuienVeQue } from './quien-ve-que';
import { Salon } from './salon';
import { Sedes } from './sedes';

const TITULO = 'Para instituciones · BE';
const DESCRIPCION = 'BE para gimnasios, estudios, clubes y consultorios: tu equipo, tus sedes y tus máquinas en un mismo lugar, sin abrir la salud de nadie.';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  ...tarjeta(TITULO, DESCRIPCION),
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <main id="contenido">
      <Arranque />
      <Salon />
      <Equipo />
      <Sedes />
      <Cobros />
      <Permanencia />
      <QuienVeQue />
      <Empezar />
    </main>
  );
}
