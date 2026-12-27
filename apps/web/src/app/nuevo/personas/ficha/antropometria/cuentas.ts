/**
 * Las cuentas que salen de cada toma, sin React ni red (`test/nuevo-antropo-cuentas.test.mjs`). Las ecuaciones son del dominio
 * (`resultados-antropometricos.ts`, con sus fuentes); acá se elige cuál, se aplica a todas las tomas y se dice qué le faltó a cada una.
 * - **Todas las tomas, con la misma ecuación.** Dos ecuaciones dan hasta varios kilos de diferencia sobre la misma toma: comparar una
 *   con la otra sería comparar ecuaciones. Por eso se calcula de nuevo desde lo medido y no se mezcla con lo que se guardó.
 * - **De qué está hecho el peso** es la grasa de una ecuación, el músculo de otra y el resto, por diferencia. Es una estimación.
 * - **Lo que falta no se completa:** sin el pliegue de la pantorrilla no hay músculo, y se dice que es por eso.
 * - **Otro protocolo no se resta:** se dibuja, y lo que cambió se cuenta solo entre dos que se tomaron igual.
 */
import {
  medicionesDelPrograma,
  medicionConArticulo,
  metodosConResultado,
  numeroConPrecision,
  pasosDelResultado,
  PROGRAMAS_DE_RESULTADO,
  programaDeResultado,
  programasDeLasMetricas,
  resultadoDelMetodo,
  textoDelPasoDeLaCadena,
  valoresParaLaCadena,
  type CategoriaDePrograma,
  type ConversionDeDensidad,
  type PasoDeLaCadena,
  type ResultadoDelMetodo,
  type SexoDeLaCadena,
} from '@be/domain';
import { observacionesDeLasTomas } from '../../../../pro/advisees/graficos/antropometria/tomas';
import type { DatosDeLaEvolucion } from '../../../datos/antropometria';
import { lugarDelDia, type Eje, type Toma } from './lectura';

export type Sexo = SexoDeLaCadena;
export type Conversion = ConversionDeDensidad;
export const NOMBRE_DE_LA_CONVERSION: Readonly<Record<Conversion, string>> = { SIRI: 'Siri', BROZEK: 'Brožek' };

/** Lo que se midió en una toma, listo para calcular. */
export interface TomaMedida {
  readonly id: string;
  readonly dia: string;
  /** Solo si ese día hubo otra toma. */
  readonly hora?: string | null;
  readonly en: string;
  readonly valores: Readonly<Record<string, number>>;
  /** Lo que se midió y después se anuló: falta, y no es que no se haya medido. */
  readonly anuladas?: readonly string[];
  /** Con qué protocolo se tomó: dos con distinto no se restan. */
  readonly protocolo: string;
}

/** Las que tienen algo medido, de la más vieja a la más nueva. Lo que ya se calculó no entra: se calcula de nuevo. */
export function lasTomasMedidas(evolucion: readonly DatosDeLaEvolucion[], tomas: readonly Toma[]): TomaMedida[] {
  const deCada = new Map<string, { metric: string; condition: string; effectiveMagnitude: { value: number; unit: string }; protocolo: string }[]>();
  for (const o of observacionesDeLasTomas(evolucion)) {
    if (o.clase === 'DERIVED') continue;
    deCada.set(o.evaluacionId, [...(deCada.get(o.evaluacionId) ?? []), { metric: o.metrica, condition: 'EFFECTIVE', effectiveMagnitude: { value: o.valor, unit: o.unidad }, protocolo: o.comparable.split('|')[0]! }]);
  }
  return tomas.flatMap((t) => {
    const suyas = deCada.get(t.id);
    if (!suyas) return [];
    const valen = new Set(suyas.map((s) => s.metric));
    return [{ id: t.id, dia: t.dia, hora: t.hora ?? null, en: t.en, valores: valoresParaLaCadena(suyas).valores, anuladas: [...t.metricas].filter((m) => !valen.has(m)), protocolo: suyas[0]!.protocolo }];
  });
}

// ─── Cómo se nombra cada ecuación ─────────────────────────────────────────────────────────────

