/**
 * Copy de antropometría, compartido por el website y el APK (B10-07 v0.7.1 y la adenda v0.5 de métodos y cálculos).
 *
 * Tres reglas mandan sobre todo el texto:
 * - **medido ≠ informado ≠ calculado**, y se dice en pantalla: «La Antropometría deberá distinguir mediciones
 *   directas, resultados derivados y correcciones» (04:1090);
 * - **anular no es borrar**: «en anulación, mostrar acción destructiva no: debe explicitar que preserva historia»
 *   (08 §56.12);
 * - **sin dato es sin dato**: nunca cero, nunca una línea que cruce el hueco (INV-06-176/177).
 *
 * `TERMINOS_PROHIBIDOS_DE_ANTROPOMETRIA` lo verifica una prueba sobre este copy y sobre el texto de las pantallas,
 * igual que en nutrición (T13 de WP-04, extendido en WP-05).
 */
import { numero } from './formato-numeros';

export const COPY_ANTROPOMETRIA = {
  // ─── Pestaña y estados ────────────────────────────────────────────────────────────────────────
  pestana: 'Antropometría',
  sinEvaluaciones: 'Todavía no hay tomas registradas.',
  sinBorrador: 'No hay ninguna toma en preparación.',
  borradorEnCurso: 'Toma en preparación',
  borradorNoEsHistoria: 'Una toma en preparación no forma parte de la historia: no aparece en la evolución ni como última toma registrada.',
  evaluacionRegistrada: 'Toma registrada',
  soloLectura: 'Solo lectura',

  // ─── Captura ──────────────────────────────────────────────────────────────────────────────────
  nuevaEvaluacion: 'Nueva toma',
  retomarBorrador: 'Seguir con la toma en preparación',
  agregarMedicion: 'Agregar medición',
  quitarMedicion: 'Quitar medición',
  metrica: 'Qué se midió',
  valor: 'Valor',
  unidad: 'Unidad',
  protocolo: 'Protocolo',
  momentoDeLaToma: 'Cuándo se tomó',
  origenDelDato: 'Cómo se obtuvo',
  // DL-241 (crítica 8, 10/12): «Registrar la toma» es el principal y guarda y registra de una vez; el borrador, secundario.
  guardarBorrador: 'Guardar borrador',
  guardado: 'Guardado',
  cambiosSinGuardar: 'Cambios sin guardar',
  revisarAntesDeGuardar: 'Antes de guardar, revisá estas mediciones. Cada una lleva a su campo:',

  // ─── Registrar ────────────────────────────────────────────────────────────────────────────────
  registrarEvaluacion: 'Registrar la toma',
  confirmarRegistro: 'Registrar esta toma',
  explicacionDeRegistro:
    'Al registrarla pasa a formar parte de la historia de la persona y de su evolución. Después no se edita: si hace falta cambiar un valor, se corrige o se anula la medición, y queda constancia.',
  sinContenidoRegistrable: 'Una toma sin mediciones no se puede registrar.',
  /** Crítica externa del 2026-12-07: una toma vacía no se guarda (quedaba como «Toma en preparación» sin nada adentro). */
  sinMedicionesParaGuardar: 'Para guardar la toma, escribí al menos una medición.',
  /** La edad propuesta: la de la toma anterior más los años completos desde entonces, para confirmar. */
  edadPropuesta: (edad: number, anterior: number, fecha: string, anios: number) =>
    `Propuesta: ${numero(edad)} años, la edad de la toma del ${fecha} (${numero(anterior)})${anios > 0 ? ` más ${anios === 1 ? '1 año completo' : `${anios} años completos`} desde entonces` : ''}. BE no guarda la fecha de nacimiento: confirmala antes de usarla.`,
  usarLaEdadPropuesta: (edad: number) => `Usar ${numero(edad)} años`,
  registroHecho: 'Toma registrada. Ya forma parte de la evolución.',
  yaRegistrada: 'Esta toma ya está registrada. Para cambiar un valor, corregí o anulá la medición.',

  // ─── Clases del dato (04:1090) ────────────────────────────────────────────────────────────────
  medido: 'Medido',
  informado: 'Reportado',
  calculado: 'Calculado',
  explicacionDeClases: 'Medido lo tomó el profesional; Reportado lo informó la persona; Calculado lo derivó BE con un método declarado.',

  // ─── Cálculo derivado ─────────────────────────────────────────────────────────────────────────
  resultadosDerivados: 'Resultados calculados',
  metodoYVersion: 'Método y versión',
  entradasDelCalculo: 'Con qué se calculó',
  precisionDeclarada: 'Precisión declarada',
  noEsDiagnostico: 'Un resultado calculado no es un diagnóstico ni una causa: es una derivación con su método a la vista.',
  corridaReemplazada: 'Reemplaza a un cálculo anterior, que se conserva.',
  sinSucesor: 'No se pudo recalcular: falta una medición vigente. No se reemplaza por cero.',

  // ─── Métodos y cálculos (06 §20.3) ────────────────────────────────────────────────────────────
  calculos: 'Cálculos',
  nuevoCalculo: 'Calcular con un método',
  metodo: 'Método',
  versionDelMetodo: 'Versión',
  reglaAplicada: 'Regla aplicada',
  entradasDelMetodo: 'Qué necesita este método',
  elegirEntrada: 'Con qué medición',
  finalidadDelCalculo: 'Para qué se calcula',
  finalidadDeCalculo: { ANTHROPOMETRIC_SUPPORT: 'Soporte antropométrico', NUTRITION_OBJECTIVE_SUPPORT: 'Soporte de un objetivo nutricional' } as Record<string, string>,
  decimales: (n: number): string => `${n} ${n === 1 ? 'decimal' : 'decimales'}`,
  ejecutarCalculo: 'Calcular',
  // DL-111 · la ficha del método al elegirlo
  metodoPide: 'Pide',
  metodoDa: 'Da',
  metodoFuente: 'Fuente',
  metodoPoblacion: 'Población en que se validó',
  datoFalta: 'Falta en esta toma',
  datoEnOtraUnidad: 'Está en otra unidad en esta toma',
  datoSinValorVigente: 'No tiene un valor vigente en esta toma',
  metodosPosibles: 'Se pueden calcular con esta toma',
  metodosConDatosFaltantes: 'Les faltan datos de esta toma',
  asignacionAutomatica: 'Cada dato se toma de la medición de esta toma con la misma clave. Podés cambiarlo.',
  categoriaDeMetodo: { INDICES: 'Índices', SUMAS_DE_PLIEGUES: 'Sumas de pliegues', GRASA_CORPORAL: 'Grasa corporal', MASAS: 'Masas corporales', SOMATOTIPO: 'Somatotipo' } as Record<string, string>,
  calculoHecho: 'Cálculo registrado. Queda con su método, su versión y sus entradas a la vista.',
  sinCalculos: 'Todavía no hay cálculos para esta toma.',
  sinMetodosSeleccionables: 'No hay métodos seleccionables en el catálogo.',
  metodoHistorico: 'Versión anterior del método. Se conserva para poder explicar los cálculos que la usaron.',
  explicacionDeCoexistencia:
    'Los cálculos conviven: BE no los promedia, no los ordena por mejor y no elige uno. Si querés dejar uno como referencia, lo elegís vos y queda registrado.',
  explicacionDeAdmisibilidad:
    'Que una medición exista no alcanza: cada versión del método declara qué necesita, en qué unidad y obtenida de qué manera. Si algo no corresponde, el cálculo no se hace.',
  entradaNoAdmisible: 'Esta medición no corresponde a lo que el método declara.',
  referenciaAdoptada: 'Referencia',
  adoptarReferencia: 'Dejar como referencia',
  fundamentoDeLaReferencia: 'Por qué esta',
  referenciaHecha: 'Referencia registrada. Los demás cálculos se conservan.',
  yaEsReferencia: 'Este cálculo ya era la referencia.',
  explicacionDeReferencia:
    'Dejar un cálculo como referencia no cambia el cálculo ni borra los otros, y no crea un objetivo ni una prescripción. La decisión sigue siendo tuya y queda registrada con su fecha.',
  referenciaReemplazada: 'Reemplaza a la referencia anterior, que se conserva.',
  calculoEnPreparacion: 'De una toma en preparación',
  calculoNoVigente: 'Sin efecto',
  explicacionDeCalculoNoVigente:
    'Este cálculo dejó de tener efecto: alguna de sus entradas se anuló, o lo reemplazó un cálculo posterior. Se conserva porque es parte de la historia.',
  valorNoConsultable: 'Valor no disponible para vos',

  // ─── Corregir ─────────────────────────────────────────────────────────────────────────────────
  corregirMedicion: 'Corregir medición',
  motivoDeCorreccion: 'Por qué se corrige',
  valorOriginal: 'Valor original',
  valorVigente: 'Valor vigente',
  correccionHecha: 'Corrección registrada. El valor original se conserva.',
  historialDeCorrecciones: 'Correcciones',
  cadenaNoResoluble: 'La historia de correcciones de esta medición no se puede resolver. No se muestra un valor vigente hasta que se revise.',
  sinValorVigente: 'Sin valor vigente',

  // ─── Anular (08 §56.12) ───────────────────────────────────────────────────────────────────────
  anularMedicion: 'Anular medición',
  motivoDeAnulacion: 'Por qué se anula',
  explicacionDeAnulacion:
    'Anular no borra nada: la medición y su historia se conservan, con el motivo y quién la anuló. Deja de contar para la evolución y para los cálculos.',
  confirmarAnulacion: 'Anular esta medición',
  anulacionHecha: 'Medición anulada. Su historia se conserva.',
  yaAnulada: 'Esta medición ya estaba anulada.',
  sinReversion: 'Una medición anulada no se reactiva. Si hay una observación nueva, se registra como una medición nueva.',
  anulada: 'Anulada',
  vigente: 'Vigente',

  // ─── Evolución ────────────────────────────────────────────────────────────────────────────────
  evolucion: 'Evolución',
  miEvolucion: 'Mi evolución',
  // DL-115 · con el A3 revocado o nunca otorgado, la evolución propia no se lee (08:406). No es «sin datos»: los datos
  // siguen guardados y vuelven a verse con un A3 nuevo.
  irAPrivacidad: 'Ir a Privacidad y consentimientos',
  evolucionNecesitaA3: 'Para ver tu evolución necesitás tener activo el consentimiento de datos de salud. Si ya tenías mediciones, no se borraron: vuelven a verse cuando lo actives.',
  periodo: 'Período',
  sinDato: 'Sin dato',
  explicacionDeSinDato: 'Los días sin medición aparecen como «Sin dato». No se completan con cero ni se unen con una línea.',
  sinMediciones: 'Todavía no hay mediciones registradas en este período.',
  comparableConElAnterior: 'Comparable con el punto anterior',
  corregida: 'Corregida',
  vistaParcial:
    'Esta evolución se armó con lo que vos podés consultar. La persona tiene tomas de otro profesional en este período: existen, y no se muestran acá.',
  noComparable: 'No comparable con el punto anterior',
  motivoNoComparable: {
    PROTOCOL: 'Se tomó con otro protocolo',
    METHOD: 'Se calculó con otro método',
    UNIT: 'Está en otra unidad',
  },
  explicacionDeComparabilidad: 'Dos mediciones se comparan solo si comparten protocolo, método y unidad. Cuando no, se muestran igual, señaladas.',
  catalogoSintetico: 'Catálogo BE con protocolos y métodos sintéticos de demostración.',

  // ─── Última toma y resultados de las fórmulas (APK y lámina; DL-111) ─────────────────────────
  tuUltimaToma: 'Tu última toma',
  ultimaToma: 'Última toma',
  tomaDel: 'Toma del',
  comparadaCon: 'Comparada con la toma anterior del',
  antes: 'Antes',
  diferencia: 'Diferencia',
  sinAnteriorComparable: 'Sin una toma anterior comparable en el período',
  explicacionDeDiferencia:
    'La diferencia es una resta entre dos tomas comparables: mismo protocolo, método y unidad. Dice cuánto cambió cada medida, sin calificar el cambio.',
  resultadosDeLasFormulas: 'Resultados de las fórmulas',
  explicacionDeResultados:
    'Los calcula tu profesional a partir de las mediciones de la toma, con el método que elige. Cada resultado dice con qué método salió: dos métodos distintos no se comparan entre sí.',
  metodoDelResultado: 'Método',
  metodoSinNombre: 'Un método de cálculo elegido por tu profesional',
  evolucionPorMedida: 'Evolución por medida',
  verEvolucion: 'Ver evolución',
  ocultarEvolucion: 'Ocultar evolución',
  figura: 'Figura',
  figuraHombre: 'Hombre',
  figuraMujer: 'Mujer',
  explicacionDeFigura: 'La figura ubica dónde se tomó cada medida. Elegí la que prefieras ver: no cambia ningún dato.',
  perimetrosEnLaFigura: 'Perímetros',
  plieguesEnLaFigura: 'Pliegues',
  medidasDeLaFigura: 'Medidas en la figura',
  /** Con la pantalla angosta, los campos van en lista y sin la figura (crítica externa del 2026-12-07). */
  medidasPorSitio: 'Medidas por sitio',
  // ─── «Mi evolución» por tareas (tanda del 2026-10-03) ───────────────────────────────────────
  queVer: 'Qué ver',
  vistaUltimaToma: 'Última toma',
  vistaComparar: 'Comparar',
  vistaEvolucion: 'Evolución',
  comparadaConLaDel: 'comparada con la del',
  sinTomaAnterior: 'No hay una toma anterior en el período con la que comparar. La comparación aparece cuando haya dos tomas.',
  sinAnteriorSinPrevia: 'Es la primera de esta medida en el período: no hay con qué compararla.',
  sinAnteriorOtroGrupo: 'La anterior se tomó con otro protocolo, método o unidad, y no se comparan.',
  explicacionDeComparar: 'Cada medida se compara con la anterior del mismo protocolo, método y unidad. Si una medida se tomó otro día, la fila lo dice. La diferencia es una resta: no dice si el cambio es bueno o malo.',
  medida: 'Medida',
  cambiarDeMedida: 'Cambiar de medida',
  ultimosDias: 'Últimos días',
  grupoDeLaMedida: 'Protocolo y método',
  observacionAnterior: 'Anterior',
  observacionSiguiente: 'Siguiente',
  esLaUltima: 'Es la última de estos días.',
  sinMedicionesDeLaMedida: 'No hay mediciones de esta medida en estos días.',
  laEvolucionEnLista: 'La evolución, en lista',
  explicacionDelGrafico: 'Cada punto es una medición. La línea une solo dos tomas seguidas que tienen la medida, con el mismo protocolo, método y unidad: no es un valor entre ellas. Si una toma no tiene la medida, la línea se corta. Tocá un punto, o usá Anterior y Siguiente, para ver su detalle.',
  numerosDeLaFigura: 'Cada número de la figura, con su valor',
  otrasMedidas: 'Otras medidas de la toma',

  // ─── Lámina (compositor de Dirección v13.3, en el website del profesional; DL-111) ───────────
  lamina: 'Lámina',
  verLamina: 'Ver lámina',
  explicacionDeLamina:
    'La lámina arma una imagen con los datos registrados: ubica cada medida sobre la figura. Los datos completos siguen en el detalle de cada toma.',
  laminaModo: 'Modo',
  laminaEncuadre: 'Encuadre',
  laminaTema: 'Tema de la lámina',
  laminaTemaPropio: 'El tema es solo de la lámina: no cambia la apariencia del website.',
  laminaAjustes: 'Cómo se ve',
  laminaAmpliar: 'Ver en tamaño real',
  laminaVerEntera: 'Ver entera',
  laminaAmpliadaAyuda: 'La lámina está a su tamaño real: desplazala con el dedo para recorrerla. La imagen que se descarga es la misma, al doble.',
  laminaHojas: { CIRCUNFERENCIAS: 'Circunferencias', PLIEGUES: 'Pliegues', CONCLUSIONES: 'Conclusiones' },
  laminaModos: { MEDICION: 'Medición', SERIE: 'Serie' },
  laminaEncuadres: { ENTERO: 'Entero', TREN_SUPERIOR: 'Tren superior', TREN_INFERIOR: 'Tren inferior' },
  laminaTemas: { CLARO: 'Claro', OSCURO: 'Oscuro', AZUL: 'Azul' },
  laminaToma: 'Toma',
  laminaTomasDeLaSerie: 'Tomas de la serie',
  laminaAyudaDeLaSerie: 'Hasta ocho tomas registradas. En la lámina van por fecha: T1 es la más antigua.',
  laminaSerieSinEntero: 'En Serie, la figura va en tren superior o inferior.',
  laminaSeriesEnLaLamina: 'Qué va en la lámina',
  laminaAyudaDeSeries: 'Hasta ocho. Cada resultado calculado es una serie por método y versión: dos métodos no se comparan entre sí.',
  descargarImagen: 'Descargar imagen',
  preparandoImagen: 'Preparando la imagen…',
  imagenDescargada: 'La imagen se descargó.',
  imagenNoSePudo: 'No se pudo preparar la imagen. Probá de nuevo.',
  laminaSinMedidasTitulo: 'Sin medidas para mostrar',
  laminaSinMedidas: 'Esta toma no tiene medidas para este encuadre.',
  laminaSinResultadosTitulo: 'Sin resultados calculados',
  laminaSinResultados: 'Todavía no hay resultados calculados para esta toma.',
  laminaComoCalcular: 'Se calculan desde la toma, con «Calcular con un método».',
  laminaResultadosCalculados: 'Resultados calculados, cada uno con su método',
  laminaDatosDeLaToma: 'Datos de la toma',
  laminaOtrosCalculos: 'Otros cálculos',
  laminaPosterior: 'posterior',
  laminaPlieguesEnLaFigura: 'Pliegues en la figura',
  laminaSumaDeSietePliegues: 'Suma 7 pliegues (JP)',
  laminaSinCalcular: 'Sin calcular',
  laminaNoComparables: 'No comparables',
  laminaEvolucionAntropometrica: 'Evolución antropométrica',
  laminaTomas: 'tomas',
  laminaElegiTomasTitulo: 'Serie sin tomas',
  laminaElegiTomas: 'Elegí al menos una toma para armar la serie.',
  laminaSerieSinMedidas: 'Las tomas elegidas no tienen medidas para este encuadre.',
  laminaEvolucionSinSeries: 'Las tomas elegidas no tienen peso, cintura ni resultados calculados.',
  laminaSinSitio: 'Sin sitio en la figura',
  laminaEnOtroEncuadre: 'Con valor, en otro encuadre',
  laminaRepetidas: 'Con más de una medición vigente en la toma (la lámina muestra la más reciente)',
  laminaCalculosSinEfecto:
    'Los cálculos sin efecto (reemplazados o con una entrada anulada) no van en la lámina; se conservan en el detalle de la toma.',
  laminaNoEntran: 'No entran en la lámina (están en el detalle de la toma)',
  laminaSeriesQueNoVan: 'Series que no van en la lámina',
  laminaListaIncompleta: 'La lista de cálculos llegó incompleta: puede faltar alguno.',
  laminaExplicacionDeResta:
    'La diferencia es una resta entre la primera y la última toma con dato, y se hace solo si comparten protocolo, método y unidad; si no, la tarjeta dice «No comparables». No califica el cambio, y una toma sin dato corta la línea.',
  laminaTomaNoCargo: 'No se pudo cargar una de las tomas.',
  laminaEvaluacionPedidaNoEsta: 'La toma pedida no está entre las registradas: se muestra la más reciente.',
  laminaImagen: 'Imagen de la lámina',
  laminaMedidasEnLaFigura: 'medidas ubicadas sobre la figura',
  laminaResultadosEnLaImagen: 'resultados calculados',
  laminaSeriesEnLaImagen: 'series con sus valores por toma',
  laminaDatosEnElDetalle: 'Los valores completos están en el detalle de cada toma.',

  // ─── Tomas y una medición (website del profesional; WP-ESCRITORIO-AREAS, parte 3; maquetas 22 y 29) ────
  tomas: 'Tomas',
  tomasRegistradas: (n: number): string => (n === 1 ? '1 registrada.' : `${numero(n)} registradas.`),
  unaTomaNoSeEdita: 'Una toma registrada no se edita: cada medición se corrige o se anula, y queda constancia.',
  prepararUnaToma: 'Preparar una toma',
  /**
   * La lectura de la toma en preparación falló (bloque 5 del encargo de consolidación): no se sabe si hay una. El botón
   * no dice ni «seguir» ni «preparar una nueva»: la preparación vuelve a leerla y muestra la que haya.
   */
  preparacionNoSeLeyo: 'No pudimos leer si hay una toma en preparación.',
  preparacionDeQue: 'la lectura de la toma en preparación',
  prepararOSeguirUnaToma: 'Preparar o seguir una toma',
  /** Hay una sola toma en preparación a la vez: el botón lo dice, para no abrir una ya empezada sin avisar. */
  hayUnaTomaEnPreparacion: (mediciones: number): string =>
    mediciones === 0 ? 'Hay una toma en preparación, todavía sin mediciones.' : `Hay una toma en preparación, con ${numero(mediciones)} ${mediciones === 1 ? 'medición' : 'mediciones'}.`,
  volverATomas: 'Tomas',
  elegirToma: 'Toma',
  registradaEl: 'registrada el',
  registradaPor: 'por',
  contextoDeLaToma: 'Contexto',
  leyendoLaToma: 'Leyendo la toma…',
  tomaNoCargo: 'No pudimos leer esta toma.',
  cadaUnoConSuMetodo: 'Cada uno, con su método. BE no elige uno.',
  verAnterioresSinEfecto: (n: number): string => (n === 1 ? 'Ver 1 anterior, sin efecto' : `Ver ${numero(n)} anteriores, sin efecto`),
  ocultarAnteriores: 'Ocultar los anteriores',
  anterioresSinEfecto: 'Anteriores, sin efecto',
  resultadosNoCargaron: 'No pudimos leer los resultados calculados de esta toma.',
  resultadosIncompletos: 'La lista de cálculos llegó incompleta: puede faltar algún resultado.',
  mediciones: 'Mediciones',
  elegiUnaMedicion: 'Elegí una para ver su historia, corregirla o anularla.',
  seTomo: 'Se tomó',
  historiaDeLaMedicion: 'Historia de esta medición',
  correccion: 'Corrección',
  porQueSeCorrigio: 'Por qué se corrigió',
  laCorregisteVos: 'La corregiste vos.',
  laAnulasteVos: 'La anulaste vos.',
  seConservaElOriginal: 'Se conserva: una corrección no lo borra.',
  sinCorrecciones: 'Sin correcciones: es el valor que se tomó.',
  anulacion: 'Anulación',
  porQueSeAnulo: 'Por qué se anuló',
  loQueCambioConLaCorreccion: 'Lo que cambió con la corrección',
  loQuePasoConLosResultados: 'Lo que pasó con los resultados',
  seVolvieronACalcular: (n: number): string =>
    n === 1
      ? 'Se volvió a calcular el resultado que usa esta medición. El anterior se conserva, sin efecto.'
      : `Se volvieron a calcular los ${numero(n)} resultados que usan esta medición. Los anteriores se conservan, sin efecto.`,
  antesDelCambio: 'antes',
  quedaronSinEfecto: (n: number): string =>
    n === 1 ? 'Un resultado que usaba esta medición quedó sin efecto y no se volvió a calcular.' : `${numero(n)} resultados que usaban esta medición quedaron sin efecto y no se volvieron a calcular.`,
  cambioSinAtribuir: (n: number): string =>
    n === 1
      ? 'Otro resultado que usa esta medición se volvió a calcular, y no se puede decir con qué valor había entrado.'
      : `Otros ${numero(n)} resultados que usan esta medición se volvieron a calcular, y no se puede decir con qué valor habían entrado.`,
  ningunResultadoCambio: 'Ningún resultado calculado de esta toma cambió por esta corrección.',
  ningunResultadoQuedoSinEfecto: 'Ningún resultado calculado de esta toma quedó sin efecto por esta anulación.',
  /** Lo mismo que `explicacionDeCalculoNoVigente`, dicho de varios: encabeza la lista de los anteriores. */
  explicacionDeAnterioresSinEfecto:
    'Dejaron de tener efecto: alguna de sus entradas se anuló, o los reemplazó un cálculo posterior. Se conservan porque son parte de la historia.',
  corregirConservaLaUnidad: 'Corregir pide el valor y el motivo, y conserva la unidad.',
  detalleDelResultado: 'Resultado calculado',
  calculadoEl: 'Calculado el',
  queSeCalculo: 'Qué se calculó',
} as const;

