/**
 * Aplicar una revisión registrada (API-NUT-20 y API-TRN-24; UC-I06): lo que comparten la lista de Revisiones de cada
 * área y el cajón «De a una» (WP-TABLERO-ALTA-GAMA TB-15; DL-163 D-6). Es la misma operación con los mismos textos en
 * los dos lugares: aplicar desde el cajón es aplicar.
 * - **El botón dice lo que hace** (crítica de Elián del 2026-12-10): con «Ajustar», «Preparar el plan ajustado», que crea
 *   el borrador y lo abre; con cada resultado, su verbo. Debajo, una línea con lo que pasa y que el plan vigente no cambia
 *   hasta activar (`queHaceElBoton`).
 * - **Si no se puede, la causa concreta con su salida** (`porQueNoSeAplica`): la API dice cuál en `details.reason`. Con un
 *   borrador del plan ya abierto, «Abrir el borrador» o «Usar ese borrador para el ajuste» (lo aplica sobre él).
 * - **Después,** lo que hizo la aplicación, con las palabras de cada área.
 * - La clave de idempotencia es la del intento (`useClaveDeIntento`): un reintento de un resultado incierto no aplica dos
 *   veces.
 */
import { COPY_ENTRENAMIENTO, COPY_NUTRICION, EFECTO_VISIBLE_DE_RESULTADO, EFECTO_VISIBLE_DE_RESULTADO_DE_ENTRENAMIENTO, ETIQUETA_DE_RESULTADO, type Resultado } from '@be/domain';

export type AreaQueSeRevisa = 'nutrition' | 'training';
export type ResultadoDeRevision = keyof typeof ETIQUETA_DE_RESULTADO;

const NOMBRE_DEL_AREA: Readonly<Record<AreaQueSeRevisa, string>> = { nutrition: 'Nutrición', training: 'Entrenamiento' };

/** El verbo de cada área, el mismo que en su lista de Revisiones (lo usa el cajón cuando no sabe el resultado). */
export const VERBO_DE_APLICAR: Readonly<Record<AreaQueSeRevisa, string>> = { nutrition: COPY_NUTRICION.aplicarContinuidad, training: COPY_ENTRENAMIENTO.aplicarProximaAccion };

/** Qué pasa al aplicar cada resultado, con las palabras de cada área. */
export const efectoDelResultado = (area: AreaQueSeRevisa, resultado: ResultadoDeRevision): string =>
  (area === 'nutrition' ? EFECTO_VISIBLE_DE_RESULTADO : EFECTO_VISIBLE_DE_RESULTADO_DE_ENTRENAMIENTO)[resultado];

/** Los resultados que preparan un borrador del plan: al aplicarlos, se abre. */
export const PREPARAN_UN_BORRADOR: ReadonlySet<ResultadoDeRevision> = new Set(['ADJUST', 'REPLACE']);

/**
 * El botón, con el verbo de lo que hace (crítica de Elián del 2026-12-10: «Aplicar próxima acción» no decía nada), y la
 * línea de debajo: qué pasa y que el plan vigente no cambia hasta activar.
 */
export function queHaceElBoton(resultado: ResultadoDeRevision): { readonly boton: string; readonly linea: string } {
  switch (resultado) {
    case 'ADJUST':
      return { boton: 'Preparar el plan ajustado', linea: 'Crea un borrador con el plan vigente, para que lo ajustes, y lo abre. El plan vigente no cambia hasta que actives el borrador.' };
    case 'REPLACE':
      return { boton: 'Preparar el plan que lo reemplaza', linea: 'Crea un borrador para el plan nuevo y lo abre. El plan vigente no cambia hasta que actives el borrador; después queda en el historial.' };
    case 'RESCHEDULE_REVIEW':
      return { boton: 'Reprogramar la revisión', linea: 'Deja acordada la fecha nueva de la próxima revisión. El plan no cambia.' };
    case 'FINALIZE':
      return { boton: 'Cerrar el seguimiento', linea: 'Cierra el seguimiento de esta área. La historia se conserva; no es eliminar el plan.' };
    case 'CHANGE_OBJECTIVE':
      return { boton: 'Emitir el objetivo nuevo', linea: 'Emite la versión nueva del objetivo que acordaste. El plan no cambia: se ajusta aparte.' };
    case 'MAINTAIN':
      return { boton: 'Confirmar que sigue el plan', linea: 'El plan sigue como está, y queda acordada la próxima revisión.' };
  }
}

/**
 * La fecha que deja la aplicación, dicha como el efecto de la fecha de «¿Cuándo la revisás?». Sin fecha, no se acuerda
 * una nueva y la que estaba no cambia (lo que hace BE hoy, TA-41). «Finalizar» cierra: no hay próxima.
 */
export function efectoDeLaFecha(resultado: ResultadoDeRevision, fecha: string | null | undefined, enPalabras: (f: string) => string): string | null {
  if (resultado === 'FINALIZE') return null;
  return fecha ? `La próxima revisión queda para el ${enPalabras(fecha.slice(0, 10))}.` : 'No se acuerda una fecha nueva: la revisión que ya estaba acordada no cambia.';
}

interface Aplicacion {
  readonly processStateAfter: 'ABIERTO' | 'CERRADO';
  readonly createdPlanId: string | null;
  readonly createdObjectiveVersionId: string | null;
}