/** En dos renglones: qué da o de quién es, y con qué. */
const EN_CORTO: Readonly<Record<string, readonly [string, string]>> = {
  'isak-6': ['Seis pliegues', 'ISAK'],
  'isak-8': ['Ocho pliegues', 'ISAK'],
  'durnin-womersley': ['Durnin y Womersley', 'cuatro pliegues'],
  faulkner: ['Faulkner', 'cuatro pliegues, hombres'],
  'jackson-pollock-3': ['Jackson y Pollock', 'tres pliegues'],
  'jackson-pollock-7': ['Jackson y Pollock', 'siete pliegues'],
  'yuhasz-carter': ['Yuhasz-Carter', 'seis pliegues'],
  bai: ['BAI', 'con la cadera y la talla'],
  deurenberg: ['Deurenberg', 'con el índice de masa corporal'],
  rfm: ['RFM', 'con la cintura y la talla'],
  'kerr-5c': ['Kerr', 'cinco componentes'],
  'lee-perimetros': ['Músculo', 'Lee, con perímetros'],
  'lee-peso': ['Músculo', 'Lee, con peso y talla'],
  rocha: ['Hueso', 'Rocha'],
  wurch: ['Residual', 'Würch: órganos y líquidos'],
  somatotipo: ['Somatotipo', 'Heath y Carter'],
  imc: ['Masa corporal', 'peso y talla'],
  'cintura-cadera': ['Cintura y cadera', ''],
  'cintura-talla': ['Cintura y talla', ''],
  conicidad: ['Conicidad', 'Valdez'],
};
export interface NombreCorto {
  readonly nombre: string;
  readonly detalle: string;
}
export function nombreCorto(clave: string): NombreCorto {
  const [nombre, detalle] = EN_CORTO[clave] ?? [programaDeResultado(clave)?.nombre ?? clave, ''];
  return { nombre, detalle };
}
/** «Jackson y Pollock, tres pliegues»: los dos renglones en uno. */
export const enUnRenglon = ({ nombre, detalle }: NombreCorto): string => (detalle ? `${nombre}, ${detalle}` : nombre);

// ─── Las ecuaciones con que se mira ───────────────────────────────────────────────────────────

/** De dónde sale el músculo. `cuatro-componentes`: lo que queda al sacar la grasa, los huesos y los órganos. */
export const MUSCULOS = ['lee-perimetros', 'lee-peso', 'cuatro-componentes'] as const;
export type Musculo = (typeof MUSCULOS)[number];
export const NOMBRE_DEL_MUSCULO: Readonly<Record<Musculo, NombreCorto>> = {
  'lee-perimetros': { nombre: 'Lee', detalle: 'con perímetros y pliegues' },
  'lee-peso': { nombre: 'Lee', detalle: 'con peso y talla' },
  'cuatro-componentes': { nombre: 'Por diferencia', detalle: 'sin la grasa, los huesos ni los órganos' },
};
export interface Ecuaciones {
  readonly grasa: string;
  readonly musculo: Musculo;
  readonly conversion: Conversion;
  readonly sexo: Sexo;
}
/** Las que dan un porcentaje de grasa, en el orden del catálogo: nunca por «mejor». */
export const DE_GRASA: readonly string[] = PROGRAMAS_DE_RESULTADO.filter((p) => p.categoria === 'GRASA').map((p) => p.clave);
const MUSCULO_DE_CUATRO = 'masa-muscular-cuatro-componentes';

const pasoDe = (r: ResultadoDelMetodo | null, clave: string): PasoDeLaCadena | null => (r ? (pasosDelResultado(r).find((p) => p.clave === clave) ?? null) : null);
/** El paso que dice cuánto músculo hay, según de dónde salga. */
function elMusculo(valores: TomaMedida['valores'], { grasa, musculo, sexo, conversion }: Ecuaciones): PasoDeLaCadena | null {
  return musculo === 'cuatro-componentes' ? pasoDe(resultadoDelMetodo(grasa, valores, sexo, conversion), 'masa-muscular') : pasoDe(resultadoDelMetodo(musculo, valores, sexo), 'masa-muscular-esqueletica');
}
export const pasoDelMusculo = (t: TomaMedida, e: Ecuaciones): PasoDeLaCadena | null => elMusculo(t.valores, e);
export const pasoDeLaGrasa = (t: TomaMedida, clave: string, e: Pick<Ecuaciones, 'sexo' | 'conversion'>): PasoDeLaCadena | null => pasoDe(resultadoDelMetodo(clave, t.valores, e.sexo, e.conversion), 'grasa');

