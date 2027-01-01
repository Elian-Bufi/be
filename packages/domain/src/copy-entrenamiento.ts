/**
 * Copy de entrenamiento para el website y el APK (B10-06; B10-10). Lo literal del 10 va tal cual; lo que el 10 no
 * escribe sigue su criterio: describir, no calificar, y no decir nunca lo que BE no hace (BE no calcula volumen,
 * marcas ni progresiones, no diagnostica y no puntúa).
 *
 * **Léxico** (DL-085, opción A): el del B10-10, por ser el más tardío y el transversal —`Planificado`, `Ejecutado`,
 * `Sustituido`, `Sin registro` (B10-10:457-461)—, en lugar del `Prescripto:` / `Realizado:` del B10-06:773-776.
 *
 * **La garantía central del dominio no se puede verificar con una lista negra.** «No realizada» es copy legítimo
 * cuando viene de un acto del asesorado y prohibido cuando se deriva de la ausencia (B10-06:794-796): la misma cadena,
 * las dos cosas. Por eso el texto de una sesión sale **solo** de `vistaDeOcurrencia`, que llega a la condición
 * únicamente a través de una ejecución registrada; y la prueba de pantallas verifica que ninguna pantalla escriba
 * «No realizada» por su cuenta ni lea la etiqueta de la condición sin pasar por acá (docs/paquetes/WP-06.md §9.2).
 * Lo mismo con `%`: es legítimo en `% RM` (B10-06:418-423) y prohibido como cumplimiento.
 */
import type { CondicionDeSesionApiSchema, EjecucionDeEntrenamiento, Ocurrencia, RegistroDeEjecucion } from './contratos-entrenamiento';
import type { z } from 'zod';

type CondicionApi = z.infer<typeof CondicionDeSesionApiSchema>;

/**
 * Lo que hoy rige de una ejecución: la corrección vigente, o el original si no hay (06:5253). Toda pantalla que muestra
 * la condición o las series de una ejecución en una lista la lee de acá: si no, una sesión corregida seguiría
 * mostrando lo que se corrigió (auditoría del cierre de WP-06).
 */
export function registroVigente(x: Pick<EjecucionDeEntrenamiento, 'original' | 'corrections' | 'effectiveView'>): RegistroDeEjecucion {
  const vista = x.effectiveView;
  if (vista.kind !== 'CORRECTED') return x.original;
  return x.corrections.find((c) => c.correctionId === vista.correctionId)?.correction ?? x.original;
}

/** REG-06-131 con las palabras del B10-06:786-792. Solo se muestran para una sesión **registrada** así. */
const ETIQUETA_DE_CONDICION: Readonly<Record<CondicionApi, string>> = {
  COMPLETED: 'Realizada',
  COMPLETED_WITH_DEVIATION: 'Realizada con desvío',
  NOT_COMPLETED: 'No realizada',
};

/**
 * La etiqueta de una condición **registrada**. Recibe la ejecución, no la condición suelta: así no hay manera de
 * pedir «No realizada» para una sesión que nadie registró.
 */
export function etiquetaDeCondicionRegistrada(ejecucion: { readonly sessionCondition: CondicionApi }): string {
  return ETIQUETA_DE_CONDICION[ejecucion.sessionCondition];
}

export const ETIQUETA_DE_CRITERIO: Readonly<Record<'PERCENT_RM' | 'RIR', string>> = { PERCENT_RM: '% RM', RIR: 'RIR' };

/** «1 serie», «3 series». Lo usan el website y la APK: la concordancia no se resuelve en cada pantalla. */
export const cantidadDeSeries = (n: number): string => `${n} ${n === 1 ? 'serie' : 'series'}`;
export const ETIQUETA_DE_GRANULARIDAD: Readonly<Record<'SET' | 'EXERCISE_OR_SESSION', string>> = {
  SET: 'Por serie',
  EXERCISE_OR_SESSION: 'Por ejercicio o sesión',
};

