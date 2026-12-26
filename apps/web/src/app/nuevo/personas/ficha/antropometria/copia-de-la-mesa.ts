/**
 * Lo que se escribió en la mesa de una toma y todavía no se guardó, copiado en la pestaña.
 * - **Para qué.** Si la sesión vence a mitad de la carga, la página se va a Iniciar sesión y la mesa se desarma: sin esta copia se
 *   perdía todo lo escrito. Al volver a entrar, la mesa la ofrece: se sigue con eso o se descarta. Nada se guarda solo.
 * - **Dónde.** En `sessionStorage`: es de esta pestaña y se va al cerrarla. No viaja a BE ni a otra pestaña.
 * - **De quién.** La clave lleva quién la escribió y de qué persona es. Otra cuenta no la ve, y al leer se borran las de otras cuentas.
 * - **Hasta cuándo.** Doce horas. Se borra al guardar, al registrar, al descartarla y al cerrar la sesión a propósito.
 */
import { alCerrarLaSesion } from '../../../../../lib/al-salir-de-la-sesion';
import type { LoDeLaMesa } from './mesa';

const PREFIJO = 'be-mesa-antropo:';
export const DURA_MS = 12 * 60 * 60 * 1000;

export interface CopiaDeLaMesa {
  readonly mesa: LoDeLaMesa;
  /** Cuándo se escribió lo último. */
  readonly cuando: string;
  /** La toma empezada sobre la que se escribía, y su versión: `null` si todavía no se había guardado ninguna. */
  readonly base: { readonly id: string; readonly version: string } | null;
}

/** Lo mínimo para guardar y leer: el de la pestaña, o uno de mentira en las pruebas. */
export interface Cajon {
  readonly length: number;
  key(i: number): string | null;
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
  removeItem(clave: string): void;
}

const elDeLaPestana = (): Cajon | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

const deQuien = (identidadId: string): string => `${PREFIJO}${identidadId}:`;
export const claveDeLaCopia = (identidadId: string, personaId: string): string => `${deQuien(identidadId)}${personaId}`;

const esTexto = (x: unknown): x is string => typeof x === 'string';
const sonTextos = (x: unknown): x is string[] => Array.isArray(x) && x.every(esTexto);
const esRegistro = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** La mesa, si lo leído tiene su forma. Lo que no se reconoce no se usa. */
export function laMesaLeida(x: unknown): LoDeLaMesa | null {
  if (!esRegistro(x)) return null;
  const { dia, hora, protocolo, origen, contexto, elegidas, otras, unidades, escritos } = x;
  if (!esTexto(dia) || !esTexto(hora) || !esTexto(protocolo) || !esTexto(contexto) || (origen !== 'DIRECT_CAPTURE' && origen !== 'SELF_REPORTED')) return null;
  if (!sonTextos(elegidas) || !Array.isArray(otras) || !esRegistro(unidades) || !esRegistro(escritos)) return null;
  const lasOtras: { nombre: string; unidad: string }[] = [];
  for (const o of otras) {
    if (!esRegistro(o) || !esTexto(o.nombre) || !esTexto(o.unidad)) return null;
    lasOtras.push({ nombre: o.nombre, unidad: o.unidad });
  }
  if (!Object.values(unidades).every(esTexto) || !Object.values(escritos).every(sonTextos)) return null;
  return { dia, hora, protocolo, origen, contexto, elegidas, otras: lasOtras, unidades: unidades as Record<string, string>, escritos: escritos as Record<string, string[]> };
}

/** La copia, si lo guardado se entiende y no es vieja. */
export function laCopiaLeida(texto: string | null, ahora: number): CopiaDeLaMesa | null {
  if (!texto) return null;
  try {
    const x: unknown = JSON.parse(texto);
    if (!esRegistro(x) || !esTexto(x.cuando)) return null;
    const hace = ahora - new Date(x.cuando).getTime();
    if (!(hace >= 0 && hace <= DURA_MS)) return null;
    const mesa = laMesaLeida(x.mesa);
    if (!mesa) return null;
    const b = x.base;
    const base = esRegistro(b) && esTexto(b.id) && esTexto(b.version) ? { id: b.id, version: b.version } : null;
    return { mesa, cuando: x.cuando, base };
  } catch {
    return null;
  }
}

/** Si en la mesa hay algo que valga la pena conservar. */
export const tieneAlgo = (mesa: LoDeLaMesa): boolean => mesa.contexto.trim() !== '' || Object.values(mesa.escritos).some((v) => v.some((x) => x.trim() !== ''));

const lasClaves = (cajon: Cajon): string[] => {
  const r: string[] = [];
  for (let i = 0; i < cajon.length; i++) {
    const k = cajon.key(i);
    if (k?.startsWith(PREFIJO)) r.push(k);
  }
  return r;
};

/** Guarda lo escrito. Si no se puede (sin lugar, modo privado estricto), la mesa sigue igual: es solo una red. */
export function guardarLaCopia(identidadId: string, personaId: string, copia: CopiaDeLaMesa, cajon: Cajon | null = elDeLaPestana()): void {
  try {
    cajon?.setItem(claveDeLaCopia(identidadId, personaId), JSON.stringify(copia));
  } catch {
    // Sin copia: lo escrito sigue en la mesa mientras esté abierta.
  }
}

/** La copia de esta cuenta para esta persona. De paso se borran las de otras cuentas y las que ya no sirven. */
export function leerLaCopia(identidadId: string, personaId: string, ahora: number, cajon: Cajon | null = elDeLaPestana()): CopiaDeLaMesa | null {
  if (!cajon) return null;
  try {
    const suya = claveDeLaCopia(identidadId, personaId);
    let encontrada: CopiaDeLaMesa | null = null;
    for (const k of lasClaves(cajon)) {
      const copia = k.startsWith(deQuien(identidadId)) ? laCopiaLeida(cajon.getItem(k), ahora) : null;
      if (!copia || !tieneAlgo(copia.mesa)) cajon.removeItem(k);
      else if (k === suya) encontrada = copia;
    }
    return encontrada;
  } catch {
    return null;
  }
}

export function borrarLaCopia(identidadId: string, personaId: string, cajon: Cajon | null = elDeLaPestana()): void {
  try {
    cajon?.removeItem(claveDeLaCopia(identidadId, personaId));
  } catch {
    // Vence sola.
  }
}

/** Al cerrar la sesión a propósito no queda nada escrito en la pestaña. */
export function borrarTodasLasCopias(cajon: Cajon | null = elDeLaPestana()): void {
  if (!cajon) return;
  try {
    for (const k of lasClaves(cajon)) cajon.removeItem(k);
  } catch {
    // Vencen solas.
  }
}

alCerrarLaSesion(() => borrarTodasLasCopias());
