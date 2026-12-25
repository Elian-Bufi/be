/**
 * Cómo se leen, se cuentan y se eligen los ejercicios en la versión nueva, sin React (`test/nuevo-ejercicios.test.mjs`).
 *
 * - **El catálogo y los tuyos, en una sola lista.** El catálogo trae lo que se puede usar; los tuyos, también los que se
 *   retiraron. Cada uno va una vez y dice de quién es.
 * - **Los músculos se combinan:** con dos elegidos quedan los que trabajan los dos. El número de cada músculo es cuántos
 *   quedarían si se lo suma a lo ya elegido: el que lleva a una lista vacía se ve antes de tocarlo.
 * - **Uno sin músculos cargados no es uno que no trabaja ninguno.** Tienen su propia cuenta y, al elegir un músculo, los de su
 *   mismo grupo se ofrecen aparte: «Press de banca» no puede desaparecer al buscar pecho porque nadie le cargó los músculos.
 * - **Lo escrito se busca igual que en BE** (`piezas/como-se-busca.ts`), y además en los músculos y en cómo se clasifica. Los otros
 *   nombres de cada uno los sabe BE: lo que ella encuentra se suma.
 */
import {
  ARTICULACIONES,
  CLASIFICACION_VACIA,
  enOrdenAlfabetico,
  enumerarZonas,
  EQUIPAMIENTOS,
  equipamientoPrincipal,
  esZonaMuscular,
  GRUPOS_MUSCULARES,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  nombreDeZona,
  normalizarTexto,
  numero,
  PATRONES_DE_MOVIMIENTO,
  ZONAS_MUSCULARES,
  type Articulaciones,
  type ClasificacionDeEjercicio,
  type EjercicioEncontrado,
  type EjercicioPropio,
  type Equipamiento,
  type GrupoMuscular,
  type IdDeZonaMuscular,
  type PatronDeMovimiento,
} from '@be/domain';
import { encontrarEn, type LoEncontrado } from '../piezas/como-se-busca';
import type { Nivel, NivelesPorZona } from '../piezas/cuerpo';
import { conQue } from '../piezas/encontrados';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { porPapel, porSuNombrePrimero } from '../plantillas/habituales/lectura';

// ─── Un ejercicio ─────────────────────────────────────────────────────────────────────────────

/**
 * De quién es: de BE; tuyo, si lo cargaste a mano; del profesional de un plan tuyo, si además de profesional tenés uno (`OTRO`); o
 * traído de wger por un profesional, que es de todos y BE no dice quién lo trajo, tampoco a quien lo trajo (DL-141 D-1).
 */
export type DeQuien = 'BE' | 'TUYO' | 'OTRO' | 'WGER';

export interface Ejercicio {
  readonly exerciseId: string;
  readonly versionId: string;
  readonly name: string;
  readonly de: DeQuien;
  /** Falso: retirado del catálogo. Solo pasa con uno tuyo. */
  readonly available: boolean;
  /** `null`: no vinieron con la lista (uno tuyo que no está en el catálogo): los trae su ficha. */
  readonly muscleZones: readonly ZonaDelEjercicio[] | null;
  /** `null`: nadie lo clasificó. */
  readonly classification: ClasificacionDeEjercicio | null;
  /** Como vino del catálogo: es lo que se guarda al marcarlo como favorito. */
  readonly delCatalogo: EjercicioEncontrado | null;
  /** Si lo cargaste vos: lo que se puede cambiar, con la versión que se vio. */
  readonly propio: EjercicioPropio | null;
}

export function deQuienEs(e: Pick<EjercicioEncontrado, 'origin' | 'loadedByProfessional' | 'provenance'>): DeQuien {
  if (e.provenance === 'PROFESSIONAL_MANUAL') return e.origin.loadedBy === 'YOU' ? 'TUYO' : 'OTRO';
  return e.loadedByProfessional ? 'WGER' : 'BE';
}

