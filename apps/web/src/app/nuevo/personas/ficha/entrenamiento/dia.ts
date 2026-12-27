/**
 * Un día de entrenamiento abierto, sin React ni red (`test/nuevo-entrenamiento-registros.test.mjs`): lo indicado de cada ejercicio, en
 * qué series se apartó, las aproximaciones y cuánto duró. Las palabras de cada serie son las del dominio (`componerLasSesiones`).
 */
import { compararEjecucion, duracionParaMostrar, enumerarZonas, numero, type EjecucionDeEntrenamiento, type EjercicioDeSesion, type FilaDeSesion, type IdentidadDeVersiones, type Prescripcion, type SerieDeSesion, type SerieEjecutadaApi, type TiemposDeSesion } from '@be/domain';
import { loIndicado } from '../general/dia';
import { loDelPlan } from '../general/entrenamiento';
import type { EjercicioHecho, SesionHecha } from './lectura';

export interface EjercicioDelDia {
  readonly hecho: EjercicioHecho;
  /** Serie por serie frente a lo indicado; `null` si la sesión no se hizo. */
  readonly comparado: EjercicioDeSesion | null;
  /** Las aproximaciones que registró: se ven aparte y no cuentan. */
  readonly aproximaciones: readonly SerieEjecutadaApi[];
  readonly indicado: string | null;
  /** Lo que el profesional le escribió a ese ejercicio en el plan. */
  readonly nota: string | null;
}

/** «RIR 2» queda como está: es una sigla. */
const minuscula = (t: string): string => (/^\p{Lu}{2}/u.test(t) ? t : `${t.charAt(0).toLocaleLowerCase('es')}${t.slice(1)}`);
/** «Serie 2», «Series 1 y 3». */
export const queSeries = (numeros: readonly number[]): string => `${numeros.length === 1 ? 'Serie' : 'Series'} ${enumerarZonas(numeros.map((n) => numero(n)))}`;

/** Las series que dicen lo mismo, juntas y en su orden. `null`, esa no dice nada. */
export function agrupar(series: readonly SerieDeSesion[], dice: (s: SerieDeSesion) => string | null): { readonly numeros: number[]; readonly texto: string }[] {
  const grupos = new Map<string, number[]>();
  for (const s of series) {
    const texto = dice(s);
    if (texto) grupos.set(texto, [...(grupos.get(texto) ?? []), s.numero]);
  }
  return [...grupos].map(([texto, numeros]) => ({ numeros, texto }));
}

/** «8–10 rep., RIR 2» → « de 8 a 10, RIR 2»: con las series iguales se dice como en el resto de la ficha. */
const comoEnElPlan = (texto: string): string => (/^\d+(–\d+)? rep\./.test(texto) ? ` de ${texto.replace(/^(\d+)(?:–(\d+))? rep\./, (_, desde: string, hasta?: string) => (hasta ? `${desde} a ${hasta}` : desde))}` : `, ${minuscula(texto)}`);

/** «Indicado: 3 series de 8 a 10, RIR 2.»; si no eran iguales, las que coinciden van juntas. */
export function loQueSeIndico(p: Prescripcion, comparado: EjercicioDeSesion | null): string | null {
  const delPlan = loDelPlan(p);
  const planificadas = comparado?.series.filter((s) => s.estado !== 'ADICIONAL') ?? [];
  if (delPlan.esCardio || planificadas.length === 0) return loIndicado(delPlan);
  // Sin la carga y el RIR indicados a mano, el dominio lo dice en cada serie: acá sobra, porque el día ya avisa una vez si no se pudieron leer.
  const grupos = agrupar(planificadas, (s) => s.indicado.replace(/ · la carga y el \S+ no se pudieron leer$/, '').replaceAll(' · ', ', ').replace(/(\d)\s(kg|lb)\b/g, '$1\u00a0$2'));
  const series = grupos.length === 1 ? `${numero(planificadas.length)} ${planificadas.length === 1 ? 'serie' : 'series'}${comoEnElPlan(grupos[0]!.texto)}` : grupos.map((g) => `${minuscula(queSeries(g.numeros))}, ${minuscula(g.texto)}`).join('; ');
  // Las repeticiones y el RIR ya están dichos serie por serie: acá, lo demás.
  const loDemas = loIndicado({ ...delPlan, series: 0, reps: null, segundos: null, rir: null })?.replace(/^Indicado: /, '').replace(/\.$/, '');
  return `Indicado: ${[series, loDemas].filter(Boolean).join(grupos.length === 1 ? ', ' : '; ').replace(/\.$/, '')}.`;
}

