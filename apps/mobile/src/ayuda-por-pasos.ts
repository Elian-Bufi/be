/**
 * La ayuda por pasos de la APK (pedido de Dirección del 2026-12-01: «no un video, una explicación por secciones»), como
 * lógica pura, sin React: la usan la pieza `AyudaPorPasos` de `ui.tsx` y la prueba `ayuda-por-pasos.test.ts`.
 *
 * - **Va adentro del mismo (?) plegado** que las demás ayudas (`Ayuda`, variante «ayuda» del desplegable común): empieza
 *   cerrada y, abierta, muestra un paso a la vez, «Paso 1 de 3», su título y su texto, con «Anterior» y «Siguiente».
 * - **De 2 a 3 pasos**, cada uno con título y texto (`sonPasosValidos`): una acción contada en partes, no un manual.
 * - **Los bordes no se pasan:** en el primero, «Anterior» queda deshabilitado; en el último, «Siguiente» pasa a «Listo»,
 *   que pliega la ayuda y la deja en el paso 1 para la próxima vez. Plegarla desde el encabezado no pierde el paso.
 * - **TalkBack lee el paso entero** («Paso 1 de 3: título. texto», `etiquetaDelPaso`), y lo vuelve a leer al cambiar.
 * - **Abrirla no escribe nada:** el estado vive en la pantalla, como el de cualquier desplegable (`desplegable.ts`).
 */

/** Un paso de la ayuda: un título corto y una o dos frases. */
export interface PasoDeAyuda {
  readonly titulo: string;
  readonly texto: string;
}

export const MINIMO_DE_PASOS = 2;
export const MAXIMO_DE_PASOS = 3;

export const TEXTOS_DE_LA_AYUDA_POR_PASOS = {
  anterior: 'Anterior',
  siguiente: 'Siguiente',
  listo: 'Listo',
  paso: (n: number, total: number) => `Paso ${n} de ${total}`,
} as const;

/** Si una lista de pasos sirve para la ayuda: de 2 a 3, cada uno con título y texto. */
export function sonPasosValidos(pasos: readonly PasoDeAyuda[]): boolean {
  return pasos.length >= MINIMO_DE_PASOS && pasos.length <= MAXIMO_DE_PASOS && pasos.every((p) => p.titulo.trim() !== '' && p.texto.trim() !== '');
}

/** Lo que guarda la pantalla: si la ayuda está abierta y en qué paso (desde 0). */
export interface EstadoDeLaAyuda {
  readonly abierta: boolean;
  readonly indice: number;
}

export const AYUDA_PLEGADA: EstadoDeLaAyuda = { abierta: false, indice: 0 };

export type AccionDeLaAyuda = { readonly tipo: 'alternar' } | { readonly tipo: 'anterior' } | { readonly tipo: 'siguiente' } | { readonly tipo: 'listo' };

/** Un índice dentro de los pasos: nunca antes del primero ni después del último. */
export function indiceDelPaso(indice: number, total: number): number {
  if (total <= 0 || !Number.isFinite(indice)) return 0;
  return Math.min(Math.max(Math.trunc(indice), 0), total - 1);
}

/**
 * El estado tras una acción. «Anterior» y «Siguiente» no salen de los bordes; «Listo» solo vale en el último paso, y pliega
 * la ayuda en el paso 1. Tocar el encabezado la abre o la pliega sin cambiar de paso. Lo que no cambia nada devuelve el
 * mismo estado, así la pantalla no se vuelve a dibujar.
 */
export function ayudaTras(estado: EstadoDeLaAyuda, accion: AccionDeLaAyuda, total: number): EstadoDeLaAyuda {
  const indice = indiceDelPaso(estado.indice, total);
  switch (accion.tipo) {
    case 'alternar':
      return { abierta: !estado.abierta, indice };
    case 'anterior':
      return indice > 0 ? { ...estado, indice: indice - 1 } : estado;
    case 'siguiente':
      return indice < total - 1 ? { ...estado, indice: indice + 1 } : estado;
    case 'listo':
      return indice === total - 1 ? AYUDA_PLEGADA : estado;
  }
}

/** Lo que muestra el paso a la vista: el contador, los dos botones y los puntitos (el lleno es el paso a la vista). */
export interface ControlesDelPaso {
  readonly contador: string;
  readonly anterior: { readonly texto: string; readonly habilitado: boolean };
  readonly siguiente: { readonly texto: string; readonly accion: 'siguiente' | 'listo' };
  readonly puntos: readonly boolean[];
}

export function controlesDelPaso(indice: number, total: number): ControlesDelPaso {
  const i = indiceDelPaso(indice, total);
  const ultimo = i === total - 1;
  const T = TEXTOS_DE_LA_AYUDA_POR_PASOS;
  return {
    contador: T.paso(i + 1, total),
    anterior: { texto: T.anterior, habilitado: i > 0 },
    siguiente: ultimo ? { texto: T.listo, accion: 'listo' } : { texto: T.siguiente, accion: 'siguiente' },
    puntos: Array.from({ length: total }, (_, k) => k === i),
  };
}

/** Una frase que termina en punto: el título se lee como frase antes del texto. */
const conPunto = (t: string): string => (/[.!?…:]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/** Lo que dice TalkBack del paso a la vista: «Paso 1 de 3: Elegí la comida. Tocá …». */
export function etiquetaDelPaso(indice: number, pasos: readonly PasoDeAyuda[]): string {
  const i = indiceDelPaso(indice, pasos.length);
  const paso = pasos[i];
  if (!paso) return '';
  return `${TEXTOS_DE_LA_AYUDA_POR_PASOS.paso(i + 1, pasos.length)}: ${conPunto(paso.titulo)} ${paso.texto.trim()}`;
}
