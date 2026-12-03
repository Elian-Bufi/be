/**
 * Los ejemplos de los vacíos en la app (DL-211, la parte de la app; decisión de Dirección del 2026-12-02): cuándo
 * se muestra un ejemplo, la preferencia «Ocultar ejemplos» de este teléfono y los ejemplos ya armados con la lógica de
 * siempre de cada pantalla. Los datos salen de un solo lugar, el dominio (`ejemplos-de-la-app.ts`). Es lógica pura: la
 * prueba la usa sin React (`ejemplos-en-el-telefono.test.ts`), y `ejemplo.tsx` pone AsyncStorage y la pieza que se ve.
 *
 * **Solo ante un vacío confirmado** (B10-10 §15-§16; B10-02 §16): la lectura llegó, se pudo leer y no trajo nada. Nunca
 * mientras carga (ahí va la silueta sin valores, `Cargando`), ante una falla, sin acceso al área ni sin el A3. Con el
 * primer dato real, el ejemplo se va: cada pantalla lo decide con la misma lectura que dibuja.
 */
import {
  diasConSesionDeEjemplo,
  etiquetaDeCondicionRegistrada,
  evolucionDeEjemplo,
  hoyDeNutricionDeEjemplo,
  sesionesRegistradasDeEjemplo,
  textoDelNivelDeDetalle,
  ultimaToma,
  type EvolucionResponse,
  type HoyConOpcionesResponse,
  type HoyDeEntrenamientoResponse,
  type Resultado,
} from '@be/domain';
import type { AlmacenDeTexto } from './descanso-automatico';
import { diaYMes, fechaCivil, hora } from './formato';
import type { FilaDelHistorial } from './historial-en-filas';
import { actividadDeInicio, comidasDeHoy, lunesDeLaSemana, medidaDeInicio, tiraDeLaSemana, type ActividadDeInicio, type ComidasDeHoy, type MedidaDeInicio, type TiraDeLaSemana } from './inicio-de-hoy';
import { medidaDestacada, type ActividadDeEntrenamiento, type ActividadDelDia } from './lecturas-de-inicio';

// ─── Cuándo se muestra ─────────────────────────────────────────────────────────────────────────

/**
 * Lo que dijo una lectura, para decidir si va un ejemplo: solo `vacio` lo lleva. `con-datos` es el primer dato real (el
 * ejemplo se va); `sin-acceso` es un área sin acceso o un plan no disponible (no deja rastro, ni en gris); `sin-a3`
 * muestra el aviso de Privacidad, como siempre.
 */
export type LecturaDelVacio = 'cargando' | 'error' | 'sin-a3' | 'sin-acceso' | 'con-datos' | 'vacio';

/** Una respuesta sin el A3 vigente: la API niega la acción (DL-115). No es un vacío ni un error. */
const sinA3 = (r: Resultado<unknown>): boolean => !r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN';

/** Lo que dijo una lectura de la API: `null` mientras carga; si llegó bien, `vacia` decide si trajo algo. */
export function lecturaDelVacio<T>(r: Resultado<T> | null | undefined, vacia: (datos: T) => LecturaDelVacio): LecturaDelVacio {
  if (!r) return 'cargando';
  if (sinA3(r)) return 'sin-a3';
  if (!r.ok) return 'error';
  return vacia(r.datos);
}

/** El ejemplo va solo ante un vacío confirmado y si la persona no los ocultó; `null` (todavía sin leer) no lo muestra. */
export const seMuestraElEjemplo = (lectura: LecturaDelVacio, visibles: boolean | null): boolean => lectura === 'vacio' && visibles === true;

/** El estado del plan de un área, ya leído: vacío sin plan activo; un plan no disponible es falta de acceso, no un vacío. */
export const vacioDelPlan = (planState: 'AVAILABLE' | 'NO_ACTIVE_PLAN' | 'NOT_AVAILABLE'): LecturaDelVacio =>
  planState === 'NO_ACTIVE_PLAN' ? 'vacio' : planState === 'NOT_AVAILABLE' ? 'sin-acceso' : 'con-datos';

