/**
 * C09 (pedido de Elián del 2/12): el objetivo del Resumen de Nutrición con sus macros dibujados, sin React (lo prueba
 * `apps/web/test/resumen-y-revisiones.test.mjs`; el dibujo, `macros-del-objetivo-en-pantalla.tsx`). Un anillo fino con la
 * parte de las kcal de cada macro y, al lado, la leyenda: ícono · Proteínas · 139 g · 26 % de las 2.150 kcal.
 * - La parte de un macro en gramos por día sale de sus gramos con 4, 4 y 9 kcal por gramo (`KCAL_POR_GRAMO`), sobre las
 *   kcal indicadas: la misma cuenta que «Los gramos suman…» (NUP-07).
 * - Un macro en proporción de las kcal (objetivos viejos, `energy_share`) usa la proporción que escribió el profesional:
 *   «0,25» y «25» dicen lo mismo (el contrato no fija la escala, y la parte de un macro no pasa del total). No se convierte
 *   a gramos: su leyenda no lleva «g», como `textoDelMacro`.
 * - El «%» es la parte de las kcal, con su base a la vista (el centro del anillo dice las kcal): decisión de Dirección del
 *   18/11. Nunca es un cumplimiento ni compara con lo registrado.
 * - Si las partes no suman el total, el anillo deja ver la pista (suman menos) o se reparte la vuelta (suman más); el
 *   aviso de que los gramos no coinciden con las kcal indicadas queda a la vista, como antes.
 */
import { MACROS_DEL_RANGO, numero, type MacroDelRango, type VersionDeObjetivo } from '@be/domain';
import { KCAL_POR_GRAMO } from './planificacion';
import { NOMBRE_DEL_MACRO } from './rangos-indicados';

export type ObjetivoConMacros = Pick<VersionDeObjetivo, 'estimatedEnergyRequirement' | 'macronutrientDistribution'>;

export interface ParteDelObjetivo {
  readonly macro: MacroDelRango;
  readonly nombre: string;
  /** «139 g», o `null` si el macro está en proporción de las kcal: no tiene gramos. */
  readonly gramos: string | null;
  /** La parte de las kcal indicadas, de 0 a 1. */
  readonly parte: number;
  readonly enProporcion: boolean;
  /** «26 % de las 2.150 kcal»; en proporción, «25 % de las 2.150 kcal (proporción)»: siempre con su base (ED-30). */
  readonly porcentaje: string;
}

/** Un arco del anillo: dónde empieza y cuánto ocupa, de 0 a 1 de la vuelta, desde arriba y en el sentido del reloj. */
export interface ArcoDelAnillo {
  readonly macro: MacroDelRango;
  readonly desde: number;
  readonly largo: number;
}

export interface RepartoDelObjetivo {
  /** Las kcal indicadas por día, escritas: «2.150». Es la base de cada «%». */
  readonly kcal: string;
  readonly partes: readonly ParteDelObjetivo[];
  readonly arcos: readonly ArcoDelAnillo[];
}

/** La proporción de las kcal que escribió el profesional, de 0 a 1: «0,25» o «25». */
export const proporcionDeclarada = (valor: number): number => (valor <= 1 ? valor : valor / 100);

export function repartoDelObjetivo(o: ObjetivoConMacros): RepartoDelObjetivo {
  const kcal = o.estimatedEnergyRequirement.value;
  const partes = MACROS_DEL_RANGO.map((m): ParteDelObjetivo => {
    const d = o.macronutrientDistribution[m];
    const enProporcion = d.unit !== 'g/day';
    const parte = enProporcion ? proporcionDeclarada(d.value) : kcal > 0 ? (d.value * KCAL_POR_GRAMO[m]) / kcal : 0;
    return {
      macro: m,
      nombre: NOMBRE_DEL_MACRO[m],
      gramos: enProporcion ? null : `${numero(d.value)} g`,
      parte,
      enProporcion,
      porcentaje: `${numero(parte * 100, 0)} % de las ${numero(kcal, 0)} kcal${enProporcion ? ' (proporción)' : ''}`,
    };
  });
  // Si suman más que el total (los gramos pasan las kcal indicadas), la vuelta se reparte en la misma proporción.
  const total = partes.reduce((s, p) => s + p.parte, 0);
  const escala = total > 1 ? 1 / total : 1;
  const arcos: ArcoDelAnillo[] = [];
  let desde = 0;
  for (const p of partes) {
    if (!(p.parte > 0)) continue;
    arcos.push({ macro: p.macro, desde, largo: p.parte * escala });
    desde += p.parte * escala;
  }
  return { kcal: numero(kcal, 0), partes, arcos };
}
