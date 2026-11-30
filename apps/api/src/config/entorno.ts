/**
 * Validación de configuración al arranque (07 §27, TEST-RUN-004).
 * Si la configuración es inválida el proceso no arranca: el readiness gate del deploy
 * falla y la plataforma conserva la versión anterior (07 §36).
 * Nunca se imprimen valores: solo nombres de variables (08 §32).
 */
import { direccionDeContacto, esAlcance, PRESUPUESTO_DEL_PROVEEDOR_MS, TipoDePerfilProfesional, type Alcance } from '@be/domain';

export const AMBIENTES = ['development', 'test', 'production'] as const;
export type Ambiente = (typeof AMBIENTES)[number];

export interface Limite {
  readonly maximo: number;
  readonly ventanaMs: number;
}

export interface Entorno {
  readonly appEnv: Ambiente;
  readonly port: number;
  readonly databaseUrl: string;
  readonly corsAllowedOrigins: readonly string[];
  /** Firma de sesión (HS256). Mínimo 32 caracteres; lo genera Render (render.yaml generateValue). */
  readonly jwtSecret: string;
  /** 08 §24.2: bcrypt costo 10 como mínimo. */
  readonly costoBcrypt: number;
  /**
   * 08 §38 PROPUESTA BE (DEUDA_LEGAJO DL-015): login 5 / 15 min por red + identificador; login global 100 / 15 min por
   * red («global por IP: generoso», 08:786); login 20 / 15 min por identificador desde cualquier red (defensa en
   * profundidad ante pools de direcciones, DL-030); registro 10 / h por red. Red = IPv4 o prefijo /64 de IPv6.
   * WP-03: consultas protegidas por el PDP, 120 / min por actor. Cada una registra sus decisiones, que no se borran:
   * sin límite, una sola cuenta podría llenar la base (revisión adversarial del PDP, hallazgo 11).
   * WP-INVITACION (DL-136): ver o usar una invitación, 10 / 15 min por cuenta, desde cualquier red (como el cupo por
   * identificador del login, DL-030): adivinar un código de 40 bits no es viable con ese ritmo.
   * DL-147: reanudar la sesión del website, 300 / 15 min por red: cada recarga de cada pestaña es una, y un consultorio
   * entero puede salir por la misma IP. El secreto es de 256 bits: el cupo no protege de adivinarlo sino de un cliente que
   * reintenta sin parar.
   */
  readonly limites: {
    readonly login: Limite;
    readonly loginPorIp: Limite;
    readonly loginPorIdentificador: Limite;
    readonly registro: Limite;
    readonly consultaProtegida: Limite;
    readonly invitacion: Limite;
    readonly reanudacion: Limite;
    /** WP-ADMINISTRACION (DL-155): el primer factor de Administración, 5 / 15 min por red + correo (como el login). */
    readonly loginAdministrativo: Limite;
    /** WP-ADMINISTRACION: los códigos del segundo factor, 10 / 15 min por identidad, desde cualquier red. */
    readonly segundoFactor: Limite;
    /**
     * UF-03 (DL-169): pedir la recuperación del acceso, 3 / h por correo desde cualquier red (08 §38: «recuperación: 3/hora»),
     * exista o no la cuenta; y 30 / h por red, para que nadie barra correos ajenos.
     */
    readonly recuperacion: Limite;
    readonly recuperacionPorIp: Limite;
    /** UF-03: completar la recuperación, 10 / 15 min por red. Además, cinco códigos que no valen anulan el pedido (en la base). */
    readonly completarRecuperacion: Limite;
    /**
     * UF-06 (DL-169; revisión adversarial de la etapa 2): pedir un derecho (API-RGT-01) y crear una exportación (API-EXP-01),
     * 10 / h por identidad y por operación, desde cualquier red. Sin cupo, una sesión llenaba la cola de Administración de
     * pedidos con plazo legal y habilitaba rutas para armar archivos pesados sin límite.
     */
    readonly derechos: Limite;
    /**
     * DL-206 (revisión adversaria, A1): las notificaciones de Mercado Pago (API-SUS-06), 120 por minuto por red. Es una ruta
     * pública: sin cupo, cualquiera la llamaba sin parar.
     */
    readonly notificacionesDePagos: Limite;
    /** DL-206 (B7): suscribirse, sincronizar y dar de baja (API-SUS-03 a 05), 30 cada 15 minutos por identidad y operación. */
    readonly suscripcion: Limite;
  };
  /** Saltos de proxy confiables para `req.ip` (Express `trust proxy`). Render: 1. */
  readonly saltosDeProxy: number;
  /** WP-03 · plazo de caducidad de una solicitud de vínculo (DEUDA_LEGAJO DL-037). 30 días por defecto. */
  readonly caducidadDeSolicitudMs: number;
  /**
   * WP-03 · profesionales de demostración que el servicio interno verifica y habilita al arrancar (DEUDA_LEGAJO DL-036).
   * Solo en `test` y `development`, identificados por su identidad ya registrada. Vacío por defecto.
   */
  readonly demoProfesionales: readonly ProfesionalDeDemostracion[];
  /**
   * WP-08 · los proveedores de la importación controlada (RF-028, RF-038). La URL base es configurable para que las
   * pruebas usen un proveedor falso y la CI nunca dependa de un tercero (docs/paquetes/WP-08.md D-H).
   */
  readonly proveedores: ProveedoresExternos;
  /**
   * DL-120 · dónde se guardan los bytes de los medios privados (`BE_MEDIOS_ALMACEN`). Solo `postgres`, la base existente:
   * sobrevive a un reinicio y no usa el disco del contenedor (07 §25). Un almacenamiento compatible con S3 necesita un
   * bucket privado y sus credenciales, que no están contratados: pedirlo falla al arrancar.
   */
  readonly mediosAlmacen: AlmacenDeMediosConfigurado;
  /**
   * DL-125 · si la API exige el acto `EVIDENCIA_VISUAL` (08 §12.4) para subir la foto de una comida (API-MED-01) y para que
   * el profesional la vea (API-MED-03) (`BE_EVIDENCIA_VISUAL_EXIGIDA`, `true` o `false`). Por defecto, `false`: el texto
   * es una propuesta, pendiente de aprobación de Dirección y de validación jurídica, y activar la exigencia es su decisión
   * (precierre del 2026-10-06, §6). Las operaciones del acto (API-EVI-01 a 04) responden igual con o sin ella.
   */
  readonly evidenciaVisualExigida: boolean;
  /**
   * WP-NOVEDADES-Y-AVISOS (DL-133) · el canal de los avisos push (RF-062). `expo` (`BE_AVISOS_PUSH`) los envía por Expo
   * Push (`EXPO_PUSH_URL`, por defecto https://exp.host; `EXPO_ACCESS_TOKEN`, opcional, si el proyecto de Expo exige la
   * seguridad reforzada de los avisos). Sin valor, `desactivado`: las novedades se guardan igual y no sale ningún aviso
   * (CI y desarrollo, que nunca dependen de un tercero). El token de acceso es un secreto: nunca se imprime.
   */
  readonly avisos: { readonly canal: CanalDeAvisos; readonly expoUrl: string; readonly expoToken: string | null; readonly presupuestoMs: number };
  /**
   * DL-133 · el secreto con que la tarea programada de la plataforma llama a la corrida de los recordatorios (07 §24: «cron
   * administrado de la plataforma llamando un endpoint interno idempotente»; `BE_SECRETO_DE_TAREAS`, 32 caracteres como
   * mínimo, lo genera Render). Sin valor, esa ruta responde 404.
   */
  readonly secretoDeTareas: string | null;
  /**
   * WP-ACCESO-GOOGLE (DL-138) · entrar con Google, verificado por la API (RF-003, UC-E05).
   * - `GOOGLE_CLIENT_IDS`: los client IDs de OAuth de BE que puede nombrar la audiencia del ID token (el del website y el
   *   de la APK), separados por coma. Son públicos, no secretos. Sin valor, la familia GOO responde 503 y el acceso local
   *   sigue igual (UC-E05 E01: «se informa la contingencia y se ofrece acceso local»).
   * - `GOOGLE_JWKS_URL`: de dónde se leen las claves públicas de Google. Por defecto, la de Google; https en producción.
   *   Configurable para que las pruebas firmen con claves propias y nunca dependan de la red (como WP-08 D-H).
   */
  readonly google: { readonly clientIds: readonly string[]; readonly jwksUrl: string; readonly presupuestoMs: number };
  /**
   * WP-ADMINISTRACION (DL-155) · la clave del segundo factor (`BE_CLAVE_DEL_SEGUNDO_FACTOR`, 32 bytes o más en base64, común
   * o url: `generateValue` de Render la da en base64 común, con «+» y «/»). De ella se derivan (HKDF) la clave que cifra los
   * secretos TOTP y la que firma las huellas de los códigos de recuperación. Es un secreto: nunca se imprime. Sin valor, la
   * administración responde «no configurada» (503) y el resto de BE sigue igual.
   */
  readonly claveDelSegundoFactor: Buffer | null;
  /**
   * UF-03 de WP-USO-FINAL (DL-169; UF-D9) · el correo de BE, para los códigos de recuperación del acceso. Lo elige Dirección:
   * un proveedor transaccional con DPA y un remitente de un dominio propio. Las tres juntas o ninguna:
   * - `BE_CORREO_PROVEEDOR`: `brevo` o `postmark`. Sin valor, BE no manda correos y rige la recuperación asistida.
   * - `BE_CORREO_CLAVE`: la clave de la API del proveedor. Es un secreto: nunca se imprime.
   * - `BE_CORREO_REMITENTE`: la dirección que manda (del dominio propio, verificado en el proveedor).
   * - `BE_CORREO_URL`: opcional; el origen de la API del proveedor (por defecto, el suyo; https en producción). Configurable
   *   para que las pruebas usen un proveedor falso local y la CI nunca dependa de un tercero (como WP-08 D-H).
   */
  readonly correo: CorreoConfigurado | null;
  /**
   * UF-07 de WP-USO-FINAL (DL-169) · el canal de ayuda y contacto que publica API-SOP-01. Las direcciones las define
   * Dirección y nunca se escriben en el código: `BE_CONTACTO_SOPORTE` (la app, la cuenta, recuperar el acceso, entrar como
   * profesional) y `BE_CONTACTO_PRIVACIDAD` (los datos y los derechos, 08 §19). Cada una es optativa: sin ella, `null`, y
   * las pantallas dicen que el canal todavía no está publicado. En producción no pueden ser de un dominio reservado.
   */
  readonly contacto: { readonly soporte: string | null; readonly privacidad: string | null };
  /**
   * WP-SUSCRIPCIONES (DL-206) · los pagos de las suscripciones de los profesionales. Ningún valor se imprime.
   * - `MERCADOPAGO_ACCESS_TOKEN`: el Access Token de la aplicación de Mercado Pago (en prueba, el del vendedor de prueba). Es
   *   un secreto. Sin él, fuera de producción, BE usa el proveedor simulado (SUS-D06); en producción, los pagos no están
   *   disponibles (503) y el resto de BE sigue igual.
   * - `MERCADOPAGO_WEBHOOK_SECRET`: la clave secreta de las notificaciones (Webhooks), con la que se verifica `x-signature`.
   *   Es un secreto. Sin ella, la ruta de las notificaciones responde 503 y no guarda nada. Con el Access Token es
   *   obligatoria (B9): sin ella Mercado Pago no podría avisar los pagos, y la API no arranca.
   * - `MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA`: solo en prueba, y obligatoria en prueba con el Access Token: el correo
   *   del comprador de prueba, que va como `payer_email`. Fuera de producción nunca va el correo real de un profesional
   *   (SUS-D17): sin ella, la API no arranca.
   * - `MERCADOPAGO_API_URL`: opcional; el origen de la API (por defecto, https://api.mercadopago.com; https en producción).
   *   Configurable para que las pruebas usen un Mercado Pago falso local y la CI nunca dependa de un tercero (como WP-08 D-H).
   * - `BE_URL_DEL_WEBSITE`: opcional; el origen del website, para la `back_url` y el enlace del pago simulado. Por omisión,
   *   el primer origen de `CORS_ALLOWED_ORIGINS`.
   */
  readonly pagos: PagosConfigurados;
}

