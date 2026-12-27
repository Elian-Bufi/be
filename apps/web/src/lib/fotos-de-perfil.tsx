'use client';

/**
 * DL-219 (pedido de Dirección del 2026-12-03) · las fotos de perfil en el website.
 * - **Una lectura por lista.** Cada avatar pide la foto de su identidad; los pedidos del mismo momento se juntan en una
 *   sola lectura de API-FPF-01 (o API-FPF-04 en Administración), de a 100. Así una cartera de 40 personas hace un pedido,
 *   no 40, y no llega al límite de consultas.
 * - **Lo que no viene es «sin foto».** La API no distingue una identidad sin foto de una cuya foto no le corresponde ver:
 *   el website tampoco. Sin foto, el avatar sigue con las iniciales.
 * - **Como toda imagen de la API, una data URL.** La CSP del website admite imágenes de `self` y `data:`: los bytes se
 *   bajan de la ruta firmada (API-MED-04) y se muestran como data URL. Se recuerdan en la memoria de la pestaña por medio y
 *   tamaño (la foto nueva es otro medio), nunca en disco. Lo que dice la API de cada identidad se recuerda hasta un minuto
 *   antes de que venzan sus rutas.
 * - **Al cambiar la propia,** `olvidarFotoDePerfil` la vuelve a pedir y cada avatar de la pantalla se actualiza: lo que se
 *   recordaba de esa identidad (la ruta y los bytes de la foto anterior) se olvida en el momento, sin esperar a que venza.
 * - **Al terminar la sesión** (la común o la de Administración) o al entrar otra cuenta, `olvidarTodasLasFotos` vacía todo
 *   lo recordado (`al-salir-de-la-sesion.ts`); lo que estaba en camino de la sesión anterior ya no se anota.
 */
import { esDeEjemplo, type FotoDePerfil, type FotosDePerfilResponse } from '@be/domain';
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { alSalirDeLaSesion } from './al-salir-de-la-sesion';
import { api } from './api';
import { apiAdministrativa } from './api-administrativa';
import { leerComoDataUrl } from './medios';
import { useAdministracion } from './sesion-administrativa';
import { useSesion } from './sesion';
import { venceLaRuta } from './vence-la-ruta';

/** El tamaño que se pide: la miniatura (256 px) para los avatares; el medio (640 px) para la tarjeta de la cuenta. */
export type TamanoDeLaFoto = 'thumbnail' | 'medium';

/** De dónde salen las fotos: la sesión común o la de Administración. `clave` separa lo recordado de cada una. */
export interface FuenteDeFotos {
  readonly clave: string;
  readonly pedir: (ids: readonly string[]) => Promise<{ readonly ok: true; readonly datos: FotosDePerfilResponse } | { readonly ok: false }>;
}

/** `fallo`: no se sabe si tiene, porque no se pudo leer. Un retrato muestra igual las iniciales. */
export type EstadoDeLaFoto = { readonly tipo: 'sin-foto'; readonly fallo?: true } | { readonly tipo: 'cargando' } | { readonly tipo: 'lista'; readonly dataUrl: string; readonly mediaId: string };

const POR_LECTURA = 100;
const ESPERA_PARA_JUNTAR_MS = 20;
const SIN_FOTO_VALE_MS = 5 * 60_000;
const SI_FALLA_VALE_MS = 30_000;
const MARGEN_DE_LA_RUTA_MS = 60_000;
const IMAGENES_COMO_MAXIMO = 200;

const porIdentidad = new Map<string, { readonly foto: FotoDePerfil | null; readonly hasta: number; readonly fallo: boolean }>();
const imagenes = new Map<string, string>();
const bajando = new Map<string, Promise<void>>();
/** Las que están y no se pudieron bajar. */
const sinBajar = new Set<string>();
const pendientes = new Map<string, { readonly fuente: FuenteDeFotos; readonly ids: Set<string>; temporizador: ReturnType<typeof setTimeout> | null }>();
const pidiendo = new Set<string>();
const oyentes = new Set<() => void>();
let version = 0;
/** Sube al olvidar todo: una lectura o una bajada que empezó antes no anota nada después. */
let generacion = 0;

