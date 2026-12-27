/**
 * El informe de una revisión como se lee en la web: cada hallazgo con lo que se vio, listo para dibujar (API-INF-06).
 * - **Un gráfico es el que quedó guardado al registrar.** Si después se corrigió un registro, acá sigue lo de ese día: es lo que se le
 *   mostró a la persona. Uno sin guardar (un informe de antes) no se inventa: se dice, y se ve en la presentación con lo de hoy.
 * - **Lo que hoy no se puede ver, no se dibuja:** manda el permiso de hoy, aunque el dibujo esté guardado.
 * - **Las mismas reglas que la presentación y el PDF** (`pro/advisees/informe/*-reglas.ts`): dónde cae cada punto, qué es un día sin
 *   registro, cómo se dice un cambio entre dos tomas. Acá solo cambia el tamaño.
 */
import { claveDelGraficoDelInforme, NOMBRE_DE_LA_POSE, type GraficoDeLaInstantanea, type HallazgoLeido, type InformeParaLasSalidas } from '@be/domain';
import { graficoDeLaInstantanea, type Medidas, type SenalSobreLaInstantanea } from '../../../../pro/advisees/informe/instantanea-reglas';
import { medidasEnLaSalida, type MedidaEnLaSalida } from '../../../../pro/advisees/informe/medidas-de-la-figura-reglas';
import { textoDeLaSenal } from '../../../../pro/advisees/informe/salidas-reglas';
import { nombreDelGrafico } from './mesa/bandas';

/** Una señal con su letra: un tramo de días o un día, sobre el dibujo. */
export type SenalConLetra = SenalSobreLaInstantanea & { readonly letra: string };

/** `no-se-ve`: con el acceso de hoy no se muestra. `sin-guardar`: el informe no guardó su dibujo. */
export type GraficoDelHallazgo = { readonly clave: string; readonly titulo: string } & ({ readonly como: 'guardado'; readonly guardado: GraficoDeLaInstantanea } | { readonly como: 'sin-guardar' | 'no-se-ve'; readonly guardado: null });
export interface FotoDelHallazgo {
  readonly chequeoId: string;
  readonly dia: string | null;
  readonly como: 'se-ve' | 'retirada' | 'no-se-ve';
}
export type LoQueSeVio =
  | { readonly tipo: 'graficos'; readonly graficos: readonly GraficoDelHallazgo[] }
  | { readonly tipo: 'tomas'; readonly seVe: boolean; readonly antes: string | null; readonly ahora: string | null; readonly filas: readonly MedidaEnLaSalida[] }
  | { readonly tipo: 'fotos'; readonly pose: keyof typeof NOMBRE_DE_LA_POSE; readonly como: 'lado' | 'cortina'; readonly lados: readonly [FotoDelHallazgo, FotoDelHallazgo] };

export interface HallazgoDelInforme {
  readonly numero: number;
  readonly titulo: string;
  readonly parrafos: readonly string[];
  /** Cada señal con lo que dice: «A · Del 1 al 4 de diciembre». */
  readonly senales: readonly { readonly letra: string; readonly texto: string }[];
  /** Las que caen sobre el dibujo: las de una sesión o una toma van solo en el texto. */
  readonly sobreElDibujo: readonly SenalConLetra[];
  readonly vio: LoQueSeVio;
}

export interface InformeLeido {
  readonly hallazgos: readonly HallazgoDelInforme[];
  /** El día de los datos guardados. `null`: no guardó ningún dibujo. */
  readonly datosAl: string | null;
  /** El período de la revisión: se resalta en un gráfico que muestra también semanas de antes. */
  readonly periodo: { readonly start: string; readonly end: string };
  readonly version: number;
  /** Por qué se corrigió, si esta no es la primera. */
  readonly motivo: string | null;
}

const sobreElDibujo = (h: HallazgoLeido): SenalConLetra[] =>
  h.signals.flatMap((s): SenalConLetra[] => {
    if (s.kind === 'RANGE') return [{ letra: s.letter, tipo: 'TRAMO', desde: s.start, hasta: s.end }];
    return s.at.kind === 'DAY' ? [{ letra: s.letter, tipo: 'PUNTO', desde: s.at.date, hasta: s.at.date }] : [];
  });

