/**
 * Las cuentas de las mesas de trabajo: cuánto llega el brazo, cuántas sesiones quedan, cómo viene comiendo y qué control falta.
 *
 * - Una cuenta sale solo si sus datos son válidos. Si no, dice qué falta.
 * - Ninguna decide: dicen cuánto es y contra qué se compara. Un día sin anotar **no es un cero**.
 */
import { diasEntre, esFechaCivil, type Sexo, type SinCuenta } from './comun';
import type { IdFuenteDeLasAreas } from './fuentes-areas';
import { presionQueNoEntra, type Presion } from './presion-y-corazon';

type DeLaMesa<T> = ({ readonly ok: true; readonly fuentes: readonly IdFuenteDeLasAreas[]; readonly noDice: string } & Readonly<T>) | SinCuenta;
const sin = (motivo: string): SinCuenta => ({ ok: false, motivo });

// ─── Kinesiología ───

/** Lo que una articulación puede medir levantando el brazo al costado: de cero, al lado del cuerpo, a 180, arriba. */
export const GRADOS_DEL_HOMBRO: readonly [number, number] = [0, 180];
/** «La altura del hombro» es el brazo en línea recta al costado. */
export const ALTURA_DEL_HOMBRO = 90;
/** Levantar el brazo derecho al costado, sin ayuda, en gente sin dolor de hombro: la mitad del medio y la mediana. */
const HOMBRO_DERECHO: Readonly<Record<Sexo, readonly { readonly desde: number; readonly personas: number; readonly mediana: number; readonly mitad: readonly [number, number] }[]>> = {
  mujer: [
    { desde: 55, personas: 86, mediana: 150, mitad: [140, 160] },
    { desde: 60, personas: 55, mediana: 142, mitad: [130, 155] },
    { desde: 65, personas: 61, mediana: 144, mitad: [135, 155] },
    { desde: 70, personas: 54, mediana: 141.8, mitad: [120, 152] },
    { desde: 75, personas: 46, mediana: 140, mitad: [128, 150] },
  ],
  varon: [
    { desde: 55, personas: 86, mediana: 150, mitad: [140, 160] },
    { desde: 60, personas: 58, mediana: 148, mitad: [139, 159] },
    { desde: 65, personas: 62, mediana: 142, mitad: [130, 153] },
    { desde: 70, personas: 49, mediana: 141.3, mitad: [127, 153] },
    { desde: 75, personas: 52, mediana: 140, mitad: [128, 150] },
  ],
};
/** Cuánto levanta el brazo derecho la gente de su edad que no tiene dolor de hombro. */
export function hombroDeSuEdad(edad: number, sexo: Sexo | null): DeLaMesa<{ readonly mediana: number; readonly mitad: readonly [number, number]; readonly edades: string; readonly personas: number }> {
  if (sexo !== 'mujer' && sexo !== 'varon') return sin('Falta el sexo registrado: la tabla es distinta en mujeres y en varones.');
  const f = HOMBRO_DERECHO[sexo].find((x) => edad >= x.desde && edad < x.desde + 5);
  if (!f) return sin('La tabla que tenemos va de los 55 a los 79 años.');
  return { ok: true, mediana: f.mediana, mitad: f.mitad, edades: `${f.desde} a ${f.desde + 4} años`, personas: f.personas, fuentes: ['hombroTabla', 'hombroSinDolor'], noDice: 'Es gente sin dolor de hombro, medida en Australia. No es una meta: la meta la pone quien la trata.' };
}

/** Lo que manda cubrir el Programa Médico Obligatorio, por año calendario. */
export const SESIONES_DEL_PMO = 25;
/** Cuántas sesiones quedan este año, contando solo las de este año. */
export function sesionesQueQuedan(e: { readonly hechasEsteAnio: number }): DeLaMesa<{ readonly cubre: number; readonly quedan: number }> {
  if (!Number.isInteger(e.hechasEsteAnio) || e.hechasEsteAnio < 0 || e.hechasEsteAnio > 366) return sin('Falta cuántas sesiones hizo este año.');
  return { ok: true, cubre: SESIONES_DEL_PMO, quedan: Math.max(0, SESIONES_DEL_PMO - e.hechasEsteAnio), fuentes: ['pmoSesiones'], noDice: 'Es lo que manda cubrir el Programa Médico Obligatorio. Si su cobertura da más, acá no está.' };
}

// ─── Endocrinología ───

const SEMANA = 7;
/**
 * Si después de cambiar la dosis se volvió a medir. Un análisis del mismo día del cambio o de antes no cuenta: es de la dosis anterior.
 * Dice si falta y desde cuándo. Si la dosis es la correcta, lo dice quien la trata.
 */
export function controlDespuesDeLaDosis(e: { readonly cambio: string; readonly antesDe: string; readonly medidas: readonly string[]; readonly hoy: string }): DeLaMesa<{ readonly falta: boolean; readonly semanas: number; readonly semanasDeAtraso: number }> {
  if (![e.cambio, e.antesDe, e.hoy].every(esFechaCivil) || e.cambio > e.hoy || e.antesDe < e.cambio) return sin('Falta cuándo se cambió la dosis o para cuándo se pidió el control.');
  const falta = !e.medidas.some((m) => esFechaCivil(m) && m > e.cambio && m <= e.hoy);
  return {
    ok: true,
    falta,
    semanas: Math.floor(diasEntre(e.cambio, e.hoy)! / SEMANA),
    semanasDeAtraso: falta ? Math.max(0, Math.floor(diasEntre(e.antesDe, e.hoy)! / SEMANA)) : 0,
    fuentes: ['tshSemanas'],
    noDice: 'No dice cómo le quedó la dosis: eso lo dice el análisis que falta, y lo lee quien la trata.',
  };
}

