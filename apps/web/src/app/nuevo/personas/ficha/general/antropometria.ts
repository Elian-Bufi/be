/**
 * Sus tomas, para la banda, para las medidas al costado del cuerpo y para lo que más se movió. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Se compara solo lo comparable:** el mismo protocolo, el mismo método y la misma unidad. Si cambió el método, el cambio se
 *   cuenta desde la primera toma con el de ahora.
 * - **Nada se interpola:** entre dos tomas no se sabe, y no se dice.
 * - **Músculo, grasa y resto son estimaciones,** cada una con su método; el resto es el peso menos las otras dos.
 */
import { cantidad, FAMILIA_DE_METRICA, nombreCortoDeMetrica, nombreDeMetrica, numero, type EvolucionResponse } from '@be/domain';
import { observacionesDeLasTomas, type ObservacionDeLaToma } from '../../../../pro/advisees/graficos/antropometria/tomas';
import type { MuestraDe, Rango } from './mirada';

export interface Toma {
  readonly id: string;
  readonly dia: string;
  readonly en: string;
  /** Por el código de la medida. */
  readonly medidas: ReadonlyMap<string, ObservacionDeLaToma>;
}
/** De la más vieja a la más nueva. Dos del mismo día son dos. */
export function tomasDe(respuestas: readonly EvolucionResponse['data'][]): Toma[] {
  const porToma = new Map<string, { id: string; dia: string; en: string; medidas: Map<string, ObservacionDeLaToma> }>();
  for (const o of observacionesDeLasTomas(respuestas)) {
    const t = porToma.get(o.evaluacionId) ?? { id: o.evaluacionId, dia: o.fecha, en: o.en, medidas: new Map() };
    t.medidas.set(o.metrica, o);
    porToma.set(o.evaluacionId, t);
  }
  return [...porToma.values()].sort((a, b) => a.en.localeCompare(b.en));
}
/** La última hasta ese día. */
export const ultimaHasta = (tomas: readonly Toma[], dia: string): Toma | null => tomas.filter((t) => t.dia <= dia).at(-1) ?? null;

// ─── El peso, en partes ───────────────────────────────────────────────────────────────────────

/** Con qué métodos se separa el peso: los del mismo autor van juntos. */
const MANERAS = [
  { grasa: 'masa-grasa-durnin-womersley', musculo: ['masa-muscular-esqueletica-lee', 'masa-muscular-esqueletica-lee-peso', 'masa-muscular-cuatro-componentes'] },
  { grasa: 'masa-grasa-faulkner', musculo: ['masa-muscular-cuatro-componentes', 'masa-muscular-esqueletica-lee', 'masa-muscular-esqueletica-lee-peso'] },
  { grasa: 'masa-adiposa-kerr', musculo: ['masa-muscular-kerr'] },
] as const;
export interface Composicion {
  readonly toma: Toma;
  readonly peso: number;
  readonly grasa: number;
  /** `null`: esa toma no la tiene. El resto, entonces, es el resto y el músculo sin separar. */
  readonly musculo: number | null;
  readonly resto: number;
}
export interface PesoEnPartes {
  readonly tomas: readonly Composicion[];
  /** Con qué se estimó cada una, para decirlo. */
  readonly grasa: string;
  readonly musculo: string | null;
}
/** El método que tienen más tomas; entre iguales, el primero de la lista. Uno solo para todas: con dos, la forma mentiría un cambio. */
export function pesoEnPartes(tomas: readonly Toma[]): PesoEnPartes | null {
  const cuantas = (codigo: string): number => tomas.filter((t) => t.medidas.has('peso') && t.medidas.has(codigo)).length;
  const manera = [...MANERAS].sort((a, b) => cuantas(b.grasa) - cuantas(a.grasa))[0];
  if (!manera || cuantas(manera.grasa) === 0) return null;
  const musculo = [...manera.musculo].sort((a, b) => cuantas(b) - cuantas(a))[0];
  const conMusculo = cuantas(musculo) > 0;
  return {
    grasa: manera.grasa,
    musculo: conMusculo ? musculo : null,
    tomas: tomas.flatMap((toma): Composicion[] => {
      const [peso, grasa, m] = ['peso', manera.grasa, musculo].map((c) => toma.medidas.get(c));
      if (!peso || !grasa || peso.unidad !== 'kg' || grasa.unidad !== 'kg') return [];
      const suMusculo = m && m.unidad === 'kg' ? m.valor : null;
      return [{ toma, peso: peso.valor, grasa: grasa.valor, musculo: suMusculo, resto: peso.valor - grasa.valor - (suMusculo ?? 0) }];
    }),
  };
}

