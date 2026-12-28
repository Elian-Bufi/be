/**
 * Cómo se leen, se ordenan y se eligen las recetas en la versión nueva, sin React (`test/nuevo-recetas.test.mjs`).
 *
 * - **Todo va por porción,** que es como una receta entra en un plan. Los números son los que se muestran (las calorías enteras y
 *   los gramos con un decimal): con esos mismos se filtra y se ordena, así lo que se lee y lo que queda no se contradicen.
 * - **Lo que no se pudo calcular no es cero:** una receta sin el dato de la fibra no está en el mapa de la fibra, y se dice
 *   cuántas son.
 * - **Las del Recetario de BE y las tuyas van juntas.** Una copia es otra receta, con su propio identificador.
 * - **Se busca acá, en lo que se leyó:** por el nombre y, si ninguna se llama así, por lo que lleva. BE busca solo por el nombre
 *   (`apps/api/src/nutricion/filtros-de-recetas.ts`) y no sabe otros nombres de una receta: no hay nada que preguntarle.
 */
import {
  enOrdenAlfabetico,
  ETIQUETA_DE_FALTANTE,
  ETIQUETA_DE_PREPARACION,
  NOMBRE_DE_SIN_TIPO,
  NOMBRE_DEL_TIPO_DE_COMIDA,
  numero,
  redondeoDePresentacion,
  SIN_TIPO_DE_COMIDA,
  TIPOS_DE_COMIDA_DE_RECETA,
  type CalculoDeReceta,
  type Nutrientes,
  type RecetaDeLaLista,
  type TipoDeComidaDeReceta,
} from '@be/domain';
import { alDerecho, APORTES, enLaDireccion, leerRango, MACROS, NUTRIENTE, NUTRIENTES, queTanDirecto, type Aporte, type Nutriente, type Rango, type Rangos, type Valores } from '../alimentos/lectura';
import { encontrarEn, loBuscado, loDice, type LoEncontrado } from '../piezas/como-se-busca';
import type { Escala } from '../piezas/cuentas-del-mapa';
import { conQue } from '../piezas/encontrados';

/** Un espacio que no se parte: el número y su unidad van juntos. */
const JUNTO = ' ';

// ─── Una receta ───────────────────────────────────────────────────────────────────────────────

/** De quién es: del Recetario de BE, que no se edita, o tuya. */
export type DeQuien = 'BE' | 'TUYA';

export interface UnaReceta {
  readonly recipeId: string;
  readonly name: string;
  readonly de: DeQuien;
  /** Lo que aporta una porción, como se muestra. `null`: no se pudo calcular, y nunca es cero. */
  readonly porcion: Valores;
  /** Los alimentos que lleva, por su identificador en el catálogo. */
  readonly lleva: ReadonlySet<string>;
  /** Como vino de BE. */
  readonly receta: RecetaDeLaLista;
}

/** Un valor exacto, como se muestra: «504.93» es 505 kcal, y «31.649», 31,6 g. */
const comoSeMuestra = (exacto: string | null, n: Nutriente): number | null => (exacto === null ? null : Number(redondeoDePresentacion(exacto, NUTRIENTE[n].campo)));
export const loQueAporta = (c: Nutrientes): Valores => Object.fromEntries(NUTRIENTES.map((n) => [n, comoSeMuestra(c[NUTRIENTE[n].campo].value, n)])) as Record<Nutriente, number | null>;

export const unaReceta = (receta: RecetaDeLaLista): UnaReceta => ({
  recipeId: receta.recipeId,
  name: receta.name,
  de: receta.origin === 'OWN' ? 'TUYA' : 'BE',
  porcion: loQueAporta(receta.calculation.perServing),
  lleva: new Set(receta.ingredients.map((i) => i.catalogItemId)),
  receta,
});

/** Las del Recetario de BE y las tuyas, por orden alfabético. Si una viniera dos veces, queda una. */
export function juntar(deBe: readonly RecetaDeLaLista[], tuyas: readonly RecetaDeLaLista[]): UnaReceta[] {
  const vistas = new Set<string>();
  return enOrdenAlfabetico([...tuyas, ...deBe].filter((r) => !vistas.has(r.recipeId) && Boolean(vistas.add(r.recipeId))).map(unaReceta));
}

