/**
 * El botón del momento: una sola cosa para hacer ahora con esta persona, o ninguna. Cuál es lo decide `accion-de-la-ficha.ts`, la misma
 * regla de la versión anterior; acá se dice adónde lleva en la nueva (`test/nuevo-ficha-cabeza.test.mjs`).
 */
import type { NombreDeIcono } from '@be/domain';
import { accionDeLaFicha, type AccionDeLaFicha } from '../../../../pro/advisees/accion-de-la-ficha';
import { hrefDeFicha, hrefDeLaRevision, hrefDePrepararRevision } from '../rutas';

export interface BotonDelMomento {
  readonly texto: string;
  readonly href: string;
  readonly icono: NombreDeIcono;
}

const ICONO: Readonly<Record<AccionDeLaFicha['tipo'], NombreDeIcono>> = { aplicar: 'aplicar', revisar: 'revision', borrador: 'borrador', empezar: 'plan' };

function adonde(accion: AccionDeLaFicha, personaId: string): string {
  const area = accion.area === 'NUTRICION' ? 'nutricion' : 'entrenamiento';
  if (accion.tipo === 'revisar') return hrefDePrepararRevision(personaId, area);
  const revisionId = accion.tipo === 'aplicar' ? new URLSearchParams(accion.extra).get('revision') : null;
  return revisionId ? hrefDeLaRevision(personaId, revisionId) : hrefDeFicha(personaId, area, 'plan');
}

/** Si ya se está ahí, el botón no va: esa pantalla tiene el suyo. Lo demás que diga la dirección no importa. */
export function yaEstaAhi(href: string, ruta: string, parametros: { readonly get: (clave: string) => string | null }): boolean {
  const [suRuta, suyos] = href.split('?');
  return suRuta === ruta.replace(/\/+$/, '') && [...new URLSearchParams(suyos)].every(([clave, valor]) => parametros.get(clave) === valor);
}

export function botonDelMomento(dominios: Parameters<typeof accionDeLaFicha>[0], hoy: string, personaId: string): BotonDelMomento | null {
  const accion = accionDeLaFicha(dominios, hoy);
  return accion ? { texto: accion.texto, href: adonde(accion, personaId), icono: ICONO[accion.tipo] } : null;
}