// ─── Una medida ───────────────────────────────────────────────────────────────────────────────

export interface Cambio {
  readonly desde: ObservacionDeLaToma;
  readonly hasta: ObservacionDeLaToma;
  readonly cambio: number;
}
/** De la primera toma comparable con la última, en esas fechas. `null`: hay una sola, o ninguna. */
export function cambioDe(tomas: readonly Toma[], medida: string): Cambio | null {
  const suyas = tomas.flatMap((t) => t.medidas.get(medida) ?? []);
  const hasta = suyas.at(-1);
  const desde = hasta && suyas.find((o) => o.comparable === hasta.comparable);
  return !hasta || !desde || desde === hasta ? null : { desde, hasta, cambio: Number((hasta.valor - desde.valor).toFixed(3)) };
}
/** «−1,8», «+0,4», «igual». */
export const cambioEnPalabras = (cambio: number, unidad = ''): string => {
  const redondo = Number(cambio.toFixed(1));
  return redondo === 0 ? 'igual' : `${redondo > 0 ? '+' : '−'}${unidad ? cantidad(Math.abs(redondo), unidad, 1) : numero(Math.abs(redondo), 1)}`;
};

export interface MedidaDeLaLista {
  readonly codigo: string;
  readonly nombre: string;
  readonly grupo: string;
  readonly tomas: number;
}
const FAMILIAS: Readonly<Record<string, string>> = { MASA_Y_ESTATURA: 'Peso y estatura', PERIMETROS: 'Perímetros', PLIEGUES: 'Pliegues', DIAMETROS: 'Diámetros' };
const ORDEN_DE_LAS_FAMILIAS = ['Peso y estatura', 'Perímetros', 'Pliegues', 'Diámetros', 'Calculadas'];
/** La edad se guarda con cada toma, y no es algo que se siga. */
const NO_SE_SIGUEN: ReadonlySet<string> = new Set(['edad']);
/** Todas las que tiene, por familia. Lo que BE calcula con ellas, al final. */
export function medidasDe(tomas: readonly Toma[]): MedidaDeLaLista[] {
  const cuantas = new Map<string, number>();
  for (const t of tomas) for (const codigo of t.medidas.keys()) cuantas.set(codigo, (cuantas.get(codigo) ?? 0) + 1);
  return [...cuantas]
    .filter(([codigo]) => !NO_SE_SIGUEN.has(codigo))
    .map(([codigo, n]) => ({ codigo, nombre: nombreDeMetrica(codigo), grupo: FAMILIAS[FAMILIA_DE_METRICA[codigo] ?? ''] ?? 'Calculadas', tomas: n }))
    .sort((a, b) => ORDEN_DE_LAS_FAMILIAS.indexOf(a.grupo) - ORDEN_DE_LAS_FAMILIAS.indexOf(b.grupo) || a.nombre.localeCompare(b.nombre, 'es'));
}
/** «Cintura», donde ya se dijo que es un perímetro. */
export const nombreCorto = (codigo: string): string => nombreCortoDeMetrica(codigo);

/** La suma de pliegues que tiene más tomas. */
export function sumaDePliegues(tomas: readonly Toma[]): string | null {
  const n = (c: string): number => tomas.filter((t) => t.medidas.has(c)).length;
  const cual = ['suma-6-pliegues-isak', 'suma-8-pliegues-isak', 'suma-7-pliegues-jackson-pollock'].sort((a, b) => n(b) - n(a))[0];
  return n(cual) > 0 ? cual : null;
}

