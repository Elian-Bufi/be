/**
 * DL-218 (pedido de Dirección del 2026-12-03, para el simulacro): la cuenta y sus roles en el website.
 *
 * Elián probó en test con una cuenta nueva y cayó en el espacio profesional sin ser profesional. De ahí:
 * - **Los entornos** de una cuenta (`entornosDeLaCuenta`): «Mi seguimiento» (la persona, siempre), «Espacio profesional»
 *   (si la API informa el espacio profesional) y «Administración» (si alguna vez la API lo informa en la sesión común: hoy
 *   una cuenta administrativa entra por su consola, con otra sesión). Una cuenta sin el espacio profesional nunca entra a
 *   `/pro`. Mostrar un entorno no autoriza nada: cada operación la decide la API.
 * - **La sesión en una frase** (`cierreDeLaSesion`): «Tu sesión se cierra sola hoy a las 21:57; después volvés a entrar».
 * - **Los textos** de la Cuenta en tres bloques, del menú con el cambio de entorno y de la pregunta del registro.
 */
import type { NombreDeIcono } from './iconos';

// ─── Los entornos ────────────────────────────────────────────────────────────────────────────────

export const ENTORNOS = ['PERSONA', 'PROFESIONAL', 'ADMINISTRACION'] as const;
export type Entorno = (typeof ENTORNOS)[number];

/** La capacidad que la API informa en API-ACC-05 para el espacio profesional. */
export const CAPACIDAD_DEL_ESPACIO_PROFESIONAL = 'PROFESSIONAL_WORKSPACE';
/**
 * La que informaría la consola de Administración en la sesión común. Hoy la API no la informa nunca: una cuenta
 * administrativa no abre una sesión común (entra por `/admin`, con su segundo factor). Queda el lugar en el menú.
 */
export const CAPACIDAD_DE_ADMINISTRACION = 'ADMINISTRATION_CONSOLE';

export const ENTORNO = {
  PERSONA: { nombre: 'Mi seguimiento', href: '/account/home', icono: 'seguimiento', ayuda: 'Tus vínculos, tus novedades y tu privacidad' },
  PROFESIONAL: { nombre: 'Espacio profesional', href: '/pro', icono: 'asesorados', ayuda: 'Las personas que acompañás' },
  ADMINISTRACION: { nombre: 'Administración', href: '/admin', icono: 'candado', ayuda: 'La consola de BE' },
} as const satisfies Readonly<Record<Entorno, { readonly nombre: string; readonly href: string; readonly icono: NombreDeIcono; readonly ayuda: string }>>;

/** Los entornos de una cuenta, en orden: la persona siempre; los demás, si la API los informa. */
export function entornosDeLaCuenta(capacidades: readonly string[]): readonly Entorno[] {
  return ENTORNOS.filter((e) => e === 'PERSONA' || (e === 'PROFESIONAL' ? capacidades.includes(CAPACIDAD_DEL_ESPACIO_PROFESIONAL) : capacidades.includes(CAPACIDAD_DE_ADMINISTRACION)));
}

/** En qué entorno está una ruta del website: `/pro…` es el profesional; `/admin…`, Administración; lo demás, la persona. */
export function entornoDeLaRuta(ruta: string): Entorno {
  if (ruta === '/pro' || ruta.startsWith('/pro/') || ruta.startsWith('/pro?')) return 'PROFESIONAL';
  if (ruta === '/admin' || ruta.startsWith('/admin/') || ruta.startsWith('/admin?')) return 'ADMINISTRACION';
  return 'PERSONA';
}

/**
 * Cada cuánto se vuelven a leer los roles mientras hay un pedido para ser profesional esperando (además de al volver a la
 * pestaña y al tocar «Ver si ya se resolvió»): así, cuando Administración lo resuelve, el menú y la barra cambian solos.
 */
export const RELEER_LOS_ROLES_CADA_MS = 2 * 60 * 1000;
/** Volver a la pestaña relee los roles, pero no más de una vez en este lapso (cambiar de pestaña rápido no pregunta de más). */
export const RELEER_AL_VOLVER_DESPUES_DE_MS = 20 * 1000;

