'use client';

/** La mesa todavía no se pasó: el camino al editor de la versión anterior, con la misma persona. */
import { useSearchParams } from 'next/navigation';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import type { Mesa } from './rutas';

export function LaMesaDeAntes({ mesa }: { mesa: Mesa }) {
  const id = useSearchParams().get('id');
  const href = id ? `/pro/advisees/${mesa === 'comidas' ? 'nutrition' : 'training'}?id=${encodeURIComponent(id)}&vista=plan` : '/pro/templates';
  return (
    <div className="be-vacio">
      <p>El plan todavía se arma en la versión anterior.</p>
      <Enlace href={href} className="be-boton be-boton--secundario">
        Abrirla
        <Icono nombre="abrir" tamano={15} />
        <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
      </Enlace>
    </div>
  );
}
