/**
 * Un lugar del cuerpo, dicho por las dos áreas que lo miran: sus músculos y lo que se mide ahí. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Van juntos porque son del mismo lugar,** no porque uno explique al otro: un perímetro es de todo lo que hay ahí, no del músculo.
 * - Elegir un músculo o una medida en una banda abre su lugar, debajo del cuerpo. Con dos elegidos, vale el último que se tocó; el que
 *   se cerró no vuelve solo porque otra banda siga mirando otro.
 */
import { nombreDeZona, PESO_DEL_ROL, type IdDeZonaMuscular } from '@be/domain';
import { nombreCorto } from './antropometria';
import { realizada, type Sesion, type ZonasDeCadaUno } from './entrenamiento';
import type { Muestra } from './mirada';

/** Lo que se mide donde está cada músculo: primero los perímetros. */
const SE_MIDE_AHI: Readonly<Record<IdDeZonaMuscular, readonly string[]>> = {
  trapecio: ['perimetro-hombros'],
  deltoides: ['perimetro-hombros'],
  pectoral: ['perimetro-pecho', 'pliegue-pectoral'],
  romboides: ['perimetro-pecho', 'pliegue-subescapular'],
  dorsal: ['perimetro-pecho', 'pliegue-subescapular'],
  biceps: ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'pliegue-biceps'],
  triceps: ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'pliegue-triceps'],
  antebrazo: ['perimetro-antebrazo', 'pliegue-antebrazo'],
  'recto-abdominal': ['perimetro-cintura', 'perimetro-abdomen', 'pliegue-abdominal'],
  oblicuos: ['perimetro-cintura', 'pliegue-cresta-iliaca', 'pliegue-supraespinal'],
  erectores: ['perimetro-cintura'],
  gluteos: ['perimetro-cadera'],
  cuadriceps: ['perimetro-muslo', 'perimetro-muslo-gluteo', 'pliegue-muslo-frontal'],
  aductores: ['perimetro-muslo', 'perimetro-muslo-gluteo'],
  isquios: ['perimetro-muslo', 'perimetro-muslo-gluteo'],
  tibial: ['perimetro-pantorrilla'],
  gemelos: ['perimetro-pantorrilla', 'pliegue-pantorrilla'],
};
const ZONAS = Object.keys(SE_MIDE_AHI) as IdDeZonaMuscular[];
const MEDIDAS_COMO_MUCHO = 4;
const musculosDe = (clave: string): readonly string[] => (clave.startsWith('m.') ? [clave.slice(2)] : ZONAS.filter((z) => SE_MIDE_AHI[z].includes(clave.slice(2))));

export interface Lugar {
  readonly nombre: string;
  readonly musculos: readonly string[];
  /** Los códigos de lo que se mide ahí, de lo que alguna toma tiene. */
  readonly medidas: readonly string[];
}
/** `m.gluteos`, un músculo; `a.perimetro-cintura`, una medida. `null`: esa medida no es de un lugar, como el peso. */
export function lugarDe(clave: string, conocidas: ReadonlySet<string>): Lugar | null {
  const cual = clave.slice(2);
  if (clave.startsWith('m.')) return { nombre: nombreDeZona(cual) ?? cual, musculos: [cual], medidas: (SE_MIDE_AHI[cual as IdDeZonaMuscular] ?? []).filter((m) => conocidas.has(m)) };
  const musculos = musculosDe(clave) as IdDeZonaMuscular[];
  if (musculos.length === 0) return null;
  // Lo otro que se mide ahí mismo: lo de los músculos que nombran a esta medida.
  const juntas = [...new Set([cual, ...musculos.flatMap((z) => SE_MIDE_AHI[z])])];
  return { nombre: nombreCorto(cual), musculos, medidas: juntas.filter((m) => m === cual || conocidas.has(m)).slice(0, MEDIDAS_COMO_MUCHO) };
}

const claveDelLugar = (b: Muestra): string[] => (b.que === 'musculo' ? [`m.${b.zona}`] : b.que === 'medida' && musculosDe(`a.${b.medida}`).length > 0 ? [`a.${b.medida}`] : []);
/** Qué lugar queda abierto cuando cambian las bandas. Un ejercicio de ese músculo no lo cierra: es del mismo lugar. */
export function elLugarQueSigue(abierto: string | null, antes: readonly Muestra[], ahora: readonly Muestra[], zonas: ZonasDeCadaUno): string | null {
  const [eran, son] = [antes.flatMap(claveDelLugar), ahora.flatMap(claveDelLugar)];
  const nuevo = son.find((c) => !eran.includes(c));
  if (nuevo) return nuevo;
  const sigue = abierto !== null && (son.includes(abierto) || ahora.some((b) => 'ejercicio' in b && b.ejercicio !== null && zonas.get(b.ejercicio)?.some((z) => musculosDe(abierto).includes(z.zoneId))));
  if (sigue) return abierto;
  return abierto === null && eran.length > 0 ? null : (son[0] ?? null);
}

export interface TrabajaElMusculo {
  readonly id: string;
  readonly nombre: string;
  /** Las que hizo en esas sesiones, enteras: las que acompañan también se hicieron. */
  readonly series: number;
}
/** Los ejercicios que más trabajan esos músculos en unas sesiones, del que más al que menos. */
export function losQueLoTrabajan(sesiones: readonly Sesion[], zonas: ZonasDeCadaUno, musculos: readonly string[], cuantos: number): TrabajaElMusculo[] {
  const suma = new Map<string, TrabajaElMusculo & { readonly pesa: number }>();
  for (const e of sesiones.filter(realizada).flatMap((s) => s.ejercicios)) {
    const papeles = (zonas.get(e.id) ?? []).filter((z) => musculos.includes(z.zoneId)).map((z) => PESO_DEL_ROL[z.role]);
    if (papeles.length === 0 || e.series.length === 0) continue;
    const hay = suma.get(e.id);
    suma.set(e.id, { id: e.id, nombre: e.nombre, series: (hay?.series ?? 0) + e.series.length, pesa: (hay?.pesa ?? 0) + e.series.length * Math.max(...papeles) });
  }
  return [...suma.values()]
    .sort((a, b) => b.pesa - a.pesa || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, cuantos)
    .map(({ id, nombre, series }) => ({ id, nombre, series }));
}
