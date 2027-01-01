import { CodigoDeError, ISSUE_DE_MAYORIA_DE_EDAD, ISSUE_DEL_NOMBRE, ISSUE_DEL_TELEFONO, type ValidationIssue } from '@be/domain';

/**
 * Error de contrato: se serializa como ErrorEnvelope (09 §3.2, 09v7 T03).
 * `message` es seguro para mostrar; `details` nunca lleva internals (stack, SQL, Prisma, secretos).
 */
export class ErrorDeApi extends Error {
  constructor(
    readonly status: number,
    readonly code: CodigoDeError,
    readonly mensajeSeguro: string,
    readonly details?: Record<string, unknown>,
    /**
     * El motivo que queda en la auditoría cuando no es `code`. Nunca se serializa (09v7 T16). Lo lleva un rechazo que se
     * responde idéntico a otro para no revelar nada, como el 404 de lo inexistente, pero cuyo motivo real tiene que poder
     * reconstruirse (`EjecutorDeDominio` lo audita también en una lectura).
     */
    readonly motivoDeAuditoria?: string,
  ) {
    super(code);
  }
}

export const errores = {
  solicitudInvalida: (issues: ValidationIssue[] = [], extra: Record<string, unknown> = {}) =>
    new ErrorDeApi(400, CodigoDeError.INVALID_REQUEST, 'La solicitud no es válida.', { issues, ...extra }),
  campoDesconocido: (issues: ValidationIssue[]) =>
    new ErrorDeApi(400, CodigoDeError.UNKNOWN_FIELD, 'La solicitud incluye campos no permitidos.', { issues }),
  autenticacionRequerida: () => new ErrorDeApi(401, CodigoDeError.AUTHENTICATION_REQUIRED, 'Iniciá sesión para continuar.'),
  sesionInvalida: () => new ErrorDeApi(401, CodigoDeError.SESSION_INVALID, 'La sesión no es válida.'),
  sesionExpirada: () => new ErrorDeApi(401, CodigoDeError.SESSION_EXPIRED, 'La sesión expiró.'),
  sesionRevocada: () => new ErrorDeApi(401, CodigoDeError.SESSION_REVOKED, 'La sesión ya no es válida.'),
  /** 09v8 ACC-02: respuesta neutral para identificador inexistente, credencial incorrecta y cuenta no utilizable. */
  credencialesInvalidas: () =>
    new ErrorDeApi(401, CodigoDeError.INVALID_CREDENTIALS, 'No pudimos verificar los datos de acceso.'),
  stepUpRequerido: () =>
    new ErrorDeApi(403, CodigoDeError.STEP_UP_REQUIRED, 'Por seguridad, volvé a iniciar sesión para confirmar esta acción.'),
  recursoNoEncontrado: () => new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.'),
  /** 09v8 ACC-01: «deliberadamente neutral». Mismo mensaje para toda causa (DEUDA_LEGAJO DL-010). */
  registroNoDisponible: () =>
    new ErrorDeApi(409, CodigoDeError.REGISTRATION_NOT_AVAILABLE, 'No pudimos completar el registro con esos datos.'),
  claveDeIdempotenciaReutilizada: () =>
    new ErrorDeApi(409, CodigoDeError.IDEMPOTENCY_KEY_REUSED, 'La clave de idempotencia ya se usó con otra solicitud.'),
  versionDeTerminosNoAceptable: () =>
    new ErrorDeApi(422, CodigoDeError.TERMS_VERSION_NOT_ACCEPTABLE, 'La versión de los términos no es la vigente.'),
  versionDePrivacidadNoAceptable: () =>
    new ErrorDeApi(422, CodigoDeError.PRIVACY_VERSION_NOT_ACCEPTABLE, 'La versión de la información de privacidad no es la vigente.'),
  transicionNoPermitida: () =>
    new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'La operación no es válida para el estado actual de la cuenta.'),
  validacionFallida: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Falta información necesaria para continuar.', { issues }),
  limiteDeIntentos: () => new ErrorDeApi(429, CodigoDeError.RATE_LIMITED, 'Demasiados intentos. Probá de nuevo más tarde.'),
  /**
   * UF-03 (DL-169): el código de recuperación no vale. El mismo mensaje para toda causa (09 v0.12 §10: no revela nada); la
   * causa real queda en la auditoría con `motivoDeAuditoria`.
   */
  codigoDeRecuperacionInvalido: (motivo: string) =>
    new ErrorDeApi(422, CodigoDeError.RECOVERY_CODE_INVALID, 'El código no es válido o ya no está vigente.', undefined, motivo),
  baseNoDisponible: () => new ErrorDeApi(503, CodigoDeError.DB_UNAVAILABLE, 'El servicio no está disponible. Probá de nuevo más tarde.'),

  // ─── WP-03 (09v7 §4; 09v8:1807-1826; 09:2513-2516) ─────────────────────────────────────────────
  /** 09:255-257: la versión mostrada ya no es la vigente. «El cliente no hace blind retry». */
  conflictoDeVersion: () =>
    new ErrorDeApi(409, CodigoDeError.VERSION_CONFLICT, 'Este contenido cambió desde que lo abriste. Actualizá la vista antes de volver a intentar.'),
  /** DL-273: lo guardado sigue ahí y no se toca; un «no hay salón» invitaría a armar otro encima. */
  salonIlegible: () => new ErrorDeApi(409, CodigoDeError.FLOOR_PLAN_UNREADABLE, 'Tu salón está guardado, pero esta versión de BE no lo puede abrir. No se perdió nada.'),
  /** 403 solo cuando revelar la prohibición no filtra existencia (09v7:151-157): el actor ya es participante. */
  accionNoPermitida: () => new ErrorDeApi(403, CodigoDeError.ACTION_FORBIDDEN, 'Esta acción no está disponible para vos.'),
  cursorInvalido: () => new ErrorDeApi(400, CodigoDeError.INVALID_CURSOR, 'La solicitud no es válida.'),
  conflictoDeRecurso: () => new ErrorDeApi(409, CodigoDeError.RESOURCE_CONFLICT, 'Ya existe un vínculo vigente para este alcance.'),
  /** 09 §3 «409 para conflicto concurrente»: otra transacción tomó el recurso y los reintentos se agotaron. */
  conflictoConcurrente: () =>
    new ErrorDeApi(409, CodigoDeError.RESOURCE_CONFLICT, 'Otra operación cambió este recurso al mismo tiempo. Actualizá la vista y volvé a intentar.'),
  /** Transición no declarada o guarda desfavorable sobre un recurso revelable (06 CONV-06-03). */
  estadoNoPermite: () =>
    new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'La operación no es válida para el estado actual.'),
  finalidadRequerida: () => new ErrorDeApi(422, CodigoDeError.PURPOSE_REQUIRED, 'Falta la finalidad.'),
  alcanceNoDisponible: () => new ErrorDeApi(422, CodigoDeError.SCOPE_NOT_AVAILABLE, 'El alcance no está disponible.'),
  contraparteNoElegible: () => new ErrorDeApi(422, CodigoDeError.COUNTERPART_NOT_ELIGIBLE, 'La contraparte no es elegible.'),
  versionDeConsentimientoVieja: () =>
    new ErrorDeApi(409, CodigoDeError.CONSENT_VERSION_STALE, 'El texto del consentimiento cambió. Revisá la versión vigente.'),
  vinculoNoListoParaConsentir: () =>
    new ErrorDeApi(422, CodigoDeError.RELATIONSHIP_NOT_READY_FOR_CONSENT, 'El vínculo no admite consentimiento en su estado actual.'),
  consentimientoYaVigente: () => new ErrorDeApi(409, CodigoDeError.CONSENT_ALREADY_ACTIVE, 'Ya hay una autorización vigente.'),
  consentimientoDeSaludNoDisponible: () =>
    new ErrorDeApi(422, CodigoDeError.HEALTH_DATA_CONSENT_NOT_AVAILABLE, 'La versión indicada no corresponde a esta autorización.'),
  // ─── WP-08 · importación controlada (09v12 §5-§7) ──────────────────────────────────────────────
  /**
   * 09v12:218-229: el proveedor no respondió, y la respuesta dice de forma segura que el catálogo propio y la carga
   * manual siguen disponibles (UC-I08). Nunca «200 con datos inventados».
   */
  proveedorNoDisponible: () =>
    new ErrorDeApi(503, CodigoDeError.DEPENDENCY_UNAVAILABLE, 'No pudimos consultar el proveedor. Podés seguir usando el catálogo BE o cargar el elemento manualmente.', {
      fallback: { catalog: true, manualEntry: true },
    }),
  /** El proveedor respondió que no conoce ese identificador: no es una caída (WP-08 D-E). */
  fuenteNoEncontrada: () =>
    new ErrorDeApi(422, CodigoDeError.IMPORT_SOURCE_NOT_FOUND, 'El proveedor no tiene un elemento con ese identificador.'),
  /** Ya resuelto o vencido (D-C): no se puede resolver de nuevo. */
  candidatoNoResoluble: () =>
    new ErrorDeApi(422, CodigoDeError.IMPORT_CANDIDATE_NOT_RESOLVABLE, 'Este candidato ya no se puede resolver. Consultá el proveedor de nuevo si lo necesitás.'),
  /** Lo revisado no alcanza para incorporarlo al catálogo: se dice qué falta, por ruta (D-I). */
  contenidoRevisadoInvalido: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.REVIEWED_CONTENT_INVALID, 'Faltan datos para incorporar el elemento al catálogo.', { issues }),
  // ─── WP-NUTRICION-RECETAS · medios privados y registro v2 (DL-120, DL-121; 09v8 API-PRO-04) ─────────────────
  /** El tipo declarado o el real no es JPEG, PNG ni WebP. */
  tipoDeArchivoNoAdmitido: (issues: ValidationIssue[] = []) =>
    new ErrorDeApi(422, CodigoDeError.FILE_TYPE_NOT_ALLOWED, 'La imagen tiene que ser JPG, PNG o WebP.', { issues }),
  /** Más de 10 MB: un 422 del contrato, no un 413 ni un 400 del parser. */
  tamanoDeArchivoNoAdmitido: () => new ErrorDeApi(422, CodigoDeError.FILE_SIZE_NOT_ALLOWED, 'La imagen supera los 10 MB.', { issues: [{ code: 'FILE_TOO_LARGE', path: '(body)' }] }),
  /** Los bytes no se decodifican como el tipo declarado, o la imagen sale de las medidas admitidas. */
  contenidoDeArchivoInvalido: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.FILE_CONTENT_INVALID, 'La imagen no se puede leer o no tiene las medidas admitidas (de 64 a 8000 píxeles por lado).', { issues }),
  /** Un medio citado en el cuerpo no es propio, no está disponible o no es de esa finalidad. Se dice cuál, por ruta. */
  referenciaDeMedioInvalida: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.MEDIA_REFERENCE_INVALID, 'Hay una imagen que no se puede usar acá.', { issues }),
  /**
   * 409 por el estado del recurso (DL-120, DL-121): anular dos veces, rectificar lo anulado o subir otros bytes a un medio
   * que ya los tiene. El recurso es revelable para el actor: es suyo.
   */
  estadoEnConflicto: (mensaje: string) => new ErrorDeApi(409, CodigoDeError.INVALID_STATE_TRANSITION, mensaje),
  // ─── EVIDENCIA_VISUAL (08 §12.4; DL-125), solo con la exigencia activa ─────────────────────────────────────────
  /** API-MED-01: falta el acto del vínculo de Nutrición del plan vigente. `details` dice el vínculo y la versión a mostrar. */
  evidenciaVisualRequerida: (detalle: { relationshipId: string; consentVersionId: string }) =>
    new ErrorDeApi(403, CodigoDeError.VISUAL_EVIDENCE_ACT_REQUIRED, 'Antes de tu primera foto, leé la información sobre las fotos de tus comidas.', detalle),
  /** API-MED-01: la foto de una comida sin un plan de Nutrición vigente: no hay un profesional al que se le informe. */
  planDeNutricionRequerido: () => new ErrorDeApi(422, CodigoDeError.ACTIVE_PLAN_REQUIRED, 'Para subir la foto de una comida hace falta un plan de Nutrición vigente.'),
  // ─── WP-INVITACION (DL-136) ──────────────────────────────────────────────────────────────────────────────────────
  /**
   * Una invitación que no existe, un token o un código mal escritos, o un profesional que ya no está disponible: el mismo
   * 404, sin oráculo (08 §24.5). El motivo real queda solo en la auditoría.
   */
  invitacionNoEncontrada: (motivo: 'INVITACION_DESCONOCIDA' | 'PROFESIONAL_NO_DISPONIBLE' | 'INVITACION_DE_UN_GRUPO' | 'NINGUN_AREA_DISPONIBLE') =>
    new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, motivo),
  /** DL-243: las áreas de un grupo en las que el profesional no está habilitado, cada una con su ruta (`scopes[i].code`). */
  alcancesNoDisponibles: (issues: ValidationIssue[]) => new ErrorDeApi(422, CodigoDeError.SCOPE_NOT_AVAILABLE, 'El alcance no está disponible.', { issues }),
  invitacionVencida: () => new ErrorDeApi(422, CodigoDeError.INVITATION_EXPIRED, 'La invitación venció. Pedile al profesional una nueva.'),
  invitacionUsada: () => new ErrorDeApi(422, CodigoDeError.INVITATION_USED, 'La invitación ya se usó: es de un solo uso.'),
  invitacionAnulada: () => new ErrorDeApi(422, CodigoDeError.INVITATION_REVOKED, 'El profesional anuló esta invitación.'),
  /**
   * El reintento de API-INV-01 con la misma clave no puede volver a mostrar el token y el código: BE no los guarda, los
   * vuelve a calcular, y el cálculo ya no coincide (cambió el secreto del servidor). Nunca pasa en el uso normal.
   */
  invitacionNoRecuperable: () =>
    new ErrorDeApi(409, CodigoDeError.RESOURCE_CONFLICT, 'La invitación se creó, pero no se puede volver a mostrar. Anulala y creá otra.'),
  // ─── Declaración de mayoría de edad del alta (08 §24.7 a; DL-138) ─────────────────────────────────────────────────
  /**
   * El cuerpo no trae la declaración: es lo que manda un cliente anterior a DL-138. Sale con el código que esos clientes
   * ya traducen a «Los textos cambiaron. Actualizá la app para continuar.» (la APK) o «Recargá la página» (la web): el
   * conjunto de textos del alta cambió y su pantalla no muestra la casilla. El issue dice exactamente qué falta.
   */
  mayoriaDeEdadAusente: () =>
    new ErrorDeApi(422, CodigoDeError.TERMS_VERSION_NOT_ACCEPTABLE, 'Para crear la cuenta hay que declarar que tenés 18 años o más. Actualizá la app para continuar.', {
      issues: [{ code: ISSUE_DE_MAYORIA_DE_EDAD.REQUERIDA, path: 'adultDeclaration' }],
    }),
  /** La declaración llegó sin marcar (o falta en el alta con Google, que no tiene clientes viejos). */
  mayoriaDeEdadRequerida: (path: string) =>
    new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Para crear la cuenta tenés que declarar que tenés 18 años o más.', {
      issues: [{ code: ISSUE_DE_MAYORIA_DE_EDAD.REQUERIDA, path }],
    }),
  versionDeMayoriaDeEdadNoAceptable: () =>
    new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'La versión de la declaración de mayoría de edad no es la vigente.', {
      issues: [{ code: ISSUE_DE_MAYORIA_DE_EDAD.VERSION_NO_VIGENTE, path: 'adultDeclaration.versionId' }],
    }),
  // ─── WP-USO-FINAL (DL-169, UF-01): el nombre obligatorio ────────────────────────────────────────────────────────────
  /**
   * El alta no trae `profile.displayName`: es lo que manda un cliente anterior a DL-169 (UF-D1). Sale con el código que
   * esos clientes ya traducen a «Actualizá la app para continuar», como la mayoría de edad de DL-138 (D-10).
   */
  nombreAusente: () =>
    new ErrorDeApi(422, CodigoDeError.TERMS_VERSION_NOT_ACCEPTABLE, 'Para crear la cuenta hace falta tu nombre. Actualizá la app para continuar.', {
      issues: [{ code: ISSUE_DEL_NOMBRE.REQUERIDO, path: 'profile.displayName' }],
    }),
  /** El alta trae el nombre en blanco (`REQUERIDO`) o con algo que no se puede guardar (`INVALIDO`): se corrige en el campo. */
  nombreDelAlta: (problema: 'FALTA' | 'INVALIDO') =>
    new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, problema === 'FALTA' ? 'Escribí tu nombre y apellido.' : 'El nombre puede tener hasta 60 caracteres, sin símbolos invisibles.', {
      issues: [{ code: problema === 'FALTA' ? ISSUE_DEL_NOMBRE.REQUERIDO : ISSUE_DEL_NOMBRE.INVALIDO, path: 'profile.displayName' }],
    }),
  /** API-ACC-06: el nombre se cambia pero no se quita (UF-D3); o el nuevo no se puede guardar. */
  nombreDelPerfil: (problema: 'FALTA' | 'INVALIDO') =>
    new ErrorDeApi(
      422,
      CodigoDeError.INVALID_PROFILE_DATA,
      problema === 'FALTA' ? 'Tu nombre se puede cambiar, pero no quitar.' : 'El nombre tiene que tener entre 1 y 60 caracteres, sin símbolos invisibles.',
      { issues: [{ code: problema === 'FALTA' ? ISSUE_DEL_NOMBRE.REQUERIDO : ISSUE_DEL_NOMBRE.INVALIDO, path: 'changes.displayName' }] },
    ),
  /** API-ACC-10 (DL-208): el teléfono no queda en 8 a 15 dígitos con su código de país. El valor no se repite. */
  telefonoDelPerfil: () =>
    new ErrorDeApi(422, CodigoDeError.INVALID_PROFILE_DATA, 'Revisá el teléfono: con el código de país y el de área, sin el 0 ni el 15.', {
      issues: [{ code: ISSUE_DEL_TELEFONO.INVALIDO, path: 'changes.phone' }],
    }),
  // ─── WP-ACCESO-GOOGLE (DL-138) ─────────────────────────────────────────────────────────────────────────────────────
  /** UC-E05 E01: Google sin configurar o sin responder. «Se informa la contingencia y se ofrece acceso local». */
  googleNoDisponible: (motivo: 'GOOGLE_NO_CONFIGURADO' | 'CLAVES_NO_DISPONIBLES') =>
    new ErrorDeApi(503, CodigoDeError.DEPENDENCY_UNAVAILABLE, 'Ahora no podemos usar Google. Podés entrar con tu correo y tu contraseña.', { fallback: { localAccess: true } }, motivo),
  /** UC-E05 E03: «resultado no verificable». El motivo (firma, audiencia, vencimiento…) queda solo en la auditoría. */
  tokenDeGoogleInvalido: (motivo: string) =>
    new ErrorDeApi(401, CodigoDeError.GOOGLE_TOKEN_INVALID, 'No pudimos verificar tu cuenta de Google.', undefined, `TOKEN_${motivo}`),
  correoDeGoogleNoVerificado: () => new ErrorDeApi(422, CodigoDeError.GOOGLE_EMAIL_NOT_VERIFIED, 'Google no verificó el correo de esa cuenta.'),
  /** Hay una cuenta BE con contraseña y ese correo: nunca se vincula sola (UC-E05 E02). */
  vinculacionConGoogleRequerida: (correo: string) =>
    new ErrorDeApi(409, CodigoDeError.GOOGLE_LINK_REQUIRED, 'Para entrar con Google a esa cuenta, confirmá su contraseña una vez.', { email: correo }),
  /** DL-169 (UF-D2): con el nombre de la cuenta de Google, leído del token ya verificado, para proponerlo en el alta. */
  cuentaDeGoogleInexistente: (correo: string, nombre: string | null) =>
    new ErrorDeApi(404, CodigoDeError.GOOGLE_ACCOUNT_NOT_FOUND, 'Todavía no hay una cuenta BE con esa cuenta de Google.', { email: correo, name: nombre }),
  cuentaDeGoogleYaVinculada: () => new ErrorDeApi(409, CodigoDeError.GOOGLE_ACCOUNT_ALREADY_LINKED, 'La cuenta BE ya está vinculada con otra cuenta de Google.'),
  // ─── RF-004 · Los métodos de acceso de la cuenta propia (DL-172) ─────────────────────────────────────────────────
  /** API-GOO-01 y 03: la persona desvinculó esa cuenta de Google desde su cuenta; entra con la contraseña. */
  cuentaDeGoogleDesvinculada: () =>
    new ErrorDeApi(409, CodigoDeError.GOOGLE_ACCOUNT_UNLINKED, 'Esa cuenta de Google se desvinculó de su cuenta BE. Entrá con tu correo y tu contraseña.'),
  /** API-MET-02: esa cuenta de Google es de otra cuenta BE. Quien lo recibe tiene un ID token válido de esa cuenta. */
  cuentaDeGoogleDeOtraCuenta: () => new ErrorDeApi(409, CodigoDeError.GOOGLE_ACCOUNT_ALREADY_LINKED, 'Esa cuenta de Google ya está vinculada con otra cuenta BE.'),
  /** API-MET-02: la cuenta de Google tiene otro correo; se vincula solo con la confirmación explícita. */
  correoDeGoogleDistinto: (correo: string) =>
    new ErrorDeApi(409, CodigoDeError.GOOGLE_EMAIL_MISMATCH, 'La cuenta de Google tiene otro correo. Confirmá que es tuya para vincularla.', { email: correo }),
  /** API-MET-02: tuvo otra cuenta de Google, que se desvinculó (DL-172 D-5). */
  reemplazoDeGoogleNoDisponible: () =>
    new ErrorDeApi(409, CodigoDeError.GOOGLE_ACCOUNT_REPLACEMENT_NOT_AVAILABLE, 'Tu cuenta tuvo otra cuenta de Google. Por ahora podés volver a vincular esa.'),
  /** API-MET-03: la cuenta quedaría sin ningún método utilizable (04 RF-004). */
  ultimoMetodoDeAcceso: () => new ErrorDeApi(409, CodigoDeError.LAST_ACCESS_METHOD, 'No podés quedarte sin una forma de entrar a tu cuenta.'),
  // ─── WP-NOTAS-DE-COORDINACION (DL-140) ────────────────────────────────────────────────────────────────────────────
  /** UC-E07 E01: con esa visibilidad, la nota no tiene a quién llegar. Llega después de autorizar al autor. */
  destinatarioDeNotaNoDisponible: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.COORDINATION_RECIPIENT_NOT_AVAILABLE, 'La nota no tiene a quién llegar con su autorización vigente.', { issues }),
  /** CRD-D5 y CRD-D7: algo citado no se puede citar, o la nota que dice corregir no es una suya sobre esta persona. */
  referenciaDeNotaInvalida: (issues: ValidationIssue[]) =>
    new ErrorDeApi(422, CodigoDeError.COORDINATION_REFERENCE_INVALID, 'Algo de lo que cita la nota no se puede citar.', { issues }),
  // ─── WP-ADMINISTRACION (DL-155) ───────────────────────────────────────────────────────────────────────────────────
  /** La sesión administrativa no tiene el segundo factor vigente (09v7 §4.3): la consola pide el código. */
  segundoFactorRequerido: (motivo: string) =>
    new ErrorDeApi(403, CodigoDeError.MFA_REQUIRED, 'Para continuar, confirmá tu acceso con el código del autenticador.', undefined, motivo),
  /** Una sesión que no es administrativa en una operación de Administración: la prohibición se puede decir. */
  noEsAdministrativa: () => new ErrorDeApi(403, CodigoDeError.ACTION_FORBIDDEN, 'Esta acción es de Administración de BE.', undefined, 'SESION_NO_ADMINISTRATIVA'),
  /** Un código que no vale: incorrecto, ya usado o fuera de tiempo. Cuántos intentos le quedan a la sesión. */
  codigoDeSegundoFactorInvalido: (restantes: number, motivo: string) =>
    new ErrorDeApi(422, CodigoDeError.SECOND_FACTOR_INVALID, 'El código no es válido o ya se usó.', { attemptsRemaining: restantes }, motivo),
  /**
   * El autenticador está bloqueado: demasiados códigos que no valen, seguidos, en cualquier sesión de la identidad. No se
   * evalúa el código. Lo desbloquea un código de recuperación, o el operador restableciendo el segundo factor.
   */
  autenticadorBloqueado: () =>
    new ErrorDeApi(422, CodigoDeError.SECOND_FACTOR_LOCKED, 'El autenticador quedó bloqueado. Entrá con un código de recuperación.', undefined, 'AUTENTICADOR_BLOQUEADO'),
  /** El código de incorporación no vale (incorrecto, vencido, usado o anulado): el mismo rechazo para todos. */
  codigoDeIncorporacionInvalido: (restantes: number, motivo: string) =>
    new ErrorDeApi(422, CodigoDeError.INCORPORATION_CODE_INVALID, 'El código de incorporación no es válido, venció o ya se usó.', { attemptsRemaining: restantes }, motivo),
  /** Falta `BE_CLAVE_DEL_SEGUNDO_FACTOR`: sin ella no se protege ningún secreto, y la administración no abre. */
  administracionNoDisponible: () => new ErrorDeApi(503, CodigoDeError.ADMINISTRATION_NOT_AVAILABLE, 'La administración no está configurada en este ambiente.'),
  /** UF-11 (DL-169): falta `BE_CLAVE_DEL_SEGUNDO_FACTOR`; sin ella, el segundo factor del profesional no se configura. */
  segundoFactorNoDisponible: () => new ErrorDeApi(503, CodigoDeError.SECOND_FACTOR_NOT_AVAILABLE, 'El segundo factor no está configurado en este ambiente.'),
  /** 09v8 PRO-11: una decisión administrativa sin fundamento. */
  fundamentoRequerido: () => new ErrorDeApi(422, CodigoDeError.RATIONALE_REQUIRED, 'Falta el fundamento de la decisión.'),
  /** La decisión exige el texto para el profesional (observación, rechazo, suspensión, retiro). */
  mensajeAlProfesionalRequerido: () =>
    new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Falta el texto para el profesional.', { issues: [{ code: 'MESSAGE_TO_PROFESSIONAL_REQUIRED', path: 'messageToProfessional' }] }),
  /** Un paso del acceso administrativo que no corresponde al estado de la sesión (configurar con uno activo, por ejemplo). */
  pasoDeAccesoNoPermitido: (motivo: string) =>
    new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'Ese paso no corresponde al estado de tu acceso.', undefined, motivo),
  /** 09v7:185 — falla no clasificada (DEUDA_LEGAJO DL-005). */
  interno: () => new ErrorDeApi(500, CodigoDeError.INTERNAL_ERROR, 'Ocurrió un error inesperado.'),
};
