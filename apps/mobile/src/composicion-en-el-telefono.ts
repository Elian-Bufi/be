/**
 * «Mi evolución» → Indicadores: la composición de una toma por el método de Kerr (propuesta de Antropometría del
 * 2026-12-02, A4). Las cinco masas de Kerr de la toma, sumadas, en tres partes: adiposa, muscular y el resto (ósea,
 * residual y piel). Es lógica pura, sin React: la prueba `scripts/medidas-en-el-mismo-tiempo.test.mjs`.
 *
 * - **Solo con las cinco masas.** Si a la toma le falta alguna, no hay composición: una barra con una parte de menos
 *   diría otro total. Las tarjetas de cada masa siguen en «Resultados de las fórmulas».
 * - **El total es la suma de las masas**, no el peso medido: así lo dice el texto («64,2 kg en cinco masas»).
 * - **Los porcentajes son de esa suma** y suman 100 (el resto mayor se lleva la unidad que falta).
 * - **De dónde salió el sexo de las ecuaciones**, en una línea: «Ecuaciones de mujeres, por tu perfil.» cuando las de la
 *   toma coinciden con el sexo del perfil; si no, solo cuáles se usaron (las eligió el profesional).
 * Nada califica: no hay rangos, barras contra una población ni colores de juicio.
 */
import { cantidad, nombreDeMetodo, numero, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';

export const MASAS_DE_KERR = ['masa-adiposa-kerr', 'masa-muscular-kerr', 'masa-osea-kerr', 'masa-residual-kerr', 'masa-piel-kerr'] as const;

export type ParteDeLaComposicion = 'ADIPOSA' | 'MUSCULAR' | 'RESTO';

export interface MasaDeLaComposicion {
  readonly parte: ParteDeLaComposicion;
  readonly nombre: string;
  readonly kg: number;
  /** Entero, de la suma de las cinco masas; los tres suman 100. */
  readonly porcentaje: number;
}

export interface ComposicionDeLaToma {
  readonly fecha: string;
  /** La suma de las cinco masas, en kg. */
  readonly total: number;
  readonly masas: readonly MasaDeLaComposicion[];
  /** Las ecuaciones de la piel, que dependen del sexo: `null` si el método no lo dice. */
  readonly ecuaciones: 'MUJERES' | 'HOMBRES' | null;
}

const NOMBRE_DE_LA_PARTE: Readonly<Record<ParteDeLaComposicion, string>> = { ADIPOSA: 'Adiposa', MUSCULAR: 'Muscular', RESTO: 'Ósea, residual y piel' };

/** Porcentajes enteros que suman 100: cada uno redondeado hacia abajo, y el que falta va al de resto mayor. */
export function porcentajesQueSuman100(valores: readonly number[]): number[] {
  const total = valores.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return valores.map(() => 0);
  const crudos = valores.map((v) => (v / total) * 100);
  const enteros = crudos.map(Math.floor);
  let falta = 100 - enteros.reduce((s, v) => s + v, 0);
  const porResto = crudos.map((c, i) => ({ i, resto: c - Math.floor(c) })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of porResto) {
    if (falta <= 0) break;
    enteros[i] = enteros[i]! + 1;
    falta -= 1;
  }
  return enteros;
}

/** La composición de la toma, o `null` si no tiene las cinco masas de Kerr. */
export function composicionDeLaToma(toma: UltimaToma): ComposicionDeLaToma | null {
  const deLaToma = new Map(toma.derivadas.map((m) => [m.metrica, m]));
  const masas = MASAS_DE_KERR.map((m) => deLaToma.get(m));
  if (masas.some((m) => !m || m.actual.punto.unit !== 'kg')) return null;
  const kg = (metrica: string) => deLaToma.get(metrica)!.actual.punto.value;
  const partes: readonly [ParteDeLaComposicion, number][] = [
    ['ADIPOSA', kg('masa-adiposa-kerr')],
    ['MUSCULAR', kg('masa-muscular-kerr')],
    ['RESTO', Number((kg('masa-osea-kerr') + kg('masa-residual-kerr') + kg('masa-piel-kerr')).toFixed(6))],
  ];
  const total = Number(partes.reduce((s, [, v]) => s + v, 0).toFixed(6));
  const porcentajes = porcentajesQueSuman100(partes.map(([, v]) => v));
  const piel = nombreDeMetodo(deLaToma.get('masa-piel-kerr')!.actual.grupo?.methodVersionId ?? null) ?? '';
  return {
    fecha: toma.fecha,
    total,
    masas: partes.map(([parte, v], i) => ({ parte, nombre: NOMBRE_DE_LA_PARTE[parte], kg: v, porcentaje: porcentajes[i]! })),
    ecuaciones: /mujeres$/i.test(piel) ? 'MUJERES' : /hombres$/i.test(piel) ? 'HOMBRES' : null,
  };
}

/**
 * La línea de origen: «Ecuaciones de mujeres, por tu perfil.» si coinciden con el sexo del perfil; «Ecuaciones de
 * mujeres.» si no (o si el perfil no lo dice): las eligió el profesional en la toma. `null` sin ecuaciones por sexo.
 */
export function lineaDeOrigen(ecuaciones: ComposicionDeLaToma['ecuaciones'], sexoDelPerfil: SexoParaLosCalculos | null | undefined): string | null {
  if (ecuaciones === null) return null;
  const de = ecuaciones === 'MUJERES' ? 'mujeres' : 'hombres';
  const porElPerfil = (ecuaciones === 'MUJERES' && sexoDelPerfil === 'FEMENINO') || (ecuaciones === 'HOMBRES' && sexoDelPerfil === 'MASCULINO');
  return `Ecuaciones de ${de}${porElPerfil ? ', por tu perfil' : ''}.`;
}

/** «64,2 kg en cinco masas, por el método de Kerr.» */
export const fraseDelTotal = (c: ComposicionDeLaToma): string => `${cantidad(c.total, 'kg')} en cinco masas, por el método de Kerr.`;

/** Lo que lee TalkBack de la composición, en el orden en que se ve. */
export function lecturaDeLaComposicion(c: ComposicionDeLaToma, fecha: string, origen: string | null): string {
  return [`Composición del ${fecha}.`, fraseDelTotal(c), origen, ...c.masas.map((m) => `${m.nombre}, ${cantidad(m.kg, 'kg')}, ${numero(m.porcentaje)} %.`)].filter(Boolean).join(' ');
}