/** «Hoy» de Entrenamiento (API-TRN-14). */
export const vacioDeEntrenamiento = (r: Resultado<HoyDeEntrenamientoResponse> | null | undefined): LecturaDelVacio => lecturaDelVacio(r, (d) => vacioDelPlan(d.data.planState));

/** «Hoy» de Nutrición (API-ING-01). */
export const vacioDeNutricion = (r: Resultado<HoyConOpcionesResponse> | null | undefined): LecturaDelVacio => lecturaDelVacio(r, (d) => vacioDelPlan(d.data.planState));

/** «Mi evolución» ya leída (API-ANT-06 propia): vacía si ninguna medida tiene un punto en el período. */
export const vacioDeLosDatosDeLaEvolucion = (d: Pick<EvolucionResponse['data'], 'metrics'>): LecturaDelVacio => (d.metrics.every((m) => m.series.length === 0) ? 'vacio' : 'con-datos');

/** «Mi evolución», con la lectura entera. */
export const vacioDeLaEvolucion = (r: Resultado<EvolucionResponse['data']> | null | undefined): LecturaDelVacio => lecturaDelVacio(r, vacioDeLosDatosDeLaEvolucion);

/** La actividad de 30 días (API-TRN-19-LISTA): vacía si no hay ninguna sesión registrada, hecha o no. */
export const vacioDeLaActividad = (r: Resultado<Pick<ActividadDeEntrenamiento, 'registradas'>> | null | undefined): LecturaDelVacio =>
  lecturaDelVacio(r, (d) => (d.registradas === 0 ? 'vacio' : 'con-datos'));

/**
 * Inicio · Entrenamiento: sin plan **y** sin ninguna sesión registrada en 30 días (`registradas`: `undefined` mientras se
 * lee, `null` si no se pudo leer). Quien ya entrenó con BE tiene su tira y su actividad: no necesita el ejemplo.
 */
export function vacioDeInicioDeEntrenamiento(r: Resultado<HoyDeEntrenamientoResponse> | null | undefined, registradas: readonly unknown[] | null | undefined): LecturaDelVacio {
  const plan = vacioDeEntrenamiento(r);
  if (plan !== 'vacio') return plan;
  if (registradas === undefined) return 'cargando';
  if (registradas === null) return 'error';
  return registradas.length === 0 ? 'vacio' : 'con-datos';
}

/** Una lista de la pantalla (`listo` con sus ítems, o cargando, sin A3 o con error): vacía si llegó sin ninguno. */
export function vacioDeLaLista(carga: { readonly tipo: 'cargando' | 'sinA3' | 'error' } | { readonly tipo: 'listo'; readonly datos: readonly unknown[] }): LecturaDelVacio {
  if (carga.tipo === 'listo') return carga.datos.length === 0 ? 'vacio' : 'con-datos';
  return carga.tipo === 'sinA3' ? 'sin-a3' : carga.tipo;
}

// ─── «Ocultar ejemplos», guardado en este teléfono ────────────────────────────────────────────────

export const CLAVE_DE_LOS_EJEMPLOS = 'be:ejemplos';

export interface PreferenciaDeEjemplos {
  /** Lee lo guardado. Si el teléfono no deja leer, se ven (la de fábrica), y nada se rompe. */
  leer(): Promise<boolean>;
  /** `false` si no se pudo guardar: vale igual mientras la app esté abierta. */
  cambiar(visibles: boolean): Promise<boolean>;
  /** `null` hasta leer lo guardado: mientras tanto no se muestra ningún ejemplo, para no mostrarlo y sacarlo enseguida. */
  visibles(): boolean | null;
  suscribir(alCambiar: () => void): () => void;
}

/** Lo guardado: solo «ocultos» los oculta. Cualquier otra cosa, o nada, es la de fábrica: se ven. */
export const visiblesSegun = (texto: string | null): boolean => texto !== 'ocultos';