function avisar() {
  version++;
  for (const o of oyentes) o();
}
function suscribir(o: () => void) {
  oyentes.add(o);
  return () => oyentes.delete(o);
}
const leerVersion = () => version;

const claveDe = (fuente: FuenteDeFotos, id: string) => `${fuente.clave}|${id.toLowerCase()}`;

function vigente(fuente: FuenteDeFotos, id: string) {
  const e = porIdentidad.get(claveDe(fuente, id));
  return e && e.hasta > Date.now() ? e : null;
}

/** Junta el pedido de `id` con los demás de este momento y, al rato, hace una sola lectura. */
function pedirFoto(fuente: FuenteDeFotos, id: string) {
  // Una persona de ejemplo no existe: pedirla haría rechazar el pedido entero, con las demás adentro.
  if (esDeEjemplo(id)) return;
  const clave = claveDe(fuente, id);
  if (vigente(fuente, id) || pidiendo.has(clave)) return;
  let p = pendientes.get(fuente.clave);
  if (!p) {
    p = { fuente, ids: new Set(), temporizador: null };
    pendientes.set(fuente.clave, p);
  }
  p.ids.add(id.toLowerCase());
  pidiendo.add(clave);
  if (p.temporizador) return;
  const lote = p;
  lote.temporizador = setTimeout(() => {
    pendientes.delete(fuente.clave);
    const ids = [...lote.ids];
    for (let i = 0; i < ids.length; i += POR_LECTURA) void leerLote(lote.fuente, ids.slice(i, i + POR_LECTURA));
  }, ESPERA_PARA_JUNTAR_MS);
}

async function leerLote(fuente: FuenteDeFotos, ids: readonly string[]) {
  const deEsta = generacion;
  const r = await fuente.pedir(ids).catch(() => ({ ok: false }) as const);
  if (deEsta !== generacion) return;
  const ahora = Date.now();
  const vinieron = new Map<string, FotoDePerfil>();
  if (r.ok) for (const f of r.datos.data) vinieron.set(f.identityId.toLowerCase(), f);
  for (const id of ids) {
    const foto = vinieron.get(id) ?? null;
    const hasta = foto ? venceLaRuta(foto.expiresAt, ahora) - MARGEN_DE_LA_RUTA_MS : ahora + (r.ok ? SIN_FOTO_VALE_MS : SI_FALLA_VALE_MS);
    porIdentidad.set(claveDe(fuente, id), { foto, hasta, fallo: !r.ok });
    pidiendo.delete(claveDe(fuente, id));
  }
  avisar();
}

function recordarImagen(clave: string, dataUrl: string) {
  imagenes.delete(clave);
  imagenes.set(clave, dataUrl);
  while (imagenes.size > IMAGENES_COMO_MAXIMO) {
    const vieja = imagenes.keys().next().value;
    if (vieja === undefined) break;
    imagenes.delete(vieja);
  }
}

/** Los bytes de la foto, una sola vez por medio y tamaño aunque la pidan varios avatares a la vez. */
function bajarImagen(foto: FotoDePerfil, tamano: TamanoDeLaFoto) {
  const clave = `${foto.mediaId}|${tamano}`;
  if (imagenes.has(clave) || bajando.has(clave)) return;
  const deEsta = generacion;
  sinBajar.delete(clave);
  const pedido = fetch(api.urlDe(tamano === 'medium' ? foto.medium : foto.thumbnail), { credentials: 'omit', cache: 'no-store' })
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`status ${r.status}`))))
    .then(leerComoDataUrl)
    .then((dataUrl) => {
      if (deEsta === generacion) recordarImagen(clave, dataUrl);
    })
    .catch(() => {
      if (deEsta === generacion) sinBajar.add(clave);
    })
    .finally(() => {
      if (deEsta !== generacion) return;
      bajando.delete(clave);
      avisar();
    });
  bajando.set(clave, pedido);
}

/**
 * La foto propia cambió (se subió otra o se quitó): se vuelve a pedir en cada avatar que la muestra. Se olvidan también
 * los bytes de la anterior: una foto quitada no queda en la memoria de la pestaña hasta que venza su ruta.
 */
