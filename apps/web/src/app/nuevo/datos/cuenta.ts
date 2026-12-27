'use client';

/**
 * Lo de tu cuenta: tu nombre, con qué entrás, lo que pediste sobre tus datos, lo que avisaste y tu consentimiento. Y lo que se
 * cambia desde ahí.
 * - **Se vuelve a leer cada vez que se entra,** con lo anterior a la vista hasta que llega: el nombre o Google pudieron cambiarse en
 *   el teléfono, y un pedido puede tener su respuesta.
 * - **Lo que se manda y no se sabe si llegó se manda igual una vez más, con la misma clave.** La clave vive en la pestaña y no en la
 *   ventana: cerrarla y volver a mandar lo mismo no deja dos pedidos, ni dos avisos, ni dos cierres.
 * - La contraseña que se escribe no se guarda en ningún lado: va de la ventana a BE y se pierde con ella.
 */
import {
  COPY,
  COPY_CONEXIONES,
  COPY_DEL_NOMBRE,
  COPY_INCIDENCIAS,
  COPY_METODOS_DE_ACCESO,
  COPY_RECUPERACION,
  MENSAJE_DE_CAMPO,
  todasLasPaginas,
  type CanalDeContactoResponse,
  type CategoriaDeIncidencia,
  type ClaveDeConexion,
  type EntregaDelCodigo,
  type IncidenciaPropia,
  type IniciarSesionResponse,
  type MetodosDeAccesoResponse,
  type PedidoDeDerecho,
  type PerfilPropio,
  type RequisitoDeConsentimientoDeSaludResponse,
  type TipoDePedidoDeDerecho,
} from '@be/domain';
import { useCallback } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { ClaveDeIntento } from '../../../lib/clave-de-intento';
import { COPY as COPY_WEB } from '../../../lib/copy';
import { olvidarFotoDePerfil } from '../../../lib/fotos-de-perfil';
import { esIncierto } from '../../../lib/intento';
import { subirImagen, type ImagenElegida } from '../../../lib/medios';
import { alGuardarElNombre, yaSeGuardo } from '../../../lib/nombre-y-apellido';
import { comoQuedoElCambio } from './cambio-de-clave';
import type { Estante, Terminada } from './estante';
import { conLaDuda, esDeLaApi, insistir, QUEDO, type Quedo } from './guardar';
import type { NoSePudo } from './habituales';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo, type SesionPerdida } from './usar-estante';

export type MetodosDeAcceso = MetodosDeAccesoResponse['data'];
export type Tratamiento = RequisitoDeConsentimientoDeSaludResponse['data'];
export type CanalDeContacto = CanalDeContactoResponse['data'];

/** Cada estante tiene una sola cosa: lo de esta cuenta. */
const LO_TUYO = 'lo-tuyo';
const perfil = estanteDeLaApi<PerfilPropio>(1);
const metodos = estanteDeLaApi<MetodosDeAcceso>(1);
const pedidos = estanteDeLaApi<readonly PedidoDeDerecho[]>(1);
const avisos = estanteDeLaApi<readonly IncidenciaPropia[]>(1);
const tratamiento = estanteDeLaApi<Tratamiento>(1);
const canal = estanteDeLaApi<CanalDeContacto>(1);
const claves = estanteDeLaApi<readonly ClaveDeConexion[]>(1);

const claveDelPedido = new ClaveDeIntento(nuevaClaveDeIdempotencia);
const claveDelAviso = new ClaveDeIntento(nuevaClaveDeIdempotencia);
const claveDelCierre = new ClaveDeIntento(nuevaClaveDeIdempotencia);
alSalirDeLaSesion(() => {
  for (const e of [perfil, metodos, pedidos, avisos, tratamiento, canal, claves]) e.olvidar();
  for (const c of [claveDelPedido, claveDelAviso, claveDelCierre]) c.descartar();
});

const SIN_SABER_SI_LLEGO = 'No pudimos confirmar si llegó. Reintentá sin cambiar nada: si ya estaba, no se manda otro.';

