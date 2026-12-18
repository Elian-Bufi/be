/**
 * WP-COMPARTIR (DEUDA_LEGAJO DL-176) · los textos de la pantalla única de consentimiento, de la tarjeta para quien ya tiene
 * vínculos y de lo que suma «Quién ve qué». En español rioplatense, con las reglas de siempre:
 * - **ubicar, nunca calificar**; sin «asesorado», «cumplimiento», «adherencia», «racha» ni «puntaje», y sin «%»;
 * - **10-B04:** ningún texto dice que alguien «puede ver todos tus datos»; cada línea dice qué, de quién, para quién y para
 *   qué. «Aceptar y compartir» es el botón de esta pantalla, la del consentimiento: el vínculo se acepta antes, aparte, con
 *   «Aceptar vínculo» (10-B04 prohíbe «Aceptar y compartir datos» al aceptar el vínculo porque fusiona vínculo y B2; acá no
 *   se fusionan, DL-176 lo registra);
 * - **la persona decide:** lo que se retira, se retira desde ese momento, y las notas privadas de los profesionales nunca se
 *   comparten.
 */
import { ETIQUETA_DE_ALCANCE, type Alcance } from './alcance';

const area = (a: Alcance): string => ETIQUETA_DE_ALCANCE[a];

/** «Lic. Paz», «Lic. Paz y Prof. Ruiz», «Lic. Paz, Prof. Ruiz y Lic. Gómez». */
export function enumerarNombres(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

export const COPY_COMPARTIR = {
  // ── La pantalla única (al aceptar el vínculo, o al revisarlo) ──
  titulo: (nombre: string) => `Qué compartís con ${nombre}`,
  /** Qué ve y para qué, en pocas líneas (Ley 25.326, art. 5: libre, expreso e informado). */
  intro: (nombre: string, a: Alcance) =>
    `${nombre} te va a acompañar en ${area(a)}. Para eso necesita ver tus datos de ${area(a)}. Y para planificar teniendo en cuenta todo lo tuyo, sirve que vea el resumen y el plan vigente de tus otras áreas, y que tus otros profesionales vean lo de ${area(a)}.`,
  /** DL-243: la pantalla al aceptar varias áreas del mismo profesional (un grupo de invitaciones), con las áreas en lista. */
  introDeVariasAreas: (nombre: string, areas: readonly Alcance[]) => {
    const lista = enumerarNombres(areas.map(area));
    return `${nombre} te va a acompañar en ${lista}. Para eso necesita ver tus datos de ${lista}. Y para planificar teniendo en cuenta todo lo tuyo, sirve que vea el resumen y el plan vigente de tus otras áreas, y que tus otros profesionales vean lo de ${lista}.`;
  },
  introDeTodo: 'Para que tus profesionales planifiquen teniendo en cuenta todo lo tuyo, sirve que cada uno vea el resumen y el plan vigente de tus otras áreas.',
  loQueCompartis: 'Lo que vas a compartir',
  yaLoCompartis: 'Lo que ya compartís',
  nuncaSeComparte: 'Las notas privadas de tus profesionales nunca se comparten.',
  podesRetirar: 'Podés retirar cada cosa cuando quieras en «Quién ve qué», en tu Perfil: deja de verse desde ese momento, y no se borra nada.',
  alTocar: 'Al tocar «Aceptar y compartir» aceptás los textos de lo que compartís:',
  losTextos: 'Los textos completos',
  propuestos: 'Algunos textos son propuestas, pendientes de validación jurídica.',
  aceptarYCompartir: 'Aceptar y compartir',
  /** En «Elegir qué compartir», con lo que quedó marcado. */
  compartirLoElegido: 'Aceptar y compartir lo elegido',
  elegir: 'Elegir qué compartir',
  ahoraNo: 'Ahora no',
  nadaElegido: 'No elegiste nada para compartir. Podés volver cuando quieras desde el vínculo o desde «Quién ve qué».',
  compartiendo: 'Compartiendo…',
  /** Lo que se dice a la vista de cada cosa: qué, de quién, para quién y para qué. */
  linea: {
    /** DL-239: lo que pasa sin esto va en `sinEsto.HEALTH_DATA`, debajo de la casilla desmarcada (no dos veces). */
    HEALTH_DATA: 'Tus datos de salud en BE: que BE los guarde y los use para acompañarte.',
    /** DL-239: dice que también habilita los formularios, que no tienen un permiso propio (dependen de esto y del A3). */
    AREA_CONSENT: (nombre: string, a: Alcance, finalidad: string) =>
      `Tus datos de ${area(a)}, para ${nombre}: para ${finalidad.toLowerCase()}. Incluye responder los formularios que te mande ${nombre}.`,
    SUMMARY: (para: string, a: Alcance, de: string, conPlan: boolean) => (conPlan ? `El resumen y el plan vigente de ${area(a)} (de ${de}), para ${para}.` : `El resumen de ${area(a)} (de ${de}), para ${para}.`),
    PREVIOUS_HISTORY: (nombre: string, a: Alcance) => `Tu historia anterior de ${area(a)}, para ${nombre}: lo que pasó antes en ${area(a)} con otros profesionales.`,
    /** DL-239: se ofrecen siempre, aunque todavía no cargaste ninguno, y valen para lo que cargues después. */
    HABITS: (nombre: string) => `Tus hábitos y tu registro diario, para ${nombre}: también lo que cargues más adelante.`,
    /** DL-235: con su permiso propio, que nunca viene marcado. */
    CHECK_IN_PHOTOS: (nombre: string) => `Tus fotos de chequeo, para ${nombre}: para comparar cómo cambia tu cuerpo entre dos fechas.`,
    /** DL-239: la evidencia visual de DL-125 (la foto de «Comí algo diferente»), que nunca viene marcada. */
    VISUAL_EVIDENCE: (nombre: string) => `Las fotos de tus comidas, para ${nombre}: las que subas al registrar una comida, por ejemplo una diferente a la del plan.`,
  },
  /**
   * DL-239 · lo que pasa si no se da cada cosa, en criollo y concreto: se dice debajo de cada casilla desmarcada y en «Lo que
   * no compartís por ahora». Ninguna culpa ni apuro: es lo que el profesional no va a poder hacer.
   */
  sinEsto: {
    HEALTH_DATA: 'Sin esto, ningún profesional puede ver tus datos de salud ni trabajar con ellos, y lo demás no se puede compartir.',
    AREA_CONSENT: (nombre: string, a: Alcance) => `Sin esto, ${nombre} no puede ver tus datos de ${area(a)} ni mandarte formularios para responder.`,
    SUMMARY: (para: string, a: Alcance) => `Sin esto, ${para} planifica sin ver lo que hacés en ${area(a)}.`,
    PREVIOUS_HISTORY: (nombre: string, a: Alcance) => `Sin esto, ${nombre} no ve lo que pasó antes en ${area(a)} con otros profesionales.`,
    HABITS: (nombre: string) => `Sin esto, ${nombre} no ve tus hábitos ni tu registro diario.`,
    CHECK_IN_PHOTOS: (nombre: string) => `Sin esto, ${nombre} no puede comparar tus fotos de chequeo.`,
    VISUAL_EVIDENCE: (nombre: string) => `Sin esto, ${nombre} no ve las fotos de tus comidas.`,
  },
  /** DL-239: lo ofrecido que queda sin marcar, a la vista con lo que pasa sin cada cosa. */
  loQueNoCompartis: 'Lo que no compartís por ahora',
  /**
   * DL-239 · si queda afuera lo que hace falta para trabajar (el A3 o la autorización del área), o con «Ahora no»: que el
   * profesional no va a poder trabajar con tus datos hasta que los compartas, y el camino para hacerlo después.
   */
  sinTrabajar: {
    titulo: (nombre: string | null) => (nombre ? `${nombre} todavía no va a poder trabajar con tus datos` : 'Tus profesionales todavía no van a poder trabajar con tus datos'),
    faltaLaSalud: 'Falta tu consentimiento de datos de salud.',
    faltaElArea: (areas: string) => `Falta compartir tus datos de ${areas}.`,
    /**
     * El lugar real (corrección de la revisión del PR 396): «Quién ve qué» no cambia ni el A3 ni el B2. El A3 está en
     * Privacidad; el B2, en el vínculo, que vuelve a abrir esta misma pantalla. El aviso suma un botón que la abre.
     */
    camino: 'Lo podés compartir cuando quieras desde esta misma pantalla, que también se abre desde el vínculo con tu profesional.',
    /** El botón del aviso: abre esta misma pantalla de permisos para ese vínculo. */
    compartirLoQueFalta: 'Compartir lo que falta',
  },
  /**
   * Los caminos del website (pedido de Dirección del 2026-12-10): ahí no hay «Quién ve qué»; cada cosa se retira o se
   * completa desde el vínculo, en Vínculos, y el consentimiento de datos de salud, en Privacidad. Los de la APK son
   * `podesRetirar`, `listoDetalle` y `sinTrabajar.camino` (los elige `caminosDe` en `permisos-del-vinculo.ts`).
   */
  web: {
    podesRetirar: 'Podés retirar cada cosa cuando quieras desde el vínculo, en Vínculos, y tu consentimiento de datos de salud desde Privacidad: deja de verse desde ese momento, y no se borra nada.',
    listoDetalle: 'Lo podés cambiar cuando quieras desde el vínculo, en Vínculos, y tu consentimiento de datos de salud desde Privacidad.',
    caminoSinTrabajar: 'Lo podés hacer cuando quieras: tu consentimiento de datos de salud, en Privacidad, y lo de cada área, desde su vínculo, en Vínculos.',
  },
  /** DL-239: «Ahora no» primero avisa qué pasa, y recién después sale sin compartir nada. */
  ahoraNoAviso: {
    seguir: 'Seguir sin compartir',
  },
  /** DL-239: lo que pide la autorización de su área (las fotos de tus comidas) sin ella marcada. */
  pideElB2: (nombre: string) => `Para compartir esto hace falta compartir tus datos de Nutrición con ${nombre}.`,
  desde: (dia: string) => `Desde el ${dia}`,
  /** Lo que pide el A3 sin el A3 elegido: se dice al lado, sin esconderlo. */
  pideElA3: 'Para compartir esto hace falta tu consentimiento de datos de salud.',
  /** La etiqueta de cada interruptor para TalkBack: qué, y si queda compartido. */
  interruptorParaLeer: (linea: string, marcado: boolean) => `${linea} ${marcado ? 'Se comparte.' : 'No se comparte.'}`,
  sugerenciaDelInterruptor: (marcado: boolean) => (marcado ? 'Tocá para no compartirlo' : 'Tocá para compartirlo'),
  listo: 'Listo: quedó registrado lo que compartís.',
  listoDetalle: 'Lo podés cambiar cuando quieras en «Quién ve qué», en tu Perfil.',
  irAQuienVeQue: 'Ir a «Quién ve qué»',
  verVinculo: 'Ver vínculo',
  cambioAntes: 'Algo cambió mientras lo mirabas. Actualizá la vista y probá de nuevo.',
  actualizar: 'Actualizar',
  noSePudo: 'No se pudo guardar. Probá de nuevo.',
  vinculoNoAceptado: 'Este vínculo no está aceptado: por ahora no hay nada para compartir.',
  nadaPendiente: 'Ya compartís todo lo que se puede compartir desde acá.',

  // ── La tarjeta única, para quien ya tiene vínculos ──
  tarjeta: {
    titulo: 'Compartí lo tuyo entre tus profesionales',
    cuerpo: 'Con el resumen y el plan de tus otras áreas, cada profesional planifica teniendo en cuenta todo lo tuyo. Vos elegís, y lo podés cambiar cuando quieras.',
    compartirTodo: 'Compartir todo con tus profesionales',
    ahoraNo: 'Ahora no',
  },

  // ── «Quién ve qué» ──
  queVeDeOtrasAreas: 'Lo que ve de tus otras áreas',
  interruptorDeResumen: (a: Alcance, conPlan: boolean) => (conPlan ? `El resumen y el plan de ${area(a)}` : `El resumen de ${area(a)}`),
  interruptorDeHabitos: 'Tus hábitos',
  /** DL-235. */
  interruptorDeFotos: 'Tus fotos de chequeo',
  /** DL-239: las fotos de tus comidas, que también se retiran desde «Quién ve qué». */
  interruptorDeEvidencia: 'Las fotos de tus comidas',
  /** DL-246: el rótulo de las fotos de chequeo y las de tus comidas, juntas (sin repetir el nombre de la fila de abajo). */
  rotuloDeFotos: 'Tus fotos',
  /** DL-246: en «Fotos de chequeo», compartirlas desde ahí, con un botón por profesional. */
  fotosDeChequeo: {
    lasVe: (nombre: string, dia: string) => `${nombre} las ve desde el ${dia}.`,
    noLasVe: (nombre: string) => `${nombre} todavía no las ve.`,
    compartirCon: (nombre: string) => `Compartir con ${nombre}`,
    dejarDeCompartirCon: (nombre: string) => `Dejar de compartir con ${nombre}`,
  },
  loVe: (dia: string) => `Lo ve desde el ${dia}`,
  noLoVe: 'No lo ve',
  retirando: 'Dejando de compartir…',
  confirmarRetiro: {
    titulo: 'Dejar de compartir',
    cuerpo: (que: string, nombre: string) => `${nombre} deja de ver ${que} desde ahora. No se borra nada, y lo podés volver a compartir cuando quieras.`,
    confirmar: 'Dejar de compartir',
  },
  confirmarDar: {
    titulo: 'Compartir',
    /** DL-246: por capas; el texto entero va plegado debajo, en `leerCompleto`. */
    leeAntes: 'Al tocar «Sí, compartir» aceptás este texto:',
    leerCompleto: 'Leer el texto completo',
    confirmar: 'Sí, compartir',
    cancelar: 'Ahora no',
  },
  pedidos: {
    titulo: 'Pedidos para responder',
    deUnPlan: (nombre: string, a: Alcance, desde: Alcance) => `${nombre} te pidió ver el resumen y el plan de ${area(a)}, para acompañarte en ${area(desde)}.`,
    deHabitos: (nombre: string, desde: Alcance) => `${nombre} te pidió ver tus hábitos, para acompañarte en ${area(desde)}.`,
    si: 'Sí, compartir',
    ahoraNo: 'Ahora no',
    respondido: 'Listo: quedó registrada tu respuesta.',
  },
} as const;

/** Todos los textos que se muestran, armados con valores de prueba: para las pruebas de vocabulario. */
export function textosDeCompartir(): readonly string[] {
  const C = COPY_COMPARTIR;
  const areas: Alcance[] = ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'];
  return [
    C.introDeTodo, C.loQueCompartis, C.yaLoCompartis, C.nuncaSeComparte, C.podesRetirar, C.alTocar, C.losTextos, C.propuestos, C.aceptarYCompartir, C.compartirLoElegido,
    C.elegir, C.ahoraNo, C.nadaElegido, C.compartiendo, C.linea.HEALTH_DATA, C.linea.HABITS('Lic. Sofía Paz'), C.desde('3/11/2026'), C.pideElA3,
    C.interruptorParaLeer('Tus hábitos, para Lic. Sofía Paz.', true), C.interruptorParaLeer('Tus hábitos, para Lic. Sofía Paz.', false), C.sugerenciaDelInterruptor(true), C.sugerenciaDelInterruptor(false),
    C.listo, C.listoDetalle, C.irAQuienVeQue, C.verVinculo, C.cambioAntes, C.actualizar, C.noSePudo, C.vinculoNoAceptado, C.nadaPendiente,
    ...Object.values(C.tarjeta), C.queVeDeOtrasAreas, C.interruptorDeHabitos, C.interruptorDeFotos, C.interruptorDeEvidencia, C.rotuloDeFotos,
    C.fotosDeChequeo.lasVe('Lic. Sofía Paz', '3/11/2026'), C.fotosDeChequeo.noLasVe('Lic. Sofía Paz'), C.fotosDeChequeo.compartirCon('Lic. Sofía Paz'), C.fotosDeChequeo.dejarDeCompartirCon('Lic. Sofía Paz'), C.linea.CHECK_IN_PHOTOS('Lic. Sofía Paz'), C.loVe('3/11/2026'), C.noLoVe, C.retirando,
    // DL-239.
    C.linea.VISUAL_EVIDENCE('Lic. Sofía Paz'), C.sinEsto.HEALTH_DATA, C.sinEsto.HABITS('Lic. Sofía Paz'), C.sinEsto.CHECK_IN_PHOTOS('Lic. Sofía Paz'), C.sinEsto.VISUAL_EVIDENCE('Lic. Sofía Paz'),
    C.loQueNoCompartis, C.sinTrabajar.titulo('Lic. Sofía Paz'), C.sinTrabajar.titulo(null), C.sinTrabajar.faltaLaSalud, C.sinTrabajar.faltaElArea('Nutrición y Entrenamiento'), C.sinTrabajar.camino, C.sinTrabajar.compartirLoQueFalta,
    C.ahoraNoAviso.seguir, C.pideElB2('Lic. Sofía Paz'), ...Object.values(C.web),
    C.confirmarRetiro.titulo, C.confirmarRetiro.cuerpo('tus hábitos', 'Lic. Sofía Paz'), C.confirmarRetiro.confirmar,
    C.confirmarDar.titulo, C.confirmarDar.leeAntes, C.confirmarDar.leerCompleto, C.confirmarDar.confirmar, C.confirmarDar.cancelar,
    C.pedidos.titulo, C.pedidos.si, C.pedidos.ahoraNo, C.pedidos.respondido, enumerarNombres(['Lic. Paz', 'Prof. Ruiz', 'Lic. Gómez']),
    ...areas.flatMap((a) => [
      C.titulo('Lic. Sofía Paz'),
      C.intro('Lic. Sofía Paz', a),
      C.linea.AREA_CONSENT('Lic. Sofía Paz', a, 'Acompañamiento nutricional'),
      C.linea.SUMMARY('Prof. Ruiz', a, 'Lic. Sofía Paz', true),
      C.linea.SUMMARY('Prof. Ruiz', a, 'Lic. Sofía Paz', false),
      C.linea.PREVIOUS_HISTORY('Lic. Sofía Paz', a),
      C.sinEsto.AREA_CONSENT('Lic. Sofía Paz', a),
      C.sinEsto.SUMMARY('Prof. Ruiz', a),
      C.sinEsto.PREVIOUS_HISTORY('Lic. Sofía Paz', a),
      C.interruptorDeResumen(a, true),
      C.interruptorDeResumen(a, false),
      C.pedidos.deUnPlan('Prof. Ruiz', a, 'ENTRENAMIENTO'),
      C.pedidos.deHabitos('Prof. Ruiz', a),
    ]),
  ];
}
