/**
 * Lo que pasaba mientras tanto: las calorías por semana, la carga de un ejercicio y el peso, para dibujarlos al lado de cada revisión
 * y para poner un período al lado del anterior. Sin React ni red (`test/nuevo-revisiones-series.test.mjs`).
 * - **Una media sale solo de los días con todo registrado,** y de cuatro o más: es la misma regla que en Nutrición
 *   (`por-semana.ts`). Con menos no hay media, y se dice; nunca un cero.
 * - **La carga es la de la última serie de cada sesión,** como en Analizar y en el informe (`ultima-serie.ts`).
 * - **Un período al lado del otro son dos hechos.** Ninguno se presenta como la causa del otro.
 * - **El día de una revisión suele estar en dos períodos:** termina uno y empieza el otro. Al compararlos cuenta una vez, en el más nuevo.
 */
import { cantidad, diasEntreFechas, fechasDelRango, numero, type EjercicioDelPeriodo, type EscalonDelObjetivoApi, type PuntoAnalitico } from '@be/domain';
import { saberDelDia } from '../../../../pro/advisees/graficos/nutricion/dias-de-nutricion';
import { mediasDeLasSemanas, MINIMO_DE_DIAS_PARA_LA_MEDIA, type MediaDeLaSemana } from '../../../../pro/advisees/graficos/nutricion/por-semana';
import { bandaDe, delAl, elDiaCorto, elDiaDeLaSemana, lugarDe, sinPisarse, type Eje, type Tramo } from './tiempo';

const JUNTO = '\u00a0';

// ─── Lo que se elige mirar ────────────────────────────────────────────────────────────────────

export type Metrica = 'ENERGY' | 'PROTEIN' | 'CARBOHYDRATE' | 'FAT';
export const MACROS_DE_LA_SERIE = ['PROTEIN', 'CARBOHYDRATE', 'FAT'] as const satisfies readonly Metrica[];
export const NOMBRE_DE_LA_METRICA: Readonly<Record<Metrica, string>> = { ENERGY: 'Calorías', PROTEIN: 'Proteínas', CARBOHYDRATE: 'Carbohidratos', FAT: 'Grasas' };
/** Con qué color va cada una (`data-tono`). */
export const TONO_DE_LA_METRICA: Readonly<Record<Metrica, string>> = { ENERGY: 'nutricion', PROTEIN: 'proteinas', CARBOHYDRATE: 'carbohidratos', FAT: 'grasas' };
export const enSuUnidad = (valor: number, m: Metrica): string => (m === 'ENERGY' ? `${numero(valor, 0)}${JUNTO}kcal` : `${numero(valor, 0)}${JUNTO}g`);

/** Un ejercicio con el que se puede mirar Entrenamiento: con carga anotada en alguna sesión. */
export interface EjercicioQueSeMira {
  readonly clave: string;
  /** Su identificador en el catálogo, para la foto. `null` si el registro cita una versión que ya no está. */
  readonly exerciseId: string | null;
  readonly nombre: string;
  readonly sesiones: number;
  readonly unidad: 'kg' | 'lb';
}
const sinTildes = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/**
 * Los que se pueden elegir, con el que va de entrada adelante: el que nombra su objetivo, si nombra alguno, y si no el de más
 * sesiones. Para reconocerlo alcanzan sus dos primeras palabras: el objetivo dice «peso muerto», no «Peso muerto rumano con barra».
 */
export function losQueSeMiran(ejercicios: readonly EjercicioDelPeriodo[], objetivo: string | null): EjercicioQueSeMira[] {
  const busca = sinTildes(objetivo ?? '');
  const loNombra = (nombre: string): boolean => busca !== '' && busca.includes(sinTildes(nombre).split(/\s+/).slice(0, 2).join(' '));
  return ejercicios
    .flatMap((e) => (e.loadUnits[0] ? [{ clave: e.exerciseKey, exerciseId: e.exerciseKey.startsWith('e:') ? e.exerciseKey.slice(2) : null, nombre: e.name, sesiones: e.sessions, unidad: e.loadUnits.includes('kg') ? ('kg' as const) : e.loadUnits[0], series: e.setNumbers.length }] : []))
    .sort((a, b) => Number(loNombra(b.nombre)) - Number(loNombra(a.nombre)) || b.sesiones - a.sesiones || b.series - a.series || a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ series: _series, ...e }) => e);
}

