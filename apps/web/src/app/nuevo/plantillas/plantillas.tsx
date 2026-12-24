'use client';

/**
 * Plantillas de entrenamiento: la lista o una abierta, según la dirección. Son la misma página (el sitio se exporta sin
 * servidor y no hay una ruta por plantilla): ir de una a otra no vuelve a pedir lo que ya se leyó, y «atrás» vuelve a la
 * lista con sus filtros.
 */
import { useSearchParams } from 'next/navigation';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { PlantillaDeBeAbierta, PlantillaPropiaAbierta } from './abierta';
import { ListaDePlantillas } from './lista';

export const RUTA_DE_PLANTILLAS = '/nuevo/plantillas';

export function PlantillasDeEntrenamiento() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DE_PLANTILLAS);
  const { sesion } = useSesion();
  const parametros = useSearchParams();
  if (!token || !sesion) return <EsperandoSesion />;
  const comunes = { token, identidadId: sesion.identidadId, sesionPerdida, parametros };
  const [propia, deBe] = [parametros.get('plantilla'), parametros.get('be')];
  // La clave: de una plantilla a otra no queda nada de lo que se estaba mirando en la anterior.
  if (propia) return <PlantillaPropiaAbierta key={propia} templateId={propia} {...comunes} />;
  if (deBe) return <PlantillaDeBeAbierta key={deBe} clave={deBe} {...comunes} />;
  return <ListaDePlantillas {...comunes} />;
}
