/**
 * Lo que hizo una persona entrenando, sin React ni red (`test/nuevo-entrenamiento-lectura.test.mjs`): qué hizo en cada sesión, cómo
 * cambió cada ejercicio y qué músculos trabajó.
 * - **Se mira lo que rige:** si una sesión se corrigió, sus series son las corregidas (`compararEjecucion`, la cuenta del dominio).
 * - **La carga de un ejercicio en una sesión** es la de su serie más pesada; a igual carga, la de más repeticiones o la más larga
 *   (`leGana`, la misma cuenta que un ejercicio abierto). Las aproximaciones no cuentan.
 * - **Lo que falta no es cero.** Una serie sin registrar, un ejercicio que se anotó en una frase o una sesión que no se hizo no suman
 *   ni bajan nada: se dicen.
 * - **Un número no es un juicio.** Que la carga suba o baje se dice igual, sin color ni adjetivo.
 */
import { cardioDe, compararEjecucion, diasEntreFechas, distribucionPorMusculo, identidadDeVersiones, numero, registroVigente, sumarDias, type ComparacionDeEjercicio, type EjecucionDeEntrenamiento, type SerieEjecutadaApi } from '@be/domain';
import { diaDelAnioEnCurso, nombreDelDiaDeLaSemana } from '../../../../../lib/formato';
import type { Nivel } from '../../../piezas/cuerpo';
import { nivelDeLaSemana, type EjercicioLeido, type ZonasDeLosEjercicios } from '../../../plantillas/lectura';

// ─── Lo hecho, sesión por sesión ──────────────────────────────────────────────────────────────

export type Unidad = 'kg' | 'lb';
export interface SerieHecha {
  /** Su número entre las que cuentan: 1, 2, 3. */
  readonly numero: number;
  readonly carga: { readonly value: number; readonly unit: Unidad } | null;
  readonly repeticiones: number | null;
  readonly rir: number | null;
  readonly segundos: number | null;
}
export interface EjercicioHecho {
  /** Único en su sesión. */
  readonly prescriptionId: string;
  /** Cuál es, en todas las sesiones (`exerciseKey`): `e:…` del catálogo o, si no se sabe de cuál es esa versión, `v:…`. */
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  /** El que estaba indicado, si hizo otro. */
  readonly enLugarDe: string | null;
  /** El ejercicio indicado (`exerciseId`): el mismo que hizo, salvo que lo haya cambiado. */
  readonly indicado: string;
  /** Cuántas series tenía indicadas, sin las aproximaciones. Un cardio no lleva. */
  readonly indicadas: number;
  readonly series: readonly SerieHecha[];
  /** «15 minutos de caminata»: lo que escribió, si lo anotó en una frase. */
  readonly enUnaFrase: string | null;
  /** Falso: ese día no registró nada de él. */
  readonly registrado: boolean;
}
export interface SesionHecha {
  readonly id: string;
  readonly fecha: string;
  readonly ocurrio: string;
  readonly nombre: string;
  readonly planId: string;
  /** Cuál es, entre las del plan. */
  readonly sessionId: string;
  readonly hecha: boolean;
  /** Avisó que no la hizo. Si no es ninguna de las dos, su registro tiene correcciones que se contradicen: no se sabe. */
  readonly noPudo: boolean;
  readonly motivo: string | null;
  readonly ejercicios: readonly EjercicioHecho[];
}

const unaSerie = (numeroDeSerie: number, s: SerieEjecutadaApi): SerieHecha => ({
  numero: numeroDeSerie,
  carga: s.load ? { value: s.load.value, unit: s.load.unit } : null,
  repeticiones: s.completedRepetitions,
  rir: s.rir,
  segundos: s.durationSeconds ?? null,
});

export const claveDelHecho = (c: Pick<ComparacionDeEjercicio, 'realizado' | 'prescripto'>): string =>
  !c.realizado ? `e:${c.prescripto.exerciseId}` : c.realizado.exerciseId ? `e:${c.realizado.exerciseId}` : `v:${c.realizado.exerciseVersionId}`;