// ─── Para dibujar ─────────────────────────────────────────────────────────────────────────────

export interface PuntoDeLaLinea {
  readonly dia: string;
  readonly valor: number;
  /** Dos puntos seguidos se unen solo si son del mismo tramo: un hueco o un cambio de método los corta. */
  readonly tramo: string;
}
export const laLinea = (puntos: readonly PuntoAnalitico[]): PuntoDeLaLinea[] => puntos.flatMap((p) => (p.value === null ? [] : [{ dia: p.date, valor: p.value, tramo: p.segment }]));

/** Una semana, con su media o sin ella. */
export type SemanaQueSeDibuja = MediaDeLaSemana;
export const lasSemanas = (puntos: readonly PuntoAnalitico[], m: Metrica, { desde, hasta }: Tramo, hoy: string): MediaDeLaSemana[] => (desde > hasta ? [] : mediasDeLasSemanas(puntos, m, desde, hasta, hoy));

/** Un día con lo que se registró: `entero`, con cantidades en todo; si no, es un subtotal, o es hoy, que sigue en curso. */
export interface DiaQueSeDibuja {
  readonly dia: string;
  readonly valor: number;
  readonly entero: boolean;
}
export const losDias = (puntos: readonly PuntoAnalitico[], { desde, hasta }: Tramo, hoy: string): DiaQueSeDibuja[] =>
  puntos.flatMap((p) => (p.value !== null && p.dateEnd === null && p.date >= desde && p.date <= hasta ? [{ dia: p.date, valor: p.value, entero: p.date < hoy && saberDelDia(p) !== 'CON_ALGO_QUE_FALTA' }] : []));
/** «lun 1.830, mié 2.010 y dom al menos 900 kcal»: los días de una semana, uno por uno. Vacío si no hay ninguno. */
export function losDiasEnPalabras(dias: readonly DiaQueSeDibuja[], { desde, hasta }: Tramo, m: Metrica): string {
  const suyos = dias.filter((x) => x.dia >= desde && x.dia <= hasta);
  const cada = suyos.map((x) => `${elDiaDeLaSemana(x.dia)}${x.entero ? '' : ' al menos'}${JUNTO}${numero(x.valor, 0)}`);
  const ultimo = cada.pop();
  return ultimo === undefined ? '' : `${cada.length > 0 ? `${cada.join(', ')} y ` : ''}${ultimo}${JUNTO}${m === 'ENERGY' ? 'kcal' : 'g'}`;
}

/** El objetivo de una métrica: un escalón por versión. Uno que se dio como parte de las kcal no tiene cuánto en gramos. */
export interface Escalon {
  readonly desde: string;
  readonly hasta: string | null;
  readonly valor: number;
}
export const losEscalones = (objetivo: readonly EscalonDelObjetivoApi[]): Escalon[] => objetivo.flatMap((o) => (o.amount ? [{ desde: o.from, hasta: o.to, valor: o.amount.value }] : []));
/** El objetivo que regía un día. */
export const elEscalonDe = (escalones: readonly Escalon[], dia: string): Escalon | null => escalones.filter((e) => e.desde <= dia && (e.hasta === null || e.hasta >= dia)).at(-1) ?? null;

