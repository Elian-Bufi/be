/**
 * La sesión en curso de WP-APP-VUELTA-DE-ROSCA (DL-166; AV-10 a AV-14 y AV-18), como lógica pura: el descanso que
 * arranca solo al tildar la serie, sus ajustes guardados en el teléfono, el aviso al llegar al recomendado, la fila fija
 * de acciones con «Empezar serie N», y la disposición con letra grande. La pantalla (`pantallas/entrenamiento.tsx`) y
 * la prueba `scripts/vuelta-de-rosca.test.mjs` usan estas funciones; los eventos los arma `corrida-de-entrenamiento.ts`.
 *
 * - **PV-7 y AVD-3:** con el ajuste automático (el de fábrica), tildar una serie la registra y empieza su descanso,
 *   ligado a esa serie, en la misma acción. Solo entre series del mismo ejercicio: tras la última serie de un ejercicio,
 *   y tras la última de la sesión, no arranca. En pausa no arranca (nada se mide en pausa, DL-124). Destildar la serie
 *   con su descanso corriendo lo termina (`REST_FINISHED`): un evento no se borra.
 * - **La barra** va de 0 al recomendado de esa serie (DL-122). Pasado el recomendado queda llena y el conteo sigue, sin
 *   cambiar de color y sin cortar nada: con «La inicio yo», llegar al recomendado no termina nada.
 * - **PV-10:** los ajustes quedan en el teléfono, como la apariencia. Si no se pueden leer, valen los de fábrica.
 * - **PV-9, AVD-5 y AVD-8:** vibrar al llegar al recomendado, también con el teléfono bloqueado, con un aviso local
 *   común (sin alarma exacta) que no nombra el ejercicio. El permiso se pide en contexto, en el primer descanso.
 * - **PV-11, PV-12 y AVD-4:** la fila fija tiene Pausar, la acción del momento y Siguiente ejercicio.
 *   «Empezar serie N», con un descanso corriendo, lo termina y arranca la serie en un toque (la acción compuesta de
 *   siempre, `cronometrar-serie`). DL-214 (críticas de la 0.33, E07): como un reproductor, ⏸ ▶ ✓ ⏭ y ⚑ al final, con
 *   el descanso que corre en una línea arriba de los botones.
 */
import { numero, type EstadoDeLaCorrida } from '@be/domain';
import type { AccionDeTiempo } from './corrida-de-entrenamiento';
import { disposicionDeLaBarra } from './disposicion-de-la-barra';
import type { Zona } from './navegacion';
import { TEXTOS_DEL_DESCANSO as T } from './textos-del-descanso';
import { TEXTOS_DEL_CALENTAMIENTO } from './textos-del-calentamiento';
import { AVISOS_SEGUN_DONDE } from './avisos-segun-donde';

// ─── Los ajustes del descanso, en el teléfono (AV-11; PV-10) ────────────────────────────────────

export interface AjustesDelDescanso {
  /** «Al guardar la serie» (automático) o «Lo inicio yo» (manual). */
  readonly inicio: 'automatico' | 'manual';
  /** Vibrar al llegar al recomendado. */
  readonly vibrar: boolean;
  /** También con el teléfono bloqueado, con un aviso local. */
  readonly tambienBloqueado: boolean;
}

/** Los de fábrica (PV-8 y PV-9): descanso automático, y vibrar encendido, también con el teléfono bloqueado. */
export const AJUSTES_DE_FABRICA: AjustesDelDescanso = { inicio: 'automatico', vibrar: true, tambienBloqueado: true };

export const CLAVE_DE_LOS_AJUSTES = 'be:ajustes-del-descanso';

/** Lo guardado, si tiene la forma de los ajustes; si no (otra versión, basura), los de fábrica. */
export function ajustesDe(texto: string | null): AjustesDelDescanso {
  if (!texto) return AJUSTES_DE_FABRICA;
  try {
    const a = JSON.parse(texto) as Partial<Record<keyof AjustesDelDescanso, unknown>>;
    return {
      inicio: a.inicio === 'manual' || a.inicio === 'automatico' ? a.inicio : AJUSTES_DE_FABRICA.inicio,
      vibrar: typeof a.vibrar === 'boolean' ? a.vibrar : AJUSTES_DE_FABRICA.vibrar,
      tambienBloqueado: typeof a.tambienBloqueado === 'boolean' ? a.tambienBloqueado : AJUSTES_DE_FABRICA.tambienBloqueado,
    };
  } catch {
    return AJUSTES_DE_FABRICA;
  }
}