export const ETIQUETA_DE_CLASE_DE_DATO = {
  MEASURED: COPY_ANTROPOMETRIA.medido,
  REPORTED: COPY_ANTROPOMETRIA.informado,
  DERIVED: COPY_ANTROPOMETRIA.calculado,
} as const;

export const ETIQUETA_DE_ORIGEN = {
  DIRECT_CAPTURE: 'Medición del profesional',
  SELF_REPORTED: 'Lo informó la persona',
  CONTROLLED_IMPORT: 'Importado con procedencia',
} as const;

export const ETIQUETA_DE_CONDICION = {
  EFFECTIVE: COPY_ANTROPOMETRIA.vigente,
  ANNULLED: COPY_ANTROPOMETRIA.anulada,
} as const;

export const ETIQUETA_DE_REDONDEO = {
  HALF_UP: 'Medio hacia arriba',
  DOWN: 'Hacia abajo',
  UP: 'Hacia arriba',
} as const;

/**
 * Términos que no pueden aparecer en ningún texto de antropometría. Además de los de nutrición, acá se prohíben los
 * que insinúan que un hueco es un valor o que un derivado es un diagnóstico (INV-06-176/177; RF-048, RF-049).
 */
export const TERMINOS_PROHIBIDOS_DE_ANTROPOMETRIA: readonly string[] = [
  'diagnóstico',
  'diagnostico',
  'estimado automáticamente',
  'valor estimado en cero',
  'interpolado',
  'imputado',
  'se completó',
  'tendencia automática',
  'peso ideal',
  'sobrepeso',
  'obesidad',
  'bajo peso',
  'normal',
  'anormal',
  'score',
  'puntaje',
  'eliminar medición',
  'borrar medición',
];

