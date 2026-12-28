'use client';

/** «Invitar a alguien», «Pedir un vínculo» y «Primera sesión», iguales en todas las pantallas que los ofrecen: abren la ventana del marco. */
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

/** Solo con alguien que comparta Entrenamiento. */
export function PrimeraSesion() {
  const { abrir } = useAbrir();
  return (
    <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => abrir({ que: 'primera' })}>
      Primera sesión
    </button>
  );
}
