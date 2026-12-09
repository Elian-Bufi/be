'use client';

/**
 * Lo que comparten Resumen, Línea de tiempo y Analizar: la sesión, el asesorado, el período y la navegación por la URL.
 * Las lecturas van siempre a la API, que decide con el PDP en cada una: no hay caché de datos de salud en el navegador.
 *
 * WP-DASHBOARD-COMPRENSION:
 * - **Acceso actual (§3.A):** si una lectura dice que un área ya no está disponible, se avisa a la ficha, que vuelve a
 *   preguntar el estado de los vínculos y del resumen: el encabezado nunca dice «Activo» mientras el análisis dice «No
 *   disponible». Una falla de red no es una revocación: solo avisa la respuesta explícita de la API.
 * - **Lecturas de a pocas:** como mucho diez a la vez (`limitarLectura`): la ficha completa pide varias proyecciones y
 *   una base cargada responde mejor de a pocas que todas juntas.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DashboardResponse, DominioDeAnalisis } from '@be/domain';
import type { Resultado } from '../../../../lib/api';
import { motivoDeFalla, type MotivoDeFalla } from '../../../../lib/fallas';
import { hrefConCambios, leerVista, periodoDeLaFicha, type Acompanamiento, type Periodo } from './estado';

// Las fallas de una lectura viven en `lib/fallas` (las usa también el Espacio profesional): acá se vuelven a exportar
// para las vistas de la ficha.
export { motivoDeFalla, razonDeFalla, textoDeFalla, type MotivoDeFalla } from '../../../../lib/fallas';

/**
 * El resumen por dominio de API-DSH-03, tal como lo leyó la ficha: también es el acceso actual por área. Si la lectura
 * falló, guarda por qué: «esperá un minuto» no es lo mismo que «revisá la conexión», y la ficha lo dice.
 */
export type PanelDelResumen =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla }
  | { readonly tipo: 'no-disponible' }
  | { readonly tipo: 'listo'; readonly datos: DashboardResponse['data'] };

export interface ContextoDelSeguimiento {
  readonly token: string;
  /** API-DSH-03 de la ficha (planes, objetivos, revisiones y disponibilidad por área). */
  readonly panel: PanelDelResumen;
  readonly recargarPanel: () => void;
  /** Sube cuando cambió lo que se puede leer, y cuando se pide «Actualizar»: las lecturas de la ficha se repiten. */
  readonly versionDeAcceso: number;
  readonly asesoradoId: string;
  /**
   * Una lectura dijo que un área no está disponible con el acceso de ahora: la ficha vuelve a preguntar el acceso actual
   * (vínculos y resumen) si el encabezado todavía la mostraba disponible. Sin dominio: no se sabe cuál (un 404 general).
   */
  readonly avisarSinAcceso: (dominio: DominioDeAnalisis | null) => void;
  /** El nombre visible del asesorado en la ficha (el mismo del encabezado), o null si todavía no se leyó. */
  readonly nombreDelAsesorado: string | null;
  readonly periodo: Periodo;
  readonly parametros: URLSearchParams;
  /** Verdadero si la respuesta cerró la sesión (la UI ya redirige). */
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** La URL de la ficha con cambios en la query (`null` quita). */
  readonly href: (cambios: Readonly<Record<string, string | null>>) => string;
  /** Navega a esa URL reemplazando la entrada del historial (los filtros no llenan el «Atrás» del navegador). */
  readonly ir: (cambios: Readonly<Record<string, string | null>>, opciones?: { readonly agregarAlHistorial?: boolean }) => void;
  /** La identidad del profesional que mira la ficha: decide, por ejemplo, si una nota de coordinación es suya. */
  readonly yoId: string;
  /** DL-140: abre «Escribir una nota de coordinación» (el diálogo vive en la ficha), o la corrección de una nota propia. */
  readonly abrirNota: (pedido: PedidoDeNota) => void;
  /**
   * TB-16 (DL-163 D-7): desde cuándo acompaña el profesional a la persona, en total y por área, de los vínculos que lee el
   * marco. El período por omisión arranca ahí si tiene menos de 90 días, y lo anterior al vínculo de un área no se dibuja.
   */
  readonly acompanamiento: Acompanamiento;
}