export interface AlmacenDeTexto {
  getItem(clave: string): Promise<string | null>;
  setItem(clave: string, valor: string): Promise<void>;
}

export interface AjustesGuardados {
  /** Lee lo guardado. Si el teléfono no deja leer, quedan los de fábrica y nada se rompe. */
  leer(): Promise<AjustesDelDescanso>;
  /** Cambia los ajustes; `false` si no se pudieron guardar (siguen valiendo en esta sesión de la app). */
  cambiar(cambios: Partial<AjustesDelDescanso>): Promise<boolean>;
  actuales(): AjustesDelDescanso;
  suscribir(alCambiar: () => void): () => void;
}

export function crearAjustesDelDescanso(almacen: AlmacenDeTexto): AjustesGuardados {
  let actuales = AJUSTES_DE_FABRICA;
  const oyentes = new Set<() => void>();
  const fijar = (a: AjustesDelDescanso) => {
    actuales = a;
    for (const o of oyentes) o();
  };
  return {
    async leer() {
      try {
        fijar(ajustesDe(await almacen.getItem(CLAVE_DE_LOS_AJUSTES)));
      } catch {
        fijar(AJUSTES_DE_FABRICA);
      }
      return actuales;
    },
    async cambiar(cambios) {
      fijar({ ...actuales, ...cambios });
      try {
        await almacen.setItem(CLAVE_DE_LOS_AJUSTES, JSON.stringify(actuales));
        return true;
      } catch {
        return false;
      }
    },
    actuales: () => actuales,
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => {
        oyentes.delete(alCambiar);
      };
    },
  };
}

// ─── El descanso al tildar y al destildar (AV-10) ───────────────────────────────────────────────

export interface SerieTildada {
  readonly prescriptionId: string;
  readonly setIndex: number;
  /** Si es la última serie de su ejercicio (la planificada más alta, o la última fila): tras ella no hay descanso. */
  readonly ultimaDelEjercicio: boolean;
}

/**
 * La acción de tiempo que acompaña a tildar una serie, o `null` si no corresponde ninguna:
 * - sin corrida en vivo (otro día, sin empezar o cerrada), en pausa o con el ajuste manual, ninguna;
 * - tras la última serie del ejercicio (y por eso tras la última de la sesión), ninguna (AVD-3);
 * - si no, el descanso de esa serie. Si había algo midiéndose (la serie cronometrada o un descanso anterior), la misma
 *   acción lo cierra primero (`descanso-al-tildar` en `corrida-de-entrenamiento.ts`).
 */
export function accionAlTildar(estado: Pick<EstadoDeLaCorrida, 'runId' | 'cierre' | 'pausada'> | null, ajustes: AjustesDelDescanso, serie: SerieTildada): AccionDeTiempo | null {
  if (!estado || estado.runId === null || estado.cierre !== null || estado.pausada) return null;
  if (ajustes.inicio !== 'automatico' || serie.ultimaDelEjercicio) return null;
  return { tipo: 'descanso-al-tildar', prescriptionId: serie.prescriptionId, setIndex: serie.setIndex };
}

/** Destildar una serie con su descanso corriendo lo termina (AVD-3): no se borra, se cierra. Si no, ninguna. */
export function accionAlDestildar(estado: Pick<EstadoDeLaCorrida, 'medicionAbierta'> | null, serie: Pick<SerieTildada, 'prescriptionId' | 'setIndex'>): AccionDeTiempo | null {
  const abierta = estado?.medicionAbierta;
  return abierta?.kind === 'REST' && abierta.prescriptionId === serie.prescriptionId && abierta.setIndex === serie.setIndex ? { tipo: 'finalizar-descanso' } : null;
}

// ─── El bloque del descanso y su barra (AV-10) ──────────────────────────────────────────────────

