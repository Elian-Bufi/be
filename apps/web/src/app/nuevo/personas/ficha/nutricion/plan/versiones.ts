/**
 * Lo que un día del plan de comidas da frente al objetivo. Sin React ni red (`test/nuevo-ficha-plan.test.mjs`). Cómo están sus
 * versiones es igual en las dos áreas (`ficha/versiones/estado.ts`).
 */
import { enEnteros, UNIDAD_DEL_NUTRIENTE, type DiaLeido, type Nutriente, type OpcionLeida } from '../../../../plantillas/comidas/lectura';
import { frenteAlObjetivo, entreCuanto, type PorDia } from '../un-dia';

export { comoEstan, type ComoEstan, type EnPreparacion } from '../../versiones/estado';

const JUNTO = '\u00a0';

/** Lo que puede dar un día de un nutriente, con lo que indica el objetivo, y dónde cae cada cosa en una barra que empieza en cero. */
export interface FrenteAlPlan {
  readonly n: Nutriente;
  readonly nombre: string;
  readonly tono: string;
  /** «1.397 a 2.374 kcal»; `null` si no se puede sumar. */
  readonly da: string | null;
  /** «1.950 kcal»; `null` sin objetivo. */
  readonly objetivo: string | null;
  /** De 0 a 1. */
  readonly desde: number;
  readonly hasta: number;
  readonly marca: number | null;
}
/** Un poco más que lo más alto: ni la barra ni la marca quedan pegadas al borde. */
const AIRE = 1.08;
export function elDiaFrenteAlObjetivo(dia: DiaLeido, objetivo: PorDia | null): FrenteAlPlan[] {
  return frenteAlObjetivo(dia.promedio, objetivo).map(({ n, nombre, tono, objetivo: indicado }) => {
    const rango = entreCuanto([dia], n);
    const unidad = UNIDAD_DEL_NUTRIENTE[n];
    const [min, max] = rango ? [Number(rango.min), Number(rango.max)] : [0, 0];
    const tope = Math.max(max, indicado ?? 0, 1) * AIRE;
    const [desde, hasta] = rango ? [enEnteros(rango.min), enEnteros(rango.max)] : [null, null];
    return {
      n,
      nombre,
      tono,
      da: desde === null ? null : `${desde === hasta ? desde : `${desde}${JUNTO}a${JUNTO}${hasta}`}${JUNTO}${unidad}`,
      objetivo: indicado === null ? null : `${enEnteros(String(indicado))}${JUNTO}${unidad}`,
      desde: min / tope,
      hasta: max / tope,
      marca: indicado === null ? null : indicado / tope,
    };
  });
}

/** Lo que aporta una opción, con la forma en que se dice un total. */
export const exactosDe = ({ total }: Pick<OpcionLeida, 'total'>) => ({ energyKcal: total.energyKcal.exacto, proteinG: total.proteinG.exacto, carbohydrateG: total.carbohydrateG.exacto, fatG: total.fatG.exacto });

/** «6 ingredientes». */
export const enIngredientes = (n: number): string => `${n}${JUNTO}${n === 1 ? 'ingrediente' : 'ingredientes'}`;