/** De dónde vienen las calorías de una porción: qué parte, de 0 a 100, pone cada macronutriente. Vacío si no se sabe de ninguno. */
export function repartoDeKcal(porcion: Valores): { readonly clave: (typeof MACROS)[number]; readonly parte: number }[] {
  const kcal = MACROS.map((n) => ({ clave: n, kcal: (porcion[n] ?? 0) * (NUTRIENTE[n].kcalPorGramo ?? 0) }));
  const total = kcal.reduce((suma, x) => suma + x.kcal, 0);
  return total > 0 ? kcal.filter((x) => x.kcal > 0).map((x) => ({ clave: x.clave, parte: (x.kcal / total) * 100 })) : [];
}

/** Con qué clave se guarda la estrella de una receta (`datos/favoritas.ts`). */
export const claveDeFavorita = (recipeId: string): string => `r:${recipeId}`;

// ─── Para qué comida ──────────────────────────────────────────────────────────────────────────

/** Una receta puede servir para más de una comida. Las que no dicen para cuál se eligen aparte. */
export type Comida = TipoDeComidaDeReceta | typeof SIN_TIPO_DE_COMIDA;
export const COMIDAS: readonly Comida[] = [...TIPOS_DE_COMIDA_DE_RECETA, SIN_TIPO_DE_COMIDA];
export const nombreDeLaComida = (c: Comida): string => (c === SIN_TIPO_DE_COMIDA ? NOMBRE_DE_SIN_TIPO : NOMBRE_DEL_TIPO_DE_COMIDA[c]);
export const comidasDe = (r: Pick<UnaReceta, 'receta'>): readonly Comida[] => (r.receta.mealTypes.length > 0 ? r.receta.mealTypes : [SIN_TIPO_DE_COMIDA]);

// ─── Lo que se elige para ver ─────────────────────────────────────────────────────────────────

export const DE_QUIEN = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'favoritas', texto: 'Favoritas' },
  { valor: 'tuyas', texto: 'Tuyas' },
  { valor: 'be', texto: 'De BE' },
] as const;
export type FiltroDeQuien = (typeof DE_QUIEN)[number]['valor'];

/**
 * Cómo va la lista. Por nombre van primero las favoritas. `mas` y `menos`, por lo que se cruza con las calorías en el mapa; `uso`,
 * primero las que están en más planes tuyos; `recientes`, primero la que cambió último.
 */
export const ORDENES = ['nombre', 'mas', 'menos', 'mas-kcal', 'menos-kcal', 'uso', 'recientes'] as const;
export type Orden = (typeof ORDENES)[number];

export interface Filtros {
  readonly de: FiltroDeQuien;
  /** Cualquiera de estas; ninguna: todas. */
  readonly comidas: readonly Comida[];
  /** Qué se cruza con las calorías en el mapa. */
  readonly ver: Aporte;
  readonly orden: Orden;
  /** Tienen que cumplirse todos, también los de lo que no se está viendo en el mapa. */
  readonly rangos: Rangos;
  /** Los alimentos que tiene que llevar: todos. */
  readonly con: readonly string[];
  /** Y los que no puede llevar: ninguno. */
  readonly sin: readonly string[];
}
export const SIN_FILTROS: Filtros = { de: 'todas', comidas: [], ver: 'proteinas', orden: 'nombre', rangos: {}, con: [], sin: [] };
/** Si hay algo que limpiar. De quién son, qué se mira y en qué orden se eligen aparte. */
export const hayFiltros = (f: Filtros): boolean => f.comidas.length > 0 || Object.keys(f.rangos).length > 0 || f.con.length > 0 || f.sin.length > 0;
export const limpios = (f: Filtros): Filtros => ({ ...f, comidas: [], rangos: {}, con: [], sin: [] });

export const alternarComida = (f: Filtros, c: Comida): Filtros => ({ ...f, comidas: COMIDAS.filter((x) => (x === c ? !f.comidas.includes(x) : f.comidas.includes(x))) });

/** Con los dos límites en `null` deja de estar. */
export function conRango(f: Filtros, n: Nutriente, r: Rango | null): Filtros {
  const { [n]: _, ...otros } = f.rangos;
  return { ...f, rangos: !r || (r.desde === null && r.hasta === null) ? otros : { ...otros, [n]: alDerecho(r) } };
}

