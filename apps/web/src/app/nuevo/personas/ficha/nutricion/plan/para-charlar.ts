/**
 * Las comidas que contó en «Cómo comés hoy», con lo que se fue decidiendo en la charla, para llevárselas escritas. Sin React ni red
 * (`test/nuevo-ficha-plan.test.mjs`).
 */
import { DECISIONES, type ComidaDeclarada, type Decision } from '../../../../../pro/advisees/forms/comidas-declaradas';

export type LoDecidido = ReadonlyMap<number, Decision>;

/** Tocar la que ya está la deja sin decidir. */
export function decidir(van: LoDecidido, numero: number, decision: Decision): LoDecidido {
  const nuevas = new Map(van);
  if (van.get(numero) === decision) nuevas.delete(numero);
  else nuevas.set(numero, decision);
  return nuevas;
}

/** Un renglón por comida: «Almuerzo · Milanesa con puré: ajustar la porción». Las que quedaron sin decidir van sin nada. */
export const paraLlevar = (comidas: readonly ComidaDeclarada[], van: LoDecidido): string =>
  comidas
    .map((c) => {
      const d = DECISIONES.find((x) => x.clave === van.get(c.numero));
      return d ? `${c.texto}: ${d.texto.toLowerCase()}` : c.texto;
    })
    .join('\n');
