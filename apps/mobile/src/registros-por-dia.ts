/**
 * Nutrición → Registros, con la maqueta aprobada (2026-12-04): cada día es una tarjeta, y cada registro un renglón con su
 * miniatura, «13:20 · Almuerzo», el nombre y sus kcal. Es la lógica pura, sin React: la prueba `registros-por-dia.test.ts`.
 *
 * - **Los días salen de la lista paginada de API-ING-04**, tal como llega (lo más nuevo primero), agrupados por su fecha
 *   civil. «Ver más» suma días al final sin reordenar lo que ya se ve.
 * - **Un día sin registros dice «Sin registros»**, sin barras: entre dos días con registros, los que faltan se nombran uno
 *   por uno si son pocos, o en un solo renglón («del 2 al 20 nov») si son muchos. Hoy, si todavía no tiene registros,
 *   también se dice, arriba de todo.
 * - **Las etiquetas, solo cuando hay algo que saber** (la maqueta): «Sin confirmar · Completar» (se puede completar),
 *   «Algo diferente» y «Deshecho». Con las porciones del plan confirmadas no hace falta etiqueta: las kcal ya están.
 * - **Lo que no se puede sumar no se cuenta como cero:** las kcal de un registro son las de lo consumido (`consumed`) o
 *   «—» con «sin calcular»; uno deshecho, «—» con «no suma».
 */
import { nutrienteParaMostrar, type RegistroDeComida } from '@be/domain';

/** Un tramo de la lista: un día con sus registros, o días seguidos sin ninguno. */
export type TramoDeRegistros =
  | { readonly tipo: 'dia'; readonly fecha: string; readonly registros: readonly RegistroDeComida[] }
  | { readonly tipo: 'sin-registros'; readonly desde: string; readonly hasta: string };

/** Hasta cuántos días seguidos sin registros se nombran uno por uno; más, en un solo renglón. */
export const DIAS_SUELTOS_SIN_REGISTROS = 3;

/** La fecha civil `AAAA-MM-DD` corrida `n` días (negativo, hacia atrás). */
export function correrDias(fecha: string, n: number): string {
  const d = new Date(`${fecha.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Los días entre dos fechas (sin contarlas), del más nuevo al más viejo. */
function diasEntre(masNuevo: string, masViejo: string): string[] {
  const dias: string[] = [];
  for (let f = correrDias(masNuevo, -1); f > masViejo && dias.length < 400; f = correrDias(f, -1)) dias.push(f);
  return dias;
}

function tramosSinRegistros(dias: readonly string[]): TramoDeRegistros[] {
  if (dias.length === 0) return [];
  if (dias.length <= DIAS_SUELTOS_SIN_REGISTROS) return dias.map((f) => ({ tipo: 'sin-registros', desde: f, hasta: f }));
  return [{ tipo: 'sin-registros', desde: dias[dias.length - 1]!, hasta: dias[0]! }];
}

/**
 * Los tramos de la lista, del día más nuevo al más viejo. `hoy` es el día de la API: si la lista no empieza en hoy, hoy va
 * primero como «Sin registros» (y los días entre hoy y el primero con registros, también).
 */
export function tramosDeLaLista(registros: readonly RegistroDeComida[], hoy: string): TramoDeRegistros[] {
  const dias: { fecha: string; registros: RegistroDeComida[] }[] = [];
  for (const r of registros) {
    const ultimo = dias[dias.length - 1];
    if (ultimo && ultimo.fecha === r.localDate) ultimo.registros.push(r);
    else {
      const mismo = dias.find((d) => d.fecha === r.localDate);
      if (mismo) mismo.registros.push(r);
      else dias.push({ fecha: r.localDate, registros: [r] });
    }
  }
  dias.sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (dias.length === 0) return [];
  const tramos: TramoDeRegistros[] = [];
  const primero = dias[0]!.fecha;
  if (primero < hoy) {
    tramos.push({ tipo: 'sin-registros', desde: hoy, hasta: hoy });
    tramos.push(...tramosSinRegistros(diasEntre(hoy, primero)));
  }
  dias.forEach((d, i) => {
    if (i > 0) tramos.push(...tramosSinRegistros(diasEntre(dias[i - 1]!.fecha, d.fecha)));
    tramos.push({ tipo: 'dia', fecha: d.fecha, registros: d.registros });
  });
  return tramos;
}

/** La etiqueta corta de un registro, solo si hay algo que saber o que hacer. */
export type EtiquetaDelRegistro = 'deshecho' | 'sin-confirmar' | 'diferente' | null;

export function etiquetaDelRegistro(r: Pick<RegistroDeComida, 'annulment' | 'kind' | 'consumption'>): EtiquetaDelRegistro {
  if (r.annulment !== null) return 'deshecho';
  if (r.kind === 'DIFFERENT') return 'diferente';
  return r.consumption?.status === 'UNCONFIRMED' ? 'sin-confirmar' : null;
}

/** Las kcal de un registro como se muestran: las de lo consumido, o `null` («—» con «sin calcular» o «no suma»). */
export function kcalDelRegistro(r: Pick<RegistroDeComida, 'annulment' | 'consumed'>): string | null {
  if (r.annulment !== null || !r.consumed) return null;
  return nutrienteParaMostrar(r.consumed.energyKcal, 'energyKcal');
}

/** La miniatura de un registro: la foto de la opción, o la primera foto propia (con la camarita), o ninguna. */
export function miniaturaDelRegistro(r: Pick<RegistroDeComida, 'kind' | 'option' | 'evidence'>): { readonly mediaId: string; readonly propia: boolean } | null {
  if (r.kind === 'PLAN_OPTION') return r.option?.image ? { mediaId: r.option.image.mediaId, propia: false } : null;
  const foto = r.evidence[0];
  return foto ? { mediaId: foto.mediaId, propia: true } : null;
}

/** Las comidas del plan de hoy que todavía no tienen registro, en el orden del plan. */
export function comidasQueFaltan(comidas: readonly { readonly mealId: string; readonly label: string; readonly order: number; readonly recordId: string | null }[], registros: readonly RegistroDeComida[]): string[] {
  const vigentes = registros.filter((r) => r.annulment === null);
  return [...comidas]
    .sort((a, b) => a.order - b.order)
    .filter((c) => c.recordId === null && !vigentes.some((r) => r.meal?.mealId === c.mealId))
    .map((c) => c.label);
}