// ─── Lo que se lee ────────────────────────────────────────────────────────────────────────────

type Leer<V> = (token: string) => Promise<Resultado<{ readonly data: V }>>;
/** `leer` va afuera de los componentes: tiene que ser siempre la misma. */
function useLoTuyo<V>(estante: Estante<V, PorQueNo>, leer: Leer<V>, token: string, sesionPerdida: SesionPerdida) {
  const pedir = useCallback(async (): Promise<Terminada<V, PorQueNo> | null> => {
    const r = await leer(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? { tipo: 'lista', valor: r.datos.data } : { tipo: 'falla', motivo: porQueNo(r) };
  }, [leer, token, sesionPerdida]);
  return useDelEstante(estante, LO_TUYO, pedir, 'de-nuevo');
}

const leerPerfil: Leer<PerfilPropio> = (token) => api.consultarPerfilPropio(token);
const leerMetodos: Leer<MetodosDeAcceso> = (token) => api.metodosDeAcceso(token);
const leerPedidos: Leer<readonly PedidoDeDerecho[]> = (token) => todasLasPaginas((f) => api.pedidosDeDerechos(token, f.cursor));
const leerAvisos: Leer<readonly IncidenciaPropia[]> = (token) => todasLasPaginas((f) => api.incidenciasPropias(token, f.cursor));
const leerTratamiento: Leer<Tratamiento> = (token) => api.consultarRequisitoA3(token);
const leerCanal: Leer<CanalDeContacto> = () => api.consultarCanalDeContacto();

export const useTuPerfil = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(perfil, leerPerfil, token, sesionPerdida);
export const useComoEntras = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(metodos, leerMetodos, token, sesionPerdida);
export const useTusPedidos = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(pedidos, leerPedidos, token, sesionPerdida);
export const useTusAvisos = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(avisos, leerAvisos, token, sesionPerdida);
export const useTuTratamiento = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(tratamiento, leerTratamiento, token, sesionPerdida);
/** Las dos direcciones a las que se escribe. Las da la API: ninguna está escrita en el sitio. */
export const useCanalDeContacto = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(canal, leerCanal, token, sesionPerdida);

const leerClaves: Leer<readonly ClaveDeConexion[]> = (token) => api.clavesDeConexion(token);
export const useTusClaves = (token: string, sesionPerdida: SesionPerdida) => useLoTuyo(claves, leerClaves, token, sesionPerdida);

// ─── Tu nombre y tu foto ──────────────────────────────────────────────────────────────────────

/** El problema es de lo escrito: va en su campo. */
export interface DelCampo {
  readonly campo: string;
}

/**
 * Guarda el nombre sobre la versión que se leyó. Si cambió en otro lado, se vuelve a leer y se dice cuál es ahora; si el que está es
 * justo el que se quería, el intento anterior había llegado.
 */
export async function guardarElNombre(token: string, sesionPerdida: SesionPerdida, antes: PerfilPropio, escrito: string): Promise<Quedo | DelCampo | NoSePudo | null> {
  const dejar = perfil.paraDejar();
  const r = await insistir(() => api.editarPerfilPropio(token, { expectedVersion: antes.version, changes: { displayName: escrito } }));
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    dejar(LO_TUYO, r.datos.data);
    return QUEDO;
  }
  const que = alGuardarElNombre(r);
  if (que.tipo === 'campo') return { campo: que.mensaje };
  if (que.tipo !== 'releer') return conLaDuda(r, que.tipo === 'aviso' ? que.mensaje : COPY.noDisponible);
  const ahora = await api.consultarPerfilPropio(token);
  if (sesionPerdida(ahora)) return null;
  if (!ahora.ok) return conLaDuda(ahora, COPY_DEL_NOMBRE.cambioEnOtroLugar);
  dejar(LO_TUYO, ahora.datos.data);
  if (yaSeGuardo(ahora.datos.data, escrito)) return QUEDO;
  return { noSePudo: `Tu nombre cambió en otro lado: ahora es «${ahora.datos.data.displayName ?? 'sin nombre'}». Si guardás, queda el que escribiste.` };
}