/** Cómo cobra este ambiente (DL-206). */
export interface PagosConfigurados {
  /** `NO_DISPONIBLE`: producción sin credenciales; nada se cobra ni se simula. */
  readonly proveedor: 'MERCADO_PAGO' | 'SIMULADO' | 'NO_DISPONIBLE';
  /** SUS-D07: fuera de producción, siempre prueba; en producción, real, salvo un Access Token de prueba («TEST-…»). */
  readonly modo: 'TEST' | 'LIVE';
  readonly mercadoPago: { readonly accessToken: string; readonly apiUrl: string; readonly compradorDePrueba: string | null } | null;
  readonly secretoDeNotificaciones: string | null;
  /** El origen del website, sin barra final; `null` si no se conoce. */
  readonly urlDelWebsite: string | null;
  readonly presupuestoMs: number;
}

/** Dónde atiende la API de Mercado Pago. */
export const ORIGEN_DE_MERCADO_PAGO = 'https://api.mercadopago.com';

export const PROVEEDORES_DE_CORREO = ['brevo', 'postmark'] as const;
export type ProveedorDeCorreo = (typeof PROVEEDORES_DE_CORREO)[number];

export interface CorreoConfigurado {
  readonly proveedor: ProveedorDeCorreo;
  readonly clave: string;
  readonly remitente: string;
  /** El origen de la API del proveedor, sin ruta. */
  readonly url: string;
  readonly presupuestoMs: number;
}

