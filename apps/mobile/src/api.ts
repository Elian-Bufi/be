/**
 * Cliente de la API para el APK: base absoluta del perfil de build (API_BASE_URL, eas.json) y superficie APK.
 * La APK va directo a la API por HTTPS, sin CORS (07:645, 790). La definición del cliente es única: @be/domain.
 */
import {
  CAPACIDAD_BLOQUES_DE_LA_SESION,
  CAPACIDAD_DATOS_DEL_PERFIL,
  CAPACIDAD_EVIDENCIA_AL_COMPARTIR,
  CAPACIDAD_FOTOS_DE_CHEQUEO,
  CAPACIDAD_GRAFICOS_DE_ANALIZAR,
  CAPACIDAD_INFORME_DE_REVISION,
  CAPACIDAD_ESFUERZO_DE_CADA_SERIE,
  CAPACIDAD_ESFUERZO_DE_LA_SESION,
  CAPACIDAD_FORMULARIOS_FORMATO_3,
  CAPACIDAD_NOTA_DEL_DIA,
  CAPACIDAD_NOTACION_DEL_ESFUERZO,
  CAPACIDAD_SERIES_POR_TIEMPO,
  CAPACIDAD_OBJETIVOS_POR_SERIE,
  CAPACIDAD_RENOVACION_DE_SESION,
  CAPACIDAD_SEMANA_DE_LA_FASE,
  CAPACIDAD_TEXTOS_VIGENTES,
  CAPACIDAD_TIPOS_DE_SERIE,
  crearClienteBe,
} from '@be/domain';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { memoria } from './lecturas';
import { relojDelServidor } from './reloj-del-servidor';

interface ExtraDeBuild {
  appEnv?: string;
  apiBaseUrl?: string | null;
  commit?: string | null;
  /** UF-08 (DL-169): `BE_AVISOS_DE_PRUEBA` del build; «no» apaga los avisos de prueba fuera de producción (`ambiente.ts`). */
  avisosDePrueba?: string | null;
  /** `BE_CUERPO_3D` del build: la carpeta con el cuerpo que hace los ejercicios, o nada (`nuevo/cuerpo/movimiento.ts`). */
  cuerpo3d?: string | null;
}

/**
 * PRUEBA APP WEB (borrador, docs/borradores/PLAN-APP-WEB.md): en la exportación web, Expo serializa la configuración y un
 * `null` de `extra` llega como `{}`. Sin esto, `extra.commit ? …slice()` y los avisos de prueba rompen la app al abrir.
 * Cada dato del build es un texto o `null`.
 */
const textoONulo = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const extraCrudo = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
export const extra: ExtraDeBuild = {
  appEnv: textoONulo(extraCrudo.appEnv) ?? undefined,
  apiBaseUrl: textoONulo(extraCrudo.apiBaseUrl),
  commit: textoONulo(extraCrudo.commit),
  avisosDePrueba: textoONulo(extraCrudo.avisosDePrueba),
  cuerpo3d: textoONulo(extraCrudo.cuerpo3d),
};

/**
 * PRUEBA APP WEB: en el navegador la app se presenta como WEB, nunca como APK. Así la API no le entrega el secreto de
 * renovación de la APK en el cuerpo (DL-229), que en un navegador quedaría al alcance de cualquier script, y la sesión
 * sigue con la cookie HttpOnly de reanudación del website (DL-147).
 */
export const SUPERFICIE: 'WEB' | 'APK' = Platform.OS === 'web' ? 'WEB' : 'APK';

/**
 * App web (PLAN-APP-WEB §3.1): con `API_BASE_URL=mismo-origen`, la app le habla a la API por su propio sitio (`/api/v1`):
 * el sitio estático de Render reenvía `/api/*` a la API. Así la cookie de reanudación es del mismo sitio y Safari la
 * guarda, sin dominio propio. Solo en el navegador: la APK siempre va directo a la API por HTTPS.
 */
export const MISMO_ORIGEN = 'mismo-origen';
const enElMismoOrigen = Platform.OS === 'web' && extra.apiBaseUrl === MISMO_ORIGEN;
/** La base de la API: vacía en el mismo origen (rutas relativas), o la del build. */
const baseDeLaApi = enElMismoOrigen ? '' : (extra.apiBaseUrl ?? '');

