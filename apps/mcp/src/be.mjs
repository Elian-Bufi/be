/**
 * La puerta a la API de BE: entra con una clave de conexión (DL-262) o con una cuenta profesional, y pide **solo lo que está en
 * estas listas cerradas**. Con una clave, además, es BE quien no deja pasar otra cosa.
 *
 * - `LECTURAS`: el catálogo y las plantillas propias. No hay forma de pasar otra ruta. Tres viajan como POST porque así son las búsquedas y la cuenta en BE; ninguna guarda.
 * - `LECTURAS_DE_CASOS`: lo de una persona. Apagadas, y con un candado que solo abre con la muestra (DL-257).
 * - `ESCRITURAS`: las plantillas propias, y solo si se abre la puerta con `guardar: true`. Una rutina queda en
 *   preparación: guardarla como plantilla, archivar, borrar una plantilla o llevarla a una persona no están en la lista.
 * - `ESCRITURAS_DE_CASOS`: el borrador de una revisión (DL-267), con las dos puertas abiertas y el mismo candado.
 * - La clave no se escribe en ningún lado: ni en los errores ni en la salida.
 */
import { randomUUID } from 'node:crypto';

export const LECTURAS = Object.freeze({
  buscarEjercicios: { metodo: 'POST', ruta: '/training/exercises/search' },
  buscarAlimentos: { metodo: 'POST', ruta: '/nutrition/catalog-items/search' },
  calcular: { metodo: 'POST', ruta: '/nutrition/recipe-calculations' },
  recetario: { metodo: 'GET', ruta: '/nutrition/recipe-book' },
  plantillasDeBe: { metodo: 'GET', ruta: '/training/be-templates' },
  rutinas: { metodo: 'GET', ruta: '/training/plan-templates' },
  rutina: { metodo: 'GET', ruta: '/training/plan-templates/{id}' },
  borradores: { metodo: 'GET', ruta: '/training/plan-template-drafts' },
  borrador: { metodo: 'GET', ruta: '/training/plan-template-drafts/{id}' },
  comidas: { metodo: 'GET', ruta: '/nutrition/plan-templates' },
  unasComidas: { metodo: 'GET', ruta: '/nutrition/plan-templates/{id}' },
  comidasAMedias: { metodo: 'GET', ruta: '/nutrition/plan-template-drafts' },
  unasComidasAMedias: { metodo: 'GET', ruta: '/nutrition/plan-template-drafts/{id}' },
});
/**
 * Lo de una persona, solo para armar su caso (DL-257). Va aparte: hace falta abrir la puerta con `casos: true` **y** que la
 * cuenta sea de la muestra. Nada de lo que devuelven sale sin pasar por `filtro.mjs`.
 */
export const LECTURAS_DE_CASOS = Object.freeze({
  seguimientos: { metodo: 'GET', ruta: '/me/follow-ups' },
  contextoDeEntrenamiento: { metodo: 'GET', ruta: '/advisees/{id}/training/review-context' },
  contextoDeNutricion: { metodo: 'GET', ruta: '/advisees/{id}/nutrition/review-context' },
  planesDeEntrenamiento: { metodo: 'GET', ruta: '/advisees/{id}/training/plans' },
  planDeEntrenamiento: { metodo: 'GET', ruta: '/training/plans/{id}' },
  planesDeNutricion: { metodo: 'GET', ruta: '/advisees/{id}/nutrition/plans' },
  planDeNutricion: { metodo: 'GET', ruta: '/nutrition/plans/{id}' },
  /** Los formularios que respondió. De acá sale solo qué grupos de alimentos tiene que evitar (DL-259). */
  respuestas: { metodo: 'GET', ruta: '/advisees/{id}/person-context/answers' },
  evolucion: { metodo: 'GET', ruta: '/advisees/{id}/anthropometry/progress' },
  /** Para la revisión en borrador (DL-267). Del borrador que hubiera se usa solo la versión, nunca lo escrito. */
  previsto: { metodo: 'GET', ruta: '/advisees/{id}/projections/TRAINING_PRESCRIBED_VS_RECORDED' },
  comidoPorDia: { metodo: 'GET', ruta: '/advisees/{id}/projections/NUTRITION_PRESCRIBED_VS_RECORDED' },
  hayRevisiones: { metodo: 'GET', ruta: '/review-reports/availability' },
  borradorDeEntrenamiento: { metodo: 'GET', ruta: '/advisees/{id}/review-report-drafts/training' },
  borradorDeNutricion: { metodo: 'GET', ruta: '/advisees/{id}/review-report-drafts/nutrition' },
});
/**
 * Lo único que se puede escribir de una persona (DL-267): el borrador de su revisión, que ve solo el profesional. Pide las dos
 * puertas abiertas y el candado de la muestra. Registrarla, aplicarla o descartarla no están: son del profesional.
 */