/**
 * DL-161: el nivel de detalle de una sesión registrada, como lo lee el profesional (`registro-por-niveles.ts`). Dice cómo
 * se cargó, no si estuvo bien. «No realizada» no está acá: sale de la condición registrada (`etiquetaDeCondicionRegistrada`).
 * Los nombres son los de Dirección (2026-11-02): «Carga completa» (cada serie escrita), «Carga rápida» (todas tildadas
 * con lo planificado) y «Carga rápida con cambios» (algunas escritas o cambiadas, las demás tildadas).
 */
export const ETIQUETA_DE_NIVEL_DE_DETALLE: Readonly<Record<'CON_DETALLE' | 'COMO_EL_PLAN' | 'PARTE_COMO_EL_PLAN' | 'RESUMIDA', string>> = {
  CON_DETALLE: 'Carga completa',
  COMO_EL_PLAN: 'Carga rápida',
  PARTE_COMO_EL_PLAN: 'Carga rápida con cambios',
  RESUMIDA: 'Resumida, sin series',
};

/** DL-161: la marca de una serie y su duración, en el website del profesional. Discretas: describen, no califican. */
export const COPY_REGISTRO_POR_NIVELES = {
  /** El rótulo del nivel en la línea de tiempo y en el detalle de la sesión. */
  comoSeCargo: 'Cómo se cargó',
  /** La marca de una serie `AS_PLANNED`, al lado de lo registrado. */
  comoElPlan: 'como el plan',
  /** Qué quiere decir la marca, para quien la lee por primera vez (y para el lector de pantalla). */
  queEsComoElPlan: 'La persona registró esta serie con un toque, sin escribir: los valores son los del plan, que tenía a la vista.',
  /** «Duró 00:45»: la duración que midió el cronómetro o que escribió la persona. */
  duro: (tiempo: string) => `Duró ${tiempo}`,
  /**
   * Dirección, 2026-11-02: una serie tildada sin escribir no se compara con lo indicado, porque sus valores son los del
   * plan. Va en la columna de la comparación, donde iría «Dentro de lo indicado» o la diferencia.
   */
  noSeComparaTildada: 'No se compara: tildada sin escribir',
  /** Al pie del detalle de la sesión, después de `queEsComoElPlan`: por qué la columna de la comparación dice eso. */
  porQueNoSeCompara: 'Por eso esas series no se comparan con lo indicado; lo que la persona escribió o cambió, sí. La cantidad de series se cuenta siempre.',
  /** La cuenta de una sesión: «4 series tildadas sin escribir: no se comparan». */
  tildadasSinComparar: (n: number) => `${cantidadDeSeries(n)} ${n === 1 ? 'tildada' : 'tildadas'} sin escribir: no se ${n === 1 ? 'compara' : 'comparan'}`,
  /** El rótulo corto de un punto o una barra de carga rápida: debajo del eje de un gráfico y en su leyenda. */
  cargaRapida: 'carga rápida',
  /** La leyenda de los gráficos: qué es una marca hueca de carga rápida. */
  leyendaCargaRapida: 'Hueco: carga rápida, tildada sin escribir con los valores del plan. No se compara con lo indicado ni entra en los resúmenes ni en el cambio relativo.',
} as const;

/** Qué pasa al aplicar cada resultado, en lenguaje llano, para un plan de entrenamiento (REG-06-117, 147). */
export const EFECTO_VISIBLE_DE_RESULTADO_DE_ENTRENAMIENTO: Readonly<Record<'MAINTAIN' | 'ADJUST' | 'REPLACE' | 'RESCHEDULE_REVIEW' | 'CHANGE_OBJECTIVE' | 'FINALIZE', string>> = {
  MAINTAIN: 'El plan sigue igual. Se registra la próxima acción.',
  ADJUST: 'Se prepara una nueva versión del plan en borrador, con la misma estructura, para ajustarla. La versión activa no cambia hasta que actives la nueva.',
  REPLACE: 'Se prepara una versión sucesora en borrador. La versión actual se conserva en el historial.',
  RESCHEDULE_REVIEW: 'Se fija una nueva fecha de revisión. El plan no cambia.',
  CHANGE_OBJECTIVE: 'Se emite una nueva versión del objetivo. El plan se ajusta aparte, con un borrador nuevo.',
  FINALIZE: 'Se cierra el seguimiento de entrenamiento. La historia se conserva; no es «Eliminar plan».',
};