/** Dónde atiende la API de cada proveedor (su origen público). */
export const ORIGEN_DEL_PROVEEDOR_DE_CORREO: Readonly<Record<ProveedorDeCorreo, string>> = {
  brevo: 'https://api.brevo.com',
  postmark: 'https://api.postmarkapp.com',
};

/** Dónde publica Google las claves con que firma los ID tokens (OpenID Connect, `jwks_uri` de accounts.google.com). */
export const JWKS_DE_GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs';
/** La forma de un client ID de OAuth de Google: `<número>-<letras y números>.apps.googleusercontent.com`. */
const CLIENT_ID_DE_GOOGLE = /^[0-9]+-[0-9a-z]+\.apps\.googleusercontent\.com$/;

export const CANALES_DE_AVISOS = ['expo', 'desactivado'] as const;
export type CanalDeAvisos = (typeof CANALES_DE_AVISOS)[number];

export const ALMACENES_DE_MEDIOS = ['postgres'] as const;
export type AlmacenDeMediosConfigurado = (typeof ALMACENES_DE_MEDIOS)[number];

export interface ProveedoresExternos {
  /** Origen https de Open Food Facts, sin ruta. Por defecto, el público. */
  readonly openFoodFactsUrl: string;
  /** Origen https de wger, sin ruta. Por defecto, el público. */
  readonly wgerUrl: string;
  /** Presupuesto de tiempo de cada consulta (D-E: 5 s, sin reintentos dentro de la request). */
  readonly presupuestoMs: number;
}

