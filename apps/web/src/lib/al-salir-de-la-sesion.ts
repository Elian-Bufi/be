/**
 * Lo que la pestaña recuerda en memoria de una sesión y tiene que olvidar cuando esa sesión termina (observación de la
 * revisión de código sobre PR 363 y PR 367): la bandeja «Para la revisión», con notas que pueden hablar de la salud de una
 * persona, y las fotos de perfil leídas. Si en la misma pestaña sale un profesional y entra otro, lo del anterior no
 * puede aparecerle al siguiente.
 *
 * Cada módulo que recuerda algo así se anota al cargarse (`alSalirDeLaSesion`), diciendo de qué sesión es: la común
 * (`sesion.tsx`) o la de Administración (`sesion-administrativa.tsx`). Cada una llama a `vaciarLoDeLaSesion` cuando se
 * cierra, vence, se pierde o la reemplaza otra cuenta. Un módulo que nunca se cargó no tiene nada que olvidar. Este
 * archivo no importa a nadie: así no arma ciclos entre las sesiones y lo que las usa.
 */
export type SesionDeLaPestana = 'comun' | 'administracion';

const limpiezas = new Map<() => void, readonly SesionDeLaPestana[]>();

/** Anota qué hacer cuando termina una sesión de la pestaña. Devuelve cómo desanotarlo (para las pruebas). */
export function alSalirDeLaSesion(limpiar: () => void, de: readonly SesionDeLaPestana[] = ['comun']): () => void {
  limpiezas.set(limpiar, de);
  return () => limpiezas.delete(limpiar);
}

/**
 * Lo que una pantalla guarda sola en BE y, si la sesión termina, se pierde con ella (el salón de un gimnasio: no queda copia en el navegador).
 * La pantalla lo dice acá, y la entrada lo cuenta: `sesion-requerida.ts` lo pregunta antes de que se vacíe.
 */
export type LoQueSePierde = 'salon';
const quedan = new Map<LoQueSePierde, () => boolean>();
export function siQuedaAlgoSinGuardar(que: LoQueSePierde, queda: () => boolean): () => void {
  quedan.set(que, queda);
  return () => quedan.delete(que);
}
/** Lo que se está por perder, o `null`. */
export const loQueSePierde = (): LoQueSePierde | null => [...quedan].find(([, queda]) => queda())?.[0] ?? null;

const alCerrar = new Set<() => void>();

/**
 * Anota qué hacer cuando la sesión se cierra a propósito («Cerrar sesión»), y solo entonces. Es para lo que tiene que sobrevivir a
 * una sesión que vence (lo escrito sin guardar, que se ofrece al volver a entrar) pero no a una que se cerró.
 */
export function alCerrarLaSesion(limpiar: () => void): () => void {
  alCerrar.add(limpiar);
  return () => alCerrar.delete(limpiar);
}

/**
 * Lo escrito sin guardar que una pantalla copia en la pestaña (`sessionStorage`) lleva este prefijo, y adentro, cuándo se escribió
 * (`cuando`, en ISO). Así se puede borrar desde acá aunque el módulo que lo escribió no esté cargado: la página que cierra la sesión
 * casi nunca es la que lo escribió.
 */
export const LO_SIN_GUARDAR = 'be-sin-guardar:';
/** Dos horas: alcanza para volver a entrar después de que venció la sesión, y es poco para que queden medidas en una computadora compartida. */
export const DURA_LO_SIN_GUARDAR_MS = 2 * 60 * 60 * 1000;

/** Lo mínimo de un `Storage`: el de la pestaña, o uno de mentira en las pruebas. */
export interface CajonDeLaPestana {
  readonly length: number;
  key(i: number): string | null;
  getItem(clave: string): string | null;
  removeItem(clave: string): void;
}

const elDeLaPestana = (): CajonDeLaPestana | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

const yaVencio = (texto: string | null, ahora: number): boolean => {
  try {
    const x: unknown = JSON.parse(texto ?? '');
    const cuando = typeof x === 'object' && x !== null && 'cuando' in x && typeof x.cuando === 'string' ? new Date(x.cuando).getTime() : Number.NaN;
    const hace = ahora - cuando;
    return !(hace >= 0 && hace <= DURA_LO_SIN_GUARDAR_MS);
  } catch {
    return true;
  }
};

/** Borra lo escrito sin guardar de la pestaña. Con `soloLoVencidoA` (la hora de ahora), solo lo que ya pasó de las dos horas o no se entiende. */
export function borrarLoSinGuardar(soloLoVencidoA: number | null = null, cajon: CajonDeLaPestana | null = elDeLaPestana()): void {
  if (!cajon) return;
  try {
    const suyas: string[] = [];
    for (let i = 0; i < cajon.length; i++) {
      const k = cajon.key(i);
      if (k?.startsWith(LO_SIN_GUARDAR)) suyas.push(k);
    }
    for (const k of suyas) if (soloLoVencidoA === null || yaVencio(cajon.getItem(k), soloLoVencidoA)) cajon.removeItem(k);
  } catch {
    // Lo que no se pudo borrar vence solo.
  }
}

/**
 * La sesión terminó a propósito: se cerró acá o en otra pestaña, o se la terminó desde otro dispositivo. Lo escrito sin guardar no
 * queda en la pestaña. Una limpieza que falla no frena a las demás.
 */
export function vaciarLoDelCierre(): void {
  borrarLoSinGuardar();
  for (const limpiar of [...alCerrar]) {
    try {
      limpiar();
    } catch {
      // Lo que no se pudo borrar vence solo.
    }
  }
}

/**
 * Los códigos con que la API dice que la sesión se terminó desde otro lado («Cerrar todas las sesiones» en otro dispositivo) o que ya no
 * existe. No son un vencimiento (`SESSION_EXPIRED`) ni una primera visita (`AUTHENTICATION_REQUIRED`): con esos dos, lo escrito queda.
 */
const TERMINADA_A_PROPOSITO: ReadonlySet<string> = new Set(['SESSION_INVALID', 'SESSION_REVOKED']);

/** La API rechazó la sesión con `codigo`: si fue porque la terminaron, lo escrito sin guardar no queda en la pestaña. */
export function siLaTerminaron(codigo: string): void {
  if (TERMINADA_A_PROPOSITO.has(codigo)) vaciarLoDelCierre();
}

/** Terminó la sesión `cual`, o cambió de cuenta: cada módulo anotado para ella olvida lo suyo. Una limpieza que falla no frena a las demás. */
export function vaciarLoDeLaSesion(cual: SesionDeLaPestana): void {
  for (const [limpiar, de] of [...limpiezas]) {
    if (!de.includes(cual)) continue;
    try {
      limpiar();
    } catch {
      // Lo que no se pudo vaciar se pisa con la próxima lectura; las demás limpiezas siguen.
    }
  }
}
