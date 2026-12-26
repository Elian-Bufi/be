/**
 * Lo que se controla de un número antes de guardarlo, sin React (`test/nuevo-antropo-controles.test.mjs`). Vale para una toma nueva y
 * para corregir una que ya está.
 * - **No se adivina.** «1.850» puede ser mil ochocientos cincuenta o uno con ochenta y cinco: se pide escribirlo de una sola manera.
 * - **Lo que se aleja mucho se pregunta, no se frena.** Casi siempre es una coma que faltó; a veces es verdad.
 */
import { leerNumero, motivoDeNumeroIlegible, numero, type Medicion } from '@be/domain';
import { unidadALaVista } from './lectura';

export type Leido = { readonly valor: number } | { readonly falta: string };

/** Una medida del cuerpo es más que cero. */
export function leerValor(escrito: string): Leido {
  const valor = leerNumero(escrito);
  if (valor === null) return { falta: escrito.trim() === '' ? 'Escribí el valor.' : motivoDeNumeroIlegible(escrito) };
  return valor > 0 ? { valor } : { falta: 'Tiene que ser más que cero.' };
}

/** Cuánto se tiene que alejar de lo de la vez pasada para preguntar. Entre dos tomas nadie cambia así una medida. */
const [DE_MAS, DE_MENOS] = [1.6, 0.55];
export const seAleja = (valor: number, antes: number | null): boolean => antes !== null && antes > 0 && (valor >= antes * DE_MAS || valor <= antes * DE_MENOS);

/** «63,5 kg», con el espacio que no se corta. */
export const conSuUnidad = (valor: number, unidad: string): string => `${numero(valor)}${unidadALaVista(unidad) ? `\u00a0${unidadALaVista(unidad)}` : ''}`;
/** «¿700 kg? La vez pasada fueron 63,5.» */
export const loPregunta = (valor: number, unidad: string, antes: number): string => `¿${conSuUnidad(valor, unidad)}? La vez pasada fueron ${numero(antes)}.`;

/** Una persona que se mide tiene una edad entre estas dos: fuera de eso, casi seguro sobra o falta una cifra. */
const [EDAD_MINIMA, EDAD_MAXIMA] = [5, 110];
/**
 * Lo que se pregunta de la edad. De una toma a la otra pasan los años que pasaron y, si en el medio cumplió, uno más: con cualquier otra,
 * las ecuaciones que la usan dan otra cosa. `null`: no hay nada que preguntar.
 */
export function loPreguntoDeLaEdad(edad: number, esperada: { readonly edad: number; readonly deLaToma: string } | null): string | null {
  if (edad < EDAD_MINIMA || edad > EDAD_MAXIMA) return `¿${numero(edad)} años? Fijate que no sobre ni falte una cifra.`;
  if (!esperada || (Math.trunc(edad) >= esperada.edad && Math.trunc(edad) <= esperada.edad + 1)) return null;
  return `¿${numero(edad)} años? Por la que se anotó el ${esperada.deLaToma}, tendría ${esperada.edad} o ${esperada.edad + 1}.`;
}

/** Lo que falta para corregir una medida. Se corrige con otro valor, en la misma unidad, y se dice por qué. */
export function loQueSeCorrige(rige: number | null, escrito: string, motivo: string): { readonly valor: number | null; readonly faltaElValor: string | null; readonly faltaElMotivo: string | null } {
  const leido = leerValor(escrito);
  const elMismo = 'valor' in leido && leido.valor === rige;
  return {
    valor: 'valor' in leido && !elMismo ? leido.valor : null,
    faltaElValor: 'falta' in leido ? leido.falta : elMismo ? 'Es el valor que ya tiene.' : null,
    faltaElMotivo: faltaElMotivo(motivo),
  };
}
export const faltaElMotivo = (motivo: string): string | null => (motivo.trim() === '' ? 'Decí por qué: queda en su historia.' : null);

/** Los motivos de siempre, para no escribirlos. Se pueden cambiar, o escribir otro. */
export const MOTIVOS = {
  corregir: ['Se escribió mal', 'Se volvió a medir', 'Se leyó mal el instrumento'],
  anular: ['Se cargó por error', 'Se midió en otro sitio', 'La medida no es confiable'],
} as const;

/** El valor que rige de una medición. `null`: su historia no se puede resolver, o está anulada. */
export const elQueRige = (m: Pick<Medicion, 'effectiveMagnitude'>): number | null => m.effectiveMagnitude?.value ?? null;
