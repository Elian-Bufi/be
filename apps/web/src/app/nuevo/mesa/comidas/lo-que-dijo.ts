/**
 * Lo que la persona contestó y sirve para armar una comida, sin React (`test/nuevo-mesa-comidas-lo-que-dijo.test.mjs`).
 * - **De esa comida:** si suele saltearla y por qué, y si es cuando más hambre tiene. Va en su lugar, donde se decide cuánto poner.
 * - **De un plato:** qué lleva de lo que dijo que le gusta. Con eso las recetas se ordenan; elige el profesional.
 * - **Un motivo delicado no va acá:** «Para comer menos» se lee en la ventana con todo lo que contestó.
 */
import { esDeLoQueNoCome, normalizarTexto, type FormularioEnElContexto } from '@be/domain';
import type { DeQueEs } from './cuidado';
import { respuestaA } from './lo-que-no-come';

export interface LoQueDijo {
  /** Las comidas que suele saltear: «desayuno», «cena». */
  readonly saltea: readonly string[];
  readonly porQue: string | null;
  /** La comida en la que tiene más hambre. */
  readonly masHambre: string | null;
  readonly leGusta: readonly string[];
}
export const NADA_DICHO: LoQueDijo = { saltea: [], porQue: null, masHambre: null, leGusta: [] };

const COMIDAS = ['desayuno', 'almuerzo', 'merienda', 'cena'] as const;
const POR_QUE: Readonly<Record<string, string>> = { sin_hambre: 'no tiene hambre a esa hora', sin_tiempo: 'no tiene tiempo', costumbre: 'por costumbre' };
const DE_ESE_MOMENTO: Readonly<Record<string, string>> = { manana: 'desayuno', mediodia: 'almuerzo', tarde: 'merienda', noche: 'cena' };

export function loQueDijo(formularios: readonly FormularioEnElContexto[]): LoQueDijo {
  const [saltea, porQue, hambre, si] = ['nut_saltea', 'nut_saltea_por_que', 'nut_mas_hambre', 'nut_alimentos_si'].map((c) => respuestaA(formularios, c)?.answer);
  return {
    saltea: saltea?.type === 'MULTI_CHOICE' ? COMIDAS.filter((c) => saltea.options.includes(c)) : [],
    porQue: porQue?.type === 'CHOICE' ? (POR_QUE[porQue.option] ?? null) : null,
    masHambre: hambre?.type === 'CHOICE' ? (DE_ESE_MOMENTO[hambre.option] ?? null) : null,
    leGusta: si?.type === 'FOODS' ? si.foods.map((f) => f.name.trim()).filter(Boolean) : [],
  };
}

/** «Suele saltearla: no tiene tiempo. Es cuando más hambre tiene.» `null`: no dijo nada de esa comida. */
export function dijoDeLaComida(nombre: string, d: LoQueDijo): string | null {
  const palabras = normalizarTexto(nombre).split(/[^a-zñ]+/);
  const es = (c: string): boolean => palabras.includes(c);
  const dichos = [d.saltea.some(es) ? `Suele saltear esta comida${d.porQue ? `: ${d.porQue}` : ''}.` : null, d.masHambre !== null && es(d.masHambre) ? 'Es cuando más hambre tiene.' : null].filter(Boolean);
  return dichos.length > 0 ? dichos.join(' ') : null;
}

const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
/** «Le gustan: lentejas, huevo»; hasta tres. Con comas: «Espinaca y acelga» es una sola. `null`: nada de lo que lleva está entre lo que dijo. */
export function leGustaLoQueLleva(alimentos: readonly DeQueEs[], { leGusta }: LoQueDijo): string | null {
  const suyos = leGusta.filter((n) => alimentos.some((a) => esDeLoQueNoCome(n, a))).slice(0, 3);
  return suyos.length > 0 ? `Le ${suyos.length === 1 ? 'gusta' : 'gustan'}: ${suyos.map(enMinuscula).join(', ')}` : null;
}
