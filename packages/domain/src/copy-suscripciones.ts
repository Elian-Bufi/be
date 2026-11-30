/**
 * WP-SUSCRIPCIONES (DL-206) · los textos de las suscripciones: «Tu suscripción» del profesional, la página del pago
 * simulado y lo comercial de Administración. Un solo lugar, para que la pantalla y sus pruebas digan lo mismo.
 * - Se dice «suscripción», «plan», «cobro», «baja»; nunca un juicio sobre quien no pagó o se pasó del plan gratuito
 *   (SUS-D01: no se bloquea nada).
 * - En prueba se dice siempre que no se cobra dinero real (Dirección, 2026-11-30).
 * - Administración «habilita, pero no mira»: ningún texto de lo comercial nombra un dato de salud.
 */
import { ALCANCES, ETIQUETA_DE_ALCANCE, type Alcance } from './alcance';
import { ETIQUETA_DE_LA_PERIODICIDAD, pesos, type EstadoDeCobro, type EstadoDeSuscripcion, type Periodicidad } from './suscripciones';

/** Las palabras de cada estado, en la lista y en los chips. */
export const ESTADO_DE_SUSCRIPCION_EN_PALABRAS: Readonly<Record<EstadoDeSuscripcion, string>> = {
  PENDING: 'Pendiente de pago',
  ACTIVE: 'Activa',
  PAUSED: 'Pausada',
  CANCELLED: 'Cancelada',
  EXPIRED: 'Vencida',
};

export const ESTADO_DE_COBRO_EN_PALABRAS: Readonly<Record<EstadoDeCobro, string>> = {
  APPROVED: 'Aprobado',
  PENDING: 'Pendiente',
  REJECTED: 'Rechazado',
  REFUNDED: 'Devuelto',
};

export const QUIEN_CANCELA_EN_PALABRAS = { PROFESSIONAL: 'El profesional', ADMINISTRATION: 'Administración', PROVIDER: 'Mercado Pago' } as const;

