/**
 * Lo que la sesión de entrenamiento le entrega a quien la dibuja (Dirección, 2026-12-24: la versión nueva de la app convive
 * con la de siempre). La lógica es una sola y sigue en `PantallaDeSesion` (`pantallas/entrenamiento.tsx`): el almacén del
 * teléfono, el envío, los tiempos, las reglas para registrar y el cierre. La versión nueva le pasa sus piezas en `dibujo`;
 * sin `dibujo`, la pantalla se ve como siempre.
 *
 * Este archivo solo tiene tipos: no conoce a la versión nueva y no cambia nada de lo que se guarda.
 */
import type { EjecucionDeEntrenamiento, EjercicioEncontrado, NotacionDelEsfuerzo, PrescripcionConObjetivos, Resultado, SesionConObjetivos } from '@be/domain';
import type { ComponentType, ReactNode } from 'react';
import type { EstadoDelGuardado, EstadoDeSincronizacion, ProblemaDeSincronizacion } from './almacen-de-entrenamiento';
import type { CondicionDeLaSesion, RenglonDeTiempos } from './cierre-de-la-sesion';
import type { CronometroDelCardio } from './cronometro-del-cardio';
import type { AjustesDelDescanso, PermisoDeAvisos } from './descanso-automatico';
import type { EstadoDelDialogoDeRepeticiones } from './dialogo-de-repeticiones';
import type { ErroresDeFila, FilaDeLaTabla, FilaEscrita, FilaEscritaGuardada, ResumenDelEjercicio, SerieLocal } from './series-de-la-sesion';
import type { EjercicioNombrado, SustitucionDelEjercicio } from './sustitucion-de-ejercicio';

type Unidad = 'kg' | 'lb';

/** La hoja abierta sobre la sesión. */
export type HojaDeLaSesion = null | { readonly tipo: 'rutina' } | { readonly tipo: 'tecnica' | 'sustituir'; readonly prescriptionId: string };

export interface AvisoDeLaSesion {
  readonly tipo: 'error' | 'info' | 'exito';
  readonly texto: string;
}

/** Dónde está lo registrado (el teléfono y el servicio) y lo que se puede hacer si algo falló. */
export interface EnvioDeLaSesion {
  readonly estado: EstadoDeSincronizacion;
  readonly guardado: EstadoDelGuardado;
  readonly problema: ProblemaDeSincronizacion | null;
  readonly conflictos: readonly (SerieLocal & { readonly nombre: string })[];
  /** Si ya hay algo registrado o pendiente: antes, no hay qué decir. */
  readonly seDice: boolean;
  /** Otra sesión en curso no deja empezar esta: el aviso que la resuelve, ya armado. */
  readonly otraEnCurso: ReactNode;
  readonly reintentar: () => void;
  readonly reintentarGuardado: () => void;
  readonly reintentarLectura: () => void;
  readonly actualizar: () => void;
  readonly usarLoDelServidor: () => void;
  readonly descartarSerie: (s: SerieLocal) => void;
}

/** Una medición que quedó abierta y hay que resolver: la app no la cierra sola. */
export interface MedicionPorResolver {
  readonly que: 'REST' | 'SET';
  /** Cuánto hace que corre, si se sabe. */
  readonly ms: number | null;
  readonly titulo: string;
  readonly descripcion: string;
  readonly terminoAhora: () => void;
  readonly incompleta: () => void;
}

export interface DescansoALaVista {
  /** De qué ejercicio y de qué serie es. */
  readonly prescriptionId: string;
  readonly setIndex: number;
  readonly ms: number | null;
  /** El recomendado, en segundos, con lo que la persona le sumó o le sacó; `null` si el plan no lo dice. */
  readonly recomendado: number | null;
}

