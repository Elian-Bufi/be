/** El azúcar y el colesterol. Dicen dónde cae un número y qué pide la guía después, no qué tiene la persona. */
import { fueraDeLoQueEntra, numeroExacto, primerMotivo, redondear, sinCuenta, type Cuenta, type Medida } from './comun';

/** `bajo`: 70 o menos en quien se trata por diabetes. `completar`: la guía pide la prueba de dos horas. `repetir`: llegó al número que la guía pide confirmar con otro análisis. */
export type FranjaDelAzucar = 'bajo' | 'debajo-del-corte' | 'completar' | 'repetir';
export interface AzucarEnAyunas {
  /** Con factores de riesgo, el corte es 100; sin ellos, 110. */
  readonly conFactores: FranjaDelAzucar;
  readonly sinFactores: FranjaDelAzucar;
  /** La que corresponde, si se sabe. */
  readonly corresponde: FranjaDelAzucar | null;
}
/**
 * El «70 o menos» de la guía está en el capítulo de quien ya se trata: es un aviso sobre el remedio, no sobre el análisis. En
 * otra persona, 68 en ayunas no quiere decir nada malo. Si no se sabe si se trata (`null`), con 70 o menos no se dice ninguna.
 */
export function azucarEnAyunas(e: { readonly glucosa: Medida; readonly tieneFactores: boolean | null; readonly seTrataPorDiabetes: boolean | null }): Cuenta<AzucarEnAyunas> {
  const mal = fueraDeLoQueEntra('La glucosa', e.glucosa, 10, 1500);
  if (mal) return sinCuenta(mal);
  const glucosa = numeroExacto(e.glucosa);
  const franja = (corte: number): FranjaDelAzucar => (glucosa <= 70 && e.seTrataPorDiabetes === true ? 'bajo' : glucosa < corte ? 'debajo-del-corte' : glucosa < 126 ? 'completar' : 'repetir');
  const [conFactores, sinFactores] = [franja(100), franja(110)];
  return {
    ok: true,
    conFactores,
    sinFactores,
    corresponde: glucosa <= 70 && e.seTrataPorDiabetes === null ? null : e.tieneFactores === null ? (conFactores === sinFactores ? conFactores : null) : e.tieneFactores ? conFactores : sinFactores,
    fuentes: ['dmAyunas', 'dmRepite', 'viadmPtog', 'dmBaja'],
    noDice: 'Un análisis solo no es un diagnóstico. Vale con 8 horas de ayuno.',
  };
}

/** El promedio de azúcar que corresponde a una glicosilada. De 5 a 12 %: lo que midió el estudio. */
export function promedioDeLaGlicosilada(medida: Medida): Cuenta<{ readonly promedio: number }> {
  const mal = fueraDeLoQueEntra('La glicosilada', medida, 5, 12);
  if (mal) return sinCuenta(mal);
  const glicosilada = numeroExacto(medida);
  return { ok: true, promedio: redondear(28.7 * glicosilada - 46.7), fuentes: ['eag', 'dmA1c'], noDice: 'Es un promedio: no muestra las subidas ni las bajadas. Con anemia o una transfusión reciente puede engañar. En Argentina no se usa como primera prueba.' };
}

export type FormulaDelLdl = 'friedewald' | 'sampson';
export interface ColesterolCalculado {
  readonly noHdl: number;
  /** `null`: con esos triglicéridos ninguna fórmula sirve, y se pide la medición directa. */
  readonly ldl: number | null;
  readonly formula: FormulaDelLdl | null;
}
/** Friedewald deja de servir con triglicéridos de más de 175 o un LDL de menos de 70: ahí se usa Sampson, que llega hasta 900. */
export function colesterolCalculado(e: { readonly total: Medida; readonly hdl: Medida; readonly trigliceridos: Medida }): Cuenta<ColesterolCalculado> {
  const [total, hdl, tg] = [numeroExacto(e.total), numeroExacto(e.hdl), numeroExacto(e.trigliceridos)];
  const mal = primerMotivo(
    fueraDeLoQueEntra('El colesterol total', e.total, 20, 1500),
    fueraDeLoQueEntra('El HDL', e.hdl, 3, 200),
    fueraDeLoQueEntra('Los triglicéridos', e.trigliceridos, 10, 20_000),
    hdl >= total ? 'El HDL no puede ser igual ni mayor que el total.' : null,
  );
  if (mal) return sinCuenta(mal);
  const noHdl = total - hdl;
  const comun = { ok: true as const, noHdl: redondear(noHdl), fuentes: ['lipFried', 'lipSampson', 'cdc'] as const, noDice: 'No dice cuál es la meta: depende del riesgo de cada persona y la fija quien la atiende.' };
  if (tg > 900) return { ...comun, ldl: null, formula: null };
  const friedewald = noHdl - tg / 5;
  const sampson = total / 0.948 - hdl / 0.971 - (tg / 8.56 + (tg * noHdl) / 2140 - tg ** 2 / 16_100) - 9.44;
  const formula: FormulaDelLdl = tg > 175 || friedewald < 70 ? 'sampson' : 'friedewald';
  const ldl = redondear(formula === 'sampson' ? sampson : friedewald);
  if (ldl < 1) return sinCuenta('La cuenta da un número que no puede ser. Hay que revisar los tres valores o pedir la medición directa.');
  return { ...comun, ldl, formula };
}
