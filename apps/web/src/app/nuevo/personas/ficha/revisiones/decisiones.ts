/**
 * La bitácora: cada decisión que se tomó con alguien, por qué y cómo siguió. Sin React ni red (`test/nuevo-revisiones-bitacora.test.mjs`).
 * - **Sale solo de lo que BE guarda:** las revisiones, las versiones del objetivo y las del plan. Una revisión y lo que dejó son una sola
 *   decisión, y se juntan por sus identificadores, nunca por la fecha. Lo que se hizo sin una revisión también está, y lo dice.
 * - **«Cómo siguió» son hechos de después,** contados desde que rigió hasta la siguiente que cambió algo en su área. Que vengan después
 *   no quiere decir que pasaron por eso: no se dice.
 * - **Una sin aplicar todavía no cambió nada:** no se cuenta entre los cambios ni se le mide qué pasó.
 */
import { cantidad, diasEntreFechas, numero, sumarDias, type PuntoAnalitico } from '@be/domain';
import { AREAS_CON_REVISION, nombreDelResultado, type AreaConRevision, type RevisionHecha, type Seguimiento, type VersionDelObjetivo, type VersionDelPlan } from './lectura';
import { deQueAQue, diasConRegistros, elEscalonDe, enSuUnidad, mediaDelPeriodo, type EjercicioQueSeMira, type Escalon, type PuntoDeLaLinea } from './series';
import { adentro, cuantoDura, cuantoTiempo, elDiaCorto, type Tramo } from './tiempo';

const JUNTO = '\u00a0';

export interface Decision {
  /** El de su revisión o, sin una, el de lo que se creó. */
  readonly id: string;
  readonly area: AreaConRevision;
  /** Cuándo se tomó. */
  readonly instante: string;
  readonly dia: string;
  readonly que: 'comienzo' | 'cambio' | 'igual' | 'cierre' | 'sin-aplicar';
  readonly titulo: string;
  readonly revision: RevisionHecha | null;
  readonly objetivo: { readonly version: VersionDelObjetivo; readonly antes: VersionDelObjetivo | null } | null;
  readonly plan: VersionDelPlan | null;
  /** Desde qué día rige lo que dejó. `null`: todavía nada (sin aplicar, o con el plan en borrador). */
  readonly desde: string | null;
  /** El último día antes de la que siguió en su área; `null`, sigue siendo la última. */
  readonly hasta: string | null;
}
export const cambioAlgo = (d: Pick<Decision, 'que'>): boolean => d.que === 'comienzo' || d.que === 'cambio' || d.que === 'cierre';

function tituloDe(que: Decision['que'], area: AreaConRevision, revision: RevisionHecha | null, objetivo: Decision['objetivo'], plan: VersionDelPlan | null): string {
  if (revision && !cambioAlgo({ que })) return nombreDelResultado(revision);
  const [kcal, antes] = [objetivo?.version.kcal ?? null, objetivo?.antes?.kcal ?? null];
  if (kcal !== null) {
    const son = `${numero(kcal)}${JUNTO}kcal por día`;
    if (que === 'comienzo') return `Empezar con ${son}`;
    return antes === null ? `Pasar a ${son}` : antes === kcal ? `Otro reparto, con las mismas ${numero(kcal)}${JUNTO}kcal` : `De ${numero(antes)} a ${son}`;
  }
  if (que === 'comienzo') return area === 'nutricion' ? 'Empezar el plan de comidas' : 'Empezar el plan de entrenamiento';
  if (plan) return plan.numero === null ? 'Preparar una versión nueva del plan' : `Pasar a la versión ${numero(plan.numero)} del plan`;
  return objetivo ? 'Cambiar el objetivo' : revision ? nombreDelResultado(revision) : 'Cambiar el plan';
}