/** Sube el cuadrado ya recortado. Con la misma clave, repetirlo no sube otra foto. */
export async function ponerTuFoto(token: string, sesionPerdida: SesionPerdida, identidadId: string, imagen: ImagenElegida, clave: string): Promise<Quedo | NoSePudo | null> {
  const r = await insistir(() => subirImagen(token, imagen, { finalidad: 'PROFILE_PHOTO', procedencia: 'PERSON_PROVIDED', autoria: null }, clave));
  if (sesionPerdida(r)) return null;
  if (!r.ok) return conLaDuda(r, 'No pudimos guardar tu foto. Probá de nuevo.');
  olvidarFotoDePerfil(identidadId);
  return QUEDO;
}

export async function quitarTuFoto(token: string, sesionPerdida: SesionPerdida, identidadId: string, clave: string): Promise<Quedo | NoSePudo | null> {
  const r = await insistir(() => api.quitarMiFotoDePerfil(token, clave));
  if (sesionPerdida(r)) return null;
  if (!r.ok) return conLaDuda(r, 'No pudimos quitar tu foto. Probá de nuevo.');
  olvidarFotoDePerfil(identidadId);
  return QUEDO;
}

// ─── Con qué entrás ───────────────────────────────────────────────────────────────────────────

export interface CodigoPedido {
  readonly recoveryId: string;
  /** `EMAIL`: llega por correo. `ASSISTED`: BE todavía no manda correos, y lo da Administración. */
  readonly entrega: EntregaDelCodigo;
}

/** BE no tiene cómo cambiar la contraseña con la anterior: se confirma quién es con un código, igual que al recuperarla. */
export async function pedirElCodigo(correo: string): Promise<CodigoPedido | NoSePudo> {
  const r = await insistir(() => api.pedirRecuperacion(correo));
  if (r.ok) return { recoveryId: r.datos.data.recoveryId, entrega: r.datos.data.delivery };
  return conLaDuda(r, esDeLaApi(r, 'RATE_LIMITED') ? COPY.demasiadosIntentos : esIncierto(r) ? 'No pudimos conectarnos con BE. Probá de nuevo.' : COPY.noDisponible);
}

/** `cambio` sin `sesion`: la contraseña ya es la nueva, pero no se pudo volver a entrar. `claves`: había algún asistente conectado, y ya no. */
export type CambioDeClave = { readonly cambio: true; readonly sesion: IniciarSesionResponse | null; readonly claves: boolean } | { readonly campo: string; readonly de: 'codigo' | 'nueva' } | NoSePudo;

/**
 * Cambiarla cierra todas las sesiones, esta también, y apaga las claves de conexión: enseguida se entra con la nueva y la página sigue
 * donde estaba. `enDuda`: el intento anterior quedó sin saberse. Primero se prueba entrar: si había cambiado, su código ya no sirve.
 */
