/**
 * Qué lleva un plato de lo que la persona contestó que no puede o no quiere comer, sin React (`test/nuevo-mesa-comidas-cuidado.test.mjs`).
 * - **Las alergias y las intolerancias, con la regla de BE** (`lo-que-la-persona-evita.ts`, DL-259), la misma del editor anterior: mira
 *   el nombre de cada alimento y no la etiqueta. Que no haya aviso no es una aprobación.
 * - **Lo que no come, con la regla de cada opción del formulario** (`lo-que-no-come.ts`): «Pescado» marca la merluza. Lo escrito a mano,
 *   por su nombre; la franja de arriba lo dice siempre entero.
 * - Es un hecho. Qué hacer con él lo decide el profesional: nada de esto impide activar.
 */
import { avisosDelAlimento, COPY_LO_QUE_EVITA, enumerarZonas, esDeLoQueNoCome, loQueEvitaSegunElFormulario, palabrasDelAlimento, type AvisoDelAlimento, type FormularioEnElContexto, type GrupoDeAlimento, type LoQueEvita } from '@be/domain';
import type { LoCitado, ProblemaDicho } from './borrador';
import { nombreDeLaOpcion, nombreDelDia, type Estructura, type Opcion } from './estructura';
import { nombreDeLaComida } from '../../../pro/advisees/nutrition/rangos';
import { estiloEscritoAMano, loQueLleva, respuestaA } from './lo-que-no-come';

export interface LoQueSeCuida {
  /** `null`: no contestó si tiene alergias o intolerancias, o todavía no se leyó. */
  readonly evita: readonly LoQueEvita[] | null;
  readonly noCome: readonly string[];
  /** Los grupos que su estilo deja afuera. */
  readonly afuera: readonly GrupoDeAlimento[];
  /** De las dos preguntas, las que no contestó cuando la otra sí. */
  readonly sinContestar: readonly ('alergias' | 'intolerancias')[];
  /** Un estilo escrito a mano: BE no sabe qué deja afuera. */
  readonly estiloAMano: string | null;
}
export const NADA_QUE_CUIDAR: LoQueSeCuida = { evita: null, noCome: [], afuera: [], sinContestar: [], estiloAMano: null };

/** Dijo que sí, y no a qué: no hay nada con qué mirar un alimento. */
const sinDecirCual = (e: LoQueEvita): boolean => e.familias.length === 0 && e.palabras.length === 0 && e.enSusPalabras === null;

/** Lo que no se sabe o BE no puede mirar solo. Va siempre antes de «ningún nombre coincide»: sin esto, ese renglón da por revisado lo que no se revisó. */
export function loQueFaltaSaber(c: LoQueSeCuida): readonly string[] {
  return [
    c.evita === null ? 'No contestó si tiene alergias o intolerancias.' : c.sinContestar.length > 0 ? `No contestó si tiene ${enumerarZonas(c.sinContestar)}.` : '',
    c.evita?.some(sinDecirCual) ? `Dijo que tiene ${c.evita.some((e) => sinDecirCual(e) && e.motivo === 'ALERGIA') ? 'una alergia' : 'algo que evitar'}, y no a qué alimento. Preguntale antes de activar el plan.` : '',
    c.evita?.some((e) => e.sinGrupo && !sinDecirCual(e)) ? COPY_LO_QUE_EVITA.sinGrupo : '',
    c.estiloAMano ? `Su estilo lo escribió con sus palabras y BE no lo compara: «${c.estiloAMano}».` : '',
  ].filter(Boolean);
}

/**
 * Lo que se dice cuando ningún plato tiene aviso. Que no haya avisos porque no contestó no es lo mismo que haber mirado el plan: «coincide
 * con lo que contestó», sin una respuesta, daría por revisado lo que no se revisó. `comparo`: había contra qué mirar.
 */
export function sinAvisos(c: LoQueSeCuida): { readonly texto: string; readonly comparo: boolean } {
  const comparo = (c.evita?.some((e) => e.familias.length > 0 || e.palabras.length > 0) ?? false) || c.noCome.length > 0 || c.afuera.length > 0;
  const falta = loQueFaltaSaber(c).length > 0;
  if (comparo) return { texto: falta ? 'Con lo demás que contestó, ningún nombre del plan coincide.' : 'Ningún nombre del plan coincide con lo que contestó.', comparo };
  return { texto: falta ? 'El plan no se pudo comparar con nada: miralo a mano antes de activarlo.' : 'No nombró nada que tenga que evitar.', comparo };
}

/** El grupo de las carnes no dice de qué color son: con «Sin carnes rojas» se miran por su nombre, con la regla de esas opciones. */
const CARNES_ROJAS = ['Carne vacuna', 'Cerdo'] as const;

export function loQueSeCuida(formularios: readonly FormularioEnElContexto[], afuera: readonly GrupoDeAlimento[]): LoQueSeCuida {
  const [no, estilo] = [respuestaA(formularios, 'nut_alimentos_no'), respuestaA(formularios, 'nut_estilo')];
  const dichos = no?.answer.type === 'FOODS' ? no.answer.foods.map((f) => f.name.trim()).filter(Boolean) : [];
  const rojas = estilo?.answer.type === 'CHOICE' && estilo.answer.option === 'sin_carnes_rojas' ? CARNES_ROJAS : [];
  const evita = loQueEvitaSegunElFormulario(formularios);
  const sinContestar = evita === null ? [] : (['alergias', 'intolerancias'] as const).filter((q) => !respuestaA(formularios, `nut_${q}`));
  return { evita, noCome: [...new Set([...dichos, ...rojas])], afuera, sinContestar, estiloAMano: estiloEscritoAMano(formularios) };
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
  const sinDecir = alimentos.filter((a) => a.group === null || !c.afuera.includes(a.group));
  const yaDicho = new Set(avisos.flatMap((a) => palabrasDelAlimento(a.que)));
  const noCome = c.noCome.filter((n) => !palabrasDelAlimento(n).every((p) => yaDicho.has(p)) && sinDecir.some((a) => esDeLoQueNoCome(n, a)));
  if (noCome.length > 0) dichos.push(`No come ${enumerarZonas(noCome.map(enMinuscula))}`);
  return dichos.length > 0 ? { texto: dichos.join('. '), serio: avisos.some((a) => a.grado === 'TIENE') } : null;
}

/**
 * Lo que no deja saber si un plato lleva algo que no come: todavía no se leyó qué lleva, o de un alimento no se sabe de qué grupo es y su
 * estilo deja grupos afuera. `null`: se pudo mirar todo. Un plato sin mirar no es un plato sin nada de eso.
 */
export function queNoSeSabe(alimentos: readonly DeQueEs[], c: LoQueSeCuida): string | null {
  if (alimentos.length === 0) return 'Todavía no se sabe qué lleva';
  const sinGrupo = c.afuera.length > 0 ? alimentos.find((a) => a.group === null) : undefined;
  return sinGrupo ? `Fijate si puede comer ${enMinuscula(sinGrupo.name)}` : null;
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