/** Las de un área, de la más vieja a la más nueva. Sin las versiones (no se pudieron leer), las revisiones igual están. */
export function lasDeUnArea({ area, revisiones }: Seguimiento, rigio: { readonly planes: readonly VersionDelPlan[]; readonly objetivos: readonly VersionDelObjetivo[] } | null): Decision[] {
  const planes = rigio?.planes.filter((p) => p.dia !== null) ?? [];
  const objetivos = rigio?.objetivos ?? [];
  const conSuAnterior = (version: VersionDelObjetivo | undefined): Decision['objetivo'] => (version ? { version, antes: objetivos.find((o) => o.id === version.anteriorId) ?? null } : null);
  const armar = (d: Omit<Decision, 'titulo' | 'hasta' | 'desde'>): Decision => ({
    ...d,
    titulo: tituloDe(d.que, area, d.revision, d.objetivo, d.plan),
    // Lo que rige es la versión del plan, desde que se activó. Un borrador todavía no rige.
    desde: d.que === 'sin-aplicar' ? null : d.plan ? d.plan.dia : (d.objetivo?.version.dia ?? d.revision?.aplicada?.dia ?? d.dia),
    hasta: null,
  });
  const deRevisiones = revisiones.map((r) => {
    const { aplicada: a } = r;
    return armar({
      id: r.id,
      area,
      instante: r.instante,
      dia: r.dia,
      que: !a ? 'sin-aplicar' : a.cerro ? 'cierre' : a.planId || a.objetivoId ? 'cambio' : 'igual',
      revision: r,
      objetivo: conSuAnterior(objetivos.find((o) => o.id === a?.objetivoId)),
      plan: rigio?.planes.find((p) => p.planId === a?.planId) ?? null,
    });
  });

  // Lo que no salió de una revisión: el comienzo, y lo que se cambió por afuera.
  const [deEllasP, deEllasO] = [new Set(revisiones.map((r) => r.aplicada?.planId)), new Set(revisiones.map((r) => r.aplicada?.objetivoId))];
  const sueltos = planes.filter((p) => !deEllasP.has(p.planId));
  const conObjetivo = objetivos
    .filter((o) => !deEllasO.has(o.id))
    .map((o) => {
      const plan = sueltos.filter((p) => p.objetivoId === o.id).at(-1) ?? null;
      const antes = plan?.activatedAt && plan.activatedAt < o.instante;
      return armar({ id: o.id, area, instante: antes ? (plan.activatedAt as string) : o.instante, dia: antes ? (plan.dia as string) : o.dia, que: o.anteriorId === null ? 'comienzo' : 'cambio', revision: null, objetivo: conSuAnterior(o), plan });
    });
  const yaEstan = new Set(conObjetivo.map((d) => d.plan?.planId));
  const soloPlan = sueltos
    .filter((p) => !yaEstan.has(p.planId))
    .map((p) => armar({ id: p.planId, area, instante: p.activatedAt as string, dia: p.dia as string, que: p.predecessorPlanId === null && !conObjetivo.some((d) => d.que === 'comienzo') ? 'comienzo' : 'cambio', revision: null, objetivo: null, plan: p }));

  const todas = [...deRevisiones, ...conObjetivo, ...soloPlan].sort((a, b) => a.instante.localeCompare(b.instante) || a.id.localeCompare(b.id));
  return todas.map((d, i) => {
    // De un cambio, hasta el próximo cambio; de un «Mantener», hasta la próxima que rigió: es lo que se volvió a mirar.
    const sigue = todas.slice(i + 1).find((x) => x.desde !== null && (cambioAlgo(x) || !cambioAlgo(d)));
    const fin = sigue?.desde && d.desde ? sumarDias(sigue.desde, -1) : null;
    return { ...d, hasta: fin !== null && d.desde !== null && fin < d.desde ? d.desde : fin };
  });
}
export const lasDecisiones = (areas: readonly Decision[][]): Decision[] => areas.flat().sort((a, b) => a.instante.localeCompare(b.instante) || AREAS_CON_REVISION.indexOf(a.area) - AREAS_CON_REVISION.indexOf(b.area) || a.id.localeCompare(b.id));

/** El número de cada una que cambió algo, desde la primera. */
export const numerosDe = (decisiones: readonly Decision[]): ReadonlyMap<string, number> => new Map(decisiones.filter(cambioAlgo).map((d, i) => [d.id, i + 1]));

