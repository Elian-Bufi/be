/**
 * La guía de la primera vez (maqueta de la app aprobada por Dirección el 2026-12-03, sección 8 «La ayuda»). Es la lógica
 * pura, sin React: la usa la pieza `guia-de-la-primera-vez.tsx` y la prueba `guia-de-la-primera-vez.test.ts`.
 *
 * - **Solo en las pantallas principales**: las de la barra y sus pestañas (decisión de Dirección del 2026-12-03). El
 *   resto queda con el (?) de la cabecera.
 * - **La primera vez que la persona entra**, la pantalla muestra un ejemplo con datos genéricos, con la marca «Ejemplo» y
 *   el aviso «Estos no son tus datos: así se trabaja en esta pantalla» (la pieza de DL-211), y una guía de pasos que
 *   resalta un sector por vez, con «Siguiente» y «Saltear».
 * - **El último paso señala el (?)** de la cabecera: «Siempre tenés esta ayuda acá».
 * - **Se ve una sola vez por pantalla**: queda guardado en el teléfono, como «Ocultar ejemplos». Si el teléfono no deja
 *   leer lo guardado, la guía no se muestra: mejor no verla que verla cada vez. El (?) tiene «Ver la guía de nuevo».
 * - Ubica, no califica (TEST-PRJ-009): ni cumplimiento, ni adherencia, ni puntajes.
 */
import type { AlmacenDeTexto } from './descanso-automatico';

/** A qué apunta un paso: un sector del ejemplo, por su nombre, o el (?) de la cabecera. */
export type ObjetivoDelPaso = string;
export const OBJETIVO_DE_LA_AYUDA = 'ayuda-de-la-cabecera';

export interface PasoDeLaGuia {
  readonly titulo: string;
  readonly texto: string;
  readonly objetivo: ObjetivoDelPaso;
}

export const TEXTOS_DE_LA_GUIA = {
  aviso: 'Estos no son tus datos: así se trabaja en esta pantalla.',
  saltear: 'Saltear',
  siguiente: 'Siguiente',
  entendido: 'Entendido',
  verDeNuevo: 'Ver la guía de nuevo',
  paso: (n: number, total: number) => `Paso ${n} de ${total}`,
  /** El último paso de todas las guías: señala el (?) de la cabecera. */
  final: { titulo: 'Siempre tenés esta ayuda acá', texto: 'Tocá el ? de arriba para ver cómo se usa esta pantalla y, si querés, recorrer esta guía otra vez.' },
} as const;

/** Los pasos de una guía con el último, el del (?), al final. */
export function pasosConElFinal(pasos: readonly PasoDeLaGuia[]): readonly PasoDeLaGuia[] {
  return [...pasos, { ...TEXTOS_DE_LA_GUIA.final, objetivo: OBJETIVO_DE_LA_AYUDA }];
}

/** Dónde está la guía: el paso a la vista (desde 0), o terminada. */
export type EstadoDeLaGuia = { readonly tipo: 'EN_CURSO'; readonly indice: number } | { readonly tipo: 'TERMINADA' };
export const GUIA_AL_EMPEZAR: EstadoDeLaGuia = { tipo: 'EN_CURSO', indice: 0 };

export type AccionDeLaGuia = 'siguiente' | 'saltear';

/** «Siguiente» avanza; en el último paso («Entendido»), termina. «Saltear» termina en cualquier paso. */
export function guiaTras(estado: EstadoDeLaGuia, accion: AccionDeLaGuia, total: number): EstadoDeLaGuia {
  if (estado.tipo === 'TERMINADA' || total <= 0) return { tipo: 'TERMINADA' };
  if (accion === 'saltear') return { tipo: 'TERMINADA' };
  const indice = Math.min(Math.max(0, Math.trunc(estado.indice)), total - 1);
  return indice >= total - 1 ? { tipo: 'TERMINADA' } : { tipo: 'EN_CURSO', indice: indice + 1 };
}

/** Lo que muestra el globo de un paso: el contador, el botón de avanzar, si va «Saltear» y los puntitos. */
export function controlesDeLaGuia(indice: number, total: number): { readonly contador: string; readonly avanzar: string; readonly conSaltear: boolean; readonly puntos: readonly boolean[] } {
  const i = Math.min(Math.max(0, indice), Math.max(0, total - 1));
  const ultimo = i === total - 1;
  return {
    contador: TEXTOS_DE_LA_GUIA.paso(i + 1, total),
    avanzar: ultimo ? TEXTOS_DE_LA_GUIA.entendido : TEXTOS_DE_LA_GUIA.siguiente,
    // En el último ya no hay qué saltear: «Entendido» cierra.
    conSaltear: !ultimo,
    puntos: Array.from({ length: total }, (_, k) => k === i),
  };
}

/** Lo que lee TalkBack del paso: «Paso 2 de 4: Elegí qué mirar. Tocá Peso…». */
export function etiquetaDelPasoDeLaGuia(indice: number, pasos: readonly PasoDeLaGuia[]): string {
  const paso = pasos[indice];
  if (!paso) return '';
  const titulo = /[.!?…:]$/.test(paso.titulo.trim()) ? paso.titulo.trim() : `${paso.titulo.trim()}.`;
  return `${TEXTOS_DE_LA_GUIA.paso(indice + 1, pasos.length)}: ${titulo} ${paso.texto.trim()}`;
}

