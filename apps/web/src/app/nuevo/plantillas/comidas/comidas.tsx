'use client';

/** Plantillas de comidas: la lista o una abierta, según la dirección. Son la misma página, como las de entrenamiento. */
import { useSearchParams } from 'next/navigation';
import { EsperandoSesion, useSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { RUTA_DE_COMIDAS } from '../rutas';
import { ComidasAbiertas } from './abierta';
import { ListaDeComidas } from './lista';

export function PlantillasDeComidas() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DE_COMIDAS);
  const { sesion } = useSesion();
  const parametros = useSearchParams();
  if (!token || !sesion) return <EsperandoSesion />;
  const comunes = { token, identidadId: sesion.identidadId, sesionPerdida, parametros };
  const abierta = parametros.get('plantilla');
  // La clave: de una plantilla a otra no queda nada de lo que se había elegido en la anterior.
  return abierta ? <ComidasAbiertas key={abierta} templateId={abierta} {...comunes} /> : <ListaDeComidas {...comunes} />;
}