/** Con todo en «sin indicar» es lo mismo que no tener ninguna. */
export const loClasificado = (c: ClasificacionDeEjercicio | null | undefined): ClasificacionDeEjercicio | null => (c && (c.muscleGroup || c.equipment.length > 0 || c.movementPattern || c.joints) ? c : null);

/** Cuáles son tuyos: los de tu lista y, si no se la pudo leer, los que el catálogo dice que cargaste vos. */
export const cualesSonTuyos = (catalogo: readonly EjercicioEncontrado[], propios: readonly Pick<EjercicioPropio, 'exerciseId'>[]): string[] =>
  [...new Set([...propios.map((p) => p.exerciseId), ...catalogo.filter((e) => deQuienEs(e) === 'TUYO').map((e) => e.exerciseId)])].sort();

const SIN_ZONAS: ReadonlyMap<string, readonly ZonaDelEjercicio[]> = new Map();
/**
 * El catálogo con los tuyos, por orden alfabético. De uno tuyo manda lo que dice tu lista y, en los músculos, su ficha (`zonas`): es
 * lo último que cambiaste, y así la tarjeta, el cuerpo y los filtros cuentan lo mismo.
 */
export function juntar(catalogo: readonly EjercicioEncontrado[], propios: readonly EjercicioPropio[], zonas: ReadonlyMap<string, readonly ZonaDelEjercicio[]> = SIN_ZONAS): Ejercicio[] {
  const tuyos = new Map(propios.map((p) => [p.exerciseId, p]));
  const estan = new Set(catalogo.map((e) => e.exerciseId));
  return enOrdenAlfabetico([
    ...catalogo.map((e): Ejercicio => {
      const propio = tuyos.get(e.exerciseId) ?? null;
      return {
        exerciseId: e.exerciseId,
        versionId: e.versionId,
        name: e.name,
        de: propio ? 'TUYO' : deQuienEs(e),
        available: e.available,
        muscleZones: zonas.get(e.exerciseId) ?? e.muscleZones,
        classification: loClasificado(propio ? propio.classification : e.classification),
        delCatalogo: e,
        propio,
      };
    }),
    ...propios
      .filter((p) => !estan.has(p.exerciseId))
      .map((p): Ejercicio => ({ exerciseId: p.exerciseId, versionId: p.versionId, name: p.name, de: 'TUYO', available: p.available, muscleZones: zonas.get(p.exerciseId) ?? null, classification: loClasificado(p.classification), delCatalogo: null, propio: p })),
  ]);
}

/** El papel de un músculo en un ejercicio. El que figura de las dos formas es principal. */
export function papelDe(e: Pick<Ejercicio, 'muscleZones'>, zona: string): ZonaDelEjercicio['role'] | null {
  const suyas = (e.muscleZones ?? []).filter((z) => z.zoneId === zona);
  return suyas.some((z) => z.role === 'PRIMARY') ? 'PRIMARY' : suyas.length > 0 ? 'SECONDARY' : null;
}

/** Se sabe que no tiene ninguno. De uno que todavía no trajo su ficha no se puede decir. */
export const sinMusculosCargados = (e: Pick<Ejercicio, 'muscleZones'>): boolean => e.muscleZones !== null && !e.muscleZones.some((z) => esZonaMuscular(z.zoneId));

/** El movimiento y con qué se hace, lo que se sepa: «Tracción» y «Barra». */
function comoSeHace(c: ClasificacionDeEjercicio | null): readonly string[] {
  const equipo = c ? equipamientoPrincipal(c.equipment) : null;
  return [c?.movementPattern && c.movementPattern !== 'OTHER' ? NOMBRE_DEL_PATRON[c.movementPattern] : null, equipo && equipo !== 'OTHER' ? NOMBRE_DEL_EQUIPAMIENTO[equipo] : null].filter((x): x is string => x !== null);
}