function unEjercicio(c: ComparacionDeEjercicio, sinSeries: ReadonlySet<string>): EjercicioHecho {
  const otro = c.realizado !== null && (c.identidad === 'otro-ejercicio' || c.identidad === 'desconocida');
  return {
    prescriptionId: c.prescriptionId,
    clave: claveDelHecho(c),
    exerciseId: c.realizado ? c.realizado.exerciseId : c.prescripto.exerciseId,
    nombre: c.realizado?.nombre ?? c.prescripto.nombre,
    enLugarDe: otro ? c.prescripto.nombre : null,
    indicado: c.prescripto.exerciseId,
    indicadas: sinSeries.has(c.prescriptionId) ? 0 : c.filas.filter((f) => f.planificada.tipo === 'planificada').length,
    series: c.filas.flatMap((f) => (f.registrada.tipo === 'registrada' ? [unaSerie(f.numero, f.registrada.serie)] : [])),
    enUnaFrase: c.resumen?.trim() || null,
    registrado: c.realizado !== null,
  };
}

/** Las sesiones, de la más nueva a la más vieja. */
export function loQueHizo(ejecuciones: readonly EjecucionDeEntrenamiento[]): SesionHecha[] {
  const versiones = identidadDeVersiones(ejecuciones);
  return ejecuciones
    .map((x): SesionHecha => {
      const comparaciones = compararEjecucion(x, versiones);
      const rige = x.effectiveView.kind === 'NOT_RESOLVABLE' ? null : registroVigente(x);
      const noPudo = rige?.sessionCondition === 'NOT_COMPLETED';
      const cardios = new Set(x.plannedSession.prescriptions.flatMap((p) => (cardioDe(p) ? [p.prescriptionId] : [])));
      return {
        id: x.executionId,
        fecha: x.date,
        ocurrio: x.occurredAt,
        nombre: x.plannedSession.label,
        planId: x.planId,
        sessionId: x.plannedSession.sessionId,
        hecha: rige !== null && !noPudo,
        noPudo,
        motivo: rige?.reason?.trim() || null,
        ejercicios: comparaciones.map((c) => unEjercicio(c, cardios)),
      };
    })
    .sort((a, b) => b.ocurrio.localeCompare(a.ocurrio) || b.id.localeCompare(a.id));
}

/** Los ejercicios que aparecen, con el nombre más nuevo de cada uno. */
export function losEjercicios(sesiones: readonly SesionHecha[]): { readonly clave: string; readonly exerciseId: string | null; readonly nombre: string }[] {
  const vistos = new Map<string, { clave: string; exerciseId: string | null; nombre: string }>();
  for (const e of sesiones.flatMap((s) => s.ejercicios)) if (!vistos.has(e.clave)) vistos.set(e.clave, { clave: e.clave, exerciseId: e.exerciseId, nombre: e.nombre });
  return [...vistos.values()];
}

// ─── Cómo cambió cada ejercicio ───────────────────────────────────────────────────────────────

/** Con qué se sigue un ejercicio: su carga; si no lleva, el tiempo; si no, las repeticiones. */
export type Medida = Unidad | 's' | 'rep';
export interface Punto {
  readonly fecha: string;
  readonly sesionId: string;
  readonly valor: number;
  /** Las repeticiones de esa serie, si las anotó. */
  readonly repeticiones: number | null;
}
export interface ComoCambio {
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  /** `null`: siempre lo anotó en una frase, y no hay un número para seguir. */
  readonly medida: Medida | null;
  /** Uno por sesión, de la más vieja a la más nueva. */
  readonly puntos: readonly Punto[];
  /** Lo último que escribió de él, si no hay un número para seguir. */
  readonly enUnaFrase: string | null;
  /** En cuántas sesiones lo hizo, también las que no tienen un número. */
  readonly sesiones: number;
  readonly ultima: string;
}

export const cuantoEs = (s: SerieHecha, medida: Medida): number | null => (medida === 's' ? s.segundos : medida === 'rep' ? s.repeticiones : s.carga?.unit === medida ? s.carga.value : null);

/** Si una serie le gana a otra: más carga; a igual carga, más repeticiones (DL-236); si no, más tiempo. Las dos, con esa medida. */
export const leGana = (a: SerieHecha, b: SerieHecha, medida: Medida): boolean =>
  (cuantoEs(a, medida)! - cuantoEs(b, medida)! || (a.repeticiones ?? 0) - (b.repeticiones ?? 0) || (a.segundos ?? 0) - (b.segundos ?? 0)) > 0;