/** De qué a qué va lo que se dibuja, con un poco de aire. Las barras salen siempre de cero; una línea, no. */
export interface Escala {
  readonly piso: number;
  readonly techo: number;
}
export const escalaDeBarras = (valores: readonly (number | null)[]): Escala => ({ piso: 0, techo: Math.max(1, ...valores.filter((v) => v !== null)) * 1.08 });
export function escalaDeLinea(valores: readonly number[]): Escala {
  if (valores.length === 0) return { piso: 0, techo: 1 };
  const [menor, mayor] = [Math.min(...valores), Math.max(...valores)];
  // Una línea quieta va al medio, y no pegada a un borde.
  const aire = mayor === menor ? Math.max(1, mayor * 0.05) : (mayor - menor) * 0.22;
  return { piso: menor - aire, techo: mayor + aire };
}
/** El alto de un valor en su escala, de 0 (abajo) a 100. */
export const altoDe = ({ piso, techo }: Escala, valor: number): number => ((Math.min(Math.max(valor, piso), techo) - piso) / (techo - piso)) * 100;

/** Los puntos de cada tramo que tocan el eje, con uno de cada lado: la línea entra y sale por los bordes, no empieza de golpe. */
export function tramosDeLaLinea(puntos: readonly PuntoDeLaLinea[], eje: Eje, escala: Escala): { readonly tramo: string; readonly puntos: readonly { readonly dia: string; readonly valor: number; readonly en: number; readonly alto: number; readonly afuera: boolean }[] }[] {
  const primero = puntos.findIndex((p) => p.dia >= eje.desde);
  if (primero < 0) return [];
  const despues = puntos.findIndex((p) => p.dia > eje.hasta);
  const visibles = puntos.slice(Math.max(0, primero - 1), despues < 0 ? undefined : despues + 1);
  const tramos: { tramo: string; puntos: { dia: string; valor: number; en: number; alto: number; afuera: boolean }[] }[] = [];
  for (const p of visibles) {
    // Afuera del eje sigue de largo: se recorta en el dibujo.
    const afuera = p.dia < eje.desde || p.dia > eje.hasta;
    const uno = { dia: p.dia, valor: p.valor, en: afuera ? ((diasEntreFechas(eje.desde, p.dia) + 0.5) / eje.dias) * 100 : lugarDe(eje, p.dia), alto: altoDe(escala, p.valor), afuera };
    const ultimo = tramos.at(-1);
    if (ultimo?.tramo === p.tramo) ultimo.puntos.push(uno);
    else tramos.push({ tramo: p.tramo, puntos: [uno] });
  }
  return tramos;
}
/** El alto de la línea en un lugar del eje, para apoyar algo en ella. Entre dos puntos, lo que se ve dibujado; `null`, no hay línea. */
export function altoEn(tramos: ReturnType<typeof tramosDeLaLinea>, en: number): number | null {
  const puntos = tramos.flatMap((t) => t.puntos);
  const [antes, despues] = [puntos.filter((p) => p.en <= en).at(-1), puntos.find((p) => p.en > en)];
  if (!antes || !despues) return (antes ?? despues)?.alto ?? null;
  return antes.alto + ((en - antes.en) / (despues.en - antes.en)) * (despues.alto - antes.alto);
}
/** Las semanas que tocan el eje, cada una con su lugar. */
export const barrasDe = (semanas: readonly MediaDeLaSemana[], eje: Eje, escala: Escala) =>
  semanas.flatMap((s) => {
    const banda = bandaDe(eje, s.desde, s.hasta);
    return banda ? [{ ...s, ...banda, alto: s.valor === null ? null : altoDe(escala, s.valor) }] : [];
  });

/** Cada día en su lugar, a su altura. */
export const puntosDe = (dias: readonly DiaQueSeDibuja[], eje: Eje, escala: Escala) => dias.filter((x) => x.dia >= eje.desde && x.dia <= eje.hasta).map((x) => ({ dia: x.dia, entero: x.entero, en: lugarDe(eje, x.dia), alto: altoDe(escala, x.valor) }));

// ─── Un período y el anterior ─────────────────────────────────────────────────────────────────