/** Cómo entra un alimento en lo que se elige: la receta tiene que llevarlo, o no puede llevarlo. */
export type ComoVa = 'con' | 'sin';
/** Más que estos de cada lado ya no es elegir. */
const INGREDIENTES_COMO_MUCHO = 12;
export const comoVa = (f: Pick<Filtros, 'con' | 'sin'>, id: string): ComoVa | null => (f.con.includes(id) ? 'con' : f.sin.includes(id) ? 'sin' : null);
/** Un alimento va de un solo lado; `null` lo saca de los dos. */
export function conIngrediente(f: Filtros, id: string, como: ComoVa | null): Filtros {
  const lado = (ids: readonly string[], va: boolean): string[] => [...ids.filter((x) => x !== id), ...(va ? [id] : [])].slice(-INGREDIENTES_COMO_MUCHO);
  return { ...f, con: lado(f.con, como === 'con'), sin: lado(f.sin, como === 'sin') };
}

/** Unos rangos que se eligen de un toque. Lo demás que se eligió sigue puesto. */
export interface Atajo {
  readonly clave: string;
  readonly texto: string;
  /** Qué conviene mirar en el mapa para verlo; `null`: lo que ya se mira. */
  readonly ver: Aporte | null;
  readonly rangos: Rangos;
}
export const ATAJOS: readonly Atajo[] = [
  { clave: 'livianas', texto: 'Livianas con mucha proteína', ver: 'proteinas', rangos: { kcal: { desde: null, hasta: 400 }, proteinas: { desde: 25, hasta: null } } },
  { clave: 'proteinas', texto: '40 g o más de proteínas', ver: 'proteinas', rangos: { proteinas: { desde: 40, hasta: null } } },
  { clave: 'medias', texto: 'De 500 a 600 kcal', ver: null, rangos: { kcal: { desde: 500, hasta: 600 } } },
];
export const conAtajo = (f: Filtros, a: Atajo): Filtros => ({ ...f, ver: a.ver ?? f.ver, rangos: a.rangos });
const mismoRango = (a: Rango | undefined, b: Rango | undefined): boolean => a?.desde === b?.desde && a?.hasta === b?.hasta;
/** Si lo marcado es justo eso. */
export const estaPuesto = (f: Pick<Filtros, 'rangos'>, a: Atajo): boolean => NUTRIENTES.every((n) => mismoRango(f.rangos[n], a.rangos[n]));
/** Tocarlo otra vez lo suelta. */
export const alternarAtajo = (f: Filtros, a: Atajo): Filtros => (estaPuesto(f, a) ? { ...f, rangos: {} } : conAtajo(f, a));

// ─── Cuáles quedan ────────────────────────────────────────────────────────────────────────────

export const esDe = (r: UnaReceta, de: FiltroDeQuien, favoritas: ReadonlySet<string>): boolean =>
  de === 'todas' || (de === 'tuyas' ? r.de === 'TUYA' : de === 'be' ? r.de === 'BE' : favoritas.has(claveDeFavorita(r.recipeId)));

/** Nadie más contesta: se busca en lo que ya se leyó. */
const NADIE: readonly { readonly recipeId: string; readonly matchedAlternativeName: string | null }[] = [];
export interface LasEncontradas extends LoEncontrado<UnaReceta> {
  /** Ninguna se llama así: son las que lo llevan entre sus ingredientes. */
  readonly porLoQueLlevan: boolean;
}
/**
 * Las que llevan lo escrito en el nombre. Si ninguna se llama así, las que lo llevan entre sus ingredientes: quien escribe «ajo» y
 * no hay una receta con ese nombre busca las que tienen. No se mezclan: «pollo» no trae todo lo que lleva caldo de pollo.
 */
export function encontrar(todas: readonly UnaReceta[], texto: string): LasEncontradas {
  const e = encontrarEn(todas, texto, NADIE, { cual: (x) => x.recipeId, donde: (r) => r.name, siNo: (r) => r.receta.ingredients.map((i) => i.name).join(' · ') });
  const buscado = loBuscado(texto);
  return { ...e, porLoQueLlevan: buscado.length > 0 && e.encontrados.length > 0 && !e.encontrados.some((r) => loDice(r.name, buscado)) };
}

export const deSusComidas = (lista: readonly UnaReceta[], comidas: readonly Comida[]): UnaReceta[] => (comidas.length === 0 ? [...lista] : lista.filter((r) => comidasDe(r).some((c) => comidas.includes(c))));
export function cuantasPorComida(lista: readonly UnaReceta[]): ReadonlyMap<Comida, number> {
  const cuantas = new Map<Comida, number>();
  for (const r of lista) for (const c of comidasDe(r)) cuantas.set(c, (cuantas.get(c) ?? 0) + 1);
  return cuantas;
}

