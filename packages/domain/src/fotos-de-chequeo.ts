/**
 * DL-235 (ratificada por Dirección el 2026-12-10; la función, aprobada el 2026-12-07 para la defensa del 18/12) · las fotos de chequeo: la
 * persona saca o sube, por fecha, hasta tres fotos de su cuerpo (frente, perfil y espalda) y elige compartirlas con un
 * profesional, con un consentimiento propio, aparte y por profesional. El profesional compara dos fechas de una misma pose,
 * lado a lado o con una cortina (RF-INF-08 y RF-INF-09; RN-INF-04 y RN-INF-06; RNF-INF-04 y RNF-INF-05).
 *
 * Lógica pura, sin base ni red: la usan la API (familia FCH), la APK y el website (`ComparadorDeFotos`). Lo que sostiene:
 * - **las poses y los límites**, una sola fuente para los tres;
 * - **qué se compara** (`comparacionInicial`, `elegirFecha`): dos chequeos que tienen la pose elegida, el más viejo y el
 *   más nuevo al entrar; tocar otra fecha la suma sin perder el orden «antes» y «después»;
 * - **la cortina con teclado** (`moverLaCortina`): flechas, Re Pág y Av Pág, Inicio y Fin, siempre de 0 a 100;
 * - **lo que pide un chequeo nuevo** (`problemasDelChequeo`): de una a tres fotos, sin repetir pose ni foto, con una fecha
 *   entre hoy y un año atrás;
 * - **los textos**, en español rioplatense, sin «cumplimiento», «adherencia» ni «volumen».
 *
 * Nada de esto mira la imagen: BE no analiza las fotos ni las manda a ninguna IA (legajo §23).
 */
import { diasEntreFechas } from './fechas-civiles';

// ─── Las poses ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Las tres poses, en el orden en que se sacan y se muestran. */
export const POSES_DE_CHEQUEO = ['FRONT', 'SIDE', 'BACK'] as const;
export type PoseDeChequeo = (typeof POSES_DE_CHEQUEO)[number];

/** Cómo se llama cada pose en pantalla. */
export const NOMBRE_DE_LA_POSE: Readonly<Record<PoseDeChequeo, string>> = { FRONT: 'Frente', SIDE: 'Perfil', BACK: 'Espalda' };

// ─── Los límites ────────────────────────────────────────────────────────────────────────────────────────────────────

export const LIMITES_DE_FOTOS_DE_CHEQUEO = {
  /** Cuántas fotos lleva un chequeo, como mucho: una por pose. */
  fotosPorChequeo: 3,
  /** Cuántos chequeos lista una lectura, del más nuevo al más viejo (más de dos años, uno por semana). */
  chequeosPorLectura: 120,
  /** Cuántas fotos pide como mucho un acceso del profesional (API-FCH-06): las de un informe. */
  fotosPorAcceso: 12,
  /** Hasta cuántos días atrás puede ser la fecha de un chequeo (una foto vieja de la galería). */
  diasHaciaAtras: 365,
  /**
   * El temporizador que se sugiere usar en la cámara del teléfono, en segundos. Para el 18/12 la app usa la cámara del
   * sistema (`expo-image-picker`), que BE no maneja: la guía dentro del visor y un temporizador propio piden `expo-camera`,
   * después de la entrega (decisión del 7/12).
   */
  temporizadorSegundos: 5,
  /** Cuánto se guarda una foto subida que ningún chequeo usa, antes de borrarla (la tarea programada). */
  horasDeUnaFotoSuelta: 24,
} as const;

// ─── El estado de una foto que alguien usó ──────────────────────────────────────────────────────────────────────────

/**
 * El estado de una foto que una revisión (o el comparador) nombra: disponible, o retirada. Retirada es borrada por la
 * persona, de un permiso que ella retiró o una que no existe: el profesional no distingue entre esas (RN-INF-04: lo que ya
 * no se puede ver queda como «no disponible», nunca reemplazado por otro dato).
 */
export const ESTADOS_DE_LA_FOTO_REFERIDA = ['AVAILABLE', 'WITHDRAWN'] as const;
export type EstadoDeLaFotoReferida = (typeof ESTADOS_DE_LA_FOTO_REFERIDA)[number];

