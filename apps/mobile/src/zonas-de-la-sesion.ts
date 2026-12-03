/**
 * Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03) · las zonas que trabaja una sesión, para la silueta chica de
 * su tarjeta (de frente y de espalda, una al lado de la otra), en lugar de la pesa.
 * - **Salen de los ejercicios de la sesión** (DL-081): las zonas de cada uno (`muscleZones` de su ficha visual, API-EJE-05)
 *   se juntan con `zonasJuntas` del dominio: cada zona una vez, principal si lo es en alguno.
 * - **La silueta pinta las principales**, todas con el mismo color, sin escala de intensidad (el color no es un peso, B10-06
 *   §21; nada se cuenta por zona, REG-06-139). Las secundarias no se pintan en un dibujo de 50 dp, donde el rayado no se
 *   distingue: las dice el texto para TalkBack.
 * - **Sin zonas no hay silueta**: si ningún ejercicio tiene zonas cargadas (o no se pudieron leer), la tarjeta sigue con el
 *   ícono de siempre. Una silueta vacía diría que la sesión no trabaja nada.
 *
 * Es puro: lo prueba `zonas-de-la-sesion.test.ts`.
 */
import { enumerarZonas, vistasDeZona, zonasEnTexto, zonasJuntas, type IdDeZonaMuscular, type VistaAnatomica } from '@be/domain';

type RolDeZona = 'PRIMARY' | 'SECONDARY';

/** Lo que hace falta de la ficha visual de un ejercicio. */
export interface ZonasDelEjercicio {
  readonly muscleZones: readonly { readonly zoneId: string; readonly role: RolDeZona }[];
}

export interface ZonasDeLaSesion {
  /** Las principales de la sesión, en el orden del catálogo. Vacío: no hay silueta. */
  readonly principales: readonly IdDeZonaMuscular[];
  /** Las principales que se dibujan en cada vista (deltoides y antebrazo, en las dos). */
  readonly porVista: Readonly<Record<VistaAnatomica, readonly IdDeZonaMuscular[]>>;
  /** Lo que dice TalkBack: «Zonas que trabaja: Cuádriceps y Glúteos. Secundarias: Isquiotibiales». */
  readonly paraLeer: string;
  /** Cuántos ejercicios de la sesión no tienen zonas cargadas (o su ficha no llegó). */
  readonly ejerciciosSinZonas: number;
}

/**
 * Las zonas de una sesión a partir de sus ejercicios y de las fichas leídas (por `exerciseId`). `null` si ninguna zona se
 * puede dibujar: sin principales, la tarjeta muestra el ícono de siempre.
 */
export function zonasDeLaSesion(prescripciones: readonly { readonly exerciseId: string }[], fichas: ReadonlyMap<string, ZonasDelEjercicio>): ZonasDeLaSesion | null {
  const listas = prescripciones.map((p) => fichas.get(p.exerciseId)?.muscleZones ?? []);
  const juntas = zonasJuntas(listas);
  const principales = juntas.filter((z) => z.role === 'PRIMARY').map((z) => z.zoneId);
  if (principales.length === 0) return null;
  const { principales: nombres, secundarias } = zonasEnTexto(juntas);
  const paraLeer = [`${TEXTOS_DE_LAS_ZONAS.trabaja}: ${enumerarZonas(nombres)}.`, secundarias.length > 0 ? `${TEXTOS_DE_LAS_ZONAS.secundarias}: ${enumerarZonas(secundarias)}.` : null].filter((t): t is string => t !== null).join(' ');
  return {
    principales,
    porVista: {
      ANTERIOR: principales.filter((z) => vistasDeZona(z).includes('ANTERIOR')),
      POSTERIOR: principales.filter((z) => vistasDeZona(z).includes('POSTERIOR')),
    },
    paraLeer,
    ejerciciosSinZonas: listas.filter((l) => l.length === 0).length,
  };
}

export const TEXTOS_DE_LAS_ZONAS = {
  trabaja: 'Zonas que trabaja',
  secundarias: 'Secundarias',
} as const;