/**
 * Con cuáles se empieza, sin elegir. Primero, las que ya se siguen (`guardadas`, las métricas de su historia): así lo de hoy se
 * compara con lo de siempre. Si no hay, la de grasa que más usa de lo que se midió en la última toma que da alguna, y el músculo que esa dé.
 */
export function porOmision(tomas: readonly TomaMedida[], guardadas: readonly string[], sexo: Sexo): Pick<Ecuaciones, 'grasa' | 'musculo'> {
  // Una toma solo de peso no dice con qué se calcula: vale la última que da algo de grasa.
  const conGrasa = [...tomas].reverse().find((t) => metodosConResultado(t.valores, sexo).some((c) => DE_GRASA.includes(c)));
  const ultima = (conGrasa ?? tomas[tomas.length - 1])?.valores ?? {};
  const [seguidas, dan] = [programasDeLasMetricas(guardadas), metodosConResultado(ultima, sexo)];
  const sirve = (c: string): boolean => dan.includes(c) && pasoDe(resultadoDelMetodo(c, ultima, sexo), 'grasa')?.valor != null;
  const usa = (c: string): number => medicionesDelPrograma(c, sexo).filter((m) => Object.hasOwn(ultima, m)).length;
  const deMas = DE_GRASA.filter(sirve).reduce<string | null>((m, c) => (m === null || usa(c) > usa(m) ? c : m), null);
  const grasa = DE_GRASA.find((c) => seguidas.includes(c) && sirve(c)) ?? DE_GRASA.find((c) => seguidas.includes(c)) ?? deMas ?? DE_GRASA[0]!;
  const seguido = MUSCULOS.find((m) => (m === 'cuatro-componentes' ? guardadas.includes(MUSCULO_DE_CUATRO) : seguidas.includes(m)));
  const queDa = (['lee-perimetros', 'cuatro-componentes', 'lee-peso'] as const).find((musculo) => elMusculo(ultima, { grasa, musculo, sexo, conversion: 'SIRI' })?.valor != null);
  return { grasa, musculo: seguido ?? queDa ?? 'lee-perimetros' };
}

/** «Durnin y Womersley (Siri)»: con qué se calculó la grasa. La conversión se dice solo si la ecuación pasa por la densidad. */
export function quienDaLaGrasa({ grasa, conversion }: Pick<Ecuaciones, 'grasa' | 'conversion'>): string {
  return `${nombreCorto(grasa).nombre}${programaDeResultado(grasa)?.conConversion ? ` (${NOMBRE_DE_LA_CONVERSION[conversion]})` : ''}`;
}

// ─── De qué está hecho el peso ────────────────────────────────────────────────────────────────

/** Una parte del peso: cuántos kilos y qué parte del peso de esa toma. */
export interface Cuanto {
  readonly kg: number;
  readonly parte: number;
}
/** Por qué falta una parte: qué medida no se tomó, o por qué la ecuación no la da. */
export interface PorQueNoSale {
  readonly faltan: readonly string[];
  readonly motivo: string | null;
}
export interface Reparto {
  readonly toma: TomaMedida;
  readonly peso: number;
  readonly grasa: Cuanto | null;
  readonly musculo: Cuanto | null;
  /** Lo que no es grasa ni músculo. Sin músculo, todo lo que no es grasa. `null`: ni la grasa se sabe. */
  readonly resto: Cuanto | null;
  readonly sinGrasa: PorQueNoSale | null;
  readonly sinMusculo: PorQueNoSale | null;
}

const unDecimal = (x: number): number => Math.round((x + Number.EPSILON) * 10) / 10;
const porQueNo = (p: PasoDeLaCadena | null): PorQueNoSale => ({ faltan: p?.motivo ? [] : (p?.faltan ?? []), motivo: p?.motivo ?? null });