// ─── El comparador ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Un chequeo, como lo necesita el comparador: su identificador, su fecha (`AAAA-MM-DD`) y las poses que tiene. */
export interface ChequeoParaComparar {
  readonly id: string;
  readonly fecha: string;
  readonly poses: readonly PoseDeChequeo[];
}

/** Los dos chequeos que se comparan: `antes` es el más viejo. `null` si no hay. */
export interface ParDeChequeos {
  readonly antes: string | null;
  readonly despues: string | null;
}

/** Los chequeos que tienen esa pose, del más viejo al más nuevo (a igual fecha, por id: el orden no salta). */
export function chequeosConLaPose(chequeos: readonly ChequeoParaComparar[], pose: PoseDeChequeo): ChequeoParaComparar[] {
  return chequeos.filter((c) => c.poses.includes(pose)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
}

/** Las poses que tienen al menos dos chequeos para comparar, en el orden de siempre. */
export function posesComparables(chequeos: readonly ChequeoParaComparar[]): PoseDeChequeo[] {
  return POSES_DE_CHEQUEO.filter((p) => chequeosConLaPose(chequeos, p).length >= 2);
}

/**
 * Al entrar, o al cambiar de pose: el más viejo y el más nuevo con esa pose. Si el par que se miraba sigue teniendo la
 * pose, se conserva (cambiar de Frente a Perfil no cambia las fechas). Con un solo chequeo, `despues` es ese y `antes`, nada.
 */
export function comparacionInicial(chequeos: readonly ChequeoParaComparar[], pose: PoseDeChequeo, anterior: ParDeChequeos | null = null): ParDeChequeos {
  const con = chequeosConLaPose(chequeos, pose);
  if (con.length === 0) return { antes: null, despues: null };
  const ids = new Set(con.map((c) => c.id));
  if (anterior?.antes && anterior.despues && anterior.antes !== anterior.despues && ids.has(anterior.antes) && ids.has(anterior.despues)) return ordenar(con, anterior.antes, anterior.despues);
  if (con.length === 1) return { antes: null, despues: con[0]!.id };
  return { antes: con[0]!.id, despues: con[con.length - 1]!.id };
}

function ordenar(con: readonly ChequeoParaComparar[], a: string, b: string): ParDeChequeos {
  const ia = con.findIndex((c) => c.id === a);
  const ib = con.findIndex((c) => c.id === b);
  return ia <= ib ? { antes: a, despues: b } : { antes: b, despues: a };
}

/**
 * Tocar una fecha: si ya es una de las dos, no cambia nada (siempre se comparan dos). Si es anterior a «antes», pasa a ser
 * «antes»; si no, reemplaza a «después». El resultado siempre queda en orden.
 */
export function elegirFecha(chequeos: readonly ChequeoParaComparar[], pose: PoseDeChequeo, actual: ParDeChequeos, id: string): ParDeChequeos {
  const con = chequeosConLaPose(chequeos, pose);
  const elegido = con.findIndex((c) => c.id === id);
  if (elegido < 0 || id === actual.antes || id === actual.despues) return actual;
  if (!actual.antes || !actual.despues) {
    const otro = actual.antes ?? actual.despues;
    return otro ? ordenar(con, otro, id) : { antes: null, despues: id };
  }
  const iAntes = con.findIndex((c) => c.id === actual.antes);
  return elegido < iAntes ? { antes: id, despues: actual.despues } : ordenar(con, actual.antes, id);
}

/** Los días entre dos fechas `AAAA-MM-DD`, sin signo. */
export const diasEntreChequeos = (a: string, b: string): number => Math.abs(diasEntreFechas(a, b));

/** Cuánto se mueve la cortina con cada tecla, en puntos de 0 a 100. */
export const PASOS_DE_LA_CORTINA = { flecha: 2, pagina: 10 } as const;

/**
 * La cortina con teclado (el divisor es un `slider`, WAI-ARIA): flechas, de a 2; Re Pág y Av Pág, de a 10; Inicio y Fin,
 * a los bordes. Devuelve `null` si la tecla no la mueve (y la página no se la come).
 */
export function moverLaCortina(valor: number, tecla: string): number | null {
  const v = Number.isFinite(valor) ? valor : 50;
  const nuevo = (() => {
    switch (tecla) {
      case 'ArrowLeft':
      case 'ArrowDown':
        return v - PASOS_DE_LA_CORTINA.flecha;
      case 'ArrowRight':
      case 'ArrowUp':
        return v + PASOS_DE_LA_CORTINA.flecha;
      case 'PageDown':
        return v - PASOS_DE_LA_CORTINA.pagina;
      case 'PageUp':
        return v + PASOS_DE_LA_CORTINA.pagina;
      case 'Home':
        return 0;
      case 'End':
        return 100;
      default:
        return null;
    }
  })();
  return nuevo === null ? null : Math.min(100, Math.max(0, nuevo));
}

// ─── Un chequeo nuevo ───────────────────────────────────────────────────────────────────────────────────────────────

/** Lo que pide la persona al guardar un chequeo, con sus fotos ya subidas (API-MED-01 y 02). */
export interface ChequeoNuevo {
  readonly takenOn: string;
  readonly photos: readonly { readonly pose: PoseDeChequeo; readonly mediaId: string }[];
}

/**
 * Lo que tiene mal un chequeo nuevo, con su ruta, para el 422 (vacío: está bien). `hoy` es el día de la persona
 * (`AAAA-MM-DD`). La fecha no puede ser futura ni de más de un año atrás; las fotos, de una a tres, una por pose y sin
 * repetir la misma foto.
 */
export function problemasDelChequeo(pedido: ChequeoNuevo, hoy: string): { readonly code: string; readonly path: string }[] {
  const problemas: { code: string; path: string }[] = [];
  const dias = diasEntreFechas(pedido.takenOn, hoy);
  if (dias < 0) problemas.push({ code: 'CHECK_IN_DATE_IN_THE_FUTURE', path: 'takenOn' });
  else if (dias > LIMITES_DE_FOTOS_DE_CHEQUEO.diasHaciaAtras) problemas.push({ code: 'CHECK_IN_DATE_TOO_OLD', path: 'takenOn' });
  const poses = new Set<string>();
  const medios = new Set<string>();
  pedido.photos.forEach((f, i) => {
    if (poses.has(f.pose)) problemas.push({ code: 'CHECK_IN_POSE_REPEATED', path: `photos[${i}].pose` });
    if (medios.has(f.mediaId.toLowerCase())) problemas.push({ code: 'MEDIA_REFERENCE_REPEATED', path: `photos[${i}].mediaId` });
    poses.add(f.pose);
    medios.add(f.mediaId.toLowerCase());
  });
  return problemas;
}

/** Las poses de un chequeo, en el orden de siempre. */
export const posesEnOrden = <T extends { readonly pose: PoseDeChequeo }>(fotos: readonly T[]): T[] =>
  [...fotos].sort((a, b) => POSES_DE_CHEQUEO.indexOf(a.pose) - POSES_DE_CHEQUEO.indexOf(b.pose));

// ─── Los textos ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const COPY_FOTOS_DE_CHEQUEO = {
  titulo: 'Fotos de chequeo',
  /** La entrada en «Mi evolución». */
  entrada: 'Tus fotos de frente, de perfil y de espalda, por fecha. Para ver cómo cambia tu cuerpo.',
  verTusFotos: 'Ver tus fotos de chequeo',
  nuevoChequeo: 'Nuevo chequeo',
  sinChequeos: 'Todavía no tenés fotos de chequeo. Sacá tu primer chequeo: de frente, de perfil y de espalda, con la misma guía cada vez.',
  necesitaA3: 'Para ver y guardar tus fotos de chequeo hace falta tu consentimiento de datos de salud.',
  noDisponible: 'Las fotos de chequeo no están disponibles por ahora.',
  privadas: 'Son privadas: las ves vos y, solo si se las compartís, el profesional que elijas. Nunca van en avisos ni en el correo, ni a ninguna IA.',
  /** Quién las ve hoy. */
  lasVe: (nombres: string) => `Las ve: ${nombres}.`,
  noLasVeNadie: 'Hoy no las ve ningún profesional.',
  compartirDesdeQuienVeQue: 'Para compartirlas con un profesional, andá a «Quién ve qué», en tu Perfil.',
  irAQuienVeQue: 'Ir a «Quién ve qué»',
  chequeoDel: (dia: string) => `Chequeo del ${dia}`,
  fotosDelChequeo: (n: number) => (n === 1 ? '1 foto' : `${n} fotos`),
  /** DL-246: la tarjeta de Inicio, cuando toca (nunca hubo un chequeo, o el último fue hace 14 días o más). */
  inicio: {
    primero: 'Sacá tu primer chequeo: de frente, de perfil y de espalda. Así ves cómo cambia tu cuerpo con el tiempo.',
    ultimo: (dia: string, dias: number) => `Tu último chequeo fue el ${dia}, hace ${dias} días.`,
    ahoraNo: 'Ahora no',
  },
  /** La captura, pose por pose. */
  paso: (i: number, de: number, pose: string) => `${pose} · foto ${i} de ${de}`,
  guia: {
    FRONT: 'Parate de frente, con los brazos un poco separados del cuerpo. Ubicate dentro de la guía.',
    SIDE: 'Parate de perfil, con los brazos al costado. Ubicate dentro de la guía.',
    BACK: 'Parate de espalda, con los brazos un poco separados del cuerpo. Ubicate dentro de la guía.',
  } satisfies Readonly<Record<PoseDeChequeo, string>>,
  consejo: 'Con la misma luz, la misma ropa y la misma distancia cada vez, las fotos se comparan mejor.',
  abrirLaCamara: 'Abrir la cámara',
  desdeLaGaleria: 'Elegir de la galería',
  saltear: 'Saltear esta pose',
  abriendoLaCamara: 'Abriendo la cámara…',
  laCamaraNoTieneGuia: 'En la cámara del teléfono la guía no se ve: mirala acá antes, y después revisá la foto con la guía encima.',
  /** Para sacársela sin ayuda: el temporizador de la cámara del teléfono (BE no lo maneja). */
  consejoDelTemporizador: (s: number) => `Si te la sacás solo, apoyá el teléfono y usá el temporizador de su cámara (por ejemplo, ${s} segundos).`,
  /**
   * Pedido de Elián del 21/12: la guía es la figura de Antropometría (la de mujer o la de hombre, según el perfil), y se
   * puede ocultar. Para qué está, dicho en pantalla: no mide nada ni se guarda con la foto.
   */
  paraQueLaSilueta: 'La silueta es solo una guía para pararte igual cada vez: no mide nada y no se guarda con la foto.',
  ocultarLaSilueta: 'Ocultar la silueta',
  mostrarLaSilueta: 'Mostrar la silueta',
  /** De una foto de la galería: la silueta va chica, arriba, como referencia (la foto puede tener otro encuadre). */
  siluetaDeReferencia: 'Arriba, la silueta de referencia: compará la pose con la de tu foto.',
  revisar: '¿Quedaste dentro de la guía?',
  usarEsta: 'Usar esta foto',
  otraVez: 'Sacarla otra vez',
  fecha: 'Fecha del chequeo',
  hoy: 'Hoy',
  guardar: 'Guardar el chequeo',
  guardando: 'Guardando tus fotos…',
  guardado: 'Listo: quedó guardado tu chequeo.',
  faltaUnaFoto: 'Sacá o elegí al menos una foto.',
  noSeGuardo: 'No pudimos guardar el chequeo. Probá de nuevo.',
  noSeAbrio: 'No se pudo abrir la foto. Probá de nuevo.',
  permisoDeCamara: 'Para sacar la foto, BE necesita usar la cámara. Podés darle permiso en los ajustes del teléfono.',
  permisoDeGaleria: 'Para elegir la foto, BE necesita ver tus fotos. Podés darle permiso en los ajustes del teléfono.',
  /** Borrar. */
  borrarChequeo: 'Borrar el chequeo',
  borrarFoto: 'Borrar esta foto',
  confirmarBorrarChequeo: '¿Borramos este chequeo?',
  confirmarBorrarFoto: '¿Borramos esta foto?',
  explicarBorrar: 'Se borra el archivo de verdad: no se puede recuperar. Si un profesional la usó en una revisión, ahí va a decir «foto retirada».',
  siBorrar: 'Sí, borrar',
  noBorrar: 'No',
  borrado: 'Listo: lo borramos.',
  noSeBorro: 'No pudimos borrarlo. Probá de nuevo.',
  /** Accesibilidad. */
  fotoDe: (pose: string, dia: string) => `Foto de ${pose.toLowerCase()}, del ${dia}`,
  sinFoto: (pose: string) => `Sin foto de ${pose.toLowerCase()}`,
  guiaParaLeer: (pose: string) => `Guía de pose: ${pose.toLowerCase()}. Una silueta para ubicarte en el mismo lugar cada vez.`,
  /** Con la figura de Antropometría: cuál se ve («de mujer», «de hombre»); sin ella, un contorno simple. */
  guiaConFiguraParaLeer: (pose: string, figura: 'mujer' | 'hombre' | null) =>
    `Guía de pose: ${pose.toLowerCase()}. ${figura ? `La silueta de una figura de ${figura}` : 'Un contorno simple'}, para ubicarte en el mismo lugar cada vez.`,
  /** Compartir (lo que dice «Quién ve qué»). */
  interruptor: 'Tus fotos de chequeo',
  linea: (nombre: string) => `Tus fotos de chequeo, para ${nombre}: para comparar cómo cambia tu cuerpo entre dos fechas.`,
  /** El comparador del profesional. */
  comparar: {
    eyebrow: 'Comparar dos chequeos',
    titulo: (nombre: string) => `Fotos de chequeo de ${nombre}`,
    tituloCorto: 'Fotos de chequeo',
    pose: 'Pose',
    como: 'Cómo comparar',
    ladoALado: 'Lado a lado',
    cortina: 'Cortina',
    comparando: (a: string, b: string, dias: number) => `Comparando ${a} con ${b} · ${dias === 1 ? '1 día' : `${dias} días`}`,
    chequeos: 'Chequeos',
    elegiDos: 'Elegí dos. Las fotos se sacaron con la misma guía de pose.',
    antes: (dia: string) => `Antes · ${dia}`,
    despues: (dia: string) => `Después · ${dia}`,
    moverLaCortina: 'Mover la cortina',
    cortinaValor: (n: number) => `Cortina en ${Math.round(n)} de 100: a la derecha, la foto de después`,
    unSoloChequeo: 'Con esta pose hay un solo chequeo: cuando haya otro, se pueden comparar.',
    sinPose: 'No hay fotos de esta pose.',
    sinCompartir: 'No hay fotos de chequeo para mostrar.',
    fotoRetirada: 'Foto retirada',
    fotoRetiradaDetalle: 'La persona la borró o dejó de compartirla.',
    cargando: 'Cargando las fotos…',
    noSeCargaron: 'No se pudieron cargar las fotos.',
    /** DL-235 en el informe: con el acceso de hoy no se puede mostrar (sin el permiso, como si no hubiera chequeos). */
    noDisponible: 'No disponible: con el acceso de hoy no se puede mostrar.',
    reintentar: 'Reintentar',
    cuidado: 'Cuidado de las fotos',
    cuidados: [
      'La persona elige compartirlas, con un consentimiento propio y aparte del resto.',
      'Las ven solo la persona y vos; nunca van en avisos ni en el correo.',
      'La persona las puede borrar cuando quiera, y en el informe queda «foto retirada».',
      'No se usan con ninguna IA.',
    ],
    compartidasDesde: (dia: string) => `Te las comparte desde el ${dia}.`,
    ladoALadoParaLeer: (a: string, b: string) => `Dos fotos lado a lado: a la izquierda, la del ${a}; a la derecha, la del ${b}.`,
    cortinaParaLeer: (a: string, b: string) => `Dos fotos superpuestas con una cortina: a la izquierda de la cortina, la del ${a}; a la derecha, la del ${b}.`,
  },
  /**
   * Pedido de Dirección del 2026-12-10: las fotos reales en el informe de revisión, comparables y con cortina. En el armado,
   * la presentación y el PDF (DL-237, regla 3: no van en el recap).
   */
  informe: {
    agregar: 'Fotos',
    nombreDelHallazgo: 'Fotos de chequeo',
    eyebrow: 'Hallazgo · fotos de chequeo',
    faltanDos: 'Para comparar, hacen falta dos chequeos con la misma pose.',
    sinCompartir: 'La persona no te compartió sus fotos de chequeo: no se pueden sumar al informe.',
    enElPdf: 'En el PDF, las dos fotos van lado a lado.',
    // Revisión del PR 397: la comparación guardada no se cambia sola, y un error no es lo mismo que no tenerlas.
    ladoRetirado: 'Una de las fotos de esta comparación ya no está: se ve «foto retirada». Elegí otras si querés.',
    elegirOtras: 'Elegir otras fotos',
    noSeLeyeron: 'No pudimos traer las fotos.',
  },
} as const;