export interface SesionParaDibujar {
  readonly token: string;
  readonly draftId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly modo: 'en-vivo' | 'otro-dia';
  readonly fecha: string;
  readonly hoy: string;
  readonly ocupado: boolean;
  readonly sesion: SesionConObjetivos;
  /** «Semana 3 de 6», o `null`. */
  readonly semana: string | null;
  readonly prescripcion: PrescripcionConObjetivos;
  readonly filas: readonly FilaDeLaTabla[];
  readonly filaActiva: FilaDeLaTabla | null;
  readonly filasDe: (p: PrescripcionConObjetivos) => readonly FilaDeLaTabla[];
  /** Lo escrito en cada serie del ejercicio; en una registrada que se corrige, lo corregido. */
  readonly escritas: ReadonlyMap<number, FilaEscritaGuardada>;
  /** La serie registrada que está enfocada: se corrige sin deshacerla. */
  readonly correccion: { readonly setIndex: number; readonly cambiada: boolean; readonly fila: FilaEscritaGuardada } | null;
  readonly unidad: Unidad;
  readonly notacion: NotacionDelEsfuerzo;
  readonly pideElEsfuerzo: boolean;
  readonly resumen: readonly ResumenDelEjercicio[];
  /** Los ejercicios con series sin registrar y el que sigue (dando la vuelta), o `null` si no queda ninguno. */
  readonly quedaEn: readonly { readonly prescriptionId: string; readonly quedaPorRegistrar: boolean }[];
  readonly siguiente: PrescripcionConObjetivos | null;
  /** Lo registrado en los últimos 90 días; `null` mientras no se leyó. */
  readonly historia: readonly EjecucionDeEntrenamiento[] | null;
  readonly sustitucion: SustitucionDelEjercicio;
  readonly sustitucionDe: (p: PrescripcionConObjetivos) => SustitucionDelEjercicio;
  readonly sePuedeSustituir: boolean;
  readonly falloDeSustitucion: string | null;
  readonly errores: { readonly setIndex: number; readonly errores: ErroresDeFila } | null;
  readonly aviso: AvisoDeLaSesion | null;
  // ─── El tiempo ───
  /** Con el cronómetro de la sesión andando o en pausa. */
  readonly enVivo: boolean;
  /** Es la sesión de hoy y todavía no se tocó «Iniciar entrenamiento». */
  readonly sinIniciar: boolean;
  readonly pausada: boolean;
  readonly sesionMs: number | null;
  /** Si quedó abierta de otro día, desde cuándo («desde el martes…»). */
  readonly abiertaDesde: string | null;
  readonly ejercicioMs: number | null;
  /** El reloj de una serie de este ejercicio. */
  readonly reloj: { readonly disponible: boolean; readonly enCurso: { readonly setIndex: number; readonly texto: string; readonly minutos: string; readonly ms: number | null } | null };
  readonly descanso: DescansoALaVista | null;
  /** Con «Lo inicio yo»: el descanso que se puede empezar ahora. */
  readonly descansoPorEmpezar: { readonly setIndex: number; readonly recomendado: number | null } | null;
  readonly ajustes: AjustesDelDescanso;
  readonly permiso: PermisoDeAvisos;
  readonly avisoDelPermiso: 'nada' | 'explicar' | 'solo-con-la-app-abierta';
  readonly pantallaEncendida: boolean;
  readonly cardio: {
    readonly indicado: string;
    readonly setIndex: number;
    readonly cronometro: CronometroDelCardio | null;
    readonly registrado: { readonly segundos: number | null } | null;
    readonly aviso: string | null;
  } | null;
  /** «¿Cuántas hiciste?», o el aviso de una sola vez después de «No preguntar más». */
  readonly rango: EstadoDelDialogoDeRepeticiones | null;
  // ─── Lo que hay que saber o resolver ───
  readonly sinPlanPorSerie: boolean;
  readonly leyendo: boolean;
  readonly seRegistraPorEjercicio: boolean;
  readonly medicion: MedicionPorResolver | null;
  readonly explicacionDeLosTiempos: boolean;
  readonly envio: EnvioDeLaSesion;
  readonly sePuedeAgregar: boolean;
  readonly hoja: HojaDeLaSesion;
  readonly hojaDelDescanso: boolean;
  readonly hacer: AccionesDeLaSesion;
}

export interface AccionesDeLaSesion {
  readonly releer: () => void;
  readonly iniciar: () => void;
  readonly pausar: () => void;
  readonly reanudar: () => void;
  readonly terminar: () => void;
  readonly pasarA: (prescriptionId: string) => void;
  readonly enfocar: (setIndex: number) => void;
  readonly escribir: (setIndex: number, campo: keyof FilaEscrita, texto: string) => void;
  /** Registra una serie sin registrar, o deshace el registro de una registrada. */
  readonly tildar: (f: FilaDeLaTabla) => void;
  /** `false` si lo corregido no es válido: el error queda en `errores`. */
  readonly guardarCorreccion: () => boolean;
  readonly olvidarCorreccion: () => void;
  readonly cambiarUnidad: (u: Unidad) => void;
  readonly agregarSerie: () => void;
  readonly relojDeLaSerie: (setIndex: number) => void;
  readonly empezarDescanso: () => void;
  readonly terminarDescanso: () => void;
  readonly correrDescanso: (segundos: number) => void;
  readonly cambiarAjustes: (cambios: Partial<AjustesDelDescanso>) => void;
  readonly cambiarPantallaEncendida: (prendida: boolean) => void;
  readonly permitirAvisos: () => void;
  readonly ahoraNoALosAvisos: () => void;
  readonly cardio: (accion: 'empezar' | 'pausa' | 'seguir') => void;
  readonly terminarCardio: () => void;
  /** Devuelve el error del campo, o `null` si se registró. */
  readonly escribirCardio: (texto: string) => string | null;
  readonly deshacerCardio: () => void;
  readonly responderRango: (repeticiones: number) => void;
  readonly escribirRango: (texto: string) => string | null;
  readonly cancelarRango: () => void;
  readonly noPreguntarMas: () => void;
  readonly entendidoElRango: () => void;
  readonly buscarEjercicios: (texto: string, zona?: string | null) => Promise<Resultado<{ readonly data: readonly EjercicioEncontrado[] }>>;
  readonly sustituir: (p: PrescripcionConObjetivos, elegido: EjercicioNombrado) => void;
  readonly registrarPorSerie: () => void;
  readonly entendidosLosTiempos: () => void;
  readonly abrir: (h: HojaDeLaSesion) => void;
  readonly abrirAjustes: (abierta: boolean) => void;
}

