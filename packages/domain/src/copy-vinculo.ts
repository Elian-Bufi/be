/**
 * Copy de WP-03, compartido por el website y el APK (10-B11:51). Literal de 10-B04 (vínculo y consentimiento) y 10-B02
 * (A3), con la cita al lado. Donde el 10 no tiene copy, mensajes neutrales sin códigos técnicos (DEUDA_LEGAJO DL-024).
 *
 * Prohibido (10-B04 §44-§46; 10-B02; 10-B10):
 * - «Aceptar y compartir datos» y «Ahora [Profesional] puede ver todos tus datos»;
 * - «Bloquear profesional», «Eliminar datos», «Restaurar acceso» y «Escribí FINALIZAR»;
 * - `B2=true`, `PDP=DENY`, `SCOPE_MISMATCH` y cualquier código interno;
 * - «Paciente», «modo lectura histórica» y «Datos ocultos: …».
 */
export const COPY_VINCULO = {
  // ─── Solicitud y aceptación (10-B04 §7-§9) ──────────────────────────────────────────────────
  /** 10-B04:250-251. */
  detalleDeSolicitud: 'Esta solicitud propone iniciar un vínculo profesional. Aceptar el vínculo no autoriza todavía el acceso a tus datos.',
  /** 10-B04:256-258. */
  aceptarVinculo: 'Aceptar vínculo',
  rechazarSolicitud: 'Rechazar solicitud',
  /** 10-B04:265. */
  confirmarAceptacion: (profesional: string, alcance: string) =>
    `Vas a iniciar un vínculo con ${profesional} para ${alcance}. Después podrás revisar qué datos necesita y decidir si autorizás ese acceso.`,
  /** 10-B04:294-303. */
  vinculoAceptado: 'Vínculo aceptado',
  /**
   * Pedido de Dirección del 2026-10-17: decir desde acá que el acceso necesita la autorización al profesional y, si
   * todavía no se dio, la del tratamiento de datos de salud (A3). Las dos son actos aparte; ninguna se da sola.
   */
  vinculoAceptadoDetalle:
    'Ahora revisá qué información solicita el profesional antes de autorizar el acceso. Para que pueda acompañarte también hace falta que autorices el tratamiento de tus datos de salud, si todavía no lo hiciste.',
  revisarConsentimiento: 'Revisar consentimiento',
  /** 10-B04:323. */
  solicitudRechazada: 'Solicitud rechazada',

  // ─── Consentimiento B2 (10-B04 §10-§14) ─────────────────────────────────────────────────────
  /** 10-B04:367-374, resumen humano. */
  quiereAcceder: 'quiere acceder a información necesaria para:',
  dentroDe: 'dentro de:',
  /** 10-B04:398 — aclaración obligatoria. */
  aclaracionDeConsentimiento: 'Solo podrá acceder a la información autorizada mientras el vínculo y este consentimiento sigan vigentes.',
  /** 10-B04:406. */
  verDetalleCompleto: 'Ver detalle completo',
  /** 10-B04:436 (CAND-10-CON-A: acto explícito, sin casilla premarcada). */
  autorizarAcceso: 'Autorizar acceso',
  /** 10-B04:472-486. */
  accesoAutorizado: 'Acceso autorizado',
  verVinculo: 'Ver vínculo',
  /** 08 §12.3: aviso del perfil del profesional en CON-01 (`professionalProfileDisclosure.notice`). */
  avisoDePerfil: {
    SANITARIO: 'Es un profesional de la salud: trata tu información en el marco de la relación profesional sanitaria, con deber de secreto profesional.',
    NO_SANITARIO: 'No es un profesional de la salud. Solo puede acceder a la información pertinente para esta finalidad y tiene deber de confidencialidad.',
  },
  /** Sin categorías de dominio todavía (DL-039): se dice, no se inventa una lista. */
  sinCategoriasTodavia: 'Las categorías de información se definen cuando el servicio de este alcance esté disponible.',

  // ─── Revocación de B2 (10-B04 §18-§19) ──────────────────────────────────────────────────────
  /** 10-B04:580. */
  revocarAccesoDe: (profesional: string) => `Revocar acceso de ${profesional}`,
  /** 10-B04:585 — explicación obligatoria. */
  explicacionDeRevocacion:
    'Este consentimiento dejará de habilitar el acceso futuro asociado a este alcance y finalidad. Tu historial no se borra y el vínculo no se finaliza automáticamente.',
  /** 10-B04:590-592. */
  volver: 'Volver',
  revocarAcceso: 'Revocar acceso',
  /** 10-B04:605-618. «debe» es deliberado: la UI no afirma lo que decide el servidor. */
  accesoRevocado: 'Acceso revocado',
  accesoRevocadoDetalle: 'El profesional ya no debe poder acceder mediante este consentimiento.',
  vinculoContinua: 'El vínculo continúa en su estado actual.',
  /** Reotorgar y aceptar una versión nueva: el 10-B04 no tiene copy; derivado de A3 «Autorizar nuevamente» (DL-024). */
  autorizarNuevamente: 'Autorizar nuevamente',
  versionNuevaDeConsentimiento: 'Hay una versión nueva de este consentimiento. Revisala antes de decidir: aceptar una versión no acepta las futuras.',

  // ─── Pausa, reanudación y finalización (10-B04 §22-§27) ─────────────────────────────────────
  /** 10-B04:683-688. */
  pausarVinculo: 'Pausar vínculo',
  explicacionDePausa:
    'Mientras el vínculo esté pausado, el profesional no tendrá acceso a lo que se comparte mediante este vínculo. La historia se conserva.',
  /** 10-B04:705-714. */
  vinculoPausado: 'Vínculo pausado',
  accesoProfesionalBloqueado: 'Acceso profesional bloqueado',
  reanudarVinculo: 'Reanudar vínculo',
  finalizarVinculo: 'Finalizar vínculo',
  /** 10-B04:728. */
  explicacionDeReanudacion:
    'Reanudar el vínculo no restaura automáticamente permisos anteriores. BE volverá a comprobar el consentimiento y las condiciones vigentes cuando se intente acceder.',
  /** 10-B04 §24, «en lenguaje más simple para el usuario». */
  reanudacionSimple: 'Al reanudar, el acceso dependerá de que las autorizaciones necesarias sigan vigentes.',
  /** Éxito de la reanudación: el 10 no lo diseña (DL-024). */
  vinculoReanudado: 'Vínculo reanudado',
  /** CON-02 sobre un consentimiento vigente con la misma versión: nada que decidir (DL-024). */
  yaAutorizado: 'Ya autorizaste este acceso con la versión vigente.',
  /** Solo reanuda quien pausó (DL-033). Sin copy en el 10. */
  soloReanudaQuienPauso: 'Este vínculo lo pausó la otra parte. Solo quien lo pausó puede reanudarlo.',
  /** 10-B04:753-758. */
  finalizarVinculoCon: (profesional: string) => `Finalizar vínculo con ${profesional}`,
  consecuenciaDeFinalizar: 'El profesional perderá el acceso futuro asociado a este vínculo. Tu historial se conserva según las reglas de BE.',
  /** 10-B04:792-799. */
  vinculoFinalizado: 'Vínculo finalizado',
  vinculoFinalizadoDetalle: (profesional: string) => `${profesional} ya no tiene acceso futuro mediante este vínculo.`,
  historialDisponible: 'Tu historial continúa disponible para vos según corresponda.',
  /** Motivo (DL-033): el 10 no lo diseña; etiqueta neutral. */
  motivo: 'Motivo',

  // ─── A3 (10-B02 §7-§11) ─────────────────────────────────────────────────────────────────────
  /** 10-B02:276-280. */
  autorizarA3: 'Autorizar tratamiento de mis datos de salud',
  ahoraNo: 'Ahora no',
  /** 10-B02:392-405. */
  revocarA3: 'Revocar autorización de datos de salud',
  explicacionDeRevocacionA3:
    'Al revocar, BE deja de permitir nuevas operaciones sensibles asociadas a este consentimiento. La revocación no borra inmediatamente tu historial ni finaliza tus vínculos. El tratamiento posterior de los datos sigue la política de privacidad aplicable.',
  confirmarRevocacion: 'Confirmar revocación',
  a3Revocada: 'Autorización revocada.',
  a3RevocadaDetalle:
    'Las funciones que requieren tratamiento de datos de salud quedaron bloqueadas. Podés revisar tus opciones de privacidad y, cuando corresponda, volver a autorizar mediante un nuevo acto.',
  /** 10-B02:539. */
  historialA3Vacio: 'Todavía no hay actos registrados de autorización de datos de salud.',
  /** 10-B02 §11: reotorgar es un acto nuevo; la historia anterior permanece. */
  autorizarA3Nuevamente: 'Autorizar nuevamente',
  /** Éxito de CON-06: el 10-B02 no lo diseña (DL-024). */
  a3Otorgada: 'Autorización registrada.',

  // ─── Estados (10-B04 §28-§29, §38; H10-04-04) ───────────────────────────────────────────────
  /** 10-B04:654-668, estados de vínculo en la UI. */
  estadoDeVinculo: { ACEPTADO: 'Activo', PAUSADO: 'Pausado', FINALIZADO: 'Finalizado' },
  estadoDeSolicitud: { PENDIENTE: 'Pendiente', ACEPTADA: 'Aceptada', RECHAZADA: 'Rechazada', CADUCADA: 'Caducada', INVALIDADA: 'Sin efecto' },
  /** 10-B04:538-553. «No efectivo»: activo pero el vínculo no permite el acceso, sin sugerir revocación. */
  estadoDeConsentimiento: { ACTIVE: 'Activo', REVOKED: 'Revocado', NO_EFECTIVO: 'No efectivo', REQUIRED: 'Pendiente de tu decisión' },
  /**
   * 10-B04:825-846; H10-04-04 (10-B04:1489-1491). El 10 da «Activo · acceso contextual» como ejemplo del formato
   * «estado del vínculo · estado mínimo de autorización»; DL-146 dice lo mismo con palabras del oficio. La pista del
   * encabezado explica el alcance (`COPY_PISTAS.acceso.conAcceso`).
   */
  accesoContextual: 'Activo · con acceso',
  accesoPendiente: 'Acceso pendiente de autorización',
  accesoNoDisponible: 'Acceso no disponible',
  /**
   * El encabezado de la ficha o de un área no pudo leer los vínculos. No lleva un «Reintentar» propio: «Actualizar», en
   * el mismo encabezado, vuelve a pedir el acceso con todo lo demás (encargo de consolidación, bloque 5).
   */
  accesoNoSeLeyo: 'No pudimos leer el acceso actual: «Actualizar» lo vuelve a pedir.',
  pausadoSinAcceso: 'Pausado · sin acceso',
  vinculoActivoAccesoPendiente: 'Vínculo activo',
  accesoPendienteDelAsesorado: 'Acceso pendiente de autorización de la persona',

  // ─── El paso que falta para el acceso (pedido de Dirección del 2026-10-17) ─────────────────────
  /**
   * Asesorado: autorizó al profesional, pero sin A3 vigente el acceso no es efectivo (RF-023). Es su propio dato, así
   * que se le dice qué falta y dónde se da. A3 sigue siendo un acto aparte: el aviso no lo otorga ni lo presupone.
   */
  faltaUnPaso: 'Falta un paso',
  faltaElTratamientoDeDatos:
    'Para que tus profesionales puedan ver tus datos, falta que autorices el tratamiento de datos de salud. Es una autorización aparte, y la decidís vos.',
  irAPrivacidad: 'Ir a Privacidad',
  /** El último paso del recorrido de aceptar, con el bloque A3 de Privacidad. */
  ultimoPasoTitulo: 'Último paso: tus datos de salud',
  ultimoPasoListo: 'Listo',
  ultimoPasoListoDetalle: 'Autorizaste el tratamiento de tus datos de salud. De tu parte, ya no falta nada.',
  /** Inicio: un vínculo aceptado al que le falta un paso de la persona (su autorización, o la A3). */
  inicioAccesoIncompletoTitulo: 'Tu profesional todavía no puede ver tus datos',
  inicioFaltaAutorizar: (profesional: string, alcance: string) => `${profesional} (${alcance}): falta que autorices su acceso.`,
  inicioFaltaElTratamiento: (profesional: string, alcance: string) => `${profesional} (${alcance}): falta el tratamiento de tus datos de salud.`,
  completarElPaso: 'Completar',
  /**
   * Profesional: la ficha de alguien con un vínculo vigente que hoy no deja leer. No dice por qué (UC-I02 E05): la A3,
   * una suspensión o una habilitación retirada se ven igual. La pista es general: el caso más común es una persona que
   * recién se vinculó y no terminó sus autorizaciones (Dirección, 2026-10-17).
   */
  sinAccesoPorAhora:
    'Por ahora no tenés acceso a la información de esta persona. Si se vinculó hace poco, puede que todavía no haya completado sus autorizaciones en la app. Cuando cambie, la ficha se completa al actualizar.',
  /**
   * DL-239 · qué falta, dicho con lo que el profesional ya ve en el acceso de cada área (el estado de su autorización), sin
   * sumar nada: la autorización de un área pendiente o retirada se dice por su nombre; con la del área dada y sin acceso,
   * lo que puede faltar es el consentimiento de datos de salud, que es aparte (o algo que BE no le cuenta: por eso «puede»).
   * Las fotos de chequeo no se nombran nunca (DL-235, punto 2).
   */
  sinAccesoFaltaElArea: (areas: string) => `Falta que la persona comparta con vos sus datos de ${areas}: lo hace desde la app, en la pantalla de los permisos de su vínculo.`,
  sinAccesoRetiroElArea: (areas: string) => `La persona dejó de compartir con vos sus datos de ${areas}.`,
  sinAccesoPuedeFaltarLaSalud: 'Su autorización está dada. Lo que puede faltar es su consentimiento de datos de salud, que da aparte, desde la app.',
  sinAccesoAlActualizar: 'Cuando lo complete, la ficha se completa al actualizar.',

  // ─── No revelable, vista parcial y conflictos (10-B04 §40; 10-B10) ──────────────────────────
  /** 10-B04:1150-1156 (asesorado). */
  noPudimosAbrir: 'No pudimos abrir este contenido.',
  /** 10-B10:407 (profesional). No distingue inexistente, ajeno, revocado ni finalizado. */
  recursoNoDisponible: 'No encontramos un recurso disponible para esta acción.',
  /** Pasada final B10: en la ficha de una persona, sin «recurso»; tampoco distingue inexistente, ajena ni retirada. */
  personaNoEncontrada: 'No encontramos esta persona entre las que acompañás.',
  volverAlEspacio: 'Volver al Espacio profesional',
  /** 10-B04:1174; 10-B10:386. */
  vistaParcial: 'Vista parcial según tu acceso actual.',
  /** RF-053: los faltantes se muestran como tales (sin dominios en WP-03). */
  sinDatosTodavia: 'Sin datos registrados todavía.',
  /** 10-B10:424. */
  contenidoCambio: 'Este contenido cambió desde que lo abriste. Actualizá la vista antes de volver a intentar.',
  /** 10-B08:337 (lista mínima del profesional, sin Cartera: DL-041). */
  sinAsesorados: 'Todavía no tenés personas con un vínculo activo en este contexto.',
  sinSolicitudes: 'Todavía no hay solicitudes.',
  sinVinculos: 'Todavía no tenés vínculos.',
  sinConsentimientos: 'Todavía no otorgaste consentimientos a profesionales.',

  // ─── Solicitud desde el profesional (10-B04 §5; DL-035, DL-041) ─────────────────────────────
  solicitarVinculo: 'Solicitar vínculo',
  identificadorDelAsesorado: 'Identificador BE de la persona',
  // 12/12 (Elián): «identificador BE» no se entendía; es el código con que el profesional te pide el vínculo.
  ayudaIdentificador: 'Pedíselo a la persona: lo comparte desde la app, en Perfil › «Tu código de vínculo».',
  tuIdentificador: 'Tu código de vínculo',
  ayudaTuIdentificador: 'Compartilo solo con el profesional con quien quieras iniciar un vínculo. Por sí solo no le da acceso a nada.',
  alcance: 'Alcance',
  finalidad: 'Finalidad',
  solicitudEnviada: 'Solicitud enviada. La persona decide si la acepta.',
  solicitudYaPendiente: 'Ya hay una solicitud pendiente igual. Te mostramos esa.',
  /** 422 de REL-01 sin copy en el 10: neutral (DL-024). */
  solicitudNoDisponible: 'No pudimos enviar la solicitud con esos datos. Revisá el identificador y el alcance.',
  /** «Guardando...» (10-B04:1125) con el verbo del efecto (patrón de WP-02, DL-024). */
  enviando: 'Enviando…',
  procesando: 'Procesando…',
} as const;

