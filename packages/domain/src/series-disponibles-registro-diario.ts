/**
 * Las series del registro diario de la persona en el catálogo de los gráficos (DL-209): pasos, peso declarado y horas
 * de sueño, para «Analizar» y «Patrones». No piden un alcance: se ven si la persona le comparte sus hábitos a este
 * profesional (DL-165 D-9) y el PDP deja el vínculo, y eso lo decide API-DIA-03, que trae lo vigente de cada día.
 *
 * Lo que cuidan:
 * - **Declarado por la persona.** Cada punto es `REPORTED` y lo dice; el peso declarado no es el peso de una toma (va en
 *   su propia serie, con el contorno cortado de lo reportado) y los g/kg de Nutrición siguen con la toma.
 * - **Un faltante no es un cero.** Un día sin el dato no es un punto: no se dibuja, y la línea se corta (cada racha de
 *   días seguidos es un tramo). Los huecos quedan en `gaps`, con sus fechas.
 * - **Sin metas ni calificar.** Ninguna serie trae una cifra de referencia ni un «bien» o «mal».
 *
 * Este archivo lo edita solo la rama del registro diario.
 */
import type { PuntoAnalitico, SerieAnalitica } from './contratos-analisis';
import type { DiaDelRegistroParaElProfesional } from './contratos-registro-diario';
import { diaSiguiente, diasEntreFechas } from './fechas-civiles';
import type { DefinicionDeMetrica } from './metricas-del-analisis';
import type { CampoDelRegistroDiario, SerieDisponible } from './series-disponibles';

/** Lo que dice cada punto, en la lectura, la tabla y la exportación. */
export const PROCEDENCIA_DEL_REGISTRO_DIARIO = 'Declarado por la persona';

/** La línea neutra de cuando no se ve: no acusa ni supone, dice de qué depende. */
export const SIN_HABITOS_COMPARTIDOS = 'El registro diario (pasos, peso declarado y sueño) se ve cuando la persona te comparte sus hábitos.';

const LIMITE_DECLARADO = 'Es lo que declaró la persona: BE no lo mide ni lo compara con una cifra de referencia.';
const DE_DONDE = 'Es lo vigente de cada día en su registro diario: si lo corrigió, cuenta la última versión.';

function delRegistro(
  id: string,
  campo: CampoDelRegistroDiario,
  d: Pick<DefinicionDeMetrica, 'nombre' | 'nombreCorto' | 'unidad' | 'decimales' | 'familia' | 'explicacion' | 'comoSeCalcula' | 'ausencias' | 'limites'>,
  marca: SerieDisponible['marca'],
): SerieDisponible {
  const definicion: DefinicionDeMetrica = {
    id,
    area: 'REGISTRO_DIARIO',
    ...d,
    escala: 'RATIO',
    clase: 'DISPONIBLE',
    implementada: true,
    proyeccion: null,
    parametro: campo,
    requiereEjercicio: false,
    requiereSerie: false,
    granos: [{ grano: 'DAY', agregacion: 'NONE' }],
    granoPorDefecto: 'DAY',
    cambioRelativo: true,
    resumenDePeriodo: 'MEDIA_DE_DIAS_CON_DATOS',
  };
  return {
    id,
    definicion,
    ejeX: 'FECHA',
    granos: ['DAY'],
    unirPuntos: true,
    fuente: { tipo: 'REGISTRO_DIARIO', operacion: 'API-DIA-03', campo, diasPorLectura: 366 },
    acceso: { alcances: [], caso: 'HABITOS_COMPARTIDOS', soloProfesional: false },
    metodo: null,
    marca,
    requiere: { ejercicio: false, serie: false, listaV1: false },
    rangoMinimoDelEje: null,
    estado: 'OFRECIDA',
    graficos: [],
  };
}

export const SERIES_DEL_REGISTRO_DIARIO: readonly SerieDisponible[] = [
  delRegistro(
    'registro-diario.pasos',
    'steps',
    {
      nombre: 'Pasos del día',
      nombreCorto: 'Pasos',
      unidad: 'pasos',
      decimales: 0,
      familia: null,
      explicacion: 'Los pasos que la persona cargó para cada día en la app. Declarado por la persona.',
      comoSeCalcula: `${DE_DONDE} BE no cuenta pasos: los escribe la persona.`,
      ausencias: 'Un día sin pasos cargados no es un punto en cero: no se dibuja, y la línea se corta.',
      limites: [LIMITE_DECLARADO, 'Los de hoy pueden estar a medio cargar: el día en curso queda fuera de la media.'],
    },
    'REGISTRADO',
  ),
  delRegistro(
    'registro-diario.peso-declarado',
    'weightKg',
    {
      nombre: 'Peso declarado',
      nombreCorto: 'Peso declarado',
      unidad: 'kg',
      decimales: 2,
      // La misma familia que el peso de la toma en kg: superpuestas, comparten el eje y la escala, y cada una con su marca.
      familia: 'masa-kg',
      explicacion: 'El peso que la persona cargó para cada día, con su balanza. No es el peso de una toma.',
      comoSeCalcula: `${DE_DONDE} Lo escribe la persona, en kg: no lo mide un profesional ni sigue un protocolo.`,
      ausencias: 'Un día sin peso cargado no es un punto: no se dibuja, y la línea se corta.',
      limites: [LIMITE_DECLARADO, 'Otra balanza, otra hora del día o la ropa cambian el número.', 'El peso no distingue grasa de músculo: no es composición corporal.'],
    },
    'MEDIDO_O_CALCULADO',
  ),
  delRegistro(
    'registro-diario.sueno',
    'sleepHours',
    {
      nombre: 'Horas de sueño',
      nombreCorto: 'Sueño',
      unidad: 'h',
      decimales: 2,
      familia: null,
      explicacion: 'Las horas que la persona cargó como dormidas la noche anterior a cada día.',
      comoSeCalcula: `${DE_DONDE} Va en cuartos de hora, y el día es el de la mañana en que terminó la noche.`,
      ausencias: 'Un día sin sueño cargado no es un punto en cero: no se dibuja, y la línea se corta.',
      limites: [LIMITE_DECLARADO, 'Dice cuánto durmió, no cómo.'],
    },
    'REGISTRADO',
  ),
];

