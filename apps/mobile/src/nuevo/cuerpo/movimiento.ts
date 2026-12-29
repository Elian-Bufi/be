/**
 * El cuerpo que hace los ejercicios, sin dibujo: dónde están sus archivos, qué ejercicios sabe hacer, qué músculos prende y
 * qué cuerpo es. Es lógica pura (`movimiento.test.ts`); lo carga y lo muestra `en-movimiento.web.tsx`.
 *
 * El cuerpo y su motor están en `public/cuerpo-3d/`, ya armados: la app los pide a la carpeta que diga el build
 * (`BE_CUERPO_3D`). Sin esa carpeta, si no llega, o si el ejercicio todavía no tiene su movimiento, se ve la foto de siempre.
 */
import type { IdDeZonaMuscular, SexoDeLaLamina, SexoParaLosCalculos } from '@be/domain';
import { figuraQueSeDibuja } from '../../figura-de-la-persona';

export type VistaDelCuerpo = 'musculo' | 'frente' | 'perfil' | 'espalda';

/** Desde dónde se mira. «Músculo» es la toma en que mejor se ve el que más trabaja. */
export const VISTAS_DEL_CUERPO: readonly { readonly codigo: VistaDelCuerpo; readonly texto: string; readonly etiqueta: string }[] = [
  { codigo: 'musculo', texto: 'Músculo', etiqueta: 'Mirar desde donde mejor se ve el músculo' },
  { codigo: 'frente', texto: 'Frente', etiqueta: 'Mirar de frente' },
  { codigo: 'perfil', texto: 'Costado', etiqueta: 'Mirar de costado' },
  { codigo: 'espalda', texto: 'Atrás', etiqueta: 'Mirar de atrás' },
];

/** Las obras del cuerpo que se ve: sus licencias piden nombrarlas donde se lo muestra. */
export const CREDITO_DEL_CUERPO =
  'Cuerpo: MakeHuman (CC0) y Human Base Meshes, Blender Studio (CC0), modificados. Cabeza: Human Base Meshes, Blender Studio (CC0), modificada. Músculos: BodyParts3D, © The Database Center for Life Science, licencia CC Attribution 4.0 International, modificados.';

export interface IndiceDelCuerpo {
  /** Cambia cuando cambian los archivos: va en cada pedido, para no usar uno viejo guardado. */
  readonly version: string;
  readonly ejercicios: ReadonlySet<string>;
}

/** El aire que se deja alrededor del cuerpo, en puntos. */
export interface AireDelCuerpo {
  readonly costado: number;
  readonly arriba: number;
  readonly abajo: number;
  readonly radio: number;
}

/**
 * La carpeta de los archivos: solo una del mismo sitio, «/cuerpo-3d/». Son programas que corren dentro de la app; una
 * dirección de otro sitio no se acepta aunque alguien la escriba en el build.
 */
export function carpetaDelCuerpo(configurada: string | null): string | null {
  const carpeta = configurada?.trim() ?? '';
  return /^\/(?:[a-z0-9-]+\/)+$/.test(carpeta) ? carpeta : null;
}

/** El índice, leído con desconfianza: con otra forma, es como si no estuviera. */
export function leerElIndice(dato: unknown): IndiceDelCuerpo | null {
  if (typeof dato !== 'object' || dato === null) return null;
  const { version, ejercicios } = dato as { readonly version?: unknown; readonly ejercicios?: unknown };
  if (typeof version !== 'string' || !/^[a-z0-9]{6,64}$/.test(version) || !Array.isArray(ejercicios)) return null;
  return { version, ejercicios: new Set(ejercicios.filter((n): n is string => typeof n === 'string')) };
}

/** Los músculos que se prenden, con cuánta fuerza: los principales enteros, los que acompañan a media luz. */
export function musculosQueSeEncienden(m: { readonly principales: readonly IdDeZonaMuscular[]; readonly acompanan: readonly IdDeZonaMuscular[] } | null): Readonly<Partial<Record<IdDeZonaMuscular, number>>> {
  if (!m) return {};
  return Object.fromEntries([...m.acompanan.map((z) => [z, 0.5] as const), ...m.principales.map((z) => [z, 1] as const)]);
}

/**
 * El cuerpo es del mismo sexo que las demás figuras de la app (DL-208). Lo que todavía se está leyendo es `undefined`: se
 * espera, y da `null`. Quien contestó «Prefiero no decirlo» no tiene cuerpo (`ninguno`) hasta que elige una figura: no se
 * deduce de sus mediciones ni se pone una por omisión.
 */
export type CualCuerpo = 'mujer' | 'hombre' | 'ninguno';
export function cuerpoDe(delPerfil: SexoParaLosCalculos | null | undefined, deLaToma: SexoDeLaLamina | null | undefined, elegida: SexoDeLaLamina | null | undefined): CualCuerpo | null {
  if (delPerfil === undefined) return null;
  if (delPerfil === 'NO_INDICA') return elegida === undefined ? null : elegida === null ? 'ninguno' : elegida === 'MUJER' ? 'mujer' : 'hombre';
  if (deLaToma === undefined) return null;
  return figuraQueSeDibuja({ delPerfil, deLaToma }).sexo === 'MUJER' ? 'mujer' : 'hombre';
}