/** El peso de cada toma, repartido. Las que no tienen peso no van: no hay qué repartir. */
export function losRepartos(tomas: readonly TomaMedida[], e: Ecuaciones): Reparto[] {
  return tomas.flatMap((toma) => {
    const peso = toma.valores.peso;
    if (!peso || peso <= 0) return [];
    const r = resultadoDelMetodo(e.grasa, toma.valores, e.sexo, e.conversion);
    const [suGrasa, suMasa, suMusculo] = [pasoDe(r, 'grasa'), pasoDe(r, 'masa-grasa'), elMusculo(toma.valores, e)];
    const grasa = suGrasa?.valor != null && suMasa?.valor != null ? { kg: suMasa.valor, parte: suGrasa.valor } : null;
    const libre = grasa ? { kg: unDecimal(peso - grasa.kg), parte: unDecimal(100 - grasa.parte) } : null;
    const conMusculo = suMusculo?.valor != null ? { kg: suMusculo.valor, parte: unDecimal((suMusculo.valor / peso) * 100) } : null;
    const queda = libre && conMusculo ? { kg: unDecimal(libre.kg - conMusculo.kg), parte: unDecimal(libre.parte - conMusculo.parte) } : null;
    // Dos ecuaciones que juntas dan más que el peso no reparten nada.
    const cierra = queda !== null && queda.kg > 0;
    return [
      {
        toma,
        peso,
        grasa,
        musculo: cierra ? conMusculo : null,
        resto: cierra ? queda : libre,
        sinGrasa: grasa ? null : porQueNo(suGrasa),
        sinMusculo: cierra ? null : conMusculo && libre ? { faltan: [], motivo: 'Con esas dos ecuaciones, la grasa y el músculo dan más que el peso.' } : porQueNo(suMusculo),
      },
    ];
  });
}

/** «el pliegue de pantorrilla y el perímetro de muslo», sin lo que el catálogo aclara entre paréntesis. */
export function enumerar(medidas: readonly string[]): string {
  const dichas = medidas.map((m) => medicionConArticulo(m).replace(/ \(.+\)$/, ''));
  return dichas.length <= 1 ? (dichas[0] ?? '') : `${dichas.slice(0, -1).join(', ')} y ${dichas[dichas.length - 1]}`;
}
/** «no se midió el peso», «no se midieron el pliegue tricipital y el bicipital», «se anuló el pliegue de pantorrilla»: por qué no hay con qué. */
export function porQueNoEstan(faltan: readonly string[], anuladas: readonly string[] = []): string {
  const [seAnulo, noSeMidio] = [faltan.filter((m) => anuladas.includes(m)), faltan.filter((m) => !anuladas.includes(m))];
  return [noSeMidio.length > 0 ? `no se ${noSeMidio.length === 1 ? 'midió' : 'midieron'} ${enumerar(noSeMidio)}` : null, seAnulo.length > 0 ? `se ${seAnulo.length === 1 ? 'anuló' : 'anularon'} ${enumerar(seAnulo)}` : null].filter(Boolean).join(', y ');
}
/** Lo que le falta a algunas tomas, junto: las que no tienen lo mismo van en un solo renglón. */
export interface LoQueFalta {
  readonly tomas: readonly Pick<TomaMedida, 'dia' | 'hora'>[];
  readonly de: 'grasa' | 'musculo';
  readonly porQue: PorQueNoSale;
  /** De lo que falta, lo que se midió y se anuló. */
  readonly anuladas: readonly string[];
}
export function loQueFaltaEnCada(repartos: readonly Reparto[]): LoQueFalta[] {
  const juntos = new Map<string, LoQueFalta & { tomas: Pick<TomaMedida, 'dia' | 'hora'>[] }>();
  for (const r of repartos) {
    const [de, porQue] = r.sinGrasa ? (['grasa', r.sinGrasa] as const) : (['musculo', r.sinMusculo] as const);
    if (!porQue) continue;
    const anuladas = porQue.faltan.filter((m) => r.toma.anuladas?.includes(m));
    const clave = `${de}|${porQue.faltan.join()}|${anuladas.join()}|${porQue.motivo ?? ''}`;
    const suyo = juntos.get(clave) ?? { tomas: [], de, porQue, anuladas };
    suyo.tomas.push(r.toma);
    juntos.set(clave, suyo);
  }
  return [...juntos.values()];
}

// ─── Dos tomas, y qué cambió ──────────────────────────────────────────────────────────────────

