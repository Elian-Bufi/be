'use client';

/**
 * Cargar otra toma. Si hay una empezada, el botón la sigue y al lado se dice cuánto lleva: hay una sola a la vez, y abrir esa sin avisar
 * parecería un error. Si no se pudo saber, tampoco se promete una nueva: al entrar se vuelve a leer.
 * Se carga todavía en la versión anterior.
 */
import { COPY_ANTROPOMETRIA } from '@be/domain';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { useEnPreparacion } from '../../../datos/antropometria';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { useFicha } from '../usar-ficha';
import { hrefDeTomaNueva } from './lectura';

/** `null`: no hay ninguna empezada, o todavía no se sabe. */
export function useLaEmpezada(): { readonly dicha: string | null; readonly boton: string } {
  const { token, sesionPerdida, id } = useFicha();
  const { lectura } = useEnPreparacion(token, id, sesionPerdida);
  if (lectura.tipo === 'falla') return { dicha: COPY_ANTROPOMETRIA.preparacionNoSeLeyo, boton: COPY_ANTROPOMETRIA.prepararOSeguirUnaToma };
  const lleva = lectura.tipo === 'lista' ? lectura.valor.mediciones : null;
  return lleva === null ? { dicha: null, boton: 'Nueva toma' } : { dicha: COPY_ANTROPOMETRIA.hayUnaTomaEnPreparacion(lleva), boton: 'Seguir la toma' };
}

export function OtraToma({ empezada }: { empezada: ReturnType<typeof useLaEmpezada> }) {
  const { id } = useFicha();
  return (
    <Enlace href={hrefDeTomaNueva(id)} className="be-boton">
      <Icono nombre={empezada.dicha === null ? 'mas' : 'borrador'} tamano={18} />
      {empezada.boton}
      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
    </Enlace>
  );
}