/** Sin API declarada en el build, la app lo dice en vez de inventar una URL. */
export const apiConfigurada =
  enElMismoOrigen ||
  (typeof extra.apiBaseUrl === 'string' &&
    // En el navegador también vale una API local (http://localhost), para probar en la propia PC.
    (extra.apiBaseUrl.startsWith('https://') || (Platform.OS === 'web' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(extra.apiBaseUrl))));

/**
 * Cualquier escritura olvida las lecturas recordadas, al salir y al volver la respuesta (navegación, 2026-10-03). Una
 * comida, una respuesta, el A3, un consentimiento o un vínculo pueden cambiar lo que se ve o lo que se puede ver. Vale
 * también para una escritura que falla: no se sabe qué cambió. Ver src/lecturas.ts.
 */
/**
 * Las lecturas que van por POST porque llevan una lista en el cuerpo: no escriben nada, y no olvidan lo recordado.
 * API-EJE-05, la ficha visual de los ejercicios del plan (rediseño de Entrenamiento, `fichas-de-ejercicios.ts`), y la
 * búsqueda en el catálogo, que lleva el texto en el cuerpo (DL-130): «Hoy entreno en otro lado» lo lee entero.
 */
const LECTURAS_POR_POST = ['/training/exercises/visual-sheets', '/training/exercises/search'] as const;
const rutaDe = (entrada: unknown): string => (typeof entrada === 'string' ? entrada : entrada !== null && typeof entrada === 'object' && 'url' in entrada ? String(entrada.url) : String(entrada)).split('?')[0] ?? '';
const esLecturaPorPost = (entrada: unknown): boolean => LECTURAS_POR_POST.some((r) => rutaDe(entrada).endsWith(r));

const fetchQueOlvidaAlEscribir: typeof fetch = async (entrada, init) => {
  const escribe = (init?.method ?? 'GET').toUpperCase() !== 'GET' && !esLecturaPorPost(entrada);
  if (escribe) memoria.olvidarLecturas();
  try {
    const respuesta = await fetch(entrada, init);
    // La hora del servidor, de cada respuesta: con ella se sabe qué día es «hoy» para la API (reloj-del-servidor.ts).
    relojDelServidor.registrar(respuesta.headers?.get?.('date'));
    return respuesta;
  } finally {
    if (escribe) memoria.olvidarLecturas();
  }
};

/**
 * La APK declara lo que sabe mostrar (`X-BE-Capabilities`; precierre del 2026-10-06, §2): el objetivo de cada serie
 * (API-SER-02), sin mostrar nunca los generales como si fueran los de una serie (`sesionDesdeLaOcurrencia`). Las APK
 * anteriores no la declaran, y la API no les entrega un plan que exige objetivos por serie.
 */
/**
 * Lo que declara esta APK: los objetivos de cada serie y, desde la ronda 2 de los formularios (DL-165, FR-08), las versiones
 * de formato 3 (el renglón con varias opciones y lo demás de la ronda 2), que dibuja `campos-de-formulario.tsx`.
 */