export interface ProfesionalDeDemostracion {
  /** Identidad ya registrada por la API pública: el identificador BE de la cuenta demo. */
  readonly identidadId: string;
  readonly alcance: Alcance;
  readonly tipo: TipoDePerfilProfesional;
  readonly nombreVisible: string;
  /**
   * WP-ADMINISTRACION: `VERIFICADO` (por omisión) deja el área verificada y habilitada; `PENDIENTE` la presenta y la deja
   * pendiente de revisión, para que la resuelva Administración. Ninguno pisa una decisión administrativa (D-7).
   */
  readonly estadoInicial: 'VERIFICADO' | 'PENDIENTE';
}

const COSTO_BCRYPT_MINIMO = 10;
const LARGO_MINIMO_JWT_SECRET = 32;

export function leerEntorno(env: NodeJS.ProcessEnv = process.env): Entorno {
  const errores: string[] = [];

  const appEnv = env.APP_ENV;
  if (!appEnv || !(AMBIENTES as readonly string[]).includes(appEnv)) {
    errores.push(`APP_ENV debe ser uno de: ${AMBIENTES.join(', ')}`);
  }

  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) errores.push('DATABASE_URL es obligatoria');

  const port = env.PORT === undefined || env.PORT === '' ? 3000 : Number(env.PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) errores.push('PORT debe ser un entero entre 1 y 65535');

  const corsAllowedOrigins = (env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0);
  // 07 §29 / 08 T-19: CORS nunca `*`.
  if (corsAllowedOrigins.includes('*')) errores.push('CORS_ALLOWED_ORIGINS no admite "*"');

  const jwtSecret = env.JWT_SECRET ?? '';
  if (jwtSecret.length < LARGO_MINIMO_JWT_SECRET) errores.push(`JWT_SECRET es obligatorio (mínimo ${LARGO_MINIMO_JWT_SECRET} caracteres)`);

  const costoBcrypt = entero(env.BCRYPT_COST, COSTO_BCRYPT_MINIMO);
  if (costoBcrypt === null || costoBcrypt < COSTO_BCRYPT_MINIMO || costoBcrypt > 15) {
    errores.push(`BCRYPT_COST debe ser un entero entre ${COSTO_BCRYPT_MINIMO} y 15`);
  }

  const limites = {
    login: limite(env.RATE_LIMIT_LOGIN_MAX, env.RATE_LIMIT_LOGIN_WINDOW_MS, 5, 15 * 60 * 1000, 'RATE_LIMIT_LOGIN', errores),
    loginPorIp: limite(env.RATE_LIMIT_LOGIN_IP_MAX, env.RATE_LIMIT_LOGIN_IP_WINDOW_MS, 100, 15 * 60 * 1000, 'RATE_LIMIT_LOGIN_IP', errores),
    loginPorIdentificador: limite(
      env.RATE_LIMIT_LOGIN_ID_MAX,
      env.RATE_LIMIT_LOGIN_ID_WINDOW_MS,
      20,
      15 * 60 * 1000,
      'RATE_LIMIT_LOGIN_ID',
      errores,
    ),
    registro: limite(env.RATE_LIMIT_REGISTRO_MAX, env.RATE_LIMIT_REGISTRO_WINDOW_MS, 10, 60 * 60 * 1000, 'RATE_LIMIT_REGISTRO', errores),
    consultaProtegida: limite(
      env.RATE_LIMIT_CONSULTA_PROTEGIDA_MAX,
      env.RATE_LIMIT_CONSULTA_PROTEGIDA_WINDOW_MS,
      120,
      60 * 1000,
      'RATE_LIMIT_CONSULTA_PROTEGIDA',
      errores,
    ),
    invitacion: limite(env.RATE_LIMIT_INVITACION_MAX, env.RATE_LIMIT_INVITACION_WINDOW_MS, 10, 15 * 60 * 1000, 'RATE_LIMIT_INVITACION', errores),
    reanudacion: limite(env.RATE_LIMIT_REANUDACION_MAX, env.RATE_LIMIT_REANUDACION_WINDOW_MS, 300, 15 * 60 * 1000, 'RATE_LIMIT_REANUDACION', errores),
    loginAdministrativo: limite(env.RATE_LIMIT_LOGIN_ADMIN_MAX, env.RATE_LIMIT_LOGIN_ADMIN_WINDOW_MS, 5, 15 * 60 * 1000, 'RATE_LIMIT_LOGIN_ADMIN', errores),
    segundoFactor: limite(env.RATE_LIMIT_SEGUNDO_FACTOR_MAX, env.RATE_LIMIT_SEGUNDO_FACTOR_WINDOW_MS, 10, 15 * 60 * 1000, 'RATE_LIMIT_SEGUNDO_FACTOR', errores),
    recuperacion: limite(env.RATE_LIMIT_RECUPERACION_MAX, env.RATE_LIMIT_RECUPERACION_WINDOW_MS, 3, 60 * 60 * 1000, 'RATE_LIMIT_RECUPERACION', errores),
    recuperacionPorIp: limite(env.RATE_LIMIT_RECUPERACION_IP_MAX, env.RATE_LIMIT_RECUPERACION_IP_WINDOW_MS, 30, 60 * 60 * 1000, 'RATE_LIMIT_RECUPERACION_IP', errores),
    completarRecuperacion: limite(
      env.RATE_LIMIT_COMPLETAR_RECUPERACION_MAX,
      env.RATE_LIMIT_COMPLETAR_RECUPERACION_WINDOW_MS,
      10,
      15 * 60 * 1000,
      'RATE_LIMIT_COMPLETAR_RECUPERACION',
      errores,
    ),
    derechos: limite(env.RATE_LIMIT_DERECHOS_MAX, env.RATE_LIMIT_DERECHOS_WINDOW_MS, 10, 60 * 60 * 1000, 'RATE_LIMIT_DERECHOS', errores),
    notificacionesDePagos: limite(
      env.RATE_LIMIT_NOTIFICACIONES_DE_PAGOS_MAX,
      env.RATE_LIMIT_NOTIFICACIONES_DE_PAGOS_WINDOW_MS,
      120,
      60 * 1000,
      'RATE_LIMIT_NOTIFICACIONES_DE_PAGOS',
      errores,
    ),
    suscripcion: limite(env.RATE_LIMIT_SUSCRIPCION_MAX, env.RATE_LIMIT_SUSCRIPCION_WINDOW_MS, 30, 15 * 60 * 1000, 'RATE_LIMIT_SUSCRIPCION', errores),
  };

  const saltosDeProxy = entero(env.TRUST_PROXY_HOPS, 1);
  if (saltosDeProxy === null || saltosDeProxy < 0 || saltosDeProxy > 5) errores.push('TRUST_PROXY_HOPS debe ser un entero entre 0 y 5');

  const diasDeCaducidad = entero(env.SOLICITUD_DE_VINCULO_CADUCIDAD_DIAS, 30);
  if (diasDeCaducidad === null || diasDeCaducidad < 1 || diasDeCaducidad > 365) {
    errores.push('SOLICITUD_DE_VINCULO_CADUCIDAD_DIAS debe ser un entero entre 1 y 365');
  }

  const demoProfesionales = leerDemoProfesionales(env.BE_DEMO_PROFESIONALES, appEnv, errores);

  // WP-08 D-H: el origen del proveedor es configurable (las pruebas usan un proveedor falso local); en producción
  // tiene que ser https, y un origen local solo se admite fuera de producción.
  const origenDeProveedor = (valor: string | undefined, porDefecto: string, nombre: string): string => {
    const origen = (valor ?? porDefecto).replace(/\/+$/, '');
    const esLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen);
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(origen) && !(esLocal && appEnv !== 'production')) errores.push(`${nombre} debe ser un origen https sin ruta`);
    return origen;
  };
  const proveedores: ProveedoresExternos = {
    openFoodFactsUrl: origenDeProveedor(env.OPEN_FOOD_FACTS_BASE_URL, 'https://world.openfoodfacts.org', 'OPEN_FOOD_FACTS_BASE_URL'),
    wgerUrl: origenDeProveedor(env.WGER_BASE_URL, 'https://wger.de', 'WGER_BASE_URL'),
    presupuestoMs: PRESUPUESTO_DEL_PROVEEDOR_MS,
  };

  // DL-120: sin valor, la base existente. Otro valor no se interpreta: el mensaje nombra la variable, nunca el valor.
  const almacen = (env.BE_MEDIOS_ALMACEN ?? '').trim() || 'postgres';
  if (!(ALMACENES_DE_MEDIOS as readonly string[]).includes(almacen)) {
    errores.push('BE_MEDIOS_ALMACEN solo admite «postgres»: el almacenamiento compatible con S3 no está configurado (DL-120)');
  }

  // DL-125: solo `true` o `false`; sin valor, `false`. Otro valor no se interpreta.
  const exigida = (env.BE_EVIDENCIA_VISUAL_EXIGIDA ?? '').trim() || 'false';
  if (exigida !== 'true' && exigida !== 'false') errores.push('BE_EVIDENCIA_VISUAL_EXIGIDA solo admite «true» o «false» (DL-125)');

  // DL-133: el canal de los avisos y el secreto de la tarea programada. Ningún valor se imprime.
  const canal = (env.BE_AVISOS_PUSH ?? '').trim() || 'desactivado';
  if (!(CANALES_DE_AVISOS as readonly string[]).includes(canal)) errores.push('BE_AVISOS_PUSH solo admite «expo» o «desactivado» (DL-133)');
  const expoUrl = origenDeProveedor(env.EXPO_PUSH_URL, 'https://exp.host', 'EXPO_PUSH_URL');
  const expoToken = (env.EXPO_ACCESS_TOKEN ?? '').trim() || null;
  if (expoToken !== null && (expoToken.length > 200 || /\s/.test(expoToken))) errores.push('EXPO_ACCESS_TOKEN no tiene la forma de un token de acceso de Expo');
  const secretoDeTareas = (env.BE_SECRETO_DE_TAREAS ?? '').trim() || null;
  if (secretoDeTareas !== null && secretoDeTareas.length < 32) errores.push('BE_SECRETO_DE_TAREAS debe tener al menos 32 caracteres');

  // DL-138: los client IDs de Google y el origen de sus claves. Un client ID mal copiado (o un secreto pegado en su lugar)
  // no arranca; el mensaje nombra la variable, nunca el valor.
  const clientIds = (env.GOOGLE_CLIENT_IDS ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
  if (clientIds.some((c) => !CLIENT_ID_DE_GOOGLE.test(c))) errores.push('GOOGLE_CLIENT_IDS solo admite client IDs de Google (…apps.googleusercontent.com), separados por coma');
  const jwksUrl = (env.GOOGLE_JWKS_URL ?? '').trim() || JWKS_DE_GOOGLE;
  const jwksLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S*$/.test(jwksUrl);
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?\/\S*$/i.test(jwksUrl) && !(jwksLocal && appEnv !== 'production')) errores.push('GOOGLE_JWKS_URL debe ser una URL https');

  // WP-ADMINISTRACION: la clave del segundo factor, en base64url, de 32 bytes como mínimo. El mensaje nombra la variable,
  // nunca el valor.
  const claveCruda = (env.BE_CLAVE_DEL_SEGUNDO_FACTOR ?? '').trim();
  let claveDelSegundoFactor: Buffer | null = null;
  if (claveCruda !== '') {
    // El decodificador base64 de Node acepta los dos alfabetos (común y url); la forma se comprueba antes, para que un texto
    // que no es base64 no se decodifique a medias.
    const decodificada = /^[A-Za-z0-9+/_-]+={0,2}$/.test(claveCruda) ? Buffer.from(claveCruda, 'base64') : Buffer.alloc(0);
    if (decodificada.length < 32) errores.push('BE_CLAVE_DEL_SEGUNDO_FACTOR debe ser base64 (común o url) de 32 bytes o más');
    else claveDelSegundoFactor = decodificada;
  }

  // UF-03: el correo de BE. Las tres variables juntas o ninguna; el mensaje nombra la variable, nunca el valor.
  const correo = leerCorreo(env, appEnv, errores, origenDeProveedor);
  // UF-07: el canal de ayuda y contacto. Cada dirección, optativa; el mensaje nombra la variable, nunca el valor.
  const contacto = { soporte: leerContacto(env.BE_CONTACTO_SOPORTE, 'BE_CONTACTO_SOPORTE', appEnv, errores), privacidad: leerContacto(env.BE_CONTACTO_PRIVACIDAD, 'BE_CONTACTO_PRIVACIDAD', appEnv, errores) };
  // DL-206: los pagos de las suscripciones. El mensaje nombra la variable, nunca el valor.
  const pagos = leerPagos(env, appEnv, corsAllowedOrigins, errores, origenDeProveedor);

  if (errores.length > 0) {
    throw new Error(`Configuración inválida: ${errores.join('; ')}`);
  }

  return {
    appEnv: appEnv as Ambiente,
    port,
    databaseUrl: databaseUrl as string,
    corsAllowedOrigins,
    jwtSecret,
    costoBcrypt: costoBcrypt as number,
    limites,
    saltosDeProxy: saltosDeProxy as number,
    caducidadDeSolicitudMs: (diasDeCaducidad ?? 30) * 24 * 60 * 60 * 1000,
    demoProfesionales,
    proveedores,
    mediosAlmacen: almacen as AlmacenDeMediosConfigurado,
    evidenciaVisualExigida: exigida === 'true',
    avisos: { canal: canal as CanalDeAvisos, expoUrl, expoToken, presupuestoMs: PRESUPUESTO_DEL_PROVEEDOR_MS },
    secretoDeTareas,
    google: { clientIds: [...new Set(clientIds)], jwksUrl, presupuestoMs: PRESUPUESTO_DEL_PROVEEDOR_MS },
    claveDelSegundoFactor,
    correo,
    contacto,
    pagos,
  };
}