// ─── Dónde va el globo ──────────────────────────────────────────────────────────────────────────────────────────────

export interface Rectangulo {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

/**
 * El globo va debajo del sector si entra; si no, arriba; y si tampoco, abajo de todo. Nunca tapa el sector resaltado
 * cuando hay lugar. Devuelve el borde de arriba del globo.
 */
export function lugarDelGlobo(foco: Rectangulo | null, altoDelGlobo: number, altoDeLaPantalla: number, margen = 12): number {
  if (!foco) return Math.max(margen, (altoDeLaPantalla - altoDelGlobo) / 2);
  const abajo = foco.y + foco.alto + margen;
  if (abajo + altoDelGlobo <= altoDeLaPantalla - margen) return abajo;
  const arriba = foco.y - margen - altoDelGlobo;
  if (arriba >= margen) return arriba;
  return Math.max(margen, altoDeLaPantalla - margen - altoDelGlobo);
}

// ─── Lo guardado en el teléfono ─────────────────────────────────────────────────────────────────────────────────────

export const CLAVE_DE_LAS_GUIAS = 'be:guias-vistas';

/** Lo guardado: una lista de claves de pantalla. Cualquier otra cosa se lee como «ninguna vista». */
export function guiasVistasSegun(texto: string | null): ReadonlySet<string> {
  if (!texto) return new Set();
  try {
    const v: unknown = JSON.parse(texto);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export interface RegistroDeGuias {
  /** Lee lo guardado. Si el teléfono no deja leer, ninguna guía se muestra (se toman todas por vistas). */
  leer(): Promise<void>;
  /** Si la guía de esa pantalla ya se vio; `null` hasta leer lo guardado (mientras tanto, no se muestra). */
  vista(clave: string): boolean | null;
  /** La guía se terminó o se salteó: no vuelve a aparecer sola. */
  marcarVista(clave: string): Promise<boolean>;
  /** «Ver la guía de nuevo»: vuelve a aparecer en esa pantalla. */
  olvidar(clave: string): Promise<boolean>;
  suscribir(alCambiar: () => void): () => void;
  /** Cambia con cada cambio: para `useSyncExternalStore`. */
  version(): number;
}

export function crearRegistroDeGuias(almacen: AlmacenDeTexto): RegistroDeGuias {
  let vistas: Set<string> | null = null;
  // Si no se pudo leer, todas cuentan como vistas: la guía no aparece cada vez.
  let todasVistas = false;
  let version = 0;
  const oyentes = new Set<() => void>();
  const avisar = () => {
    version += 1;
    for (const o of oyentes) o();
  };
  const guardar = async (): Promise<boolean> => {
    try {
      await almacen.setItem(CLAVE_DE_LAS_GUIAS, JSON.stringify([...(vistas ?? [])].sort()));
      return true;
    } catch {
      return false;
    }
  };
  return {
    async leer() {
      try {
        vistas = new Set(guiasVistasSegun(await almacen.getItem(CLAVE_DE_LAS_GUIAS)));
      } catch {
        vistas = new Set();
        todasVistas = true;
      }
      avisar();
    },
    vista(clave) {
      if (vistas === null) return null;
      return todasVistas || vistas.has(clave);
    },
    async marcarVista(clave) {
      vistas = new Set([...(vistas ?? []), clave]);
      avisar();
      return guardar();
    },
    async olvidar(clave) {
      const nuevas = new Set(vistas ?? []);
      nuevas.delete(clave);
      vistas = nuevas;
      todasVistas = false;
      avisar();
      return guardar();
    },
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => {
        oyentes.delete(alCambiar);
      };
    },
    version: () => version,
  };
}

// ─── La guía de la pantalla que se ve, para «Ver la guía de nuevo» ──────────────────────────────────────────────────

/** Una pila, como la de la ayuda de la cabecera: la última pantalla montada con guía es la que se ve. */
const pila: { readonly id: number; readonly clave: string }[] = [];
const oyentesDeLaPila = new Set<() => void>();
let versionDeLaPila = 0;
let contador = 0;

export function registrarGuiaDeLaPantalla(clave: string): () => void {
  const id = ++contador;
  pila.push({ id, clave });
  versionDeLaPila += 1;
  for (const o of oyentesDeLaPila) o();
  return () => {
    const i = pila.findIndex((x) => x.id === id);
    if (i >= 0) pila.splice(i, 1);
    versionDeLaPila += 1;
    for (const o of oyentesDeLaPila) o();
  };
}

/** La clave de la guía de la pantalla que se ve; `null` si no tiene. */
export const guiaVigente = (): string | null => pila[pila.length - 1]?.clave ?? null;
export const versionDeLaGuiaVigente = (): number => versionDeLaPila;
export function suscribirseALaGuiaVigente(oyente: () => void): () => void {
  oyentesDeLaPila.add(oyente);
  return () => {
    oyentesDeLaPila.delete(oyente);
  };
}