export const ESCRITURAS_DE_CASOS = Object.freeze({
  dejarRevisionDeEntrenamiento: { metodo: 'PUT', ruta: '/advisees/{id}/review-report-drafts/training' },
  dejarRevisionDeNutricion: { metodo: 'PUT', ruta: '/advisees/{id}/review-report-drafts/nutrition' },
});
export const ESCRITURAS = Object.freeze({
  crearBorrador: { metodo: 'POST', ruta: '/training/plan-template-drafts', conClave: true },
  abrirBorrador: { metodo: 'PUT', ruta: '/training/plan-templates/{id}/draft' },
  escribirBorrador: { metodo: 'PATCH', ruta: '/training/plan-template-drafts/{id}' },
  revisarBorrador: { metodo: 'POST', ruta: '/training/plan-template-drafts/{id}/review' },
  /** Solo para no dejar atrás un borrador vacío, recién creado acá, si BE no aceptó lo que iba adentro. */
  descartarBorrador: { metodo: 'POST', ruta: '/training/plan-template-drafts/{id}/discard', conClave: true },
  crearComidas: { metodo: 'POST', ruta: '/nutrition/plan-templates', conClave: true },
  nuevaVersionDeComidas: { metodo: 'POST', ruta: '/nutrition/plan-templates/{id}/versions', conClave: true },
  crearComidasAMedias: { metodo: 'POST', ruta: '/nutrition/plan-template-drafts', conClave: true },
  abrirComidasAMedias: { metodo: 'PUT', ruta: '/nutrition/plan-templates/{id}/draft' },
  escribirComidasAMedias: { metodo: 'PATCH', ruta: '/nutrition/plan-template-drafts/{id}' },
  revisarComidasAMedias: { metodo: 'POST', ruta: '/nutrition/plan-template-drafts/{id}/review' },
  /** Como en una rutina, o cuando ese mismo plan ya quedó guardado entero como plantilla. */
  descartarComidasAMedias: { metodo: 'POST', ruta: '/nutrition/plan-template-drafts/{id}/discard', conClave: true },
});

/** Un error que se puede mostrar tal cual a quien pregunta. */
export class ErrorDeBe extends Error {
  constructor(mensaje, codigo = null, estado = null) {
    super(mensaje);
    this.codigo = codigo;
    /** Lo que respondió BE; `null` si el error es de acá. */
    this.estado = estado;
  }
}

const LOCALES = new Set(['localhost', '127.0.0.1']);
/** La dirección de la API, sin barra final. Fuera de esta máquina, solo por HTTPS: la clave viaja en el ingreso. */
export function direccionDe(texto) {
  let url;
  try {
    url = new URL(texto);
  } catch {
    throw new ErrorDeBe('La dirección de BE (BE_MCP_API) no se entiende.');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCALES.has(url.hostname))) {
    throw new ErrorDeBe('La dirección de BE (BE_MCP_API) tiene que empezar con https.');
  }
  if (url.username || url.password) throw new ErrorDeBe('La dirección de BE (BE_MCP_API) no puede llevar una clave.');
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
}

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** La ruta con su id. Un id que no es un id no entra: así ninguna ruta de la lista puede convertirse en otra. */
function rutaCon({ ruta }, id) {
  if (!ruta.includes('{id}')) return ruta;
  if (!ID.test(id ?? '')) throw new ErrorDeBe('Ese id no es de BE. Pedí la lista para ver los que hay.');
  return ruta.replace('{id}', id);
}

const ESPERA_MS = 30_000;
/** Después de un ingreso rechazado no se insiste enseguida: BE cuenta los intentos por cuenta. */
const PAUSA_TRAS_RECHAZO_MS = 60_000;

/**
 * Todo lo de Entrenamiento que BE le saca a quien no avisa que lo entiende: las vueltas, las aproximaciones… Van todas,
 * porque una lectura recortada parece completa y al volver a guardarla se perdería eso.
 */
export const CAPACIDADES = [
  'training-set-targets-1',
  'training-set-kinds-1',
  'training-timed-sets-1',
  'training-session-groups-1',
  'training-effort-notation-1',
  'training-week-load-1',
  'training-session-effort-1',
  'training-set-effort-1',
  'plan-template-recipes-1',
];