export const COPY_ENTRENAMIENTO = {
  // Profesional (B10-06 §1-§24, §41-§47)
  pestana: 'Entrenamiento',
  resumen: 'Resumen',
  plan: 'Plan',
  ejecuciones: 'Registros',
  revisiones: 'Revisiones',
  sinEvaluacion: 'Todavía no hay una evaluación de entrenamiento.',
  sinObjetivo: 'Todavía no hay un objetivo de entrenamiento.',
  sinPlanActivo: 'Todavía no hay un plan activo.',
  objetivoVigente: 'Objetivo vigente',
  nuevaEvaluacion: 'Nueva evaluación',
  nuevaVersionDeObjetivo: 'Nueva versión de objetivo',
  /** El primero, cuando todavía no hay ninguno (como en Nutrición; DL-145). Después, «Nueva versión de objetivo» (B10-06:253-259). */
  definirObjetivo: 'Definir el objetivo',
  crearPlan: 'Crear plan',
  /** DL-047 (B10-05 CAND-NUT-D: «Crear nueva versión a partir de esta»), dicho corto por DL-146; la pista explica el porqué. */
  crearNuevaVersion: 'Nueva versión del plan',
  borrador: 'Borrador',
  activo: 'Activo',
  anterior: 'Anterior',
  /** ENP-D01 (DL-181): la etapa de varias semanas se lee «Fase»; en el contrato sigue siendo `blocks`. */
  bloque: 'Fase',
  /** ENP-D01: la ayuda de la fase, como la pidió Dirección. */
  queEsLaFase: 'Una fase es un período de varias semanas con un objetivo.',
  microciclo: 'Microciclo',
  /** ENP-D15: cada «Agregar» dice qué agrega. */
  agregarBloque: 'Agregar fase',
  agregarSesion: 'Agregar sesión',
  agregarEjercicio: 'Agregar ejercicios',
  proposito: 'Propósito profesional',
  indicaciones: 'Indicaciones',
  series: 'Series',
  repeticiones: 'Repeticiones',
  intensidad: 'Criterio de intensidad',
  sinCriterio: 'Sin criterio de intensidad',
  objetivoDeIntensidad: 'Objetivo',
  referenciaDeRm: 'Referencia de la repetición máxima',
  explicacionRir: 'RIR = repeticiones en reserva',
  cargaSugerida: 'Carga sugerida',
  cargaNoEsIntensidad: 'La carga sugerida es un complemento: no es el criterio de intensidad.',
  parametros: 'Descanso / parámetros',
  notas: 'Notas',
  // PF-03, incremento 1 (DL-105): lo planificado, visible y comparable.
  sinRepeticionesFijadas: 'sin repeticiones fijadas',
  planificadas: 'planificadas',
  planificada: 'planificada',
  repeticion: 'repetición',
  indicacionesDeLaSesion: 'Indicaciones de la sesión',
  notaDeSerie: 'nota (opcional)',
  // El atajo precarga solo el rótulo y la unidad: el valor lo escribe el profesional, nunca se inventa.
  agregarDescanso: 'Agregar descanso',
  descanso: 'Descanso',
  ayudaDeTempo: 'Si indicás un tempo, explicalo con palabras: por ejemplo, bajar en 3 segundos y subir en 1. Un código como 3010 solo no alcanza.',
  ayudaDelMotivo: 'Si cambiaste algo de lo planificado o no pudiste entrenar, podés contar por qué.',
  buscarEjercicio: 'Buscar en el catálogo BE',
  crearManualmente: 'Crear manualmente',
  catalogoSintetico: 'Catálogo de demostración: no es una recomendación.',
  // El estado del guardado y sus acciones, con las palabras del plan de comidas (C-78): son la misma operación.
  guardando: 'Guardando…',
  cambiosSinGuardar: 'Cambios sin guardar',
  guardado: 'Guardado',
  hayElementosPorCorregir: 'Hay elementos por corregir antes de activar.',
  /** WP-TABLERO-ALTA-GAMA TB-48: «Validar plan» pasa a «Revisar el plan», que lista también lo que queda sin completar. */
  validarPlan: 'Revisar el plan',
  sinProblemas: 'El borrador no tiene problemas de estructura.',
  noJuzga: 'Revisar el plan mira su forma, no su calidad: no juzga el programa, la frecuencia ni la selección de ejercicios.',
  activarPlan: 'Activar plan',
  consecuenciaDeActivar: 'Esta versión pasará a ser la planificación vigente de la persona y la anterior se conservará.',
  sinEjecuciones: 'Todavía no hay sesiones registradas en este período.',
  diasSinRegistro: 'Días sin registro',
  contextoNoEsRevision: 'Ver el contexto no registra una revisión.',
  registrarRevision: 'Registrar revisión',
  aplicarProximaAccion: 'Aplicar próxima acción',
  progresionComoAjuste: 'Una progresión que conserva la estructura se registra como «Ajustar»; una que requiere una planificación sucesora, como «Sustituir».',

  // Asesorado (B10-06 §25-§38)
  entrenamientoDeHoy: 'Entrenamiento de hoy',
  sinPlanAsesorado: 'Todavía no tenés un plan de entrenamiento activo.',
  planNoDisponible: 'Tu plan de entrenamiento no está disponible en este momento.',
  // «Tu historial» (DL-096)
  tuHistorial: 'Tu historial',
  historialIntro: 'Tus planes y las sesiones que registraste. Lo tenés acá aunque no haya un plan activo.',
  tusPlanes: 'Tus planes',
  sesionesRegistradas: 'Sesiones registradas',
  sinPlanesEnHistorial: 'Todavía no tenés planes de entrenamiento.',
  sinSesionesEnPeriodo: 'No registraste sesiones en este período.',
  verLaSesion: 'Ver la sesión',
  verElPlan: 'Ver el plan',
  ultimos90Dias: 'Últimos 90 días',
  historialNoDisponible: 'No pudimos mostrar tu historial ahora. Volvé a intentar.',
  planHistoricoTitulo: 'Plan de entrenamiento',
  corregida: 'Corregida',
  vigente: 'Vigente',
  historialNecesitaA3: 'Para ver tu historial necesitás tener activo el consentimiento de datos de salud. Si ya tenías sesiones, no se borraron: vuelven a verse cuando lo actives.',
  irAPrivacidad: 'Ir a Privacidad y consentimientos',
  sinPrescripciones: 'Esta sesión no tiene ejercicios prescriptos.',
  planSinSesiones: 'Este plan no tiene sesiones cargadas.',
  noIniciada: 'No iniciada',
  enCurso: 'En curso',
  registrada: 'Registrada',
  sinRegistro: 'Sin registro',
  comenzarSesion: 'Comenzar sesión',
  continuarSesion: 'Continuar sesión',
  registrarSerie: '+ Registrar serie',
  serie: 'Serie',
  carga: 'Carga',
  reps: 'Reps',
  rir: 'RIR',
  esfuerzoPercibido: 'Esfuerzo percibido (opcional)',
  pendiente: 'Pendiente',
  registradaEnBorrador: 'Registrada en borrador',
  granularidad: 'Cómo querés registrar',
  resumenDelEjercicio: 'Resumen del ejercicio',
  resumenDeLaSesion: 'Resumen de la sesión',
  sustituirEjercicio: 'Sustituir ejercicio',
  confirmarSustitucion: 'Confirmar sustitución',
  planificado: 'Planificado',
  ejecutado: 'Ejecutado',
  sustituido: 'Sustituido',
  condicionDeLaSesion: 'Condición de la sesión',
  noPudeRealizarla: 'No pude realizarla',
  motivoOpcional: 'Motivo (opcional)',
  revisarSesion: 'Revisar sesión',
  confirmarSesion: 'Confirmar sesión',
  sesionRegistrada: 'Sesión registrada',
  confirmarEsDefinitivo: 'Al confirmar, la sesión queda registrada. Si después detectás un error, se corrige sin borrar el registro original.',
  registrarOtroDia: 'Registrar otro día',
  horaDeLaSesion: 'Hora de la sesión',
  horaRequerida: 'Para una sesión de otro día, indicá a qué hora la hiciste.',
  corregirRegistro: 'Corregir registro',
  motivoDeLaCorreccion: 'Motivo de la corrección',
  registroOriginal: 'Registro original',
  correccionVigente: 'Corrección vigente',
  historialDeCorrecciones: 'Historial de correcciones',
  corregidoPorElProfesional: 'Corregido por el profesional',
  corregidoPorVos: 'Corregido por vos',

  // PF-02 · contexto declarado conectado con la evaluación (DL-100, DL-102)
  /** Antes «Solicitar contexto»: lo mismo se llama igual en todos lados (DL-145). */
  solicitarContexto: 'Pedir información',
  /** DL-165 D-29: llega «Antes de entrenar» completo, no las seis preguntas de «Antecedentes para entrenamiento» (DL-100). */
  ayudaSolicitarContexto:
    'Le pide a la persona «Antes de entrenar»: su salud, dolor y lesiones, su experiencia, lo que busca, su semana y sus preferencias. Pedir no da acceso a nada nuevo hasta que responda.',
  contextoDeclarado: 'Contexto declarado por la persona',
  ayudaContextoDeclarado:
    'Marcá las respuestas que usás para fundar esta evaluación. Quedan citadas tal como están ahora, con su fecha; no se copian como datos observados por vos.',
  sinContextoParaCitar: 'Todavía no hay respuestas de contexto de entrenamiento para citar.',
  contextoCitado: 'Contexto citado',
  actualizadaDespues: 'La persona actualizó esta respuesta después de la evaluación; acá se muestra lo que se citó.',
  // Auditoría del #102: versión vista, paginación y tope de citas
  limiteDeCitas: 'Podés citar hasta 20 respuestas.',
  topeDeCitasAlcanzado: 'Llegaste al máximo de 20 respuestas citadas. Desmarcá una para elegir otra.',
  excesoDeCitas: 'Podés citar hasta 20 respuestas: desmarcá las que sobran antes de registrar.',
  cargarMasContexto: 'Cargar más',
  hayMasContexto: 'Todavía no aparecen respuestas de entrenamiento, pero hay más solicitudes para revisar.',
  contextoCambio:
    'Una respuesta que marcaste cambió desde que cargaste el contexto: la persona la actualizó. La evaluación no se registró y lo que escribiste se conserva. Actualizá el contexto y revisá tu selección antes de volver a registrar.',
  actualizarContexto: 'Actualizar el contexto',
  actualizaAntesDeRegistrar: 'Actualizá el contexto antes de volver a registrar: una respuesta que marcaste cambió.',
  revisarCambiadas: 'Contexto actualizado. Las respuestas que cambiaron quedaron desmarcadas y señaladas: revisalas y volvé a marcarlas si corresponde.',
  respuestaCambiada: 'Cambió desde que la elegiste: revisala y volvé a marcarla si corresponde.',
  respuestaYaNoDisponible: 'Una respuesta que habías elegido ya no está disponible para citar.',
} as const;