/** Lo mismo en una frase: «Tracción · Barra». */
export const queMovimiento = (c: ClasificacionDeEjercicio | null): string | null => comoSeHace(c).join(' · ') || null;

/** Lo que su tarjeta dice después de los músculos: cómo se hace o, si no se sabe, de qué grupo es. */
export function claseEnCorto({ classification: c }: Pick<Ejercicio, 'classification'>): readonly string[] {
  const hecho = comoSeHace(c);
  return hecho.length > 0 || !c?.muscleGroup ? hecho : [NOMBRE_DEL_GRUPO_MUSCULAR[c.muscleGroup]];
}

/** Los que se pueden poner en su lugar: el mismo movimiento y un músculo principal en común. Sin músculos cargados, el mismo grupo. */
export interface Parecidos {
  readonly ejercicios: readonly Ejercicio[];
  readonly porQue: string;
}
const CUANTOS_PARECIDOS = 5;
export function parecidosA(e: Ejercicio, todos: readonly Ejercicio[], zonas: readonly ZonaDelEjercicio[] | null = e.muscleZones): Parecidos {
  const movimiento = e.classification?.movementPattern ?? null;
  const { principales, acompanan } = porPapel(zonas ?? []);
  const grupo = e.classification?.muscleGroup ?? null;
  if (!movimiento || movimiento === 'OTHER' || (principales.length === 0 && !grupo)) return { ejercicios: [], porQue: '' };
  const otros = todos.filter((o) => o.exerciseId !== e.exerciseId && o.available && o.classification?.movementPattern === movimiento);
  if (principales.length === 0) return { ejercicios: otros.filter((o) => o.classification?.muscleGroup === grupo).slice(0, CUANTOS_PARECIDOS), porQue: 'El mismo movimiento y el mismo grupo muscular.' };
  /** Cuánto comparten: dos por cada principal, uno por cada otro músculo. */
  const cuanto = (o: Ejercicio): number => principales.filter((m) => papelDe(o, m) === 'PRIMARY').length * 2 + [...principales, ...acompanan].filter((m) => papelDe(o, m) !== null).length;
  const comparten = otros.filter((o) => principales.some((m) => papelDe(o, m) === 'PRIMARY'));
  return { ejercicios: [...comparten].sort((a, b) => cuanto(b) - cuanto(a)).slice(0, CUANTOS_PARECIDOS), porQue: 'El mismo movimiento y un músculo principal en común.' };
}

/** Si ya hay otro que se llama así, sin mirar tildes ni mayúsculas. BE lo permite: solo se avisa. */
export const yaHayUnoQueSeLlama = (nombre: string, todos: readonly Pick<Ejercicio, 'name'>[]): boolean => nombre.trim() !== '' && todos.some((e) => normalizarTexto(e.name).trim() === normalizarTexto(nombre).trim());

// ─── Lo que se elige para ver ─────────────────────────────────────────────────────────────────

export const DE_QUIEN = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'favoritos', texto: 'Favoritos' },
  { valor: 'tuyos', texto: 'Tuyos' },
  { valor: 'be', texto: 'De BE' },
] as const;
export type FiltroDeQuien = (typeof DE_QUIEN)[number]['valor'];

export interface Filtros {
  readonly de: FiltroDeQuien;
  /** Tienen que estar todos. */
  readonly musculos: readonly IdDeZonaMuscular[];
  /** Los que todavía no tienen músculos cargados. Con esto no hay ninguno elegido. */
  readonly sinCargar: boolean;
  readonly grupo: GrupoMuscular | null;
  readonly equipo: Equipamiento | null;
  readonly movimiento: PatronDeMovimiento | null;
  readonly articulaciones: Articulaciones | null;
}
export const SIN_FILTROS: Filtros = { de: 'todos', musculos: [], sinCargar: false, grupo: null, equipo: null, movimiento: null, articulaciones: null };
/** Si se eligió algo de cómo se clasifican. */
export const hayDeSuClase = (f: Filtros): boolean => f.grupo !== null || f.equipo !== null || f.movimiento !== null || f.articulaciones !== null;
/** Si hay algo que limpiar. De quién son se elige aparte: no es un filtro que se olvide puesto. */
export const hayFiltros = (f: Filtros): boolean => f.musculos.length > 0 || f.sinCargar || hayDeSuClase(f);

