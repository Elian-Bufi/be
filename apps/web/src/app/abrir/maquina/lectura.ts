/** Lo que dice la página de una máquina, sin React ni la API (`test/maquinas.test.mjs`). */
import { codigoDeMaquina, nombreDeZona, zonasJuntas, type MaquinaPublica } from '@be/domain';

export type EjercicioDeLaMaquina = MaquinaPublica['exercises'][number];

/** Quien administra las máquinas la mira desde su lista: esa vez no suma a la cuenta. */
export const SIN_CONTAR = 'mirar';

/** Qué se pidió en la dirección: una máquina, algo que no es un código, o nada. */
export function loPedido(c: string | null): { readonly tipo: 'codigo'; readonly codigo: string } | { readonly tipo: 'mal-escrito' } | { readonly tipo: 'nada' } {
  if (!c?.trim()) return { tipo: 'nada' };
  const codigo = codigoDeMaquina(c);
  return codigo ? { tipo: 'codigo', codigo } : { tipo: 'mal-escrito' };
}

/** Los músculos por su papel y cuánto se enciende cada uno en el cuerpo: entero el principal, a media luz el que acompaña. */
export function susMusculos(zonas: EjercicioDeLaMaquina['muscleZones']): { readonly principales: readonly string[]; readonly acompanan: readonly string[]; readonly encendidos: Readonly<Record<string, number>> } {
  const suyas = zonasJuntas([zonas]);
  const de = (role: 'PRIMARY' | 'SECONDARY') => suyas.filter((z) => z.role === role).flatMap((z) => nombreDeZona(z.zoneId) ?? []);
  return { principales: de('PRIMARY'), acompanan: de('SECONDARY'), encendidos: Object.fromEntries(suyas.map((z) => [z.zoneId, z.role === 'PRIMARY' ? 1 : 0.5])) };
}

/** El nombre del ejercicio se dice si no es el de la máquina, que ya está arriba. */
export const hayQueNombrarlo = (maquina: Pick<MaquinaPublica, 'name'>, ejercicio: Pick<EjercicioDeLaMaquina, 'name'>): boolean => maquina.name.trim().toLowerCase() !== ejercicio.name.trim().toLowerCase();

/** Acá solo se mira: no hay nada que confirmar ni que se pueda haber perdido. */
export const porQueNoAbre = (r: { readonly tipo: string; readonly status?: number }): string =>
  r.tipo === 'RED' ? 'Parece que no hay conexión. Fijate que el teléfono tenga internet y probá otra vez.' : r.status === 429 ? 'Se abrieron muchas en poco tiempo. Esperá un minuto y probá otra vez.' : 'BE no está respondiendo. Probá otra vez en un rato.';
