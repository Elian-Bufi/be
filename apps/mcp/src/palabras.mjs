/** Cómo contestan las herramientas: números, cuentas y errores, siempre igual. */
import { ErrorDeBe } from './be.mjs';

export const SOLO_LEE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const decimales = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
export const enteros = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
export const falta = 'sin dato';
export const kcal = (v) => `${enteros.format(v)} kcal`;
export const gramos = (v) => `${decimales.format(v)} g`;
/** «120 kcal · proteínas 20 g · …», con lo incompleto dicho al lado. */
export function cuentaEnPalabras(c) {
  const dato = (clave, nombre, unidad) => {
    if (c[clave] === null) return `${nombre}: ${falta}`;
    return `${clave === 'kcal' ? '' : `${nombre} `}${unidad(c[clave])}${c.incompletos.includes(clave) ? ' (incompleto)' : ''}`;
  };
  return [
    dato('kcal', 'calorías', kcal),
    dato('proteinas', 'proteínas', gramos),
    dato('carbohidratos', 'carbohidratos', gramos),
    dato('grasas', 'grasas', gramos),
    dato('fibra', 'fibra', gramos),
  ].join(' · ');
}
export const contesta = (...renglones) => ({ content: [{ type: 'text', text: renglones.filter((r) => r !== null && r !== undefined && r !== '').join('\n') }] });

/** Un error que se puede contar se cuenta; cualquier otro queda en la salida de errores, sin detalles hacia afuera. */
export const conCuidado = (hacer) => async (pedido, ctx) => {
  try {
    return await hacer(pedido, ctx);
  } catch (e) {
    if (!(e instanceof ErrorDeBe)) console.error('Error del conector:', e?.name, e?.message);
    return { content: [{ type: 'text', text: e instanceof ErrorDeBe ? e.message : 'El conector no pudo contestar.' }], isError: true };
  }
};
