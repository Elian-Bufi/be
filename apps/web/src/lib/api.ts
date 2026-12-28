/**
 * Cliente de la API para el website, superficie WEB. La definición del cliente es única y vive en @be/domain
 * (cliente-http.ts).
 * DL-030: en el build desplegado, BE_API_BASE_URL es el origen de la API y las llamadas van directo, con CORS, para que la
 * API vea la IP real (08 §12.2). Fuera del build de Render (next dev, CI, build local) puede quedar vacía: en `next dev`
 * /api/* se reescribe a la API local.
 */
import { CAPACIDAD_BLOQUES_DE_LA_SESION, CAPACIDAD_FORMULARIOS_FORMATO_3, CAPACIDAD_RECETAS_EN_PLANTILLAS, CAPACIDAD_SERIES_POR_TIEMPO, CAPACIDAD_TEXTOS_VIGENTES, CAPACIDAD_TIPOS_DE_SERIE, crearClienteBe } from '@be/domain';

export type { Resultado } from '@be/domain';

/** Cuánto se reusa una lectura de la cuenta que salió bien (ver `lecturasCompartidas` en cliente-http.ts). */
export const SEGUNDOS_QUE_SE_RECUERDA_UNA_LECTURA = 3;

/**
 * Las únicas lecturas que se recuerdan esos segundos: las de la sesión y la cuenta que piden las compuertas de `/pro` y
 * `/account` y la campana, que se montan una detrás de otra al cargar. Ningún dato de salud (DL-174), y tampoco los
 * vínculos: un vínculo recién revocado no puede verse «Activo» ni un instante (§3.A de seguimiento/contexto.tsx); esos solo
 * comparten el pedido en vuelo.
 */
export const LECTURAS_DE_LA_CUENTA: ReadonlySet<string> = new Set(['/me', '/me/pending-steps', '/me/second-factor', '/me/professional-access-request', '/me/news?limit=1']);

// DL-165 (FR-08): el website lee y dibuja las versiones de formulario de formato 3; se despliega con la API. UF-05 (DL-169):
// muestra en «Antes de seguir» la versión nueva de los términos y de la privacidad. DL-178: distingue las series de
// calentamiento, así que las lecturas de Entrenamiento le llegan con el tipo de cada serie explícito.
export const api = crearClienteBe({
  baseUrl: `${process.env.BE_API_BASE_URL ?? ''}/api/v1`,
  superficie: 'WEB',
  capacidades: [CAPACIDAD_FORMULARIOS_FORMATO_3, CAPACIDAD_TEXTOS_VIGENTES, CAPACIDAD_TIPOS_DE_SERIE, CAPACIDAD_SERIES_POR_TIEMPO, CAPACIDAD_BLOQUES_DE_LA_SESION, CAPACIDAD_RECETAS_EN_PLANTILLAS],
  // La carga rápida (2026-12-09): las lecturas iguales que se piden a la vez salen una sola vez, y las de la cuenta que
  // salieron bien se reusan 3 s (las compuertas que se montan una detrás de otra al cargar). Guardar borra lo recordado.
  lecturasCompartidas: { recordarMs: SEGUNDOS_QUE_SE_RECUERDA_UNA_LECTURA * 1000, recordar: (ruta) => LECTURAS_DE_LA_CUENTA.has(ruta) },
});

/** Una key por intento lógico; los reintentos del mismo intento la reusan (10-B10:430-438). */
export function nuevaClaveDeIdempotencia(): string {
  return `web-${crypto.randomUUID()}`;
}
