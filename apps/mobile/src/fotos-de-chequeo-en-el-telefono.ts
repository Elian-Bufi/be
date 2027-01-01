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

/**
 * Pedidos de Elián del 21/12 y del 1/1 · la guía de cada pose es el cuerpo de BE, de mujer o de hombre, parado como hay que
 * pararse: de frente, de perfil y de espalda. Lo dibuja `silueta-de-la-pose.tsx`.
 * - **Sin el sexo del perfil** («Prefiero no decirlo», o no se pudo leer): un contorno neutro en las tres. La guía no elige
 *   un cuerpo por la persona (la lámina de Mi evolución sí cae en Hombre, pero ahí es un mapa de medidas, no su pose).
 */
export type FiguraDeLaGuia = `${'MUJER' | 'HOMBRE'}_${'FRENTE' | 'PERFIL' | 'ESPALDA'}`;
export type GuiaDeLaPose = { readonly tipo: 'FIGURA'; readonly figura: FiguraDeLaGuia; readonly sexo: 'MUJER' | 'HOMBRE' } | { readonly tipo: 'CONTORNO' };

const LADO_DE_LA_POSE = { FRONT: 'FRENTE', SIDE: 'PERFIL', BACK: 'ESPALDA' } as const;

export function guiaDeLaPose(pose: PoseDeChequeo, sexo: 'MUJER' | 'HOMBRE' | null): GuiaDeLaPose {
  return sexo === null ? { tipo: 'CONTORNO' } : { tipo: 'FIGURA', figura: `${sexo}_${LADO_DE_LA_POSE[pose]}`, sexo };
}

/** El sexo de la guía, del perfil: Femenino → Mujer, Masculino → Hombre; «Prefiero no decirlo», sin leer o sin dato → `null`. */
export function sexoDeLaGuia(delPerfil: 'FEMENINO' | 'MASCULINO' | 'NO_INDICA' | null | undefined): 'MUJER' | 'HOMBRE' | null {
  return delPerfil === 'FEMENINO' ? 'MUJER' : delPerfil === 'MASCULINO' ? 'HOMBRE' : null;
}

/** Las seis figuras y los contornos comparten el lienzo: 2 de ancho por 3 de alto, con el cuerpo en el 94 % del alto. */
export const LIENZO_DE_LA_GUIA = { proporcion: 2 / 3, cuerpo: 0.94 } as const;

/** El tamaño del dibujo para que el cuerpo mida `altoDelCuerpo` dp. */
export function tamanoDeLaFigura(altoDelCuerpo: number): { readonly ancho: number; readonly alto: number } {
  const alto = Math.round(altoDelCuerpo / LIENZO_DE_LA_GUIA.cuerpo);
  return { ancho: Math.round(alto * LIENZO_DE_LA_GUIA.proporcion), alto };
}

/**
 * Cómo se ve la guía en el visor:
 * - antes de sacar o elegir, **sola**, entera, sobre el fondo de la lámina;
 * - sobre una foto de la cámara, **encima**, solo el contorno, para revisar que la persona quedó dentro;
 * - con una foto de la galería, **de referencia**, chica y arriba: esa foto puede tener otro encuadre, y encima confundiría.
 * Si la persona la ocultó, ninguna (la foto queda sola). La cámara del teléfono no muestra la guía en su visor (es la del
 * sistema, por `expo-image-picker`): la guía dentro del visor pide `expo-camera`, un módulo nativo nuevo.
 */
export type ModoDeLaGuia = 'SOLA' | 'ENCIMA' | 'REFERENCIA' | 'OCULTA';
export function modoDeLaGuia(foto: { readonly origen: 'camara' | 'galeria' } | null, visible: boolean): ModoDeLaGuia {
  if (!visible) return 'OCULTA';
  if (foto === null) return 'SOLA';
  return foto.origen === 'camara' ? 'ENCIMA' : 'REFERENCIA';
}

/** Qué tan opaca va la guía en cada modo. Sobre la foto va solo el contorno, así que la foto se ve entera. */
export const OPACIDAD_DE_LA_GUIA: Readonly<Record<Exclude<ModoDeLaGuia, 'OCULTA'>, number>> = { SOLA: 1, ENCIMA: 0.9, REFERENCIA: 1 };
