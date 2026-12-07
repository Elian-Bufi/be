import {
  CodigoDeError,
  ValorNoCalculable,
  cantidadDeUnaPorcion,
  opcionAdaptada,
  type ContenidoDeInstantanea,
  type ContenidoDePlan,
  type EstructuraDePlanEntrada,
  type IngredienteDeReceta,
  type RecetaDeOpcion,
  type ValidationIssue,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { ErrorDeApi } from '../http/errores';
import type { CatalogoService } from './catalogo.service';
import { recetaEnInstantanea, referenciaDeReceta, type RecetaEnInstantanea } from './lectura-recetas';

type Tx = Prisma.TransactionClient;

/**
 * DL-119 · una opción de una comida del plan que nace de una versión de receta propia (API-NUT-07 y 10) o, desde DL-191, de
 * una del Recetario de BE.
 * - La entrada trae `{ label, items: [], recipeVersionId }` y el servidor arma los ítems: los ingredientes de esa versión
 *   escalados a **una porción** (`cantidadDeUnaPorcion`), con su elemento, la versión del catálogo que cita la receta, la
 *   unidad y el estado.
 * - DL-228 (reemplaza a DL-119 en este punto: «para cambiarlos se edita la receta»): la entrada puede traer sus ítems, y
 *   se guardan tal cual, normalizados y validados como los de cualquier opción. Es la opción **adaptada para la persona**:
 *   la receta y su versión no cambian. Sin ítems, se arma la porción, como antes (un cliente anterior sigue andando, y así
 *   «Volver a la receta» del editor la restablece). El servidor anota en el contenido si los ítems difieren de la porción
 *   (`recipeAdapted`, con `opcionAdaptada` del dominio).
 * - El contenido del borrador guarda la referencia (`recipeVersionId`) y, en cada ítem cuyo alimento está en la receta, la
 *   versión del catálogo que ella cita. Al activar, la instantánea congela la receta y esas composiciones; un alimento que
 *   se sumó al adaptarla, la vigente, como en cualquier opción.
 * - «Hoy» (API-NUT-14) no muestra nada de esto: la APK instalada valida con un esquema estricto (DL-121).
 */

/** Lo que una opción nacida de una receta suma al contenido del borrador. */
type OpcionDeContenido = ContenidoDePlan['dayTypes'][number]['meals'][number]['options'][number] & { readonly recipeVersionId?: string; readonly recipeAdapted?: boolean };
type ItemDeContenido = OpcionDeContenido['items'][number] & { readonly catalogItemVersionId?: string; readonly name?: string };
/** Lo que una opción nacida de una receta suma a la instantánea. */
type OpcionDeInstantanea = ContenidoDeInstantanea['dayTypes'][number]['meals'][number]['options'][number] & { readonly recipe?: RecetaEnInstantanea };

/** La versión de receta citada por una opción del contenido, si la hay. */
export function recetaDeLaOpcion(o: unknown): string | null {
  const id = (o as { recipeVersionId?: unknown }).recipeVersionId;
  return typeof id === 'string' ? id : null;
}

/** DL-228: si la opción del contenido se adaptó para la persona. Un contenido anterior no lo anota: era la porción. */
export const recetaAdaptada = (o: unknown): boolean => (o as OpcionDeContenido).recipeAdapted === true;

/** La receta que congeló una opción de la instantánea, si nació de una. */
export const recetaCongelada = (o: unknown): RecetaEnInstantanea | null => (o as OpcionDeInstantanea).recipe ?? null;

/**
 * Identificador estable de un ítem nacido de una receta: el mismo para la misma opción, versión de receta y lugar. Guardar
 * el borrador otra vez con la misma receta no cambia los ítems; la forma es la de un UUID (v5 sobre SHA-1).
 */
function idDeItem(opcionId: string, versionDeRecetaId: string, orden: number): string {
  const h = createHash('sha1').update(`be-opcion-de-receta|${opcionId}|${versionDeRecetaId}|${orden}`).digest();
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

/**
 * El contenido normalizado con las opciones de receta resueltas. `entrada` y `contenido` tienen la misma forma (el
 * contenido es la entrada con identificadores): las opciones se corresponden por posición.
 */
export async function conOpcionesDeReceta(tx: Tx, profesionalId: string, entrada: EstructuraDePlanEntrada, contenido: ContenidoDePlan): Promise<ContenidoDePlan> {
  const citadas = entrada.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => (o.recipeVersionId ? [o.recipeVersionId] : []))));
  if (citadas.length === 0) return contenido;
  const validas = [...new Set(citadas)].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  // Una receta propia o, desde DL-191, una del Recetario de BE, que se usa tal cual: la de otro profesional (o una versión
  // inexistente) es una referencia inválida, sin distinguir.
  const versiones = new Map(
    (validas.length ? await tx.versionDeReceta.findMany({ where: { id: { in: validas }, receta: { OR: [{ profesionalId }, { delRecetario: { isNot: null } }] } } }) : []).map((v) => [v.id, v]),
  );
  const issues: ValidationIssue[] = [];
  const resuelto: ContenidoDePlan = {
    dayTypes: contenido.dayTypes.map((d, i) => ({
      ...d,
      meals: d.meals.map((m, j) => ({
        ...m,
        options: m.options.map((o, k) => {
          const citada = entrada.dayTypes[i]?.meals[j]?.options[k];
          if (!citada?.recipeVersionId) return o;
          const ruta = `dayTypes[${i}].meals[${j}].options[${k}]`;
          const v = versiones.get(citada.recipeVersionId);
          if (!v) {
            issues.push({ code: 'RECIPE_REFERENCE_INVALID', path: `${ruta}.recipeVersionId` });
            return o;
          }
          const porcion: ItemDeContenido[] = (v.ingredientes as unknown as IngredienteDeReceta[]).map((ing, l) => {
            let valor: number;
            try {
              valor = cantidadDeUnaPorcion(ing.quantity.value, v.porciones);
            } catch (e) {
              if (!(e instanceof ValorNoCalculable)) throw e;
              valor = 0;
            }
            return {
              itemId: idDeItem(o.optionId, v.id, l + 1),
              catalogItemId: ing.catalogItemId,
              catalogItemVersionId: ing.catalogItemVersionId,
              name: ing.name,
              quantity: { value: valor, unit: ing.quantity.unit },
              preparationState: ing.preparationState,
              note: null,
            };
          });
          if (citada.items.length === 0) {
            // Una porción que redondeada a 0,1 da cero no se puede prescribir (el plan exige cantidades positivas).
            if (porcion.some((it) => (it.quantity?.value ?? 0) <= 0)) issues.push({ code: 'RECIPE_PORTION_NOT_REPRESENTABLE', path: `${ruta}.recipeVersionId` });
            const opcion: OpcionDeContenido = { optionId: o.optionId, label: o.label, items: porcion, recipeVersionId: v.id, recipeAdapted: false };
            return opcion;
          }
          // DL-228: los ítems de la entrada, tal cual (ya normalizados; se validan después, como los de cualquier opción).
          // Un alimento que está en la receta conserva la versión del catálogo que ella cita, aunque cambie su cantidad o su
          // lugar, o la opción sea una copia; uno que se sumó al adaptarla toma la vigente al activar.
          const deLaReceta = new Map(porcion.map((it) => [it.catalogItemId, it]));
          const items: ItemDeContenido[] = o.items.map((it) => {
            const r = deLaReceta.get(it.catalogItemId);
            return r?.catalogItemVersionId && r.name ? { ...it, catalogItemVersionId: r.catalogItemVersionId, name: r.name } : it;
          });
          const opcion: OpcionDeContenido = { optionId: o.optionId, label: o.label, items, recipeVersionId: v.id, recipeAdapted: opcionAdaptada(items, porcion) };
          return opcion;
        }),
      })),
    })),
  };
  if (issues.length > 0) throw new ErrorDeApi(422, CodigoDeError.NUTRITION_PLAN_STRUCTURE_INVALID, 'Hay opciones de receta que no se pueden agregar al plan.', { issues });
  return resuelto;
}