export async function cambiarLaClave(correo: string, pedido: CodigoPedido, codigo: string, nueva: string, enDuda: boolean): Promise<CambioDeClave> {
  const dejar = claves.paraDejar();
  const cambio = (sesion: IniciarSesionResponse | null): CambioDeClave => {
    const habia = claves.ver(LO_TUYO);
    dejar(LO_TUYO, []);
    return { cambio: true, sesion, claves: habia?.tipo === 'lista' && habia.valor.some((c) => c.state === 'ACTIVE') };
  };
  if (enDuda) {
    const antes = await api.iniciarSesion(correo, nueva);
    if (antes.ok) return cambio(antes.datos);
  }
  // Sin insistir: un código sirve una sola vez, y repetirlo diría que no vale cuando ya se había usado.
  const r = await api.completarRecuperacion(pedido.recoveryId, codigo, nueva);
  if (!r.ok && !esIncierto(r)) {
    if (esDeLaApi(r, 'RECOVERY_CODE_INVALID')) return { campo: COPY_RECUPERACION.codigoInvalido[pedido.entrega], de: 'codigo' };
    if (esDeLaApi(r, 'VALIDATION_FAILED')) return { campo: MENSAJE_DE_CAMPO[(r.tipo === 'API' && r.issues[0]?.code) || ''] ?? COPY_RECUPERACION.contrasenaAyuda, de: 'nueva' };
    return { noSePudo: esDeLaApi(r, 'RATE_LIMITED') ? COPY.demasiadosIntentos : COPY.noDisponible };
  }
  const entrada = await insistir(() => api.iniciarSesion(correo, nueva));
  if (entrada.ok) return cambio(entrada.datos);
  switch (comoQuedoElCambio(r.ok ? 'llego' : 'no-se-sabe', esDeLaApi(entrada, 'INVALID_CREDENTIALS') ? 'no-es-la-clave' : 'no-se-pudo-probar')) {
    case 'no-cambio':
      return { noSePudo: 'Se cortó la conexión y no se cambió. Probá de nuevo.', enDuda: true };
    case 'no-se-sabe':
      return { noSePudo: 'Se cortó la conexión y no sabemos si quedó. Probá de nuevo en un momento.', enDuda: true };
    default:
      return cambio(null);
  }
}

const M = COPY_METODOS_DE_ACCESO;
/** Lo que dice cada rechazo al vincular o desvincular Google. */
const POR_QUE_NO: Readonly<Record<string, string>> = {
  GOOGLE_ACCOUNT_REPLACEMENT_NOT_AVAILABLE: M.otraAnterior,
  LAST_ACCESS_METHOD: M.ultimoMetodo,
  MFA_REQUIRED: M.segundoFactor,
  DEPENDENCY_UNAVAILABLE: M.sinGoogle,
  GOOGLE_TOKEN_INVALID: M.tokenInvalido,
  GOOGLE_EMAIL_NOT_VERIFIED: M.correoNoVerificado,
  GOOGLE_ACCOUNT_ALREADY_LINKED: M.deOtraCuenta,
  RATE_LIMITED: COPY.demasiadosIntentos,
};
const porQueNoSePudo = (r: Resultado<unknown>): NoSePudo => conLaDuda(r, esIncierto(r) ? COPY.resultadoIncierto : ((!r.ok && r.tipo === 'API' && POR_QUE_NO[r.codigo]) || COPY.noDisponible));

/** `otroCorreo`: la cuenta de Google es de otro correo, y hace falta que la persona diga que igual es suya. */
export async function vincularGoogle(token: string, sesionPerdida: SesionPerdida, idToken: string, clave: string, aunqueSeaOtroCorreo: boolean): Promise<Quedo | DelCampo | { readonly otroCorreo: string } | NoSePudo | null> {
  const dejar = metodos.paraDejar();
  const r = await api.vincularMetodoDeAcceso(token, { type: 'GOOGLE', idToken, credential: clave, ...(aunqueSeaOtroCorreo ? { confirmDifferentEmail: true } : {}) });
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    dejar(LO_TUYO, r.datos.data);
    return QUEDO;
  }
  if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.path === 'credential')) return { campo: M.contrasenaIncorrecta };
  if (r.tipo === 'API' && r.codigo === 'GOOGLE_EMAIL_MISMATCH' && r.correoDeGoogle) return { otroCorreo: r.correoDeGoogle };
  return porQueNoSePudo(r);
}

/** Para algunas cosas BE pide haber entrado hace poco: hay que volver a entrar y hacerlo de nuevo. */
export interface HayQueVolverAEntrar {
  readonly volverAEntrar: true;
}
const HAY_QUE_VOLVER_A_ENTRAR: HayQueVolverAEntrar = { volverAEntrar: true };