// UF-05 (DL-169): y la versión nueva de los términos y de la privacidad en «Antes de seguir». DL-178: las series de
// calentamiento, que muestra como «Calentamiento», registra con su tipo y no cuenta (`tipos-de-serie.ts`).
// DL-192 (DL-194, APK 0.32): la notación del esfuerzo (`training-effort-notation-1`). Con ella, la API manda
// `effortNotation` en API-TRN-09 y API-SER-02, y la APK pregunta y muestra el esfuerzo en RIR o en RPE
// (`esfuerzo-en-la-app.ts`); lo que manda es siempre el RIR, con su `fieldOrigins.rir`.
// DL-198: la semana de la fase (`training-week-load-1`: API-SER-02 manda `week`, el rótulo «Semana 3 de 6»; las cargas ya
// llegan con la de esa semana para todos) y el esfuerzo de la sesión (`training-session-effort-1`: `askSessionEffort`, y la
// pregunta al terminar, que se manda con API-ESF-01). Ver `esfuerzo-de-la-sesion.ts`.
// DL-202: el esfuerzo de cada serie (`training-set-effort-1`: API-SER-02 manda `askSetEffort`; con `false`, la sesión no
// muestra el campo del esfuerzo de las series). Ver `esfuerzo-de-cada-serie.ts` del dominio.
// DL-208: el sexo para los cálculos y el teléfono en el perfil propio (`profile-details-1`: API-ACC-06-PROPIA y API-ACC-06
// suman `sex` y `phone`), que la persona carga en Mis datos y con la tarjeta de Inicio.
// DL-225: la nota del día para sus profesionales (`daily-log-note-1`: API-DIA-01 y 02 suman `note` en cada día), que la
// persona escribe en «Tu día» y ve en «Tus últimos 14 días».
// DL-227: los gráficos adjuntos a una revisión de la forma nueva (`review-charts-2`: hasta ocho, también los de Analizar),
// que «Tus revisiones» muestra con su nombre, su período y su nota.
// DL-235 (ratificada por Dirección el 2026-12-10): las fotos de chequeo (`check-in-photos-1`): la sección de «Mi evolución» y el permiso propio de
// compartirlas con un profesional en «Quién ve qué» (CHECK_IN_PHOTOS, que API-CMP-01 lista solo a quien la declara).
// DL-229: la sesión renovable (`session-renewal-1`): al entrar, la API manda el primer secreto de renovación, y la sesión se
// renueva sola mientras se usa la app (`renovacion-de-sesion.ts`).
// DL-263: las series por tiempo (`training-timed-sets-1`: `repetitions` puede ser `{ seconds }`), que la app muestra con su tiempo
// y registra con cuánto duraron. Sin declararla, la API manda el tiempo al principio de la nota de la serie.
const CAPACIDADES = [
  CAPACIDAD_DATOS_DEL_PERFIL,
  CAPACIDAD_SERIES_POR_TIEMPO,
  CAPACIDAD_NOTA_DEL_DIA,
  CAPACIDAD_OBJETIVOS_POR_SERIE,
  CAPACIDAD_FORMULARIOS_FORMATO_3,
  CAPACIDAD_TEXTOS_VIGENTES,
  CAPACIDAD_TIPOS_DE_SERIE,
  CAPACIDAD_BLOQUES_DE_LA_SESION,
  CAPACIDAD_NOTACION_DEL_ESFUERZO,
  CAPACIDAD_SEMANA_DE_LA_FASE,
  CAPACIDAD_ESFUERZO_DE_LA_SESION,
  CAPACIDAD_ESFUERZO_DE_CADA_SERIE,
  CAPACIDAD_GRAFICOS_DE_ANALIZAR,
  CAPACIDAD_FOTOS_DE_CHEQUEO,
  // DL-236: la revisión de la persona trae `report` y la app lee su informe (API-INF-07).
  CAPACIDAD_INFORME_DE_REVISION,
  CAPACIDAD_RENOVACION_DE_SESION,
  // DL-239: las fotos de tus comidas, en la pantalla de los permisos del vínculo (VISUAL_EVIDENCE de API-CMP-01).
  CAPACIDAD_EVIDENCIA_AL_COMPARTIR,
] as const;

// ─── DL-229: el token vigente en cada pedido ──────────────────────────────────────────────────────

/** Lo que `api.ts` necesita de la renovación de la sesión (`renovacion-de-sesion.ts`); la conecta la raíz. */
export interface RenovacionConectada {
  tokenVigente(token: string): string | null;
  renovar(motivo: 'vencido'): Promise<'renovada' | 'pasajera' | 'agotada' | 'perdida' | 'sin-sesion'>;
  codigoDeLaPerdida(): 'SESSION_EXPIRED' | 'SESSION_INVALID' | null;
}

let renovacion: RenovacionConectada | null = null;

/** La raíz conecta la renovación de la sesión al crearla (App.tsx). */
export function conectarLaRenovacion(r: RenovacionConectada | null): void {
  renovacion = r;
}

/** El token de un pedido, si lleva uno. */
function bearerDe(init: RequestInit | undefined): string | null {
  const h = init?.headers as Record<string, string> | undefined;
  const valor = h?.Authorization ?? h?.authorization;
  return typeof valor === 'string' && valor.startsWith('Bearer ') ? valor.slice('Bearer '.length) : null;
}

