/**
 * Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03) · la ficha visual de los ejercicios del plan: sus zonas
 * musculares (DL-081, para la silueta de la sesión) y su imagen vigente (DL-162, para las miniaturas de Hoy, Inicio y el
 * Plan).
 * - **Una operación que ya existe, sin cambiar el contrato**: API-EJE-05 (`POST /training/exercises/visual-sheets`), la
 *   que usa el website. El asesorado la puede leer: responde solo lo que ve en el catálogo (lo de BE y lo de los
 *   profesionales de sus planes activados). Es una lectura: `api.ts` no olvida las lecturas recordadas por ella.
 * - **En memoria, por cuenta y por ejercicio**: cada ejercicio se pide una vez mientras dura el proceso. Los pedidos de
 *   un mismo momento (las tarjetas de Hoy que se montan juntas) salen en uno, de a 50 como mucho (el tope del contrato).
 *   Una falla no se recuerda: la próxima vez se vuelve a pedir.
 * - **No bloquea nada**: sin fichas, la tarjeta muestra el ícono de siempre y las miniaturas su respaldo.
 * - Inicio no la pide al abrir: el desplegable de ejercicios la pide recién cuando se abre.
 */
import type { FichaVisualDeEjercicio, Resultado } from '@be/domain';
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';

/** El tope de API-EJE-05: hasta 50 ejercicios por pedido. */
const POR_PEDIDO = 50;

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type Ficha = FichaVisualDeEjercicio;

/** Por cuenta: lo leído de cada ejercicio (`null`: el ejercicio no le llegó, no lo ve o no existe). */
const leidas = new Map<string, Map<string, Ficha | null>>();
/** Por cuenta y ejercicio: el pedido que lo trae, y cómo avisar cuando llega. */
const enCamino = new Map<string, Promise<Resultado<unknown>>>();
const avisos = new Map<string, (r: Resultado<unknown>) => void>();
/** Lo pedido en este momento, que todavía no salió: se junta y sale en un solo pedido. */
const porSalir = new Map<string, Set<string>>();
const SIN_RED: Resultado<unknown> = { ok: false, tipo: 'RED' };

const clave = (token: string, id: string) => `${token}|${id}`;
const normal = (id: string) => id.toLowerCase();

function delToken(token: string): Map<string, Ficha | null> {
  let m = leidas.get(token);
  if (!m) {
    // Una cuenta nueva: lo de otra cuenta no se mezcla (al salir, el token cambia).
    leidas.clear();
    m = new Map();
    leidas.set(token, m);
  }
  return m;
}

/** Saca lo juntado de una cuenta, de a 50, y deja cada ejercicio con su pedido. */
function salir(token: string): void {
  const ids = [...(porSalir.get(token) ?? [])];
  porSalir.delete(token);
  for (let i = 0; i < ids.length; i += POR_PEDIDO) {
    const tanda = ids.slice(i, i + POR_PEDIDO);
    void api
      .fichasVisualesDeEjercicios(token, tanda)
      .then((r): Resultado<unknown> => {
        // Si mientras tanto cambió la cuenta, lo que llega tarde no se guarda.
        const m = leidas.get(token);
        if (r.ok && m) {
          for (const f of r.datos.data) m.set(normal(f.exerciseId), f);
          for (const id of tanda) if (!m.has(id)) m.set(id, null);
        }
        return r;
      })
      .catch(() => SIN_RED)
      .then((r) => {
        for (const id of tanda) {
          const k = clave(token, id);
          enCamino.delete(k);
          avisos.get(k)?.(r);
          avisos.delete(k);
        }
      });
  }
}

/** Pide lo que falta de estos ejercicios y espera lo que ya se está pidiendo. Devuelve los resultados de los pedidos. */
function asegurar(token: string, ids: readonly string[]): Promise<Resultado<unknown>[]> {
  const m = delToken(token);
  const esperas: Promise<Resultado<unknown>>[] = [];
  for (const id of new Set(ids.map(normal))) {
    if (m.has(id)) continue;
    const k = clave(token, id);
    const ya = enCamino.get(k);
    if (ya) {
      esperas.push(ya);
      continue;
    }
    const p = new Promise<Resultado<unknown>>((res) => avisos.set(k, res));
    enCamino.set(k, p);
    esperas.push(p);
    let juntos = porSalir.get(token);
    if (!juntos) {
      juntos = new Set();
      porSalir.set(token, juntos);
      // Lo que se pide en el mismo momento (los efectos de una misma pantalla) sale junto.
      void Promise.resolve().then(() => salir(token));
    }
    juntos.add(id);
  }
  return Promise.all(esperas);
}

/** Lo leído de estos ejercicios, si ya está todo; si no, `null`. */
function leidasDe(token: string, ids: readonly string[]): ReadonlyMap<string, Ficha> | null {
  const m = leidas.get(token);
  if (!m) return ids.length === 0 ? new Map() : null;
  const fichas = new Map<string, Ficha>();
  for (const id of ids) {
    const n = normal(id);
    if (!m.has(n)) return null;
    const f = m.get(n);
    if (f) fichas.set(id, f);
  }
  return fichas;
}

/** Los ejercicios de una sesión, para pedir sus fichas. */
export const ejerciciosDeLaSesion = (sesion: { readonly prescriptions: readonly { readonly exerciseId: string }[] }): string[] => sesion.prescriptions.map((p) => p.exerciseId);

export type EstadoDeLasFichas = { readonly tipo: 'cargando' } | { readonly tipo: 'listas'; readonly fichas: ReadonlyMap<string, Ficha> } | { readonly tipo: 'fallo' };

/**
 * Las fichas de estos ejercicios (por `exerciseId`, como vienen en la prescripción). Con `activo` en `false` no se pide
 * nada (el desplegable cerrado). Si ya se leyeron, están desde el primer dibujo: no hay un parpadeo.
 */
export function useFichasDeEjercicios(token: string, ids: readonly string[], sesionPerdida: AlPerderLaSesion, activo = true): EstadoDeLasFichas {
  const clavesJuntas = ids.join(',');
  const lista = useMemo(() => (clavesJuntas === '' ? [] : clavesJuntas.split(',')), [clavesJuntas]);
  const [vuelta, setVuelta] = useState(0);
  const [fallo, setFallo] = useState<string | null>(null);
  useEffect(() => {
    if (!activo || leidasDe(token, lista) !== null) return;
    let vigente = true;
    void asegurar(token, lista).then((resultados) => {
      if (!vigente) return;
      const malo = resultados.find((r) => !r.ok);
      if (malo && sesionPerdida(malo)) return;
      setFallo(malo ? `${token}|${clavesJuntas}` : null);
      setVuelta((v) => v + 1);
    });
    return () => {
      vigente = false;
    };
  }, [token, lista, clavesJuntas, activo, sesionPerdida]);
  // `vuelta` solo hace que se vuelva a mirar lo leído cuando llega.
  void vuelta;
  const fichas = leidasDe(token, lista);
  if (fichas) return { tipo: 'listas', fichas };
  if (fallo === `${token}|${clavesJuntas}`) return { tipo: 'fallo' };
  return { tipo: 'cargando' };
}

/** Para las pruebas o al cerrar la sesión: olvida todo lo leído. */
export function olvidarLasFichas(): void {
  leidas.clear();
  enCamino.clear();
  avisos.clear();
  porSalir.clear();
}
