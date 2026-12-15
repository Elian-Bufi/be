/**
 * APK · DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo de la persona, la parte pura (la prueba
 * `fotos-de-chequeo-en-el-telefono.test.ts`). La pantalla que la dibuja es `pantallas/fotos-de-chequeo.tsx`.
 *
 * - **La captura, pose por pose:** frente, perfil y espalda, en ese orden; cada una se saca, se elige de la galería o se
 *   saltea. Un chequeo lleva de una a tres.
 * - **La cámara:** la del teléfono, que no muestra la guía: se ve antes, en BE, y después encima de la foto, para revisar
 *   que la persona quedó dentro. Para sacársela sola, se sugiere el temporizador de esa cámara.
 * - **La fecha:** hoy, o un día anterior (una foto vieja de la galería), hasta un año atrás. Nunca una fecha futura.
 * - **Qué se manda:** API-FCH-02 con la fecha y el medio de cada pose, en el orden de las poses.
 * - **Quién las ve:** lo dice la lista, con los nombres; sin nadie, «Hoy no las ve ningún profesional».
 */
import { COPY_FOTOS_DE_CHEQUEO, LIMITES_DE_FOTOS_DE_CHEQUEO, NOMBRE_DE_LA_POSE, POSES_DE_CHEQUEO, diaSiguiente, diasEntreFechas, enumerarNombres, type GuardarChequeoRequest, type MisFotosDeChequeoResponse, type PoseDeChequeo } from '@be/domain';

const C = COPY_FOTOS_DE_CHEQUEO;

/** La clave de la lectura de API-FCH-01, la misma en «Mi evolución» y en la pantalla: una sola lectura. */
export const CLAVE_DE_LAS_FOTOS = 'fotos-de-chequeo';

/** Una foto elegida para una pose, ya achicada en el teléfono. `mediaId`, cuando ya se subió (un reintento no la sube otra vez). */
export interface FotoDeLaCaptura {
  readonly uri: string;
  readonly ancho: number | null;
  readonly alto: number | null;
  readonly mediaId: string | null;
}

/** Las fotos de un chequeo en curso, por pose (las salteadas no están). */
export type FotosDeLaCaptura = Readonly<Partial<Record<PoseDeChequeo, FotoDeLaCaptura>>>;

/** La pose que sigue a esta, o `null` si era la última (espalda). */
export function poseSiguiente(pose: PoseDeChequeo): PoseDeChequeo | null {
  const i = POSES_DE_CHEQUEO.indexOf(pose);
  return POSES_DE_CHEQUEO[i + 1] ?? null;
}

/** «Perfil · foto 2 de 3». */
export const pasoDeLaPose = (pose: PoseDeChequeo): string => C.paso(POSES_DE_CHEQUEO.indexOf(pose) + 1, POSES_DE_CHEQUEO.length, NOMBRE_DE_LA_POSE[pose]);

/** Cuántas fotos tiene el chequeo en curso. Se guarda con una al menos. */
export const cuantasFotos = (fotos: FotosDeLaCaptura): number => POSES_DE_CHEQUEO.filter((p) => fotos[p]).length;
export const sePuedeGuardar = (fotos: FotosDeLaCaptura): boolean => cuantasFotos(fotos) > 0;

/** Lo que manda API-FCH-02: la fecha y el medio de cada pose, en el orden de las poses. Sin un medio subido, `null`. */
export function pedidoDelChequeo(fecha: string, fotos: FotosDeLaCaptura): GuardarChequeoRequest | null {
  const photos = POSES_DE_CHEQUEO.flatMap((pose) => {
    const f = fotos[pose];
    return f ? [{ pose, mediaId: f.mediaId }] : [];
  });
  if (photos.length === 0 || photos.some((p) => !p.mediaId)) return null;
  return { takenOn: fecha, photos: photos.map((p) => ({ pose: p.pose, mediaId: p.mediaId! })) };
}

