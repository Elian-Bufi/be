/**
 * La mesa de la lámina, sin React ni red (`test/nuevo-antropo-lamina.test.mjs`): qué dice su dirección, qué puede llevar cada hoja y qué
 * queda al quitar algo. El dibujo y las cuentas de la imagen son los de siempre (`lamina-dibujo.tsx` y `lamina.ts` de `@be/domain`):
 * con todo puesto, la imagen es la misma que se arma en la versión anterior.
 */
import {
  agruparPorCategoria,
  clavesDelEncuadre,
  clavesSinLugarEnLaLamina,
  COPY_ANTROPOMETRIA,
  DATOS_DE_LA_TOMA,
  DIAMETROS_DE_LA_LAMINA,
  ETIQUETA_DE_CLASE_DE_DATO,
  FAMILIA_DE_LA_HOJA,
  FRANJA_DE_LA_SERIE,
  MAXIMO_DE_TOMAS_EN_SERIE,
  nombreDeMetrica,
  repartirConclusiones,
  ROTULO_EN_LA_LAMINA,
  SERIES_EN_EVOLUCION,
  textoDelValor,
  unidadVisible,
  type EncuadreDeLaLamina,
  type HojaDeLaLamina,
  type ResultadoDeLaToma,
  type SerieConNombre,
  type ValorDeLaLamina,
} from '@be/domain';
import type { SeccionDeLaLamina } from '../../../../pro/advisees/anthropometry/lamina-dibujo';
import { comoSeLlama, familiaDe, hrefDeMirando, leerMirando, type Mirando, type Toma } from './lectura';

const C = COPY_ANTROPOMETRIA;

// ─── Lo que dice la dirección ─────────────────────────────────────────────────────────────────

/** Las tres hojas, con el nombre que llevan escrito. Con varias tomas, la tercera es «Evolución». */
export const HOJAS = ['circunferencias', 'pliegues', 'conclusiones'] as const;
export type Hoja = (typeof HOJAS)[number];
export const EN_EL_DIBUJO: Readonly<Record<Hoja, HojaDeLaLamina>> = { circunferencias: 'CIRCUNFERENCIAS', pliegues: 'PLIEGUES', conclusiones: 'CONCLUSIONES' };
export const nombreDeLaHoja = (hoja: Hoja, varias: boolean): string => (hoja === 'conclusiones' && varias ? C.evolucion : C.laminaHojas[EN_EL_DIBUJO[hoja]]);
/** La que pide la dirección o, si no es ninguna, la primera. */
export const laHoja = (pedida: string | null): Hoja => HOJAS.find((h) => h === pedida) ?? 'circunferencias';

const ENCUADRES: Readonly<Record<string, EncuadreDeLaLamina>> = { superior: 'TREN_SUPERIOR', inferior: 'TREN_INFERIOR' };

/** Lo que se está armando. Cuál de las hojas es la elegida va aparte (`lamina`): la maneja `useEnLaDireccion`. */
export interface Armando {
  /** Lo que se mira debajo, y la toma que esté abierta: al cerrar la lámina sigue ahí. */
  readonly mirando: Mirando;
  readonly toma: string | null;
  /** De qué toma se arma. `null`: de la última con perímetros o pliegues. */
  readonly de: string | null;
  /** Varias tomas en una lámina: las últimas, o cuáles. `null`: es de una sola. */
  readonly varias: 'ultimas' | readonly string[] | null;
  readonly encuadre: EncuadreDeLaLamina;
}
const leerVarias = (dice: string | null): Armando['varias'] => (!dice ? null : dice === 'ultimas' ? 'ultimas' : dice === 'ninguna' ? [] : dice.split(',').filter(Boolean));

export const leerArmando = (p: { readonly get: (nombre: string) => string | null }): Armando => ({
  mirando: leerMirando(p),
  toma: p.get('toma') || null,
  de: p.get('de') || null,
  varias: leerVarias(p.get('varias')),
  encuadre: ENCUADRES[p.get('encuadre') ?? ''] ?? 'ENTERO',
});
/** Sin hoja, la dirección de lo que hay debajo. */
export function hrefDeArmando({ mirando, toma, de, varias, encuadre }: Armando, hoja: string | null): string {
  const debajo = hrefDeMirando(mirando, toma);
  if (!hoja) return debajo;
  const suyos = new URLSearchParams({
    lamina: hoja,
    ...(de ? { de } : {}),
    ...(varias === null ? {} : { varias: varias === 'ultimas' ? varias : varias.join(',') || 'ninguna' }),
    ...(encuadre === 'ENTERO' ? {} : { encuadre: Object.keys(ENCUADRES).find((e) => ENCUADRES[e] === encuadre)! }),
  });
  return `${debajo}&${suyos}`;
}

