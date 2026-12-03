/**
 * DL-221 (el Resumen de Nutrición, aprobado por Elián el 2026-12-03: «Proteínas por comida») · lo registrado y lo
 * indicado **por comida del plan**, para API-PRJ-01 `NUTRITION_PRESCRIBED_VS_RECORDED` con `grain=MEAL`.
 *
 * - **La comida** es la del plan en la que se registró (`meal.label`): la opción del plan y las comidas diferentes
 *   registradas en ella. Una comida diferente fuera de toda comida del plan no tiene dónde ir: queda afuera y se cuenta.
 * - **Lo registrado** de una comida en un día es la suma exacta de sus registros (la misma aritmética del día,
 *   `sumaExacta`), solo si **todos** tienen el dato: un registro sin cantidades o sin el nutriente deja ese día de esa
 *   comida sin valor (un faltante no es un cero), y se cuenta aparte.
 * - **Lo indicado** es el de la opción del plan registrada (`indicadoDeLasComidas`, DL-158), por día y por comida, solo si
 *   todas las opciones registradas ese día en esa comida lo tienen. Una comida diferente no tiene indicado.
 * - **La media** es la de los días con valor (`mediaExacta`), con cuántos días la sostienen. Hoy no entra: todavía se
 *   puede registrar. Lo registrado y lo indicado van lado a lado: nunca se restan.
 * - **El orden** es el de la hora mediana de sus registros en la zona del asesorado (el desayuno antes que la cena), y a
 *   igual hora, por nombre.
 */
import { mediaExacta, redondeoDePresentacion, sumaExacta } from './calculo-nutricional';
import type { MetricaNutricional } from './contratos-analisis';
import type { IndicadoDeLaComida } from './indicado-del-plan';
import { NUTRIENTE_DE_LA_METRICA, type RegistroParaAnalisis } from './nutricion-del-analisis';

export interface LoRegistradoDeUnaComida {
  /** El nombre de la comida del plan («Desayuno»). */
  readonly comida: string;
  /** La media por día de lo registrado en esa comida, redondeada para mostrar; `null` sin días con valor. */
  readonly registrado: number | null;
  /** Los días con valor que sostienen la media. */
  readonly diasRegistrados: number;
  /** Los días con algún registro en esa comida sin el dato (sin cantidades o sin el nutriente): no entran en la media. */
  readonly diasSinValor: number;
  /** La media por día de lo indicado en la opción del plan registrada; `null` sin días con indicado. */
  readonly indicado: number | null;
  readonly diasIndicados: number;
}

export interface LoRegistradoPorComida {
  readonly comidas: readonly LoRegistradoDeUnaComida[];
  /** Registros fuera de toda comida del plan (una comida diferente suelta): no se reparten. */
  readonly fueraDeLasComidas: number;
}

/** Los minutos del día de un instante en una zona: para ordenar las comidas por su hora. */
function minutosDelDia(instante: string, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instante));
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(partes.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

function mediana(xs: readonly number[]): number {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
}

/**
 * Lo registrado y lo indicado de cada comida del plan en el período (`desde` a `hasta`, sin `hoy`). `registros` son los
 * del período (los anulados se descartan acá); `indicado`, el de cada registro efectivo (`indicadoDeLasComidas`).
 */
export function loRegistradoPorComida(p: {
  readonly registros: readonly RegistroParaAnalisis[];
  readonly indicado: readonly IndicadoDeLaComida[];
  readonly metrica: Exclude<MetricaNutricional, 'RECORDS'>;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly zona: string;
}): LoRegistradoPorComida {
  const nutriente = NUTRIENTE_DE_LA_METRICA[p.metrica];
  const indicadoDe = new Map(p.indicado.map((i) => [i.recordId, i]));
  const efectivos = p.registros.filter((r) => !r.annulment && r.localDate >= p.desde && r.localDate <= p.hasta && r.localDate < p.hoy);
  let fuera = 0;
  // comida → fecha → registros
  const porComida = new Map<string, Map<string, RegistroParaAnalisis[]>>();
  const horas = new Map<string, number[]>();
  for (const r of efectivos) {
    const comida = r.meal?.label?.trim();
    if (!comida) {
      fuera++;
      continue;
    }
    const dias = porComida.get(comida) ?? new Map<string, RegistroParaAnalisis[]>();
    dias.set(r.localDate, [...(dias.get(r.localDate) ?? []), r]);
    porComida.set(comida, dias);
    horas.set(comida, [...(horas.get(comida) ?? []), minutosDelDia(r.occurredAt, p.zona)]);
  }
  const comidas = [...porComida].map(([comida, dias]): LoRegistradoDeUnaComida & { readonly hora: number } => {
    const registrados: string[] = [];
    const indicados: string[] = [];
    let sinValor = 0;
    for (const delDia of dias.values()) {
      const valores = delDia.map((r) => (r.consumed ? r.consumed[nutriente].value : null));
      if (valores.every((v): v is string => v !== null)) registrados.push(sumaExacta(valores));
      else sinValor++;
      const opciones = delDia.filter((r) => r.kind === 'PLAN_OPTION');
      const delPlan = opciones.map((r) => indicadoDe.get(r.recordId));
      if (opciones.length > 0 && delPlan.every((i) => i?.estado === 'DETERMINADO')) indicados.push(sumaExacta(delPlan.map((i) => (i as Extract<IndicadoDeLaComida, { estado: 'DETERMINADO' }>).valor)));
    }
    const presentar = (xs: string[]) => (xs.length === 0 ? null : Number(redondeoDePresentacion(mediaExacta(xs), nutriente)));
    return {
      comida,
      registrado: presentar(registrados),
      diasRegistrados: registrados.length,
      diasSinValor: sinValor,
      indicado: presentar(indicados),
      diasIndicados: indicados.length,
      hora: mediana(horas.get(comida) ?? [0]),
    };
  });
  comidas.sort((a, b) => a.hora - b.hora || a.comida.localeCompare(b.comida, 'es'));
  return { comidas: comidas.map(({ hora: _hora, ...c }) => c), fueraDeLasComidas: fuera };
}
