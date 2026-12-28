/**
 * Qué cambió mientras la ficha estaba abierta, sin React (`test/nuevo-ficha-cabeza.test.mjs`): lo que registró la persona o escribió otro
 * profesional, y las áreas que se dejaron de ver. Se compara la última vez que se miró con lo que se acaba de leer. Lo que hizo quien
 * mira no es nuevo para él (`pro/advisees/datos-nuevos.ts`).
 */
import type { DashboardResponse } from '@be/domain';
import { hayDatosNuevos, huellaDelArea } from '../../../../pro/advisees/datos-nuevos';
import { AREA, AREAS, type Area } from '../../lectura';

type Leido = Pick<DashboardResponse['data'], 'domains' | 'period'>;

/** La marca de cada área que se ve; la que no se ve no está. */
export type Marcas = Readonly<Partial<Record<Area, string>>>;

export function marcasDe({ domains, period }: Leido, yoId: string): Marcas {
  const marcas: Partial<Record<Area, string>> = {};
  for (const area of AREAS) {
    const huella = domains[AREA[area].dominio].available ? huellaDelArea(AREA[area].alcance, [], domains, yoId, { start: period.start, end: period.end }) : null;
    if (huella !== null) marcas[area] = huella;
  }
  return marcas;
}

export interface LoNuevo {
  readonly conDatos: readonly Area[];
  readonly dejaronDeVerse: readonly Area[];
}

export const loNuevo = (antes: Marcas, ahora: Marcas): LoNuevo => ({
  // Un área que se empieza a ver también trae algo que no estaba.
  conDatos: AREAS.filter((a) => ahora[a] !== undefined && (antes[a] === undefined || hayDatosNuevos(antes[a], ahora[a]))),
  dejaronDeVerse: AREAS.filter((a) => antes[a] !== undefined && ahora[a] === undefined),
});

/** Lo que se empezó o se dejó de ver porque lo cambió quien mira (pausó, reanudó o terminó) ya lo sabe: se da por visto. */
export function dandoPorVisto(antes: Marcas, ahora: Marcas, suyas: ReadonlySet<Area>): Marcas {
  const marcas: Partial<Record<Area, string>> = { ...antes };
  for (const area of suyas) {
    if ((antes[area] === undefined) === (ahora[area] === undefined)) continue;
    if (ahora[area] === undefined) delete marcas[area];
    else marcas[area] = ahora[area];
  }
  return marcas;
}

/**
 * Las que siguen anotadas después de una lectura. La que cambió ya se dio por vista. La que quedó en duda por un corte (`true`) y no cambió
 * se olvida: lo que pase después no lo hizo quien mira.
 */
export const lasQueSiguen = (antes: Marcas, ahora: Marcas, suyas: ReadonlyMap<Area, boolean>): Map<Area, boolean> =>
  new Map([...suyas].filter(([area, enDuda]) => !enDuda && (antes[area] === undefined) === (ahora[area] === undefined)));

export const enUnaLista = (l: readonly string[]): string => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
const nombres = (areas: readonly Area[]): string => enUnaLista(areas.map((a) => AREA[a].nombre));

export const diceLoNuevo = (areas: readonly Area[]): string => `Hay datos nuevos en ${nombres(areas)}.`;
export const diceLoQueNoSeVe = (areas: readonly Area[]): string => `Ahora no podés ver ${nombres(areas)}: puede haber cambiado su permiso.`;

/** Adónde lleva «Ver»: si lo nuevo es de una sola área y se está mirando otra, a ella. Si no, se queda donde está, con lo nuevo leído. */
export const adondeVer = (areas: readonly Area[], mirando: Area | null): Area | null => (mirando !== null && areas.length > 0 && !areas.includes(mirando) ? areas[0]! : null);