/** Un secreto de una variable: sin espacios y con un largo razonable. Vacío, `null`. */
function secretoDe(valor: string | undefined, nombre: string, minimo: number, errores: string[]): string | null {
  const texto = (valor ?? '').trim();
  if (texto === '') return null;
  if (texto.length < minimo || texto.length > 300 || /\s/.test(texto)) {
    errores.push(`${nombre} no tiene la forma esperada (de ${minimo} a 300 caracteres, sin espacios)`);
    return null;
  }
  return texto;
}

/**
 * Los pagos de las suscripciones (DL-206): con el Access Token, Mercado Pago; sin él, el proveedor simulado fuera de
 * producción (SUS-D06) o nada en producción. La `back_url` necesita el origen del website: con credenciales y sin
 * saberlo, no arranca.
 */
function leerPagos(env: NodeJS.ProcessEnv, appEnv: string | undefined, cors: readonly string[], errores: string[], origen: (valor: string | undefined, porDefecto: string, nombre: string) => string): PagosConfigurados {
  const accessToken = secretoDe(env.MERCADOPAGO_ACCESS_TOKEN, 'MERCADOPAGO_ACCESS_TOKEN', 20, errores);
  const secretoDeNotificaciones = secretoDe(env.MERCADOPAGO_WEBHOOK_SECRET, 'MERCADOPAGO_WEBHOOK_SECRET', 16, errores);
  const enProduccion = appEnv === 'production';
  const modo: PagosConfigurados['modo'] = !enProduccion || (accessToken?.startsWith('TEST-') ?? false) ? 'TEST' : 'LIVE';
  const comprador = (env.MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA ?? '').trim().toLowerCase() || null;
  if (comprador !== null) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(comprador) || comprador.length > 254) errores.push('MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA debe ser una dirección de correo');
    if (modo === 'LIVE') errores.push('MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA es solo para el modo prueba: en producción paga la cuenta del profesional');
  }
  const crudo = (env.BE_URL_DEL_WEBSITE ?? '').trim().replace(/\/+$/, '');
  let urlDelWebsite: string | null = null;
  if (crudo !== '') {
    const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(crudo);
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(crudo) && !(local && !enProduccion)) errores.push('BE_URL_DEL_WEBSITE debe ser un origen https sin ruta');
    else urlDelWebsite = crudo;
  } else urlDelWebsite = cors[0]?.replace(/\/+$/, '') ?? null;
  if (accessToken && !urlDelWebsite) errores.push('MERCADOPAGO_ACCESS_TOKEN necesita el origen del website (BE_URL_DEL_WEBSITE o CORS_ALLOWED_ORIGINS) para la back_url');
  // B9: sin la clave de las notificaciones, Mercado Pago cobraría y BE no se enteraría.
  if (accessToken && !secretoDeNotificaciones) errores.push('MERCADOPAGO_ACCESS_TOKEN necesita MERCADOPAGO_WEBHOOK_SECRET: sin ella, BE no puede verificar los avisos de los pagos');
  // SUS-D17 (seguridad del dinero): en prueba paga el comprador de prueba; nunca se manda el correo real de un profesional.
  if (accessToken && modo === 'TEST' && !comprador) errores.push('MERCADOPAGO_ACCESS_TOKEN en modo prueba necesita MERCADOPAGO_EMAIL_DEL_COMPRADOR_DE_PRUEBA: en prueba no se manda el correo real de nadie');
  const apiUrl = origen(env.MERCADOPAGO_API_URL, ORIGEN_DE_MERCADO_PAGO, 'MERCADOPAGO_API_URL');
  return {
    proveedor: accessToken ? 'MERCADO_PAGO' : enProduccion ? 'NO_DISPONIBLE' : 'SIMULADO',
    modo,
    mercadoPago: accessToken ? { accessToken, apiUrl, compradorDePrueba: comprador } : null,
    secretoDeNotificaciones,
    urlDelWebsite,
    presupuestoMs: PRESUPUESTO_DEL_PROVEEDOR_MS,
  };
}

