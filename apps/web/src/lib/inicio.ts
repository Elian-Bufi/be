import { api } from './api';
import { destinoAlEntrar, inicioPropio } from './copy';

/**
 * Pregunta a la API (ACC-05) qué puede abrir la cuenta y devuelve su inicio: el espacio profesional o, desde DL-211, el
 * Inicio de la persona (`inicioPropio`). Si la API no responde, el Inicio, que se ocupa de reintentar.
 */
export async function buscarInicioPropio(token: string): Promise<ReturnType<typeof inicioPropio>> {
  const r = await api.consultarCuenta(token);
  return inicioPropio(r.ok ? r.datos.data.actorCapabilities : null);
}

/**
 * DL-218 · adónde va quien acaba de entrar, con el retorno pedido (`volver`) o sin él: un retorno del espacio profesional
 * se sigue solo si la API le informa el espacio a esta cuenta (`destinoAlEntrar`).
 */
export async function buscarDestinoAlEntrar(token: string, volver: string | null): Promise<string> {
  const r = await api.consultarCuenta(token);
  return destinoAlEntrar(volver, r.ok ? r.datos.data.actorCapabilities : null);
}