/** El nombre automático que les ponía el editor a las fases antes de DL-181: «Bloque 1», «Bloque 2»… */
const NOMBRE_AUTOMATICO_VIEJO_DE_LA_FASE = /^Bloque\s+(\d+)$/;

/**
 * ENP-D01, ratificado por Dirección el 19/11: **el nombre de una fase para mostrar.** Las fases de planes viejos que
 * guardaron el nombre automático «Bloque N» se leen «Fase N» en el editor, en la versión activa, en lo compartido y en
 * la APK: «bloque» hoy es otra cosa (la marca dentro de la sesión, DL-181). El dato guardado no cambia; solo lo que se
 * lee. Un nombre propio («Bloque de fuerza», «Pretemporada») queda tal cual. Sin nombre, con `posicion` (desde cero),
 * «Fase N»; sin posición, vacío.
 */
export function nombreDeLaFase(label: string, posicion?: number): string {
  const nombre = label.trim();
  const viejo = NOMBRE_AUTOMATICO_VIEJO_DE_LA_FASE.exec(nombre);
  if (viejo) return `${COPY_ENTRENAMIENTO.bloque} ${viejo[1]}`;
  if (nombre === '' && posicion !== undefined) return `${COPY_ENTRENAMIENTO.bloque} ${posicion + 1}`;
  return nombre;
}

