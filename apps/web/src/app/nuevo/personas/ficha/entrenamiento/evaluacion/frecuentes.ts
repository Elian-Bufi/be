/** Lo que casi siempre se anota al evaluar para entrenar. Lo que queda en blanco no se registra (`test/nuevo-entrenamiento-plan.test.mjs`). */
import { CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO } from '@be/domain';
import type { LoQueSeAnota } from '../../nutricion/evaluacion/anotar';

export type Escritos = Readonly<Record<string, string>>;

/** Lo anotado, con lo escrito en esos campos como contado por la persona. Sus claves son negativas: no se cruzan con las de «otro dato». */
export const conLosFrecuentes = (a: LoQueSeAnota, escritos: Escritos): LoQueSeAnota => ({
  ...a,
  otros: [
    ...CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO.flatMap(({ concepto, unidad }, i) => {
      const valor = escritos[concepto]?.trim();
      return valor ? [{ clave: -1 - i, concepto, valor, unidad, fuente: 'REPORTED' as const, metodo: '' }] : [];
    }),
    ...a.otros,
  ],
});
