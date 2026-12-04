/**
 * Crítica de Dirección a la 0.36 (2026-12-04) y maqueta aprobada de Nutrición · las barritas del día: un detalle fino, con
 * cuánto suma lo registrado frente a lo indicado para el día, «como una barra que se va completando». Las usan Hoy (arriba
 * de las comidas) y Registros (una tarjeta por día).
 *
 * - **Lo registrado suma solo lo consumido** (`consumed`: las porciones del plan confirmadas o las cantidades informadas).
 *   «Comí esta opción» registra sin cantidades: ese registro no suma hasta que se confirme, y se cuenta y se dice («Merienda:
 *   suma cuando confirmes cuánto comiste»). Una comida diferente tampoco suma: sus macros quedan sin calcular. Antes (la
 *   primera versión del 4/12) sumaba la estimación del plan; la maqueta aprobada cambió el criterio: lo previsto no se
 *   vuelve consumido sin que la persona lo diga.
 * - **Un dato que falta no es cero.** Sin ningún registro que sume, la barrita dice «—», con la pista vacía. Si un registro
 *   que suma no tiene ese macro calculado, el total de ese macro queda «—» y sin barra: sumar los otros sería contar el
 *   faltante como cero. Sin objetivo en gramos (el profesional lo escribió como parte de la energía) no se inventa la
 *   conversión: hay número, sin barra.
 * - **No califica.** Si lo registrado pasa lo indicado, la barra queda llena y el número dice la cifra real: sin colores de
 *   juicio ni porcentajes.
 * - **La vista previa (solo en Hoy):** lo que sumaría la opción a la vista, en un tono más claro. Si la opción no tiene ese
 *   macro, esa barrita no la muestra.
 * - **El objetivo, solo si regía ese día** (respuesta 4 de la maqueta): el objetivo vigente vale para los días desde que se
 *   activó el plan vigente; los anteriores muestran solo lo registrado, sin barra (`objetivoDelDia`).
 *
 * Puro: lo prueba `barritas-del-dia.test.ts`.
 */
import type { Nutrientes, RegistroDeComida } from '@be/domain';
import { NUTRIENTES_DE_LA_FRANJA, type NutrienteDeLaFranja } from './franja-de-macros';

/** El objetivo del día tal como lo trae API-NUT-14 (`activePlan.objective`). */
export interface ObjetivoDelDia {
  readonly estimatedEnergyRequirement: { readonly value: number };
  readonly macronutrientDistribution: {
    readonly protein: { readonly value: number; readonly unit: 'g/day' | 'energy_share' };
    readonly carbohydrate: { readonly value: number; readonly unit: 'g/day' | 'energy_share' };
    readonly fat: { readonly value: number; readonly unit: 'g/day' | 'energy_share' };
  };
}

export interface BarritaDelDia {
  readonly nutriente: NutrienteDeLaFranja;
  /** La suma de lo consumido, o `null` si nada suma o si a un registro que suma le falta ese dato. */
  readonly registrado: number | null;
  /** A un registro que suma le falta este macro: el total no se muestra ni se dibuja. */
  readonly faltaDato: boolean;
  /** Lo que sumaría la opción a la vista, o `null`. */
  readonly vistaPrevia: number | null;
  /** Lo indicado por día, o `null` si no está en gramos o no regía ese día. */
  readonly objetivo: number | null;
  /** De 0 a 1: lo registrado y lo registrado con la vista previa, sobre lo indicado (topeado en 1). Sin barra, `null`. */
  readonly lleno: number | null;
  readonly llenoConVistaPrevia: number | null;
}

/** Un registro que no suma: su comida (si la tiene) y por qué. */
export interface RegistroQueNoSuma {
  readonly comida: string | null;
  /**
   * `sin-confirmar`: una opción del plan registrada sin cantidades (confirmarlas la hace sumar). `sin-calcular`: las
   * cantidades están confirmadas o informadas, pero sus alimentos no tienen el dato (confirmar otra vez no cambia nada).
   * `diferente`: algo fuera del plan, sin macros.
   */
  readonly motivo: 'sin-confirmar' | 'sin-calcular' | 'diferente';
}

export interface BarritasDelDia {
  readonly barritas: readonly BarritaDelDia[];
  /** Los registros vigentes del día (sin los deshechos). */
  readonly registros: number;
  /** Cuántos suman: los que tienen lo consumido calculado. */
  readonly suman: number;
  /** Los que no suman, en el orden en que llegaron. */
  readonly noSuman: readonly RegistroQueNoSuma[];
}

