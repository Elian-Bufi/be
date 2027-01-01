/**
 * Lo que la persona contestó y el plan tiene que respetar, en un renglón, sin React (`test/nuevo-mesa-comidas-lo-que-no-come.test.mjs`).
 * - **Adelante, lo que no puede estar:** las alergias, las intolerancias y lo que no come, en sus palabras y con su porqué: no es lo
 *   mismo no comer algo por elección que porque cae mal.
 * - **No contestar no es no tener.** Sin respuesta se dice «no contestó», nunca «sin alergias».
 * - **Lo delicado no va acá.** Un antecedente de salud se avisa y se lee en la ventana, no en una franja siempre a la vista.
 */
import { enumerarZonas, type FormularioEnElContexto, type GrupoDeAlimento, type RespuestaEnElContexto } from '@be/domain';

export interface LoQueNoCome {
  /** «Alergia: maní. No come carne vacuna, pollo ni cerdo.» Vacío: contestó que no evita nada. */
  readonly loPrimero: string;
  /** «Sin alergias ni intolerancias. Sigue un estilo vegetariano. Le gustan lentejas y huevo.» */
  readonly despues: string;
  /** Lo que su estilo deja afuera: con esto se marcan las opciones que lo llevan. */
  readonly afuera: readonly GrupoDeAlimento[];
}

const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
const conPunto = (t: string): string => (/[.!?…]$/.test(t) ? t : `${t}.`);
/** Lo escrito a mano puede ser largo: acá entra el comienzo, y entero está en la ventana. */
const elComienzo = (t: string): string => {
  const junto = t.trim().replace(/\s+/g, ' ');
  return junto.length <= 110 ? junto : `${junto.slice(0, 109).trimEnd()}…`;
};

/** «carne vacuna, pollo y cerdo»; con muchos, los primeros y cuántos más. `union`: «ni», cuando se dice que no. */
function algunos(nombres: readonly string[], cuantos: number, union: 'y' | 'ni' = 'y'): string {
  const dichos = nombres.map((n) => enMinuscula(n.trim())).filter(Boolean);
  if (dichos.length > cuantos + 1) return enumerarZonas([...dichos.slice(0, cuantos), `${dichos.length - cuantos} más`]);
  if (union === 'y' || dichos.length < 2) return enumerarZonas(dichos);
  return `${dichos.slice(0, -1).join(', ')} ni ${dichos.at(-1)}`;
}

/** La respuesta vigente a una pregunta. Los formularios vienen del más nuevo al más viejo. */
export function respuestaA(formularios: readonly FormularioEnElContexto[], codigo: string): RespuestaEnElContexto | null {
  for (const f of formularios) for (const s of f.sections) for (const r of s.answers) if (r.fieldCode === codigo) return r;
  return null;
}

const ESTILO: Readonly<Record<string, { readonly dicho: string; readonly afuera: readonly GrupoDeAlimento[] }>> = {
  de_todo: { dicho: 'Come de todo.', afuera: [] },
  // El grupo de las carnes no dice de qué color son: no se marca ninguna.
  sin_carnes_rojas: { dicho: 'Sin carnes rojas.', afuera: [] },
  vegetariano: { dicho: 'Sigue un estilo vegetariano.', afuera: ['MEAT', 'FISH'] },
  vegano: { dicho: 'Sigue un estilo vegano.', afuera: ['MEAT', 'FISH', 'EGGS', 'DAIRY'] },
};
/** El estilo que escribió a mano. BE no sabe qué deja afuera: se muestra, y se mira a mano. `null`: eligió uno de la lista, o no contestó. */
export function estiloEscritoAMano(formularios: readonly FormularioEnElContexto[]): string | null {
  const r = respuestaA(formularios, 'nut_estilo');
  if (r?.answer.type !== 'CHOICE' || ESTILO[r.answer.option]) return null;
  return elComienzo(r.answer.otherText?.trim() || r.text);
}

