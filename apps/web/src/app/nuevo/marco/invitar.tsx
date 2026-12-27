'use client';

/** «Invitar a alguien» y «Pedir un vínculo», iguales en todas las pantallas que los ofrecen: abren la ventana del marco. */
import { Icono } from '../../../components/icono';
import { useAbrir } from './abrir';

export function InvitarAAlguien() {
  const { abrir } = useAbrir();
  return (
    <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => abrir({ que: 'invitar' })}>
      <Icono nombre="mas" tamano={18} />
      Invitar a alguien
    </button>
  );
}

export function PedirUnVinculo() {
  const { abrir } = useAbrir();
  return (
    <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => abrir({ que: 'pedir' })}>
      Pedir un vínculo
    </button>
  );
}