/** La serie que habla por ese ejercicio ese día: la que les gana a las otras. */
export function laMasPesada(series: readonly SerieHecha[], medida: Medida): SerieHecha | null {
  let mejor: SerieHecha | null = null;
  for (const s of series) if (cuantoEs(s, medida) !== null && (mejor === null || leGana(s, mejor, medida))) mejor = s;
  return mejor;
}

/** Con qué se sigue: si usó kilos y libras, con lo que usó la última vez. `sesiones`, de la más nueva a la más vieja. */
export function medidaDe(veces: readonly EjercicioHecho[]): Medida | null {
  const series = veces.flatMap((e) => e.series);
  return series.find((s) => s.carga)?.carga?.unit ?? (series.some((s) => s.segundos !== null) ? 's' : series.some((s) => s.repeticiones !== null) ? 'rep' : null);
}

export function comoCambioCadaUno(sesiones: readonly SesionHecha[]): ComoCambio[] {
  const hechas = sesiones.filter((s) => s.hecha);
  const porEjercicio = new Map<string, { nombre: string; exerciseId: string | null; veces: { sesion: SesionHecha; ejercicio: EjercicioHecho }[] }>();
  for (const sesion of hechas)
    for (const ejercicio of sesion.ejercicios) {
      if (!ejercicio.registrado) continue;
      const este = porEjercicio.get(ejercicio.clave) ?? { nombre: ejercicio.nombre, exerciseId: ejercicio.exerciseId, veces: [] };
      este.veces.push({ sesion, ejercicio });
      porEjercicio.set(ejercicio.clave, este);
    }
  return [...porEjercicio].map(([clave, { nombre, exerciseId, veces }]) => {
    const medida = medidaDe(veces.map((v) => v.ejercicio));
    const puntos = medida
      ? veces.flatMap(({ sesion, ejercicio }): Punto[] => {
          const s = laMasPesada(ejercicio.series, medida);
          return s ? [{ fecha: sesion.fecha, sesionId: sesion.id, valor: cuantoEs(s, medida)!, repeticiones: s.repeticiones }] : [];
        })
      : [];
    return { clave, exerciseId, nombre, medida, puntos: puntos.reverse(), enUnaFrase: medida ? null : (veces.find((v) => v.ejercicio.enUnaFrase)?.ejercicio.enUnaFrase ?? null), sesiones: new Set(veces.map((v) => v.sesion.id)).size, ultima: veces[0]!.sesion.fecha };
  });
}

/** Cómo estaba un ejercicio en una fecha: lo primero que hizo y lo último hasta ese día. */
export function hastaEl(c: ComoCambio, fecha: string): { readonly primero: Punto; readonly ultimo: Punto } | null {
  const primero = c.puntos[0];
  const ultimo = c.puntos.filter((p) => p.fecha <= fecha).at(-1);
  return primero && ultimo ? { primero, ultimo } : null;
}

const UNIDAD_EN_TEXTO: Readonly<Record<Medida, string>> = { kg: 'kg', lb: 'lb', s: 's', rep: 'rep.' };
/** «67,5 kg», «35 s», «12 rep.» */
export const conSuUnidad = (valor: number, medida: Medida): string => `${numero(valor)}\u00a0${UNIDAD_EN_TEXTO[medida]}`;