/**
 * Cuánto de la barra está lleno: de 0 a 1, con el recomendado como 1. Pasado el recomendado, queda llena. Sin recomendado,
 * no hay barra (`null`): hay conteo sin barra.
 */
export function llenadoDeLaBarra(ms: number | null, recomendadoS: number | null): number | null {
  if (recomendadoS === null || recomendadoS <= 0) return null;
  return Math.min(1, Math.max(0, (ms ?? 0) / (recomendadoS * 1000)));
}

/** Si el descanso llegó al recomendado en este instante (para anunciarlo una sola vez y vibrar). */
export const llegoAlRecomendado = (msAntes: number | null, msAhora: number | null, recomendadoS: number | null): boolean =>
  recomendadoS !== null && msAhora !== null && msAhora >= recomendadoS * 1000 && (msAntes === null || msAntes < recomendadoS * 1000);

// ─── El aviso al llegar al recomendado y su permiso (AV-12) ─────────────────────────────────────

export type PermisoDeAvisos = 'dado' | 'sin-pedir' | 'negado';

/**
 * Cuándo tiene que haber un aviso local programado: con un descanso corriendo y sin pausa, con un recomendado que todavía
 * no llegó, con «Vibrar» y «También con el teléfono bloqueado» encendidos, y con el permiso dado. Devuelve en cuántos
 * segundos, o `null` (no hay que programar nada, y si había uno, se cancela).
 */
export function planDelAviso(d: { readonly descansoCorriendo: boolean; readonly pausada: boolean; readonly recomendadoS: number | null; readonly transcurridoMs: number; readonly ajustes: AjustesDelDescanso; readonly permiso: PermisoDeAvisos }): { readonly enSegundos: number } | null {
  if (!d.descansoCorriendo || d.pausada || d.recomendadoS === null) return null;
  if (!d.ajustes.vibrar || !d.ajustes.tambienBloqueado || d.permiso !== 'dado') return null;
  const falta = d.recomendadoS * 1000 - d.transcurridoMs;
  return falta > 0 ? { enSegundos: Math.max(1, Math.round(falta / 1000)) } : null;
}

/**
 * Qué hacer con el permiso de avisos (AVD-8): se pide al empezar el primer descanso, en el bloque, con la frase de para
 * qué y «Permitir avisos»; recién al tocarlo aparece el diálogo de Android. Si la persona lo cierra sin elegir, no se
 * vuelve a preguntar en esa sesión. Negado, una línea dice que vibra solo con la app abierta. Nunca al abrir la app.
 */
export function pedidoDelPermiso(d: { readonly ajustes: AjustesDelDescanso; readonly permiso: PermisoDeAvisos; readonly descansoCorriendo: boolean; readonly cerradoEnEstaSesion: boolean }): 'nada' | 'explicar' | 'solo-con-la-app-abierta' {
  // Donde los avisos no llegan (la app web) no hay permiso que pedir: cuándo vibra lo dice la hoja de los ajustes.
  if (!AVISOS_SEGUN_DONDE.llegan || !d.ajustes.vibrar || !d.ajustes.tambienBloqueado) return 'nada';
  if (d.permiso === 'negado') return 'solo-con-la-app-abierta';
  if (d.permiso === 'sin-pedir' && d.descansoCorriendo && !d.cerradoEnEstaSesion) return 'explicar';
  return 'nada';
}

/** El aviso con el teléfono bloqueado: no nombra el ejercicio ni muestra ningún dato (PV-9). */
export const CONTENIDO_DEL_AVISO = { title: T.avisoDelDescanso, body: '', data: { tipo: 'descanso-de-be' } } as const;

/** Si un aviso que llegó es el del descanso (con la app abierta, no se muestra: vibra la app). */
export const esElAvisoDelDescanso = (datos: unknown): boolean => typeof datos === 'object' && datos !== null && (datos as { tipo?: unknown }).tipo === 'descanso-de-be';

// ─── La fila fija de acciones (AV-13, AV-14; AVD-4) ─────────────────────────────────────────────