const conBearer = (init: RequestInit | undefined, token: string): RequestInit => ({ ...init, headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` } });

/** El código de error de una respuesta, leído de una copia (la original sigue sin leer para quien la pidió). */
async function codigoDeError(respuesta: Response): Promise<string | null> {
  try {
    const cuerpo = (await respuesta.clone().json()) as { error?: { code?: unknown } };
    return typeof cuerpo.error?.code === 'string' ? cuerpo.error.code : null;
  } catch {
    return null;
  }
}

/** Una respuesta de sesión no válida, con la forma de la API, para que la pantalla diga lo mismo que la renovación. */
const respuestaDeSesion = (codigo: string): Response =>
  new Response(JSON.stringify({ error: { code: codigo, message: 'La sesión no es válida.' } }), { status: 401, headers: { 'Content-Type': 'application/json' } });

/**
 * DL-229: cada pedido con el token de una sesión renovable sale con el token vigente (las pantallas siguen con el que
 * recibieron al entrar). Si vuelve `SESSION_EXPIRED`, se renueva y se repite el pedido una vez con el token nuevo: la
 * API lo rechazó antes de hacer nada, así que repetirlo no duplica nada. Si la renovación no pudo llegar a la API, el
 * pedido falla como sin conexión: la sesión sigue. Solo una respuesta definitiva de la API llega a la pantalla como
 * sesión perdida.
 */
const fetchConRenovacion: typeof fetch = async (entrada, init) => {
  const r = renovacion;
  const bearer = bearerDe(init);
  const vigente = r && bearer ? r.tokenVigente(bearer) : null;
  if (!r || !bearer || vigente === null) return fetchQueOlvidaAlEscribir(entrada, init);
  const respuesta = await fetchQueOlvidaAlEscribir(entrada, conBearer(init, vigente));
  if (respuesta.status !== 401 || (await codigoDeError(respuesta)) !== 'SESSION_EXPIRED') return respuesta;
  const desenlace = await r.renovar('vencido');
  const nuevo = desenlace === 'renovada' ? r.tokenVigente(bearer) : null;
  if (nuevo) return fetchQueOlvidaAlEscribir(entrada, conBearer(init, nuevo));
  if (desenlace === 'pasajera') throw new TypeError('No se pudo renovar la sesión: sin conexión con BE.');
  const codigo = desenlace === 'perdida' ? r.codigoDeLaPerdida() : null;
  return codigo && codigo !== 'SESSION_EXPIRED' ? respuestaDeSesion(codigo) : respuesta;
};

export const api = crearClienteBe({ baseUrl: `${baseDeLaApi}/api/v1`, superficie: SUPERFICIE, capacidades: CAPACIDADES, fetch: fetchConRenovacion });

/**
 * API-ACC-02-RENOVACION (DL-229) con la señal para cortarla: la usa la renovación (`renovacion-de-sesion.ts`). No lleva
 * Bearer: no pasa por el cambio de token.
 */
export function renovarSesionConSenal(secreto: string, siguiente: string, senal: AbortSignal) {
  return clienteConSenal(senal).renovarSesion(secreto, siguiente);
}

/**
 * API-ACC-05 con una señal para cortar el pedido (precierre del 2026-10-06, §5): la verificación de la credencial al
 * abrir la app espera hasta un minuto y, si no hay respuesta, corta el pedido antes de ofrecer otro. Es el mismo cliente,
 * con la señal en cada `fetch`.
 */
export function consultarCuentaConSenal(token: string, senal: AbortSignal) {
  const conSenal = clienteConSenal(senal);
  return conSenal.consultarCuenta(token);
}

/**
 * API-ACC-07 con tope (UF-01, «Antes de seguir»; DL-169): la raíz espera esta respuesta antes de mostrar la cuenta, y un
 * pedido que no responde no la deja esperando. Cumplido el tope, el pedido se corta y vale como uno sin red
 * (`nombre-obligatorio.ts`).
 */
export function loQueFaltaParaSeguirConTope(token: string, topeMs: number) {
  const controlador = new AbortController();
  const tope = setTimeout(() => controlador.abort(), topeMs);
  const conSenal = clienteConSenal(controlador.signal);
  return conSenal.loQueFaltaParaSeguir(token).finally(() => clearTimeout(tope));
}

/**
 * El mismo cliente, con la señal en cada `fetch`: la misma base, la misma superficie, las mismas capacidades y el token
 * vigente de la sesión renovable (DL-229).
 */
function clienteConSenal(senal: AbortSignal) {
  return crearClienteBe({ baseUrl: `${baseDeLaApi}/api/v1`, superficie: SUPERFICIE, capacidades: CAPACIDADES, fetch: (entrada, init) => fetchConRenovacion(entrada, { ...init, signal: senal }) });
}

/** Una key por intento lógico; los reintentos del mismo intento la reusan (10-B10:430-438). */
export function nuevaClaveDeIdempotencia(): string {
  return `apk-${randomUUID()}`;
}
