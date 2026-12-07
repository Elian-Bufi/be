/**
 * Un gráfico guardado como referencia, nunca como datos: la métrica elegida (`ReferenciaDeMetricaSchema`, API-VAN), el
 * ejercicio de un gráfico (`EjercicioDelGraficoSchema`) y el gráfico de un enfoque (`GraficoDelEnfoqueSchema`, GR-27): uno
 * sugerido del registro, con su ejercicio o su medida, o uno armado con «Armá tu gráfico» (GR-26).
 *
 * Viven acá, solos, porque los usan dos familias que no se pueden importar entre sí: los enfoques y el análisis
 * (`contratos-enfoques.ts`, `contratos-analisis.ts`) y, desde el pedido del 2026-12-04, los gráficos que se adjuntan a una
 * revisión (`graficos-de-la-revision.ts`), que importan los contratos de Nutrición y de Entrenamiento. `contratos-analisis.ts`
 * importa esos contratos: si la revisión lo importara, el ciclo dejaría un esquema sin definir al cargar el módulo. Los
 * archivos de antes los vuelven a exportar con el mismo nombre: nada cambia para quien los usa.
 */
import { z } from 'zod';
import { IdDeGraficoSchema } from './graficos-sugeridos';
import { MAXIMO_DE_METRICAS } from './metricas-del-analisis';

export const LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO = 60;

/**
 * Una métrica elegida: identificadores opacos y parámetros de la proyección. Ningún dato de salud. DL-209 suma el prefijo
 * `registro-diario.` (pasos, peso declarado y sueño): una vista o un enfoque los guardan como a los demás.
 */
export const ReferenciaDeMetricaSchema = z.strictObject({
  metricId: z.string().regex(/^(nutricion|entrenamiento|antropometria|registro-diario)\.[a-z0-9-]+$/),
  exerciseKey: z
    .string()
    .regex(/^[ev]:[0-9a-fA-F-]{36}$/)
    .nullable(),
  setIndex: z.number().int().min(1).max(30).nullable(),
  unit: z.enum(['kg', 'lb']).nullable(),
});
export type ReferenciaDeMetrica = z.infer<typeof ReferenciaDeMetricaSchema>;

/** El ejercicio de un gráfico guardado: uno del catálogo (`e:` o `v:`, como en «Analizar»), o «el más registrado» del período. */
export const EjercicioDelGraficoSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('FIXED'),
    exerciseKey: z.string().regex(/^[ev]:[0-9a-fA-F-]{36}$/),
    unit: z.enum(['kg', 'lb']).nullable(),
    setIndex: z.number().int().min(1).max(30).nullable(),
  }),
  z.strictObject({ kind: z.literal('MOST_RECORDED'), rank: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
]);
export type EjercicioDelGrafico = z.infer<typeof EjercicioDelGraficoSchema>;

/**
 * Un gráfico del enfoque: un sugerido (`graficos-sugeridos.ts`), con su ejercicio o su medida cuando los pide, o uno armado
 * con «Armá tu gráfico» (GR-26): un título, de una a cuatro series del catálogo y el modo. La API guarda el modo pedido; si
 * con una persona sus series no se pueden superponer, el website lo dibuja alineado (`composicionPermitida`).
 */
export const GraficoDelEnfoqueSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('SUGGESTED'),
    chartId: IdDeGraficoSchema,
    exercise: EjercicioDelGraficoSchema.nullable(),
    bodyMetric: z
      .string()
      .max(80)
      .regex(/^antropometria\.[a-z0-9-]+$/)
      .nullable(),
  }),
  z.strictObject({
    kind: z.literal('CUSTOM'),
    title: z.string().trim().min(1).max(LARGO_MAXIMO_DEL_TITULO_DE_UN_GRAFICO),
    series: z.array(ReferenciaDeMetricaSchema).min(1).max(MAXIMO_DE_METRICAS),
    mode: z.enum(['PANELS', 'OVERLAY']),
  }),
]);
export type GraficoDelEnfoque = z.infer<typeof GraficoDelEnfoqueSchema>;