/** La media de los días con todo registrado de un período. `null` si son menos de cuatro. */
export function mediaDelPeriodo(puntos: readonly PuntoAnalitico[], { desde, hasta }: Tramo, hoy: string): { readonly media: number | null; readonly con: number } {
  const valores = puntos.flatMap((p) => (p.date >= desde && p.date <= hasta && p.date < hoy && p.value !== null && saberDelDia(p) !== 'CON_ALGO_QUE_FALTA' ? [p.value] : []));
  return { media: valores.length >= MINIMO_DE_DIAS_PARA_LA_MEDIA ? valores.reduce((a, b) => a + b, 0) / valores.length : null, con: valores.length };
}
export function diasConRegistros(puntos: readonly PuntoAnalitico[], { desde, hasta }: Tramo): { readonly con: number; readonly de: number } {
  const dias = new Set(puntos.map((p) => p.date).filter((d) => d >= desde && d <= hasta));
  return { con: dias.size, de: desde > hasta ? 0 : fechasDelRango(desde, hasta).length };
}
const enElPeriodo = <P extends { readonly dia: string }>(puntos: readonly P[], { desde, hasta }: Tramo): P[] => puntos.filter((p) => p.dia >= desde && p.dia <= hasta);

/** Un dato de los dos períodos. `null`: no hay con qué decirlo, y `falta` dice qué es lo que no hay. */
export interface FrenteAFrente {
  readonly nombre: string;
  readonly ahora: string | null;
  readonly antes: string | null;
  readonly falta: string;
  /** Lo que tenía indicado al terminar el período, si se pidió. */
  readonly objetivo?: string;
}
/** Una fila, de cómo se dice en un período. */
const frenteAFrente =
  (ahora: Tramo, antes: Tramo | null) =>
  (nombre: string, dice: (t: Tramo) => string | null, falta = 'Sin dato'): FrenteAFrente => ({ nombre, ahora: dice(ahora), antes: antes ? dice(antes) : null, falta });
/** Sin cuatro días enteros no hay una media: se dice así, y al pie por qué. */
export const SIN_MEDIA = 'Sin media';
/** «de 40 a 42,5 kg»; «42,5 kg» si no cambió o hay una sola. */
export function deQueAQue(puntos: readonly PuntoDeLaLinea[], unidad: string): string | null {
  const [primero, ultimo] = [puntos[0], puntos.at(-1)];
  if (!primero || !ultimo) return null;
  return primero.valor === ultimo.valor ? cantidad(ultimo.valor, unidad).replace(' ', JUNTO) : `de ${numero(primero.valor)} a ${cantidad(ultimo.valor, unidad).replace(' ', JUNTO)}`;
}

