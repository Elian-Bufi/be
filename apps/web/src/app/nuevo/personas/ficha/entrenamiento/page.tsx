import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Entrenamiento } from './entrenamiento';
import '../general/banda.css';
import './entrenamiento.css';
import './trabajo.css';

export const metadata: Metadata = { title: 'Entrenamiento · BE' };

export default function PaginaDeEntrenamiento() {
  return (
    <Suspense>
      <Entrenamiento />
    </Suspense>
  );
}
