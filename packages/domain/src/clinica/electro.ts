/**
 * El electrocardiograma, por las medidas que trae su informe.
 *
 * - **BE no lee un electrocardiograma.** Lo lee quien lo firma. Acá se ordenan sus medidas y se dibuja un latido con ellas, para explicarlo.
 * - **El dibujo no es el trazado de la persona.** Lo que dura cada parte sale del informe; las alturas son siempre las mismas.
 * - Donde las fuentes no coinciden hay una franja del medio (`segun-la-fuente`): no se elige una por nadie.
 */
import { fueraDeLoQueEntra, primerMotivo, sinCuenta, type Cuenta } from './comun';

export interface MedidasDelElectro {
  readonly latidos: number;
  /** En milisegundos, los tres. */
  readonly pr: number;
  readonly qrs: number;
  readonly qt: number;
}
export type LugarEnElElectro = 'dentro' | 'segun-la-fuente' | 'por-debajo' | 'por-encima';

export type ParteDelLatido = 'p' | 'pausa' | 'qrs' | 'meseta' | 't' | 'descanso';
export interface Tramo {
  readonly parte: ParteDelLatido;
  readonly desde: number;
  readonly hasta: number;
}
export interface Electro {
  /** Lo que dura un latido, de un comienzo al que sigue. */
  readonly duraUnLatido: number;
  readonly lugares: { readonly latidos: LugarEnElElectro; readonly pr: LugarEnElElectro; readonly qrs: LugarEnElElectro };
  /** El latido entero, en orden y sin huecos. */
  readonly tramos: readonly Tramo[];
}

const entre = (n: number, seguro: readonly [number, number], alguna: readonly [number, number]): LugarEnElElectro => (n < alguna[0] ? 'por-debajo' : n > alguna[1] ? 'por-encima' : n < seguro[0] || n > seguro[1] ? 'segun-la-fuente' : 'dentro');

export function electro(m: MedidasDelElectro): Cuenta<Electro> {
  const mal = primerMotivo(fueraDeLoQueEntra('Los latidos', m.latidos, 30, 200), fueraDeLoQueEntra('El PR', m.pr, 60, 400), fueraDeLoQueEntra('El QRS', m.qrs, 40, 250), fueraDeLoQueEntra('El QT', m.qt, 200, 800));
  if (mal) return sinCuenta(mal);
  const duraUnLatido = 60_000 / m.latidos;
  const finDeLaT = m.pr + m.qt;
  if (m.qrs + 80 >= m.qt || finDeLaT > duraUnLatido) return sinCuenta('Esas medidas no entran en un mismo latido. Hay que revisarlas contra el informe.');
  const p = Math.min(110, m.pr * 0.65);
  // La onda de recuperación ocupa la última parte del QT.
  const t = m.pr + m.qrs + (m.qt - m.qrs) * 0.4;
  return {
    ok: true,
    duraUnLatido,
    // PR: de 120 a 200 para Utah, de 100 a 200 para el manual. QRS: hasta 100 los dos; desde 120 ya es ancho. Latidos: 60 a 90 y 60 a 100.
    lugares: { latidos: entre(m.latidos, [60, 90], [60, 100]), pr: entre(m.pr, [120, 200], [100, 200]), qrs: entre(m.qrs, [70, 100], [60, 119]) },
    tramos: [
      { parte: 'p', desde: 0, hasta: p },
      { parte: 'pausa', desde: p, hasta: m.pr },
      { parte: 'qrs', desde: m.pr, hasta: m.pr + m.qrs },
      { parte: 'meseta', desde: m.pr + m.qrs, hasta: t },
      { parte: 't', desde: t, hasta: finDeLaT },
      { parte: 'descanso', desde: finDeLaT, hasta: duraUnLatido },
    ],
    fuentes: ['ecgPartes', 'ecgPr', 'ecgQrs', 'ecgAncho', 'ecgUtah', 'ecgLatidos'],
    noDice: 'No dice si el corazón está sano: un electrocardiograma puede salir dentro de lo habitual y haber algo, o al revés. Lo lee quien lo firma.',
  };
}

/** Una loma que empieza y termina justo donde se le dice. */
const loma = (x: number, desde: number, hasta: number): number => (x <= desde || x >= hasta ? 0 : 0.5 - 0.5 * Math.cos((2 * Math.PI * (x - desde)) / (hasta - desde)));

/** La altura del dibujo en ese milisegundo del latido, con la punta más alta en 1. */
export function alturaDelLatido(tramos: readonly Tramo[], ms: number): number {
  const de = (parte: ParteDelLatido) => tramos.find((t) => t.parte === parte)!;
  const [p, q, t] = [de('p'), de('qrs'), de('t')];
  const enQrs = (a: number, b: number) => loma(ms, q.desde + (q.hasta - q.desde) * a, q.desde + (q.hasta - q.desde) * b);
  return 0.13 * loma(ms, p.desde, p.hasta) - 0.12 * enQrs(0, 0.3) + enQrs(0.18, 0.72) - 0.24 * enQrs(0.62, 1) + 0.28 * loma(ms, t.desde, t.hasta);
}