/**
 * Lo que está prohibido es **presentar** un resultado como un diagnóstico, un juicio o un hueco completado. Decir
 * que algo **no** lo es no está prohibido: es justamente lo que pide RF-048 («no se presenta como diagnóstico ni
 * causalidad»). Por eso una aparición negada explícitamente no cuenta como hallazgo.
 */
const NEGACIONES = ['no es un ', 'no es una ', 'ni un ', 'ni una ', 'no constituye ', 'no son ', 'nunca es ', 'no se completan con ', 'no hay '];

/** Devuelve los términos prohibidos que aparecen en un texto (palabras completas para las cortas). */
export function terminosProhibidosDeAntropometriaEn(texto: string): string[] {
  const t = texto.toLowerCase();
  const negado = (termino: string): boolean => {
    const i = t.indexOf(termino);
    return i >= 0 && NEGACIONES.some((n) => t.slice(Math.max(0, i - n.length), i) === n);
  };
  return TERMINOS_PROHIBIDOS_DE_ANTROPOMETRIA.filter((p) => {
    const aparece = p.length <= 7 && /^[a-záéíóúñ]+$/.test(p) ? new RegExp(`(^|[^a-záéíóúñ])${p}([^a-záéíóúñ]|$)`).test(t) : t.includes(p);
    return aparece && !negado(p);
  });
}
