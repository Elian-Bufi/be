import type { Metadata } from 'next';
import { Arranque } from './arranque';
import { Cobros } from './cobros';
import { Empezar } from './empezar';
import { Equipo } from './equipo';
import { Permanencia } from './permanencia';
import { QuienVeQue } from './quien-ve-que';
import { Salon } from './salon';
import { Sedes } from './sedes';

export const metadata: Metadata = {
  title: 'Para instituciones · BE',
  description: 'BE para gimnasios, estudios, clubes y consultorios.',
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
