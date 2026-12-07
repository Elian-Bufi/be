/**
 * Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03) · la ficha visual de los ejercicios del plan: sus zonas
 * musculares (DL-081, para la silueta de la sesión) y su imagen vigente (DL-162, para las miniaturas de Hoy, Inicio y el
 * Plan).
 * - **Una operación que ya existe, sin cambiar el contrato**: API-EJE-05 (`POST /training/exercises/visual-sheets`), la
 *   que usa el website. El asesorado la puede leer: responde solo lo que ve en el catálogo (lo de BE y lo de los
 *   profesionales de sus planes activados). Es una lectura: `api.ts` no olvida las lecturas recordadas por ella.
 * - **En memoria, por cuenta y por ejercicio** (`fichas-en-memoria.ts`): cada ejercicio se pide una vez mientras dura el
 *   proceso, y los pedidos de un mismo momento salen en uno. Una falla no se recuerda.
 * - **No bloquea nada**: sin fichas, la tarjeta muestra el ícono de siempre y las miniaturas su respaldo.
 * - **Una falla se vuelve a pedir** (DL-226): antes, la tarjeta que fallaba una vez quedaba con el ícono de la pesa hasta
 *   que la pantalla se volviera a montar. Ahora vuelve a pedir al volver la app al primer plano y al tirar para
 *   actualizar (`reintentarLasFichas`, desde App.tsx), con al menos `ESPERA_ENTRE_REINTENTOS_MS` entre intentos.
 * - Inicio no la pide al abrir: el desplegable de ejercicios la pide recién cuando se abre.
 */
import type { FichaVisualDeEjercicio, Resultado } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';
import { crearFichasEnMemoria, puedeReintentarLasFichas } from './fichas-en-memoria';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type Ficha = FichaVisualDeEjercicio;

const fichas = crearFichasEnMemoria({ pedir: (token, ids) => api.fichasVisualesDeEjercicios(token, ids) });

/** DL-226: quienes esperan un reintento (las tarjetas que fallaron), para «tirar para actualizar». */
const alReintentar = new Set<() => void>();

/** Tirar para actualizar: las tarjetas cuyas fichas fallaron las vuelven a pedir (cada una, con su espera). */
export function reintentarLasFichas(): void {
  for (const reintentar of [...alReintentar]) reintentar();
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
  // DL-226: cada reintento cambia `intento` y vuelve a correr el pedido; `ultimoIntento` lo espacia.
  const [intento, setIntento] = useState(0);
  const ultimoIntento = useRef<number | null>(null);
  useEffect(() => {
    if (!activo || fichas.leidasDe(token, lista) !== null) return;
    let vigente = true;
    ultimoIntento.current = Date.now();
    void fichas.asegurar(token, lista).then((resultados) => {
      if (!vigente) return;
      const malo = resultados.find((r) => !r.ok);
      if (malo && sesionPerdida(malo)) return;
      setFallo(malo ? `${token}|${clavesJuntas}` : null);
      setVuelta((v) => v + 1);
    });
    return () => {
      vigente = false;
    };
  }, [token, lista, clavesJuntas, activo, sesionPerdida, intento]);

  const fallaron = fallo === `${token}|${clavesJuntas}`;
  // DL-226: con una falla a la vista, se vuelve a pedir al volver al primer plano o al tirar para actualizar. Nunca por
  // sí solo ni en un bucle: solo con uno de esos dos, y con la espera entre intentos.
  useEffect(() => {
    if (!activo || !fallaron) return;
    const reintentar = () => {
      if (puedeReintentarLasFichas(true, ultimoIntento.current, Date.now())) setIntento((n) => n + 1);
    };
    alReintentar.add(reintentar);
    const alVolver = AppState.addEventListener('change', (momento) => {
      if (momento === 'active') reintentar();
    });
    return () => {
      alReintentar.delete(reintentar);
      alVolver.remove();
    };
  }, [activo, fallaron]);

  // `vuelta` solo hace que se vuelva a mirar lo leído cuando llega.
  void vuelta;
  const leidas = fichas.leidasDe(token, lista);
  if (leidas) return { tipo: 'listas', fichas: leidas };
  if (fallaron) return { tipo: 'fallo' };
  return { tipo: 'cargando' };
}

/** Para las pruebas o al cerrar la sesión: olvida todo lo leído. */
export function olvidarLasFichas(): void {
  fichas.olvidar();
}