// ─── De qué tomas ─────────────────────────────────────────────────────────────────────────────

/** Cuántas lleva si no se eligió. */
const LAS_ULTIMAS = 4;

const VA_EN_LA_LAMINA = new Set(['perimetros', 'pliegues']);
/** De qué toma se arma: sin elegir, la última con algo para la figura. Si la pedida no está entre las suyas, es esa y se dice. */
export function laTomaElegida(tomas: readonly Toma[], de: string | null): { readonly toma: Toma; readonly noEsta: boolean } {
  const suya = tomas.find((t) => t.id === de);
  const conFigura = tomas.filter((t) => [...t.metricas].some((m) => VA_EN_LA_LAMINA.has(familiaDe(m))));
  return { toma: suya ?? conFigura[conFigura.length - 1] ?? tomas[tomas.length - 1]!, noEsta: de !== null && !suya };
}
/** Las de una lámina con varias, por fecha: la más vieja es T1. */
export const lasElegidas = (tomas: readonly Toma[], varias: 'ultimas' | readonly string[]): Toma[] =>
  varias === 'ultimas' ? tomas.slice(-LAS_ULTIMAS) : tomas.filter((t) => varias.includes(t.id)).slice(-MAXIMO_DE_TOMAS_EN_SERIE);
export const conOSinEsa = (elegidas: readonly Toma[], id: string): string[] => (elegidas.some((t) => t.id === id) ? elegidas.filter((t) => t.id !== id).map((t) => t.id) : [...elegidas.map((t) => t.id), id]);

// ─── Qué lleva cada hoja ──────────────────────────────────────────────────────────────────────

type Valores = ReadonlyMap<string, ValorDeLaLamina>;

/** Algo que se pone o se quita de una hoja. */
export interface Parte {
  readonly clave: string;
  /** Lo que se va de la imagen al quitarla. */
  readonly claves: readonly string[];
  readonly texto: string;
  readonly detalle: string | null;
  /** De qué tema es, si van por temas. */
  readonly tema?: string;
}
const una = (clave: string, texto: string, detalle: string | null = null): Parte => ({ clave, claves: [clave], texto, detalle });

/** Lo que se midió y va en la hoja, en el orden en que está dibujado: los sitios de la figura y, aparte, lo del pie o de la franja. */
export function lasPartes(hoja: Exclude<Hoja, 'conclusiones'>, encuadre: EncuadreDeLaLamina, tomas: readonly Valores[], varias: boolean): Parte[] {
  const hay = (clave: string): boolean => tomas.some((t) => t.has(clave));
  const enElDibujo = EN_EL_DIBUJO[hoja] as Exclude<HojaDeLaLamina, 'CONCLUSIONES'>;
  const enLaFigura = clavesDelEncuadre(FAMILIA_DE_LA_HOJA[enElDibujo], encuadre).flat().filter(hay);
  const aparte = varias
    ? FRANJA_DE_LA_SERIE[enElDibujo].filter((f) => hay(f.clave)).map((f) => una(f.clave, comoSeLlama(f.clave).nombre))
    : // Van los tres en un solo bloque: si se quitara uno, ahí quedaría un guion, como si no se hubiera medido.
      hoja === 'circunferencias' && DIAMETROS_DE_LA_LAMINA.some(hay)
      ? [{ clave: 'diametros', claves: DIAMETROS_DE_LA_LAMINA, texto: 'Los diámetros', detalle: null }]
      : [];
  return [...enLaFigura.map((clave) => una(clave, ROTULO_EN_LA_LAMINA[clave])), ...aparte];
}

export const sinLasQuitadas = (valores: Valores, quitadas: ReadonlySet<string>): Valores => (quitadas.size === 0 ? valores : new Map([...valores].filter(([clave]) => !quitadas.has(clave))));

/** Pone o quita. Las que ya estaban quitadas y en esta hoja no se ven siguen como estaban. */
export function ponerOQuitar(quitadas: ReadonlySet<string>, claves: readonly string[], va: boolean): ReadonlySet<string> {
  const quedan = new Set(quitadas);
  for (const c of claves) {
    if (va) quedan.delete(c);
    else quedan.add(c);
  }
  return quedan;
}

