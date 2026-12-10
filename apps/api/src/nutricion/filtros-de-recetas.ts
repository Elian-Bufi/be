import { SIN_TIPO_DE_COMIDA, TIPOS_DE_COMIDA_DE_RECETA, type TipoDeComidaDeReceta } from '@be/domain';
import { Prisma, type TipoDeComidaDeReceta as TipoEnLaBase } from '@prisma/client';
import { CON_MARCA, SIN_MARCA, sinMarcas } from '../http/busqueda';
import { errores } from '../http/errores';

/**
 * DL-238 · los filtros al elegir recetas (API-REC-02 y API-RCT-01), resueltos en la base para que la lista pagine bien:
 * - `q`: el nombre de la versión vigente, sin tildes ni mayúsculas;
 * - `mealType`: tipos de comida separados por coma (alguno de ellos); `UNSPECIFIED` suma las que no tienen tipo;
 * - `containsFood` y `withoutFood`: un elemento del catálogo entre los ingredientes de la versión vigente (o no);
 * - `minProteinG`: la proteína de una porción, al menos esos gramos (sin el dato calculado, no entra);
 * - `minKcal` y `maxKcal`: las calorías de una porción, dentro del rango;
 * - `sort`: `recent` (las propias, la editada más recientemente primero), `name` (el recetario, por nombre) o `use` (las
 *   que el profesional más usa en sus planes primero: en cuántos planes de personas distintas aparece la receta).
 */
export const PARAMETROS_DE_LOS_FILTROS = ['q', 'mealType', 'containsFood', 'withoutFood', 'minProteinG', 'minKcal', 'maxKcal', 'sort'] as const;

export const TIPO_EN_LA_BASE: Readonly<Record<TipoDeComidaDeReceta, TipoEnLaBase>> = {
  BREAKFAST_OR_SNACK_MEAL: 'DESAYUNO_O_MERIENDA',
  LUNCH_OR_DINNER: 'ALMUERZO_O_CENA',
  SNACK: 'SNACK',
  DESSERT: 'POSTRE',
  DRINK: 'BEBIDA_O_LICUADO',
};
export const TIPO_EN_LA_API: Readonly<Record<TipoEnLaBase, TipoDeComidaDeReceta>> = Object.fromEntries(Object.entries(TIPO_EN_LA_BASE).map(([api, base]) => [base, api])) as Record<TipoEnLaBase, TipoDeComidaDeReceta>;
/** Los tipos de la API, en el orden de la lista. */
export const tiposEnLaApi = (tipos: readonly TipoEnLaBase[] | null | undefined): TipoDeComidaDeReceta[] => TIPOS_DE_COMIDA_DE_RECETA.filter((t) => (tipos ?? []).includes(TIPO_EN_LA_BASE[t]));

export type OrdenDeRecetas = 'recent' | 'name' | 'use';

