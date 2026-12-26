'use client';

/**
 * Lo que se guarda de una revisión: registrarla (API-NUT-18, API-TRN-22) y aplicarla (API-NUT-20, API-TRN-24). Son dos actos: registrar
 * deja escrito lo que se decidió y aplicar lo hace.
 * - **La clave de cada intento vive en la pestaña,** no en la ventana que lo mandó: si se corta la conexión, cerrarla y volver a tocar
 *   el botón manda lo mismo con la misma clave, y BE no lo hace dos veces.
 */
import type { Revision, RevisionDeEntrenamiento } from '@be/domain';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto } from '../../../lib/intento';
import type { AreaConRevision } from '../personas/ficha/revisiones/lectura';
import type { CuerpoDelRegistro } from '../personas/ficha/revisiones/mesa/reglas';
import { insistir } from './guardar';

const claves = new Map<string, string>();
alSalirDeLaSesion(() => claves.clear());

/** Manda con la clave de ese intento. Con una respuesta definitiva, el próximo es otro intento. */
async function conSuClave<T>(que: string, mandar: (clave: string) => Promise<Resultado<T>>): Promise<Resultado<T>> {
  const clave = claves.get(que) ?? nuevaClaveDeIdempotencia();
  claves.set(que, clave);
  const r = await insistir(() => mandar(clave));
  if (!esIncierto(r)) claves.delete(que);
  return r;
}

/** `sobreElBorrador`: usar el borrador del plan que ya estaba abierto. Es otro pedido. */
export const aplicarLaRevision = (token: string, area: AreaConRevision, id: string, sobreElBorrador: boolean) =>
  conSuClave(`aplicar|${id}|${sobreElBorrador}`, (clave) => (area === 'nutricion' ? api.aplicarRevision(token, id, clave, sobreElBorrador) : api.aplicarRevisionDeEntrenamiento(token, id, clave, sobreElBorrador)));

/** `intento`: cuál es. El que quedó sin respuesta se repite tal cual, aunque se haya vuelto a armar la pantalla. */
export const registrarLaRevision = (token: string, area: AreaConRevision, personaId: string, cuerpo: CuerpoDelRegistro, intento: string): Promise<Resultado<{ readonly data: Revision | RevisionDeEntrenamiento }>> =>
  conSuClave(`registrar|${intento}`, (clave): Promise<Resultado<{ readonly data: Revision | RevisionDeEntrenamiento }>> => (area === 'nutricion' ? api.registrarRevision(token, personaId, cuerpo as Parameters<typeof api.registrarRevision>[2], clave) : api.registrarRevisionDeEntrenamiento(token, personaId, cuerpo as Parameters<typeof api.registrarRevisionDeEntrenamiento>[2], clave)));