// ─── Historial mínimo (10-B04:627-638) ────────────────────────────────────────────────────────
/**
 * Cada hecho del historial con una etiqueta humana: la UI nunca muestra el nombre técnico del evento. Las claves son
 * los eventos de las tres máquinas del 06 (§7.3.2, §7.5.2, §7.7.5); una prueba verifica que no falte ninguno.
 */
export const ETIQUETA_DE_EVENTO_DE_VINCULO: Readonly<Record<string, string>> = {
  SolicitudDeVinculoCreada: 'Solicitud enviada',
  SolicitudDeVinculoAceptada: 'Solicitud aceptada',
  SolicitudDeVinculoRechazada: 'Solicitud rechazada',
  SolicitudDeVinculoCaducada: 'Solicitud caducada',
  SolicitudDeVinculoInvalidada: 'Solicitud sin efecto',
  AlcanceDeVinculoAceptado: 'Vínculo iniciado',
  AlcanceDeVinculoPausado: 'Vínculo pausado',
  AlcanceDeVinculoReanudado: 'Vínculo reanudado',
  AlcanceDeVinculoFinalizado: 'Vínculo finalizado',
  ConsentimientoOtorgado: 'Acceso autorizado',
  NuevaVersionDeConsentimientoAceptada: 'Nueva versión del consentimiento aceptada',
  ConsentimientoRevocado: 'Acceso revocado',
  ConsentimientoOtorgadoNuevamente: 'Acceso autorizado nuevamente',
};