export async function desvincularGoogle(token: string, sesionPerdida: SesionPerdida, metodoId: string): Promise<Quedo | HayQueVolverAEntrar | NoSePudo | null> {
  const dejar = metodos.paraDejar();
  const r = await api.desvincularMetodoDeAcceso(token, metodoId);
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    dejar(LO_TUYO, r.datos.data);
    return QUEDO;
  }
  return esDeLaApi(r, 'STEP_UP_REQUIRED') ? HAY_QUE_VOLVER_A_ENTRAR : porQueNoSePudo(r);
}

// ─── Tus datos ────────────────────────────────────────────────────────────────────────────────

const TODO = { scope: { domains: ['NUTRITION', 'TRAINING', 'ANTHROPOMETRY'], period: null } } as const;

/** Arma el archivo y devuelve de dónde se baja: la dirección vale quince minutos. */
export async function prepararTusDatos(token: string, sesionPerdida: SesionPerdida): Promise<{ readonly direccion: string } | NoSePudo | null> {
  const clave = nuevaClaveDeIdempotencia();
  const pedida = await insistir(() => api.exportarMisDatos(token, { scope: { ...TODO.scope, domains: [...TODO.scope.domains] } }, clave));
  if (sesionPerdida(pedida)) return null;
  const lista = pedida.ok ? await insistir(() => api.exportacionPropia(token, pedida.datos.data.exportId)) : pedida;
  if (sesionPerdida(lista)) return null;
  const bajar = lista.ok ? lista.datos.data.download : null;
  if (bajar) return { direccion: api.direccionDeDescarga(bajar.path) };
  return { noSePudo: esDeLaApi(lista, 'RATE_LIMITED') ? COPY.demasiadosIntentos : esIncierto(lista) ? 'Se cortó la conexión antes de terminar. Probá de nuevo.' : COPY.noDisponible };
}

export async function pedirSobreTusDatos(token: string, sesionPerdida: SesionPerdida, tipo: TipoDePedidoDeDerecho, nota: string): Promise<PedidoDeDerecho | DelCampo | NoSePudo | null> {
  const pedido = { type: tipo, scope: nota.trim() ? { note: nota.trim() } : {} };
  const clave = claveDelPedido.actual(JSON.stringify(pedido));
  const r = await insistir(() => api.pedirUnDerecho(token, pedido, clave));
  claveDelPedido.registrar(esIncierto(r));
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    const nuevo = r.datos.data;
    pedidos.retocar(LO_TUYO, (l) => [nuevo, ...l.filter((p) => p.requestId !== nuevo.requestId)]);
    return nuevo;
  }
  if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.path === 'scope.note')) return { campo: 'Es demasiado largo: hasta 1000 letras.' };
  return conLaDuda(r, esIncierto(r) ? SIN_SABER_SI_LLEGO : esDeLaApi(r, 'RATE_LIMITED') ? COPY.demasiadosIntentos : COPY.noDisponible);
}

// ─── Avisar un problema ───────────────────────────────────────────────────────────────────────

export async function avisarUnProblema(token: string, sesionPerdida: SesionPerdida, categoria: CategoriaDeIncidencia, descripcion: string): Promise<Quedo | DelCampo | NoSePudo | null> {
  const aviso = { category: categoria, description: descripcion };
  const clave = claveDelAviso.actual(JSON.stringify(aviso));
  const r = await insistir(() => api.reportarIncidencia(token, aviso, clave));
  claveDelAviso.registrar(esIncierto(r));
  if (sesionPerdida(r)) return null;
  if (r.ok) {
    const nuevo = r.datos.data;
    avisos.retocar(LO_TUYO, (l) => [nuevo, ...l.filter((a) => a.incidentId !== nuevo.incidentId)]);
    return QUEDO;
  }
  if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.path === 'description')) {
    return { campo: r.issues.some((i) => i.code === 'DESCRIPTION_TOO_LONG') ? COPY_INCIDENCIAS.descripcionLarga : COPY_INCIDENCIAS.descripcionRequerida };
  }
  return conLaDuda(r, esIncierto(r) ? SIN_SABER_SI_LLEGO : esDeLaApi(r, 'RATE_LIMITED') ? COPY.demasiadosIntentos : COPY.noDisponible);
}

