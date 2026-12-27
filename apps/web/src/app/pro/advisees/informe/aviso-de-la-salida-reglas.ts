/**
 * DL-245 · cuando una salida del informe (la presentación, el PDF o el recap) no se puede abrir: un aviso claro, con qué
 * pasó, qué se puede hacer y el camino de vuelta a la revisión; nunca la página en blanco ni una línea suelta arriba. Sin
 * React, para probarlo solo; el aviso, en `aviso-de-la-salida.tsx`.
 *
 * Caso real (14/12): un informe registrado con una versión más nueva del website traía un dato que esta versión no conocía
 * (`indicated` en la instantánea, DL-244). La API lo devolvía bien, pero el website no lo podía leer
 * (`RESPUESTA_NO_RECONOCIDA`): ahí reintentar no sirve, recargar la página sí (trae la versión nueva).
 */
import type { Resultado } from '@be/domain';
import { motivoDeFalla } from '../../../../lib/fallas';

/** Por qué no se abre una salida. `NO_SE_PUDO_DIBUJAR`: se leyó, pero algo falló al dibujarla. */
export type MotivoDelAviso = 'NO_DISPONIBLE' | 'NO_SE_PUDO_LEER' | 'NO_SE_PUDO_DIBUJAR' | 'RED' | 'SERVICIO' | 'LIMITE' | 'OTRO';

export function motivoDelAviso(r: Resultado<unknown>): MotivoDelAviso {
  if (!r.ok && r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') return 'NO_DISPONIBLE';
  if (!r.ok && r.tipo === 'API' && r.codigo === 'RESPUESTA_NO_RECONOCIDA') return 'NO_SE_PUDO_LEER';
  return motivoDeFalla(r);
}

export interface TextoDelAviso {
  readonly titulo: string;
  readonly texto: string;
  /** Lo que se puede hacer además de volver: reintentar la lectura, recargar la página (trae la versión nueva) o nada. */
  readonly accion: 'REINTENTAR' | 'RECARGAR' | null;
}

const NO_PUDIMOS = 'No pudimos abrir este informe';

export const AVISO_DE_LA_SALIDA: Readonly<Record<MotivoDelAviso, TextoDelAviso>> = {
  NO_DISPONIBLE: { titulo: 'Este informe no está disponible', texto: 'Puede que la revisión no tenga informe o que ya no tengas acceso a esta persona.', accion: null },
  NO_SE_PUDO_LEER: {
    titulo: NO_PUDIMOS,
    texto: 'El informe está guardado, pero trae datos que esta versión de la página todavía no sabe leer. Recargá la página para traer la versión nueva.',
    accion: 'RECARGAR',
  },
  NO_SE_PUDO_DIBUJAR: { titulo: NO_PUDIMOS, texto: 'Algo falló al dibujarlo. El informe está guardado y no se perdió nada: recargá la página.', accion: 'RECARGAR' },
  RED: { titulo: NO_PUDIMOS, texto: 'No hay conexión con BE. Revisá la conexión y reintentá.', accion: 'REINTENTAR' },
  SERVICIO: { titulo: NO_PUDIMOS, texto: 'BE no está disponible en este momento. Reintentá en unos minutos.', accion: 'REINTENTAR' },
  LIMITE: { titulo: NO_PUDIMOS, texto: 'Hubo muchas consultas seguidas. Esperá un minuto y reintentá.', accion: 'REINTENTAR' },
  OTRO: { titulo: NO_PUDIMOS, texto: 'El informe está guardado. Reintentá en un momento.', accion: 'REINTENTAR' },
};

/** El área de la revisión, si la dirección la trae (`&area=nutrition|training`): sin el informe leído, no hay otra forma. */
export type AreaEnLaDireccion = 'nutrition' | 'training';
export const areaDeLaDireccion = (valor: string | null): AreaEnLaDireccion | null => (valor === 'nutrition' || valor === 'training' ? valor : null);

/**
 * De dónde se abrió la salida, si la dirección lo trae (`&de=nuevo`): desde la versión nueva se vuelve a esa revisión en la versión
 * nueva. Sin eso, como siempre.
 */
export const DESDE_LA_VERSION_NUEVA = 'nuevo';
export const vieneDeLaVersionNueva = (valor: string | null): boolean => valor === DESDE_LA_VERSION_NUEVA;
/** La revisión abierta en la versión nueva (la misma dirección que `hrefDeLaRevision` de `nuevo/personas/ficha/rutas.ts`). */
export const hrefDeLaRevisionEnLaNueva = (asesoradoId: string, reviewId: string): string => `/nuevo/personas/ficha/revisiones?${new URLSearchParams({ id: asesoradoId, revision: reviewId })}`;

/** El camino de vuelta: a las revisiones del área, si se sabe; si no, a la ficha de la persona. Desde la versión nueva, a esa revisión ahí. */
export function vueltaDeLaSalida(asesoradoId: string, area: AreaEnLaDireccion | null, enLaNueva: { readonly reviewId: string } | null = null): { readonly href: string; readonly texto: string } {
  if (enLaNueva) return { href: hrefDeLaRevisionEnLaNueva(asesoradoId, enLaNueva.reviewId), texto: 'Volver a la revisión' };
  const id = encodeURIComponent(asesoradoId);
  return area ? { href: `/pro/advisees/${area}?id=${id}&vista=revisiones`, texto: 'Volver a la revisión' } : { href: `/pro/advisees?id=${id}`, texto: 'Volver a la ficha' };
}
