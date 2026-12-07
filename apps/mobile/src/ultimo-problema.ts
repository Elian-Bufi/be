/**
 * DL-226 (pedido de Dirección del 2026-12-06, usando Entrenamiento en la APK 0.37: «se me cerró toda la app sin ningún
 * aviso») · la red de errores de la APK, sin React ni teléfono. La parte con React está en `red-de-errores.tsx`; esto lo
 * prueba `ultimo-problema.test.ts`.
 *
 * Hasta acá la app no tenía ninguna barrera: en el build de release, una excepción al dibujar o en un toque cerraba la app
 * sin dejar rastro. Ahora:
 * - **Qué se guarda.** Solo el último problema, en una clave fija del teléfono: el mensaje del error, las primeras líneas
 *   de la pila y de los componentes, el nombre de la pantalla (`sesion-de-entrenamiento`, nunca sus parámetros), la
 *   versión y el commit de la app y el momento. Con eso se busca la causa; no hace falta nada más.
 * - **Qué nunca.** Tokens, datos de salud, nombres ni textos escritos por la persona. El mensaje de un error puede traer
 *   cualquier cosa (un valor leído, una URL con su consulta), así que antes de guardarlo pasa por `sinDatosSensibles`:
 *   lo que va entre comillas, los correos, los identificadores, las credenciales, las consultas de las URL y los números
 *   largos se reemplazan por una marca. Ningún campo se arma con `JSON.stringify` de un objeto de la app.
 * - **Con tope.** El mensaje, cada línea y la cantidad de líneas tienen tope, y lo guardado entero también
 *   (`TOPE_DE_LO_GUARDADO`): un error enorme no llena el teléfono.
 * - **Se ve y se borra** en Perfil → Ayuda y contacto, «El último problema de la app», con «Copiar» y «Borrar».
 */

/** Dónde pasó: al dibujar una pantalla (la barrera lo atajó y la app siguió) o un error fatal (la app se cerró). */
export type OrigenDelProblema = 'pantalla' | 'fatal';

export interface UltimoProblema {
  readonly origen: OrigenDelProblema;
  /** «TypeError: Cannot read property 'map' of undefined», sin datos sensibles. */
  readonly mensaje: string;
  /** Las primeras líneas de la pila, sin el mensaje. */
  readonly pila: readonly string[];
  /** Las primeras líneas de los componentes en los que pasó (solo al dibujar). */
  readonly componentes: readonly string[];
  /** El nombre de la pantalla (`ruta.nombre`), sin sus parámetros; `null` si no se sabe. */
  readonly ruta: string | null;
  /** La versión de la app («0.37.0»). */
  readonly version: string;
  readonly commit: string | null;
  /** Cuándo, en ISO 8601. */
  readonly momento: string;
}

export const CLAVE_DEL_ULTIMO_PROBLEMA = 'be-ultimo-problema';
export const LARGO_DEL_MENSAJE = 300;
export const LINEAS_DE_LA_PILA = 8;
export const LINEAS_DE_LOS_COMPONENTES = 6;
export const LARGO_DE_UNA_LINEA = 200;
/** Lo guardado entero, en caracteres: si se pasa, se sacan líneas del final de la pila y de los componentes. */
export const TOPE_DE_LO_GUARDADO = 4000;

const SIN_MENSAJE = 'Error sin mensaje';

/** Recorta con «…» si se pasa. */
function recortar(texto: string, largo: number): string {
  return texto.length <= largo ? texto : `${texto.slice(0, largo - 1)}…`;
}

/**
 * Una propiedad del código entre comillas simples (`'map'`, `'exerciseId'`, `'props.sets'`), como las nombran los
 * errores de Hermes: se deja, porque dice qué faltaba y no es de la persona. Con mayúscula inicial o con espacios puede
 * ser un nombre o un texto: se tapa.
 */
const PARECE_DEL_CODIGO = /^[a-z_$][\w$.]{0,39}$/;
/** Una cadena larga sin espacios, con letras y cifras: una clave, un hash o un token de otro formato. */
const CADENA_OPACA = /(?=[\w+=-]*\d)(?=[\w+=-]*[A-Za-z])[\w+=-]{32,}/g;

/**
 * Saca de un texto lo que puede ser de la persona o una credencial. `conNumeros` también tapa los números de seis cifras
 * o más (un teléfono, un documento); en la pila no, porque ahí son líneas y columnas del código.
 */