/** Las fases con el nombre para mostrar (`nombreDeLaFase`), para las lecturas que no editan. No toca el resto. */
export function conNombresDeFase<T extends { readonly label: string }>(fases: readonly T[]): T[] {
  return fases.map((f, i) => ({ ...f, label: nombreDeLaFase(f.label, i) }));
}

/**
 * El texto de una ocurrencia, **la única vía** por la que una pantalla muestra el estado de una sesión. Sin registro,
 * es «No iniciada» si es de hoy y «Sin registro» si ya pasó: nunca «No realizada» (H-09-TRN-01; B10-10:461). La
 * condición aparece solo cuando hay una ejecución registrada, y es la que el asesorado declaró.
 */
export function vistaDeOcurrencia(o: Pick<Ocurrencia, 'date' | 'execution'>, hoy: string): { readonly texto: string; readonly registrada: boolean } {
  if (o.execution.state === 'DRAFT_IN_PROGRESS') return { texto: COPY_ENTRENAMIENTO.enCurso, registrada: false };
  const condicion = o.execution.state === 'REGISTERED' ? o.execution.sessionCondition : null;
  // Sin ejecución registrada no hay condición que mostrar: la ausencia no se infiere como condición (06:5458).
  if (!condicion) return { texto: o.date === hoy ? COPY_ENTRENAMIENTO.noIniciada : COPY_ENTRENAMIENTO.sinRegistro, registrada: false };
  return { texto: `${COPY_ENTRENAMIENTO.registrada} · ${etiquetaDeCondicionRegistrada({ sessionCondition: condicion })}`, registrada: true };
}