export const NOMBRE_DE_LA_PARTE_DEL_PESO = { grasa: 'Grasa', musculo: 'Músculo' } as const;
/** El código de la medida que muestra una banda; `null`, el peso en partes. Una que no tiene se cambia por lo que haya. */
export function queMedida(m: MuestraDe<'antropometria'>, tomas: readonly Toma[], partes: PesoEnPartes | null, pliegues: string | null): string | null {
  const lista = medidasDe(tomas);
  const pedida = m.que === 'medida' ? m.medida : m.que === 'pliegues' ? pliegues : null;
  if (pedida && lista.some((x) => x.codigo === pedida)) return pedida;
  // Sin con qué separar el peso, el peso; sin peso, la primera que haya.
  return partes ? null : ((lista.find((x) => x.codigo === 'peso') ?? lista[0])?.codigo ?? 'peso');
}

// ─── Al costado del cuerpo ────────────────────────────────────────────────────────────────────

export interface MedidaDelCuerpo {
  readonly codigo: string;
  readonly nombre: string;
  readonly valor: ObservacionDeLaToma;
  /** Desde la primera comparable de esas fechas hasta esa toma. */
  readonly cambio: Cambio | null;
  /** Dónde está en el maniquí de frente, en tantos por ciento. */
  readonly en: readonly [number, number];
}
/** De arriba abajo. De un mismo lugar va la primera que tenga. */
const DEL_CUERPO: readonly { readonly nombre: string; readonly codigos: readonly string[]; readonly en: readonly [number, number] }[] = [
  { nombre: 'Brazo', codigos: ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado'], en: [15, 23] },
  { nombre: 'Cintura', codigos: ['perimetro-cintura', 'perimetro-abdomen'], en: [33, 37] },
  { nombre: 'Cadera', codigos: ['perimetro-cadera'], en: [31, 45] },
  { nombre: 'Muslo', codigos: ['perimetro-muslo', 'perimetro-muslo-gluteo'], en: [30, 57] },
  { nombre: 'Pantorrilla', codigos: ['perimetro-pantorrilla'], en: [32, 76] },
];
/** Las de la última toma hasta ese día, aunque sea de antes de esas fechas. Una que esa toma no midió no se trae de otra. */
export function medidasDelCuerpo(tomas: readonly Toma[], dia: string, desde: string): MedidaDelCuerpo[] {
  const hasta = tomas.filter((t) => t.dia <= dia);
  const enEsasFechas = hasta.filter((t) => t.dia >= desde);
  const ultima = hasta.at(-1);
  if (!ultima) return [];
  return DEL_CUERPO.flatMap(({ nombre, codigos, en }) => {
    const codigo = codigos.find((c) => ultima.medidas.has(c));
    return codigo ? [{ codigo, nombre, valor: ultima.medidas.get(codigo)!, cambio: cambioDe(enEsasFechas, codigo), en }] : [];
  });
}

// ─── Lo que más se movió ──────────────────────────────────────────────────────────────────────

export interface LoQueSeMovio extends Cambio {
  readonly codigo: string;
  readonly nombre: string;
  /** Cuánto cambió, de cada cien de lo que era. */
  readonly relativo: number;
}
/** Una o dos sumas y los índices dicen lo mismo que sus partes: van las medidas de la persona y sus tres masas. */
const SE_COMPARAN = (codigo: string): boolean => ['PERIMETROS', 'PLIEGUES'].includes(FAMILIA_DE_METRICA[codigo] ?? '') || codigo === 'peso';
/** De la primera toma a la última de esas fechas, lo que más cambió en proporción. */
export function loQueMasSeMovio(tomas: readonly Toma[], rango: Rango, cuantas: number): LoQueSeMovio[] {
  const suyas = tomas.filter((t) => t.dia >= rango.desde && t.dia <= rango.hasta);
  return medidasDe(suyas)
    .filter((m) => SE_COMPARAN(m.codigo))
    .flatMap((m) => {
      const c = cambioDe(suyas, m.codigo);
      return c && c.desde.valor > 0 && Number(c.cambio.toFixed(1)) !== 0 ? [{ ...c, codigo: m.codigo, nombre: m.nombre, relativo: (c.cambio / c.desde.valor) * 100 }] : [];
    })
    .sort((a, b) => Math.abs(b.relativo) - Math.abs(a.relativo))
    .slice(0, cuantas);
}