/** «sentadilla trasera», de «Sentadilla trasera con barra»: en una frase, el nombre entero la vuelve ilegible. */
export const enCorto = (nombre: string): string => nombre.split(/ con | en |, | \(/)[0]!.toLowerCase();

// ─── Las series de un ejercicio, en una línea ─────────────────────────────────────────────────

const deA = (valores: readonly number[]): string => (new Set(valores).size === 1 ? numero(valores[0]!) : `${numero(Math.min(...valores))} a ${numero(Math.max(...valores))}`);

/**
 * «67,5 kg × 10, 9, 8», «35, 35, 30 s»: qué hizo, con las repeticiones de cada serie. Si cambió de carga entre las series, de cuánto a
 * cuánto. `null`: no hay series que decir.
 */
export function enUnaLinea(e: Pick<EjercicioHecho, 'series'>): { readonly cuanto: string | null; readonly como: string } | null {
  if (e.series.length === 0) return null;
  const segundos = e.series.flatMap((s) => (s.segundos === null ? [] : [s.segundos]));
  const repeticiones = e.series.map((s) => (s.repeticiones === null ? 'sin anotar' : numero(s.repeticiones)));
  const cargas = e.series.flatMap((s) => (s.carga ? [s.carga] : []));
  const unidades = new Set(cargas.map((c) => c.unit));
  const sinRepeticiones = e.series.every((s) => s.repeticiones === null);
  const deCada = segundos.length > 0 && sinRepeticiones ? `${segundos.map((s) => numero(s)).join(', ')}\u00a0s` : sinRepeticiones ? null : repeticiones.join(', ');
  if (cargas.length === 0) return deCada ? { cuanto: null, como: segundos.length > 0 && sinRepeticiones ? deCada : `${deCada}\u00a0rep.` } : null;
  const cuanto = unidades.size === 1 ? `${deA(cargas.map((c) => c.value))}\u00a0${cargas[0]!.unit}` : cargas.map((c) => conSuUnidad(c.value, c.unit)).join(', ');
  return { cuanto, como: deCada ? `×\u00a0${deCada}` : 'sin las repeticiones' };
}

// ─── Qué cambió desde la vez anterior ─────────────────────────────────────────────────────────

export interface Cambio {
  /** «+2,5 kg», «−1 rep.» */
  readonly texto: string;
  /** Cuándo fue la vez anterior. */
  readonly desde: string;
}
const conSigno = (n: number): string => (n > 0 ? `+${numero(n)}` : numero(n));
const redondear = (n: number): number => Number(n.toPrecision(12));

/**
 * Qué cambió en un ejercicio frente a la última vez que lo hizo: la carga; con la misma carga y la misma cantidad de series, las
 * repeticiones de todas juntas. Con otra cantidad de series no se comparan. `null`: es la primera, no cambió nada o no se puede saber.
 */
export function queCambio(ahora: EjercicioHecho, antes: { readonly ejercicio: EjercicioHecho; readonly fecha: string } | null): Cambio | null {
  if (!antes) return null;
  const medida = medidaDe([ahora]);
  if (medida === null) return null;
  const [a, b] = [ahora, antes.ejercicio].map((e) => laMasPesada(e.series, medida));
  if (!a || !b) return null;
  const diferencia = redondear(cuantoEs(a, medida)! - cuantoEs(b, medida)!);
  if (diferencia !== 0) return { texto: `${conSigno(diferencia)}\u00a0${UNIDAD_EN_TEXTO[medida]}`, desde: antes.fecha };
  if (medida === 's' || medida === 'rep' || ahora.series.length !== antes.ejercicio.series.length) return null;
  const totales = [ahora, antes.ejercicio].map((e) => (e.series.some((s) => s.repeticiones === null) ? null : e.series.reduce((n, s) => n + s.repeticiones!, 0)));
  const deMas = totales[0] === null || totales[1] === null ? 0 : totales[0]! - totales[1]!;
  return deMas === 0 ? null : { texto: `${conSigno(deMas)}\u00a0rep.`, desde: antes.fecha };
}

/** Lo que cambió en cada ejercicio de cada sesión, por `sesión|prescripción`. `sesiones`, de la más nueva a la más vieja. */
export function losCambios(sesiones: readonly SesionHecha[]): ReadonlyMap<string, Cambio> {
  const cambios = new Map<string, Cambio>();
  const laUltima = new Map<string, { ejercicio: EjercicioHecho; fecha: string }>();
  for (const s of [...sesiones].reverse()) {
    if (!s.hecha) continue;
    for (const e of s.ejercicios) {
      if (e.series.length === 0) continue;
      const cambio = queCambio(e, laUltima.get(e.clave) ?? null);
      if (cambio) cambios.set(`${s.id}|${e.prescriptionId}`, cambio);
      laUltima.set(e.clave, { ejercicio: e, fecha: s.fecha });
    }
  }
  return cambios;
}

// ─── Qué trabajó ──────────────────────────────────────────────────────────────────────────────

/** El cuerpo muestra las cuatro semanas que terminan en la fecha que se mira. */
export const SEMANAS_DEL_CUERPO = 4;
export const enElTramo = (sesiones: readonly SesionHecha[], desde: string, hasta: string): SesionHecha[] => sesiones.filter((s) => s.hecha && s.fecha >= desde && s.fecha <= hasta);
export const hastaLaFecha = (sesiones: readonly SesionHecha[], fecha: string): SesionHecha[] => enElTramo(sesiones, sumarDias(fecha, 1 - SEMANAS_DEL_CUERPO * 7), fecha);

/** Cuántas series de cada músculo: una entera si es principal, media si acompaña. */
export function seriesPorMusculo(sesiones: readonly SesionHecha[], zonas: ZonasDeLosEjercicios): ReadonlyMap<string, number> {
  const d = distribucionPorMusculo(sesiones.map((s) => ({ dias: [], ejercicios: s.ejercicios.map((e) => ({ zonas: (e.exerciseId ? zonas.get(e.exerciseId) : null) ?? [], seriesEfectivas: e.series.length })) })));
  return new Map(d.zonas.filter((z) => z.series > 0).map((z) => [z.zoneId, z.series]));
}
/** El color de cada músculo, con los mismos cortes que un plan: por semana, en promedio. */
export const colorDeCadaMusculo = (series: ReadonlyMap<string, number>, semanas: number): ReadonlyMap<string, Nivel> => new Map([...series].map(([zona, n]) => [zona, nivelDeLaSemana(n / semanas)]));

/** Para la lámina, que dibuja lo indicado: lo hecho, con la misma forma. */
export function comoLoIndicado(e: { readonly clave: string; readonly exerciseId: string | null; readonly nombre: string }, series: readonly SerieHecha[] = []): EjercicioLeido {
  return {
    clave: e.clave,
    exerciseId: e.exerciseId,
    nombre: e.nombre,
    disponible: true,
    series: series.map((s) => ({ aproximacion: false, repeticiones: s.repeticiones === null ? null : { min: s.repeticiones, max: s.repeticiones }, tiempo: s.repeticiones === null ? s.segundos : null, rir: s.rir, descanso: null, carga: s.carga ? conSuUnidad(s.carga.value, s.carga.unit) : null })),
    efectivas: series.length,
    porArmar: 0,
    porcentajeDelMaximo: null,
    indicacion: null,
    cardio: null,
    minutosDeCardio: null,
    porLado: false,
    aparte: [],
    nota: null,
  };
}

// ─── El recorrido del año ─────────────────────────────────────────────────────────────────────

export interface Recorrido {
  /** Las fechas por las que se pasa, una por semana, hasta hoy. */
  readonly dias: readonly string[];
  /** Dónde cae cada sesión en esa línea, de 0 a 1. */
  readonly marcas: readonly number[];
  /** Desde dónde se mira al llegar: hoy; si hace más de cuatro semanas que no entrena, su última sesión. */
  readonly alAbrir: number;
}
/** De la primera sesión a hoy, sin pasar del año que se leyó. Con pocos días, cuatro semanas al menos. */
export function diasDelRecorrido(sesiones: readonly SesionHecha[], desde: string, hasta: string): Recorrido {
  const hechas = sesiones.filter((s) => s.hecha);
  const [ultima, primera] = [hechas[0]?.fecha ?? hasta, hechas.at(-1)?.fecha ?? hasta];
  const inicio = primera > desde ? primera : desde;
  const cuantos = Math.max(SEMANAS_DEL_CUERPO, Math.ceil(diasEntreFechas(inicio, hasta) / 7)) + 1;
  const dias = Array.from({ length: cuantos }, (_, i) => sumarDias(hasta, (i - cuantos + 1) * 7));
  const enTotal = (cuantos - 1) * 7;
  return {
    dias,
    marcas: hechas.flatMap((s) => {
      const en = diasEntreFechas(dias[0]!, s.fecha) / enTotal;
      return en >= 0 && en <= 1 ? [en] : [];
    }),
    alAbrir: hastaLaFecha(sesiones, hasta).length > 0 ? cuantos - 1 : Math.max(0, dias.findIndex((d) => d >= ultima)),
  };
}

// ─── En una frase ─────────────────────────────────────────────────────────────────────────────

const SEMANAS_DE_LA_FRASE = 12;
export interface LaFrase {
  /** Cuántas hizo en las últimas doce semanas. */
  readonly hechas: number;
  readonly semanas: number;
  /** El día de la primera, si empezó hace menos que eso: «en doce semanas» contaría las que todavía no entrenaba. */
  readonly desde: string | null;
  /** El día de la última que hizo. `null`: ninguna en el año. */
  readonly ultima: string | null;
  /** Los dos ejercicios que más cambiaron de carga, para arriba o para abajo: de cuánto a cuánto. */
  readonly cambios: readonly { readonly nombre: string; readonly de: number; readonly a: number; readonly medida: Unidad }[];
}
const enKilos = ({ de, a, medida }: LaFrase['cambios'][number]): number => Math.abs(a - de) * (medida === 'lb' ? 0.4536 : 1);
export function enUnaFrase(sesiones: readonly SesionHecha[], cambios: readonly ComoCambio[], hoy: string): LaFrase {
  const hechas = sesiones.filter((s) => s.hecha);
  const desde = sumarDias(hoy, 1 - SEMANAS_DE_LA_FRASE * 7);
  const primera = sesiones.at(-1)?.fecha ?? null;
  return {
    hechas: enElTramo(hechas, desde, hoy).length,
    semanas: SEMANAS_DE_LA_FRASE,
    desde: primera && primera > desde ? primera : null,
    ultima: hechas[0]?.fecha ?? null,
    cambios: cambios
      .flatMap((c) => {
        const [primero, ultimo] = [c.puntos[0], c.puntos.at(-1)];
        return (c.medida === 'kg' || c.medida === 'lb') && primero && ultimo && primero.valor !== ultimo.valor ? [{ nombre: enCorto(c.nombre), de: primero.valor, a: ultimo.valor, medida: c.medida }] : [];
      })
      .sort((a, b) => enKilos(b) - enKilos(a))
      .slice(0, 2),
  };
}

// ─── El almanaque ─────────────────────────────────────────────────────────────────────────────

export interface SemanaDelAlmanaque {
  readonly lunes: string;
  readonly dias: readonly string[];
}
export const lunesDe = (dia: string): string => sumarDias(dia, -((new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7));
/** Tantas semanas, de lunes a domingo, hasta la de esa fecha. */
export function semanasHasta(fecha: string, cuantas: number): SemanaDelAlmanaque[] {
  const ultimo = lunesDe(fecha);
  return Array.from({ length: cuantas }, (_, i) => {
    const lunes = sumarDias(ultimo, (i - cuantas + 1) * 7);
    return { lunes, dias: Array.from({ length: 7 }, (_x, d) => sumarDias(lunes, d)) };
  });
}
/** Cuántas semanas hay entre dos fechas, contando las dos puntas. */
export const semanasEntre = (desde: string, hasta: string): number => Math.max(1, diasEntreFechas(lunesDe(desde), lunesDe(hasta)) / 7 + 1);

export const porDia = (sesiones: readonly SesionHecha[]): ReadonlyMap<string, readonly SesionHecha[]> => {
  const dias = new Map<string, SesionHecha[]>();
  for (const s of sesiones) dias.set(s.fecha, [...(dias.get(s.fecha) ?? []), s]);
  return dias;
};

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

/** «mié 16 dic»; de otro año, «mié 16 dic 2025». */
export const conSuDia = (fecha: string, hoy: string): string => `${nombreDelDiaDeLaSemana(fecha).slice(0, 3)} ${diaDelAnioEnCurso(fecha, hoy)}`;
const EN_LETRAS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'] as const;
/** «doce semanas», «una semana»: hasta doce, en letras. */
export const enLetras = (n: number): string => EN_LETRAS[n] ?? numero(n);
export const cuantasSesiones = (n: number): string => (n === 1 ? '1 sesión' : `${numero(n)} sesiones`);
export const cuantasSeries = (n: number): string => (n === 1 ? '1 serie' : `${numero(n)} series`);