/** Una sin el dato no entra en ningún rango de ese dato: no se sabe si cumple. */
const entra = (valor: number | null, r: Rango): boolean => valor !== null && (r.desde === null || valor >= r.desde) && (r.hasta === null || valor <= r.hasta);
export const conSusValores = (lista: readonly UnaReceta[], rangos: Rangos): UnaReceta[] => lista.filter((r) => NUTRIENTES.every((n) => !rangos[n] || entra(r.porcion[n], rangos[n])));

export const conEsosIngredientes = (lista: readonly UnaReceta[], { con, sin }: Pick<Filtros, 'con' | 'sin'>): UnaReceta[] =>
  con.length + sin.length === 0 ? [...lista] : lista.filter((r) => con.every((id) => r.lleva.has(id)) && !sin.some((id) => r.lleva.has(id)));

/** Un alimento de los que llevan las recetas. */
export interface Ingrediente {
  readonly catalogItemId: string;
  readonly name: string;
  /** En cuántas recetas está. */
  readonly enCuantas: number;
}
/** Los alimentos que llevan esas recetas, por orden alfabético. Uno que está dos veces en una receta cuenta una. */
export function ingredientesDe(lista: readonly UnaReceta[]): Ingrediente[] {
  const hay = new Map<string, { name: string; enCuantas: number }>();
  for (const r of lista) {
    const vistos = new Set<string>();
    for (const i of r.receta.ingredients) {
      if (vistos.has(i.catalogItemId)) continue;
      vistos.add(i.catalogItemId);
      const ya = hay.get(i.catalogItemId);
      if (ya) ya.enCuantas += 1;
      else hay.set(i.catalogItemId, { name: i.name, enCuantas: 1 });
    }
  }
  return enOrdenAlfabetico([...hay].map(([catalogItemId, x]) => ({ catalogItemId, ...x })));
}
/** Los que llevan lo escrito en el nombre, con la regla de siempre: sin tildes, en singular o en plural. Con «pollo», el pollo va antes que el repollo. */
export function ingredientesCon(todos: readonly Ingrediente[], texto: string): Ingrediente[] {
  const buscado = loBuscado(texto);
  return buscado.length === 0 ? [...todos] : todos.filter((i) => loDice(i.name, buscado)).sort((a, b) => queTanDirecto(a, buscado) - queTanDirecto(b, buscado));
}

/**
 * En el orden elegido. Por nombre, primero las favoritas. Las que no tienen el dato van al final; las que empatan, por nombre. Con
 * algo escrito, primero las que se llaman así.
 */
export function ordenar(lista: readonly UnaReceta[], f: Pick<Filtros, 'ver' | 'orden'>, favoritas: ReadonlySet<string>, texto = ''): UnaReceta[] {
  const buscado = loBuscado(texto);
  const porValor =
    (n: Nutriente, sentido: 1 | -1) =>
    (a: UnaReceta, b: UnaReceta): number => {
      const [x, y] = [a.porcion[n], b.porcion[n]];
      return x === null || y === null ? Number(x === null) - Number(y === null) : (x - y) * sentido;
    };
  const esFavorita = (r: UnaReceta): boolean => favoritas.has(claveDeFavorita(r.recipeId));
  const comparar: Readonly<Record<Orden, (a: UnaReceta, b: UnaReceta) => number>> = {
    nombre: (a, b) => Number(esFavorita(b)) - Number(esFavorita(a)),
    mas: porValor(f.ver, -1),
    menos: porValor(f.ver, 1),
    'mas-kcal': porValor('kcal', -1),
    'menos-kcal': porValor('kcal', 1),
    uso: (a, b) => b.receta.usedInPlans - a.receta.usedInPlans,
    recientes: (a, b) => Date.parse(b.receta.updatedAt) - Date.parse(a.receta.updatedAt),
  };
  const enOrden = enOrdenAlfabetico(lista).sort(comparar[f.orden]);
  return buscado.length > 0 ? enOrden.sort((a, b) => queTanDirecto(a, buscado) - queTanDirecto(b, buscado)) : enOrden;
}

// ─── El mapa ──────────────────────────────────────────────────────────────────────────────────

export interface EjeDeRecetas extends Escala {
  readonly desde: number;
  readonly pareja: boolean;
  /** Los valores que se marcan, de menor a mayor. */
  readonly guias: readonly number[];
}

