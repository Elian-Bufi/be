/** Lo que hace cada punto de partida en un borrador ya abierto, sin React. Todo esto se puede deshacer. */
import { COPY_DESHACER } from '../../../pro/advisees/training/deshacer-del-editor';
import { conLaEstructuraDe, sumarFase } from './cambios';
import type { Punto } from './crear';
import type { Lugar } from './historia';
import type { ComoSeCambia, Hacer } from './usar-borrador';

const nuevoId = () => crypto.randomUUID();
const LA_PRIMERA: Lugar = { fase: 0, micro: null, sesion: 0 };

/** Los nombres y los días de una estructura, en la fase que se mira. Si no hay ninguna fase, primero se suma una. */
export const ponerLaEstructura =
  (preset: Extract<Punto, { tipo: 'estructura' }>['preset'], lugar: Lugar, hoy: string): Hacer =>
  (e) => {
    const c = e.bloques.length > 0 ? conLaEstructuraDe(e, lugar, preset, hoy, nuevoId) : conLaEstructuraDe(sumarFase(e, nuevoId).estado, LA_PRIMERA, preset, hoy, nuevoId);
    // Una plantilla no lleva días: se eligen en el plan de cada persona.
    return e.plantilla ? { ...c, estado: { ...c.estado, agenda: null } } : c;
  };

/** Lo que falta hacerle a un borrador recién nacido. Los demás puntos ya vienen hechos del servidor. */
export const alAbrirCon = (p: Punto | null, hoy: string): { readonly hacer: Hacer; readonly como: ComoSeCambia } | null =>
  p?.tipo === 'estructura' ? { hacer: ponerLaEstructura(p.preset, LA_PRIMERA, hoy), como: { que: COPY_DESHACER.aplicasteElPreset(p.preset.nombre) } } : null;