/** Lo que se le pide al diálogo de la nota: escribir una nueva, o corregir una propia con otra que la cita (CRD-D7). */
export interface PedidoDeNota {
  readonly corrige?: { readonly noteId: string; readonly fecha: string; readonly origen: DominioDeAnalisis } | null;
  /**
   * TB-53 (DL-163 D-13, ampliada): desde el panel «Otras áreas» o desde el plan compartido, quien lleva esa área es el
   * único destinatario, ya elegido, y la finalidad queda sin elegir (TA-90). `area` es la que lleva: el redactor la nombra.
   */
  readonly para?: { readonly identityId: string; readonly nombre: string; readonly area: string } | null;
  /**
   * TB-53: la versión del plan compartido que el autor ve por API-RES-06, citada con el tipo de referencia que ya existe
   * (`NUTRITION_PLAN_VERSION` o `TRAINING_PLAN_VERSION`). Va marcada; se puede desmarcar.
   */
  readonly cita?: { readonly type: 'NUTRITION_PLAN_VERSION' | 'TRAINING_PLAN_VERSION'; readonly id: string; readonly texto: string } | null;
}

const Contexto = createContext<ContextoDelSeguimiento | null>(null);

export function useSeguimiento(): ContextoDelSeguimiento {
  const c = useContext(Contexto);
  if (!c) throw new Error('useSeguimiento fuera de la ficha de la persona');
  return c;
}