/** Tocar un músculo lo suma o lo suelta. */
export const alternarMusculo = (f: Filtros, zona: IdDeZonaMuscular): Filtros => ({
  ...f,
  sinCargar: false,
  musculos: f.musculos.includes(zona) ? f.musculos.filter((m) => m !== zona) : [...f.musculos, zona],
});
export const alternarSinCargar = (f: Filtros): Filtros => ({ ...f, musculos: [], sinCargar: !f.sinCargar });

export const esDe = (e: Ejercicio, de: FiltroDeQuien, favoritos: ReadonlySet<string>): boolean =>
  de === 'tuyos' ? e.de === 'TUYO' : e.available && (de === 'todos' || (de === 'be' ? e.de === 'BE' : favoritos.has(e.exerciseId)));

/** Lo que hace falta de un ejercicio para buscarlo. */
interface LoQueSeBusca {
  readonly name: string;
  readonly classification?: ClasificacionDeEjercicio | null;
  readonly muscleZones: readonly { readonly zoneId: string }[] | null;
}
/** Dónde se busca lo escrito: el nombre, cómo se clasifica y sus músculos. */
const dondeSeBusca = ({ name, classification: c, muscleZones }: LoQueSeBusca): string =>
  [
    name,
    c?.muscleGroup ? NOMBRE_DEL_GRUPO_MUSCULAR[c.muscleGroup] : '',
    ...(c?.equipment ?? []).map((x) => NOMBRE_DEL_EQUIPAMIENTO[x]),
    c?.movementPattern ? NOMBRE_DEL_PATRON[c.movementPattern] : '',
    c?.joints ? NOMBRE_DE_LAS_ARTICULACIONES[c.joints] : '',
    ...(muscleZones ?? []).map((z) => nombreDeZona(z.zoneId) ?? ''),
  ].join(' ');

/** Lo que contestó BE a una búsqueda: cuáles, y por qué otro nombre si fue por uno. */
export type LoQueEncontroBe = readonly Pick<EjercicioEncontrado, 'exerciseId' | 'matchedAlternativeName'>[];

/** Los que llevan lo escrito en el nombre, en cómo se clasifican o en sus músculos, y los que encontró BE. */
export const encontrar = <E extends LoQueSeBusca & { readonly exerciseId: string }>(todos: readonly E[], texto: string, deBe: LoQueEncontroBe): LoEncontrado<E> => encontrarEn(todos, texto, deBe, { cual: (x) => x.exerciseId, donde: dondeSeBusca });

/** Los que cumplen con el grupo, el equipo, el movimiento y las articulaciones, sin mirar los músculos. */
export const conSuClase = (lista: readonly Ejercicio[], f: Filtros): Ejercicio[] =>
  lista.filter((e) => (!f.grupo || e.classification?.muscleGroup === f.grupo) && (!f.equipo || e.classification?.equipment.includes(f.equipo)) && (!f.movimiento || e.classification?.movementPattern === f.movimiento) && (!f.articulaciones || e.classification?.joints === f.articulaciones));

const PESO = { PRIMARY: 2, SECONDARY: 1 } as const;
/** Los que trabajan todos los músculos elegidos: primero los que los tienen como principales. */
export function conSusMusculos(lista: readonly Ejercicio[], f: Filtros, texto = ''): Ejercicio[] {
  if (f.sinCargar) return [...porSuNombrePrimero(lista.filter(sinMusculosCargados), texto)];
  const cuanto = (e: Ejercicio): number => f.musculos.reduce((n, m) => n + PESO[papelDe(e, m) ?? 'SECONDARY'], 0);
  const estos = porSuNombrePrimero(
    lista.filter((e) => f.musculos.every((m) => papelDe(e, m) !== null)),
    texto,
  );
  return f.musculos.length > 0 ? [...estos].sort((a, b) => cuanto(b) - cuanto(a)) : [...estos];
}