/** Los dominios reservados para ejemplos (RFC 2606 y RFC 6761): en producción, una dirección de ellos no es un canal. */
const DOMINIO_RESERVADO = /@(?:[a-z0-9-]+\.)*(?:invalid|example|test|localhost)$|@(?:[a-z0-9-]+\.)*example\.(?:com|net|org)$/;

/** Una dirección del canal de contacto (UF-07): optativa; si está, un correo, y en producción no de un dominio reservado. */
function leerContacto(valor: string | undefined, nombre: string, appEnv: string | undefined, errores: string[]): string | null {
  const texto = (valor ?? '').trim();
  if (texto === '') return null;
  const direccion = direccionDeContacto(texto);
  if (!direccion) {
    errores.push(`${nombre} debe ser una dirección de correo (UF-07)`);
    return null;
  }
  if (appEnv === 'production' && DOMINIO_RESERVADO.test(direccion)) {
    errores.push(`${nombre} no puede ser una dirección de ejemplo en producción (UF-07)`);
    return null;
  }
  return direccion;
}

/** El correo de BE (UF-03): sin proveedor, `null` (no se mandan correos); con proveedor, la clave y el remitente también. */
function leerCorreo(env: NodeJS.ProcessEnv, appEnv: string | undefined, errores: string[], origen: (valor: string | undefined, porDefecto: string, nombre: string) => string): CorreoConfigurado | null {
  const proveedor = (env.BE_CORREO_PROVEEDOR ?? '').trim();
  const clave = (env.BE_CORREO_CLAVE ?? '').trim();
  const remitente = (env.BE_CORREO_REMITENTE ?? '').trim().toLowerCase();
  if (proveedor === '') {
    if (clave !== '' || remitente !== '') errores.push('BE_CORREO_CLAVE y BE_CORREO_REMITENTE van con BE_CORREO_PROVEEDOR (UF-03)');
    return null;
  }
  if (!(PROVEEDORES_DE_CORREO as readonly string[]).includes(proveedor)) {
    errores.push(`BE_CORREO_PROVEEDOR solo admite ${PROVEEDORES_DE_CORREO.map((p) => `«${p}»`).join(' o ')} (UF-03)`);
    return null;
  }
  if (clave === '' || clave.length > 300 || /\s/.test(clave)) errores.push('BE_CORREO_CLAVE es obligatoria con BE_CORREO_PROVEEDOR, sin espacios');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(remitente) || remitente.length > 254) errores.push('BE_CORREO_REMITENTE debe ser una dirección de correo (la del dominio propio)');
  if (appEnv === 'production' && remitente.endsWith('@example.invalid')) errores.push('BE_CORREO_REMITENTE no puede ser una dirección sintética en producción');
  const p = proveedor as ProveedorDeCorreo;
  const url = origen(env.BE_CORREO_URL, ORIGEN_DEL_PROVEEDOR_DE_CORREO[p], 'BE_CORREO_URL');
  return { proveedor: p, clave, remitente, url, presupuestoMs: PRESUPUESTO_DEL_PROVEEDOR_MS };
}

