/** La presión y el corazón: números que ya se toman, leídos como pide cada guía. */
import { diasEntre, esFechaCivil, fueraDeLoQueEntra, primerMotivo, redondear, sinCuenta, sinSexo, sumarDias, type Cuenta, type Sexo } from './comun';
import type { IdFuenteClinica } from './fuentes';

export interface Presion {
  readonly alta: number;
  readonly baja: number;
}
export interface PresionConFecha extends Presion {
  readonly fecha: string;
}
export const presionQueNoEntra = (p: Presion): string | null =>
  primerMotivo(fueraDeLoQueEntra('La presión alta', p.alta, 50, 300), fueraDeLoQueEntra('La presión baja', p.baja, 20, 200), p.baja >= p.alta ? 'La baja no puede ser igual ni mayor que la alta.' : null);
const promedio = (l: readonly Presion[]): Presion => ({ alta: redondear(l.reduce((s, p) => s + p.alta, 0) / l.length), baja: redondear(l.reduce((s, p) => s + p.baja, 0) / l.length) });

export interface TomaEnCasa extends PresionConFecha {
  /** Antes del desayuno o antes de la cena. */
  readonly momento: 'manana' | 'noche';
}
export interface PresionEnCasa {
  /** Los días de la última semana con alguna toma. */
  readonly dias: number;
  /** De esos, los que tienen dos tomas a la mañana y dos a la noche: los únicos que las guías cuentan. */
  readonly diasCompletos: number;
  /** Las que entran en el promedio. */
  readonly tomas: number;
  /** Las que quedaron afuera por ser de antes de esa semana. */
  readonly deAntes: number;
  /** Como la promedia Argentina: sin el primer día. */
  readonly promedio: Presion;
  /** Como la promedia Europa: con todas. */
  readonly promedioConTodas: Presion;
  readonly llegaAlCorte: boolean;
  /** El consenso de 2025 pide al menos 3 días; la guía nacional de 2026, 4. Los dos, con dos y dos por día. */
  readonly alcanzaParaElConsenso: boolean;
  readonly alcanzaParaLaGuia: boolean;
}
/** «En la semana previa a la consulta»: siete días, contando el último. Tomas sueltas de años distintos no son un monitoreo. */
const SEMANA = 7;
export function presionEnCasa(todas: readonly TomaEnCasa[]): Cuenta<PresionEnCasa> {
  for (const t of todas) {
    const mal = !esFechaCivil(t.fecha) ? 'Hay una toma sin fecha.' : t.momento !== 'manana' && t.momento !== 'noche' ? 'Hay una toma que no dice si fue a la mañana o a la noche.' : presionQueNoEntra(t);
    if (mal) return sinCuenta(mal);
  }
  const ultima = todas.map((t) => t.fecha).sort().at(-1);
  const desde = ultima ? sumarDias(ultima, 1 - SEMANA)! : '';
  const tomas = todas.filter((t) => t.fecha >= desde);
  const dias = [...new Set(tomas.map((t) => t.fecha))].sort();
  if (dias.length < 2) return sinCuenta('Hacen falta al menos dos días de la misma semana: el primero no cuenta.');
  const cuentan = tomas.filter((t) => t.fecha !== dias[0]);
  const p = promedio(cuentan);
  const hay = (fecha: string, momento: TomaEnCasa['momento']) => tomas.filter((t) => t.fecha === fecha && t.momento === momento).length;
  const diasCompletos = dias.filter((d) => hay(d, 'manana') >= 2 && hay(d, 'noche') >= 2).length;
  return {
    ok: true,
    dias: dias.length,
    diasCompletos,
    tomas: cuentan.length,
    deAntes: todas.length - tomas.length,
    promedio: p,
    promedioConTodas: promedio(tomas),
    llegaAlCorte: p.alta >= 135 || p.baja >= 85,
    alcanzaParaElConsenso: diasCompletos >= 3,
    alcanzaParaLaGuia: diasCompletos >= 4,
    fuentes: ['hta26Casa', 'hta26Dias', 'hta26CasaCorte', 'cons25Casa', 'cons25Dias', 'cons25Semana', 'esc24Casa'],
    noDice: 'No dice hipertensión: eso lo decide quien la atiende, con esto y con lo demás.',
  };
}

export type DondeEstaAlta = 'en-los-dos' | 'solo-en-el-consultorio' | 'solo-en-casa' | 'en-ninguno';
/** Consultorio contra casa. Los cortes no son los mismos: 140/90 y 135/85. */
export function consultorioYCasa(e: { readonly consultorio: Presion; readonly casa: Presion }): Cuenta<{ readonly donde: DondeEstaAlta }> {
  const mal = primerMotivo(presionQueNoEntra(e.consultorio), presionQueNoEntra(e.casa));
  if (mal) return sinCuenta(mal);
  const c = e.consultorio.alta >= 140 || e.consultorio.baja >= 90;
  const h = e.casa.alta >= 135 || e.casa.baja >= 85;
  return { ok: true, donde: c && h ? 'en-los-dos' : c ? 'solo-en-el-consultorio' : h ? 'solo-en-casa' : 'en-ninguno', fuentes: ['hta26Corte', 'hta26CasaCorte'], noDice: 'Dice dónde está alta, no por qué ni qué hacer.' };
}