/** Rechaza las opciones de receta donde no se admiten (plantillas TPN y comidas habituales HAN): no se descartan en silencio. */
export function opcionesDeRecetaNoAdmitidas(opciones: readonly { readonly options: readonly { readonly recipeVersionId?: string }[]; readonly ruta: string }[]): ValidationIssue[] {
  return opciones.flatMap((m) => m.options.flatMap((o, k) => (o.recipeVersionId !== undefined ? [{ code: 'RECIPE_OPTION_NOT_ALLOWED', path: `${m.ruta}.options[${k}].recipeVersionId` }] : [])));
}

/** La referencia a la receta de cada opción de un borrador, por versión de receta (las lecturas del profesional). */
export async function recetasDelBorrador(tx: Tx, contenido: ContenidoDePlan): Promise<Map<string, RecetaDeOpcion>> {
  const ids = [...new Set(contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => recetaDeLaOpcion(o) ?? []))))];
  if (ids.length === 0) return new Map();
  const versiones = await tx.versionDeReceta.findMany({ where: { id: { in: ids } } });
  return new Map(versiones.map((v) => [v.id, referenciaDeReceta(recetaEnInstantanea(v))]));
}

/** DL-228: de las recetas dadas, las del Recetario de BE (para decir de dónde es la receta de cada opción). */
export async function recetasDelRecetario(tx: Tx, recetaIds: readonly string[]): Promise<Set<string>> {
  const ids = [...new Set(recetaIds)];
  if (ids.length === 0) return new Set();
  return new Set((await tx.recetaDelRecetario.findMany({ where: { recetaId: { in: ids } }, select: { recetaId: true } })).map((f) => f.recetaId));
}