export type ClaveDeLaParte = 'grasa' | 'musculo' | 'resto';
export interface ParteDeDos {
  readonly clave: ClaveDeLaParte;
  readonly nombre: string;
  readonly antes: Cuanto;
  readonly ahora: Cuanto;
  /** Los kilos que cambió. `null`: no se comparan. */
  readonly cambio: number | null;
}
export interface DosTomas {
  readonly partes: readonly ParteDeDos[];
  /** Los kilos que cambió el peso. `null`: se tomaron con otro protocolo y no se restan. */
  readonly peso: number | null;
}
/** Las dos, con las partes que tienen las dos: si a una le falta el músculo, grasa y todo lo demás. `null`: a una le falta la grasa. */
export function entreDos(antes: Reparto, ahora: Reparto): DosTomas | null {
  if (!antes.grasa || !ahora.grasa || !antes.resto || !ahora.resto) return null;
  const igual = antes.toma.protocolo === ahora.toma.protocolo;
  const resta = (a: Cuanto, b: Cuanto): number | null => (igual ? unDecimal(b.kg - a.kg) || 0 : null);
  const una = (clave: ClaveDeLaParte, nombre: string, a: Cuanto, b: Cuanto): ParteDeDos => ({ clave, nombre, antes: a, ahora: b, cambio: resta(a, b) });
  const peso = igual ? unDecimal(ahora.peso - antes.peso) || 0 : null;
  if (antes.musculo && ahora.musculo) return { partes: [una('grasa', 'Grasa', antes.grasa, ahora.grasa), una('musculo', 'Músculo', antes.musculo, ahora.musculo), una('resto', 'Resto', antes.resto, ahora.resto)], peso };
  const libre = (r: Reparto): Cuanto => ({ kg: unDecimal(r.peso - r.grasa!.kg), parte: unDecimal(100 - r.grasa!.parte) });
  return { partes: [una('grasa', 'Grasa', antes.grasa, ahora.grasa), una('resto', 'Todo lo demás', libre(antes), libre(ahora))], peso };
}
/** «−5,9 kg», «+0,9 kg», «igual». */
export const enKilos = (cambio: number): string => (Math.abs(cambio) < 0.05 ? 'igual' : `${cambio > 0 ? '+' : '−'}${numeroConPrecision(Math.abs(cambio), 1)}\u00a0kg`);
/** «18,8 kg», siempre con un decimal, como los da la ecuación. */
export const kilos = (kg: number): string => `${numeroConPrecision(kg, 1)}\u00a0kg`;

// ─── La grasa, según cada ecuación ────────────────────────────────────────────────────────────

export interface PuntoDeGrasa {
  readonly toma: string;
  readonly dia: string;
  readonly hora: string | null;
  readonly valor: number;
}
export interface SegunUna extends NombreCorto {
  readonly clave: string;
  readonly puntos: readonly PuntoDeGrasa[];
  /** Los que se tomaron con el protocolo de la última que la da: entre esos se cuenta cuánto cambió. */
  readonly primera: PuntoDeGrasa;
  readonly ultima: PuntoDeGrasa;
}
/** Las que dan algo con alguna de las tomas, todas en la misma escala. Las demás, con lo que les falta en la última. */
export function segunCadaUna(tomas: readonly TomaMedida[], e: Pick<Ecuaciones, 'sexo' | 'conversion'>): { readonly dan: readonly SegunUna[]; readonly noDan: readonly (NombreCorto & { readonly clave: string; readonly porQue: PorQueNoSale })[] } {
  const ultima = tomas[tomas.length - 1];
  const cada = DE_GRASA.map((clave) => {
    const puntos = tomas.flatMap((t) => {
      const valor = pasoDeLaGrasa(t, clave, e)?.valor;
      return valor == null ? [] : [{ toma: t.id, dia: t.dia, hora: t.hora ?? null, valor, protocolo: t.protocolo }];
    });
    return { clave, ...nombreCorto(clave), puntos };
  });
  return {
    dan: cada.flatMap(({ puntos, ...x }) => {
      const suya = puntos[puntos.length - 1];
      return suya ? [{ ...x, puntos, primera: puntos.find((p) => p.protocolo === suya.protocolo)!, ultima: suya }] : [];
    }),
    noDan: ultima ? cada.filter((x) => x.puntos.length === 0).map(({ clave, nombre, detalle }) => ({ clave, nombre, detalle, porQue: porQueNo(pasoDeLaGrasa(ultima, clave, e)) })) : [],
  };
}
/** Los extremos del eje común, en números redondos. */
export function ejeDeLaGrasa(valores: readonly number[], paso = 4): { readonly abajo: number; readonly arriba: number; readonly marcas: readonly number[] } {
  if (valores.length === 0) return { abajo: 0, arriba: paso, marcas: [0, paso] };
  const abajo = Math.max(0, Math.floor((Math.min(...valores) - 1) / paso) * paso);
  const arriba = Math.max(abajo + paso, Math.ceil((Math.max(...valores) + 1) / paso) * paso);
  return { abajo, arriba, marcas: Array.from({ length: Math.round((arriba - abajo) / paso) + 1 }, (_, i) => abajo + i * paso) };
}

