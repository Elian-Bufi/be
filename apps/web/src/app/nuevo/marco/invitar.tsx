/**
 * «Invitar a alguien» y «Pedir un vínculo», iguales en todas las pantallas que los ofrecen. Todavía se hacen en la versión anterior: se
 * abren desde acá, y se dice. Al pasarse a la nueva, cambian solo en este archivo.
 */
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { SE_ABRE_EN_LA_ANTERIOR } from './secciones';

/** Dónde están hoy las dos cosas, y también las invitaciones y los pedidos que ya se mandaron. */
export const PARA_INVITAR = '/pro';
export const LOS_PEDIDOS = '/pro#solicitudes-enviadas';

export function InvitarAAlguien() {
  return (
    <Enlace href={PARA_INVITAR} className="be-boton">
      <Icono nombre="mas" tamano={18} />
      Invitar a alguien
      <Icono nombre="abrir" tamano={15} />
      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
    </Enlace>
  );
}

export function PedirUnVinculo() {
  return (
    <Enlace href={PARA_INVITAR} className="be-boton be-boton--secundario">
      Pedir un vínculo
      <Icono nombre="abrir" tamano={15} />
      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
    </Enlace>
  );
}