export interface AlPararse {
  /** Cuánto bajó cada una en la peor de las dos mediciones. */
  readonly bajaLaAlta: number;
  readonly bajaLaBaja: number;
  /** Consenso argentino 2025: 20 o más en la alta, o 10 o más en la baja, al minuto «y/o» a los tres. Con una alcanza. */
  readonly llegaAlConsenso: boolean;
  /** Guía nacional 2026: un descenso **sostenido** de más de 20 en la alta o más de 10 en la baja. Tiene que estar en las dos mediciones, y justo 20/10 no alcanza. */
  readonly llegaALaGuia: boolean;
}
export function alPararse(e: { readonly acostada: Presion; readonly alMinuto: Presion; readonly aLosTres: Presion }): Cuenta<AlPararse> {
  const mal = primerMotivo(presionQueNoEntra(e.acostada), presionQueNoEntra(e.alMinuto), presionQueNoEntra(e.aLosTres));
  if (mal) return sinCuenta(mal);
  const alta = [e.acostada.alta - e.alMinuto.alta, e.acostada.alta - e.aLosTres.alta];
  const baja = [e.acostada.baja - e.alMinuto.baja, e.acostada.baja - e.aLosTres.baja];
  return { ok: true, bajaLaAlta: Math.max(...alta), bajaLaBaja: Math.max(...baja), llegaAlConsenso: alta.some((n) => n >= 20) || baja.some((n) => n >= 10), llegaALaGuia: alta.every((n) => n > 20) || baja.every((n) => n > 10), fuentes: ['cons25Pie', 'hta26Pie'], noDice: 'No dice por qué baja. Si se marea o se cae, cuenta aunque el número no llegue.' };
}

export interface QtCorregido {
  readonly fridericia: number;
  readonly bazett: number;
  /** Según Fridericia. Varones, más de 450; mujeres, más de 460; muy largo, más de 500. */
  readonly lugar: 'dentro' | 'largo' | 'muy-largo';
}
export function qtCorregido(e: { readonly qt: number; readonly latidos: number; readonly sexo: Sexo | null }): Cuenta<QtCorregido> {
  const mal = primerMotivo(sinSexo(e.sexo), fueraDeLoQueEntra('El QT', e.qt, 200, 800), fueraDeLoQueEntra('Los latidos', e.latidos, 30, 200));
  if (mal) return sinCuenta(mal);
  const rr = 60 / e.latidos;
  const fridericia = redondear(e.qt / Math.cbrt(rr));
  return {
    ok: true,
    fridericia,
    bazett: redondear(e.qt / Math.sqrt(rr)),
    lugar: fridericia > 500 ? 'muy-largo' : fridericia > (e.sexo === 'mujer' ? 460 : 450) ? 'largo' : 'dentro',
    fuentes: ['qt1'],
    noDice: 'No vale con un bloqueo de rama, con marcapasos ni con fibrilación auricular. Lo lee quien firma el electrocardiograma.',
  };
}

export interface FraccionDeEyeccion {
  /** Consenso argentino 2022. */
  readonly argentina: 'reducida' | 'levemente reducida' | 'preservada';
  /** Guía europea 2026: junta las dos primeras. */
  readonly europa: 'reducida' | 'preservada';
}
export function fraccionDeEyeccion(porcentaje: number): Cuenta<FraccionDeEyeccion> {
  const mal = primerMotivo(fueraDeLoQueEntra('La fracción de eyección', porcentaje, 5, 90), Number.isInteger(porcentaje) ? null : 'La fracción de eyección se informa en números enteros.');
  if (mal) return sinCuenta(mal);
  return { ok: true, argentina: porcentaje <= 40 ? 'reducida' : porcentaje < 50 ? 'levemente reducida' : 'preservada', europa: porcentaje < 50 ? 'reducida' : 'preservada', fuentes: ['icsacFevi', 'esc26'], noDice: 'Es cómo se llama el número. No dice si hay insuficiencia cardíaca: con 50 o más también puede haber.' };
}

export interface PesoConFecha {
  readonly fecha: string;
  readonly kg: number;
}
export interface SubidaDePeso {
  readonly enDosDias: number | null;
  readonly enSieteDias: number | null;
  readonly avisar: boolean;
}
/** Para quien tiene insuficiencia cardíaca: cuánto subió el último peso contra los de los días anteriores. */
export function subidaDePeso(pesos: readonly PesoConFecha[]): Cuenta<SubidaDePeso> {
  for (const p of pesos) {
    const mal = esFechaCivil(p.fecha) ? fueraDeLoQueEntra('El peso', p.kg, 20, 400) : 'Hay un peso sin fecha.';
    if (mal) return sinCuenta(mal);
  }
  const orden = [...pesos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ultimo = orden[orden.length - 1];
  const subio = (dias: number): number | null => {
    const d = orden.filter((p) => { const n = diasEntre(p.fecha, ultimo.fecha) ?? 0; return n > 0 && n <= dias; }).map((p) => ultimo.kg - p.kg);
    return d.length ? redondear(Math.max(...d), 1) : null;
  };
  const [dos, siete] = ultimo ? [subio(2), subio(7)] : [null, null];
  if (siete === null) return sinCuenta('Hacen falta dos pesos de la misma semana.');
  const fuentes: readonly IdFuenteClinica[] = ['ic2013', 'bchf'];
  return { ok: true, enDosDias: dos, enSieteDias: siete, avisar: (dos !== null && dos >= 2) || siete >= 2.5, fuentes, noDice: 'Dice que conviene avisar hoy, no qué tomar. Si falta el aire, no se espera al número.' };
}
