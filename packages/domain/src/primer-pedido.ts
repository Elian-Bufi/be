/**
 * DL-260 · «Cómo comés hoy» en dos pedidos: «Para empezar» (lo que hace falta para armar el primer plan) y «Para afinar» (lo
 * demás, cuando al profesional le sirve). Dirección, 2026-12-26.
 *
 * No es una versión nueva del formulario: una Solicitud siempre pudo llevar una parte de las preguntas (REG-06-212). Acá está
 * solo cuáles vienen marcadas en cada pedido; el profesional las cambia antes de enviar, como hasta ahora. Las respuestas de
 * los dos pedidos se leen juntas, porque cada lectura busca la respuesta más nueva de cada pregunta.
 */
import type { SeccionDePlantillaV2 } from './contratos-formularios-v2';
import { camposEnOrden } from './formularios-v2';
import { CONTEXTO_DE_NUTRICION } from './formularios';

export const PARTES_DEL_PEDIDO = ['EMPEZAR', 'AFINAR', 'TODAS'] as const;
export type ParteDelPedido = (typeof PARTES_DEL_PEDIDO)[number];

/**
 * Las preguntas que esperan al segundo pedido, por clave de plantilla. Ninguna es un campo crítico de la evaluación
 * (`CAMPOS_CRITICOS_POR_PLANTILLA`): lo prueba `primer-pedido.test.ts`. Lo que una versión nueva agregue y no esté acá viene
 * en «Para empezar»: una pregunta nueva nunca queda escondida sin que alguien lo decida.
 */
export const PREGUNTAS_PARA_AFINAR: Readonly<Record<string, readonly string[]>> = {
  [CONTEXTO_DE_NUTRICION.clavePlantilla]: [
    'nut_hora_de_entrenamiento',
    'nut_equipamiento_cocina',
    'nut_presupuesto',
    'nut_fin_de_semana',
    'nut_afuera',
    'nut_picoteo',
    'nut_saltea',
    'nut_agua',
    'nut_mate',
    'nut_cafe_te',
    'nut_gaseosas',
    'nut_alcohol',
    'nut_digestion',
    'nut_objetivo_propio',
    'nut_planes_previos',
    'nut_no_negociable',
    'nut_ritmo_de_cambio',
  ],
};

export const sePideEnDosPartes = (clavePlantilla: string): boolean => (PREGUNTAS_PARA_AFINAR[clavePlantilla] ?? []).length > 0;

/**
 * Las preguntas de una parte, en el orden del formulario. Una condicional va con la pregunta que la abre. La que la plantilla
 * no trae pedida (el embarazo, DL-165 D-4) no viene en ninguna: la suma el profesional cuando corresponde.
 */
export function preguntasDeLaParte(clavePlantilla: string, secciones: readonly SeccionDePlantillaV2[], parte: ParteDelPedido): readonly string[] {
  const campos = camposEnOrden(secciones);
  const porCodigo = new Map(campos.map((c) => [c.fieldCode, c] as const));
  const paraAfinar = new Set(PREGUNTAS_PARA_AFINAR[clavePlantilla] ?? []);
  const deAfinar = (codigo: string, vistos: readonly string[] = []): boolean => {
    if (paraAfinar.has(codigo)) return true;
    const abre = porCodigo.get(codigo)?.showIf?.fieldCode;
    return abre !== undefined && !vistos.includes(abre) && deAfinar(abre, [...vistos, codigo]);
  };
  return campos
    .filter((c) => c.requestedByDefault !== false && (parte === 'TODAS' || deAfinar(c.fieldCode) === (parte === 'AFINAR')))
    .map((c) => c.fieldCode);
}

/** Cuántas preguntas ve siempre y cuántas aparecen solo según lo que responda. */
export function cuentaDelPedido(secciones: readonly SeccionDePlantillaV2[], pedidas: readonly string[]): { readonly fijas: number; readonly segunResponda: number } {
  const elegidas = camposEnOrden(secciones).filter((c) => pedidas.includes(c.fieldCode));
  const segunResponda = elegidas.filter((c) => c.showIf !== null).length;
  return { fijas: elegidas.length - segunResponda, segunResponda };
}