/**
 * Lo que se calculó con una toma, por tema: primero lo que se midió para calcularlo y después cada resultado con su método. El tema ya
 * dice qué es; sin tema, va debajo. Dos del mismo método se distinguen por la versión y, si es la misma, por cuándo se calcularon.
 */
export function lasSecciones(valores: Valores, resultados: readonly ResultadoDeLaToma[], cuando: (instante: string) => string): SeccionDeLaLamina[] {
  const datos = DATOS_DE_LA_TOMA.flatMap((clave) => {
    const v = valores.get(clave);
    return v ? [{ clave, rotulo: nombreDeMetrica(clave), detalle: ETIQUETA_DE_CLASE_DE_DATO[v.clase], valor: textoDelValor(v), unidad: unidadVisible(v.unidad) }] : [];
  });
  // La clave es el método y no el cálculo: lo que se quita en una toma sigue quitado al pasar a otra.
  const vistos = new Map<string, number>();
  const claveDe = (grupo: string): string => {
    const veces = (vistos.get(grupo) ?? 0) + 1;
    vistos.set(grupo, veces);
    return veces === 1 ? grupo : `${grupo}#${veces}`;
  };
  return [
    ...(datos.length > 0 ? [{ titulo: C.laminaDatosDeLaToma, filas: datos }] : []),
    ...agruparPorCategoria(resultados).map((s) => ({
      titulo: s.categoria ? (C.categoriaDeMetodo[s.categoria] ?? s.categoria) : C.laminaOtrosCalculos,
      filas: s.resultados.map((r) => {
        const delMismo = s.resultados.filter((o) => o.metodo === r.metodo);
        const deLaMisma = delMismo.filter((o) => o.version === r.version);
        const detalle = [s.categoria ? null : r.nombre, delMismo.length > 1 ? `${C.versionDelMetodo} ${r.version}` : null, deLaMisma.length > 1 ? cuando(r.registradoEn) : null].filter((p) => p !== null).join(' · ');
        return { clave: claveDe(r.valor.grupo), rotulo: r.metodo, detalle: detalle || null, valor: textoDelValor(r.valor), unidad: unidadVisible(r.valor.unidad) };
      }),
    })),
  ];
}
export const lasFilas = (secciones: readonly SeccionDeLaLamina[]): Parte[] => secciones.flatMap((s) => s.filas.map((f) => ({ ...una(f.clave, f.rotulo, s.titulo === C.laminaDatosDeLaToma ? null : f.detalle), tema: s.titulo })));
export const sinLasFilas = (secciones: readonly SeccionDeLaLamina[], quitadas: ReadonlySet<string>): SeccionDeLaLamina[] => secciones.map((s) => ({ ...s, filas: s.filas.filter((f) => !quitadas.has(f.clave)) })).filter((s) => s.filas.length > 0);
/** Las que no entran en la imagen, aunque estén puestas. */
export function lasQueNoEntran(secciones: readonly SeccionDeLaLamina[]): string[] {
  const entran = new Map(repartirConclusiones(secciones.map((s) => s.filas.length)).tarjetas.map((t) => [t.indice, t.filas]));
  return secciones.flatMap((s, i) => s.filas.slice(entran.get(i) ?? 0).map((f) => (f.detalle ? `${f.rotulo} (${f.detalle})` : f.rotulo)));
}

/** Las que van en «Evolución»: las elegidas o, sin elegir, las primeras. */
export function lasSeries(todas: readonly SerieConNombre[], elegidas: readonly string[] | null): SerieConNombre[] {
  const van = new Set(elegidas ?? todas.slice(0, SERIES_EN_EVOLUCION.porDefecto).map((s) => s.clave));
  return todas.filter((s) => van.has(s.clave)).slice(0, SERIES_EN_EVOLUCION.maximo);
}
export const lasPartesDeSeries = (todas: readonly SerieConNombre[]): Parte[] => todas.map((s) => una(s.clave, s.nombre, s.metodo));

/** Lo que se midió y no tiene lugar en ninguna de las tres hojas, con su valor. */
export const sinLugar = (valores: Valores): string[] => clavesSinLugarEnLaLamina(valores).map((clave) => [nombreDeMetrica(clave), textoDelValor(valores.get(clave)!), unidadVisible(valores.get(clave)!.unidad)].filter(Boolean).join(' '));