function loQueSeVio(h: HallazgoLeido, informe: Pick<InformeParaLasSalidas, 'chartData'>): LoQueSeVio {
  const e = h.evidence;
  if (e.kind === 'CHARTS') {
    return {
      tipo: 'graficos',
      graficos: e.charts.map((g): GraficoDelHallazgo => {
        const clave = claveDelGraficoDelInforme(g.graph);
        const guardado = g.availability === 'AVAILABLE' ? graficoDeLaInstantanea(informe.chartData, clave) : null;
        if (guardado) return { clave, titulo: guardado.title || nombreDelGrafico(g.graph), como: 'guardado', guardado };
        return { clave, titulo: nombreDelGrafico(g.graph), como: g.availability === 'AVAILABLE' ? 'sin-guardar' : 'no-se-ve', guardado: null };
      }),
    };
  }
  if (e.kind === 'FIGURE') {
    const seVe = e.currentTake.availability === 'AVAILABLE' && e.comparedTake.availability === 'AVAILABLE';
    return { tipo: 'tomas', seVe, antes: e.comparedTake.date, ahora: e.currentTake.date, filas: seVe ? medidasEnLaSalida(e, h.signals) : [] };
  }
  const lado = (f: typeof e.checkA): FotoDelHallazgo => ({ chequeoId: f.checkId, dia: f.date, como: f.state === 'AVAILABLE' ? 'se-ve' : f.state === 'WITHDRAWN' ? 'retirada' : 'no-se-ve' });
  return { tipo: 'fotos', pose: e.pose, como: e.mode === 'CURTAIN' ? 'cortina' : 'lado', lados: [lado(e.checkA), lado(e.checkB)] };
}

export function elInforme(i: InformeParaLasSalidas): InformeLeido {
  return {
    hallazgos: i.findings.map((h) => ({
      numero: h.number,
      titulo: h.title,
      parrafos: h.explanation.split(/\n+/).map((p) => p.trim()).filter(Boolean),
      senales: h.signals.map((s) => ({ letra: s.letter, texto: textoDeLaSenal(s) })),
      sobreElDibujo: sobreElDibujo(h),
      vio: loQueSeVio(h, i),
    })),
    datosAl: i.chartData?.dataAsOf ?? null,
    periodo: { start: i.period.start, end: i.period.end },
    version: i.version.number,
    motivo: i.version.reason,
  };
}

/** Si algún hallazgo tiene un dibujo guardado: de esos se dice de qué día son los datos. */
export const conDibujosGuardados = (i: InformeLeido): boolean => i.hallazgos.some((h) => h.vio.tipo === 'graficos' && h.vio.graficos.some((g) => g.como === 'guardado'));

/** Lo que se dice en lugar de un gráfico que no se dibuja. */
export const EN_LUGAR_DEL_GRAFICO: Readonly<Record<'no-se-ve' | 'sin-guardar', string>> = {
  'no-se-ve': 'Con tu acceso de hoy no se puede mostrar.',
  'sin-guardar': 'Este informe no guardó su dibujo. Se ve en la presentación y en el PDF, con lo registrado hoy.',
};

// ─── El tamaño del dibujo ─────────────────────────────────────────────────────────────────────

/** Hasta que se mide dónde va: el ancho de adentro del cajón. */
export const ANCHO_SIN_MEDIR = 480;
/** Desde qué ancho el dibujo de la presentación lleva la letra grande. */
export const ANCHO_PARA_LA_LETRA_GRANDE = 620;
const ANCHO_MINIMO = 260;

/**
 * Las medidas del dibujo para el ancho que tiene, en píxeles de verdad: la letra no se achica con la pantalla, lo que cambia es cuánto
 * lugar le queda al trazo. Va de a 20 y para abajo: no se rehace la cuenta con cada píxel, y el dibujo nunca se achica (la letra más chica no baja de lo que se lee).
 */
export function medidasDelDibujo(ancho: number, enGrande = false): Medidas {
  const w = Math.max(ANCHO_MINIMO, Math.floor((ancho > 0 ? ancho : ANCHO_SIN_MEDIR) / 20) * 20);
  return enGrande
    ? { ancho: w, altoDeLosCarriles: 240, altoMinimoDelCarril: 120, margenIzquierdo: 64, margenDerecho: 24, altoDelEje: 52, altoDelRotulo: 30, separacion: 18, altoDeLaTira: 22, letra: 17, letraChica: 15, radio: 5.5, grosor: 2.75 }
    : { ancho: w, altoDeLosCarriles: 150, altoMinimoDelCarril: 92, margenIzquierdo: 46, margenDerecho: 14, altoDelEje: 36, altoDelRotulo: 22, separacion: 14, altoDeLaTira: 16, letra: 12, letraChica: 11, radio: 3.5, grosor: 2 };
}
