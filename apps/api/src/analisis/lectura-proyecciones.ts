import {
  coberturaNutricional,
  comidasDelPlanDeLosDias,
  definicionAntropometrica,
  diasNutricionales,
  ejerciciosDelPeriodo,
  escalonDelObjetivoApi,
  escalonesDelObjetivo,
  fechasDelRango,
  indicadoDeLaComidaApi,
  indicadoDeLasComidas,
  indicadoDeLosDias,
  indicadoDelDiaApi,
  loRegistradoPorComida,
  METRICAS_DEL_DICCIONARIO,
  nombreDeMetrica,
  NOTA_DE_LO_PREVISTO,
  objetivosDeLaVersionDelPlan,
  serieAntropometrica,
  serieDeEntrenamiento,
  serieNutricional,
  VERSION_DEL_DICCIONARIO,
  basesDelPlan,
  type BasesDeLaVersion,
  type ContenidoDeInstantanea,
  type DefinicionDeMetrica,
  type EjecucionDeEntrenamiento,
  type InstantaneaDeEntrenamiento,
  type ObjetivoParaComparar,
  type ObjetivosDeLaVersion,
  type ProyeccionResponse,
  type RegistroDeComida,
  type ResultadoDeProyeccionAntropometrica,
  type ResultadoDeProyeccionDeEntrenamiento,
  type ResultadoDeProyeccionNutricional,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { seriesDeEvolucion, type FilasDeEvolucion } from '../antropometria/evolucion.service';
import { fechaLocalEn } from '../nutricion/zona';
import { DIAS_MAXIMOS_DEL_ANALISIS, type ConsultaDeProyeccion } from './consultas';
import { ZONA, vigenciasEnElPeriodo, type VersionActivada, type VersionDeObjetivo } from './fuentes';

type Tx = Prisma.TransactionClient;

/**
 * Las tres proyecciones con derivación definida de API-PRJ-01 (DL-126). Cada una es una **vista** del cálculo canónico
 * que ya existe en el dominio (encargo §10 y §16): no hay fórmulas nuevas para obtener una curva.
 * - Nutrición: `calcularNutrientes` de cada registro efectivo (ya resuelto en `consumed`), sumado de forma exacta; y, al
 *   lado (DL-158), el objetivo del profesional y lo indicado en el plan, de las instantáneas, con la misma cuenta.
 * - Entrenamiento: la serie del mismo número entre sesiones (`evolucion`), con el objetivo histórico de cada serie.
 * - Antropometría: la serie de API-ANT-06 (`seriesDeEvolucion`), con sus grupos de comparabilidad.
 */

type Derivacion = NonNullable<ProyeccionResponse['data']['derivation']>;

export const DERIVACION: Readonly<
  Record<'NUTRITION_PRESCRIBED_VS_RECORDED' | 'TRAINING_PROGRESSION_BY_EXERCISE' | 'ANTHROPOMETRY_LONGITUDINAL' | 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE' | 'TRAINING_PRESCRIBED_VS_RECORDED', Derivacion>
> = {
  // ED-74 (DL-171): la especificación BE-E1RM, versión 1, método EPLEY_V1 (REG-06-203).
  TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE: { specificationId: 'BE-E1RM', version: '1', method: 'EPLEY_V1' },
  // DL-217: la agenda de cada versión (DL-137) y la regla de series por zona de DL-196, también para lo registrado.
  TRAINING_PRESCRIBED_VS_RECORDED: { specificationId: 'BE-PRJ-ENTRENAMIENTO-INDICADO-Y-REGISTRADO', version: '1', method: 'AGENDA_Y_SERIES_POR_ZONA_DL196' },
  NUTRITION_PRESCRIBED_VS_RECORDED: { specificationId: 'BE-PRJ-NUTRICION-REGISTRADA', version: VERSION_DEL_DICCIONARIO, method: 'SUM_SOURCE_PER_100G_V1' },
  TRAINING_PROGRESSION_BY_EXERCISE: { specificationId: 'BE-PRJ-PROGRESION-POR-SERIE', version: VERSION_DEL_DICCIONARIO, method: 'MISMA_SERIE_ENTRE_SESIONES' },
  ANTHROPOMETRY_LONGITUDINAL: { specificationId: 'API-ANT-06', version: VERSION_DEL_DICCIONARIO, method: 'GRUPOS_DE_COMPARABILIDAD' },
};

/** La definición del diccionario para un parámetro `metric` de nutrición o entrenamiento. */
function definicionPorParametro(area: DefinicionDeMetrica['area'], parametro: string): DefinicionDeMetrica {
  const d = METRICAS_DEL_DICCIONARIO.find((m) => m.area === area && m.implementada && m.parametro === parametro);
  if (!d) throw new Error(`métrica sin definición: ${area} ${parametro}`);
  return d;
}

// ─── NUTRITION_PRESCRIBED_VS_RECORDED ───────────────────────────────────────────────────────────

/**
 * Las versiones que hacen falta para ubicar los registros en su plan (DL-153): las que rigieron en el período y las que
 * referencian los registros, cada una una sola vez. Se leen sus instantáneas en una sola consulta.
 */
export function versionesParaLasComidas(versiones: readonly VersionActivada[], registros: readonly RegistroDeComida[], desde: string, hasta: string): string[] {
  const vigentes = versiones.filter((v) => v.desde <= hasta && (v.hasta === null || v.hasta >= desde)).map((v) => v.id);
  return [...new Set([...vigentes, ...registros.map((r) => r.planId)])].sort();
}

export function proyeccionNutricional(
  c: Extract<ConsultaDeProyeccion, { clave: 'NUTRITION_PRESCRIBED_VS_RECORDED' }>,
  datos: {
    readonly registros: readonly RegistroDeComida[];
    readonly versiones: readonly VersionActivada[];
    readonly objetivos: readonly VersionDeObjetivo[];
    readonly hoy: string;
    /** Las instantáneas de `versionesParaLasComidas`: el plan con sus días tipo y comidas, tal como se activó. */
    readonly instantaneas: ReadonlyMap<string, ContenidoDeInstantanea>;
  },
): ResultadoDeProyeccionNutricional {
  const { desde, hasta } = c.periodo;
  const dias = diasNutricionales(datos.registros, desde, hasta);
  const definicion = definicionPorParametro('NUTRICION', c.metrica);
  // DL-153: el mismo contraste que la pestaña Registros (API-NUT-17), con la vigencia de cada versión. Una versión sin
  // instantánea legible no aporta comidas: sus días quedan sin determinar, nunca con comidas supuestas.
  const versionesConPlan = datos.versiones.flatMap((v) => {
    const instantanea = datos.instantaneas.get(v.id);
    return instantanea ? [{ planId: v.id, desde: v.desde, hasta: v.hasta, instantanea }] : [];
  });
  const comidasDelPlan = comidasDelPlanDeLosDias(dias, versionesConPlan);
  // DL-158: lo indicado por día llega hasta hoy (el día en curso incluido): un día futuro todavía no tiene la versión que
  // va a regir. Los anulados no dicen el día tipo ni tienen indicado.
  const efectivos = datos.registros.filter((r) => !r.annulment);
  const hastaHoy = hasta < datos.hoy ? hasta : datos.hoy;
  const objetivos: ObjetivoParaComparar[] = datos.objetivos.map((o) => ({
    id: o.id,
    desde: fechaLocalEn(o.vigenteDesde, ZONA),
    hasta: o.vigenteHasta ? fechaLocalEn(o.vigenteHasta, ZONA) : null,
    requerimientoKcal: o.requerimientoKcal,
    macros: o.macros,
  }));
  // DL-221: con `grain=MEAL`, la serie va por día y se suma lo de cada comida del plan (la consulta ya rechazó RECORDS).
  const porComida =
    c.grano === 'MEAL' && c.metrica !== 'RECORDS'
      ? loRegistradoPorComida({
          registros: efectivos,
          indicado: indicadoDeLasComidas({ registros: efectivos, instantaneas: datos.instantaneas, metrica: c.metrica }),
          metrica: c.metrica,
          desde,
          hasta,
          hoy: datos.hoy,
          zona: ZONA,
        })
      : null;
  return {
    kind: 'NUTRITION_PRESCRIBED_VS_RECORDED',
    metric: c.metrica,
    recorded: serieNutricional(dias, definicion, c.metrica, c.grano === 'MEAL' ? 'DAY' : c.grano, { desde, hasta, hoy: datos.hoy, comidasDelPlan }),
    prescribed: {
      // El requerimiento energético del objetivo, como escalón por vigencia: solo para la energía.
      energyRequirement:
        c.metrica === 'ENERGY'
          ? datos.objetivos
              .filter((o) => o.requerimientoKcal !== null)
              .map((o) => ({ ...o, from: fechaLocalEn(o.vigenteDesde, ZONA), to: o.vigenteHasta ? fechaLocalEn(o.vigenteHasta, ZONA) : null }))
              .filter((o) => o.from <= hasta && (o.to === null || o.to >= desde))
              .map((o) => ({ objectiveVersionId: o.id, from: o.from, to: o.to, value: o.requerimientoKcal as number, unit: 'kcal/day' as const }))
          : [],
      note: NOTA_DE_LO_PREVISTO,
      objectiveSteps: escalonesDelObjetivo(objetivos, c.metrica, desde, hasta).map(escalonDelObjetivoApi),
      planned: {
        days: indicadoDeLosDias({ fechas: desde <= hastaHoy ? fechasDelRango(desde, hastaHoy) : [], versiones: versionesConPlan, registros: efectivos, metrica: c.metrica }).map(indicadoDelDiaApi),
        meals: indicadoDeLasComidas({ registros: efectivos, instantaneas: datos.instantaneas, metrica: c.metrica }).map(indicadoDeLaComidaApi),
      },
    },
    coverage: coberturaNutricional(dias, desde, hasta, { comidasDelPlan, hoy: datos.hoy }),
    planVersions: vigenciasEnElPeriodo(datos.versiones, 'NUTRITION', desde, hasta),
    ...(porComida
      ? {
          recordedByMeal: {
            meals: porComida.comidas.map((x) => ({
              meal: x.comida,
              recorded: { value: x.registrado, days: x.diasRegistrados, daysWithoutValue: x.diasSinValor },
              planned: { value: x.indicado, days: x.diasIndicados },
            })),
            outsideMeals: porComida.fueraDeLasComidas,
          },
        }
      : {}),
  };
}

// ─── TRAINING_PROGRESSION_BY_EXERCISE ───────────────────────────────────────────────────────────

/** DL-122: los objetivos por serie de cada versión que aparece en las sesiones, desde su instantánea. */
export async function objetivosDeLasVersiones(tx: Tx, ejecuciones: readonly EjecucionDeEntrenamiento[]): Promise<Map<string, ObjetivosDeLaVersion>> {
  const ids = [...new Set(ejecuciones.map((x) => x.planId))];
  if (ids.length === 0) return new Map();
  const versiones = await tx.versionDePlanDeEntrenamiento.findMany({ where: { id: { in: ids } }, select: { id: true, instantanea: { select: { contenido: true } } } });
  return new Map(
    versiones.flatMap((v) => {
      const instantanea = v.instantanea?.contenido as unknown as InstantaneaDeEntrenamiento | undefined;
      // Una versión sin instantánea legible queda sin objetivos por serie: se compara con la prescripción, como en el website.
      return instantanea?.contenido ? [[v.id, objetivosDeLaVersionDelPlan(instantanea.contenido)] as const] : [];
    }),
  );
}

/** ED-74: las bases de las prescripciones de cada versión que ejecutan las sesiones, desde su instantánea. */
export async function basesDeLasVersiones(tx: Tx, ejecuciones: readonly EjecucionDeEntrenamiento[]): Promise<Map<string, BasesDeLaVersion>> {
  const ids = [...new Set(ejecuciones.map((x) => x.planId))];
  if (ids.length === 0) return new Map();
  const versiones = await tx.versionDePlanDeEntrenamiento.findMany({ where: { id: { in: ids } }, select: { id: true, instantanea: { select: { contenido: true } } } });
  return new Map(
    versiones.flatMap((v) => {
      const instantanea = v.instantanea?.contenido as unknown as InstantaneaDeEntrenamiento | undefined;
      return instantanea?.contenido ? [[v.id, basesDelPlan(instantanea.contenido)] as const] : [];
    }),
  );
}

/**
 * DL-217: las instantáneas de las versiones activadas que tocan el período, por versión (una sola consulta). Una versión
 * sin instantánea legible queda en `null`: no aporta fechas previstas ni series indicadas.
 */
export async function instantaneasDeEntrenamiento(tx: Tx, versiones: readonly VersionActivada[]): Promise<Map<string, InstantaneaDeEntrenamiento | null>> {
  const ids = versiones.map((v) => v.id);
  if (ids.length === 0) return new Map();
  const filas = await tx.versionDePlanDeEntrenamiento.findMany({ where: { id: { in: ids } }, select: { id: true, instantanea: { select: { contenido: true } } } });
  return new Map(
    filas.map((v) => {
      const i = v.instantanea?.contenido as unknown as InstantaneaDeEntrenamiento | undefined;
      return [v.id, i?.contenido ? i : null] as const;
    }),
  );
}

export function proyeccionDeEntrenamiento(
  c: Extract<ConsultaDeProyeccion, { clave: 'TRAINING_PROGRESSION_BY_EXERCISE' }>,
  datos: { readonly ejecuciones: readonly EjecucionDeEntrenamiento[]; readonly versiones: readonly VersionActivada[]; readonly objetivosPorVersion: ReadonlyMap<string, ObjetivosDeLaVersion> },
): ResultadoDeProyeccionDeEntrenamiento {
  const { desde, hasta } = c.periodo;
  const ejercicios = ejerciciosDelPeriodo(datos.ejecuciones);
  let progression: ResultadoDeProyeccionDeEntrenamiento['progression'] = null;
  if (c.exerciseKey) {
    const ejercicio = ejercicios.find((e) => e.exerciseKey === c.exerciseKey);
    // Sin unidad pedida, la primera registrada del ejercicio; kg si no registró cargas. kg y lb nunca se mezclan.
    const unidad = c.unidad ?? ejercicio?.loadUnits[0] ?? 'kg';
    const definicion = definicionPorParametro('ENTRENAMIENTO', c.metrica);
    progression = {
      exerciseKey: c.exerciseKey,
      metric: c.metrica,
      setIndex: c.serie,
      unit: c.metrica === 'LOAD' ? unidad : null,
      series: serieDeEntrenamiento(datos.ejecuciones, definicion, {
        exerciseKey: c.exerciseKey,
        metrica: c.metrica,
        serie: c.serie,
        unidad,
        grano: c.grano,
        desde,
        hasta,
        objetivosPorVersion: datos.objetivosPorVersion,
      }),
    };
  }
  return { kind: 'TRAINING_PROGRESSION_BY_EXERCISE', exercises: ejercicios, progression, planVersions: vigenciasEnElPeriodo(datos.versiones, 'TRAINING', desde, hasta) };
}

// ─── ANTHROPOMETRY_LONGITUDINAL ─────────────────────────────────────────────────────────────────

export function proyeccionAntropometrica(
  c: Extract<ConsultaDeProyeccion, { clave: 'ANTHROPOMETRY_LONGITUDINAL' }>,
  leido: FilasDeEvolucion,
): { readonly resultado: ResultadoDeProyeccionAntropometrica; readonly otrasFuentes: boolean } {
  const { desde, hasta } = c.periodo;
  // Todas las tomas: dos el mismo día son dos puntos (encargo §12), a diferencia del punto por día de ANT-06.
  const { metrics, partialView } = seriesDeEvolucion(leido, desde, hasta, null, { maximoDeDias: DIAS_MAXIMOS_DEL_ANALISIS, todasLasTomas: true });
  const porCodigo = new Map(metrics.map((m) => [m.metricCode, m]));
  const available = metrics
    .filter((m) => m.series.length > 0)
    .map((m) => ({
      metricCode: m.metricCode,
      name: nombreDeMetrica(m.metricCode),
      observations: m.series.length,
      units: [...new Set(m.series.map((p) => p.unit))],
      comparabilityGroups: new Set(m.series.map((p) => p.comparabilityGroup)).size,
    }));
  // Una medida pedida sin tomas en el período no arma una serie: su unidad sale de los datos, y sin datos no hay unidad
  // que decir (una serie sin unidad no cumple el contrato, y quien la leía la tomaba por una falla). Que no hay nada lo
  // dicen `available`, que no la lista, y el `dataState` de la respuesta.
  const series = (c.metricas ?? []).flatMap((codigo) => {
    const serie = porCodigo.get(codigo);
    const unidad = serie?.series[0]?.unit;
    return serie && unidad ? [serieAntropometrica(serie, definicionAntropometrica(codigo, unidad), ZONA)] : [];
  });
  return {
    resultado: { kind: 'ANTHROPOMETRY_LONGITUDINAL', available, series, honesty: { interpolated: false, imputed: false, carriedForward: false } },
    // Hay tomas de otro profesional en el período: existen y no se muestran (09v11:786-796).
    otrasFuentes: partialView,
  };
}
