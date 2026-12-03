/**
 * Copy de WP-02, compartido por el website y el APK («comparten semántica y copy», 10-B11:51). Literal del Documento 10 donde existe (cita al lado); desvíos registrados en DEUDA_LEGAJO DL-024.
 * Prohibido (10-B02, 10-ADD, 10-B10): checkbox único, «Aceptar todo», «Ese correo ya tiene una cuenta»,
 * «usuario inexistente/contraseña incorrecta», «Tu cuenta está incompleta», «Eliminar todos mis datos», «Borrar historia».
 */
export const COPY = {
  /** 10-B02:143-155 — A1, etiqueta propia. */
  a1Titulo: 'Términos de uso',
  a1Texto: 'Confirmo que leí y acepto la versión indicada de los términos de BE.',
  /** 10-B02:143-155 — A2, etiqueta propia. No es consentimiento sensible (10-B02:155). */
  a2Titulo: 'Información de privacidad',
  a2Texto: 'Confirmo que recibí la información de privacidad correspondiente a esta versión.',
  /**
   * 08 §24.7 a (DL-138): la declaración de mayoría de edad, una casilla propia, nunca premarcada. La etiqueta de la casilla
   * es el texto de la versión vigente, literal (`VERSION_VIGENTE.MAYORIA_DE_EDAD.texto`): lo que se ve es lo que se declara.
   */
  mayoriaTitulo: 'Mayoría de edad',
  /** 10-B02:157-166, sin «o recuperar el acceso» (DL-024: recuperación fuera de alcance). */
  registroNoDisponible: 'No pudimos completar el registro con esos datos.',
  registroNoDisponibleAyuda: 'Podés intentar iniciar sesión.',
  /** 10-B02:170-194 — sin auto-login. */
  cuentaCreada: 'Cuenta creada. Iniciá sesión para continuar con la configuración.',
  iniciarSesion: 'Iniciar sesión',
  /** 10-B02:198-225 — neutral: no dice qué falló. */
  loginFallido: 'No pudimos verificar los datos de acceso.',
  /** DL-147: una falla de red al entrar no es un problema de los datos de acceso, y lo dice. */
  loginSinConexion: 'No pudimos conectarnos con BE: no es un problema de tu correo ni de tu contraseña. Revisá la conexión y volvé a intentar.',
  /** 10-B02:310-347 — literal, sin CTA de otorgamiento (DL-024). */
  cuentaSinA3: 'Para usar funciones que procesan datos de salud, revisá y autorizá el tratamiento correspondiente.',
  /** 10-B02:535-551. */
  errorA3: 'No pudimos cargar la información de privacidad necesaria.',
  /** 10-B02:436-458 — sin confundir con cerrar la cuenta. */
  cerrarSesion: 'Cerrar sesión',
  cerrarTodas: 'Cerrar todas mis sesiones',
  /** 10-ADD:39-96. */
  cerrarMiCuenta: 'Cerrar mi cuenta',
  confirmarCierre: 'Confirmar cierre',
  cancelar: 'Cancelar',
  cierreRegistrado: 'Solicitud de cierre registrada.',
  /** 10-B10:160-174. */
  resumenDeErrores: (n: number) =>
    n === 1 ? 'Revisá los campos marcados. Hay 1 dato que necesita corrección.' : `Revisá los campos marcados. Hay ${n} datos que necesitan corrección.`,
  /** 10-B10:355-378. */
  errorDeVista: 'No pudimos cargar esta vista.',
  /** «Ver más» que falla: lo que no llegó son los siguientes, no la vista (encargo de consolidación, bloque 5). */
  errorAlTraerMas: 'No pudimos traer más. Lo que ya se ve sigue igual.',
  reintentar: 'Reintentar',
  /** 10-B10:430-438; 10-B04:1117-1141. */
  verificando: 'Estamos verificando si la acción se completó.',
  resultadoIncierto: 'No pudimos confirmar el resultado. Reintentá.',
  /** Sin copy en el 10 (D-23): mensajes neutrales, sin códigos técnicos. */
  demasiadosIntentos: 'Demasiados intentos. Probá de nuevo más tarde.',
  noDisponible: 'El servicio no está disponible en este momento. Probá de nuevo más tarde.',
  /** Web: la versión vigente llega con la página, así que recargar la trae. */
  versionDesactualizada: 'Los textos cambiaron mientras completabas el formulario. Recargá la página y revisalos de nuevo.',
  /** APK: la versión viaja dentro del build; la única salida es actualizar la app (10-B11:51: copy propio si cambia la interacción). */
  versionDesactualizadaApk: 'Los textos cambiaron. Actualizá la app para continuar.',
  /** Cierre en la web: recargar descarta la sesión en memoria, así que se dice. */
  consecuenciasDesactualizadasWeb: 'El texto de consecuencias cambió. Recargá la página e iniciá sesión de nuevo para revisarlo.',
  /** Resultado incierto del cierre, visible aunque se cierre el diálogo (10-B10:430-438). */
  cierreSinConfirmar: 'No pudimos confirmar si tu cuenta se cerró. Reintentá para conocer el resultado.',
  stepUp: 'Por seguridad, volvé a iniciar sesión para confirmar esta acción.',
} as const;