/** Una acción del medio sobre una serie: empezarla (▶), terminarla (✓) o registrarla (✓) si «Terminar» no pudo. */
export type AccionDeSerie = { readonly tipo: 'empezar-serie' | 'terminar-serie' | 'registrar-serie'; readonly setIndex: number; readonly texto: string };

/**
 * DL-214 (crítica E07 de la 0.33): el centro de la barra, como un reproductor. ▶ empieza la serie y ✓ la termina; en
 * pausa, ▶ Reanudar; con el ejercicio completo, ⏭ Siguiente ejercicio; con todo registrado, ⚑ Finalizar entrenamiento.
 */
export type AccionDelMedio =
  | AccionDeSerie
  | { readonly tipo: 'reanudar'; readonly texto: string; readonly paraLeer: string }
  | { readonly tipo: 'siguiente-ejercicio'; readonly texto: string; readonly paraLeer: string }
  | { readonly tipo: 'finalizar'; readonly texto: string };

export interface FilaDeAcciones {
  /** ⏸ Pausar; `null` en pausa (solo se puede reanudar). */
  readonly izquierda: { readonly tipo: 'pausar'; readonly texto: string; readonly paraLeer: string } | null;
  readonly medio: AccionDelMedio | null;
  /** ⏭ Siguiente (al próximo ejercicio con series sin registrar); `null` si el centro ya lo ofrece, en pausa o sin otro. */
  readonly derecha: { readonly texto: string; readonly paraLeer: string; readonly habilitado: boolean } | null;
  /** La línea del descanso que corre, arriba de los botones; `null` sin descanso. `llenado`, de 0 a 1 (o sin barra). */
  readonly descanso: { readonly texto: string; readonly paraLeer: string; readonly llenado: number | null } | null;
  /** En pausa: «En pausa: no se mide el tiempo.», arriba de los botones. */
  readonly pausa: string | null;
  /** Lo que falta para registrar la serie de «Registrar serie N», a la vista junto al botón, o `null`. */
  readonly nota: string | null;
}

/** «4 minutos», «1 minuto» o «menos de un minuto»: lo que dice TalkBack de un descanso, por minuto y no por segundo. */
function minutosParaLeer(ms: number): string {
  const minutos = Math.floor(ms / 60_000);
  if (minutos === 0) return 'menos de un minuto';
  return `${numero(minutos, 0)} ${minutos === 1 ? 'minuto' : 'minutos'}`;
}

