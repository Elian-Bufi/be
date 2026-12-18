/**
 * Los textos de la sesión guiada de la APK (PA-01 y PA-02, decisiones de Dirección del 2026-11-02): la franja de arriba,
 * la casilla de cada serie, el reloj de la fila, la ayuda plegada de la tabla, lo escrito sin registrar y «Antes de
 * finalizar». Es un módulo puro: las pruebas comprueban cada frase, y la guardia T13 la recorre.
 *
 * Nada califica a la persona. La casilla dice un estado («registrada»), nunca un juicio: no hay «bien», «excelente» ni
 * puntajes, y la ausencia de una serie es «sin registrar», no «no realizada» (DL-106).
 */
import { COPY_REGISTRO_POR_NIVELES, numero } from '@be/domain';

/** «1», «1 y 2», «1, 2 y 3». */
export function enumerar(numeros: readonly number[]): string {
  const textos = numeros.map((n) => numero(n, 0));
  if (textos.length <= 1) return textos.join('');
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`;
}

/** «la serie 2» o «las series 1 y 2». */
const lasSeries = (numeros: readonly number[]): string => (numeros.length === 1 ? `la serie ${enumerar(numeros)}` : `las series ${enumerar(numeros)}`);

/** DL-178: «la serie 2» o «el calentamiento» (`null`), y «de la serie 2» o «del calentamiento». */
const laSerie = (n: number | null): string => (n === null ? 'el calentamiento' : `la serie ${numero(n, 0)}`);
const deLaSerie = (n: number | null): string => (n === null ? 'del calentamiento' : `de la serie ${numero(n, 0)}`);

export const TEXTOS_DE_LA_SESION = {
  // La franja de arriba
  ejercicioYSerie: (ejercicio: number, total: number, serie: string) => `Ejercicio ${numero(ejercicio, 0)} de ${numero(total, 0)} · ${serie}`,
  serieDe: (n: number, planificadas: number) => `Serie ${numero(n, 0)} de ${numero(planificadas, 0)}`,
  serieDeMas: (n: number) => `Serie ${numero(n, 0)} · sin planificar`,
  esteEjercicio: 'Este ejercicio',
  /** Lo que dice el lector de pantalla de la línea de tramos: cuántas series hay registradas, sin porcentajes. */
  tramos: (registradas: number, planificadas: number) => `${numero(registradas, 0)} de ${numero(planificadas, 0)} series planificadas registradas en la sesión`,
  // La tabla
  columnaTiempo: 'Tiempo',
  // DL-178: donde una serie se nombra por su número, `n` es el número efectivo y `null` es una de calentamiento.
  serieRegistrada: (n: number | null) => (n === null ? 'Calentamiento registrado' : `Serie ${numero(n, 0)} registrada`),
  /** El nombre de la casilla de la fila: lo que hace. El lector agrega si está marcada. */
  registrarLaSerie: (n: number | null) => `Registrar ${laSerie(n)}`,
  /** El rótulo chico de una serie tildada sin escribir nada (DL-161, `AS_PLANNED`). Las escritas no llevan rótulo. */
  comoElPlan: COPY_REGISTRO_POR_NIVELES.comoElPlan,
  pistaParaTildar: 'Tildala al terminarla. Sin nada escrito, queda lo planificado que ves en gris.',
  pistaParaDestildar: 'Destildala para deshacer el registro mientras no finalices.',
  enConflictoSinTilde: 'Resolvé el conflicto de esta serie más abajo.',
  escritaSinRegistrar: 'Escrita, sin registrar',
  medirLaSerie: (n: number | null) => `Medir el tiempo ${deLaSerie(n)}`,
  pararElReloj: (n: number | null) => `Parar el reloj ${deLaSerie(n)}`,
  relojEnCurso: (n: number | null, minutos: string) => `Reloj ${deLaSerie(n)} en curso: ${minutos}`,
  escribirElTiempo: 'Escribir el tiempo',
  mantenerParaEscribir: 'Mantenelo apretado para escribir el tiempo sin medirlo.',
  tiempoDeLaSerie: (n: number | null) => `Tiempo ${deLaSerie(n)}, opcional`,
  serieMedida: (n: number | null) => (n === null ? 'Calentamiento medido' : `Serie ${numero(n, 0)} medida`),
  serieRegistradaAnuncio: (n: number | null) => (n === null ? 'Calentamiento registrado' : `Serie ${numero(n, 0)} registrada`),
  serieDestildada: (n: number | null) => (n === null ? 'Calentamiento sin registrar' : `Serie ${numero(n, 0)} sin registrar`),
  /** DL-231: «Cancelar» en «¿Cuántas hiciste?». */
  serieSinTildar: 'La serie quedó sin tildar.',
  /** DL-230: la sesión de entrenamiento se cerró sola al llegar a las 12 horas. Literal de la decisión de Dirección. */
  cierrePorTope: 'Cerramos tu sesión de entrenamiento: una sesión dura como máximo 12 horas. Quedó guardado lo que registraste.',
  entendido: 'Entendido',
  cambiarUnidad: (a: 'kg' | 'lb') => `Cambiar a ${a}`,
  agregarUnaSerie: 'Agregar una serie',
  // La ayuda plegada, junto a la tabla
  ayudaTitulo: 'Cómo se registra',
  ayudaTildar:
    'Tildá la casilla de cada serie cuando la termines. Si no escribiste nada, se registra lo planificado que ves en gris. Si escribiste algo, se registra lo que escribiste y, en lo que quedó vacío, lo planificado. Tu profesional ve si la serie se escribió o se tildó con lo planificado.',
  // DL-231: tildar con un rango pregunta «¿Cuántas hiciste?»; con «No preguntar más», se anota el número menor.
  ayudaRango:
    'Si las repeticiones del plan van en un rango (por ejemplo, 10–12) y no las escribiste, al tildar la serie te preguntamos cuántas hiciste. Si elegís «No preguntar más», se anota el número menor del rango, y lo podés cambiar tocándolo; se vuelve a preguntar desde Perfil.',
  ayudaDestildar: 'Para corregir una serie, destildala: vuelve a quedar sin registrar, con lo que habías escrito, mientras no finalices.',
  ayudaTiempo:
    'El tiempo es opcional. Tocá el reloj de la fila para medir la serie y otra vez para pararlo; tildar la serie también lo para. Para escribirlo sin medir, mantené apretado el reloj; lo medido también se puede corregir. Va en minutos y segundos (1:30) o solo en segundos (45).',
  ayudaGuardado: 'Lo que escribís queda guardado en el teléfono: podés ir a otra pantalla y volver sin perderlo.',
  // El tiempo escrito
  tiempoIlegible: 'Escribí el tiempo en minutos y segundos (1:30) o solo en segundos (45).',
  tiempoMaximo: 'Revisá el tiempo: el máximo es de 10 horas.',
  // Tildar sin datos
  // «Terminar serie N» o «Registrar serie N» que no pudo registrar (AV2-30): se anuncia y queda junto al botón
  // DL-178: `laSerie` es «la serie 2» o «el calentamiento» (`laSerieOElCalentamiento`).
  paraRegistrarEnRango: (laSerie: string, rango: string) => `Para registrar ${laSerie}, escribí cuántas repeticiones hiciste (${rango}) o la carga.`,
  paraRegistrar: (laSerie: string, motivo: string) => `Para registrar ${laSerie}: ${motivo}`,
  medicionResuelta: (deLaSerie: string) => `La medición ${deLaSerie} quedó resuelta: registrala con lo que hiciste.`,
  medicionLarga: (laSerie: string) => `${String(laSerie).charAt(0).toUpperCase()}${String(laSerie).slice(1)} se está midiendo desde hace más de 10 horas: decidí si terminó ahora o si queda incompleta.`,
  repeticionesEnRango: (rango: string) => `Las repeticiones del plan van en un rango (${rango}): anotá las que hiciste, o la carga.`,
  /** Una serie sin repeticiones ni carga en el plan, como la plancha: el tiempo alcanza para registrarla. */
  faltaElTiempo: 'Anotá cuánto duró la serie, o la carga o las repeticiones que hiciste.',
  ayudaPorTiempo: 'Si es una serie por tiempo, como una plancha, alcanza con cuánto duró: medila con el reloj de la fila o escribila.',
  // Antes de finalizar
  escritasTitulo: 'Series escritas sin registrar',
  /** DL-178: `series` son los números efectivos; `conCalentamiento`, si también hay calentamiento escrito sin registrar. */
  escritasDe: (nombre: string, series: readonly number[], conCalentamiento = false) =>
    `${nombre}: ${[...(conCalentamiento ? ['el calentamiento'] : []), ...(series.length > 0 ? [lasSeries(series)] : [])].join(' y ')}.`,
  escritasPregunta: '¿Las registramos antes de finalizar? En lo que quedó vacío va lo planificado.',
  registrarlas: 'Registrarlas',
  descartarLoEscrito: 'Descartar lo escrito',
  descartarDetalle: 'Se borra lo que escribiste en las series sin registrar. Lo ya registrado no cambia.',
  descartar: 'Descartar',
  noSePudoRegistrar: (nombre: string, serie: number, motivo: string) => `${nombre}, serie ${numero(serie, 0)}: ${motivo}`,
  registradasDeUna: (n: number) => (n === 1 ? 'Registramos 1 serie.' : `Registramos ${numero(n, 0)} series.`),
  sinTildarNoCuentan: 'Las series sin tildar quedan sin registrar: no cuentan como hechas.',
  quedanEscritas: 'Te quedaron series escritas sin registrar: registralas o descartá lo escrito antes de finalizar.',
  escritasEnElResumen: (n: number) => (n === 1 ? '1 escrita sin registrar' : `${numero(n, 0)} escritas sin registrar`),
  // La barra inferior
  conSesionEnCurso: 'con una sesión en curso',
  // ─── DL-214 (críticas de la 0.33) ─────────────────────────────────────────────────────────
  // E06 y E07: el menú «⋯» de la franja.
  masAcciones: 'Más acciones de la sesión',
  cerrarMasAcciones: 'Cerrar las acciones de la sesión',
  // E05: la vez pasada plegada.
  laVezPasadaPlegada: (encabezado: string) => `${encabezado}. Tocá para ver las series`,
  // E12: corregir una serie hecha sin destildarla.
  campoParaCorregir: (que: string, registrado: string) => `${que}, registrada: ${registrado}. Escribí para corregirla`,
  cambiasteLoRegistrado: 'Cambiaste lo registrado.',
  guardarCambio: 'Guardar cambio',
  deshacerCambio: 'Deshacer cambio',
  serieCorregida: (n: number | null) => (n === null ? 'Calentamiento corregido' : `Serie ${numero(n, 0)} corregida`),
} as const;