/** Cuántos quedarían con cada músculo, sumado a los que ya están elegidos. De uno elegido, los que se ven. */
export function cuantosPorMusculo(lista: readonly Ejercicio[], elegidos: readonly IdDeZonaMuscular[]): ReadonlyMap<IdDeZonaMuscular, number> {
  const estos = lista.filter((e) => elegidos.every((m) => papelDe(e, m) !== null));
  return new Map(ZONAS_MUSCULARES.map((z) => [z.zoneId, estos.filter((e) => papelDe(e, z.zoneId) !== null).length]));
}

type Cortes = readonly (readonly [desde: number, nivel: Nivel])[];
const CORTES: Cortes = [
  [0.66, 4],
  [0.4, 3],
  [0.2, 2],
];
const CORTES_CON_ELEGIDOS: Cortes = [
  [0.6, 3],
  [0.25, 2],
];
/**
 * El color del mapa: contra el que más tiene de los que no están elegidos. Con alguno elegido el más fuerte no se usa: queda
 * cerca del color de lo elegido y no se distinguirían.
 */
export function nivelesDelMapa(cuantos: ReadonlyMap<IdDeZonaMuscular, number>, elegidos: readonly IdDeZonaMuscular[]): NivelesPorZona {
  const otros = [...cuantos].filter(([z]) => !elegidos.includes(z));
  const tope = Math.max(1, ...otros.map(([, n]) => n));
  const cortes = elegidos.length > 0 ? CORTES_CON_ELEGIDOS : CORTES;
  return new Map(otros.map(([z, n]) => [z, n === 0 ? 0 : (cortes.find(([desde]) => n / tope >= desde)?.[1] ?? 1)]));
}

// ─── Lo que la cuenta de un músculo no ve ─────────────────────────────────────────────────────

/** El grupo de wger donde va cada músculo: el que dice la clasificación, no una zona del cuerpo. */
const GRUPO_DEL_MUSCULO: Readonly<Record<IdDeZonaMuscular, GrupoMuscular>> = {
  trapecio: 'BACK',
  deltoides: 'SHOULDERS',
  pectoral: 'CHEST',
  romboides: 'BACK',
  dorsal: 'BACK',
  biceps: 'ARMS',
  triceps: 'ARMS',
  antebrazo: 'ARMS',
  'recto-abdominal': 'ABS',
  oblicuos: 'ABS',
  erectores: 'BACK',
  gluteos: 'LEGS',
  cuadriceps: 'LEGS',
  aductores: 'LEGS',
  isquios: 'LEGS',
  tibial: 'CALVES',
  gemelos: 'CALVES',
};
export const grupoDelMusculo = (zona: string): GrupoMuscular | null => (esZonaMuscular(zona) ? GRUPO_DEL_MUSCULO[zona] : null);

/** Los del mismo grupo que todavía no tienen músculos cargados: se ofrecen aparte, y dicen por qué no están en la cuenta. */
export function delGrupoSinCargar(lista: readonly Ejercicio[], musculos: readonly IdDeZonaMuscular[]): { readonly ejercicios: readonly Ejercicio[]; readonly deQue: string } {
  const grupos = [...new Set(musculos.map((m) => GRUPO_DEL_MUSCULO[m]))];
  return {
    ejercicios: lista.filter((e) => sinMusculosCargados(e) && e.classification?.muscleGroup && grupos.includes(e.classification.muscleGroup)),
    deQue: grupos.map((g) => NOMBRE_DEL_GRUPO_MUSCULAR[g].toLowerCase()).join(' o '),
  };
}

