/** Lo que es de la persona: sus plazos, a quién deja mirar, quién miró y que su historia no se mezcle con la de otra. */
import { diasEntre, esFechaCivil, fueraDeLoQueEntra, redondear, sinCuenta, sumarDias, type Cuenta } from './comun';
import type { PesoConFecha } from './presion-y-corazon';

const MOMENTO = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
/** Minutos desde el 1/1/1970 de una hora escrita `AAAA-MM-DDTHH:MM`, sin huso. */
const enMinutos = (momento: string): number | null => {
  const m = MOMENTO.exec(momento);
  const dias = m ? diasEntre('1970-01-01', m[1]) : null;
  return m && dias !== null ? dias * 1440 + Number(m[2]) * 60 + Number(m[3]) : null;
};
const desdeMinutos = (min: number): string => `${sumarDias('1970-01-01', Math.floor(min / 1440))}T${String(Math.floor((min % 1440) / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** `copia`: la historia (48 horas). `acceso`: qué datos tienen de mí (10 días corridos). `correccion`: que los corrijan (5 días hábiles). */
export type PedidoDeDerecho = 'copia' | 'acceso' | 'correccion';
export function plazoDelPedido(e: { readonly pedido: PedidoDeDerecho; readonly desde: string; readonly ahora: string; readonly feriados?: readonly string[] | null }): Cuenta<{ readonly vence: string; readonly vencido: boolean; readonly sinFeriados: boolean }> {
  const [desde, ahora] = [enMinutos(e.desde), enMinutos(e.ahora)];
  if (desde === null || ahora === null) return sinCuenta('Falta la fecha y la hora del pedido.');
  if (ahora < desde) return sinCuenta('El pedido no puede ser de después.');
  const dia = e.desde.slice(0, 10);
  let vence: string;
  if (e.pedido === 'copia') vence = desdeMinutos(desde + 48 * 60);
  else if (e.pedido === 'acceso') vence = `${sumarDias(dia, 10)}T23:59`;
  else {
    let cursor = dia;
    for (let habiles = 0; habiles < 5; ) {
      cursor = sumarDias(cursor, 1)!;
      // 1/1/1970 fue jueves: 0 es domingo y 6, sábado.
      const semana = (diasEntre('1970-01-01', cursor)! + 4) % 7;
      if (semana !== 0 && semana !== 6 && !(e.feriados ?? []).includes(cursor)) habiles++;
    }
    vence = `${cursor}T23:59`;
  }
  return {
    ok: true,
    vence,
    vencido: ahora > enMinutos(vence)!,
    sinFeriados: e.pedido === 'correccion' && !e.feriados,
    fuentes: [e.pedido === 'copia' ? 'l2652914' : e.pedido === 'acceso' ? 'l2532614' : 'l2532616'],
    noDice: 'No reemplaza a un abogado. El plazo corre desde un pedido que se pueda probar.',
  };
}

export interface PermisoDeCuidador {
  readonly firmado: boolean;
  readonly retirado: boolean;
  /** Último día que vale, incluido. */
  readonly vence: string;
  readonly partes: readonly string[];
}
/** Sin un permiso firmado, vigente y que nombre esa parte, no se ve. */
export function veElCuidador(p: PermisoDeCuidador | null, parte: string, hoy: string): { readonly ve: boolean; readonly motivo: string } {
  if (!p || p.firmado !== true) return { ve: false, motivo: 'Falta la firma de la persona.' };
  if (p.retirado !== false) return { ve: false, motivo: 'La persona lo retiró.' };
  if (!esFechaCivil(p.vence) || !esFechaCivil(hoy) || hoy > p.vence) return { ve: false, motivo: 'El permiso venció.' };
  if (!p.partes.includes(parte)) return { ve: false, motivo: 'Esa parte no está compartida.' };
  return { ve: true, motivo: 'Tiene permiso.' };
}

export interface Mirada {
  readonly quien: 'persona' | 'cuidador' | 'profesional' | 'administracion';
  readonly conPermiso: boolean;
  readonly conTurnoCerca: boolean;
  readonly porUnPase: boolean;
  readonly porEmergencia: boolean;
}
/** Cómo se le cuenta a la persona cada mirada. La que no tiene motivo, y la de emergencia, se avisan. */
export function comoSeCuentaLaMirada(m: Mirada): { readonly grupo: string; readonly avisar: boolean } {
  if (m.quien === 'persona') return { grupo: 'Vos', avisar: false };
  if (m.quien === 'cuidador') return m.conPermiso ? { grupo: 'Quien te cuida', avisar: false } : { grupo: 'Sin motivo registrado', avisar: true };
  if (m.porEmergencia && m.quien === 'profesional') return { grupo: 'Por una emergencia', avisar: true };
  if (m.quien === 'profesional' && m.conTurnoCerca) return { grupo: 'Tu equipo', avisar: false };
  if (m.quien === 'profesional' && m.porUnPase) return { grupo: 'Por un pase', avisar: false };
  if (m.quien === 'administracion' && m.conTurnoCerca) return { grupo: 'Administración', avisar: false };
  return { grupo: 'Sin motivo registrado', avisar: true };
}

export interface DatosDeIdentidad {
  readonly dni: string | null;
  readonly nacimiento: string;
  readonly apellido: string;
  /** Todos los nombres, como figuran en el documento. */
  readonly nombre: string;
}
export type MismaPersona = 'la-misma' | 'otra' | 'mirar' | 'pedir-dni';
/**
 * ¿Dos fichas son de la misma persona? Solo se unen solas con el mismo DNI, el mismo apellido, el mismo nacimiento y el mismo
 * nombre. Sin el nombre, dos gemelas con un DNI mal cargado quedaban en una sola historia.
 * El sexo registrado no decide: puede haber cambiado, y no por eso es otra persona.
 */
export function esLaMismaPersona(a: DatosDeIdentidad, b: DatosDeIdentidad): { readonly resultado: MismaPersona; readonly motivo: string } {
  const numero = (d: string | null) => (d ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const letras = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toUpperCase();
  const [da, db] = [numero(a.dni), numero(b.dni)];
  const conApellido = letras(a.apellido) !== '' && letras(a.apellido) === letras(b.apellido);
  const conNombre = letras(a.nombre) !== '' && letras(a.nombre) === letras(b.nombre);
  const conNacimiento = esFechaCivil(a.nacimiento) && a.nacimiento === b.nacimiento;
  if (da && db && da === db) return conApellido && conNacimiento && conNombre ? { resultado: 'la-misma', motivo: 'Coinciden el DNI, el nombre, el apellido y el nacimiento.' } : { resultado: 'mirar', motivo: 'El DNI es el mismo y otro dato no: lo mira una persona con el documento.' };
  if (da && db) return conApellido && conNacimiento ? { resultado: 'mirar', motivo: 'El DNI es distinto y lo demás coincide: puede haber un número mal cargado.' } : { resultado: 'otra', motivo: 'El DNI es distinto.' };
  return { resultado: 'pedir-dni', motivo: 'Falta un DNI: sin eso no se unen.' };
}

/** La cuenta de cuánto cambió el peso entre la primera y la última vez. Sin adjetivos: a cada consultorio le pesa otra balanza. */
export function cambioDePeso(pesos: readonly PesoConFecha[]): Cuenta<{ readonly desde: PesoConFecha; readonly hasta: PesoConFecha; readonly kg: number; readonly porcentaje: number; readonly dias: number }> {
  for (const p of pesos) {
    const mal = esFechaCivil(p.fecha) ? fueraDeLoQueEntra('El peso', p.kg, 20, 400) : 'Hay un peso sin fecha.';
    if (mal) return sinCuenta(mal);
  }
  const orden = [...pesos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const [desde, hasta] = [orden[0], orden[orden.length - 1]];
  const dias = desde && hasta ? diasEntre(desde.fecha, hasta.fecha) : null;
  if (!dias) return sinCuenta('Hacen falta dos pesos de días distintos.');
  return { ok: true, desde, hasta, kg: redondear(hasta.kg - desde.kg, 1), porcentaje: redondear(((hasta.kg - desde.kg) / desde.kg) * 100, 1), dias, fuentes: [], noDice: 'No dice por qué cambió ni si era buscado.' };
}

/** Un lado contra el otro, en porcentaje. En las pruebas contra reloj se da vuelta: tardar menos es mejor. */
export function simetria(e: { readonly operado: number; readonly otro: number; readonly contraReloj: boolean }): Cuenta<{ readonly porcentaje: number }> {
  if (!(e.operado > 0) || !(e.otro > 0) || !Number.isFinite(e.operado) || !Number.isFinite(e.otro)) return sinCuenta('Hacen falta las dos medidas, mayores que cero.');
  return { ok: true, porcentaje: redondear((e.contraReloj ? e.otro / e.operado : e.operado / e.otro) * 100, 1), fuentes: ['simetriaFormula'], noDice: 'El otro lado también puede haber perdido fuerza: iguales no quiere decir recuperado. El alta la da quien la atiende.' };
}