/**
 * La instantánea con las recetas congeladas (REG-06-105): cada opción nacida de una receta guarda su referencia (con
 * descripción y pasos) y sus ítems con un alimento de la receta llevan la versión del catálogo **que cita la receta**, con
 * su nombre y su composición, no la vigente del elemento (uno sumado al adaptarla, DL-228, queda con la vigente). La activación la guarda así, y la huella se calcula sobre esto.
 */
export async function instantaneaConRecetas(tx: Tx, catalogo: CatalogoService, contenido: ContenidoDePlan, instantanea: ContenidoDeInstantanea): Promise<ContenidoDeInstantanea> {
  const opciones = contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options));
  const ids = [...new Set(opciones.flatMap((o) => recetaDeLaOpcion(o) ?? []))];
  if (ids.length === 0) return instantanea;
  const recetas = new Map((await tx.versionDeReceta.findMany({ where: { id: { in: ids } } })).map((v) => [v.id, recetaEnInstantanea(v)]));
  const versionesDelCatalogo = await catalogo.versionesPorId(
    tx,
    opciones.flatMap((o) => (recetaDeLaOpcion(o) ? o.items.flatMap((it) => (it as ItemDeContenido).catalogItemVersionId ?? []) : [])),
  );
  return {
    dayTypes: instantanea.dayTypes.map((d, i) => ({
      ...d,
      meals: d.meals.map((m, j) => ({
        ...m,
        options: m.options.map((o, k) => {
          const deContenido = contenido.dayTypes[i]?.meals[j]?.options[k];
          const receta = deContenido ? recetas.get(recetaDeLaOpcion(deContenido) ?? '') : undefined;
          if (!deContenido || !receta) return o;
          // DL-228: cada ítem se cruza con el del contenido por su identidad, no por su lugar: una opción adaptada puede
          // tener ítems sumados, quitados o en otro orden.
          const delContenido = new Map(deContenido.items.map((it) => [it.itemId, it as ItemDeContenido]));
          const opcion: OpcionDeInstantanea = {
            ...o,
            recipe: receta,
            items: o.items.map((it) => {
              const citada = versionesDelCatalogo.get(delContenido.get(it.itemId)?.catalogItemVersionId ?? '');
              return citada ? { ...it, catalogItemVersionId: citada.versionId, name: citada.nombre, composition: citada.composicion } : it;
            }),
          };
          return opcion;
        }),
      })),
    })),
  };
}

/** El nombre y la versión del catálogo que congela un ítem nacido de una receta, para leer un borrador. */
export function versionCitadaDelItem(it: unknown): { readonly catalogItemVersionId: string; readonly name: string } | null {
  const item = it as ItemDeContenido;
  return item.catalogItemVersionId && item.name ? { catalogItemVersionId: item.catalogItemVersionId, name: item.name } : null;
}