const UNA_FILA = 5;
/** Cuántos se muestran de los que hay. Lo que queda, si no pasa de una fila, va también: «Ver 1 más» no ahorra nada. */
export const cuantosSeVen = (hasta: number, hay: number): number => (hay - hasta <= UNA_FILA ? hay : hasta);

// ─── En palabras ──────────────────────────────────────────────────────────────────────────────

export const enEjercicios = (n: number): string => (n === 0 ? 'Ningún ejercicio' : n === 1 ? '1 ejercicio' : `${numero(n)} ejercicios`);
/** «Dorsal ancho y bíceps», para el medio de una frase. */
export const musculosEnFrase = (zonas: readonly string[]): string => enumerarZonas(zonas.map((z) => nombreDeZona(z) ?? z)).toLowerCase();
/**
 * «31 ejercicios de dorsal ancho», «3 ejercicios de dorsal ancho con «remo»». Si no hay ninguno nombra todo lo elegido: «Ningún
 * ejercicio de dorsal ancho», con otra cosa puesta además, no es cierto.
 */
export function tituloDeLaLista(cuantos: number, f: Filtros, buscado = ''): string {
  const cuales = f.sinCargar ? ' sin músculos cargados' : f.musculos.length > 0 ? ` de ${musculosEnFrase(f.musculos)}` : '';
  return `${enEjercicios(cuantos)}${cuales}${conQue(buscado, cuantos === 0 && hayDeSuClase(f))}`;
}

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

export const RUTA_DE_EJERCICIOS = '/nuevo/ejercicios';
const SIN_CARGAR = 'sin-cargar';
/** «Banda elástica» se escribe «banda-elastica». */
const enLaDireccion = (nombre: string): string => normalizarTexto(nombre).replace(/[^a-z0-9]+/g, '-');
const elQueSeLlama = <V extends string>(valores: readonly V[], nombres: Readonly<Record<V, string>>, pedido: string | null): V | null => valores.find((v) => enLaDireccion(nombres[v]) === pedido) ?? null;

/** Lo que no se entiende se deja de lado: un enlace viejo o mal copiado abre la lista igual. */
export function leerFiltros(p: { readonly get: (nombre: string) => string | null }): Filtros {
  const musculos = p.get('musculos');
  return {
    de: DE_QUIEN.find((o) => o.valor === p.get('de'))?.valor ?? 'todos',
    musculos: [...new Set((musculos ?? '').split(',').filter(esZonaMuscular))],
    sinCargar: musculos === SIN_CARGAR,
    grupo: elQueSeLlama(GRUPOS_MUSCULARES, NOMBRE_DEL_GRUPO_MUSCULAR, p.get('grupo')),
    equipo: elQueSeLlama(EQUIPAMIENTOS, NOMBRE_DEL_EQUIPAMIENTO, p.get('equipo')),
    movimiento: elQueSeLlama(PATRONES_DE_MOVIMIENTO, NOMBRE_DEL_PATRON, p.get('movimiento')),
    articulaciones: elQueSeLlama(ARTICULACIONES, NOMBRE_DE_LAS_ARTICULACIONES, p.get('articulaciones')),
  };
}

/** Lo que se escribe en el buscador no va: nunca viaja en la dirección (`lib/copy.ts`). */
export function hrefDeEjercicios(f: Filtros, ejercicio: string | null = null): string {
  const partes = [
    f.de === 'todos' ? null : `de=${f.de}`,
    f.sinCargar ? `musculos=${SIN_CARGAR}` : f.musculos.length > 0 ? `musculos=${f.musculos.join(',')}` : null,
    f.grupo ? `grupo=${enLaDireccion(NOMBRE_DEL_GRUPO_MUSCULAR[f.grupo])}` : null,
    f.equipo ? `equipo=${enLaDireccion(NOMBRE_DEL_EQUIPAMIENTO[f.equipo])}` : null,
    f.movimiento ? `movimiento=${enLaDireccion(NOMBRE_DEL_PATRON[f.movimiento])}` : null,
    f.articulaciones ? `articulaciones=${enLaDireccion(NOMBRE_DE_LAS_ARTICULACIONES[f.articulaciones])}` : null,
    ejercicio ? `ejercicio=${encodeURIComponent(ejercicio)}` : null,
  ].filter((x): x is string => x !== null);
  return partes.length > 0 ? `${RUTA_DE_EJERCICIOS}?${partes.join('&')}` : RUTA_DE_EJERCICIOS;
}