/**
 * Términos que ninguna pantalla de entrenamiento puede mostrar (B10-06:110-115, 587-591, 917-921, 963-966,
 * 1196-1204; B10-10:56, 134). Los inequívocos van como lista; los dos casos ambiguos —«No realizada» y `%`— los
 * resuelven `vistaDeOcurrencia` y la regla de abajo.
 */
export const TERMINOS_PROHIBIDOS_DE_ENTRENAMIENTO: readonly string[] = [
  'score',
  'puntaje',
  'cumplimiento',
  'incumplimiento',
  'adherencia',
  'fallaste',
  'incumplidor',
  'disciplinado',
  'mal rendimiento',
  'riesgo alto',
  'fatiga',
  'programa óptimo',
  'mejor ejercicio',
  'recomendación be',
  'progresar',
  'rpe prescripto',
  'volumen',
  'marca personal',
  'efectividad',
];

export function terminosProhibidosDeEntrenamientoEn(texto: string): string[] {
  const t = texto.toLowerCase();
  const hallados = TERMINOS_PROHIBIDOS_DE_ENTRENAMIENTO.filter((p) => t.includes(p));
  // `%` solo como criterio de prescripción: «% RM» (B10-06:418-423) o, desde DL-196 (EE-07), el de una aproximación con
  // su base a la vista: «% de la carga de trabajo». Cualquier otro porcentaje es cumplimiento.
  // DL-198 (ET2-D08): también el del 1RM de referencia, con su base («70 % de 39 kg») y la diferencia de un registro frente
  // a lo guardado («15 % más que la calibración», «más del 10 % del valor guardado»).
  // DL-204 (GE-D07): la carga de una serie como parte del 1RM de referencia, con su base nombrada («25 % del 1RM»).
  if (/%(?!\s*(rm\b|de la carga de trabajo|de \d+([.,]\d+)?\s*(kg|lb)\b|(más|menos) que (la calibración|lo declarado|el registro elegido)|del valor guardado|del 1rm\b))/.test(t)) hallados.push('%');
  // «Intensidad 80 kg»: la carga rotulada como intensidad (B10-06:1202).
  if (/intensidad\s*:?\s*\d+([.,]\d+)?\s*(kg|lb)/.test(t)) hallados.push('carga como intensidad');
  return hallados;
}
