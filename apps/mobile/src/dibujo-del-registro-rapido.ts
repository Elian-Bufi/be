/**
 * Lo que «Ya la hice» le entrega a quien la dibuja con otro aspecto (la versión nueva). Son solo tipos: la lectura, las
 * reglas, el borrador, el envío con su clave y el aviso de salir sin registrar siguen en `pantallas/registro-rapido.tsx`,
 * así que las dos versiones registran exactamente lo mismo.
 */
import type { Resultado } from '@be/domain';
import type { Ir } from './navegacion';
import type { Contexto, Respuestas } from './registro-rapido';
import type { ErroresDeFila } from './series-de-la-sesion';

export interface AccionesDelRegistroRapido {
  /** Otras respuestas: el aviso de antes se va. */
  readonly cambiar: (nuevas: Respuestas) => void;
  readonly registrar: () => void;
  /** Abre las series de un ejercicio, para decir qué fue distinto. */
  readonly abrirCambio: (prescriptionId: string) => void;
  /** «Listo»: revisa lo escrito en ese ejercicio. Con un error, sigue abierto y lo dice en su serie. */
  readonly listoElCambio: (prescriptionId: string) => void;
  /** Cierra sin revisar: lo escrito queda, y se revisa al registrar. */
  readonly cerrarElCambio: () => void;
  readonly dejarComoElPlan: (prescriptionId: string) => void;
  readonly verElRegistro: () => void;
  readonly irAEntrenamiento: () => void;
}

export interface RegistroRapidoAbierto {
  readonly tipo: 'abierto';
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
  /** «Día 2 · Espalda y bíceps». */
  readonly etiqueta: string;
  readonly ctx: Contexto;
  readonly respuestas: Respuestas;
  /** Los errores de cada serie, por `claveDeSerie`. */
  readonly errores: Readonly<Record<string, ErroresDeFila>>;
  readonly aviso: { readonly tipo: 'error' | 'info'; readonly texto: string } | null;
  readonly ocupado: boolean;
  /** El ejercicio con sus series abiertas. */
  readonly cambiando: string | null;
  /** Ya registrada: a dónde ir. */
  readonly listo: { readonly executionId: string } | null;
  /** DL-198: si, al registrarla, se pregunta el esfuerzo de la sesión. */
  readonly preguntaElEsfuerzo: boolean;
  /** La sesión ya estaba registrada: se ofrece verla. */
  readonly yaRegistrada: boolean;
  /** Ya tiene datos que esto no pisa: se ofrece continuarla en Entrenamiento. */
  readonly conDatos: boolean;
  readonly hacer: AccionesDelRegistroRapido;
}

export type RegistroRapidoParaDibujar =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'retirado' }
  | { readonly tipo: 'error'; readonly sinConexion: boolean; readonly reintentar: () => void }
  | RegistroRapidoAbierto;