export function olvidarFotoDePerfil(identidadId: string) {
  const sufijo = `|${identidadId.toLowerCase()}`;
  for (const [clave, entrada] of [...porIdentidad]) {
    if (!clave.endsWith(sufijo)) continue;
    porIdentidad.delete(clave);
    if (entrada.foto) for (const tamano of ['thumbnail', 'medium'] as const) imagenes.delete(`${entrada.foto.mediaId}|${tamano}`);
    if (entrada.foto) for (const tamano of ['thumbnail', 'medium'] as const) sinBajar.delete(`${entrada.foto.mediaId}|${tamano}`);
  }
  avisar();
}

/** Terminó la sesión (o entró otra cuenta): se olvida todo lo recordado, y lo que estaba en camino ya no se anota. */
export function olvidarTodasLasFotos() {
  generacion++;
  for (const p of pendientes.values()) if (p.temporizador) clearTimeout(p.temporizador);
  pendientes.clear();
  pidiendo.clear();
  porIdentidad.clear();
  imagenes.clear();
  sinBajar.clear();
  bajando.clear();
  avisar();
}

alSalirDeLaSesion(olvidarTodasLasFotos, ['comun', 'administracion']);

const ContextoDeFuente = createContext<FuenteDeFotos | null>(null);

/** Administración: las fotos salen de API-FPF-04, con su sesión y su segundo factor. */
export function FotosDeAdministracion({ children }: { children: ReactNode }) {
  const { sesion } = useAdministracion();
  const token = sesion && sesion.segundoFactor.state === 'VERIFIED' ? sesion.token : null;
  const fuente = useMemo<FuenteDeFotos | null>(
    () => (token && sesion ? { clave: `adm:${sesion.administrador.identidadId}`, pedir: (ids) => apiAdministrativa.fotosDePerfil(token, ids) } : null),
    [token, sesion],
  );
  return <ContextoDeFuente.Provider value={fuente ?? SIN_FUENTE}>{children}</ContextoDeFuente.Provider>;
}

/** Sin sesión que sirva (Administración antes del segundo factor): ninguna foto. */
const SIN_FUENTE: FuenteDeFotos = { clave: 'ninguna', pedir: async () => ({ ok: false }) };

/** La fuente de esta pantalla: la de Administración si la hay; si no, la sesión común (o ninguna, sin sesión). */
function useFuente(): FuenteDeFotos | null {
  const deAdministracion = useContext(ContextoDeFuente);
  const { sesion } = useSesion();
  const token = sesion?.token ?? null;
  const identidad = sesion?.identidadId ?? null;
  const comun = useMemo<FuenteDeFotos | null>(() => (token && identidad ? { clave: `ses:${identidad}`, pedir: (ids) => api.fotosDePerfil(token, ids) } : null), [token, identidad]);
  if (deAdministracion) return deAdministracion === SIN_FUENTE ? null : deAdministracion;
  return comun;
}

/**
 * La foto de perfil de `identidadId`, como data URL. Con `activa` en `false` (el avatar todavía no está a la vista),
 * espera sin pedir nada. Sin identidad, sin sesión o sin foto: `sin-foto`.
 */
export function useFotoDePerfil(identidadId: string | null | undefined, tamano: TamanoDeLaFoto = 'thumbnail', activa = true): EstadoDeLaFoto {
  const fuente = useFuente();
  useSyncExternalStore(suscribir, leerVersion, leerVersion);
  const entrada = fuente && identidadId ? vigente(fuente, identidadId) : null;
  const foto = entrada?.foto ?? null;
  const dataUrl = foto ? (imagenes.get(`${foto.mediaId}|${tamano}`) ?? null) : null;

  useEffect(() => {
    if (!fuente || !identidadId || !activa) return;
    if (!entrada) pedirFoto(fuente, identidadId);
    else if (foto && !dataUrl) bajarImagen(foto, tamano);
  }, [fuente, identidadId, activa, entrada, foto, dataUrl, tamano]);

  if (!fuente || !identidadId) return { tipo: 'sin-foto' };
  if (dataUrl && foto) return { tipo: 'lista', dataUrl, mediaId: foto.mediaId };
  if (entrada && !foto) return entrada.fallo ? { tipo: 'sin-foto', fallo: true } : { tipo: 'sin-foto' };
  if (foto && sinBajar.has(`${foto.mediaId}|${tamano}`)) return { tipo: 'sin-foto', fallo: true };
  return { tipo: 'cargando' };
}
