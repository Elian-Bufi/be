/**
 * «Tus revisiones» en tarjetas que se distinguen (crítica de Elián del 15/12, con Carolina R. en test): antes eran cinco
 * tarjetas casi iguales, con la fecha y la hora, «Mantener · Lic. Julieta Arce» y «Se aplicó el…», que con Mantener sonaba
 * raro porque no se aplicó nada. Ahora cada una dice de un vistazo qué pasó, como una lista de una app líder:
 * - la fecha, sin la hora, con el mismo título que el detalle (`tituloDeLaRevision`);
 * - el resultado como marca, con lo que significa en pocas palabras: «Mantener · tu plan sigue igual», la misma frase
 *   que dice el detalle («Tu plan sigue igual.»);
 * - el período que miró tu profesional: «Miró del 17 oct al 11 nov»;
 * - la primera oración de «Qué observó», que la tarjeta corta en dos renglones;
 * - quién la registró, chico, y «Con informe» si la revisión trae su informe;
 * - «Se aplicó el…» (o «Todavía no se aplicó.») solo si el resultado cambia algo de tu plan: con Mantener o con otra fecha
 *   para la próxima revisión, el plan sigue igual y no hay nada que aplicar a la vista.
 * Es un módulo puro: la prueba lo usa sin React. Los textos viven en el dominio (`COPY_REVISIONES_PROPIAS`).
 */
import { COPY_REVISIONES_PROPIAS, ETIQUETA_DE_RESULTADO, type Revision } from '@be/domain';
import { dia, fechaCivil } from './formato';

type ResultadoDeRevision = Revision['result'];

/** Lo que la tarjeta necesita de una revisión: la de Nutrición y la de Entrenamiento tienen estos campos iguales. */
export type RevisionParaLaTarjeta = Pick<Revision, 'recordedAt' | 'result' | 'period' | 'interpretation' | 'author' | 'application'> & { readonly report?: unknown };

/** Los resultados que no cambian el plan: el plan sigue igual y no se dice «Se aplicó». */
const SIN_CAMBIO_DE_PLAN: readonly ResultadoDeRevision[] = ['MAINTAIN', 'RESCHEDULE_REVIEW'];

export const cambiaElPlan = (resultado: ResultadoDeRevision): boolean => !SIN_CAMBIO_DE_PLAN.includes(resultado);

export interface TarjetaDeRevision {
  /** «Revisión del 13 nov», sin la hora. */
  readonly titulo: string;
  /** El nombre del resultado, para la marca: «Mantener». */
  readonly resultado: string;
  /** Lo que significa para el plan, en pocas palabras: «tu plan sigue igual». */
  readonly enPocasPalabras: string;
  /** «Miró del 18 oct al 12 nov». */
  readonly periodo: string;
  /** La primera oración de «Qué observó»; `null` si está vacío. */
  readonly observo: string | null;
  readonly profesional: string;
  readonly conInforme: boolean;
  /** «Se aplicó el 13 nov.» o «Todavía no se aplicó.», solo si el resultado cambia el plan; si no, `null`. */
  readonly aplicacion: string | null;
  /** Lo que dice TalkBack, todo en una frase por parte, y al final qué hace tocarla. */
  readonly paraLeer: string;
}

/** Palabras que terminan en punto sin terminar la oración: «Lic. Julieta», «aprox. 2 kg». */
const ABREVIATURAS = new Set(['lic', 'dr', 'dra', 'prof', 'sr', 'sra', 'aprox', 'ej', 'etc', 'min', 'seg', 'hs', 'nro', 'n°', 'vs']);

/**
 * La primera oración de un texto: hasta el primer «.», «!», «?» o «…» que va seguido de un espacio y de una mayúscula (o
 * del final). No corta en una abreviatura («Lic.») ni en un número («47.5»). Sin un final así, el texto entero (la
 * tarjeta lo corta en dos renglones igual).
 *
 * Saltea un prefijo de lista («1. », «1) »): la interpretación de una revisión con informe es «1. Título\nExplicación…»
 * (la arma BE con los hallazgos, `informeComoTexto`), y antes la tarjeta mostraba solo «1.». En una lista así, si el
 * primer renglón no termina con su punto, ese renglón es el título del hallazgo y es lo que se muestra.
 */
export function primeraOracion(texto: string): string {
  let resto = texto.trim();
  const lista = /^\d{1,2}[.)][ \t]+(?=\S)/.exec(resto);
  if (lista) {
    resto = resto.slice(lista[0].length);
    const [renglon = '', ...despues] = resto.split(/\r?\n/);
    if (despues.join('').trim() && renglon.trim() && !/[.!?…:]$/.test(renglon.trim())) return renglon.trim();
  }
  const limpio = resto.replace(/\s+/g, ' ');
  const final = /[.!?…]+(?=\s+[¿¡«"(]?[A-ZÁÉÍÓÚÑÜ0-9])/g;
  for (let m = final.exec(limpio); m; m = final.exec(limpio)) {
    const antes = limpio.slice(0, m.index);
    const palabra = (/([\p{L}°]+)$/u.exec(antes)?.[1] ?? '').toLocaleLowerCase('es-AR');
    if (m[0] === '.' && ABREVIATURAS.has(palabra)) continue;
    return limpio.slice(0, m.index + m[0].length);
  }
  return limpio;
}

/** «Revisión del 13 nov», sin la hora: el título de la tarjeta y el del detalle, que dicen lo mismo (pedido del 15/12). */
export const tituloDeLaRevision = (registradaEl: string, zona?: string): string => COPY_REVISIONES_PROPIAS.revisionDel(dia(registradaEl, zona));

/** La tarjeta de una revisión. `zona`, para las pruebas; en la app, la del teléfono. */
export function tarjetaDeRevision(r: RevisionParaLaTarjeta, zona?: string): TarjetaDeRevision {
  const titulo = tituloDeLaRevision(r.recordedAt, zona);
  const resultado = ETIQUETA_DE_RESULTADO[r.result];
  const enPocasPalabras = COPY_REVISIONES_PROPIAS.enPocasPalabras[r.result];
  const periodo = COPY_REVISIONES_PROPIAS.periodoMirado(fechaCivil(r.period.start), fechaCivil(r.period.end));
  const observo = r.interpretation.trim() ? primeraOracion(r.interpretation) : null;
  const profesional = r.author.displayName;
  const conInforme = Boolean(r.report);
  let aplicacion: string | null = null;
  if (cambiaElPlan(r.result)) aplicacion = r.application ? COPY_REVISIONES_PROPIAS.aplicadaEl(dia(r.application.appliedAt, zona)) : COPY_REVISIONES_PROPIAS.sinAplicar;
  const partes = [
    `${titulo}.`,
    `${resultado}: ${enPocasPalabras}.`,
    `${periodo}.`,
    observo && !/[.!?…]$/.test(observo) ? `${observo}.` : observo,
    `${profesional}.`,
    conInforme ? `${COPY_REVISIONES_PROPIAS.conInforme}.` : null,
    aplicacion,
    COPY_REVISIONES_PROPIAS.verLaRevision,
  ].filter((t): t is string => t !== null);
  return { titulo, resultado, enPocasPalabras, periodo, observo, profesional, conInforme, aplicacion, paraLeer: partes.join(' ') };
}
