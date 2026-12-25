'use client';

/** Lo que todavía no se pasó a la ficha nueva: se dice, con el camino a la versión anterior de esa misma persona. */
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../marco/secciones';
import { hrefDelArea, hrefDeLaFicha, type Area } from '../lectura';
import { useFicha } from './usar-ficha';

export function EnLaAnterior({ area = null }: { area?: Area | null }) {
  const { id } = useFicha();
  return (
    <div className="be-vacio">
      <p>Esto todavía se ve en la versión anterior.</p>
      <Enlace href={area ? hrefDelArea(id, area) : hrefDeLaFicha(id)} className="be-boton be-boton--secundario">
        Abrirlo
        <Icono nombre="abrir" tamano={15} />
        <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
      </Enlace>
    </div>
  );
}