const enPalabras = (texto: string): string =>
  texto
    .split(' · ')
    .map((t) => t.replace(/^Rep\.: /, 'repeticiones ').replace(/^Carga: /, 'carga ').replace(/^(RIR|RPE): /, '$1 '))
    .join(', ');
/** En qué series se apartó de lo indicado, o qué dato falta: «Serie 3: repeticiones por debajo.» Sin nada que decir, ninguna. */
export function enQueSeAparto(comparado: EjercicioDeSesion | null): string[] {
  if (!comparado) return [];
  return agrupar(comparado.series, (s) => {
    const partes = [s.conDiferencia || s.conDatoSinRegistrar ? enPalabras(s.frente) : null, s.frenteDeLaCarga ? enPalabras(s.frenteDeLaCarga) : null].filter(Boolean);
    return partes.length > 0 ? partes.join(', ') : null;
  }).map((g) => `${queSeries(g.numeros)}: ${g.texto}.`);
}

/** Lo que hay que saber para leer las series: cuáles faltan, cuáles agregó y cuáles marcó sin escribir. */
export function lasAclaraciones(comparado: EjercicioDeSesion | null): string[] {
  if (!comparado) return [];
  const conEstado = (estado: SerieDeSesion['estado']) => comparado.series.filter((s) => s.estado === estado).map((s) => s.numero);
  const [faltan, deMas, marcadas, corregidas] = [conEstado('SIN_REGISTRAR'), conEstado('ADICIONAL'), comparado.series.filter((s) => s.comoElPlan).map((s) => s.numero), comparado.series.filter((s) => s.corregida).map((s) => s.numero)];
  return [
    comparado.aviso,
    faltan.length > 0 && faltan.length < comparado.series.length ? `${queSeries(faltan)}: sin registrar.` : null,
    deMas.length > 0 ? `${queSeries(deMas)}: ${deMas.length === 1 ? 'no estaba indicada' : 'no estaban indicadas'}.` : null,
    marcadas.length > 0 ? `${queSeries(marcadas)}: ${marcadas.length === 1 ? 'la marcó como hecha' : 'las marcó como hechas'}, con los números del plan.` : null,
    corregidas.length > 0 ? `${queSeries(corregidas)}: ${corregidas.length === 1 ? 'corregida' : 'corregidas'} después.` : null,
  ].filter((t): t is string => t !== null);
}

export function ejerciciosDelDia(x: EjecucionDeEntrenamiento, sesion: SesionHecha, fila: FilaDeSesion, versiones: IdentidadDeVersiones): EjercicioDelDia[] {
  const comparaciones = compararEjecucion(x, versiones);
  return sesion.ejercicios.flatMap((hecho): EjercicioDelDia[] => {
    const c = comparaciones.find((y) => y.prescriptionId === hecho.prescriptionId);
    if (!c) return [];
    const comparado = fila.ejercicios.find((e) => e.prescriptionId === hecho.prescriptionId) ?? null;
    return [{ hecho, comparado, aproximaciones: c.calentamiento.flatMap((s) => (s.registrada ? [s.registrada] : [])), indicado: loQueSeIndico(c.prescripcion, comparado), nota: c.nota?.trim() || null }];
  });
}

/** «Duró 52:10, con 04:00 de pausas». `null`: no usó el reloj de la app, o no lo cerró. */
export function cuantoDuro(t: Pick<TiemposDeSesion, 'state' | 'session'>): string | null {
  if (t.state === 'NOT_STARTED') return null;
  const { elapsed, pauses } = t.session;
  if (elapsed.ms === null) return 'Empezó el reloj de la sesión y no lo cerró: no se sabe cuánto duró';
  const pausas = pauses.ms ? `, con ${duracionParaMostrar(pauses.ms)} de pausas` : '';
  return `Duró ${duracionParaMostrar(elapsed.ms)}${elapsed.quality === 'ESTIMATED' ? ' (estimado)' : ''}${pausas}`;
}