// ─── Conectar un asistente ────────────────────────────────────────────────────────────────────

/**
 * Crea una clave de conexión y la devuelve: es la única vez que se ve, y no pasa por ningún estante. No se insiste: si la respuesta no
 * llegó, la clave pudo quedar creada sin que nadie la viera, y repetirlo dejaría dos.
 */
export async function crearLaClave(token: string, sesionPerdida: SesionPerdida, nombre: string, guarda: boolean): Promise<{ readonly secreto: string } | HayQueVolverAEntrar | NoSePudo | null> {
  const r = await api.crearClaveDeConexion(token, { name: nombre, canSave: guarda });
  if (r.ok) return { secreto: r.datos.data.secret };
  if (sesionPerdida(r)) return null;
  if (esIncierto(r)) return { noSePudo: COPY_CONEXIONES.quedoEnDuda, enDuda: true };
  if (esDeLaApi(r, 'STEP_UP_REQUIRED')) return HAY_QUE_VOLVER_A_ENTRAR;
  const llena = r.tipo === 'API' && r.issues.some((i) => i.code === 'TOO_MANY_CONNECTION_KEYS');
  return { noSePudo: llena ? COPY_CONEXIONES.maximo : esDeLaApi(r, 'RATE_LIMITED') ? COPY.demasiadosIntentos : COPY.noDisponible };
}

export async function quitarLaClave(token: string, sesionPerdida: SesionPerdida, claveId: string): Promise<Quedo | NoSePudo | null> {
  const dejar = claves.paraDejar();
  const r = await insistir(() => api.quitarClaveDeConexion(token, claveId));
  if (sesionPerdida(r)) return null;
  if (!r.ok) return conLaDuda(r, esIncierto(r) ? 'No pudimos confirmar si se quitó. Probá de nuevo.' : COPY.noDisponible);
  dejar(LO_TUYO, r.datos.data);
  return QUEDO;
}

// ─── Cerrar la sesión en todos lados, y la cuenta ─────────────────────────────────────────────

/** Cerrarlas todas cierra también esta: si dice que la sesión ya no valía, es que se cerró. */
export async function cerrarEnTodosLados(token: string, sesionPerdida: SesionPerdida): Promise<Quedo | NoSePudo | null> {
  const r = await api.cerrarTodasLasSesiones(token);
  if (r.ok) return QUEDO;
  if (sesionPerdida(r)) return null;
  return conLaDuda(r, esIncierto(r) ? 'No pudimos confirmar si se cerraron. Probá de nuevo.' : COPY.noDisponible);
}

/**
 * Cierra la cuenta. Es lo único de acá que no se deshace: mientras no se sepa si quedó, cada reintento usa la misma clave, aunque en
 * el medio se haya cerrado la ventana.
 */
export async function cerrarLaCuenta(token: string, sesionPerdida: SesionPerdida): Promise<Quedo | HayQueVolverAEntrar | NoSePudo | null> {
  const clave = claveDelCierre.actual();
  const r = await insistir(() => api.solicitarCierre(token, clave));
  claveDelCierre.registrar(esIncierto(r));
  if (r.ok) return QUEDO;
  if (esIncierto(r)) return { noSePudo: 'No pudimos confirmar si se cerró. Reintentá: si ya estaba cerrada, no pasa nada más.', enDuda: true };
  if (esDeLaApi(r, 'STEP_UP_REQUIRED')) return HAY_QUE_VOLVER_A_ENTRAR;
  if (sesionPerdida(r)) return null;
  const vieja = r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'CONSEQUENCES_NOT_PRESENTED');
  return { noSePudo: vieja ? COPY_WEB.consecuenciasDesactualizadasWeb : COPY.noDisponible };
}
