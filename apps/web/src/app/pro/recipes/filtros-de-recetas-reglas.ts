/**
 * DL-238 · los filtros al elegir recetas, sin React: el estado de la pantalla y los parámetros que se mandan a la API
 * (API-REC-02 y API-RCT-01 los resuelven en la base, para que la lista pagine bien).
 */
import { NOMBRE_DE_SIN_TIPO, NOMBRE_DEL_TIPO_DE_COMIDA, SIN_TIPO_DE_COMIDA, TIPOS_DE_COMIDA_DE_RECETA, tipoDeComidaPorElNombre, type FiltrosDeRecetasEnLaApi } from '@be/domain';

export interface AlimentoElegido {
  readonly id: string;
  readonly nombre: string;
}

export interface FiltrosElegidos {
  /** Tipos de comida (alguno de ellos), y `UNSPECIFIED` para las «Sin indicar». */
  readonly tipos: readonly string[];
  readonly contiene: AlimentoElegido | null;
  readonly sin: AlimentoElegido | null;
  /** Lo escrito, tal cual: «25» o «12,5». */
  readonly proteinaMinima: string;
  readonly kcalMinima: string;
  readonly kcalMaxima: string;
  /** Las que más usa el profesional, primero (el orden de entrada: no hace falta filtrar). */
  readonly porUso: boolean;
}

export const FILTROS_VACIOS: FiltrosElegidos = { tipos: [], contiene: null, sin: null, proteinaMinima: '', kcalMinima: '', kcalMaxima: '', porUso: true };

/** Los chips del tipo, en el orden de la lista, y «Sin indicar» al final. */
export const OPCIONES_DE_TIPO: readonly { readonly valor: string; readonly texto: string }[] = [
  ...TIPOS_DE_COMIDA_DE_RECETA.map((t) => ({ valor: t, texto: NOMBRE_DEL_TIPO_DE_COMIDA[t] })),
  { valor: SIN_TIPO_DE_COMIDA, texto: NOMBRE_DE_SIN_TIPO },
];

/** El tipo con que arranca el filtro al abrir el cajón desde una comida, por su nombre (o ninguno si no se reconoce). */
export function filtrosDeLaComida(comida: string | null | undefined): FiltrosElegidos {
  const tipo = comida ? tipoDeComidaPorElNombre(comida) : null;
  return { ...FILTROS_VACIOS, tipos: tipo ? [tipo] : [] };
}

/** Un número escrito con coma o punto, entre 0 y el máximo; vacío o inválido, `null`. */
export function numeroEscrito(texto: string, maximo: number): number | null {
  const t = texto.trim().replace(',', '.');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n <= maximo ? n : null;
}

/** Lo que no se puede pedir, en palabras (y no se manda): un rango de calorías al revés o un número que no lo es. */
export function problemaDeLosFiltros(f: FiltrosElegidos): string | null {
  for (const [texto, que, maximo] of [
    [f.proteinaMinima, 'la proteína', 500],
    [f.kcalMinima, 'las calorías mínimas', 5000],
    [f.kcalMaxima, 'las calorías máximas', 5000],
  ] as const) {
    if (texto.trim() && numeroEscrito(texto, maximo) === null) return `Escribí ${que} con números (hasta ${maximo}).`;
  }
  const min = numeroEscrito(f.kcalMinima, 5000);
  const max = numeroEscrito(f.kcalMaxima, 5000);
  if (min !== null && max !== null && min > max) return 'Las calorías mínimas son más que las máximas.';
  if (f.contiene && f.sin && f.contiene.id === f.sin.id) return `«${f.contiene.nombre}» no puede estar y no estar a la vez.`;
  return null;
}

/** Los parámetros de la API. Con un problema, solo el texto y el orden (lo demás espera a que se corrija). */
export function parametrosDeLosFiltros(f: FiltrosElegidos, texto: string, ordenDeSiempre: 'recent' | 'name'): FiltrosDeRecetasEnLaApi {
  const salida: FiltrosDeRecetasEnLaApi = {};
  const q = texto.trim().slice(0, 80);
  if (q) salida.q = q;
  if (f.porUso) salida.sort = 'use';
  else if (ordenDeSiempre === 'name') salida.sort = 'name';
  if (problemaDeLosFiltros(f)) return salida;
  if (f.tipos.length > 0) salida.mealType = OPCIONES_DE_TIPO.filter((o) => f.tipos.includes(o.valor)).map((o) => o.valor).join(',');
  if (f.contiene) salida.containsFood = f.contiene.id;
  if (f.sin) salida.withoutFood = f.sin.id;
  const proteina = numeroEscrito(f.proteinaMinima, 500);
  const kcalMinima = numeroEscrito(f.kcalMinima, 5000);
  const kcalMaxima = numeroEscrito(f.kcalMaxima, 5000);
  if (proteina !== null) salida.minProteinG = String(proteina);
  if (kcalMinima !== null) salida.minKcal = String(kcalMinima);
  if (kcalMaxima !== null) salida.maxKcal = String(kcalMaxima);
  return salida;
}