/** Hasta dónde puede llegar un eje: una receta fuera de serie no aprieta a las demás contra un rincón, y queda en el borde. */
const TOPE_MAXIMO: Readonly<Record<Nutriente, number>> = { kcal: 1500, proteinas: 120, carbohidratos: 240, grasas: 120, fibra: 60 };
/** Con qué se dibuja el mapa mientras no se leyó ninguna. */
const SIN_NINGUNA: Readonly<Record<Nutriente, readonly [number, number]>> = { kcal: [200, 700], proteinas: [0, 55], carbohidratos: [0, 110], grasas: [0, 45], fibra: [0, 23] };
/** La fibra va en escala de raíz, como en Alimentos: casi todas tienen poca y unas pocas, mucha. */
const GUIAS_EN_RAIZ: readonly number[] = [0, 1, 5, 10, 20, 30, 50];
const pasoLindo = (alcance: number): number => (alcance <= 12 ? 2 : alcance <= 30 ? 5 : alcance <= 65 ? 10 : alcance <= 130 ? 20 : 50);
const DE_A_CUANTO = 50;
const CON_AIRE = 10;

/**
 * El eje de un valor, a la medida de lo que hay: de un número redondo a otro, con un poco de aire. Las calorías empiezan donde
 * empiezan las recetas (ninguna porción tiene 0 kcal); los gramos, en cero. Se arma con todas las que se leyeron y no con las que
 * quedan: al elegir, los puntos no se mueven de lugar.
 */
export function ejeDe(n: Nutriente, valores: readonly (number | null)[]): EjeDeRecetas {
  const hay = valores.filter((v): v is number => v !== null);
  const [menor, mayor] = hay.length > 0 ? [Math.min(...hay), Math.min(Math.max(...hay), TOPE_MAXIMO[n])] : SIN_NINGUNA[n];
  if (n === 'kcal') {
    const tope = Math.min(TOPE_MAXIMO.kcal, Math.ceil((mayor + CON_AIRE) / DE_A_CUANTO) * DE_A_CUANTO);
    const desde = Math.max(0, Math.min(tope - 2 * DE_A_CUANTO, Math.floor((menor - CON_AIRE) / DE_A_CUANTO) * DE_A_CUANTO));
    const paso = tope - desde <= 250 ? 50 : tope - desde <= 700 ? 100 : 200;
    const guias: number[] = [];
    for (let g = Math.ceil((desde + 1) / paso) * paso; g < tope; g += paso) guias.push(g);
    return { desde, tope, pareja: true, guias };
  }
  const paso = pasoLindo(mayor);
  const tope = Math.min(TOPE_MAXIMO[n], Math.max(paso, Math.ceil((mayor * 1.04) / paso) * paso));
  if (n === 'fibra') return { desde: 0, tope, pareja: false, guias: GUIAS_EN_RAIZ.filter((g) => g <= tope) };
  return { desde: 0, tope, pareja: true, guias: Array.from({ length: Math.floor(tope / paso) + 1 }, (_, i) => i * paso) };
}

// ─── En palabras ──────────────────────────────────────────────────────────────────────────────

export const enRecetas = (n: number): string => (n === 0 ? 'Ninguna receta' : n === 1 ? '1 receta' : `${numero(n)} recetas`);
export const enPorciones = (n: number): string => (n === 1 ? '1 porción' : `${numero(n)} porciones`);

/** «3 recetas con «pollo»», «Ninguna receta con «pollo» y esos filtros». */
export const tituloDeLaLista = (cuantas: number, f: Filtros, buscado = ''): string => `${enRecetas(cuantas)}${conQue(buscado, cuantas === 0 && hayFiltros(f))}`;

/** «En 2 planes tuyos», «En ningún plan tuyo». La cuenta es de quien lee: no es un dato de la receta. */
export const enCuantosPlanes = (n: number): string => (n === 0 ? 'En ningún plan tuyo' : n === 1 ? 'En 1 plan tuyo' : `En ${numero(n)} planes tuyos`);

// ─── Las cantidades ───────────────────────────────────────────────────────────────────────────

/** Para cuántas porciones se pueden ver las cantidades: lo mismo que puede rendir una receta. */
export const PORCIONES_COMO_MUCHO = 50;
/** Cuánto va de un ingrediente para otra cantidad de porciones. */
export const cantidadPara = (cantidad: number, rinde: number, para: number): number => (cantidad * para) / rinde;
/** «7,5 g», «120 g»: con un decimal solo cuando es poco, que es cuando se nota. */
export const enCantidad = (valor: number, unidad: 'g' | 'ml'): string => `${numero(valor, valor < 10 ? 1 : 0)}${JUNTO}${unidad}`;

// ─── La cuenta ────────────────────────────────────────────────────────────────────────────────

