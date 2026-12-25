/**
 * Cómo se dice lo que se encontró, sin React: lo mismo en todas las listas donde se busca (`test/nuevo-encontrados.test.mjs`).
 * - **Nada se da por hecho antes de tiempo.** Lo que ya está acá se ve en el acto, y BE suma los que tienen otro nombre: recién cuando
 *   contesta se dice que nada se llama así.
 * - **Lo que no se pudo leer no es cero:** no se dice cuántos hay, ni que no hay ninguno. El porqué lo dice un aviso, con cómo
 *   reintentar.
 * - **Sin ninguno a la vista se dice por qué,** y qué se puede hacer desde acá.
 */
export interface LoQueHay {
  /** Lo escrito. Vacío: no se busca nada. */
  readonly buscado: string;
  readonly leyendo: boolean;
  /** BE todavía no contestó. */
  readonly preguntando: boolean;
  /** No se le pudo preguntar a BE. */
  readonly sinRespuesta: boolean;
  /** Ninguno lleva lo escrito: son los que más se le parecen. */
  readonly sonParecidos: boolean;
  /** Cuánto se pudo leer de la parte que se mira. */
  readonly leido: 'todo' | 'parte' | 'nada';
  /** Cuántos quedan con todo lo elegido. */
  readonly quedan: number;
  /** Cuántos quedarían sin los filtros. */
  readonly sinFiltros: number;
  /** Cuántos hay en «Todos»; `null` si es la parte que se mira. */
  readonly enTodos: number | null;
}

/** Acá no hay ninguno que se llame así, y BE todavía puede saber de otro nombre. */
export const seEspera = (h: Pick<LoQueHay, 'sonParecidos' | 'preguntando'>): boolean => h.sonParecidos && h.preguntando;

export interface ComoSeDice {
  readonly titulo: string;
  /** Los que se ven no se llaman así: se dice arriba de ellos. */
  readonly hayParecidos: boolean;
  /** Lo que escucha quien no ve la pantalla: una vez, cuando ya se sabe. */
  readonly seOye: string;
}
/**
 * `cuenta`: «3 ejercicios de dorsal ancho con «remo»». `laParte`: cómo se llama lo que se mira, si no se sabe cuántos hay.
 * `enFemenino`: lo que se cuenta son «las recetas», y no «los ejercicios».
 */
export function comoSeDice(
  h: LoQueHay,
  { cuenta, laParte, enCuantos, enFemenino = false }: { readonly cuenta: string; readonly laParte: string; readonly enCuantos: (n: number) => string; readonly enFemenino?: boolean },
): ComoSeDice {
  const titulo = seEspera(h)
    ? `Buscando «${h.buscado}»…`
    : h.sonParecidos
      ? `${h.sinRespuesta ? 'No pudimos buscar' : 'Nada se llama'} «${h.buscado}»`
      : h.leido === 'nada' && h.quedan === 0
        ? laParte
        : `${cuenta}${h.leido === 'todo' ? '' : `, de ${enFemenino ? 'las' : 'los'} que se leyeron`}`;
  const hayParecidos = h.sonParecidos && !h.preguntando && h.quedan > 0;
  return { titulo, hayParecidos, seOye: h.leyendo || h.preguntando ? '' : hayParecidos ? `${titulo}. ${enCuantos(h.quedan)}${queSeParecen(h.quedan)}.` : titulo };
}
export const queSeParecen = (n: number): string => ` que se le ${n === 1 ? 'parece' : 'parecen'}`;

/** « con «palta» y esos filtros», para el final de la cuenta. */
export function conQue(buscado: string, conFiltros: boolean): string {
  const cosas = [buscado ? `«${buscado}»` : null, conFiltros ? 'esos filtros' : null].filter((x) => x !== null);
  return cosas.length > 0 ? ` con ${cosas.join(' y ')}` : '';
}

export type PorQueNoHay = 'los-filtros' | 'esta-vacia' | 'no-se-leyo' | 'faltan-leer' | 'esta-en-todos' | 'otra-palabra';
/** `null`: hay alguno, todavía no se sabe, o ya lo dice el aviso de que no se pudo buscar. */
export function porQueNoHay(h: LoQueHay): PorQueNoHay | null {
  if (h.leyendo || h.quedan > 0 || seEspera(h) || (h.sonParecidos && h.sinRespuesta)) return null;
  if (h.sinFiltros > 0) return 'los-filtros';
  if (!h.buscado) return h.leido === 'todo' ? 'esta-vacia' : h.leido === 'nada' ? 'no-se-leyo' : 'faltan-leer';
  return h.enTodos ? 'esta-en-todos' : 'otra-palabra';
}