/** Mensajes de campo (sin copy en el 10: neutrales, sin códigos técnicos). */
export const MENSAJE_DE_CAMPO: Readonly<Record<string, string>> = {
  INVALID_LOCAL_IDENTIFIER: 'Ingresá un correo electrónico válido.',
  CREDENCIAL_DEMASIADO_CORTA: 'La contraseña debe tener al menos 12 caracteres.',
  CREDENCIAL_DEMASIADO_LARGA: 'La contraseña es demasiado larga.',
  A1_REQUERIDO: 'Para crear la cuenta tenés que aceptar los términos de uso.',
  A2_REQUERIDO: 'Para crear la cuenta tenés que confirmar que recibiste la información de privacidad.',
  /** 08 §24.7 a (DL-138): sin la declaración no hay alta. BE es solo para personas adultas. */
  MAYORIA_REQUERIDA: 'Para crear la cuenta tenés que declarar que tenés 18 años o más.',
  /** DL-169 (UF-01): el nombre es obligatorio, con las mismas claves que los issues de la API (`ISSUE_DEL_NOMBRE`). */
  DISPLAY_NAME_REQUIRED: 'Escribí tu nombre y apellido.',
  INVALID_DISPLAY_NAME: 'El nombre puede tener hasta 60 caracteres, sin símbolos invisibles.',
  /** DL-208 (API-ACC-10): el teléfono no queda en 8 a 15 números con el código de país (`ISSUE_DEL_TELEFONO`). */
  INVALID_PHONE: 'Revisá el teléfono: con el código de país y el de área, sin el 0 ni el 15.',
};

/**
 * DL-169 (UF-01, UF-D4 y UF-D5): el nombre al crear la cuenta y el paso «Antes de seguir», iguales en el website y en la
 * APK. Un solo campo, «Nombre y apellido».
 */
export const COPY_DEL_NOMBRE = {
  etiqueta: 'Nombre y apellido',
  /** Debajo del campo, al crear la cuenta y en «Antes de seguir». */
  ayuda: 'Es el nombre que van a ver tus profesionales.',
  /** Al crear la cuenta con Google, cuando la API propuso el nombre de esa cuenta (UF-D2). */
  ayudaConGoogle: 'Lo tomamos de tu cuenta de Google: confirmalo o corregilo.',
  /** En «Antes de seguir», cuando la API propone el nombre profesional de la identidad (UF-01, punto 4). */
  ayudaConElNombreProfesional: 'Te proponemos el de tu perfil profesional: confirmalo o corregilo.',
  antesDeSeguir: 'Antes de seguir',
  pregunta: '¿Cómo te llamás?',
  explicacion: 'Para usar BE, tu cuenta necesita tu nombre. Lo podés cambiar cuando quieras desde tu perfil.',
  guardarYSeguir: 'Guardar y seguir',
  guardando: 'Guardando…',
  salir: 'Cerrar sesión',
  /** El nombre cambió en otro lugar mientras la persona escribía (409 VERSION_CONFLICT): se volvió a leer. */
  cambioEnOtroLugar: 'Tu nombre cambió en otro lugar. Lo volvimos a leer: revisalo y guardá de nuevo.',
  /** La API pidió un paso que este cliente no sabe resolver (un paso nuevo): solo la versión nueva lo resuelve. */
  pasoDesconocidoApk: 'Para seguir, hay algo que completar en la versión nueva de la app. Actualizala para continuar.',
  pasoDesconocidoWeb: 'Para seguir, hay algo que completar en la versión nueva de BE. Recargá la página para continuar.',
  /** Al cambiar el nombre en el perfil: se cambia, no se quita (UF-D3). */
  noSeQuita: 'Tu nombre se puede cambiar, pero no quitar: es el que ven tus profesionales.',
} as const;