/** Un evento que esta versión de la UI no conoce se muestra sin su nombre técnico. */
export function etiquetaDeEvento(evento: string): string {
  return Object.hasOwn(ETIQUETA_DE_EVENTO_DE_VINCULO, evento) ? (ETIQUETA_DE_EVENTO_DE_VINCULO[evento] as string) : 'Cambio registrado';
}

export type ParteQueMira = 'PROFESSIONAL' | 'ADVISEE';

/** Quién hizo cada cambio, dicho desde la parte que mira. `SYSTEM` es BE (vencimiento, cierre de cuenta). */
export function etiquetaDeActor(actor: 'PROFESSIONAL' | 'ADVISEE' | 'SYSTEM', quienMira: ParteQueMira): string {
  if (actor === 'SYSTEM') return 'BE';
  if (actor === quienMira) return 'Vos';
  return actor === 'PROFESSIONAL' ? 'El profesional' : 'La persona';
}

// ─── Estado de acceso para mostrar (10-B04 §28-§29, §15; H10-04-04) ─────────────────────────
export interface EstadoParaMostrar {
  readonly estado: string;
  readonly detalle: string | null;
}

interface EstadoDeUnVinculo {
  readonly relationshipState: 'ACEPTADO' | 'PAUSADO' | 'FINALIZADO';
  readonly consentState: 'REQUIRED' | 'ACTIVE' | 'REVOKED';
  readonly accessMode: 'BLOCKED' | 'CONTEXTUAL';
}