/** Lo que hizo la aplicación, como lo dice la lista de Revisiones de cada área. */
export function textoDeLaAplicacion(area: AreaQueSeRevisa, a: Aplicacion): string {
  const hecho = area === 'nutrition' ? 'Continuidad aplicada' : 'Próxima acción aplicada';
  if (a.processStateAfter === 'CERRADO') return 'Seguimiento cerrado. La historia se conserva.';
  if (a.createdPlanId) return `${hecho}: se preparó una nueva versión del plan en borrador. La versión activa no cambió.`;
  if (a.createdObjectiveVersionId) return `${hecho}: se emitió una nueva versión del objetivo.`;
  return area === 'nutrition' ? COPY_NUTRICION.continuidadAplicada : 'Próxima acción aplicada.';
}

export const COPY_APLICAR = {
  noAplicableAhora: 'No se puede aplicar ahora: revisá si ya hay un borrador del plan o si el seguimiento cambió.',
  yaAplicada: 'Esta revisión ya se aplicó.',
  aplicando: 'Aplicando…',
  abrirElBorrador: 'Abrir el borrador',
  usarElBorrador: 'Usar ese borrador para el ajuste',
  irAlPlan: 'Ir al plan',
  actualizar: 'Actualizar',
} as const;

/** Por qué no se aplicó, con la salida que corresponde (los botones los dibuja quien la muestra). */
export interface NoSeAplica {
  readonly mensaje: string;
  /** Con un borrador del plan abierto: abrirlo. */
  readonly borrador: boolean;
  /** Y, si no es el de otra revisión, aplicar esta sobre él. */
  readonly usarElBorrador: boolean;
  /** Sin un plan activo: ir al plan. */
  readonly irAlPlan: boolean;
  /** Algo cambió: volver a leer. */
  readonly actualizar: boolean;
}

/**
 * La causa concreta de que una revisión no se pueda aplicar ahora, con su salida, o `null` si el rechazo no es uno de los
 * propios de aplicar (lo dice `mensajeDeFallo`, como cualquier escritura). `enPalabras`: la fecha del borrador, dicha.
 */
export function porQueNoSeAplica(r: Resultado<unknown>, area: AreaQueSeRevisa, enPalabras: (instante: string) => string): NoSeAplica | null {
  const nada = { borrador: false, usarElBorrador: false, irAlPlan: false, actualizar: false };
  if (r.ok || r.tipo !== 'API') return null;
  if (r.codigo === 'REVIEW_ALREADY_APPLIED') return { ...nada, mensaje: COPY_APLICAR.yaAplicada, actualizar: true };
  if (r.codigo !== 'CONTINUITY_ACTION_NOT_APPLICABLE') return null;
  const area_ = NOMBRE_DEL_AREA[area];
  switch (r.noAplicable?.reason) {
    case 'DRAFT_EXISTS': {
      const desde = r.noAplicable.draftSince ? ` (del ${enPalabras(r.noAplicable.draftSince)})` : '';
      if (r.noAplicable.adoptable === false) {
        return { ...nada, borrador: true, mensaje: `Ya hay un borrador del plan de ${area_}${desde}, el de otra revisión. Abrilo y activalo o descartalo; después vas a poder preparar el de esta.` };
      }
      return { ...nada, borrador: true, usarElBorrador: true, mensaje: `Ya hay un borrador del plan de ${area_}${desde}. Abrilo para ajustarlo ahí, o usalo como el plan ajustado de esta revisión.` };
    }
    case 'NO_ACTIVE_PLAN':
      return { ...nada, irAlPlan: true, mensaje: `No hay un plan de ${area_} activo sobre el que preparar el ajuste. Activá un plan y después volvé a esta revisión.` };
    case 'PROCESS_CLOSED':
      return { ...nada, mensaje: `El seguimiento de ${area_} está cerrado: esta revisión ya no se puede aplicar.` };
    case 'PROCESS_CHANGED':
      return { ...nada, actualizar: true, mensaje: `El seguimiento de ${area_} cambió mientras se aplicaba la revisión. Actualizá y volvé a intentar.` };
    default:
      return { ...nada, mensaje: COPY_APLICAR.noAplicableAhora };
  }
}

/** Compatibilidad: el texto de los conflictos propios de aplicar, o `null` (el cajón y las listas usan `porQueNoSeAplica`). */
export function falloPropioDeAplicar(r: Resultado<unknown>, area: AreaQueSeRevisa = 'training', enPalabras: (instante: string) => string = (i) => i.slice(0, 10)): string | null {
  return porQueNoSeAplica(r, area, enPalabras)?.mensaje ?? null;
}

/**
 * «Revisión pendiente desde…» sigue mientras la última revisión registrada no se aplicó: la fecha nueva se acuerda al
 * aplicarla (API-NUT-20 y API-TRN-24 fijan la próxima). Con una revisión registrada sin aplicar, se dice eso en lugar de
 * «pendiente», con lo que falta (crítica de Elián del 2026-12-10).
 */
export function avisoDeLaRevisionPendiente(
  pendiente: { readonly pending: boolean; readonly since: string | null },
  ultima: { readonly result: ResultadoDeRevision; readonly recordedAt: string; readonly application: unknown } | null,
  enPalabras: (instante: string) => string,
): { readonly tipo: 'pendiente' | 'sin-aplicar'; readonly texto: string } | null {
  if (!pendiente.pending) return null;
  if (ultima && !ultima.application) {
    return { tipo: 'sin-aplicar', texto: `Registraste la revisión del ${enPalabras(ultima.recordedAt)} («${ETIQUETA_DE_RESULTADO[ultima.result]}»), pero falta «${queHaceElBoton(ultima.result).boton}». Hasta entonces la revisión sigue pendiente, y la fecha de la próxima se acuerda al hacerlo.` };
  }
  return pendiente.since ? { tipo: 'pendiente', texto: `Revisión pendiente desde el ${enPalabras(`${pendiente.since}T12:00:00Z`)}.` } : null;
}