/** Cuántos filtros hay puestos (el orden no cuenta): para «Borrar los filtros (3)». */
export function cuantosFiltros(f: FiltrosElegidos): number {
  return f.tipos.length + (f.contiene ? 1 : 0) + (f.sin ? 1 : 0) + (f.proteinaMinima.trim() ? 1 : 0) + (f.kcalMinima.trim() || f.kcalMaxima.trim() ? 1 : 0);
}

/** La clave de lo que se pide: cambia cuando hay que volver a leer la lista. */
export const claveDeLaConsulta = (p: FiltrosDeRecetasEnLaApi): string => JSON.stringify(Object.entries(p).sort(([a], [b]) => a.localeCompare(b)));

// ─── En la dirección de la página (/pro/recipes) ──────────────────────────────────────────────────────────────────

/**
 * Los filtros de «Mis recetas» y del Recetario de BE viven en la dirección, con parámetros simples, así al volver de una
 * receta siguen puestos: `q` (el nombre), `tipo` (separados por coma), `contiene` y `sin` (el elemento del catálogo) con su
 * nombre (`contiene-nombre`, `sin-nombre`, para el chip), `proteina`, `kcal-desde`, `kcal-hasta` y `orden=siempre` (sin él,
 * las que más usa primero).
 */
export const PARAMETROS_DE_LOS_FILTROS_EN_LA_DIRECCION = ['q', 'tipo', 'contiene', 'contiene-nombre', 'sin', 'sin-nombre', 'proteina', 'kcal-desde', 'kcal-hasta', 'orden'] as const;

export function filtrosDeLaDireccion(p: { get(nombre: string): string | null }): { filtros: FiltrosElegidos; texto: string } {
  const validos = new Set(OPCIONES_DE_TIPO.map((o) => o.valor));
  const alimento = (id: string | null, nombre: string | null): AlimentoElegido | null => (id && /^[0-9a-f-]{36}$/i.test(id) ? { id, nombre: nombre?.trim() || 'el alimento elegido' } : null);
  return {
    texto: (p.get('q') ?? '').slice(0, 80),
    filtros: {
      tipos: (p.get('tipo') ?? '').split(',').filter((t) => validos.has(t)),
      contiene: alimento(p.get('contiene'), p.get('contiene-nombre')),
      sin: alimento(p.get('sin'), p.get('sin-nombre')),
      proteinaMinima: p.get('proteina') ?? '',
      kcalMinima: p.get('kcal-desde') ?? '',
      kcalMaxima: p.get('kcal-hasta') ?? '',
      porUso: p.get('orden') !== 'siempre',
    },
  };
}

/** Lo elegido, como parámetros de la dirección (solo lo que no está vacío). */
export function consultaDeLosFiltros(f: FiltrosElegidos, texto: string): string {
  const p = new URLSearchParams();
  if (texto.trim()) p.set('q', texto.trim().slice(0, 80));
  if (f.tipos.length > 0) p.set('tipo', OPCIONES_DE_TIPO.filter((o) => f.tipos.includes(o.valor)).map((o) => o.valor).join(','));
  if (f.contiene) (p.set('contiene', f.contiene.id), p.set('contiene-nombre', f.contiene.nombre));
  if (f.sin) (p.set('sin', f.sin.id), p.set('sin-nombre', f.sin.nombre));
  if (f.proteinaMinima.trim()) p.set('proteina', f.proteinaMinima.trim());
  if (f.kcalMinima.trim()) p.set('kcal-desde', f.kcalMinima.trim());
  if (f.kcalMaxima.trim()) p.set('kcal-hasta', f.kcalMaxima.trim());
  if (!f.porUso) p.set('orden', 'siempre');
  return p.toString();
}