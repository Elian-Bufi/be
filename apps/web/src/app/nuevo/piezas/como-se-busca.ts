/**
 * Cómo se busca lo que se escribe, sin React y con la misma regla que la API (`apps/api/src/http/busqueda.ts`): sin tildes ni
 * mayúsculas, en cualquier orden, sin exigir los conectores, y en singular o en plural. Así lo que se encuentra acá y lo que
 * contesta ella no se contradicen.
 */
import { nombreConAlternativo, normalizarTexto } from '@be/domain';

const CONECTORES: ReadonlySet<string> = new Set(['a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'la', 'las', 'lo', 'los', 'o', 'u', 'y']);
const SIGNOS_DE_LOS_BORDES = /^[.,;:!?¡¿()[\]{}"'«»]+|[.,;:!?¡¿()[\]{}"'«»]+$/g;

/** Cada palabra, con las formas que la encuentran. Vacío: no hay nada escrito. */
export type LoBuscado = readonly (readonly string[])[];

/** «sentadillas» también es «sentadilla»; «extensiones», «extension»; «veces», «vez». */
export function formasDeLaPalabra(palabra: string): readonly string[] {
  const formas = [palabra];
  const largo = palabra.length;
  if (palabra.endsWith('ces') && largo >= 5) formas.push(`${palabra.slice(0, -3)}z`);
  else if (palabra.endsWith('es') && largo >= 5) formas.push(palabra.slice(0, -2));
  if (palabra.endsWith('s') && largo >= 4) formas.push(palabra.slice(0, -1));
  if (palabra.endsWith('z') && largo >= 3) formas.push(`${palabra.slice(0, -1)}ces`);
  return [...new Set(formas)];
}

export const sinConectores = (palabras: readonly string[]): readonly string[] => palabras.filter((p) => !CONECTORES.has(p));

/** Las palabras de un texto, sin tildes ni signos en los bordes. */
export const palabrasDe = (texto: string): readonly string[] =>
  normalizarTexto(texto)
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.replace(SIGNOS_DE_LOS_BORDES, '') || p);

export function loBuscado(texto: string): LoBuscado {
  const palabras = [...new Set(palabrasDe(texto))];
  const conContenido = sinConectores(palabras);
  return (conContenido.length > 0 ? conContenido : palabras).map(formasDeLaPalabra);
}

/** Si un texto lleva todo lo buscado. */
export function loDice(donde: string, buscado: LoBuscado): boolean {
  const d = normalizarTexto(donde);
  return buscado.every((formas) => formas.some((f) => d.includes(f)));
}

/** «Bench Press (Smith)» va al lado como «bench press, smith». Una sigla, como «TRX», queda como está. */
export const conElOtroNombre = (nombre: string, otro: string | null): string =>
  nombreConAlternativo(nombre, otro && otro.replace(/\s*\(([^()]*)\)/g, ', $1').replace(/\p{Lu}\p{Ll}+/gu, (p) => p.toLocaleLowerCase('es')));

export interface LoEncontrado<E> {
  readonly encontrados: readonly E[];
  /** Ninguno lleva lo escrito: son los que más se le parecen, en el orden de BE. */
  readonly sonParecidos: boolean;
}

/**
 * Los que llevan lo escrito; después, los que en BE también se llaman así («squat»), con ese nombre al lado. Si no hay ninguno, los que
 * lo llevan en otra parte (`siNo`: el grupo) y, si tampoco, lo que más se le parece.
 */
export function encontrarEn<E extends { readonly name: string }, R extends { readonly matchedAlternativeName: string | null }>(
  todos: readonly E[],
  texto: string,
  /** Lo que contestó BE: cuáles, y por qué otro nombre si fue por uno. */
  deBe: readonly R[],
  { cual, donde, siNo }: { readonly cual: (x: E | R) => string; readonly donde: (e: E) => string; readonly siNo?: (e: E) => string },
): LoEncontrado<E> {
  const buscado = loBuscado(texto);
  if (buscado.length === 0) return { encontrados: todos, sonParecidos: false };
  const hay = new Map(todos.map((e) => [cual(e), e]));
  const porLoQueSeVe = todos.filter((e) => loDice(donde(e), buscado));
  const estan = new Set(porLoQueSeVe.map(cual));
  const conSuOtroNombre = (r: R): E[] => {
    const e = hay.get(cual(r));
    return e && !estan.has(cual(r)) ? [{ ...e, name: conElOtroNombre(e.name, r.matchedAlternativeName) }] : [];
  };
  /** Entre los parecidos, BE también dice el nombre que se parece: solo cuenta si lleva lo escrito. */
  const porOtroNombre = deBe.filter((r) => r.matchedAlternativeName !== null && loDice(r.matchedAlternativeName, buscado)).flatMap(conSuOtroNombre);
  if (porLoQueSeVe.length + porOtroNombre.length > 0) return { encontrados: [...porLoQueSeVe, ...porOtroNombre], sonParecidos: false };
  const enOtraParte = siNo ? todos.filter((e) => loDice(siNo(e), buscado)) : [];
  return enOtraParte.length > 0 ? { encontrados: enOtraParte, sonParecidos: false } : { encontrados: deBe.flatMap(conSuOtroNombre), sonParecidos: true };
}
