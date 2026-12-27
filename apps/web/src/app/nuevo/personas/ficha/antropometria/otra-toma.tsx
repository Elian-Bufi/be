'use client';

/**
 * Cargar otra toma. Si hay una empezada, el botón la sigue y al lado se dice cuánto lleva: abrir esa sin avisar parecería un error. Si se
 * empezaron varias, desde lugares distintos, se dice cuántas son y se sigue la última; las otras se eligen adentro. Si no se pudo saber, tampoco se promete una nueva: al entrar se vuelve a leer.
 */
import { COPY_ANTROPOMETRIA } from '@be/domain';
import { Icono } from '../../../../../components/icono';
import { useEnPreparacion } from '../../../datos/antropometria';
import { useFicha } from '../usar-ficha';
import { enMedidas } from './al-lado-de-la-mesa';

/** `null`: no hay ninguna empezada, o todavía no se sabe. */
export function useLaEmpezada(): { readonly dicha: string | null; readonly boton: string } {
  const { token, sesionPerdida, id } = useFicha();
  const { lectura } = useEnPreparacion(token, id, sesionPerdida);
  if (lectura.tipo === 'falla') return { dicha: COPY_ANTROPOMETRIA.preparacionNoSeLeyo, boton: COPY_ANTROPOMETRIA.prepararOSeguirUnaToma };
  const { mediciones: lleva, cuantas } = lectura.tipo === 'lista' ? lectura.valor : { mediciones: null, cuantas: 0 };
  if (lleva === null) return { dicha: null, boton: 'Nueva toma' };
  return { dicha: cuantas > 1 ? `Hay ${cuantas} tomas empezadas y sin registrar. La última lleva ${enMedidas(lleva)}.` : COPY_ANTROPOMETRIA.hayUnaTomaEnPreparacion(lleva), boton: cuantas > 1 ? 'Seguir la última' : 'Seguir la toma' };
}

export function OtraToma({ empezada, alCargar }: { empezada: ReturnType<typeof useLaEmpezada>; alCargar: () => void }) {
  return (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={alCargar}>
      <Icono nombre={empezada.dicha === null ? 'mas' : 'borrador'} tamano={18} />
      {empezada.boton}
    </button>
  );
}