/** El día de la respuesta de API-DIA-03 con los tres datos. */
export type DiaDelRegistroLeido = Pick<DiaDelRegistroParaElProfesional, 'date' | CampoDelRegistroDiario>;

/**
 * La serie analítica de un dato del registro diario en el período, desde lo vigente de cada día (API-DIA-03): un punto
 * por día con ese dato, del más viejo al más nuevo. Lo que no está, no se inventa:
 * - un día sin el dato no es un punto, y corta el tramo: dos puntos se unen solo si son de días seguidos;
 * - los días sin el dato van en `gaps`, como rangos;
 * - los pasos de hoy (`hoy`) son un día en curso (`partialBucket`): se ven huecos y quedan fuera de la media. El peso y el
 *   sueño de hoy ya son del día entero.
 */
export function serieDelRegistroDiario(serie: SerieDisponible, dias: readonly DiaDelRegistroLeido[], periodo: { readonly desde: string; readonly hasta: string; readonly hoy?: string }): SerieAnalitica {
  if (serie.fuente.tipo !== 'REGISTRO_DIARIO') throw new Error(`${serie.id} no es del registro diario`);
  const campo = serie.fuente.campo;
  const conDato = [...dias]
    .filter((d) => d.date >= periodo.desde && d.date <= periodo.hasta && typeof d[campo] === 'number' && Number.isFinite(d[campo]))
    .sort((a, b) => a.date.localeCompare(b.date));
  const puntos: PuntoAnalitico[] = [];
  const segments: SerieAnalitica['segments'][number][] = [];
  let anterior: string | null = null;
  for (const d of conDato) {
    if (anterior === d.date) continue;
    if (anterior === null || diaSiguiente(anterior) !== d.date) {
      segments.push({ segment: `t${segments.length + 1}`, label: PROCEDENCIA_DEL_REGISTRO_DIARIO, breakReason: segments.length === 0 ? null : 'Un día sin dato corta la línea.' });
    }
    anterior = d.date;
    puntos.push({
      pointId: `${serie.id}|${d.date}`,
      date: d.date,
      dateEnd: null,
      at: null,
      value: d[campo] as number,
      quality: 'COMPLETE',
      n: 1,
      segment: segments[segments.length - 1]!.segment,
      corrected: false,
      partialBucket: campo === 'steps' && periodo.hoy !== undefined && d.date === periodo.hoy,
      dataClass: 'REPORTED',
      method: null,
      planVersionIds: [],
      coverage: null,
      missing: [],
      detail: [{ label: 'Procedencia', value: PROCEDENCIA_DEL_REGISTRO_DIARIO }],
      sources: [],
      sourcesTruncated: false,
    });
  }
  return {
    metricId: serie.id,
    label: serie.definicion.nombre,
    unit: serie.definicion.unidad,
    scale: serie.definicion.escala,
    grain: 'DAY',
    aggregation: 'NONE',
    points: puntos,
    gaps: huecos(puntos.map((p) => p.date), periodo.desde, periodo.hasta),
    segments,
    notes: [...serie.definicion.limites],
  };
}

/** Los rangos del período sin un punto, como rangos («del 3 al 9, 7 días»). */
function huecos(fechas: readonly string[], desde: string, hasta: string): SerieAnalitica['gaps'] {
  if (hasta < desde) return [];
  const gaps: { from: string; to: string; days: number; state: 'NO_DATA' }[] = [];
  let inicio = desde;
  for (const f of [...fechas, diaSiguiente(hasta)]) {
    if (f > inicio) {
      const fin = f === diaSiguiente(hasta) ? hasta : antesDe(f);
      gaps.push({ from: inicio, to: fin, days: diasEntreFechas(inicio, fin) + 1, state: 'NO_DATA' });
    }
    inicio = diaSiguiente(f);
  }
  return gaps;
}

const antesDe = (fecha: string): string => new Date(Date.parse(`${fecha}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