const SOLO_LA_MUESTRA = 'Los casos solo andan con la muestra: personas inventadas, en un entorno de prueba. Con personas reales están apagados hasta que cada una lo permita y la Dirección lo habilite (DL-257).';

const LLAVE = /^be_conexion_[A-Za-z0-9_-]{43}$/;
const COMO_CREAR_OTRA = 'Creá otra en BE: Cuenta, «Conectar un asistente».';

/** Con `llave` (la clave de conexión) no se mira el correo ni la contraseña, y los casos quedan apagados: no llega a ninguna persona. */
export function crearBe({ api, llave, correo, clave, guardar = false, casos: pidenCasos = false, pedir = fetch, ahora = Date.now }) {
  const base = direccionDe(api);
  if (llave && !LLAVE.test(llave)) throw new ErrorDeBe(`Eso no es una clave de conexión de BE (BE_MCP_LLAVE): empieza con «be_conexion_». ${COMO_CREAR_OTRA}`);
  const casos = pidenCasos && !llave;
  let token = null;
  let entrando = null;
  let rechazo = null;

  async function mandar(metodo, ruta, { consulta, cuerpo, conToken, deEscritura, claveDeIntento } = {}) {
    const url = new URL(base + ruta);
    for (const [k, v] of Object.entries(consulta ?? {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    const encabezados = { accept: 'application/json', 'X-BE-Surface': 'WEB', 'X-BE-Capabilities': CAPACIDADES.join(',') };
    if (cuerpo !== undefined) encabezados['content-type'] = 'application/json';
    if (conToken) encabezados.authorization = `Bearer ${conToken}`;
    if (claveDeIntento) encabezados['idempotency-key'] = claveDeIntento;
    try {
      return await pedir(url, {
        method: metodo,
        headers: encabezados,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        redirect: 'error',
        signal: AbortSignal.timeout(ESPERA_MS),
      });
    } catch {
      if (deEscritura) throw new ErrorDeBe('BE no contestó y no sé si llegó a guardarse. Fijate con ver_mis_plantillas antes de guardar otra vez.', 'SIN_RESPUESTA');
      throw new ErrorDeBe('BE no contestó. Puede estar reiniciándose: probá de nuevo en un minuto.', 'SIN_RESPUESTA');
    }
  }

  async function entrar() {
    if (!llave && (!correo || !clave)) throw new ErrorDeBe('Falta con qué entrar a BE: una clave de conexión (BE_MCP_LLAVE) o la cuenta (BE_MCP_CORREO y BE_MCP_CLAVE).');
    if (rechazo && ahora() - rechazo.cuando < PAUSA_TRAS_RECHAZO_MS) throw new ErrorDeBe(rechazo.mensaje);
    const r = llave
      ? await mandar('POST', '/auth/connection-sessions', { cuerpo: { key: llave } })
      : await mandar('POST', '/auth/sessions', { cuerpo: { method: 'LOCAL', identifier: correo, credential: clave } });
    if (r.status !== 201) {
      const mensaje =
        r.status === 401
          ? llave
            ? `La clave de conexión ya no sirve: se quitó, venció, o se cerraron todas las sesiones. ${COMO_CREAR_OTRA}`
            : 'BE no aceptó la cuenta del conector: revisá el correo y la clave.'
          : r.status === 429
            ? 'Hubo demasiados ingresos seguidos a BE. Esperá unos minutos.'
            : `No se pudo entrar a BE (respondió ${r.status}).`;
      rechazo = { cuando: ahora(), mensaje };
      throw new ErrorDeBe(mensaje);
    }
    rechazo = null;
    token = (await r.json()).data.session.accessToken;
    return token;
  }
  const conSesion = () => token ?? (entrando ??= entrar().finally(() => (entrando = null)));

  async function pedirCon(operacion, { id, consulta, cuerpo }, extra) {
    const ruta = rutaCon(operacion, id);
    for (let intento = 0; ; intento++) {
      const usado = await conSesion();
      const r = await mandar(operacion.metodo, ruta, { consulta, cuerpo, conToken: usado, ...extra });
      if (r.status === 200 || (r.status === 201 && extra?.deEscritura)) return { estado: r.status, ...(await r.json()) };
      if (r.status === 401 && intento === 0) {
        if (token === usado) token = null;
        continue;
      }
      if (r.status === 401) throw new ErrorDeBe('BE cerró la sesión del conector. Probá de nuevo.');
      if (r.status === 403 && llave && extra?.deEscritura) {
        throw new ErrorDeBe('BE no dejó guardar con esta clave de conexión. Hace falta una con «También puede guardar plantillas» y el área habilitada en BE.', 'SIN_PERMISO');
      }
      if (r.status === 403) throw new ErrorDeBe('La cuenta del conector no tiene habilitada esa área en BE.', 'SIN_AREA');
      if (r.status === 429) throw new ErrorDeBe('Fueron demasiados pedidos seguidos a BE. Esperá un momento.');
      const { code, message } = (await r.json().catch(() => null))?.error ?? {};
      if (code === 'TEMPLATE_NAME_TAKEN' || code === 'TEMPLATE_ARCHIVED') throw new ErrorDeBe(message, code);
      if (code === 'VERSION_CONFLICT') throw new ErrorDeBe('Cambió en BE desde que se leyó, así que no se tocó. Miralo de nuevo con ver_mis_plantillas y rehacé el cambio sobre lo que hay ahora.', code);
      if (r.status === 400 || r.status === 422) throw new ErrorDeBe('BE no entendió el pedido: algún dato no es válido.', code);
      if (r.status === 404 || r.status === 409) throw new ErrorDeBe('Algo de lo pedido cambió o ya no está en BE. Buscalo de nuevo.', code, r.status);
      throw new ErrorDeBe(`BE no pudo contestar (respondió ${r.status}). Probá de nuevo en un minuto.`, code);
    }
  }

  /**
   * El candado de los casos. Dos cosas a la vez, porque en el entorno de prueba también hay cuentas de verdad: que el
   * entorno sea de prueba y que la cuenta termine en `.invalid`, un dominio reservado que no puede tener ninguna persona.
   */
  let esLaMuestra = null;
  async function exigirMuestra() {
    if (!/@[a-z0-9.-]+\.invalid$/i.test(correo ?? '')) throw new ErrorDeBe(SOLO_LA_MUESTRA);
    if (esLaMuestra === null) {
      const r = await pedir(new URL('/health', base), { redirect: 'error', signal: AbortSignal.timeout(ESPERA_MS) }).catch(() => null);
      const ambiente = r?.status === 200 ? (await r.json().catch(() => null))?.data?.ambiente : undefined;
      if (ambiente === undefined) throw new ErrorDeBe('No pude comprobar en qué entorno está BE, así que no leí nada. Probá de nuevo en un minuto.');
      esLaMuestra = ambiente === 'test' || ambiente === 'development';
    }
    if (!esLaMuestra) throw new ErrorDeBe(SOLO_LA_MUESTRA);
  }

  /** Una lectura por su nombre: de `LECTURAS` o, con la puerta abierta y el candado puesto, de `LECTURAS_DE_CASOS`. */
  async function leer(nombre, pedido = {}) {
    if (Object.hasOwn(LECTURAS, nombre)) return pedirCon(LECTURAS[nombre], pedido);
    if (!casos || !Object.hasOwn(LECTURAS_DE_CASOS, nombre)) throw new ErrorDeBe('Eso no se puede leer desde acá.');
    await exigirMuestra();
    return pedirCon(LECTURAS_DE_CASOS[nombre], pedido);
  }

  /** El borrador de una revisión. BE lo rechaza si cambió desde la versión que se vio: no pisa nada. */
  async function escribirDeCaso(nombre, pedido) {
    if (!guardar || !casos || !Object.hasOwn(ESCRITURAS_DE_CASOS, nombre)) throw new ErrorDeBe('Este conector no puede guardar eso en BE.');
    await exigirMuestra();
    return pedirCon(ESCRITURAS_DE_CASOS[nombre], pedido, { deEscritura: true });
  }

  /** Una escritura de `ESCRITURAS`, por su nombre. Si hay que volver a entrar, va con la misma clave: no guarda dos veces. */
  async function escribir(nombre, pedido = {}) {
    const escritura = Object.hasOwn(ESCRITURAS, nombre) ? ESCRITURAS[nombre] : null;
    if (!guardar || !escritura) throw new ErrorDeBe('Este conector no puede guardar eso en BE.');
    return pedirCon(escritura, pedido, { deEscritura: true, claveDeIntento: escritura.conClave ? randomUUID() : undefined });
  }

  /** Cierra la sesión, si se abrió. Nunca falla: si no se pudo, vence sola. */
  async function salir() {
    const usado = token;
    token = null;
    if (!usado) return;
    await mandar('DELETE', '/auth/sessions/current', { conToken: usado }).catch(() => {});
  }

  return { leer, escribir, escribirDeCaso, guarda: guardar, conCasos: casos, salir };
}