/**
 * `BE_DEMO_PROFESIONALES` = entradas separadas por «;», cada una `identidadId|ALCANCE|TIPO|Nombre visible` y, opcional, un
 * quinto campo `PENDIENTE` (WP-ADMINISTRACION): el área se presenta y queda pendiente de revisión por Administración.
 * Ejemplo: `2f8fa677-663e-43bb-b043-19a1057d8873|NUTRICION|SANITARIO|Lic. Demo Nutrición`. No es un secreto.
 * Por identidad y no por correo: la cuenta se registra primero y después se declara, así que nadie puede anticiparse
 * registrando el correo publicado. La siembra además exige que la cuenta sea sintética (correo @example.invalid).
 * Con `APP_ENV=production` se rechaza (el servicio interno no verifica cuentas reales, DL-036).
 */
function leerDemoProfesionales(valor: string | undefined, appEnv: string | undefined, errores: string[]): ProfesionalDeDemostracion[] {
  if (valor === undefined || valor.trim() === '') return [];
  if (appEnv !== 'test' && appEnv !== 'development') {
    errores.push('BE_DEMO_PROFESIONALES solo se admite con APP_ENV test o development');
    return [];
  }
  const lista: ProfesionalDeDemostracion[] = [];
  for (const entrada of valor.split(';').map((e) => e.trim()).filter((e) => e.length > 0)) {
    const [identidadId, alcance, tipo, nombreVisible, estado, ...sobra] = entrada.split('|').map((p) => p.trim());
    const identidadValida = typeof identidadId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identidadId);
    const tipoValido = tipo === TipoDePerfilProfesional.SANITARIO || tipo === TipoDePerfilProfesional.NO_SANITARIO;
    const estadoValido = estado === undefined || estado === 'PENDIENTE';
    if (!identidadValida || !esAlcance(alcance) || !tipoValido || !nombreVisible || !estadoValido || sobra.length > 0) {
      errores.push('BE_DEMO_PROFESIONALES tiene una entrada inválida (identidadId|ALCANCE|TIPO|Nombre[|PENDIENTE])');
      return [];
    }
    lista.push({ identidadId: identidadId.toLowerCase(), alcance, tipo, nombreVisible, estadoInicial: estado === 'PENDIENTE' ? 'PENDIENTE' : 'VERIFICADO' });
  }
  return lista;
}

function entero(valor: string | undefined, porDefecto: number): number | null {
  if (valor === undefined || valor === '') return porDefecto;
  const n = Number(valor);
  return Number.isInteger(n) ? n : null;
}

function limite(max: string | undefined, ventana: string | undefined, maxDef: number, ventanaDef: number, nombre: string, errores: string[]): Limite {
  const maximo = entero(max, maxDef);
  const ventanaMs = entero(ventana, ventanaDef);
  if (maximo === null || maximo < 1) errores.push(`${nombre}_MAX debe ser un entero positivo`);
  if (ventanaMs === null || ventanaMs < 1000) errores.push(`${nombre}_WINDOW_MS debe ser un entero ≥ 1000`);
  return { maximo: maximo ?? maxDef, ventanaMs: ventanaMs ?? ventanaDef };
}
