import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Cargando } from '../../../../components/estados';
import { MesaDeEntrenamiento } from './de-una-persona';
import './mesa-entrenamiento.css';

export const metadata: Metadata = { title: 'Plan de entrenamiento · BE' };

export default function PaginaDeLaMesaDeEntrenamiento() {
  return (
    <Suspense
      fallback={
        <div className="be-mesaent">
          <Cargando />
        </div>
      }
    >
      <MesaDeEntrenamiento />
    </Suspense>
  );
}
