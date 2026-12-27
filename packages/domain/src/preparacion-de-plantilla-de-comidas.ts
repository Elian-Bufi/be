/**
 * DL-266 · las reglas de la preparación de una plantilla de comidas: el mismo molde que la de entrenamiento (DL-182), con lo
 * propio de Nutrición.
 *
 * - **Lo que impide guardar la plantilla es poco, y no depende de ninguna persona:** el nombre, en una plantilla nueva, y al
 *   menos una comida. Un alimento que ya no está disponible y un nombre tomado los agrega la API, que mira la base.
 * - **Lo incompleto de un plan no impide guardar una plantilla:** un día sin comidas, una comida sin opciones o una opción sin
 *   alimentos quedan «para completar al adaptarla». Las reglas para activar siguen en el plan de cada persona.
 * - **Las cantidades** (D-2 de DL-108): con el interruptor apagado, las escritas no van a la versión.
 * - **Una opción de receta** (DL-258) se guarda como la cita de su versión, sin repetir los alimentos de la porción.
 */
import type { ValidationIssue } from './contratos';
import type { EstructuraDePlanEntrada } from './contratos-nutricion';
import { comidasDeLaEstructura } from './contratos-plantillas';
import { CodigoDeProblemaDePlan, normalizarEstructura, problemasDeBorrador, problemasParaActivar, type ContenidoDePlan } from './nutricion';
import { CodigoDeProblemaDeLaPlantilla } from './preparacion-de-plantilla';
import { serializacionCanonica } from './versionado';

/** Los problemas propios de una plantilla de comidas: los mismos que la de entrenamiento, con «una comida» en lugar de «una sesión». */
export const CodigoDeProblemaDeLaPlantillaDeComidas = {
  TEMPLATE_NAME_REQUIRED: CodigoDeProblemaDeLaPlantilla.TEMPLATE_NAME_REQUIRED,
  TEMPLATE_NAME_TAKEN: CodigoDeProblemaDeLaPlantilla.TEMPLATE_NAME_TAKEN,
  /** Ninguna comida en toda la plantilla. */
  TEMPLATE_MEAL_REQUIRED: 'TEMPLATE_MEAL_REQUIRED',
  TEMPLATE_ARCHIVED: CodigoDeProblemaDeLaPlantilla.TEMPLATE_ARCHIVED,
  TEMPLATE_UNCHANGED: CodigoDeProblemaDeLaPlantilla.TEMPLATE_UNCHANGED,
} as const;

/** La estructura en blanco de una plantilla nueva: un día, sin comidas, como un plan nuevo. */
export const COMIDAS_EN_BLANCO: EstructuraDePlanEntrada = { dayTypes: [{ label: 'Día habitual', meals: [] }] };

/** Lo que impide guardar la plantilla y no depende de la base. El nombre de una existente se cambia con API-TPN-05. */
export function problemasParaGuardarLaPlantillaDeComidas(p: { readonly nueva: boolean; readonly nombre: string; readonly estructura: EstructuraDePlanEntrada }): ValidationIssue[] {
  const P = CodigoDeProblemaDeLaPlantillaDeComidas;
  const issues: ValidationIssue[] = [];
  if (p.nueva && p.nombre.trim() === '') issues.push({ code: P.TEMPLATE_NAME_REQUIRED, path: 'name' });
  if (comidasDeLaEstructura(p.estructura) === 0) issues.push({ code: P.TEMPLATE_MEAL_REQUIRED, path: 'dayTypes' });
  return issues;
}

/**
 * Lo que queda para completar al adaptar la plantilla a una persona: lo que pide activar un plan y no impide guardar un
 * borrador. Sin ninguna comida, lo dice ya el problema que impide guardar: no se repite.
 */
export function comidasParaCompletarAlAdaptar(contenido: ContenidoDePlan): ValidationIssue[] {
  const citados = new Set(contenido.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((i) => i.catalogItemId)))));
  const clave = (x: ValidationIssue) => `${x.code} ${x.path}`;
  const yaImpiden = new Set(problemasDeBorrador(contenido, citados).map(clave));
  const sinComidas = contenido.dayTypes.every((d) => d.meals.length === 0);
  const P = CodigoDeProblemaDePlan;
  return problemasParaActivar(contenido, citados).filter((x) => !yaImpiden.has(clave(x)) && !(sinComidas && (x.code === P.DAY_TYPE_REQUIRED || x.code === P.MEAL_REQUIRED)));
}

/** La estructura con un identificador en cada lugar que no lo tenga, y la receta que cita cada opción. */
export function comidasConIdentificadores(estructura: EstructuraDePlanEntrada, nuevoId: () => string): EstructuraDePlanEntrada {
  const contenido = normalizarEstructura(estructura, nuevoId);
  return {
    dayTypes: contenido.dayTypes.map((d, i) => ({
      ...d,
      meals: d.meals.map((m, j) => ({
        ...m,
        options: m.options.map((o, k) => {
          const receta = estructura.dayTypes[i]?.meals[j]?.options[k]?.recipeVersionId;
          return { ...o, items: [...o.items], ...(receta ? { recipeVersionId: receta } : {}) };
        }),
      })),
    })),
  };
}

const IDENTIFICADORES_DE_NODO: ReadonlySet<string> = new Set(['dayTypeId', 'mealId', 'optionId', 'itemId']);

function sinIdentificadoresDeNodo(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(sinIdentificadoresDeNodo);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor as Record<string, unknown>)
      .filter(([clave, v]) => !IDENTIFICADORES_DE_NODO.has(clave) && v !== undefined)
      .map(([clave, v]) => [clave, sinIdentificadoresDeNodo(v)]),
  );
}

/**
 * Si guardar los cambios de una plantilla existente daría una versión igual a la de base: las mismas comidas y el mismo
 * interruptor de las cantidades. Las dos se comparan en la misma forma, sin los identificadores, que pone el servidor.
 * `estructuraQueIria` ya viene sin cantidades si el interruptor está apagado.
 */
export function comidasSinCambios(
  base: { readonly estructura: EstructuraDePlanEntrada; readonly conCantidades: boolean },
  preparada: { readonly estructuraQueIria: EstructuraDePlanEntrada; readonly conCantidades: boolean },
): boolean {
  const forma = (e: EstructuraDePlanEntrada) => serializacionCanonica(sinIdentificadoresDeNodo(comidasConIdentificadores(e, () => 'provisorio')));
  return base.conCantidades === preparada.conCantidades && forma(base.estructura) === forma(preparada.estructuraQueIria);
}