/** Qué falta para completar la cuenta: de qué ingrediente y por qué, y a qué valores les falta por eso. */
export interface Faltante {
  readonly que: string;
  readonly afecta: readonly Nutriente[];
}
/** Lo que no se pudo sumar, una vez por ingrediente y motivo. Sin esto, un valor «Sin dato» no dice por qué. */
export function faltantesDe(calculo: CalculoDeReceta, ingredientes: readonly { readonly order: number; readonly name: string }[]): Faltante[] {
  const nombres = new Map(ingredientes.map((i) => [String(i.order), i.name]));
  const hay = new Map<string, Nutriente[]>();
  for (const n of NUTRIENTES) {
    for (const f of calculo.total[NUTRIENTE[n].campo].missing) {
      const que = `${nombres.get(f.key) ?? `Ingrediente ${f.key}`}: ${ETIQUETA_DE_FALTANTE[f.reason]}`;
      hay.set(que, [...new Set([...(hay.get(que) ?? []), n])]);
    }
  }
  return [...hay].map(([que, afecta]) => ({ que, afecta }));
}

// ─── La dirección ─────────────────────────────────────────────────────────────────────────────

export const RUTA_DE_RECETAS = '/nuevo/recetas';
const UN_ID = /^[A-Za-z0-9-]{1,80}$/;
const ids = (texto: string | null): string[] => [...new Set((texto ?? '').split(',').filter((x) => UN_ID.test(x)))].slice(0, INGREDIENTES_COMO_MUCHO);

/** Lo que no se entiende se deja de lado: un enlace viejo o mal copiado abre la lista igual. */
export function leerFiltros(p: { readonly get: (nombre: string) => string | null }): Filtros {
  const pedidas = (p.get('comida') ?? '').split(',');
  const con = ids(p.get('con'));
  const base: Filtros = {
    ...SIN_FILTROS,
    de: DE_QUIEN.find((o) => o.valor === p.get('de'))?.valor ?? SIN_FILTROS.de,
    comidas: COMIDAS.filter((c) => pedidas.includes(enLaDireccion(nombreDeLaComida(c)))),
    ver: APORTES.find((n) => n === p.get('ver')) ?? SIN_FILTROS.ver,
    orden: ORDENES.find((o) => o === p.get('orden')) ?? SIN_FILTROS.orden,
    con,
    sin: ids(p.get('sin')).filter((id) => !con.includes(id)),
  };
  return NUTRIENTES.reduce((f, n) => conRango(f, n, leerRango(p.get(n))), base);
}

/** Lo que se escribe en el buscador no va: nunca viaja en la dirección (`lib/copy.ts`). */
export function hrefDeRecetas(f: Filtros, receta: string | null = null): string {
  const partes = [
    f.de === SIN_FILTROS.de ? null : `de=${f.de}`,
    f.comidas.length > 0 ? `comida=${f.comidas.map((c) => enLaDireccion(nombreDeLaComida(c))).join(',')}` : null,
    f.ver === SIN_FILTROS.ver ? null : `ver=${f.ver}`,
    f.orden === SIN_FILTROS.orden ? null : `orden=${f.orden}`,
    ...NUTRIENTES.map((n) => (f.rangos[n] ? `${n}=${f.rangos[n].desde ?? ''}-${f.rangos[n].hasta ?? ''}` : null)),
    f.con.length > 0 ? `con=${f.con.map(encodeURIComponent).join(',')}` : null,
    f.sin.length > 0 ? `sin=${f.sin.map(encodeURIComponent).join(',')}` : null,
    receta ? `receta=${encodeURIComponent(receta)}` : null,
  ].filter((x): x is string => x !== null);
  return partes.length > 0 ? `${RUTA_DE_RECETAS}?${partes.join('&')}` : RUTA_DE_RECETAS;
}

const YA_LO_DICE = { RAW: /(^|[^\p{L}])crud[oa]s?(?!\p{L})/iu, COOKED: /(^|[^\p{L}])cocid[oa]s?(?!\p{L})/iu, AS_PURCHASED: null } as const;
/** «crudo», «cocido»: cómo se pesa. `null` si el nombre ya lo dice: «Cebolla cruda» no lleva «crudo» al lado. */
export const comoSePesa = (i: { readonly name: string; readonly preparationState: keyof typeof YA_LO_DICE }): string | null => (YA_LO_DICE[i.preparationState]?.test(i.name) ? null : ETIQUETA_DE_PREPARACION[i.preparationState].toLowerCase());