export function ProveedorDelSeguimiento({
  token,
  asesoradoId,
  nombreDelAsesorado,
  sesionPerdida,
  avisarSinAcceso,
  panel,
  recargarPanel,
  versionDeAcceso,
  yoId,
  abrirNota,
  acompanamiento,
  children,
}: {
  token: string;
  asesoradoId: string;
  nombreDelAsesorado: string | null;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  avisarSinAcceso: (dominio: DominioDeAnalisis | null) => void;
  panel: PanelDelResumen;
  recargarPanel: () => void;
  versionDeAcceso: number;
  yoId: string;
  abrirNota: (pedido: PedidoDeNota) => void;
  acompanamiento: Acompanamiento;
  children: ReactNode;
}) {
  const params = useSearchParams();
  const ruta = usePathname();
  const clave = params.toString();
  const parametros = useMemo(() => new URLSearchParams(clave), [clave]);
  // TB-16: el mismo período que lee el marco (workspace.tsx), por su valor.
  const efectivo = periodoDeLaFicha(parametros, acompanamiento.inicio, undefined, leerVista(parametros.get('vista')) === 'resumen');
  const claveDelPeriodo = `${efectivo.preset ?? ''}|${efectivo.desde}|${efectivo.hasta}|${efectivo.vinculo ? 'v' : ''}|${efectivo.etapa?.planVersionId ?? ''}|${efectivo.semanas ?? ''}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const periodo = useMemo(() => efectivo, [claveDelPeriodo]);
  const href = useCallback((cambios: Readonly<Record<string, string | null>>) => hrefConCambios(ruta, parametros, cambios), [ruta, parametros]);
  const ir = useCallback(
    (cambios: Readonly<Record<string, string | null>>, opciones?: { readonly agregarAlHistorial?: boolean }) => {
      const destino = hrefConCambios(ruta, parametros, cambios);
      // Sin pedido al servidor: sin conexión, el enrutador navegaba a la página de error del navegador (bloque 3).
      cambiarLaDireccion(destino, { agregarAlHistorial: opciones?.agregarAlHistorial });
    },
    [ruta, parametros],
  );
  const valor = useMemo(
    () => ({ token, asesoradoId, avisarSinAcceso, panel, recargarPanel, versionDeAcceso, nombreDelAsesorado, periodo, parametros, sesionPerdida, href, ir, yoId, abrirNota, acompanamiento }),
    [token, asesoradoId, avisarSinAcceso, panel, recargarPanel, versionDeAcceso, nombreDelAsesorado, periodo, parametros, sesionPerdida, href, ir, yoId, abrirNota, acompanamiento],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/**
 * DL-220: un gráfico de la Vista general fuera de la ficha (adjunto a una revisión, o su vista previa al prepararla), con
 * el período con que se adjuntó. Las mismas lecturas de la tarjeta, con el acceso de hoy (el PDP decide en cada una); no
 * hay panel, navegación ni notas: solo lo que un gráfico lee.
 */
export function ProveedorDeUnGrafico({
  token,
  asesoradoId,
  sesionPerdida,
  desde,
  hasta,
  avisarSinAcceso = null,
  children,
}: {
  token: string;
  asesoradoId: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  desde: string;
  hasta: string;
  /** El Resumen de un área (DL-221): una lectura sin acceso le avisa al marco del área, que vuelve a preguntar. */
  avisarSinAcceso?: (() => void) | null;
  children: ReactNode;
}) {
  const valor = useMemo(
    (): ContextoDelSeguimiento => ({
      token,
      asesoradoId,
      sesionPerdida,
      panel: { tipo: 'cargando' },
      recargarPanel: () => undefined,
      versionDeAcceso: 0,
      avisarSinAcceso: () => avisarSinAcceso?.(),
      nombreDelAsesorado: null,
      periodo: { preset: null, desde, hasta },
      parametros: new URLSearchParams(),
      href: () => '#',
      ir: () => undefined,
      yoId: '',
      abrirNota: () => undefined,
      acompanamiento: { inicio: null, porArea: {} },
    }),
    [token, asesoradoId, sesionPerdida, desde, hasta, avisarSinAcceso],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

// ─── Lecturas de a pocas ───────────────────────────────────────────────────────────────────────

// La carga rápida (2026-12-09): de cuatro a diez. Con cuatro, las lecturas de la ficha hacían fila de a cuatro y cada fila
// sumaba una vuelta a Render (unos 260 ms como mínimo); la API de test responde en HTTP/2, sin el tope de seis conexiones
// del navegador. Las lecturas iguales ya salen una sola vez (cliente-http), así que la ficha pide menos que antes.
const LECTURAS_SIMULTANEAS = 10;
let enCurso = 0;
const enEspera: (() => void)[] = [];

/** Corre una lectura cuando hay lugar: como mucho diez a la vez en toda la ficha. No guarda nada: solo ordena. */
export async function limitarLectura<T>(leer: () => Promise<T>): Promise<T> {
  if (enCurso >= LECTURAS_SIMULTANEAS) await new Promise<void>((listo) => enEspera.push(listo));
  enCurso++;
  try {
    return await leer();
  } finally {
    enCurso--;
    enEspera.shift()?.();
  }
}

// ─── Lecturas con guarda de respuesta tardía ───────────────────────────────────────────────────

export type Lectura<T> = { readonly tipo: 'cargando' } | { readonly tipo: 'listo'; readonly datos: T } | { readonly tipo: 'no-disponible' } | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla };

/**
 * Una lectura de la API identificada por `clave` (asesorado, período, filtros…). Si la clave cambia antes de que llegue la
 * respuesta anterior, esa respuesta se descarta: una respuesta tardía nunca pinta datos de otro asesorado ni de otro
 * filtro (encargo §15; PRO-21). `null` como clave: no se lee.
 */
export function useLectura<T>(clave: string | null, leer: () => Promise<Resultado<T>>, dominio: DominioDeAnalisis | null = null): { readonly lectura: Lectura<T>; readonly recargar: () => void } {
  const { sesionPerdida, avisarSinAcceso, versionDeAcceso } = useSeguimiento();
  const [lectura, setLectura] = useState<Lectura<T>>({ tipo: 'cargando' });
  const generacion = useRef(0);
  const leerRef = useRef(leer);
  leerRef.current = leer;
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (clave === null) return;
    const esta = ++generacion.current;
    setLectura({ tipo: 'cargando' });
    void limitarLectura(() => leerRef.current()).then((r) => {
      if (esta !== generacion.current) return;
      if (sesionPerdida(r)) return;
      if (r.ok) setLectura({ tipo: 'listo', datos: r.datos });
      else if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') {
        setLectura({ tipo: 'no-disponible' });
        avisarSinAcceso(dominio);
      } else setLectura({ tipo: 'error', motivo: motivoDeFalla(r) });
    });
    // `dominio` y `avisarSinAcceso` no cambian la lectura: no la repiten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, vuelta, sesionPerdida, versionDeAcceso]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  return { lectura, recargar };
}