export interface FiltrosDeRecetas {
  readonly texto: string;
  readonly tipos: readonly TipoEnLaBase[];
  readonly sinTipo: boolean;
  readonly contiene: string | null;
  readonly sin: string | null;
  readonly proteinaMinima: number | null;
  readonly kcalMinima: number | null;
  readonly kcalMaxima: number | null;
  readonly orden: OrdenDeRecetas;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalido = (path: string) => errores.solicitudInvalida([{ code: 'INVALID_FILTER', path }]);

function numero(valor: unknown, path: string, maximo: number): number | null {
  if (valor === undefined) return null;
  if (typeof valor !== 'string' || !/^\d{1,5}(\.\d{1,2})?$/.test(valor) || Number(valor) > maximo) throw invalido(path);
  return Number(valor);
}

/**
 * Los filtros de la consulta y lo que queda (el límite y el cursor, para la paginación). `activos`: si algún filtro o el
 * orden por uso cambia la lista de siempre.
 */
export function leerFiltrosDeRecetas(query: Record<string, unknown>, ordenPorOmision: OrdenDeRecetas): { filtros: FiltrosDeRecetas; resto: Record<string, unknown>; activos: boolean } {
  const { q, mealType, containsFood, withoutFood, minProteinG, minKcal, maxKcal, sort, ...resto } = query ?? {};
  if (q !== undefined && (typeof q !== 'string' || q.length > 80)) throw invalido('q');
  const texto = typeof q === 'string' ? sinMarcas(q).toLowerCase().replace(/\s+/g, ' ').trim() : '';
  let tipos: TipoEnLaBase[] = [];
  let sinTipo = false;
  if (mealType !== undefined) {
    if (typeof mealType !== 'string' || mealType.length > 200) throw invalido('mealType');
    for (const t of mealType.split(',').map((x) => x.trim()).filter(Boolean)) {
      if (t === SIN_TIPO_DE_COMIDA) sinTipo = true;
      else if ((TIPOS_DE_COMIDA_DE_RECETA as readonly string[]).includes(t)) tipos.push(TIPO_EN_LA_BASE[t as TipoDeComidaDeReceta]);
      else throw invalido('mealType');
    }
    tipos = [...new Set(tipos)];
  }
  for (const [valor, path] of [[containsFood, 'containsFood'], [withoutFood, 'withoutFood']] as const) {
    if (valor !== undefined && (typeof valor !== 'string' || !UUID.test(valor))) throw invalido(path);
  }
  const proteinaMinima = numero(minProteinG, 'minProteinG', 500);
  const kcalMinima = numero(minKcal, 'minKcal', 5000);
  const kcalMaxima = numero(maxKcal, 'maxKcal', 5000);
  if (kcalMinima !== null && kcalMaxima !== null && kcalMinima > kcalMaxima) throw invalido('maxKcal');
  if (sort !== undefined && sort !== 'recent' && sort !== 'name' && sort !== 'use') throw invalido('sort');
  const orden = (sort as OrdenDeRecetas | undefined) ?? ordenPorOmision;
  const filtros: FiltrosDeRecetas = {
    texto,
    tipos,
    sinTipo,
    contiene: (containsFood as string | undefined)?.toLowerCase() ?? null,
    sin: (withoutFood as string | undefined)?.toLowerCase() ?? null,
    proteinaMinima,
    kcalMinima,
    kcalMaxima,
    orden,
  };
  const activos = texto !== '' || tipos.length > 0 || sinTipo || filtros.contiene !== null || filtros.sin !== null || proteinaMinima !== null || kcalMinima !== null || kcalMaxima !== null || orden !== ordenPorOmision;
  return { filtros, resto, activos };
}

/** Las condiciones sobre la receta `r` y su versión vigente `v` (los alias de la consulta). */
export function condicionesDeLosFiltros(f: FiltrosDeRecetas): Prisma.Sql {
  const partes: Prisma.Sql[] = [];
  // Cada palabra, en cualquier orden y sin tildes: «arroz pollo» encuentra «Pollo al horno con arroz».
  for (const palabra of f.texto.split(' ').filter(Boolean)) {
    partes.push(Prisma.sql`lower(translate(v."nombre", ${CON_MARCA}, ${SIN_MARCA})) LIKE ${`%${palabra.replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`);
  }
  if (f.tipos.length > 0 || f.sinTipo) {
    const conTipo = f.tipos.length > 0 ? Prisma.sql`EXISTS (SELECT 1 FROM "clasificacion_de_receta" c WHERE c."receta_id" = r."id" AND c."tipos_de_comida" && ${f.tipos}::"TipoDeComidaDeReceta"[])` : Prisma.sql`FALSE`;
    const sinTipo = f.sinTipo ? Prisma.sql`NOT EXISTS (SELECT 1 FROM "clasificacion_de_receta" c WHERE c."receta_id" = r."id" AND cardinality(c."tipos_de_comida") > 0)` : Prisma.sql`FALSE`;
    partes.push(Prisma.sql`(${conTipo} OR ${sinTipo})`);
  }
  if (f.contiene) partes.push(Prisma.sql`v."ingredientes" @> ${JSON.stringify([{ catalogItemId: f.contiene }])}::jsonb`);
  if (f.sin) partes.push(Prisma.sql`NOT (v."ingredientes" @> ${JSON.stringify([{ catalogItemId: f.sin }])}::jsonb)`);
  const porPorcion = (nutriente: string) => Prisma.sql`(v."resultado"->'perServing'->${nutriente}->>'value')::numeric`;
  if (f.proteinaMinima !== null) partes.push(Prisma.sql`${porPorcion('proteinG')} >= ${f.proteinaMinima}`);
  if (f.kcalMinima !== null) partes.push(Prisma.sql`${porPorcion('energyKcal')} >= ${f.kcalMinima}`);
  if (f.kcalMaxima !== null) partes.push(Prisma.sql`${porPorcion('energyKcal')} <= ${f.kcalMaxima}`);
  return partes.length > 0 ? Prisma.join(partes, ' AND ') : Prisma.sql`TRUE`;
}

/**
 * Cuántas personas tienen la receta en la versión vigente de su plan con este profesional (`version_efectiva_id`), por
 * receta: un CTE que se calcula una sola vez por consulta (no una subconsulta por receta) y se une con LEFT JOIN. Las
 * recetas de cada plan salen de su contenido: las opciones citan la versión (`recipeVersionId`, en cualquier nivel), y la
 * versión dice de qué receta es. (Hasta el 10/12 buscaba `recipeId`, que el contenido no guarda: el orden por uso no
 * ordenaba nada; lo encontró la prueba del panel de recetas.)
 */
export const usosDelProfesional = (profesionalId: string): Prisma.Sql =>
  Prisma.sql`"usos" AS (
      SELECT vr."receta_id" AS "receta_id", count(DISTINCT p."asesorado_id") AS "personas"
        FROM "plan_nutricional" p
        JOIN "version_de_plan_nutricional" vp ON vp."id" = p."version_efectiva_id"
        CROSS JOIN LATERAL jsonb_path_query(vp."contenido", 'lax $.**.recipeVersionId') rvid
        JOIN "version_de_receta" vr ON vr."id"::text = (rvid #>> '{}')
       WHERE p."profesional_id" = ${profesionalId}::uuid AND jsonb_typeof(rvid) = 'string'
       GROUP BY 1)`;
/** DL-238: el tipo de comida de una receta; la clasificación se reescribe (no es contenido de la versión). */
export async function clasificarReceta(tx: Prisma.TransactionClient, recetaId: string, tipos: readonly TipoDeComidaDeReceta[], autorId: string, momento: Date): Promise<void> {
  const tiposDeComida = tipos.map((t) => TIPO_EN_LA_BASE[t]);
  await tx.clasificacionDeReceta.upsert({ where: { recetaId }, create: { recetaId, tiposDeComida, autorId, momentoDeActualizacion: momento }, update: { tiposDeComida, autorId, momentoDeActualizacion: momento } });
}
