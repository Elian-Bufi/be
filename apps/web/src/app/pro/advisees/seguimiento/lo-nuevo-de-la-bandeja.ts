/**
 * Lo nuevo de la bandeja «Para la revisión» mientras el formulario de la revisión está abierto (pedido de Elián del
 * 2026-12-07: no encontraba cómo sumar los gráficos de Analizar). El formulario empieza con lo que tenía la bandeja; si la
 * bandeja gana gráficos después, se suman al final, como candidatos y como elegidos:
 * - sin pasar el tope (`MAXIMO_DE_GRAFICOS_ADJUNTOS`): lo que no entra queda como candidato, sin elegir;
 * - sin sacar ni reordenar lo que ya está elegido, y sin tocar ninguna nota escrita;
 * - lo que ya se vio en la bandeja y el profesional sacó del formulario no vuelve: solo cuenta lo que no se vio nunca.
 * Sin React, para probarlo sin navegador (`apps/web/test/revision-con-mas-graficos.test.mjs`).
 */
import { claveDelGraficoAdjunto, MAXIMO_DE_GRAFICOS_ADJUNTOS, type GraficoAdjunto } from '@be/domain';
import { conRetorno, valorDeRetorno } from './estado';

/**
 * Analizar de la ficha, con la misma persona y el período de los gráficos de la revisión: ahí cada gráfico tiene «Para la
 * revisión». Lo usa el enlace de «Gráficos que lo muestran», que es interno: con algo escrito en la revisión, pasa por la
 * guardia de la salida y pregunta antes de salir. Revisión del PR 377: lleva la vuelta (`volver`, como los enlaces entre
 * la ficha y las pestañas de área), con los parámetros de la página de la revisión.
 */
export const hrefDeAnalizar = (asesoradoId: string, periodo: { readonly start: string; readonly end: string }, parametros: URLSearchParams | null = null): string =>
  conRetorno(`/pro/advisees?id=${encodeURIComponent(asesoradoId)}&vista=analizar&desde=${periodo.start}&hasta=${periodo.end}`, parametros ? valorDeRetorno(parametros) : null);

/** Los de la bandeja que no se vieron nunca (por su clave), en el orden de la bandeja. */
export function loNuevoDeLaBandeja(vistos: ReadonlySet<string>, deLaBandeja: readonly GraficoAdjunto[]): GraficoAdjunto[] {
  return deLaBandeja.filter((g) => !vistos.has(claveDelGraficoAdjunto(g)));
}

/** Los elegidos con los nuevos al final, hasta el tope; los que ya estaban, tal cual (con su lugar y su nota). */
export function sumarAlFinal(elegidos: readonly GraficoAdjunto[], nuevos: readonly GraficoAdjunto[], maximo: number = MAXIMO_DE_GRAFICOS_ADJUNTOS): GraficoAdjunto[] {
  const claves = new Set(elegidos.map((g) => claveDelGraficoAdjunto(g)));
  const salida = [...elegidos];
  for (const g of nuevos) {
    if (salida.length >= maximo) break;
    const clave = claveDelGraficoAdjunto(g);
    if (claves.has(clave)) continue;
    claves.add(clave);
    salida.push(g);
  }
  return salida;
}
