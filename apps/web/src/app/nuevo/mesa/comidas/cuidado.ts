/**
 * Qué lleva un plato de lo que la persona contestó que no puede o no quiere comer, sin React (`test/nuevo-mesa-comidas-cuidado.test.mjs`).
 * - **Las alergias y las intolerancias, con la regla de BE** (`lo-que-la-persona-evita.ts`, DL-259), la misma del editor anterior: mira
 *   el nombre de cada alimento y no la etiqueta. Que no haya aviso no es una aprobación.
 * - **Lo que no come, por su nombre:** «pollo» marca «Pechuga de pollo». Lo que tiene otro nombre no lo encuentra: la franja de arriba
 *   lo dice siempre entero.
 * - Es un hecho. Qué hacer con él lo decide el profesional: nada de esto impide activar.
 */
import { avisosDelAlimento, COPY_LO_QUE_EVITA, enumerarZonas, loQueEvitaSegunElFormulario, normalizarTexto, type AvisoDelAlimento, type FormularioEnElContexto, type GrupoDeAlimento, type LoQueEvita } from '@be/domain';
import type { LoCitado, ProblemaDicho } from './borrador';
import { nombreDeLaOpcion, nombreDelDia, type Estructura, type Opcion } from './estructura';
import { nombreDeLaComida } from '../../../pro/advisees/nutrition/rangos';
import { loQueLleva, respuestaA } from './lo-que-no-come';

export interface LoQueSeCuida {
  /** `null`: no contestó si tiene alergias o intolerancias, o todavía no se leyó. */
  readonly evita: readonly LoQueEvita[] | null;
  readonly noCome: readonly string[];
  /** Los grupos que su estilo deja afuera. */
  readonly afuera: readonly GrupoDeAlimento[];
}
export const NADA_QUE_CUIDAR: LoQueSeCuida = { evita: null, noCome: [], afuera: [] };

export function loQueSeCuida(formularios: readonly FormularioEnElContexto[], afuera: readonly GrupoDeAlimento[]): LoQueSeCuida {
  const no = respuestaA(formularios, 'nut_alimentos_no');
  return { evita: loQueEvitaSegunElFormulario(formularios), noCome: no?.answer.type === 'FOODS' ? no.answer.foods.map((f) => f.name.trim()).filter(Boolean) : [], afuera };
}

export interface DeQueEs {
  readonly name: string;
  readonly group: GrupoDeAlimento | null;
}

export interface Cuidado {
  /** «Alergia: tiene maní. Tiene carne.» */
  readonly texto: string;
  /** Lleva algo a lo que es alérgica o que tiene que evitar. */
  readonly serio: boolean;
}

const SUELTAS = new Set(['con', 'sin', 'del', 'los', 'las', 'una', 'por']);
const palabrasDe = (t: string): string[] => (normalizarTexto(t).match(/[a-zñ]{3,}/g) ?? []).filter((p) => !SUELTAS.has(p)).map((p) => (p.length > 4 && /[^aeiou]es$/.test(p) ? p.slice(0, -2) : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p));
const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

/** Un aviso por cosa: si un alimento la tiene y otro la puede tener, el plato la tiene. */
function unoPorCosa(avisos: readonly AvisoDelAlimento[]): readonly AvisoDelAlimento[] {
  const por = new Map<string, AvisoDelAlimento>();
  for (const a of avisos) if (por.get(a.que)?.grado !== 'TIENE') por.set(a.que, a);
  return [...por.values()];
}

/** `null`: nada de lo que lleva coincide con lo que contestó. */
export function queCuidar(alimentos: readonly DeQueEs[], c: LoQueSeCuida): Cuidado | null {
  const avisos = unoPorCosa(alimentos.flatMap((a) => avisosDelAlimento(a, c.evita ?? [])));
  const dichos: string[] = [];
  for (const [motivo, rotulo] of [['ALERGIA', 'Alergia'], ['CONDICION', COPY_LO_QUE_EVITA.titulo]] as const) {
    const suyos = avisos.filter((a) => a.motivo === motivo);
    if (suyos.length > 0) dichos.push(`${rotulo}: ${enMinuscula(COPY_LO_QUE_EVITA.enLaFila(suyos))}`);
  }
  const porEstilo = loQueLleva(alimentos.map((a) => a.group), c.afuera);
  if (porEstilo) dichos.push(conMayuscula(porEstilo));
  // Lo que ya se dijo por su estilo o por su alergia no se repite por su nombre.
  const sinDecir = alimentos.filter((a) => a.group === null || !c.afuera.includes(a.group)).map((a) => new Set(palabrasDe(a.name)));
  const yaDicho = new Set(avisos.flatMap((a) => palabrasDe(a.que)));
  const noCome = c.noCome.filter((n) => {
    const suyas = palabrasDe(n);
    return suyas.length > 0 && !suyas.every((p) => yaDicho.has(p)) && sinDecir.some((tiene) => suyas.every((p) => tiene.has(p)));
  });
  if (noCome.length > 0) dichos.push(`No come ${enumerarZonas(noCome.map(enMinuscula))}`);
  return dichos.length > 0 ? { texto: dichos.join('. '), serio: avisos.some((a) => a.grado === 'TIENE') } : null;
}

/** Los platos del plan entero que llevan algo de eso, con su lugar: primero los de una alergia o de algo que tiene que evitar. */
export function cuidadosDelPlan(
  e: Estructura,
  nombres: LoCitado['nombres'],
  susAlimentos: (o: Opcion) => Opcion['items'] | null,
  grupoDe: (id: string) => GrupoDeAlimento | null,
  c: LoQueSeCuida,
): { readonly platos: readonly ProblemaDicho[]; /** Platos con algún alimento sin leer: no se sabe. */ readonly sinLeer: number } {
  const serios: ProblemaDicho[] = [];
  const otros: ProblemaDicho[] = [];
  let sinLeer = 0;
  e.forEach((d, i) =>
    d.meals.forEach((m, j) =>
      m.options.forEach((o, k) => {
        const items = susAlimentos(o);
        if (items === null || items.some((it) => nombres[it.catalogItemId] === undefined)) sinLeer += 1;
        const que = queCuidar((items ?? []).flatMap((it) => (nombres[it.catalogItemId] === undefined ? [] : [{ name: nombres[it.catalogItemId]!, group: grupoDe(it.catalogItemId) }])), c);
        if (que) (que.serio ? serios : otros).push({ clave: `cuidado-${i}-${j}-${k}`, donde: [nombreDelDia(d, i), nombreDeLaComida(m, j), nombreDeLaOpcion(o, k)].join(', '), que: enMinuscula(que.texto), dia: i, opcion: { i, j, k } });
      }),
    ),
  );
  return { platos: [...serios, ...otros], sinLeer };
}