const valor = (n: Nutrientes | null | undefined, k: NutrienteDeLaFranja): number | null => {
  const v = n?.[k]?.value;
  return v === null || v === undefined ? null : Number(v);
};

const MACRO: Readonly<Record<Exclude<NutrienteDeLaFranja, 'energyKcal'>, 'protein' | 'carbohydrate' | 'fat'>> = { proteinG: 'protein', carbohydrateG: 'carbohydrate', fatG: 'fat' };

function objetivoDe(objetivo: ObjetivoDelDia | null, k: NutrienteDeLaFranja): number | null {
  if (!objetivo) return null;
  if (k === 'energyKcal') return objetivo.estimatedEnergyRequirement.value;
  const m = objetivo.macronutrientDistribution[MACRO[k]];
  return m.unit === 'g/day' ? m.value : null;
}

/** Lo consumido de un registro, si se calculó con algún dato: si todos sus macros faltan, no suma. */
function consumidoDe(r: RegistroDeComida): Nutrientes | null {
  if (!r.consumed) return null;
  return NUTRIENTES_DE_LA_FRANJA.some((k) => valor(r.consumed, k) !== null) ? r.consumed : null;
}

/** Por qué no suma un registro (auditoría del 4/12: uno confirmado sin datos no se manda a «confirmar» otra vez). */
function motivoDeQueNoSuma(r: RegistroDeComida): RegistroQueNoSuma['motivo'] {
  if (r.kind !== 'PLAN_OPTION') return 'diferente';
  const estado = r.consumption?.status;
  return estado === 'PLAN_PORTIONS' || estado === 'REPORTED' ? 'sin-calcular' : 'sin-confirmar';
}

/** Los registros vigentes, sin repetir (Hoy junta lo recién registrado con lo que trajo la API). */
function vigentesDe(registros: readonly RegistroDeComida[]): RegistroDeComida[] {
  const vistos = new Set<string>();
  return registros.filter((r) => {
    if (r.annulment !== null || vistos.has(r.recordId)) return false;
    vistos.add(r.recordId);
    return true;
  });
}

export function barritasDelDia(registros: readonly RegistroDeComida[], vistaPrevia: Nutrientes | null, objetivo: ObjetivoDelDia | null): BarritasDelDia {
  const vigentes = vigentesDe(registros);
  const consumidos = vigentes.map(consumidoDe).filter((n): n is Nutrientes => n !== null);
  const tope = (x: number) => Math.min(1, Math.max(0, x));
  const barritas = NUTRIENTES_DE_LA_FRANJA.map((k): BarritaDelDia => {
    const valores = consumidos.map((n) => valor(n, k));
    const faltaDato = valores.some((v) => v === null);
    const registrado = valores.length > 0 && !faltaDato ? valores.reduce<number>((a, b) => a + (b ?? 0), 0) : null;
    const meta = objetivoDe(objetivo, k);
    const previa = faltaDato ? null : valor(vistaPrevia, k);
    const conBarra = meta !== null && meta > 0 && !faltaDato;
    return {
      nutriente: k,
      registrado,
      faltaDato,
      vistaPrevia: previa,
      objetivo: meta,
      lleno: conBarra ? tope((registrado ?? 0) / meta) : null,
      llenoConVistaPrevia: conBarra ? tope(((registrado ?? 0) + (previa ?? 0)) / meta) : null,
    };
  });
  const noSuman = vigentes
    .filter((r) => consumidoDe(r) === null)
    .map((r): RegistroQueNoSuma => ({ comida: r.meal?.label ?? null, motivo: motivoDeQueNoSuma(r) }));
  return { barritas, registros: vigentes.length, suman: consumidos.length, noSuman };
}

/**
 * El objetivo que rige un día (respuesta 4 de la maqueta, con la simplificación aceptada): el vigente vale desde el día en
 * que se activó el plan vigente, y solo si los registros de ese día son de ese plan. Antes, o con un registro de otro plan,
 * `null`: se muestra lo registrado, sin barra, hasta que la API dé el objetivo de cada día.
 */
export function objetivoDelDia(
  dia: string,
  registros: readonly Pick<RegistroDeComida, 'planId' | 'annulment'>[],
  plan: { readonly planId: string; readonly diaDeActivacion: string; readonly objetivo: ObjetivoDelDia } | null,
): ObjetivoDelDia | null {
  if (!plan || dia < plan.diaDeActivacion) return null;
  return registros.every((r) => r.annulment !== null || r.planId === plan.planId) ? plan.objetivo : null;
}