const DIAS_DEL_MES = 30.4375;
/** Con corticoides, cada cuántos meses propone repetir la densitometría la guía argentina. */
export const MESES_CON_CORTICOIDES: readonly [number, number] = [6, 12];
/** Cuánto hace de la última densitometría y cuánto lleva con corticoides. `pasada`: la última es de antes de empezarlos y ya pasó el plazo. */
export function densitometriaConCorticoides(e: { readonly ultima: string; readonly corticoideDesde: string; readonly hoy: string }): DeLaMesa<{ readonly mesesConCorticoide: number; readonly cadaMeses: readonly [number, number]; readonly pasada: boolean }> {
  if (![e.ultima, e.corticoideDesde, e.hoy].every(esFechaCivil) || e.ultima > e.hoy || e.corticoideDesde > e.hoy) return sin('Falta la fecha de la densitometría o desde cuándo toma corticoides.');
  const meses = (desde: string) => Math.floor(diasEntre(desde, e.hoy)! / DIAS_DEL_MES);
  const mesesConCorticoide = meses(e.corticoideDesde);
  return { ok: true, mesesConCorticoide, cadaMeses: MESES_CON_CORTICOIDES, pasada: Math.min(mesesConCorticoide, meses(e.ultima)) > MESES_CON_CORTICOIDES[1], fuentes: ['densidadConCorticoides'], noDice: 'No dice cómo están los huesos ahora ni si hace falta un tratamiento.' };
}

// ─── Enfermería ───

/** Si las dos primeras difieren en más de esto, la guía pide al menos una más. */
const DIFIEREN: Presion = { alta: 10, baja: 5 };
/** La presión de una vez: el promedio de todas las tomas, con un decimal. La guía pide anotarlo sin redondear. */
export function tomaDeHoy(tomas: readonly Presion[]): DeLaMesa<{ readonly promedio: Presion; readonly faltaOtra: boolean }> {
  const mal = tomas.map(presionQueNoEntra).find((m) => m !== null);
  if (mal) return sin(mal);
  if (tomas.length < 2) return sin('Hacen falta dos tomas, cada una con su alta y su baja.');
  const de = (k: 'alta' | 'baja') => Math.round((tomas.reduce((s, t) => s + t[k], 0) / tomas.length) * 10) / 10;
  const lejos = (k: 'alta' | 'baja') => Math.abs(tomas[0][k] - tomas[1][k]) > DIFIEREN[k];
  return { ok: true, promedio: { alta: de('alta'), baja: de('baja') }, faltaOtra: tomas.length === 2 && (lejos('alta') || lejos('baja')), fuentes: ['presionOtra'], noDice: 'Es la presión de un rato. Qué quiere decir lo decide quien la atiende.' };
}

// ─── Nutrición ───

export interface DiaDeComidas {
  readonly fecha: string;
  /** `null`: ese día no anotó. No es un cero. */
  readonly kcal: number | null;
}
/** La frase que firma el médico dice «más de tres días». */
export const DIAS_PARA_AVISAR = 3;
/**
 * Cuántos días seguidos comió menos de la mitad de lo habitual. Un día sin anotar no suma y tampoco corta: si cortara, alcanzaría con
 * no anotar para que nadie se entere.
 */
export function diasComiendoMenosDeLaMitad(e: { readonly dias: readonly DiaDeComidas[]; readonly habitual: number }): { readonly ok: true; readonly masLargo: number; readonly ahora: number; readonly avisar: boolean; readonly sinAnotar: number } | SinCuenta {
  if (!(e.habitual > 0) || !Number.isFinite(e.habitual)) return sin('Falta cuánto come habitualmente.');
  if (!e.dias.length) return sin('Todavía no hay días anotados.');
  if (e.dias.some((d) => !esFechaCivil(d.fecha) || (d.kcal !== null && !(Number.isFinite(d.kcal) && d.kcal >= 0)))) return sin('Hay un día que no se entiende.');
  let ahora = 0;
  let masLargo = 0;
  for (const d of [...e.dias].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) {
    if (d.kcal === null) continue;
    ahora = d.kcal < e.habitual / 2 ? ahora + 1 : 0;
    masLargo = Math.max(masLargo, ahora);
  }
  return { ok: true, masLargo, ahora, avisar: masLargo > DIAS_PARA_AVISAR, sinAnotar: e.dias.filter((d) => d.kcal === null).length };
}

const MINUTOS = 1440;
const enMinutos = (hora: string): number | null => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** El rato más largo sin comer, dando la vuelta a la noche. */
export function ratoSinComer(horas: readonly string[]): { readonly ok: true; readonly minutos: number; readonly desde: string; readonly hasta: string } | SinCuenta {
  const van = horas.map((h) => ({ h, m: enMinutos(h) }));
  if (van.length < 2 || van.some((v) => v.m === null)) return sin('Hacen falta dos comidas con su hora.');
  const orden = van.map((v) => ({ h: v.h, m: v.m! })).sort((a, b) => a.m - b.m);
  const ratos = orden.map((v, i) => {
    const sigue = orden[(i + 1) % orden.length];
    return { minutos: (sigue.m - v.m + MINUTOS) % MINUTOS, desde: v.h, hasta: sigue.h };
  });
  return { ok: true, ...ratos.reduce((a, b) => (b.minutos > a.minutos ? b : a)) };
}