/** Una marca del dibujo, para quien no lo ve: «Decisión 3, 16 may: De 2.050 a 1.600 kcal por día». */
export const decisionEnPalabras = (d: Pick<Decision, 'que' | 'dia' | 'titulo'>, numeroDeOrden: number | null, hoy: string): string => `${numeroDeOrden === null ? '' : `Decisión ${numeroDeOrden}, `}${elDiaCorto(d.dia, hoy)}: ${d.titulo}${d.que === 'sin-aplicar' ? ', sin aplicar' : ''}`;

/** Lo que se escribió ese día: el porqué del objetivo nuevo y el de la revisión, sin repetir. */
export const porQueDe = ({ objetivo, revision }: Pick<Decision, 'objetivo' | 'revision'>): string[] => [...new Set([objetivo?.version.porQue, revision?.porQue].filter((t): t is string => !!t))];

// ─── Cómo siguió ──────────────────────────────────────────────────────────────────────────────

/** Desde que rigió hasta la que siguió, o hasta hoy. */
export const suTramo = (d: Pick<Decision, 'desde' | 'hasta'>, hoy: string): Tramo | null => (d.desde === null || d.desde > hoy ? null : { desde: d.desde, hasta: d.hasta ?? hoy });
/** «12 semanas, hasta la que siguió», «4 meses, hasta hoy». */
export const cuantoDuro = (d: Pick<Decision, 'desde' | 'hasta'>, hoy: string): string | null => {
  const tramo = suTramo(d, hoy);
  return tramo && `${cuantoTiempo(diasEntreFechas(tramo.desde, tramo.hasta) + 1)}, hasta ${d.hasta === null ? 'hoy' : 'la que siguió'}`;
};
/** De cuánto venía y en cuánto quedó una medida en un tramo: parte de la última de antes o, si no hay, de la primera de adentro. */
export function deDondeADonde(puntos: readonly PuntoDeLaLinea[], tramo: Tramo): readonly [PuntoDeLaLinea, PuntoDeLaLinea] | null {
  const deAdentro = puntos.filter((p) => adentro(tramo, p.dia));
  const ultima = deAdentro.at(-1);
  const primera = puntos.filter((p) => p.dia <= tramo.desde).at(-1) ?? deAdentro[0];
  return primera && ultima ? [primera, ultima] : null;
}
/** «−2,6 kg», «+5 kg», «igual». `null`: no se volvió a medir. */
export function cuantoCambio(puntos: readonly PuntoDeLaLinea[], tramo: Tramo, unidad: string): string | null {
  const va = deDondeADonde(puntos, tramo);
  if (!va || va[0] === va[1]) return null;
  // Sin el ruido de restar decimales: 64,1 menos 66,2 es −2,1.
  const cambio = Number((va[1].valor - va[0].valor).toFixed(2));
  return cambio === 0 ? 'igual' : `${cambio > 0 ? '+' : ''}${cantidad(cambio, unidad).replace(' ', JUNTO)}`;
}