// ─── La forma ─────────────────────────────────────────────────────────────────────────────────

/** El somatotipo de Heath y Carter en una toma, y dónde cae en la somatocarta. */
export interface Forma {
  readonly toma: string;
  readonly dia: string;
  readonly hora: string | null;
  readonly endo: number;
  readonly meso: number;
  readonly ecto: number;
  readonly x: number;
  readonly y: number;
}
export function lasFormas(tomas: readonly TomaMedida[], sexo: Sexo): Forma[] {
  return tomas.flatMap((t) => {
    const r = resultadoDelMetodo('somatotipo', t.valores, sexo);
    const [endo, meso, ecto, x, y] = ['endomorfia', 'mesomorfia', 'ectomorfia', 'coordenada-x', 'coordenada-y'].map((c) => pasoDe(r, c)?.valor ?? null);
    return endo == null || meso == null || ecto == null || x == null || y == null ? [] : [{ toma: t.id, dia: t.dia, hora: t.hora ?? null, endo, meso, ecto, x, y }];
  });
}
/** «4,6 – 3,9 – 1,9»: siempre en ese orden. */
export const losTres = (f: Forma): string => [f.endo, f.meso, f.ecto].map((n) => numeroConPrecision(n, 1)).join(' – ');

/** La somatocarta es un triángulo de lados curvos: 12 arriba, −6 abajo. De costado cada unidad vale raíz de tres. */
export const LA_CARTA = { ancho: 12 * Math.sqrt(3), arriba: 12, abajo: -6 } as const;
export const enLaCarta = ({ x, y }: Pick<Forma, 'x' | 'y'>): { readonly x: number; readonly y: number } => ({ x: x * Math.sqrt(3), y: -y });
/** El pedazo de la carta donde está el camino, cuadrado y con aire, para mirarlo de cerca. */
export function deCerca(formas: readonly Forma[]): { readonly x: number; readonly y: number; readonly lado: number } {
  const puntos = formas.map(enLaCarta);
  const [xs, ys] = [puntos.map((p) => p.x), puntos.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const lado = Math.max(4, Math.max(x1 - x0, y1 - y0) * 1.6);
  return { x: (x0 + x1) / 2 - lado / 2, y: (y0 + y1) / 2 - lado / 2, lado };
}

// ─── Todo lo que sale de una toma ─────────────────────────────────────────────────────────────

export interface Sale extends NombreCorto {
  readonly clave: string;
  /** «29,6 %», «101,2 mm», «4,6 – 3,9 – 1,9». */
  readonly valor: string;
  readonly resultado: ResultadoDelMetodo;
}
export interface NoSale extends NombreCorto {
  readonly clave: string;
  readonly porQue: PorQueNoSale;
}
const GRUPOS: readonly { readonly titulo: string; readonly de: readonly CategoriaDePrograma[] }[] = [
  { titulo: 'Sumas', de: ['SUMAS'] },
  { titulo: 'Grasa', de: ['GRASA'] },
  { titulo: 'Masas', de: ['MASAS', 'COMPONENTES'] },
  { titulo: 'Índices y forma', de: ['INDICES', 'SOMATOTIPO'] },
];
/** Lo que otra ecuación da por su cuenta: tiene su propio renglón, y seguir una no sigue la otra. */
const DE_OTRA: readonly string[] = ['MET-SUMA-6-ISAK', 'MET-SUMA-8-ISAK', 'MET-MASA-OSEA-ROCHA', 'MET-MASA-RESIDUAL-H', 'MET-MASA-RESIDUAL-M'];
/** Lo que una ecuación de grasa da por sí misma, sin la suma de pliegues, los huesos ni los órganos que comparte con otras. */
export const loSuyo = (r: ResultadoDelMetodo): ResultadoDelMetodo =>
  r.programa.categoria === 'GRASA' ? { ...r, etapas: r.etapas.map((e) => ({ ...e, pasos: e.pasos.filter((p) => !p.metodoDelCatalogo || !DE_OTRA.includes(p.metodoDelCatalogo)) })) } : r;

/** El valor que nombra a cada ecuación: el de su porcentaje, su suma, su masa. De Kerr, el peso que arma con las cinco. */
const EL_SUYO: Readonly<Partial<Record<CategoriaDePrograma, string>>> = { SUMAS: 'suma', GRASA: 'grasa', COMPONENTES: 'peso-estructurado' };

function suValor(r: ResultadoDelMetodo): { readonly valor: string } | { readonly porQue: PorQueNoSale } {
  const pasos = pasosDelResultado(r);
  if (r.programa.categoria === 'SOMATOTIPO') {
    const tres = pasos.slice(0, 3);
    const falta = tres.find((p) => p.valor === null);
    return falta ? { porQue: { faltan: [...new Set(tres.flatMap((p) => p.faltan))], motivo: falta.motivo } } : { valor: tres.map((p) => numeroConPrecision(p.valor!, p.decimales)).join(' – ') };
  }
  const suyo = pasos.find((p) => p.clave === (EL_SUYO[r.programa.categoria] ?? pasos[0]?.clave)) ?? null;
  return suyo?.valor == null ? { porQue: porQueNo(suyo) } : { valor: textoDelPasoDeLaCadena({ ...suyo, base: null }) };
}

/** Todo lo que el catálogo puede calcular con lo que se midió ese día; y lo que no, con lo que le falta. */
export function todoLoQueSale(toma: TomaMedida, e: Pick<Ecuaciones, 'sexo' | 'conversion'>): { readonly grupos: readonly { readonly titulo: string; readonly salen: readonly Sale[] }[]; readonly noSalen: readonly NoSale[] } {
  const cada = PROGRAMAS_DE_RESULTADO.map((p) => {
    const resultado = resultadoDelMetodo(p.clave, toma.valores, e.sexo, e.conversion)!;
    return { clave: p.clave, categoria: p.categoria, ...nombreCorto(p.clave), resultado, ...suValor(resultado) };
  });
  const salen = cada.flatMap((c) => ('valor' in c ? [c] : []));
  return {
    grupos: GRUPOS.map(({ titulo, de }) => ({ titulo, salen: salen.filter((c) => de.includes(c.categoria)) })).filter((g) => g.salen.length > 0),
    noSalen: cada.flatMap((c) => ('porQue' in c ? [{ clave: c.clave, nombre: c.nombre, detalle: c.detalle, porQue: c.porQue }] : [])),
  };
}

// ─── Las columnas, de costado ─────────────────────────────────────────────────────────────────

/**
 * Dónde va cada columna y qué ancho tiene. Van en su lugar del tiempo; si dos caen tan cerca que se taparían, van parejas, una al lado
 * de la otra, y las fechas lo dicen igual.
 */
export function lasColumnas(dias: readonly string[], eje: Eje, ancho: number, { maximo, minimo, aire }: { readonly maximo: number; readonly minimo: number; readonly aire: number }): { readonly ancho: number; readonly en: readonly number[]; readonly parejas: boolean } {
  const n = dias.length;
  if (n === 0 || ancho <= 0) return { ancho: 0, en: [], parejas: true };
  if (n === 1) return { ancho: maximo, en: [ancho / 2], parejas: true };
  const enElTiempo = (columna: number): number[] => dias.map((d) => columna / 2 + lugarDelDia(eje, d) * (ancho - columna));
  const laMasCorta = (en: readonly number[]): number => Math.min(...en.slice(1).map((x, i) => x - en[i]!));
  for (let c = maximo; c >= minimo; c -= 2) {
    const en = enElTiempo(c);
    if (laMasCorta(en) >= c + aire) return { ancho: c, en, parejas: false };
  }
  const c = Math.min(maximo, Math.max(4, ancho / n - aire));
  return { ancho: c, en: dias.map((_, i) => c / 2 + (i * (ancho - c)) / (n - 1)), parejas: true };
}
