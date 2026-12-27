/**
 * Pedirle un formulario, sin React ni la API (`test/nuevo-ficha-pedir.test.mjs`): cuáles se pueden pedir, con cuál se empieza, qué se
 * sabe de cada uno y qué preguntas van. Todas vienen pedidas, salvo las que la plantilla no trae marcadas; las que tiene que responder
 * sí o sí están siempre entre las pedidas.
 */
import { camposEnOrden, type Alcance, type CrearSolicitudDeFormularioRequest, type Plantilla, type SeccionDePlantillaV2, type SolicitudDeFormulario, type VersionDePlantillaV2 } from '@be/domain';

/** Que lo responda sola en su app, o cargarlo con ella en la charla. */
export type Como = 'en-su-app' | 'juntos';

type Pedido = Pick<SolicitudDeFormulario, 'formRequestId' | 'templateId' | 'status' | 'createdAt'>;
export const CUANTO_ENTRA_EN_EL_PARA_QUE = 300;

/** Primero los de un área, en el orden de BE. Se pide siempre desde un área que se ve: sin ninguna, no hay qué pedir. */
export function losQueSePuedenPedir(catalogo: readonly Plantilla[], areas: readonly Alcance[]): Plantilla[] {
  const lugar = (p: Plantilla) => (p.domain === null ? areas.length : areas.indexOf(p.domain));
  return catalogo.filter((p) => areas.length > 0 && p.status === 'SELECTABLE' && (p.domain === null || areas.includes(p.domain))).sort((a, b) => lugar(a) - lugar(b));
}

const elMasNuevo = <P extends Pedido>(pedidos: readonly P[]): P | null => pedidos.reduce<P | null>((a, b) => (a && a.createdAt >= b.createdAt ? a : b), null);

/** Lo último que pasó con ese formulario: espera su respuesta, ya lo respondió, o nunca se le pidió (`null`). */
export function loQuePaso<P extends Pedido>(plantilla: Pick<Plantilla, 'templateId'>, pedidos: readonly P[]): { readonly espera: boolean; readonly pedido: P } | null {
  const suyos = pedidos.filter((p) => p.templateId === plantilla.templateId);
  const espera = elMasNuevo(suyos.filter((p) => p.status === 'PENDING'));
  const pedido = espera ?? elMasNuevo(suyos);
  return pedido ? { espera: espera !== null, pedido } : null;
}

/** Con cuál se empieza: el del área desde la que se abrió; si no, el primero que todavía no se le pidió. */
export function conCualSeEmpieza(formularios: readonly Plantilla[], desde: Alcance | null, pedidos: readonly Pedido[]): Plantilla | null {
  return (desde ? formularios.find((p) => p.domain === desde) : null) ?? formularios.find((p) => loQuePaso(p, pedidos) === null) ?? formularios[0] ?? null;
}

// ─── Las preguntas ────────────────────────────────────────────────────────────────────────────

export interface LasPreguntas {
  readonly pedidas: readonly string[];
  readonly obligatorias: readonly string[];
}

/** Marca o desmarca una. Dejar de pedirla también la saca de las obligatorias. */
export const alternarPregunta = ({ pedidas, obligatorias }: LasPreguntas, codigo: string): LasPreguntas =>
  pedidas.includes(codigo) ? { pedidas: pedidas.filter((c) => c !== codigo), obligatorias: obligatorias.filter((c) => c !== codigo) } : { pedidas: [...pedidas, codigo], obligatorias };

/** Hacerla obligatoria también la pide. */
export const alternarObligatoria = ({ pedidas, obligatorias }: LasPreguntas, codigo: string): LasPreguntas =>
  obligatorias.includes(codigo) ? { pedidas, obligatorias: obligatorias.filter((c) => c !== codigo) } : { pedidas: pedidas.includes(codigo) ? pedidas : [...pedidas, codigo], obligatorias: [...obligatorias, codigo] };

/** Todas o ninguna de las que se están viendo, sin tocar las demás. */
export function marcarVarias({ pedidas, obligatorias }: LasPreguntas, codigos: readonly string[], pedirlas: boolean): LasPreguntas {
  if (pedirlas) return { pedidas: [...pedidas, ...codigos.filter((c) => !pedidas.includes(c))], obligatorias };
  const fuera = new Set(codigos);
  return { pedidas: pedidas.filter((c) => !fuera.has(c)), obligatorias: obligatorias.filter((c) => !fuera.has(c)) };
}

export const mismasPreguntas = (a: LasPreguntas, b: LasPreguntas): boolean => {
  const iguales = (x: readonly string[], y: readonly string[]) => x.length === y.length && x.every((c) => y.includes(c));
  return iguales(a.pedidas, b.pedidas) && iguales(a.obligatorias, b.obligatorias);
};

export function cuerpoDelPedido(version: Pick<VersionDePlantillaV2, 'templateVersionId' | 'sections'>, area: Alcance, paraQue: string, { pedidas, obligatorias }: LasPreguntas): CrearSolicitudDeFormularioRequest {
  const enOrden = camposEnOrden(version.sections).map((c) => c.fieldCode);
  return { templateVersionId: version.templateVersionId, purpose: paraQue.trim(), scope: area, requestedFieldCodes: enOrden.filter((c) => pedidas.includes(c)), requiredFieldCodes: enOrden.filter((c) => pedidas.includes(c) && obligatorias.includes(c)) };
}

/** Las primeras que va a ver, para mostrar cómo le llega. Las que dependen de otra respuesta no se ven de entrada. */
export function asiLeLlega(secciones: readonly SeccionDePlantillaV2[], pedidas: readonly string[], cuantas = 2): { readonly primeras: readonly string[]; readonly quedan: number } {
  const suyas = camposEnOrden(secciones).filter((c) => pedidas.includes(c.fieldCode));
  const primeras = suyas.filter((c) => c.showIf === null).slice(0, cuantas);
  return { primeras: primeras.map((c) => c.label), quedan: suyas.length - primeras.length };
}

export const cuantasPreguntas = (n: number): string => (n === 1 ? '1 pregunta' : `${n} preguntas`);
/** «Planificar tu entrenamiento», adentro de una frase. */
export const enMinuscula = (texto: string): string => texto.charAt(0).toLocaleLowerCase('es-AR') + texto.slice(1);