/** Lo mínimo de una Solicitud anterior del mismo formulario. */
export interface PedidoAnterior {
  readonly requestedFieldCodes: readonly string[];
  readonly createdAt: string;
}

/** El último pedido que ya cubrió «Para empezar» (todas sus preguntas fijas), o `null`. */
export function pedidoQueYaEmpezo<P extends PedidoAnterior>(clavePlantilla: string, secciones: readonly SeccionDePlantillaV2[], anteriores: readonly P[]): P | null {
  const condicionales = new Set(camposEnOrden(secciones).filter((c) => c.showIf !== null).map((c) => c.fieldCode));
  const empezar = preguntasDeLaParte(clavePlantilla, secciones, 'EMPEZAR').filter((c) => !condicionales.has(c));
  const queCubren = anteriores.filter((p) => empezar.every((c) => p.requestedFieldCodes.includes(c)));
  return queCubren.reduce<P | null>((a, b) => (a === null || b.createdAt > a.createdAt ? b : a), null);
}

/**
 * Qué viene elegido. La primera vez, «Para empezar». Si ya se le pidió y lo de «Para afinar» todavía no, «Para afinar». Si ya se
 * le pidió todo, de nuevo «Para empezar»: es una puesta al día. Un formulario sin partes se pide entero.
 */
export function parteSugerida(clavePlantilla: string, secciones: readonly SeccionDePlantillaV2[], anteriores: readonly PedidoAnterior[]): ParteDelPedido {
  if (!sePideEnDosPartes(clavePlantilla)) return 'TODAS';
  if (pedidoQueYaEmpezo(clavePlantilla, secciones, anteriores) === null) return 'EMPEZAR';
  const pedidas = new Set(anteriores.flatMap((p) => p.requestedFieldCodes));
  const paraAfinar = PREGUNTAS_PARA_AFINAR[clavePlantilla] ?? [];
  const deLaVersion = new Set(camposEnOrden(secciones).map((c) => c.fieldCode));
  return paraAfinar.some((c) => deLaVersion.has(c) && !pedidas.has(c)) ? 'AFINAR' : 'EMPEZAR';
}

/** La parte que está marcada tal cual, o `null` si el profesional cambió alguna pregunta. */
export function parteMarcada(clavePlantilla: string, secciones: readonly SeccionDePlantillaV2[], pedidas: readonly string[]): ParteDelPedido | null {
  const marcadas = new Set(pedidas);
  return (
    PARTES_DEL_PEDIDO.find((parte) => {
      const deLaParte = preguntasDeLaParte(clavePlantilla, secciones, parte);
      return deLaParte.length === marcadas.size && deLaParte.every((c) => marcadas.has(c));
    }) ?? null
  );
}

const cuantas = (n: number): string => (n === 1 ? '1 pregunta' : `${n} preguntas`);

export const COPY_PRIMER_PEDIDO = {
  titulo: 'Cuánto pedirle ahora',
  nombre: { EMPEZAR: 'Para empezar', AFINAR: 'Para afinar', TODAS: 'Todas' } satisfies Record<ParteDelPedido, string>,
  queTrae: {
    EMPEZAR: 'Lo que hace falta para el primer plan: su día, sus comidas, su salud y su objetivo. Lo demás se lo podés pedir después.',
    AFINAR: 'Bebidas, comidas afuera, fin de semana, digestión y costumbres. Pedíselo cuando te sirva, entero o por partes.',
    TODAS: 'El formulario entero, de una vez.',
  } satisfies Record<ParteDelPedido, string>,
  aMano: 'Elegiste las preguntas a mano.',
  yaEmpezo: (dia: string): string => `Lo de «Para empezar» ya se lo pediste el ${dia}.`,
  /** «18 preguntas, y hasta 5 más según lo que responda». */
  cuenta: (fijas: number, segunResponda: number): string => `${cuantas(fijas)}${segunResponda > 0 ? `, y hasta ${segunResponda} más según lo que responda` : ''}`,
  /** El «para qué» que se sugiere con «Para afinar»; con las otras dos, el de siempre. */
  propositoParaAfinar: 'Afinar tu plan con más detalle de tus costumbres',
} as const;