/** «0:42» o «12:05»: el descanso que corre, como se ve en la barra. */
function relojCorto(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * DL-214 (E07): adónde lleva «Siguiente». Al próximo ejercicio con series sin registrar, en el orden de la rutina y dando
 * la vuelta; si no queda ninguno, al siguiente en orden (sin dar la vuelta). Sin otro ejercicio, `null`.
 */
export function siguienteEjercicioDeLaRutina(ejercicios: readonly { readonly prescriptionId: string; readonly quedaPorRegistrar: boolean }[], actual: string): string | null {
  const i = ejercicios.findIndex((e) => e.prescriptionId === actual);
  if (i < 0 || ejercicios.length < 2) return null;
  for (let paso = 1; paso < ejercicios.length; paso++) {
    const otro = ejercicios[(i + paso) % ejercicios.length]!;
    if (otro.quedaPorRegistrar) return otro.prescriptionId;
  }
  return ejercicios[i + 1]?.prescriptionId ?? null;
}

/**
 * La barra del momento, según la corrida (AVD-4; DL-214, E07):
 * - con un descanso corriendo, o sin nada abierto: ▶ «Empezar serie N» (la primera sin registrar del ejercicio); con un
 *   descanso, la acción compuesta de siempre lo cierra en el mismo instante;
 * - con una serie cronometrada abierta del ejercicio: ✓ «Terminar serie N» (tildarla);
 * - si «Terminar serie N» no pudo registrarla porque falta un dato (AV2-30): ✓ «Registrar serie N», con lo que falta;
 * - sin serie que empezar en el ejercicio: ⏭ «Siguiente ejercicio» si queda algo en otro, o ⚑ «Finalizar entrenamiento» si
 *   no queda nada por registrar en ningún ejercicio;
 * - en pausa: solo ▶ «Reanudar», en el centro; los costados no se dibujan.
 * «Finalizar entrenamiento» está siempre en el menú «⋯» y en «Ver rutina»: el centro lo ofrece solo al final, para que no
 * compita con la serie.
 */
export function filaDeAcciones(d: {
  readonly pausada: boolean;
  readonly abierta: EstadoDeLaCorrida['medicionAbierta'];
  readonly prescriptionId: string;
  readonly siguienteSinRegistrar: number | null;
  /** El ejercicio al que lleva «Siguiente» (`siguienteEjercicioDeLaRutina`), con su nombre; `null` sin otro. */
  readonly siguiente: { readonly prescriptionId: string; readonly nombre: string } | null;
  /** Si queda alguna serie sin registrar en algún ejercicio de la sesión (este incluido). */
  readonly quedaPorRegistrar: boolean;
  /** La serie que «Terminar» no pudo registrar, con lo que falta; sigue sin registrar. */
  readonly porRegistrar?: { readonly setIndex: number; readonly nota: string } | null;
  /** DL-178: el número efectivo de una serie (`null` si es de calentamiento). Sin esto, el `setIndex`. */
  readonly numeroDe?: (setIndex: number) => number | null;
  /** El descanso que corre: lo transcurrido, el recomendado y el número de la serie que lo originó (`null`: calentamiento). */
  readonly descanso?: { readonly ms: number; readonly recomendadoS: number | null; readonly numero: number | null } | null;
}): FilaDeAcciones {
  if (d.pausada) return { izquierda: null, medio: { tipo: 'reanudar', texto: T.reanudar, paraLeer: T.reanudarLaSesion }, derecha: null, descanso: null, pausa: T.enPausaNoSeMideElTiempo, nota: null };
  const numeroDe = d.numeroDe ?? ((i: number) => i);
  const texto = (setIndex: number, deLaSerie: (n: number) => string, delCalentamiento: string): string => {
    const n = numeroDe(setIndex);
    return n === null ? delCalentamiento : deLaSerie(n);
  };
  let medio: AccionDelMedio;
  if (d.abierta?.kind === 'SET' && d.abierta.prescriptionId === d.prescriptionId)
    medio = { tipo: 'terminar-serie', setIndex: d.abierta.setIndex, texto: texto(d.abierta.setIndex, T.terminarSerie, TEXTOS_DEL_CALENTAMIENTO.terminar) };
  else if (d.porRegistrar) medio = { tipo: 'registrar-serie', setIndex: d.porRegistrar.setIndex, texto: texto(d.porRegistrar.setIndex, T.registrarSerie, TEXTOS_DEL_CALENTAMIENTO.registrar) };
  else if (d.siguienteSinRegistrar !== null) medio = { tipo: 'empezar-serie', setIndex: d.siguienteSinRegistrar, texto: texto(d.siguienteSinRegistrar, T.empezarSerie, TEXTOS_DEL_CALENTAMIENTO.empezar) };
  else if (d.quedaPorRegistrar && d.siguiente) medio = { tipo: 'siguiente-ejercicio', texto: T.siguienteEjercicio, paraLeer: T.siguienteEjercicioDe(d.siguiente.nombre) };
  else medio = { tipo: 'finalizar', texto: T.finalizarEntrenamiento };
  const ocupaElCentro = medio.tipo === 'siguiente-ejercicio' || medio.tipo === 'finalizar';
  const rec = d.descanso?.recomendadoS ?? null;
  return {
    izquierda: { tipo: 'pausar', texto: T.pausar, paraLeer: T.pausarLaSesion },
    medio,
    derecha: d.siguiente && !ocupaElCentro ? { texto: T.siguiente, paraLeer: T.siguienteEjercicioDe(d.siguiente.nombre), habilitado: true } : null,
    descanso: d.descanso
      ? {
          texto: T.descansoEnLaFila(relojCorto(d.descanso.ms), rec === null ? null : relojCorto(rec * 1000)),
          paraLeer: T.descansoEnLaFilaParaLeer(d.descanso.numero, minutosParaLeer(d.descanso.ms), rec === null ? null : minutosParaLeer(rec * 1000)),
          // Al segundo entero, como el texto. Con los milisegundos, cada dibujo de la sesión daba otro llenado, la fila
          // publicada cambiaba, App.tsx volvía a dibujar la sesión y así sin fin: «Maximum update depth exceeded» al tildar
          // una serie con descanso (0.38.0-candidata.1). Con el segundo entero, los dibujos dentro de un mismo segundo
          // publican la misma fila y el almacén los descarta.
          llenado: llenadoDeLaBarra(Math.floor(d.descanso.ms / 1000) * 1000, rec),
        }
      : null,
    pausa: null,
    nota: medio.tipo === 'registrar-serie' && d.porRegistrar ? d.porRegistrar.nota : null,
  };
}

/** Lo que hace el toque en la acción del medio, según la fila de esa serie. */
export type ToqueDelMedio = { readonly tipo: 'cronometrar'; readonly setIndex: number } | { readonly tipo: 'tildar'; readonly setIndex: number } | { readonly tipo: 'parar-el-reloj'; readonly setIndex: number };

/**
 * El toque en la acción del medio de la fila fija (AV2-30, el hallazgo de Dirección en la 0.25):
 * - «Empezar serie N» arranca el reloj de esa serie (con un descanso corriendo, la acción compuesta lo cierra antes);
 * - «Terminar serie N», con la serie sin registrar, es **tildarla**: se registra con lo escrito y, en lo vacío, lo
 *   planificado; su reloj se cierra y, con el ajuste automático, empieza el descanso en la misma acción, y el foco pasa a
 *   la serie siguiente. Es lo que hacen Strong y Hevy con el tilde de la serie;
 * - con la serie ya registrada (se cronometró de nuevo una fila tildada), solo para el reloj: tildar la destildaría;
 * - «Registrar serie N» es tildarla, sin reloj abierto. La pantalla la ofrece solo mientras esa serie sigue sin registrar.
 * Desde la 0.23 (DL-166, AV-13), «Terminar serie N» solo paraba el reloj: la serie quedaba sin registrar, la fila volvía
 * a «Empezar serie N» y el conteo, a cero.
 */
export function queHaceElMedio(medio: AccionDeSerie, filas: readonly { readonly setIndex: number; readonly estado: string }[]): ToqueDelMedio {
  if (medio.tipo === 'empezar-serie') return { tipo: 'cronometrar', setIndex: medio.setIndex };
  const fila = filas.find((f) => f.setIndex === medio.setIndex);
  if (medio.tipo === 'registrar-serie') return fila?.estado === 'sin-registrar' ? { tipo: 'tildar', setIndex: medio.setIndex } : { tipo: 'cronometrar', setIndex: medio.setIndex };
  return fila?.estado === 'sin-registrar' ? { tipo: 'tildar', setIndex: medio.setIndex } : { tipo: 'parar-el-reloj', setIndex: medio.setIndex };
}

/** La acción de tiempo de «Empezar serie N»: la de siempre, que con un descanso corriendo lo termina en el mismo instante. */
export const accionDeEmpezarSerie = (prescriptionId: string, setIndex: number): AccionDeTiempo => ({ tipo: 'cronometrar-serie', prescriptionId, setIndex });

// ─── Con letra grande (AV-18; PV-13, a ratificar) ───────────────────────────────────────────────

/**
 * La sesión con letra grande (PV-13, elegida por el continuador y a ratificar): la fila de acciones sigue en una fila, y
 * la navegación pasa a dos filas debajo cuando no entra en una, las dos fijas. Nada se esconde: la alternativa (esconder
 * la navegación con letra ×1,3 o más) sería una excepción a PV-11, y la decide Dirección.
 */
export function disposicionDeLaSesion(anchoDePantalla: number, escalaDeLetra: number, zonas: readonly Zona[]): { readonly filasDeAcciones: 1; readonly filasDeNavegacion: number; readonly navegacionVisible: true } {
  return { filasDeAcciones: 1, filasDeNavegacion: disposicionDeLaBarra({ anchoDePantalla, escalaDeLetra, zonas }).filas.length, navegacionVisible: true };
}