export function sinDatosSensibles(texto: string, conNumeros = true): string {
  let t = texto
    // Credenciales: «Bearer …», un JWT y los pares clave=valor de una credencial.
    .replace(/\bBearer\s+[^\s"',;]+/gi, 'Bearer [oculto]')
    .replace(/\beyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, '[oculto]')
    .replace(/\b(access_token|refresh_token|id_token|token|password|contrase(?:ñ|n)a|secret|secreto|clave|authorization|api_?key|code|codigo)(\s*=\s*)("[^"]*"|'[^']*'|[^\s&,;)]+)/gi, '$1$2[oculto]')
    // De una URL queda el lugar, sin la consulta ni el fragmento (pueden llevar un token o lo buscado).
    .replace(/\b(https?:\/\/[^\s"'<>?#)]*)[?#][^\s"'<>)]*/gi, '$1')
    // Un correo, pero no un marco de la pila de JavaScriptCore (la función, arroba, el archivo y «:línea:columna»).
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+(?![\w.-]*:\d)/g, '[correo]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(CADENA_OPACA, '[oculto]')
    // Lo que va entre comillas puede ser un valor de la persona (un nombre, lo escrito, un dato leído).
    .replace(/"[^"\n]*"/g, '"[texto]"')
    .replace(/«[^»\n]*»/g, '«[texto]»')
    .replace(/`[^`\n]*`/g, '`[texto]`')
    .replace(/'([^'\n]*)'/g, (entero, adentro: string) => (PARECE_DEL_CODIGO.test(adentro) ? entero : "'[texto]'"));
  if (conNumeros) t = t.replace(/\d{6,}/g, '[número]');
  return t;
}

/** El mensaje de lo que se atajó: el tipo y el mensaje de un `Error`, o el texto si se tiró un texto. Nada más. */
export function mensajeDelError(error: unknown): string {
  if (error instanceof Error || (error !== null && typeof error === 'object' && 'message' in error)) {
    const e = error as { readonly name?: unknown; readonly message?: unknown };
    const nombre = typeof e.name === 'string' && /^\w{1,40}$/.test(e.name) ? e.name : 'Error';
    const mensaje = typeof e.message === 'string' ? e.message : '';
    return mensaje.trim() === '' ? nombre : `${nombre}: ${mensaje}`;
  }
  if (typeof error === 'string' && error.trim() !== '') return error;
  // Un objeto cualquiera no se convierte en texto: podría traer datos de la persona.
  return SIN_MENSAJE;
}

/**
 * Un renglón limpio: sin datos sensibles, con los espacios juntos y con tope. Un texto enorme se corta antes de limpiarlo
 * (con margen: lo que quede partido en el corte se va con el tope final).
 */
const renglon = (texto: string, conNumeros: boolean, largo: number) => recortar(sinDatosSensibles(texto.slice(0, largo * 4), conNumeros).replace(/\s+/g, ' ').trim(), largo);

/**
 * Las líneas de la pila, sin la primera si repite el mensaje: Hermes («at f (archivo:1:23)») y JavaScriptCore
 * («f@archivo:1:23»). Si la pila tiene otra forma, todo menos la primera línea.
 */
export function lineasDeLaPila(pila: unknown, tope = LINEAS_DE_LA_PILA): string[] {
  if (typeof pila !== 'string') return [];
  const todas = pila.split('\n').map((l) => l.trim()).filter((l) => l !== '');
  const marcos = todas.filter((l) => l.startsWith('at ') || /@.*:\d+:\d+\)?$/.test(l));
  const elegidas = marcos.length > 0 ? marcos : todas.slice(1);
  return elegidas.slice(0, tope).map((l) => renglon(l, false, LARGO_DE_UNA_LINEA));
}

/** Las primeras líneas de los componentes (`componentStack` de React): «in PantallaDeSesion», sin props ni valores. */
export function lineasDeLosComponentes(componentes: unknown, tope = LINEAS_DE_LOS_COMPONENTES): string[] {
  if (typeof componentes !== 'string') return [];
  return componentes
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')
    .slice(0, tope)
    .map((l) => renglon(l, false, LARGO_DE_UNA_LINEA));
}

const nombreDeRuta = (ruta: unknown): string | null => (typeof ruta === 'string' && /^[a-z0-9-]{1,40}$/.test(ruta) ? ruta : null);
const textoCorto = (v: unknown, largo: number): string | null => (typeof v === 'string' && v.trim() !== '' ? recortar(sinDatosSensibles(v.trim(), false), largo) : null);

/** Si se pasa del tope, se sacan líneas del final: primero de los componentes, después de la pila. El mensaje queda. */
function conTope(p: UltimoProblema): UltimoProblema {
  let actual = p;
  while (JSON.stringify(actual).length > TOPE_DE_LO_GUARDADO) {
    if (actual.componentes.length > 0) actual = { ...actual, componentes: actual.componentes.slice(0, -1) };
    else if (actual.pila.length > 0) actual = { ...actual, pila: actual.pila.slice(0, -1) };
    else break;
  }
  return actual;
}

/** Arma el problema que se guarda, con lo que hay: el error, la pantalla, la versión, el momento. */
export function armarElProblema(datos: {
  readonly error: unknown;
  readonly origen: OrigenDelProblema;
  readonly ruta: string | null;
  readonly version: string | null;
  readonly commit: string | null;
  readonly ahora: number;
  readonly componentes?: string | null;
}): UltimoProblema {
  const pila = datos.error !== null && typeof datos.error === 'object' && 'stack' in datos.error ? (datos.error as { readonly stack?: unknown }).stack : null;
  return conTope({
    origen: datos.origen,
    mensaje: renglon(mensajeDelError(datos.error), true, LARGO_DEL_MENSAJE) || SIN_MENSAJE,
    pila: lineasDeLaPila(pila),
    componentes: lineasDeLosComponentes(datos.componentes ?? null),
    ruta: nombreDeRuta(datos.ruta),
    version: textoCorto(datos.version, 40) ?? 'no declarada',
    commit: textoCorto(datos.commit, 40),
    momento: new Date(datos.ahora).toISOString(),
  });
}

/** Lo guardado, leído con cuidado: lo que no tiene la forma esperada no es un problema (`null`), y se vuelve a limpiar. */
export function leerElProblema(guardado: string | null): UltimoProblema | null {
  if (!guardado) return null;
  let v: unknown;
  try {
    v = JSON.parse(guardado);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const lineas = (x: unknown, tope: number) => (Array.isArray(x) ? x.filter((l): l is string => typeof l === 'string').slice(0, tope).map((l) => renglon(l, false, LARGO_DE_UNA_LINEA)) : []);
  if ((o.origen !== 'pantalla' && o.origen !== 'fatal') || typeof o.mensaje !== 'string' || typeof o.momento !== 'string' || Number.isNaN(Date.parse(o.momento))) return null;
  return conTope({
    origen: o.origen,
    mensaje: renglon(o.mensaje, true, LARGO_DEL_MENSAJE) || SIN_MENSAJE,
    pila: lineas(o.pila, LINEAS_DE_LA_PILA),
    componentes: lineas(o.componentes, LINEAS_DE_LOS_COMPONENTES),
    ruta: nombreDeRuta(o.ruta),
    version: textoCorto(o.version, 40) ?? 'no declarada',
    commit: textoCorto(o.commit, 40),
    momento: new Date(Date.parse(o.momento)).toISOString(),
  });
}

/** Dónde se guarda: AsyncStorage en la app (`red-de-errores.tsx`), un mapa en las pruebas. */
export interface AlmacenDelProblema {
  leer(clave: string): Promise<string | null>;
  guardar(clave: string, valor: string): Promise<void>;
  borrar(clave: string): Promise<void>;
}

/**
 * El último problema en el teléfono. Guardar reemplaza al anterior: solo importa el último. Nada de esto tira: una falla
 * del almacenamiento no puede ser otro problema encima del que se está guardando.
 */
export function crearRegistroDelProblema(almacen: AlmacenDelProblema) {
  return {
    async guardar(p: UltimoProblema): Promise<boolean> {
      try {
        await almacen.guardar(CLAVE_DEL_ULTIMO_PROBLEMA, JSON.stringify(conTope(p)));
        return true;
      } catch {
        return false;
      }
    },
    async leer(): Promise<UltimoProblema | null> {
      try {
        return leerElProblema(await almacen.leer(CLAVE_DEL_ULTIMO_PROBLEMA));
      } catch {
        return null;
      }
    },
    async borrar(): Promise<boolean> {
      try {
        await almacen.borrar(CLAVE_DEL_ULTIMO_PROBLEMA);
        return true;
      } catch {
        return false;
      }
    },
  };
}

export type RegistroDelProblema = ReturnType<typeof crearRegistroDelProblema>;

/** El manejador global de React Native (`ErrorUtils`): recibe el error y si es fatal. */
export type ManejadorDeErrores = (error: unknown, esFatal?: boolean) => void;

/** Cuánto se espera, como mucho, a que se guarde el problema antes de dejar que la app se cierre. */
export const ESPERA_ANTES_DE_CERRAR_MS = 1500;

/**
 * El manejador global: ante un error fatal, guarda el problema (y lo escrito del entrenamiento en curso, que esperaba su
 * demora) y después llama al manejador anterior, que en el build de release cierra la app. No espera para siempre: a los
 * `ESPERA_ANTES_DE_CERRAR_MS` sigue igual. El anterior se llama una sola vez por error. Un error que no es fatal pasa
 * directo al anterior, sin guardar nada: la app sigue.
 */
export function crearManejadorGlobal(deps: {
  readonly anterior: ManejadorDeErrores | null;
  readonly alFallar: (error: unknown) => Promise<unknown>;
  readonly esperar: (ms: number, listo: () => void) => void;
  readonly esperaMaximaMs?: number;
}): ManejadorDeErrores {
  let guardando = false;
  return (error, esFatal) => {
    // Un segundo error fatal mientras se guarda el primero no espera: la app ya se está cerrando.
    if (!esFatal || guardando) {
      deps.anterior?.(error, esFatal);
      return;
    }
    guardando = true;
    let seguido = false;
    const seguir = () => {
      if (seguido) return;
      seguido = true;
      guardando = false;
      deps.anterior?.(error, esFatal);
    };
    deps.esperar(deps.esperaMaximaMs ?? ESPERA_ANTES_DE_CERRAR_MS, seguir);
    try {
      deps.alFallar(error).then(seguir, seguir);
    } catch {
      seguir();
    }
  };
}

const dos = (n: number) => String(n).padStart(2, '0');

/** «06/12/2026 21:14», en la hora del teléfono. */
export function horaDelProblema(momento: string): string {
  const d = new Date(momento);
  if (Number.isNaN(d.getTime())) return momento;
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Lo que se copia para mandarlo: todo lo guardado, en texto, sin nada más. */
export function textoParaCopiar(p: UltimoProblema): string {
  return [
    'BE · el último problema de la app',
    `Cuándo: ${p.momento}`,
    `Dónde: ${p.ruta ?? 'pantalla no anotada'}${p.origen === 'fatal' ? ' (la app se cerró)' : ' (se mostró «Algo salió mal»)'}`,
    `App: ${p.version}${p.commit ? ` · commit ${p.commit}` : ''}`,
    `Qué pasó: ${p.mensaje}`,
    ...(p.pila.length > 0 ? ['Pila:', ...p.pila] : []),
    ...(p.componentes.length > 0 ? ['Componentes:', ...p.componentes] : []),
  ].join('\n');
}

/** Los textos de la red de errores: la pantalla «Algo salió mal» y la sección de Ayuda y contacto. Cálidos y sin culpas. */
export const TEXTOS_DE_LA_RED = {
  titulo: 'Algo salió mal',
  quePaso: (desde: string) => `Esta pantalla tuvo un problema y no se pudo mostrar. Podés seguir desde ${desde}.`,
  entrenamiento: 'Lo que anotaste en el entrenamiento en curso sigue guardado en este teléfono: lo encontrás al volver.',
  dondeVerlo: 'Si querés contarnos qué pasó, el detalle queda en Perfil → Ayuda y contacto.',
  volverAInicio: 'Volver a Inicio',
  volverAlPrincipio: 'Volver al principio',
  seccion: 'El último problema de la app',
  queEs: 'Si la app se cerró o mostró «Algo salió mal», acá queda lo que pasó, sin tus datos. Podés copiarlo y mandárnoslo por correo.',
  cuando: (hora: string) => `Fue el ${hora}.`,
  copiar: 'Copiar',
  copiarParaLeer: 'Copiar el detalle del problema',
  borrar: 'Borrar',
  borrado: 'Detalle del problema borrado',
} as const;

/**
 * Lo que dice «Algo salió mal». Con sesión, se vuelve a Inicio y el detalle se ve en Ayuda y contacto; con un
 * entrenamiento en curso, también que lo anotado sigue ahí. Sin sesión, se vuelve al principio (la bienvenida, o la
 * verificación de la sesión guardada).
 */
export function textosDeLaPantallaDelProblema(estado: { readonly conSesion: boolean; readonly conEntrenamiento: boolean }) {
  const T = TEXTOS_DE_LA_RED;
  if (!estado.conSesion) return { titulo: T.titulo, parrafos: [T.quePaso('el principio')], boton: T.volverAlPrincipio };
  return {
    titulo: T.titulo,
    parrafos: [T.quePaso('Inicio'), ...(estado.conEntrenamiento ? [T.entrenamiento] : []), T.dondeVerlo],
    boton: T.volverAInicio,
  };
}