// ─── Elegirle los músculos a uno tuyo ─────────────────────────────────────────────────────────

/** Un músculo elegido. `cambiado`: ya se lo pasó al otro papel, y el próximo toque lo saca. */
export interface MusculoElegido extends ZonaDelEjercicio {
  readonly cambiado: boolean;
}
export type Eleccion = readonly MusculoElegido[];

export const eleccionDe = (zonas: readonly ZonaDelEjercicio[]): Eleccion => {
  const { principales, acompanan } = porPapel(zonas);
  return [...principales.map((zoneId) => ({ zoneId, role: 'PRIMARY' as const, cambiado: false })), ...acompanan.map((zoneId) => ({ zoneId, role: 'SECONDARY' as const, cambiado: false }))];
};

/** El primero que se toca entra como principal y los demás, acompañando. Otro toque le cambia el papel; otro más lo saca. */
export function tocarUnMusculo(eleccion: Eleccion, zoneId: string): Eleccion {
  const este = eleccion.find((m) => m.zoneId === zoneId);
  if (!este) return [...eleccion, { zoneId, role: eleccion.some((m) => m.role === 'PRIMARY') ? 'SECONDARY' : 'PRIMARY', cambiado: false }];
  if (este.cambiado) return eleccion.filter((m) => m !== este);
  return eleccion.map((m) => (m === este ? { zoneId, role: m.role === 'PRIMARY' ? 'SECONDARY' : 'PRIMARY', cambiado: true } : m));
}

/** Lo que viaja a BE: en el orden del cuerpo, de la cabeza a los pies. */
export const loElegido = (eleccion: Eleccion): ZonaDelEjercicio[] => ZONAS_MUSCULARES.flatMap((z) => eleccion.filter((m) => m.zoneId === z.zoneId).map(({ zoneId, role }) => ({ zoneId, role })));
export const sonLosMismos = (a: Eleccion, b: Eleccion): boolean => JSON.stringify(loElegido(a)) === JSON.stringify(loElegido(b));

// ─── Clasificar uno tuyo ──────────────────────────────────────────────────────────────────────

/** Tocar una ficha la elige; tocar la elegida la suelta. */
export const alternar = <V>(elegida: V | null, v: V): V | null => (elegida === v ? null : v);
export const alternarEquipo = (equipo: readonly Equipamiento[], v: Equipamiento): Equipamiento[] => EQUIPAMIENTOS.filter((e) => (e === v ? !equipo.includes(e) : equipo.includes(e)));

/** El grupo que corresponde al primer músculo principal, si no se eligió otro. */
export const grupoPropuesto = (eleccion: Eleccion): GrupoMuscular | null => {
  const principal = eleccion.find((m) => m.role === 'PRIMARY');
  return principal ? grupoDelMusculo(principal.zoneId) : null;
};

export const mismaClasificacion = (a: ClasificacionDeEjercicio | null, b: ClasificacionDeEjercicio | null): boolean => {
  const [x, y] = [a ?? CLASIFICACION_VACIA, b ?? CLASIFICACION_VACIA];
  return x.muscleGroup === y.muscleGroup && x.movementPattern === y.movementPattern && x.joints === y.joints && EQUIPAMIENTOS.every((e) => x.equipment.includes(e) === y.equipment.includes(e));
};