/** «Antes de finalizar»: cómo resultó, lo que falta y el resumen. */
export interface CierreParaDibujar {
  readonly sesion: SesionConObjetivos;
  readonly semana: string | null;
  readonly fecha: string;
  readonly ocupado: boolean;
  readonly aviso: AvisoDeLaSesion | null;
  readonly medicion: MedicionPorResolver | null;
  /** Lo escrito sin registrar, por ejercicio: se registra o se descarta, nunca se pierde en silencio. */
  readonly escritas: readonly { readonly prescriptionId: string; readonly nombre: string; readonly series: readonly number[]; readonly conCalentamiento: boolean }[];
  readonly resultado: string;
  readonly abierta: string | null;
  readonly condicion: CondicionDeLaSesion | null;
  /** «Realizada» viene elegida porque los datos lo dicen, y la persona todavía no la confirmó. */
  readonly sugerida: boolean;
  readonly motivo: string;
  readonly pideLaHora: boolean;
  readonly hora: string;
  readonly horaTomada: string | null;
  readonly envio: EnvioDeLaSesion;
  /** Por qué todavía no se puede finalizar, o `null`. */
  readonly motivoParaNo: string | null;
  readonly resumen: readonly ResumenDelEjercicio[];
  readonly tiempos: readonly RenglonDeTiempos[];
  readonly hacer: {
    readonly registrarEscritas: () => void;
    readonly descartarEscritas: () => void;
    readonly elegir: (c: 'COMPLETED' | 'COMPLETED_WITH_DEVIATION') => void;
    readonly escribirMotivo: (t: string) => void;
    readonly escribirHora: (t: string) => void;
    readonly finalizar: () => void;
    readonly volver: () => void;
    readonly noPude: () => void;
  };
}

/** La nota para el profesional, en la sesión ya registrada (`pantallas/nota-para-tu-profe.tsx` la guarda y la manda). */
export interface NotaParaDibujar {
  readonly enviadas: readonly { readonly id: string; readonly texto: string; readonly cuando: string }[];
  readonly lecturaFallo: boolean;
  readonly componiendo: boolean;
  readonly frases: readonly string[];
  readonly escrito: string;
  readonly quedan: number;
  readonly sePuedeMandar: boolean;
  readonly mandando: boolean;
  /** Si no se mandó: por qué, y si sirve reintentar. */
  readonly noSeMando: { readonly motivo: string; readonly reintentable: boolean } | null;
  readonly hacer: { readonly leer: () => void; readonly alternar: (frase: string) => void; readonly escribir: (texto: string) => void; readonly mandar: () => void; readonly contarOtra: () => void };
}

/** «¿Qué tan duro fue?», en la sesión recién registrada (`pantallas/esfuerzo-de-la-sesion.tsx` lo guarda). */
export interface EsfuerzoParaDibujar {
  readonly valor: number | null;
  readonly elegida: string | null;
  readonly minutos: string;
  readonly duracion: { readonly texto: string; readonly enlace: string; readonly enlaceParaLeer: string };
  readonly conCampo: boolean;
  readonly ayudaDeLosMinutos: string;
  readonly errorDeLosMinutos: string | null;
  readonly guardando: boolean;
  /** Ya respondido; `valor` es `null` si otro aparato lo había respondido antes. */
  readonly guardado: { readonly valor: number | null } | null;
  readonly noSeGuardo: { readonly motivo: string; readonly reintentable: boolean } | null;
  readonly hacer: { readonly elegir: (valor: number) => void; readonly escribirMinutos: (texto: string) => void; readonly mostrarCampo: () => void; readonly guardar: () => void; readonly saltear: () => void };
}

/** Mientras se lee, si no se pudo leer o si el acceso se retiró. */
export interface EsperaDeLaSesion {
  readonly tipo: 'leyendo' | 'error' | 'retirada';
  readonly reintentar: () => void;
}

export interface DibujoDeLaSesion {
  readonly Espera: ComponentType<EsperaDeLaSesion>;
  readonly Sesion: ComponentType<SesionParaDibujar>;
  readonly Cierre: ComponentType<CierreParaDibujar>;
}