/** Lo que se registró de comidas en cada uno. `macros`, solo los que se leyeron. `peso`: `null` si no se ve Antropometría. */
export function comidasFrenteAFrente(
  {
    kcal,
    macros,
    peso,
    objetivos = {},
  }: {
    readonly kcal: readonly PuntoAnalitico[];
    readonly macros: readonly { readonly metrica: Metrica; readonly puntos: readonly PuntoAnalitico[] }[];
    readonly peso: readonly PuntoDeLaLinea[] | null;
    readonly objetivos?: Partial<Readonly<Record<Metrica, readonly Escalon[]>>>;
  },
  ahora: Tramo,
  anterior: Tramo | null,
  hoy: string,
): FrenteAFrente[] {
  const cada = frenteAFrente(ahora, sinPisarse(anterior, ahora));
  const media = (puntos: readonly PuntoAnalitico[], m: Metrica) => (t: Tramo) => {
    const { media: valor } = mediaDelPeriodo(puntos, t, hoy);
    return valor === null ? null : enSuUnidad(valor, m);
  };
  const conObjetivo = (fila: FrenteAFrente, m: Metrica): FrenteAFrente => {
    const rige = elEscalonDe(objetivos[m] ?? [], ahora.hasta);
    return rige ? { ...fila, objetivo: enSuUnidad(rige.valor, m) } : fila;
  };
  return [
    cada('Días con registros', (t) => {
      const { con, de } = diasConRegistros(kcal, t);
      return `${numero(con)} de ${numero(de)}`;
    }),
    conObjetivo(cada('Calorías por día, de media', media(kcal, 'ENERGY'), SIN_MEDIA), 'ENERGY'),
    ...macros.map((x) => conObjetivo(cada(`${NOMBRE_DE_LA_METRICA[x.metrica]} por día, de media`, media(x.puntos, x.metrica), SIN_MEDIA), x.metrica)),
    ...(peso ? [cada('Peso en sus tomas', (t) => deQueAQue(enElPeriodo(peso, t), 'kg'), 'Sin tomas')] : []),
  ];
}
/** Lo que se hizo de entrenamiento en cada uno. Sin un ejercicio elegido, solo las sesiones. */
export function sesionesFrenteAFrente(
  { sesiones, carga, ejercicio }: { readonly sesiones: readonly { readonly dia: string; readonly hecha: boolean }[]; readonly carga: readonly PuntoDeLaLinea[] | null; readonly ejercicio: EjercicioQueSeMira | null },
  ahora: Tramo,
  anterior: Tramo | null,
): FrenteAFrente[] {
  const antes = sinPisarse(anterior, ahora);
  const cada = frenteAFrente(ahora, antes);
  const noHechas = (t: Tramo): number => enElPeriodo(sesiones, t).filter((s) => !s.hecha).length;
  return [
    cada('Sesiones hechas', (t) => numero(enElPeriodo(sesiones, t).filter((s) => s.hecha).length)),
    ...(noHechas(ahora) + (antes ? noHechas(antes) : 0) > 0 ? [cada('Anotadas como no realizadas', (t) => numero(noHechas(t)))] : []),
    ...(carga && ejercicio
      ? [
          cada(`Sesiones con ${ejercicio.nombre.charAt(0).toLowerCase()}${ejercicio.nombre.slice(1)}`, (t) => numero(new Set(enElPeriodo(carga, t).map((p) => p.dia)).size)),
          cada('Carga de su última serie', (t) => deQueAQue(enElPeriodo(carga, t), ejercicio.unidad), 'Sin carga anotada'),
        ]
      : []),
  ];
}

// ─── Cómo se dice un dibujo a quien no lo ve ──────────────────────────────────────────────────

/** «De 40 kg el 5 ene a 50 kg el 30 nov, en 36 sesiones.» */
export function lineaEnPalabras(puntos: readonly PuntoDeLaLinea[], unidad: string, hoy: string, enQue: readonly [string, string]): string {
  const [primero, ultimo] = [puntos[0], puntos.at(-1)];
  if (!primero || !ultimo) return 'Sin datos en ese tiempo.';
  const en = `${numero(puntos.length)} ${puntos.length === 1 ? enQue[0] : enQue[1]}`;
  if (primero === ultimo) return `${cantidad(primero.valor, unidad)} el ${elDiaCorto(primero.dia, hoy)}, en ${en}.`;
  if (puntos.every((p) => p.valor === primero.valor)) return `Siempre ${cantidad(primero.valor, unidad)}, en ${en}, ${delAl(primero.dia, ultimo.dia, hoy)}.`;
  return `De ${cantidad(primero.valor, unidad)} el ${elDiaCorto(primero.dia, hoy)} a ${cantidad(ultimo.valor, unidad)} el ${elDiaCorto(ultimo.dia, hoy)}, en ${en}.`;
}
/** De las semanas de un período: «7 de 9 semanas con media, entre 1.820 kcal y 2.010 kcal por día.» */
export function semanasEnPalabras(semanas: readonly MediaDeLaSemana[], m: Metrica): string {
  const con = semanas.flatMap((s) => (s.valor === null ? [] : [s.valor]));
  if (con.length === 0) return semanas.length === 1 ? 'La semana del período no llega a cuatro días con todo registrado.' : 'Ninguna semana del período llega a cuatro días con todo registrado.';
  const [menor, mayor] = [enSuUnidad(Math.min(...con), m), enSuUnidad(Math.max(...con), m)];
  return `${numero(con.length)} de ${numero(semanas.length)} ${semanas.length === 1 ? 'semana' : 'semanas'} con media, ${menor === mayor ? `en ${menor}` : `entre ${menor} y ${mayor}`} por día.`;
}
