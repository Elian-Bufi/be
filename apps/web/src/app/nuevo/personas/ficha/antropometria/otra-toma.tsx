'use client';

/**
 * Cargar otra toma. Si hay una empezada, el botón la sigue y al lado se dice cuánto lleva: hay una sola a la vez, y abrir esa sin avisar
 * parecería un error. Si no se pudo saber, tampoco se promete una nueva: al entrar se vuelve a leer.
 */
import { COPY_ANTROPOMETRIA } from '@be/domain';
import { Icono } from '../../../../../components/icono';
import { useEnPreparacion } from '../../../datos/antropometria';
import { useFicha } from '../usar-ficha';

/** `null`: no hay ninguna empezada, o todavía no se sabe. */
export function useLaEmpezada(): { readonly dicha: string | null; readonly boton: string } {
  const { token, sesionPerdida, id } = useFicha();
  const { lectura } = useEnPreparacion(token, id, sesionPerdida);
  if (lectura.tipo === 'falla') return { dicha: COPY_ANTROPOMETRIA.preparacionNoSeLeyo, boton: COPY_ANTROPOMETRIA.prepararOSeguirUnaToma };
  const lleva = lectura.tipo === 'lista' ? lectura.valor.mediciones : null;
  return lleva === null ? { dicha: null, boton: 'Nueva toma' } : { dicha: COPY_ANTROPOMETRIA.hayUnaTomaEnPreparacion(lleva), boton: 'Seguir la toma' };
}

export function OtraToma({ empezada, alCargar }: { empezada: ReturnType<typeof useLaEmpezada>; alCargar: () => void }) {
  return (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={alCargar}>
      <Icono nombre={empezada.dicha === null ? 'mas' : 'borrador'} tamano={18} />
      {empezada.boton}
    </button>
  );
}