/** Todos los textos que se muestran, armados con valores de prueba: para las pruebas de vocabulario. */
export function textosDeFotosDeChequeo(): readonly string[] {
  const C = COPY_FOTOS_DE_CHEQUEO;
  const K = C.comparar;
  return [
    C.titulo, C.entrada, C.verTusFotos, C.nuevoChequeo, C.sinChequeos, C.necesitaA3, C.noDisponible, C.privadas, C.lasVe('Lic. Sofía Paz'), C.noLasVeNadie, C.compartirDesdeQuienVeQue, C.irAQuienVeQue,
    C.chequeoDel('4/12/2026'), C.fotosDelChequeo(1), C.fotosDelChequeo(3), C.inicio.primero, C.inicio.ultimo('20/11/2026', 24), C.inicio.ahoraNo, C.paso(1, 3, 'Frente'), ...Object.values(C.guia), C.consejo, C.abrirLaCamara,
    C.desdeLaGaleria, C.saltear, C.abriendoLaCamara, C.laCamaraNoTieneGuia, C.consejoDelTemporizador(5), C.paraQueLaSilueta, C.ocultarLaSilueta, C.mostrarLaSilueta, C.siluetaDeReferencia, C.revisar, C.usarEsta, C.otraVez,
    C.fecha, C.hoy, C.guardar, C.guardando, C.guardado, C.faltaUnaFoto, C.noSeGuardo, C.noSeAbrio, C.permisoDeCamara, C.permisoDeGaleria, C.borrarChequeo, C.borrarFoto,
    C.confirmarBorrarChequeo, C.confirmarBorrarFoto, C.explicarBorrar, C.siBorrar, C.noBorrar, C.borrado, C.noSeBorro, C.fotoDe('Frente', '4/12/2026'), C.sinFoto('Perfil'),
    C.guiaParaLeer('Espalda'), C.guiaConFiguraParaLeer('Frente', 'mujer'), C.guiaConFiguraParaLeer('Perfil', null), C.interruptor, C.linea('Lic. Sofía Paz'),
    K.eyebrow, K.titulo('Carolina'), K.tituloCorto, K.pose, K.como, K.ladoALado, K.cortina, K.comparando('6 nov', '4 dic', 28), K.comparando('3 dic', '4 dic', 1), K.chequeos, K.elegiDos,
    K.antes('6 nov'), K.despues('4 dic'), K.moverLaCortina, K.cortinaValor(50), K.unSoloChequeo, K.sinPose, K.sinCompartir, K.fotoRetirada, K.fotoRetiradaDetalle, K.cargando,
    K.noSeCargaron, K.noDisponible, K.reintentar, K.cuidado, ...K.cuidados, K.compartidasDesde('4/12/2026'), K.ladoALadoParaLeer('6 nov', '4 dic'), K.cortinaParaLeer('6 nov', '4 dic'),
    ...Object.values(C.informe),
    ...POSES_DE_CHEQUEO.map((p) => NOMBRE_DE_LA_POSE[p]),
  ];
}