/** El día anterior, sin pasar de un año atrás desde hoy; `null` si no hay más atrás. */
export function diaAnterior(fecha: string, hoy: string): string | null {
  const anterior = new Date(Date.parse(`${fecha}T12:00:00.000Z`) - 86_400_000).toISOString().slice(0, 10);
  return diasEntreFechas(anterior, hoy) > LIMITES_DE_FOTOS_DE_CHEQUEO.diasHaciaAtras ? null : anterior;
}

/** El día siguiente, sin pasar de hoy; `null` si ya es hoy. */
export function diaPosterior(fecha: string, hoy: string): string | null {
  return fecha >= hoy ? null : diaSiguiente(fecha);
}

/** Quién las ve hoy, en una línea: los nombres, o que nadie. */
export function quienesLasVen(compartidas: MisFotosDeChequeoResponse['data']['sharedWith']): string {
  return compartidas.length === 0 ? C.noLasVeNadie : C.lasVe(enumerarNombres(compartidas.map((s) => s.professional.displayName)));
}

/** DL-246 · cada cuántos días Inicio recuerda el chequeo, y cuánto lo pospone «Ahora no». */
export const DIAS_ENTRE_CHEQUEOS = 14;

/**
 * DL-246 (pedido de Elián del 14/12) · la tarjeta del chequeo en Inicio, debajo de «Tu día»: aparece cuando toca, no
 * siempre. Toca si nunca hubo un chequeo o si el último fue hace 14 días o más, salvo que la persona la haya pospuesto
 * («Ahora no») hasta una fecha que todavía no llegó. `null`: no se dibuja. `ultimo` y `dias`, para decir cuándo fue el
 * último (`null` si nunca hubo).
 */
export function chequeoEnInicio(chequeos: readonly { readonly takenOn: string }[], hoy: string, pospuestoHasta: string | null): { readonly ultimo: string | null; readonly dias: number | null } | null {
  if (pospuestoHasta !== null && hoy < pospuestoHasta) return null;
  const ultimo = chequeos.reduce<string | null>((u, c) => (u === null || c.takenOn > u ? c.takenOn : u), null);
  if (ultimo === null) return { ultimo: null, dias: null };
  const dias = diasEntreFechas(ultimo, hoy);
  return dias >= DIAS_ENTRE_CHEQUEOS ? { ultimo, dias } : null;
}

/** Hasta cuándo pospone «Ahora no» la tarjeta de Inicio: 14 días desde hoy. */
export function pospuestoDesdeHoy(hoy: string): string {
  let d = hoy;
  for (let i = 0; i < DIAS_ENTRE_CHEQUEOS; i++) d = diaSiguiente(d);
  return d;
}

/** La clave de «Ahora no» en este teléfono, por cuenta. */
export const claveDelChequeoPospuesto = (cuenta: string): string => `be.fotos-de-chequeo.pospuesto.${cuenta}`;

/** Lo que lee TalkBack de una miniatura: la pose y el día. */
export const etiquetaDeLaFoto = (pose: PoseDeChequeo, dia: string): string => C.fotoDe(NOMBRE_DE_LA_POSE[pose], dia);

/** La silueta de cada pose, en un lienzo de 70 × 150: la cabeza y el cuerpo, con o sin el perfil. */
export const SILUETA_DE_LA_POSE: Readonly<Record<PoseDeChequeo, { readonly cabeza: { readonly cx: number; readonly cy: number; readonly r: number }; readonly cuerpo: string; readonly linea: string | null }>> = {
  FRONT: { cabeza: { cx: 35, cy: 18, r: 13 }, cuerpo: 'M14 40h42l6 54h-12l-2 54H22l-2-54H8z', linea: null },
  SIDE: { cabeza: { cx: 37, cy: 18, r: 12 }, cuerpo: 'M28 36h16l5 58h-6l-2 54H31l-2-54h-5z', linea: null },
  // De espalda, la misma silueta con la línea de la columna: ayuda a no confundirla con la de frente.
  BACK: { cabeza: { cx: 35, cy: 18, r: 13 }, cuerpo: 'M14 40h42l6 54h-12l-2 54H22l-2-54H8z', linea: 'M35 40v54' },
};