// ─── La sesión en una frase ──────────────────────────────────────────────────────────────────────

/** La fecha civil de un instante en una zona (`AAAA-MM-DD`). Sin zona, la del entorno que corre. */
function fechaCivilEn(momento: Date, zona: string | undefined): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(momento);
}

/** La fecha civil del día siguiente (`AAAA-MM-DD`), sin pasar por ninguna zona. */
function diaSiguiente(fechaCivil: string): string {
  const d = new Date(`${fechaCivil}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * «Tu sesión se cierra sola hoy a las 21:57; después volvés a entrar». Dice «hoy», «mañana» o la fecha («el 5 de
 * diciembre»), con la hora en 24 horas, en la zona de quien la lee (sin zona, la del entorno que corre: el navegador).
 */
export function cierreDeLaSesion(vence: string, ahora: Date = new Date(), zona?: string): string {
  const momento = new Date(vence);
  const hora = new Intl.DateTimeFormat('es-AR', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(momento);
  const dia = fechaCivilEn(momento, zona);
  const hoy = fechaCivilEn(ahora, zona);
  const cuando =
    dia === hoy ? 'hoy' : dia === diaSiguiente(hoy) ? 'mañana' : `el ${new Intl.DateTimeFormat('es-AR', { timeZone: zona, day: 'numeric', month: 'long' }).format(momento)}`;
  return `Tu sesión se cierra sola ${cuando} a las ${hora}; después volvés a entrar.`;
}

// ─── Los textos ──────────────────────────────────────────────────────────────────────────────────

/** El menú «Cuenta» de la cabecera: el cambio de entorno, arriba. */
export const COPY_MENU_DE_ENTORNOS = {
  titulo: 'Ir a',
  actual: 'estás acá',
} as const;

/** La Cuenta en tres bloques: «Tu cuenta», «Como persona» y «Como profesional». */
export const COPY_CUENTA = {
  tuCuenta: 'Tu cuenta',
  tuCuentaQueEs: 'Tu nombre, cómo entrás, tu sesión, tus datos y el estado de la cuenta.',
  comoPersona: 'Como persona',
  comoPersonaQueEs: 'Lo que usás para llevar tu seguimiento con tus profesionales.',
  comoProfesional: 'Como profesional',
  tuSesion: 'Tu sesión',
  cerrarSesionNoCierraLaCuenta: 'Cerrar sesión no cierra tu cuenta.',
  estadoDeLaCuenta: 'Estado de la cuenta',
  estadoOperativo: 'Estado operativo',
  estadoQueEs: 'Indica si podés usar tu cuenta. No es una habilitación profesional ni una autorización sobre datos.',
  vinculos: 'Ver tus vínculos',
  tratamiento: 'Tratamiento de datos de salud',
  verPrivacidad: 'Ver Privacidad',
  ayuda: 'Ayuda',
  irAlEspacio: 'Ir al Espacio profesional',
  tusAreas: 'Tus áreas',
  sinAreas: 'Todavía no tenés áreas presentadas.',
  noCertifica: 'Habilitar para operar en BE no es certificar una matrícula.',
} as const;

/** La pregunta del registro (DL-218): para qué viene a BE. La segunda lleva, después del alta, al pedido para ser profesional. */
export const PARA_QUE_VENIS = ['SEGUIMIENTO', 'PROFESIONAL'] as const;
export type ParaQueVenis = (typeof PARA_QUE_VENIS)[number];
export const COPY_PARA_QUE_VENIS = {
  pregunta: '¿Para qué venís a BE?',
  SEGUIMIENTO: 'Llevar mi seguimiento con profesionales',
  SEGUIMIENTO_AYUDA: 'Registrás desde la app y compartís con quien te acompaña.',
  PROFESIONAL: 'Acompañar a personas como profesional',
  PROFESIONAL_AYUDA: 'Después de crear la cuenta pedís el acceso como profesional: Administración lo revisa.',
  /** Lo que dice el alta creada, si eligió acompañar como profesional (sin auto-login: entra y sigue al pedido). */
  creadaProfesional: 'Al iniciar sesión seguís con el pedido del acceso como profesional.',
} as const;
