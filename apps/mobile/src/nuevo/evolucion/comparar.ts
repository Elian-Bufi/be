/**
 * Con qué toma se compara cada medida: la primera del año o la anterior. Es una resta con su fecha, nunca un juicio: la
 * flecha dice para dónde fue, del mismo color para subir y para bajar.
 *
 * - **Contra la primera:** la primera toma que se ve. Si a esa toma le falta la medida, se dice; no se resta contra otra.
 * - **Contra la anterior:** la última medición comparable de antes, que es la que trae el dominio (`MedidaDeLaToma`). Puede
 *   no ser la toma de al lado, si a esa le faltó la medida: entonces el cambio lleva su fecha.
 */
import type { MedidaDeLaToma } from '@be/domain';
import { fechaCorta } from '../../formato';
import { cambioContraLaPrimera, diferenciaContraLaPrimera, flechaDelCambio, textoCortoDelCambio, textoLargoDelCambio, type CambioContraLaPrimera, type PrimeraToma } from '../../mapa-en-carrusel';

export type ContraQue = 'PRIMERA' | 'ANTERIOR';

export interface CambioDeLaMedida {
  /** «+1,2», «sin cambio», «sin dato el 16 ene» o «primera toma». La unidad ya está al lado del número. */
  readonly corto: string;
  readonly flecha: 'sube' | 'baja' | null;
  /** Lo que lee el lector de pantalla, con la unidad y la fecha. */
  readonly largo: string;
  /** Contra qué fecha, si no es la de las demás medidas. */
  readonly otraFecha: string | null;
}

const sinUnidad = (texto: string, unidad: string): string => (unidad && texto.endsWith(` ${unidad}`) ? texto.slice(0, -unidad.length - 1) : texto);

/** El cambio de una medida contra la que se eligió. `fechaDeTodas` es la fecha que la pantalla ya dice para todas. */
export function cambioDeLaMedida(medida: MedidaDeLaToma, evaluacionId: string, contra: ContraQue, primera: PrimeraToma, fechaDeTodas: string | null): CambioDeLaMedida {
  if (contra === 'PRIMERA') {
    const c = cambioContraLaPrimera(medida, evaluacionId, primera);
    return { corto: sinUnidad(textoCortoDelCambio(c), medida.actual.punto.unit), flecha: flechaDelCambio(c), largo: textoLargoDelCambio(c), otraFecha: null };
  }
  const { anterior, diferencia, motivoSinAnterior } = medida;
  if (!anterior || !diferencia) {
    const otro = motivoSinAnterior === 'OTRO_GRUPO';
    return { corto: otro ? 'otro método antes' : 'sin otra antes', flecha: null, largo: otro ? 'La anterior se tomó con otro protocolo o método: no se comparan' : 'No hay una medición anterior para comparar', otraFecha: null };
  }
  const delta = Number(diferencia.delta.toPrecision(12));
  const c: CambioContraLaPrimera = { tipo: 'CAMBIO', delta, unidad: medida.actual.punto.unit, fecha: anterior.fecha };
  return {
    corto: sinUnidad(diferenciaContraLaPrimera(delta, medida.actual.punto.unit), medida.actual.punto.unit),
    flecha: flechaDelCambio(c),
    largo: textoLargoDelCambio(c),
    otraFecha: anterior.fecha === fechaDeTodas ? null : fechaCorta(anterior.fecha),
  };
}

/**
 * El método de un resultado sin repetir su nombre, que ya está escrito arriba: de «Masa grasa (Durnin y Womersley), mujeres»
 * queda «Durnin y Womersley, mujeres». Si el método no empieza con el nombre, va como viene.
 */
export function metodoSinElNombre(nombre: string, metodo: string): string {
  const igual = metodo.slice(0, nombre.length).toLocaleLowerCase('es-AR') === nombre.toLocaleLowerCase('es-AR');
  if (!igual || nombre === '') return metodo;
  const resto = metodo.slice(nombre.length).trim();
  const partes = /^\(([^()]*)\)(.*)$/.exec(resto);
  return partes ? `${partes[1]}${partes[2]}` : resto.replace(/^[,·:]\s*/, '');
}

/** La línea que dice contra qué toma es el cambio de todas. */
export function contraQueToma(contra: ContraQue, toma: { readonly fecha: string; readonly evaluacionId: string }, primera: { readonly fecha: string; readonly evaluacionId: string }, anterior: { readonly fecha: string } | null): string {
  if (toma.evaluacionId === primera.evaluacionId) return 'Es la primera toma: todavía no hay contra qué comparar.';
  if (contra === 'PRIMERA') return `Cada cambio es contra la toma del ${fechaCorta(primera.fecha)}.`;
  return anterior ? `Cada cambio es contra la toma del ${fechaCorta(anterior.fecha)}.` : 'No hay una toma anterior.';
}