export function crearPreferenciaDeEjemplos(almacen: AlmacenDeTexto): PreferenciaDeEjemplos {
  let visibles: boolean | null = null;
  const oyentes = new Set<() => void>();
  const fijar = (v: boolean) => {
    visibles = v;
    for (const o of oyentes) o();
  };
  return {
    async leer() {
      try {
        fijar(visiblesSegun(await almacen.getItem(CLAVE_DE_LOS_EJEMPLOS)));
      } catch {
        fijar(true);
      }
      return visibles ?? true;
    },
    async cambiar(nuevo) {
      fijar(nuevo);
      try {
        await almacen.setItem(CLAVE_DE_LOS_EJEMPLOS, nuevo ? 'visibles' : 'ocultos');
        return true;
      } catch {
        return false;
      }
    },
    visibles: () => visibles,
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => {
        oyentes.delete(alCambiar);
      };
    },
  };
}

// ─── Los ejemplos, armados con la lógica de cada pantalla ───────────────────────────────────────────

/** La actividad de ejemplo de los últimos `dias`, como la cuenta `leerActividadDeEntrenamiento`: solo realizadas. */
function actividadDeEjemplo(hoy: string, dias: number): Pick<ActividadDeEntrenamiento, 'periodo' | 'porDia' | 'realizadas' | 'conDesvio' | 'noRealizadas'> {
  const fechas = diasConSesionDeEjemplo(hoy, dias);
  const porDia: Record<string, ActividadDelDia> = {};
  for (const f of fechas) porDia[f] = { realizadas: 1, noRealizadas: 0 };
  return { periodo: { desde: fechas[0] ?? hoy, hasta: hoy }, porDia, realizadas: fechas.length, conDesvio: 0, noRealizadas: 0 };
}

/** Inicio · la tira de la semana de ejemplo: lunes, miércoles y viernes de esta semana, hasta hoy. */
export function tiraDeEjemplo(hoy: string): TiraDeLaSemana {
  return tiraDeLaSemana(hoy, actividadDeEjemplo(hoy, Math.max(1, diasDesdeElLunes(hoy) + 1)), null);
}
const diasDesdeElLunes = (hoy: string): number => Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${lunesDeLaSemana(hoy)}T12:00:00Z`)) / 86_400_000);

/** Inicio · «Actividad» de ejemplo: las sesiones realizadas de los últimos 30 días. */
export const actividadDeInicioDeEjemplo = (hoy: string): ActividadDeInicio => actividadDeInicio(actividadDeEjemplo(hoy, 30));

/** Inicio · las fichas de «Comidas» de ejemplo: desayuno y almuerzo registrados, la merienda es la que sigue. */
export function comidasDeEjemplo(hoy: string): ComidasDeHoy {
  const { data } = hoyDeNutricionDeEjemplo(hoy);
  return comidasDeHoy({ meals: data.meals }, data.records, hora)!;
}

/** Inicio · la medida de la última toma de ejemplo: el peso, con el cambio desde la anterior, como dato. */
export function medidaDeEjemplo(hoy: string): MedidaDeInicio {
  const toma = ultimaToma(evolucionDeEjemplo(hoy).data)!;
  return medidaDeInicio(medidaDestacada(toma)!, true);
}

/** «Tu historial» · tres sesiones realizadas de ejemplo, de la más nueva a la más vieja, como filas. */
export function filasDelHistorialDeEjemplo(hoy: string): readonly (FilaDelHistorial & { readonly id: string })[] {
  const estado = etiquetaDeCondicionRegistrada({ sessionCondition: 'COMPLETED' });
  const detalle = textoDelNivelDeDetalle('CON_DETALLE');
  return sesionesRegistradasDeEjemplo(hoy).map((s) => ({
    id: s.id,
    titulo: s.sesion,
    fecha: fechaCivil(s.fecha),
    estado,
    hecha: true,
    detalle,
    paraLeer: `${s.sesion}, ${diaYMes(s.fecha)}, ${estado.toLocaleLowerCase('es-AR')}. ${detalle}.`,
  }));
}