/** Lo que se leyó de ese tiempo. `null`: no se leyó, o no se ve; lo que falta no se dice como si no hubiera. */
export interface LoDeEseTiempo {
  readonly kcal: { readonly puntos: readonly PuntoAnalitico[]; readonly objetivo: readonly Escalon[] } | null;
  readonly peso: readonly PuntoDeLaLinea[] | null;
  readonly sesiones: readonly { readonly dia: string; readonly hecha: boolean }[] | null;
  readonly carga: { readonly puntos: readonly PuntoDeLaLinea[]; readonly ejercicio: EjercicioQueSeMira } | null;
}
export function comoSiguio(d: Decision, { kcal, peso, sesiones, carga }: LoDeEseTiempo, hoy: string): string[] {
  if (d.que === 'sin-aplicar') return ['Todavía no cambió nada: falta aplicarla.'];
  const tramo = suTramo(d, hoy);
  if (!tramo) return d.plan ? ['La versión del plan que dejó sigue en borrador: todavía no rige.'] : [];
  if (d.area === 'entrenamiento') {
    const suyas = sesiones?.filter((s) => adentro(tramo, s.dia)) ?? null;
    const [hechas, no] = [suyas?.filter((s) => s.hecha).length ?? 0, suyas?.filter((s) => !s.hecha).length ?? 0];
    const va = carga ? deDondeADonde(carga.puntos, tramo) : null;
    return [
      ...(suyas ? [`Hizo ${numero(hechas)} ${hechas === 1 ? 'sesión' : 'sesiones'}${no > 0 ? ` y anotó ${numero(no)} como no ${no === 1 ? 'realizada' : 'realizadas'}` : ''}.`] : []),
      ...(carga ? [va ? `${carga.ejercicio.nombre}, primera serie: ${deQueAQue(va, carga.ejercicio.unidad)}.` : `No hay carga anotada de ${enMinuscula(carga.ejercicio.nombre)}.`] : []),
    ];
  }
  const dias = kcal ? diasConRegistros(kcal.puntos, tramo) : null;
  const media = kcal ? mediaDelPeriodo(kcal.puntos, tramo, hoy) : null;
  // El que dejó o, si no tocó el objetivo, el que regía al empezar: el del último día puede ser ya el de la que siguió.
  const objetivo = d.objetivo?.version.kcal ?? (kcal ? (elEscalonDe(kcal.objetivo, tramo.desde)?.valor ?? null) : null);
  const va = peso ? deDondeADonde(peso, tramo) : null;
  return [
    ...(dias ? [dias.con === 0 ? 'No hay comidas registradas en ese tiempo.' : `Registró comidas ${numero(dias.con)} de ${numero(dias.de)} ${dias.de === 1 ? 'día' : 'días'}.`] : []),
    ...(media && dias && dias.con > 0 ? [media.media === null ? 'No hay cuatro días con todo registrado: sin eso no hay una media.' : `De media, ${enSuUnidad(media.media, 'ENERGY')} por día${objetivo === null ? '' : `; el objetivo, ${numero(objetivo)}`}.`] : []),
    ...(peso ? [!va ? 'Sin una toma en ese tiempo.' : va[0].valor === va[1].valor ? `El peso siguió en ${cantidad(va[1].valor, 'kg').replace(' ', JUNTO)}.` : `El peso pasó de ${numero(va[0].valor)} a ${cantidad(va[1].valor, 'kg').replace(' ', JUNTO)}.`] : []),
  ];
}
const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

// ─── La frase de arriba ───────────────────────────────────────────────────────────────────────

/** «Un año y 6 decisiones. El peso pasó de 70 a 63,5 kg; sentadilla trasera con barra, de 40 a 50 kg.» */
export function laFrase(cuantas: number, tramo: Tramo, peso: readonly PuntoDeLaLinea[] | null, carga: LoDeEseTiempo['carga']): { readonly cuanto: string; readonly decisiones: string; readonly despues: string } {
  const dice = (puntos: readonly PuntoDeLaLinea[], unidad: string): string | null => {
    const suyos = puntos.filter((p) => adentro(tramo, p.dia));
    return suyos.length > 1 && suyos[0]?.valor !== suyos.at(-1)?.valor ? deQueAQue(suyos, unidad) : null;
  };
  const [delPeso, deLaCarga] = [peso ? dice(peso, 'kg') : null, carga ? dice(carga.puntos, carga.ejercicio.unidad) : null];
  const medidas = [delPeso ? `el peso pasó ${delPeso}` : null, deLaCarga && carga ? `${enMinuscula(carga.ejercicio.nombre)}${delPeso ? ',' : ' pasó'} ${deLaCarga}` : null].filter((x) => x !== null).join('; ');
  return { cuanto: `${cuantoDura(tramo)} y `, decisiones: cuantas === 1 ? 'una decisión' : cuantas === 0 ? 'ninguna decisión que cambiara algo' : `${numero(cuantas)} decisiones`, despues: medidas ? `. ${medidas.charAt(0).toUpperCase()}${medidas.slice(1)}.` : '.' };
}