/** El motivo que eligió en el formulario, por su código. */
const MOTIVO: Readonly<Record<string, string>> = { me_cae_mal: 'intolera' };
const POR_QUE_NO = [
  { razon: 'intolera', dicho: 'Dice que no tolera:', fuerte: true },
  { razon: 'por_eleccion', dicho: 'No come', fuerte: true },
  { razon: null, dicho: 'No quiere en su plan:', fuerte: true },
  { razon: 'no_me_gusta', dicho: 'No le gusta:', fuerte: true },
] as const;

/** `null`: todavía no contestó nada de esto. */
export function loQueNoCome(formularios: readonly FormularioEnElContexto[]): LoQueNoCome | null {
  const de = (codigo: string) => respuestaA(formularios, codigo);
  const [alergias, cuales, intolerancias, no, si, estilo] = ['nut_alergias', 'nut_alergias_cuales', 'nut_intolerancias', 'nut_alimentos_no', 'nut_alimentos_si', 'nut_estilo'].map(de);
  if (!alergias && !intolerancias && !no && !estilo) return null;

  const primero: string[] = [];
  const despues: string[] = [];
  const conAlergia = alergias?.answer.type === 'BOOLEAN' ? alergias.answer.yes : null;
  const sinIntolerancias = intolerancias?.answer.type === 'MULTI_CHOICE' ? intolerancias.answer.options.includes('ninguna') : null;
  if (conAlergia) primero.push(cuales ? `Alergia: ${enMinuscula(elComienzo(cuales.text))}` : 'Tiene una alergia, y no dijo a qué');
  if (conAlergia === null) primero.push('No contestó si tiene alergias');
  if (intolerancias && !sinIntolerancias) primero.push(`Tiene que evitar: ${enMinuscula(elComienzo(intolerancias.text))}`);
  if (no?.answer.type === 'FOODS') {
    for (const { razon, dicho } of POR_QUE_NO) {
      const motivo = (r: string | null | undefined) => MOTIVO[r ?? ''] ?? r;
      const suyos = no.answer.foods.filter((f) => (razon === null ? !POR_QUE_NO.some((p) => p.razon !== null && p.razon === motivo(f.reason)) : motivo(f.reason) === razon)).map((f) => f.name);
      if (suyos.length > 0) primero.push(`${dicho} ${algunos(suyos, 5, razon === 'por_eleccion' ? 'ni' : 'y')}`);
    }
  }
  if (conAlergia === false) despues.push(sinIntolerancias ? 'Sin alergias ni intolerancias' : 'Sin alergias');
  const elegido = estilo?.answer.type === 'CHOICE' ? estilo.answer.option : null;
  const suEstilo = elegido ? ESTILO[elegido] : undefined;
  if (suEstilo) despues.push(suEstilo.dicho);
  else if (estilo) despues.push(`Su estilo: ${enMinuscula(elComienzo(estilo.text))}`);
  if (si?.answer.type === 'FOODS') despues.push(`Le gustan: ${algunos(si.answer.foods.map((f) => f.name), 4)}`);
  return { loPrimero: primero.map(conPunto).join(' '), despues: despues.map(conPunto).join(' '), afuera: suEstilo?.afuera ?? [] };
}

const QUE_TIENE: Partial<Readonly<Record<GrupoDeAlimento, string>>> = { MEAT: 'carne', FISH: 'pescado', EGGS: 'huevo', DAIRY: 'lácteos' };
/** «tiene carne y huevo»: lo que lleva una opción de lo que su estilo deja afuera. `null`: nada. Es un hecho; qué hacer lo decide el profesional. */
export function loQueLleva(grupos: Iterable<GrupoDeAlimento | null>, afuera: readonly GrupoDeAlimento[]): string | null {
  const suyos = new Set(grupos);
  const lleva = afuera.filter((g) => suyos.has(g)).map((g) => QUE_TIENE[g]!);
  return lleva.length > 0 ? `tiene ${enumerarZonas(lleva)}` : null;
}
