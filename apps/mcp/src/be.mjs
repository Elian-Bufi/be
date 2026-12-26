/**
 * La puerta a la API de BE: entra con una cuenta profesional y **solo lee el catálogo**.
 *
 * - `LECTURAS` es la lista cerrada de lo que se puede pedir. No hay forma de pasar otra ruta: ni personas, ni planes, ni
 *   registros, ni nada que escriba. Tres viajan como POST porque así son las búsquedas y la cuenta en BE; ninguna guarda.
 * - La clave no se escribe en ningún lado: ni en los errores ni en la salida.
 */
export const LECTURAS = Object.freeze({
  buscarEjercicios: { metodo: 'POST', ruta: '/training/exercises/search' },
  buscarAlimentos: { metodo: 'POST', ruta: '/nutrition/catalog-items/search' },
  calcular: { metodo: 'POST', ruta: '/nutrition/recipe-calculations' },
  recetario: { metodo: 'GET', ruta: '/nutrition/recipe-book' },
  plantillasDeBe: { metodo: 'GET', ruta: '/training/be-templates' },
});

/** Un error que se puede mostrar tal cual a quien pregunta. */
export class ErrorDeBe extends Error {}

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

const ESPERA_MS = 30_000;
/** Después de un ingreso rechazado no se insiste enseguida: BE cuenta los intentos por cuenta. */
const PAUSA_TRAS_RECHAZO_MS = 60_000;

export function crearBe({ api, correo, clave, pedir = fetch, ahora = Date.now }) {
  const base = direccionDe(api);
  let token = null;
  let entrando = null;
  let rechazo = null;

  async function mandar(metodo, ruta, { consulta, cuerpo, conToken } = {}) {
    const url = new URL(base + ruta);
    for (const [k, v] of Object.entries(consulta ?? {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    const encabezados = { accept: 'application/json', 'X-BE-Surface': 'WEB' };
    if (cuerpo !== undefined) encabezados['content-type'] = 'application/json';
    if (conToken) encabezados.authorization = `Bearer ${conToken}`;
    try {
      return await pedir(url, {
        method: metodo,
        headers: encabezados,
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        redirect: 'error',
        signal: AbortSignal.timeout(ESPERA_MS),
      });
    } catch {
      throw new ErrorDeBe('BE no contestó. Puede estar reiniciándose: probá de nuevo en un minuto.');
    }
  }

  async function entrar() {
    if (!correo || !clave) throw new ErrorDeBe('Falta la cuenta con la que se entra a BE (BE_MCP_CORREO y BE_MCP_CLAVE).');
    if (rechazo && ahora() - rechazo.cuando < PAUSA_TRAS_RECHAZO_MS) throw new ErrorDeBe(rechazo.mensaje);
    const r = await mandar('POST', '/auth/sessions', { cuerpo: { method: 'LOCAL', identifier: correo, credential: clave } });
    if (r.status !== 201) {
      const mensaje =
        r.status === 401
          ? 'BE no aceptó la cuenta del conector: revisá el correo y la clave.'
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

  /** Una lectura de `LECTURAS`, por su nombre. */
  async function leer(nombre, { consulta, cuerpo } = {}) {
    const lectura = Object.hasOwn(LECTURAS, nombre) ? LECTURAS[nombre] : null;
    if (!lectura) throw new ErrorDeBe('Eso no se puede leer desde acá.');
    for (let intento = 0; ; intento++) {
      const usado = await conSesion();
      const r = await mandar(lectura.metodo, lectura.ruta, { consulta, cuerpo, conToken: usado });
      if (r.status === 200) return r.json();
      if (r.status === 401 && intento === 0) {
        if (token === usado) token = null;
        continue;
      }
      if (r.status === 401) throw new ErrorDeBe('BE cerró la sesión del conector. Probá de nuevo.');
      if (r.status === 403) throw new ErrorDeBe('La cuenta del conector no tiene habilitada esa área en BE.');
      if (r.status === 429) throw new ErrorDeBe('Fueron demasiados pedidos seguidos a BE. Esperá un momento.');
      if (r.status === 400 || r.status === 422) throw new ErrorDeBe('BE no entendió el pedido: algún dato no es válido.');
      if (r.status === 404 || r.status === 409) throw new ErrorDeBe('Algo de lo pedido cambió o ya no está en BE. Buscalo de nuevo.');
      throw new ErrorDeBe(`BE no pudo contestar (respondió ${r.status}). Probá de nuevo en un minuto.`);
    }
  }

  /** Cierra la sesión, si se abrió. Nunca falla: si no se pudo, vence sola. */
  async function salir() {
    const usado = token;
    token = null;
    if (!usado) return;
    await mandar('DELETE', '/auth/sessions/current', { conToken: usado }).catch(() => {});
  }

  return { leer, salir };
}
