/**
 * Crítica de Dirección a la 0.36 (2026-12-04) · las barritas del día en Nutrición → Hoy: un detalle fino, arriba, con
 * cuánto suman las comidas elegidas hoy frente a lo indicado para el día, «como una barra que se va completando».
 *
 * - **Lo que suman es una estimación, y se dice.** El registro rápido («Comí esta opción») no confirma cantidades, así que
 *   la API no da lo consumido: cada comida elegida suma lo consumido si se confirmó o informó y, si no, la estimación de
 *   las porciones del plan de su opción. Una comida diferente no tiene macros: no suma y se cuenta aparte («sin calcular»).
 * - **Un dato que falta no es cero.** Sin ninguna comida con ese dato, la barrita dice «—», no «0». Sin objetivo en
 *   gramos (el profesional lo escribió como parte de la energía) no se inventa la conversión: hay número, sin barra.
 * - **No califica.** Si lo elegido pasa lo indicado, la barra queda llena y el número dice la cifra real: sin colores de
 *   juicio ni porcentajes.
 * - **La vista previa:** la opción que se está mirando en el carrusel (todavía sin registrar) suma en un tono más claro.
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
  /** La suma de lo elegido, o `null` si ninguna comida elegida tiene ese dato. */
  readonly elegido: number | null;
  /** Lo que sumaría la opción a la vista, o `null`. */
  readonly vistaPrevia: number | null;
  /** Lo indicado por día, o `null` si no está en esa unidad. */
  readonly objetivo: number | null;
  /** De 0 a 1: lo elegido y lo elegido con la vista previa, sobre lo indicado (topeado en 1). Sin objetivo, `null`. */
  readonly lleno: number | null;
  readonly llenoConVistaPrevia: number | null;
}

export interface BarritasDelDia {
  readonly barritas: readonly BarritaDelDia[];
  /** Las comidas elegidas que no suman: una comida diferente o una opción sin macros calculados. */
  readonly sinCalcular: number;
  /** Cuántas comidas elegidas suman. */
  readonly elegidas: number;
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

/** Los nutrientes con los que suma un registro: lo consumido si se sabe; si no, la estimación de su opción. */
const nutrientesDelRegistro = (r: RegistroDeComida): Nutrientes | null => r.consumed ?? (r.kind === 'PLAN_OPTION' ? (r.option?.planned ?? null) : null);

export function barritasDelDia(registros: readonly RegistroDeComida[], vistaPrevia: Nutrientes | null, objetivo: ObjetivoDelDia | null): BarritasDelDia {
  const vigentes = registros.filter((r) => r.annulment === null);
  const conMacros = vigentes.map(nutrientesDelRegistro);
  const barritas = NUTRIENTES_DE_LA_FRANJA.map((k): BarritaDelDia => {
    const conocidos = conMacros.map((n) => valor(n, k)).filter((v): v is number => v !== null);
    const elegido = conocidos.length > 0 ? conocidos.reduce((a, b) => a + b, 0) : null;
    const previa = valor(vistaPrevia, k);
    const meta = objetivoDe(objetivo, k);
    const tope = (x: number) => Math.min(1, Math.max(0, x));
    return {
      nutriente: k,
      elegido,
      vistaPrevia: previa,
      objetivo: meta,
      lleno: meta ? tope((elegido ?? 0) / meta) : null,
      llenoConVistaPrevia: meta ? tope(((elegido ?? 0) + (previa ?? 0)) / meta) : null,
    };
  });
  const sinCalcular = conMacros.filter((n) => n === null || NUTRIENTES_DE_LA_FRANJA.every((k) => valor(n, k) === null)).length;
  return { barritas, sinCalcular, elegidas: vigentes.length - sinCalcular };
}
