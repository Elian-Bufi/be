/**
 * Las claves de conexión (DL-262): con una, un asistente como Claude entra a BE en nombre de quien la creó sin su contraseña ni su
 * cuenta de Google. La clave no abre la API: se cambia por una sesión corta, y con esa sesión se puede **solo lo de esta lista**.
 * - **Nada de una persona:** ni sus datos, ni sus planes, ni quiénes son. Sumar algo acá es una decisión, no un detalle: la lista está
 *   fijada en `claves-de-conexion.test.ts`.
 * - **Lo que no está, no se puede.** Una operación nueva de BE nace afuera.
 */

/** Cómo empieza: así se reconoce si aparece donde no tiene que estar. */
export const PREFIJO_DE_LA_CLAVE_DE_CONEXION = 'be_conexion_';
/** El prefijo y 256 bits al azar en base64url. */
export const FORMA_DE_LA_CLAVE_DE_CONEXION = /^be_conexion_[A-Za-z0-9_-]{43}$/;
export const DURACION_DE_SESION_DE_CONEXION_MS = 60 * 60 * 1000;
export const DIAS_DE_LA_CLAVE_DE_CONEXION = 90;
export const MAXIMO_DE_CLAVES_DE_CONEXION = 5;
export const LARGO_DEL_NOMBRE_DE_LA_CLAVE = 40;

interface LoPermitido {
  readonly metodo: 'GET' | 'POST' | 'PUT' | 'PATCH';
  /** Desde el prefijo de la API, con `{id}` donde va un identificador. */
  readonly ruta: string;
  /** Guarda algo: solo con una clave que lo permita. */
  readonly guarda: boolean;
}

export const LO_QUE_PUEDE_UNA_CONEXION: readonly LoPermitido[] = [
  // El catálogo. Las tres primeras son consultas, aunque viajen como POST.
  { metodo: 'POST', ruta: '/training/exercises/search', guarda: false },
  { metodo: 'POST', ruta: '/nutrition/catalog-items/search', guarda: false },
  { metodo: 'POST', ruta: '/nutrition/recipe-calculations', guarda: false },
  { metodo: 'GET', ruta: '/nutrition/recipe-book', guarda: false },
  { metodo: 'GET', ruta: '/training/be-templates', guarda: false },
  // Las plantillas propias.
  { metodo: 'GET', ruta: '/training/plan-templates', guarda: false },
  { metodo: 'GET', ruta: '/training/plan-templates/{id}', guarda: false },
  { metodo: 'GET', ruta: '/training/plan-template-drafts', guarda: false },
  { metodo: 'GET', ruta: '/training/plan-template-drafts/{id}', guarda: false },
  { metodo: 'GET', ruta: '/nutrition/plan-templates', guarda: false },
  { metodo: 'GET', ruta: '/nutrition/plan-templates/{id}', guarda: false },
  { metodo: 'GET', ruta: '/nutrition/plan-template-drafts', guarda: false },
  { metodo: 'GET', ruta: '/nutrition/plan-template-drafts/{id}', guarda: false },
  // Guardarlas. Lo que queda en preparación lo publica la persona en BE: publicar y archivar no están.
  { metodo: 'POST', ruta: '/training/plan-template-drafts', guarda: true },
  { metodo: 'PUT', ruta: '/training/plan-templates/{id}/draft', guarda: true },
  { metodo: 'PATCH', ruta: '/training/plan-template-drafts/{id}', guarda: true },
  { metodo: 'POST', ruta: '/training/plan-template-drafts/{id}/review', guarda: true },
  { metodo: 'POST', ruta: '/training/plan-template-drafts/{id}/discard', guarda: true },
  { metodo: 'POST', ruta: '/nutrition/plan-templates', guarda: true },
  { metodo: 'POST', ruta: '/nutrition/plan-templates/{id}/versions', guarda: true },
  { metodo: 'POST', ruta: '/nutrition/plan-template-drafts', guarda: true },
  { metodo: 'PUT', ruta: '/nutrition/plan-templates/{id}/draft', guarda: true },
  { metodo: 'PATCH', ruta: '/nutrition/plan-template-drafts/{id}', guarda: true },
  { metodo: 'POST', ruta: '/nutrition/plan-template-drafts/{id}/review', guarda: true },
  { metodo: 'POST', ruta: '/nutrition/plan-template-drafts/{id}/discard', guarda: true },
];

const UN_ID = '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';
const FORMAS = LO_QUE_PUEDE_UNA_CONEXION.map((p) => ({ ...p, forma: new RegExp(`^${p.ruta.replaceAll('{id}', UN_ID)}$`) }));

/** `ruta`, tal como llegó y sin el prefijo de la API. Escrita de otra manera (con otra mayúscula, una barra de más o codificada), no pasa. */
export function puedeConUnaConexion(metodo: string, ruta: string, puedeGuardar: boolean): boolean {
  return FORMAS.some((p) => p.metodo === metodo && p.forma.test(ruta) && (puedeGuardar || !p.guarda));
}
