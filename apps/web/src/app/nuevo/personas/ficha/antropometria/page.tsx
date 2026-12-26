import type { Metadata } from 'next';
import { Antropometria } from './antropometria';
import './antropometria.css';
import './fotos.css';
import './toma.css';

export const metadata: Metadata = { title: 'Antropometría · BE' };

export default function Pagina() {
  return <Antropometria />;
}
