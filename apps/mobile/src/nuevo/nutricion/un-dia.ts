/**
 * Las comidas de un día, juntas: las del plan, con su registro si lo tienen, y lo registrado que no es de ninguna de ellas
 * (algo distinto, o de una comida que este plan no tiene). Son cuentas solas, sin pantalla.
 *
 * Los días de atrás se pueden completar, con las comidas del plan vigente. Antes de que ese plan se activara regía otro:
 * de esos días se muestra lo que se anotó, sin invitar a registrar con un plan que no era el suyo.
 */
import type { RegistroDeComida } from '@be/domain';
import { registroDeLaComida } from '../../comidas-de-hoy';
import { conSuRegistro, nombreDelRegistro, type ComidaDelPlan } from '../inicio/dia';

export interface ComidaDeUnDia {
  readonly clave: string;
  readonly nombre: string;
  /** La comida del plan, o `null` si lo registrado no es de ninguna de las que se muestran. */
  readonly comida: ComidaDelPlan | null;
  readonly registro: RegistroDeComida | null;
  /** Tiene un registro, aunque la respuesta no haya traído su detalle. */
  readonly registrada: boolean;
}

export const claveDelSuelto = (recordId: string): string => `registro:${recordId}`;

/**
 * `esHoy`: la API marca en cada comida su registro de hoy (`recordId`). Al mirar otro día esa marca no vale: el registro se
 * busca por la comida, entre los de esa fecha.
 */
export function comidasDeUnDia(comidas: readonly ComidaDelPlan[], registros: readonly RegistroDeComida[], esHoy: boolean, tipoDeDia: string | null = null): ComidaDeUnDia[] {
  const vigentes = registros.filter((r) => r.annulment === null);
  const enOrden = [...comidas].sort((a, b) => a.order - b.order).map((c) => (esHoy ? c : { ...c, recordId: null }));
  const delPlan = conSuRegistro(enOrden, vigentes, tipoDeDia).map((c): ComidaDeUnDia => {
    const registro = registroDeLaComida(c, vigentes);
    return { clave: c.mealId, nombre: c.label, comida: c, registro, registrada: registro !== null || c.recordId !== null };
  });
  const usados = new Set(delPlan.map((c) => c.registro?.recordId));
  const sueltos = vigentes
    .filter((r) => !usados.has(r.recordId))
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map((r): ComidaDeUnDia => ({ clave: claveDelSuelto(r.recordId), nombre: nombreDelRegistro(r), comida: null, registro: r, registrada: true }));
  return [...delPlan, ...sueltos];
}

/**
 * Qué comida se abre. Hoy, la elegida o «la que sigue» (`sigue`, que la calculan las reglas de siempre). En otro día, la
 * elegida, la primera que quedó sin registrar o la primera.
 */
export function comidaAbierta(comidas: readonly ComidaDeUnDia[], elegida: string | null, sigue: string | null): ComidaDeUnDia | null {
  // Una comida recién anotada se recuerda por su comida del plan; si ese día regía otro, está entre las sueltas.
  const elegidaSuelta = elegida === null ? undefined : comidas.find((c) => c.registro?.meal?.mealId === elegida);
  return comidas.find((c) => c.clave === elegida) ?? elegidaSuelta ?? comidas.find((c) => c.clave === sigue) ?? comidas.find((c) => !c.registrada) ?? comidas[0] ?? null;
}

/** La comida sin registrar que viene después de `clave`, dando la vuelta si hace falta. `null` si no queda ninguna. */
export function laQueFalta(comidas: readonly ComidaDeUnDia[], clave: string): ComidaDeUnDia | null {
  const desde = comidas.findIndex((c) => c.clave === clave);
  const enRonda = [...comidas.slice(desde + 1), ...comidas.slice(0, Math.max(0, desde))];
  return enRonda.find((c) => !c.registrada && c.comida !== null) ?? null;
}

/** Con varios tipos de día, el de lo que ya se registró esa fecha, si sigue en el plan: BE no lo adivina, lo lee. */
export function tipoDeDiaDeLosRegistros(registros: readonly Pick<RegistroDeComida, 'dayTypeId' | 'annulment'>[], tipos: readonly string[]): string | null {
  if (tipos.length < 2) return null;
  return registros.find((r) => r.annulment === null && r.dayTypeId !== null && tipos.includes(r.dayTypeId))?.dayTypeId ?? null;
}

/** Los registros de una fecha con el recién hecho adentro: hasta que la lectura nueva llegue, vale lo que respondió la API. */
export function conElReciente(registros: readonly RegistroDeComida[], reciente: RegistroDeComida | null, fecha: string): readonly RegistroDeComida[] {
  if (!reciente || reciente.localDate !== fecha) return registros;
  return [reciente, ...registros.filter((r) => r.recordId !== reciente.recordId)];
}
