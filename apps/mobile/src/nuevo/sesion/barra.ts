/**
 * Lo que lleva la barra: con los kilos de la serie y lo que pesa la barra, qué discos van de cada lado. Es la cuenta que se
 * hace en el gimnasio antes de cada serie. La barra que se cuenta es la de 20 kg, la olímpica, y se cambia en la técnica.
 *
 * Con otros discos se llega al mismo peso: BE muestra una manera, la de menos discos. No registra ni indica nada.
 */
import { numero } from '@be/domain';

/** Los pesos de barra que se ofrecen: la de 20, la de 15 y la de técnica. */
export const BARRAS = [20, 15, 10] as const;
export type PesoDeLaBarra = (typeof BARRAS)[number];
export const BARRA_DE_SIEMPRE: PesoDeLaBarra = 20;

/** Los discos que hay en casi cualquier gimnasio, de mayor a menor, en kilos. */
const DISCOS = [20, 15, 10, 5, 2.5, 1.25] as const;
const KILOS_POR_LIBRA = 0.45359237;

/**
 * Los ejercicios con una barra larga y recta. La barra Z, la hexagonal, la del Smith y la de dominadas pesan otra cosa o no se
 * cargan: ahí no se cuenta nada.
 */
export function llevaDiscos(nombre: string): boolean {
  const n = nombre.toLowerCase();
  if (/barra (z|hexagonal|fija)|smith|dominada|(en|a la) barra$/.test(n)) return false;
  return /con barra\b/.test(n) || /^peso muerto( convencional| sumo)?$/.test(n);
}

export interface LoQueLlevaLaBarra {
  /** De un lado, del más grande al más chico. Vacío: la barra sola. */
  readonly porLado: readonly number[];
  /** Con estos discos se llega justo al peso. Si no, son los que más se acercan sin pasarse, y no se dicen. */
  readonly justo: boolean;
}

/** `null` si el peso es menos que la barra: no es esa la que está usando. */
export function loQueLlevaLaBarra(kilos: number, barra: PesoDeLaBarra): LoQueLlevaLaBarra | null {
  if (!Number.isFinite(kilos) || kilos < barra) return null;
  // En gramos: así 2,5 y 1,25 dan justo.
  let falta = Math.round(((kilos - barra) * 1000) / 2);
  const porLado: number[] = [];
  for (const d of DISCOS) {
    while (falta >= d * 1000 && porLado.length < 9) {
      porLado.push(d);
      falta -= d * 1000;
    }
  }
  return { porLado, justo: falta === 0 };
}

/** «20 + 2,5 por lado · barra de 20 kg», «2 de 20 + 10 por lado · …» o «La barra sola, de 20 kg»; `null` si no da justo. */
export function textoDeLaBarra(kilos: number, barra: PesoDeLaBarra): string | null {
  const l = loQueLlevaLaBarra(kilos, barra);
  if (!l?.justo) return null;
  if (l.porLado.length === 0) return `La barra sola, de ${barra}\u00a0kg`;
  const juntos = [...new Set(l.porLado)].map((d) => {
    const n = l.porLado.filter((x) => x === d).length;
    return n === 1 ? numero(d) : `${numero(n, 0)} de ${numero(d)}`;
  });
  return `${juntos.join(' + ')} por\u00a0lado · barra de ${barra}\u00a0kg`;
}

/** Lo que el cuerpo lleva en las manos: los discos de cada lado, o los kilos de cada mancuerna. Sin nada, el dibujo pone lo suyo. */
export interface LoQueCarga {
  readonly discos?: readonly number[];
  readonly kg?: number;
}

/**
 * Los kilos de la serie, en el dibujo. Una barra sin carga indicada va sola. De las mancuernas se muestra el peso solo si la
 * carga es la de cada una: si es la suma, no se sabe cómo se reparte.
 */
export function loQueCarga({ nombre, valor, unidad, conMancuernas, esLaSuma, barra }: { readonly nombre: string; readonly valor: number | null; readonly unidad: 'kg' | 'lb'; readonly conMancuernas: boolean; readonly esLaSuma: boolean; readonly barra: PesoDeLaBarra }): LoQueCarga | null {
  const kilos = valor === null ? null : unidad === 'lb' ? valor * KILOS_POR_LIBRA : valor;
  if (llevaDiscos(nombre)) return { discos: kilos === null ? [] : (loQueLlevaLaBarra(kilos, barra)?.porLado ?? []) };
  if (conMancuernas && !esLaSuma && kilos !== null && kilos >= 1) return { kg: Math.round(kilos) };
  return null;
}