/**
 * «Header → estado de vínculo → estado mínimo de autorización» (10-B04 §28), igual en el website y en el APK.
 * - Profesional: los estados de H10-04-04. «Acceso no disponible» no dice por qué: una suspensión, la A3 revocada o
 *   una habilitación retirada se ven igual (UC-I02 E05). Nunca `B2=true` ni `PDP=DENY`.
 * - Asesorado: el estado del vínculo y el de su consentimiento. «No efectivo» es un consentimiento activo que hoy no
 *   habilita el acceso, sin sugerir que fue revocado (10-B04:538-553).
 */
export function estadoParaMostrar(v: EstadoDeUnVinculo, quienMira: ParteQueMira): EstadoParaMostrar {
  if (quienMira === 'PROFESSIONAL') {
    if (v.relationshipState === 'FINALIZADO') return { estado: COPY_VINCULO.estadoDeVinculo.FINALIZADO, detalle: null };
    if (v.relationshipState === 'PAUSADO') return { estado: COPY_VINCULO.pausadoSinAcceso, detalle: null };
    if (v.consentState === 'REQUIRED') return { estado: COPY_VINCULO.vinculoActivoAccesoPendiente, detalle: COPY_VINCULO.accesoPendienteDelAsesorado };
    if (v.consentState === 'REVOKED') return { estado: 'Consentimiento revocado', detalle: COPY_VINCULO.accesoNoDisponible };
    if (v.accessMode === 'CONTEXTUAL') return { estado: COPY_VINCULO.accesoContextual, detalle: null };
    return { estado: COPY_VINCULO.vinculoActivoAccesoPendiente, detalle: COPY_VINCULO.accesoNoDisponible };
  }
  return { estado: COPY_VINCULO.estadoDeVinculo[v.relationshipState], detalle: `Consentimiento: ${etiquetaDeConsentimiento(v.consentState, v.accessMode).toLowerCase()}` };
}

