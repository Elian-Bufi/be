/**
 * Lo que la corrección de una sesión registrada le entrega a quien la dibuja con otro aspecto (la versión nueva). Son solo
 * tipos: las lecturas, las reglas (`correccion-de-la-sesion.ts`), el control de que nadie la haya corregido mientras tanto y
 * el envío siguen en `pantallas/correccion-de-entrenamiento.tsx`.
 */
import type { EjecucionDeEntrenamiento, PrescripcionConObjetivos, Resultado } from '@be/domain';
import type { AccionDeCorreccion, EstadoDeCorreccion } from './correccion-de-la-sesion';
import type { ErroresDeFila } from './series-de-la-sesion';

export interface CorreccionAbierta {
  readonly tipo: 'abierta';
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly x: EjecucionDeEntrenamiento;
  readonly prescripciones: readonly PrescripcionConObjetivos[];
  /** Si se pudo leer el plan de cada serie. */
  readonly conPlan: boolean;
  readonly estado: EstadoDeCorreccion;
  /** Lo que cambia frente a lo que rige, en frases. */
  readonly cambios: readonly string[];
  /** Los errores de cada serie, por `claveDeFila`. */
  readonly errores: ReadonlyMap<string, ErroresDeFila>;
  readonly fallo: string | null;
  readonly enviando: boolean;
  /** Lo que rige cambió mientras se corregía: hay que ver la versión nueva antes de seguir. */
  readonly conflicto: boolean;
  readonly hacer: (a: AccionDeCorreccion) => void;
  /** Tildar una serie que no se puede sumar tal cual: el error va en su fila. */
  readonly noSePudoTildar: (prescriptionId: string, setIndex: number, errores: ErroresDeFila) => void;
  readonly registrar: () => void;
  readonly releer: () => void;
}

export type CorreccionParaDibujar =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'retirada' }
  | { readonly tipo: 'error'; readonly sinConexion: boolean; readonly reintentar: () => void }
  | CorreccionAbierta;