/** «Pack completo» o «Nutrición y Entrenamiento». */
export function areasEnPalabras(areas: readonly Alcance[]): string {
  const ordenadas = ALCANCES.filter((a) => areas.includes(a));
  if (ordenadas.length === ALCANCES.length) return 'Pack completo';
  const nombres = ordenadas.map((a) => ETIQUETA_DE_ALCANCE[a]);
  return nombres.length <= 1 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** «10 personas» o «1 persona». */
export const personasEnPalabras = (n: number): string => (n === 1 ? '1 persona' : `${n} personas`);

/** «Pack completo · 10 personas · Mensual». */
export function nombreDelPlan(p: { readonly scopes: readonly Alcance[]; readonly people: number; readonly period: Periodicidad }): string {
  return `${areasEnPalabras(p.scopes)} · ${personasEnPalabras(p.people)} · ${ETIQUETA_DE_LA_PERIODICIDAD[p.period]}`;
}

/** «$ 40.000 por mes» o «$ 270.000 cada 3 meses». */
export function precioEnPalabras(monto: number, meses: number): string {
  return `${pesos(monto)} ${meses === 1 ? 'por mes' : `cada ${meses} meses`}`;
}

/** Lo que el comprador ve en Mercado Pago como motivo (`reason`) y en sus notificaciones. */
export function motivoDelCobro(p: { readonly scopes: readonly Alcance[]; readonly people: number; readonly period: Periodicidad }): string {
  return `BE · ${nombreDelPlan(p)}`;
}

export const COPY_SUSCRIPCIONES = {
  modoPrueba: 'Modo prueba: no se cobra dinero real.',
  simulado: 'Mercado Pago no está configurado en este ambiente: el pago es simulado y no sale de BE.',
  menu: 'Tu suscripción',
  menuNota: 'Tu plan, el pago y la baja',
  titulo: 'Tu suscripción',
  bajada: 'Tu plan de BE como profesional. Las personas que acompañás usan BE gratis.',
  ayuda:
    'Se paga por persona activa, por área y por mes, de a bloques de personas. Con las tres áreas juntas (pack completo) y pagando más de un mes por adelantado, el precio por persona baja. El plan no cambia lo que podés hacer en BE: las áreas las habilita Administración, aparte, y ni un pago pendiente ni pasarte de lo contratado cortan nada. Una persona activa es la que tiene un vínculo aceptado, su autorización vigente y un seguimiento abierto con vos.',
  tuPlan: 'Tu plan',
  gratuito: (tope: number) => `Estás en el plan gratuito: hasta ${personasEnPalabras(tope)} activas, todas las áreas, sin vencimiento.`,
  gratuitoAyuda: 'No pasa por Mercado Pago. Cuando acompañes a más personas, elegí un plan abajo.',
  personasActivas: (n: number) => (n === 1 ? 'Hoy acompañás a 1 persona activa.' : `Hoy acompañás a ${n} personas activas.`),
  porEncimaDelGratuito: (n: number, tope: number) => `Son ${n} más que las ${tope} del plan gratuito. No se corta nada: Administración lo ve y te contacta.`,
  porEncimaDeLoContratado: (n: number) => `Son ${personasEnPalabras(n)} más que las contratadas. No se corta nada: Administración lo ve y te contacta.`,
  desde: (fecha: string) => `Activa desde el ${fecha}.`,
  proximoCobro: (fecha: string) => `Próximo cobro: ${fecha}.`,
  creada: (fecha: string) => `La elegiste el ${fecha}.`,
  cancelada: (fecha: string, quien: string) => `Cancelada el ${fecha} · ${quien}.`,
  /** SUS-D21: una baja no corta lo pagado. */
  pagadaHasta: (fecha: string) => `Pagada hasta el ${fecha}; no se renueva.`,
  pagadaHastaAyuda: 'Hasta esa fecha seguís con lo que contrataste. Después, si no elegís otro plan, pasás al plan gratuito.',
  elegir: 'Elegir un plan',
  cambiarDePlan: 'Elegir otro plan',
  elegirAyuda: 'El precio queda fijo para tu suscripción: si BE cambia la tarifa después, la tuya sigue igual.',
  areas: 'Qué áreas',
  pack: 'Pack completo',
  packAyuda: 'Las tres áreas juntas, con el precio por persona del pack.',
  personas: 'Cuántas personas',
  personasAyuda: (bloque: number) => `De a ${bloque}: es lo que podés acompañar como personas activas.`,
  sugerencia: (n: number) => `Con tus personas activas de hoy alcanza con ${n}.`,
  menosPersonas: 'Menos personas',
  masPersonas: 'Más personas',
  periodicidad: 'Cada cuánto pagás',
  prepagoAyuda: 'Pagando más de un mes por adelantado, el precio por persona es el de prepago.',
  sinAreas: 'Elegí al menos un área.',
  total: 'Total',
  totalPorPeriodo: (monto: string, meses: number) => (meses === 1 ? `${monto} por mes` : `${monto} cada ${meses} meses`),
  equivaleA: (monto: string) => `Equivale a ${monto} por mes.`,
  desglose: 'Cómo se calcula',
  lineaDelDesglose: (area: string, modalidad: string, precio: string, personas: number, subtotal: string) => `${area}: ${precio} por persona (${modalidad}) × ${personas} = ${subtotal} por mes`,
  porPersona: (monto: string) => `${monto} por persona por mes`,
  pagar: 'Pagar con Mercado Pago',
  pagando: 'Preparando el pago…',
  pagarAyuda: 'Escaneá el código con el teléfono o abrí el enlace. Al terminar, volvé acá y tocá «Ya pagué, ver el estado».',
  codigoQr: 'Código QR del pago con Mercado Pago',
  abrirEnlace: 'Abrir el pago en Mercado Pago',
  copiarEnlace: 'Copiar el enlace',
  enlaceCopiado: 'Enlace copiado.',
  yaPague: 'Ya pagué, ver el estado',
  consultando: 'Consultando a Mercado Pago…',
  sigueSinPago: 'Mercado Pago todavía no informó el pago. Si recién pagaste, esperá unos segundos y volvé a consultar.',
  pagoConfirmado: 'Listo: el pago se confirmó y tu suscripción quedó activa.',
  cancelar: 'Dar de baja la suscripción',
  cancelarPendiente: 'Descartar este pago',
  confirmarBaja: '¿Dar de baja tu suscripción?',
  confirmarDescarte: '¿Descartar este pago?',
  confirmarBajaAyuda:
    'Se cancela ya en Mercado Pago y no se te cobra más. Lo que ya pagaste sigue hasta que termine su período; después, el plan gratuito. No se borra nada de BE: tus personas y sus datos siguen como están.',
  confirmarDescarteAyuda: 'BE le pregunta antes a Mercado Pago si ya pagaste: si es así, la suscripción queda activa y no se descarta.',
  siDarDeBaja: 'Sí, dar de baja',
  siDescartar: 'Sí, descartar',
  noDarDeBaja: 'No, volver',
  dandoDeBaja: 'Dando de baja…',
  bajaHecha: 'Listo: tu suscripción quedó cancelada. No se te cobra más.',
  pagoDescartado: 'Listo: descartaste el pago pendiente. Seguís en el plan gratuito.',
  /** API-SUS-03 y 05 con 409: la pendiente ya se pagó en Mercado Pago. */
  yaSePago: 'Ese pago ya se hizo: tu suscripción está activa. Si querés, podés darla de baja.',
  cobros: 'Cobros',
  sinCobros: 'Todavía no hay cobros.',
  tarifaCambio: 'La tarifa cambió recién. Revisá el total y volvé a elegir.',
  yaTenesUna: 'Ya tenés una suscripción activa. Para cambiar de plan, dala de baja y elegí otro.',
  noConfigurado: 'Los pagos no están disponibles en este ambiente.',
  proveedorCaido: 'Mercado Pago no respondió. Probá de nuevo en un rato: no se cobró nada.',
  /** Un 4xx de Mercado Pago en el alta: es la configuración, no una caída. */
  proveedorRechazo: 'Mercado Pago no aceptó el pedido, así que no se creó ningún pago. Es la configuración de BE: avisale a Administración.',
  /** La baja que no se hizo: la suscripción sigue y puede cobrar. Nunca «no se cobró nada». */
  bajaSinRespuesta: 'Mercado Pago no respondió y la baja no se hizo: la suscripción sigue y puede cobrar el próximo período. Probá de nuevo en un rato.',
  bajaRechazada: 'Mercado Pago no aceptó la baja: la suscripción sigue y puede cobrar el próximo período. Avisale a Administración para que la cancele.',
  consultaRechazada: 'Mercado Pago no aceptó la consulta. Es la configuración de BE: avisale a Administración.',
  soloProfesionales: 'Las suscripciones son de los profesionales.',
  sinCorreo: 'Para pagar con Mercado Pago, tu cuenta necesita un correo.',
  pagoSimulado: {
    titulo: 'Pago simulado',
    marca: 'Mercado Pago · simulado',
    bajada: 'Esta página hace de Mercado Pago mientras no esté configurado. Nada de esto mueve dinero.',
    queSePaga: 'Qué se paga',
    aprobar: 'Aprobar el pago',
    rechazar: 'Rechazar el pago',
    aprobado: 'Pago aprobado. La suscripción quedó activa.',
    rechazado: 'Pago rechazado. La suscripción sigue pendiente: podés intentar de nuevo.',
    cancelado: 'Esta suscripción ya está dada de baja.',
    volver: 'Volver a BE',
    noEncontrado: 'Este pago no existe o ya no está disponible.',
    decidiendo: 'Un momento…',
  },
} as const;

export const COPY_COMERCIAL_EN_ADMINISTRACION = {
  menu: 'Comercial',
  menuNota: 'Suscripciones, cobros y tarifa',
  cuentasMenu: 'Cuentas y permisos',
  cuentasMenuNota: 'Cuentas por rol y habilitaciones por área',
  titulo: 'Comercial',
  bajada: 'Las suscripciones de los profesionales, sus cobros y la tarifa. Sin pago no se corta nada: acá se ve y se decide.',
  noMira: 'Administración habilita, pero no mira: acá no hay planes, registros ni datos de salud de nadie.',
  pestanas: { resumen: 'Resumen', suscripciones: 'Suscripciones', tarifa: 'Tarifa' },
  resumen: {
    titulo: (mes: string) => `Resumen de ${mes}`,
    ayuda:
      'Activas: autorizadas en Mercado Pago. El ingreso mensual recurrente suma lo que cobran por mes las activas; un prepago cuenta su parte de cada mes. Personas contratadas: las de las activas, por área (el pack suma en las tres). Altas: activadas en el mes. Bajas: canceladas en el mes, de las que llegaron a estar activas (descartar un pago pendiente no es una baja). Para revisar: Mercado Pago las informó activas después de la baja. Los cobros pendientes son de cualquier mes.',
    activas: 'Activas',
    pausadas: 'Pausadas',
    pendientes: 'Pendientes de pago',
    ingreso: 'Ingreso mensual recurrente',
    altas: 'Altas del mes',
    bajas: 'Bajas del mes',
    paraRevisar: 'Para revisar',
    paraRevisarNota: 'Mercado Pago las informó activas después de la baja: BE le volvió a pedir la baja. Revisá sus cobros.',
    sinPagos: 'Pagos no disponibles en este ambiente: Mercado Pago no está configurado o su cuenta no se confirmó como de prueba.',
    personas: 'Personas contratadas',
    personasPorArea: 'Personas contratadas por área',
    gratuito: 'En el plan gratuito',
    gratuitoNota: (tope: number) => `Profesionales sin suscripción activa (hasta ${tope} personas activas).`,
    excedenElGratuito: (n: number) => (n === 1 ? '1 excede el plan gratuito' : `${n} exceden el plan gratuito`),
    cobrosAprobados: 'Cobros aprobados del mes',
    cobrosRechazados: 'Cobros rechazados del mes',
    cobrosPendientes: 'Cobros pendientes',
    porPlan: 'Activas por plan',
    sinActivas: 'Todavía no hay suscripciones activas.',
    plan: 'Plan',
    cantidad: 'Suscripciones',
    personasColumna: 'Personas',
    mensualizado: 'Por mes',
    cantidadYMonto: (n: number, monto: number) => `${n} · ${pesos(monto)}`,
  },
  lista: {
    titulo: 'Suscripciones',
    buscar: 'Buscar por nombre o correo',
    buscarBoton: 'Buscar',
    estado: 'Estado',
    area: 'Área',
    todas: 'Todas',
    coinciden: (n: number) => (n === 1 ? '1 suscripción' : `${n} suscripciones`),
    vacio: 'Ninguna suscripción coincide.',
    vacioSinFiltros: 'Todavía no hay suscripciones.',
    profesional: 'Profesional',
    plan: 'Plan',
    estadoColumna: 'Estado',
    monto: 'Monto',
    ultimoCobro: 'Último cobro',
    sinCobros: 'Sin cobros',
    abrir: 'Ver el detalle',
    verMas: 'Ver más',
    paraRevisar: 'Para revisar',
    soloParaRevisar: 'Solo las que hay que revisar',
    pagadaHasta: (fecha: string) => `Pagada hasta el ${fecha}`,
  },
  detalle: {
    titulo: 'Detalle de la suscripción',
    volver: 'Volver a la lista',
    referencia: 'Referencia en el proveedor',
    personasActivas: (n: number) => (n === 1 ? '1 persona activa hoy' : `${n} personas activas hoy`),
    porEncima: (n: number) => (n === 1 ? '1 por encima de lo contratado' : `${n} por encima de lo contratado`),
    cobros: 'Cobros',
    sinCobros: 'Sin cobros todavía.',
    eventos: 'Notificaciones del proveedor',
    eventosAyuda: 'Cada aviso que mandó Mercado Pago, verificado con su firma. BE no le cree al aviso: con él vuelve a consultar el estado.',
    sinEventos: 'Sin notificaciones todavía.',
    estadoDelEvento: { RECEIVED: 'Recibida', PROCESSED: 'Procesada', IGNORED: 'Sin efecto', FAILED: 'No se pudo procesar' },
    cancelar: 'Cancelar la suscripción',
    cancelarAyuda: 'La cancela en Mercado Pago y no se cobra más. No cambia las habilitaciones ni el acceso del profesional.',
    fundamento: 'Fundamento interno',
    fundamentoAyuda: 'Lo ve solo Administración.',
    fundamentoRequerido: 'Escribí el fundamento interno.',
    confirmar: 'Cancelar la suscripción',
    noCancelar: 'Volver',
    cancelando: 'Cancelando…',
    cancelada: 'Suscripción cancelada.',
    cambio: 'La suscripción cambió mientras la mirabas. Volvé a leerla antes de decidir.',
    quien: 'Quién la canceló',
    tarifa: (version: number) => `Cotizada con la tarifa ${version}`,
    pagadaHasta: 'Pagada hasta',
    pagadaHastaValor: (fecha: string) => `${fecha}; no se renueva`,
    paraRevisar: 'Para revisar',
    activaEnElProveedor: (fecha: string) => `Mercado Pago la informó activa el ${fecha}, aunque en BE ya estaba dada de baja.`,
    bajaConfirmada: (fecha: string) => `BE le volvió a pedir la baja y Mercado Pago la confirmó el ${fecha}. Revisá los cobros desde la primera fecha.`,
    bajaSinConfirmar: 'BE le volvió a pedir la baja y Mercado Pago todavía no la confirmó: cancelala desde Mercado Pago y revisá los cobros.',
    bajaSinRespuesta: 'Mercado Pago no respondió y la baja no se hizo: la suscripción sigue y puede cobrar. Probá de nuevo en un rato.',
    bajaRechazada: 'Mercado Pago no aceptó la baja: la suscripción sigue. Revisá la configuración de la cuenta o cancelala desde Mercado Pago.',
  },
  tarifa: {
    titulo: 'Tarifa',
    ayuda:
      'Precio por persona activa, por área y por mes, en pesos enteros. Mensual: el de siempre. Pack completo: con las tres áreas juntas, por mes. Prepago: pagando cada 3, 6 o 12 meses. Cada cambio es una versión nueva: quien ya está suscripto sigue con el monto que cotizó.',
    version: (n: number) => `Versión ${n}`,
    vigenteDesde: (fecha: string) => `Vigente desde el ${fecha}`,
    area: 'Área',
    mensual: 'Mensual',
    pack: 'Pack completo',
    prepago: 'Prepago',
    bloque: 'Tamaño del bloque',
    bloqueAyuda: 'De a cuántas personas se contrata.',
    gratuito: 'Tope del plan gratuito',
    gratuitoAyuda: 'Cuántas personas activas cubre, sin pagar.',
    regla: 'Pack y prepago juntos',
    reglaAyuda: 'Por ahora no se suman: rige el menor. Está a confirmar por Dirección.',
    suscripciones: (n: number) => (n === 1 ? '1 suscripción con esta versión' : `${n} suscripciones con esta versión`),
    historia: 'Versiones anteriores',
    sinHistoria: 'Es la primera versión.',
    editar: 'Fijar una tarifa nueva',
    fundamento: 'Fundamento interno',
    guardar: 'Fijar la tarifa',
    guardando: 'Guardando…',
    cancelarEdicion: 'Volver sin cambios',
    fijada: (n: number) => `Tarifa ${n} fijada. Las suscripciones existentes siguen con su monto.`,
    cambio: 'Otra consola fijó una tarifa mientras editabas. Volvé a leerla.',
    semilla: 'Semilla',
    fueraDeRango: 'Revisá los importes: pesos enteros, de 1 a 1.000.000; el bloque, de 1 a 100; el tope, de 0 a 100.',
    descuentoMayor: 'El pack y el prepago son descuentos: en cada área, ninguno puede pasar del precio mensual.',
    mismaTarifa: 'Es la misma tarifa que la vigente: cambiá algún importe.',
    personas: (n: number) => (n === 1 ? '1 persona' : `${n} personas`),
  },
  cuentas: {
    titulo: 'Cuentas y permisos',
    bajada: 'Cuántas cuentas hay por rol y en qué áreas puede operar cada profesional. Una cuenta cuenta en un solo rol.',
    ayuda:
      'Profesionales: cuentas con perfil profesional. Personas: las demás cuentas, sin perfil profesional ni rol de Administración. Activas en 30 días: abrieron una sesión en ese lapso. Las cuentas cerradas no cuentan en ningún rol.',
    rol: { PROFESSIONAL: 'Profesionales', PERSON: 'Personas', ADMINISTRATION: 'Administración' },
    total: 'Total',
    altas: 'Altas del mes',
    activas: 'Activas en 30 días',
    cerradas: (n: number) => (n === 1 ? '1 cuenta cerrada, que no cuenta.' : `${n} cuentas cerradas, que no cuentan.`),
    permisos: 'Habilitaciones por área',
    permisosAyuda: 'La situación de cada área, la misma de la ficha del profesional. La suscripción no la cambia: son dos cosas aparte.',
    suscripcion: 'Suscripción',
    planGratuito: 'Plan gratuito',
  },
} as const;