/**
 * DL-239 · el aviso de la ficha sin acceso, para el profesional: qué falta, con lo que ya sabe de cada área aceptada (el
 * estado de su autorización, que el acceso actual ya le muestra). Pendiente o retirada, se nombra el área; dada y sin
 * acceso, «puede faltar» el consentimiento de datos de salud, sin afirmarlo (UC-I02 E05: una suspensión se ve igual). Sin
 * ningún área aceptada, el texto general de siempre.
 */
export function sinAccesoPorAhoraPorque(vinculos: readonly (EstadoDeUnVinculo & { readonly scope: { readonly label: string } })[]): readonly string[] {
  const aceptados = vinculos.filter((v) => v.relationshipState === 'ACEPTADO');
  if (aceptados.length === 0) return [COPY_VINCULO.sinAccesoPorAhora];
  const nombres = (xs: readonly { readonly scope: { readonly label: string } }[]) => {
    const n = [...new Set(xs.map((x) => x.scope.label))];
    return n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`;
  };
  const pendientes = aceptados.filter((v) => v.consentState === 'REQUIRED');
  const retiradas = aceptados.filter((v) => v.consentState === 'REVOKED');
  const dadasSinAcceso = aceptados.filter((v) => v.consentState === 'ACTIVE' && v.accessMode === 'BLOCKED');
  const lineas = [
    ...(pendientes.length > 0 ? [COPY_VINCULO.sinAccesoFaltaElArea(nombres(pendientes))] : []),
    ...(retiradas.length > 0 ? [COPY_VINCULO.sinAccesoRetiroElArea(nombres(retiradas))] : []),
    ...(dadasSinAcceso.length > 0 ? [COPY_VINCULO.sinAccesoPuedeFaltarLaSalud] : []),
  ];
  return lineas.length === 0 ? [COPY_VINCULO.sinAccesoPorAhora] : [...lineas, COPY_VINCULO.sinAccesoAlActualizar];
}

/** Estado del consentimiento en la pantalla del asesorado (10-B04:538-553). */
export function etiquetaDeConsentimiento(estado: 'REQUIRED' | 'ACTIVE' | 'REVOKED', accessMode: 'BLOCKED' | 'CONTEXTUAL'): string {
  if (estado === 'ACTIVE') return accessMode === 'CONTEXTUAL' ? COPY_VINCULO.estadoDeConsentimiento.ACTIVE : COPY_VINCULO.estadoDeConsentimiento.NO_EFECTIVO;
  return COPY_VINCULO.estadoDeConsentimiento[estado];
}

/**
 * Una lista de áreas en una frase, con «y» antes de la última: «Nutrición, Entrenamiento y Antropometría». DL-243: la usa
 * también el website, en el renglón de cada grupo de «Tus invitaciones».
 */
export function areasEnUnaFrase(nombres: readonly string[]): string {
  return enUnaFrase(nombres);
}

function enUnaFrase(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/**
 * WP-INVITACION (DEUDA_LEGAJO DL-136): la invitación del profesional por enlace, QR o código, decidida por Dirección el
 * 2026-10-16. Acorta el camino hasta la pregunta del 10-B04, no la reemplaza: la persona igual ve `confirmarAceptacion`
 * y decide, y el acceso a sus datos sigue siendo el consentimiento aparte.
 */
export const COPY_INVITACION = {
  // ─── El profesional, en el website ─────────────────────────────────────────────────────────
  invitar: 'Invitar a una persona',
  ayuda: 'Creá una invitación y mandásela por WhatsApp, mostrale el QR o pasale el código. Es para una sola persona y vence a los 7 días.',
  area: 'Área',
  elegirArea: 'Elegí un área',
  /**
   * Bloque 5 del encargo de consolidación: el área que se elige sola es una sugerencia, sacada de los vínculos del
   * profesional. Se puede cambiar, y la API valida la habilitación real (422 SCOPE_NOT_AVAILABLE).
   */
  areaSugerida: 'Sugerida por tus vínculos: podés elegir otra.',
  /** La API no habilita al profesional en esa área (422 SCOPE_NOT_AVAILABLE): se dice junto al campo, que es lo que se corrige. */
  areaNoHabilitada: 'Tu cuenta no está habilitada para invitar en esa área. Elegí otra.',
  crear: 'Crear invitación',
  creando: 'Creando la invitación…',
  lista: 'La invitación está lista',
  soloAhora: 'El enlace y el código se muestran solo ahora. Si los perdés, creá otra invitación y anulá esta.',
  enlace: 'Enlace',
  copiarEnlace: 'Copiar enlace',
  copiarMensaje: 'Copiar mensaje',
  copiado: 'Copiado',
  compartirPorWhatsApp: 'Compartir por WhatsApp',
  compartir: 'Compartir…',
  qr: 'Código QR',
  qrAyuda: 'Que lo escanee con la cámara del teléfono.',
  codigo: 'Código',
  codigoAyuda: 'Si el enlace no abre la app: en BE, Cuenta → «Tengo un código».',
  vence: (fecha: string) => `Vence el ${fecha}.`,
  mensaje: (area: string, enlace: string, codigo: string, vence: string) =>
    `Hola. Te invito a hacer tu seguimiento de ${area} en BE. Abrí este enlace desde tu teléfono: ${enlace}\nSi la app te pide un código, es ${codigo}. La invitación vence el ${vence}.`,
  otraInvitacion: 'Crear otra',
  tusInvitaciones: 'Tus invitaciones',
  sinInvitaciones: 'Todavía no creaste invitaciones.',
  /** DL-243: las que no están pendientes, de a 30, en «Tus invitaciones» (las pendientes se leen todas de entrada). */
  verMas: 'Ver más',
  cargandoMas: 'Cargando más…',
  /** SKIPPED (DL-243): un área de un grupo que no entró al usarlo. Solo en la lista del profesional (API-INV-02). */
  estado: { PENDING: 'Pendiente', USED: 'Usada', EXPIRED: 'Vencida', REVOKED: 'Anulada', SKIPPED: 'Salteada' },
  /** DL-243: por qué se salteó un área, en «Tus invitaciones». */
  motivoDelSalteo: { VINCULO_VIGENTE: 'ya tenían vínculo', AREA_NO_DISPONIBLE: 'no estaba disponible', SIN_AREA_QUE_ACOMPANE: 'no quedó Nutrición ni Entrenamiento' },
  /** DL-243: Antropometría, sin Nutrición ni Entrenamiento marcadas (desmarcada y deshabilitada), y al crear un grupo así (422). */
  antropometriaAcompaniada: 'Antropometría va con Nutrición o Entrenamiento.',
  /** DL-243: un profesional habilitado solo en Antropometría no invita (ratificación del 2026-12-18). */
  soloAntropometria: 'Para invitar, habilitá Nutrición o Entrenamiento: Antropometría va con alguna de las dos.',
  /** DL-243: las casillas de «Invitar a una persona», con las áreas de API-INV-07. */
  areas: 'Áreas',
  areasAyuda: 'Un solo enlace, QR y código para todas las áreas que marques.',
  /** DL-243: sin ninguna casilla marcada al crear. */
  marcarUnArea: 'Marcá al menos un área.',
  /** DL-243: sin ningún área habilitada para invitar (API-INV-07 vacía). */
  sinAreasParaInvitar: 'Tu cuenta todavía no está habilitada para invitar en ningún área.',
  /** DL-243: al crear, un área marcada dejó de estar habilitada (422 SCOPE_NOT_AVAILABLE): las casillas se vuelven a leer. */
  areasActualizadas: 'Una de las áreas marcadas ya no está habilitada en tu cuenta. Actualizamos las casillas: revisalas y creá la invitación de nuevo.',
  /** DL-243: después de anular una sola área de un grupo (API-INV-03); las demás siguen con el mismo enlace y código. */
  areaAnulada: (area: string) => `Anulaste ${area}. El enlace y el código siguen sirviendo para las demás áreas.`,
  /** DL-243: confirmar la anulación de la última de Nutrición o Entrenamiento de un grupo. */
  siAnular: 'Sí, anular',
  noAnular: 'No, dejarla',
  /** DL-243: el mensaje de WhatsApp de un grupo, con las áreas en lista. */
  mensajeDeVariasAreas: (areas: readonly string[], enlace: string, codigo: string, vence: string) =>
    `Hola. Te invito a hacer tu seguimiento de ${enUnaFrase(areas)} en BE. Abrí este enlace desde tu teléfono: ${enlace}\nSi la app te pide un código, es ${codigo}. La invitación vence el ${vence}.`,
  anular: 'Anular',
  /** DL-243: anular una sola área de un grupo (API-INV-03); el grupo entero es «Anular» (API-INV-10). */
  anularSoloEstaArea: 'Anular solo esta área',
  /** DL-243: antes de anular la última de Nutrición o Entrenamiento de un grupo, que se lleva también Antropometría y el grupo. */
  anularLaUltimaArea: 'Si anulás esta área, también se anula Antropometría y la invitación entera deja de servir.',
  anulada: 'La invitación quedó anulada: el enlace y el código ya no sirven.',
  conElIdentificador: '¿Ya tenés su código de vínculo? Solicitá el vínculo directo.',

  // ─── La persona que recibe el enlace, en el website (/invitacion) ──────────────────────────
  paginaTitulo: 'Te invitaron a BE',
  paginaTexto: 'Un profesional te invitó a hacer tu seguimiento en BE. Para ver quién es y responder, abrí la invitación en la app.',
  abrirEnLaApp: 'Abrir en la app BE',
  descargar: 'Descargar BE para Android',
  despuesDeInstalar: 'Después de instalarla, volvé a tocar el enlace de la invitación.',
  /** En un iPhone o un iPad: la descarga y el código no le sirven. */
  soloAndroid: 'La app de BE es para teléfonos Android. Abrí este enlace en uno, o contale a tu profesional que usás otro teléfono.',
  desdeLaComputadora: 'Si estás en una computadora, abrí este enlace desde el teléfono donde tenés BE, o escaneá este código con su cámara.',
  sinInvitacion: 'Este enlace no trae una invitación. Pedile al profesional que te la mande de nuevo, o escribí el código en la app: Cuenta → «Tengo un código».',

  // ─── La persona, en la APK ─────────────────────────────────────────────────────────────────
  tengoUnCodigo: 'Tengo un código',
  escribirCodigo: 'Código de la invitación',
  codigoEjemplo: 'Por ejemplo, ABCD-2345.',
  verInvitacion: 'Ver invitación',
  buscando: 'Buscando la invitación…',
  teInvita: (profesional: string, area: string) => `${profesional} te invita a acompañarte en ${area}.`,
  /** DL-243: «Lucía te invita a acompañarte en Nutrición y Antropometría.» Las áreas en lista, con «y» antes de la última. */
  teInvitaA: (profesional: string, areas: readonly string[]) => `${profesional} te invita a acompañarte en ${enUnaFrase(areas)}.`,
  /** DL-243: las áreas del grupo donde ya trabajan juntos (se saltean): «En Entrenamiento ya trabajan juntos.» */
  yaTrabajanJuntos: (areas: readonly string[]) => `En ${enUnaFrase(areas)} ya trabajan juntos.`,
  /** DL-243: lo que implica aceptar (10-B04:265), con las áreas que se suman en lista. */
  confirmarAceptacionDeVariasAreas: (profesional: string, areas: readonly string[]) => COPY_VINCULO.confirmarAceptacion(profesional, enUnaFrase(areas)),
  /** DL-243: un área con una solicitud suya que ya estaba pendiente (REG-06-44): se acepta en el mismo toque. */
  yaHabiaSolicitud: (areas: readonly string[]) => `En ${enUnaFrase(areas)} ya tenías una solicitud suya pendiente: se acepta con este mismo botón.`,
  /** DL-243: todas las áreas de la invitación con vínculo vigente: no hay nada para aceptar (sin el botón). */
  nadaParaAceptar: 'Ya trabajan juntos en todas las áreas de esta invitación: no hace falta aceptar nada.',
  /**
   * DL-243 · el toque que queda a medias (una aceptación falló): lo aceptado queda, porque la historia solo se agrega y no se
   * deshace nada; se dice qué quedó hecho, qué falta y dónde sigue.
   */
  aMedias: {
    titulo: 'No pudimos aceptar todo',
    hecho: (areas: readonly string[]) => `Ya quedó aceptado el vínculo en ${enUnaFrase(areas)}.`,
    porReintentar: (areas: readonly string[]) => `Falta aceptar ${enUnaFrase(areas)}: no tuvimos respuesta. Probá de nuevo.`,
    enVinculos: (areas: readonly string[]) =>
      areas.length > 1
        ? `Las solicitudes de ${enUnaFrase(areas)} quedaron en Vínculos: si siguen pendientes, las aceptás ahí.`
        : `La solicitud de ${enUnaFrase(areas)} quedó en Vínculos: si sigue pendiente, la aceptás ahí.`,
    reintentar: 'Reintentar lo que falta',
    seguirConLosPermisos: 'Seguir con los permisos',
    irAVinculos: 'Ir a Vínculos',
  },
  aceptando: 'Aceptando…',
  queSigue: 'Si aceptás, empieza el vínculo. Después vas a ver qué información necesita y vas a decidir si autorizás el acceso.',
  aceptar: 'Aceptar invitación',
  ahoraNo: 'Ahora no',
  noEncontrada: 'No encontramos esa invitación. Revisá el código o pedile al profesional que te mande otra.',
  vencida: 'Esta invitación venció. Pedile al profesional que te mande otra.',
  usada: 'Esta invitación ya se usó. Pedile al profesional que te mande otra.',
  /** DL-243: la usó quien la abre (API-INV-08 `usedByYou`) y cerró la app antes de aceptar todo: sus solicitudes lo esperan. */
  yaLaUsaste: 'Ya la usaste: lo que falta lo aceptás en Vínculos.',
  anuladaParaLaPersona: 'El profesional anuló esta invitación.',
  propia: 'Esta invitación es tuya: mandásela a la persona que querés acompañar.',
  yaVinculados: 'Ya tenés un vínculo vigente con este profesional para esa área.',
  muchosIntentos: 'Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.',
  despuesDeEntrar: 'Iniciá sesión o creá tu cuenta para ver la invitación.',
} as const;
