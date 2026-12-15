/**
 * Los ejemplos de los vacíos (DL-211; decisión de Dirección del 2026-12-02): «cada espacio vacío, en la app y en la web,
 * cuando entra una persona y no tiene datos, debería tener unos datos y decir que es un ejemplo de lo que aparecería ahí».
 * Es el único lugar de donde salen; cada pantalla los dibuja con sus propias piezas, debajo de su aviso de vacío.
 *
 * Las reglas, que acotan la decisión con el legajo (B10-10 §15-§16, B10-08 §7 y §29, B10-02 §16, DL-025):
 * - **Solo ante un vacío confirmado:** la lectura llegó y no trajo nada. Nunca mientras carga, ante una falla, sin acceso
 *   al área, sin A3 ni con filtros puestos. Eso lo decide la pantalla; acá no hay estado.
 * - **Con forma de respuesta de la API** y validados con sus mismos esquemas (`ejemplos.test.ts`): una pantalla los recibe
 *   como recibiría los reales, sin un camino aparte. Nunca viajan a la API: los identificadores empiezan con `ejemplo-`
 *   (`esDeEjemplo`) y la pieza que los muestra no recibe la sesión ni acciones.
 * - **Los nombres llevan «(ejemplo)» adentro:** una captura recortada no pierde la marca. Nunca un nombre de la cohorte de
 *   test ni de una persona real.
 * - **Las fechas salen de «hoy»** (el día civil con que la API clasificó la cartera): «Tu semana» muestra sus columnas
 *   con algo adentro el día que se mire.
 * - **Nada califica:** sin porcentajes de adherencia, sin rachas, sin colores que juzguen (TEST-PRJ-009; B05).
 * - **La web de la persona no muestra datos de salud de ejemplo** (DL-025): para ella hay vínculos y novedades, nada más.
 */
import type { CarteraResponse, PendienteDeCartera } from './contratos-cartera';
import type { ListaDeNovedadesResponse, Novedad } from './contratos-novedades';
import type { ListaDeVinculosResponse, Vinculo } from './contratos-vinculo';

/** Lo que dice la pieza que muestra un ejemplo, igual en la web y en la app. */
export const COPY_EJEMPLOS = {
  marca: 'Ejemplo',
  /** La línea de cada ejemplo: «Así se va a ver cuando acompañes a alguien.» */
  asiSeVa: (cuando: string) => `Así se va a ver cuando ${cuando}.`,
  rotulo: (cuando: string) => `Ejemplo: así se va a ver cuando ${cuando}`,
  ocultar: 'Ocultar ejemplos',
  mostrar: 'Mostrar el ejemplo',
  ocultos: 'Ocultaste los ejemplos.',
  /** Lo que se agrega a un nombre inventado. */
  sufijo: ' (ejemplo)',
} as const;

/** Lo que va después de «Así se va a ver cuando…», por lugar. */
export const CUANDO_DEL_EJEMPLO = {
  personas: 'acompañes a alguien en BE',
  teToca: 'tengas algo que resolver con las personas que acompañás',
  semana: 'acuerdes revisiones con las personas que acompañás',
  esperan: 'esperes la respuesta de una persona',
  analizar: 'la persona registre en el período',
  patrones: 'haya registros de la persona en el período',
  resumen: 'la persona empiece a registrar',
  tusProfesionales: 'aceptes el vínculo con tu profesional',
  novedades: 'tus profesionales hagan algo en BE',
} as const;

/** Todo identificador de ejemplo empieza así: nunca es el de una cuenta real. */
export const PREFIJO_DE_EJEMPLO = 'ejemplo-';
export const esDeEjemplo = (id: string): boolean => id.startsWith(PREFIJO_DE_EJEMPLO);
export const conMarcaDeEjemplo = (nombre: string): string => `${nombre}${COPY_EJEMPLOS.sufijo}`;

/** Las tres personas de ejemplo de todo BE. */
export const PERSONAS_DE_EJEMPLO = {
  martina: { identityId: `${PREFIJO_DE_EJEMPLO}martina`, displayName: conMarcaDeEjemplo('Martina') },
  tomas: { identityId: `${PREFIJO_DE_EJEMPLO}tomas`, displayName: conMarcaDeEjemplo('Tomás') },
  lucia: { identityId: `${PREFIJO_DE_EJEMPLO}lucia`, displayName: conMarcaDeEjemplo('Lucía') },
} as const;

/** La profesional de ejemplo, para lo que ve la persona. */
export const PROFESIONAL_DE_EJEMPLO = { identityId: `${PREFIJO_DE_EJEMPLO}profesional`, displayName: conMarcaDeEjemplo('Lic. Paula') } as const;

const ZONA = 'America/Argentina/Buenos_Aires';

/** El día civil `n` días después (o antes, con `n` negativo) de `fecha` (AAAA-MM-DD). */
export function sumarDiasAlDiaCivil(fecha: string, n: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Un instante de mediodía en Buenos Aires de ese día. */
const instante = (fecha: string): string => `${fecha}T15:00:00Z`;
const PAGINA_UNICA = { limit: 20, nextCursor: null, hasMore: false } as const;

/**
 * La cartera de ejemplo del escritorio profesional (API-CAR-01): una revisión mañana, otra vencida hace dos días, otra en
 * cinco, una toma por registrar y un formulario que espera respuesta. Alcanza para «Te toca a vos», «Tu semana» y
 * «Esperan respuesta».
 */
export function carteraDeEjemplo(hoy: string): CarteraResponse {
  const { martina, tomas, lucia } = PERSONAS_DE_EJEMPLO;
  const base = (p: Pick<PendienteDeCartera, 'advisee' | 'domain' | 'kind' | 'since' | 'open'> & Partial<PendienteDeCartera>): PendienteDeCartera => ({
    relationshipId: `${p.advisee.identityId}-${p.domain}`,
    daysOverdue: null,
    daysUntil: null,
    lastActivityAt: null,
    activityCount: 0,
    ...p,
  });
  const items: PendienteDeCartera[] = [
    base({ advisee: martina, domain: 'training', kind: 'REVIEW_OVERDUE', since: sumarDiasAlDiaCivil(hoy, -2), daysOverdue: 2, open: { view: 'revisiones' }, lastActivityAt: instante(sumarDiasAlDiaCivil(hoy, -1)), activityCount: 3 }),
    base({ advisee: martina, domain: 'nutrition', kind: 'REVIEW_DUE_SOON', since: sumarDiasAlDiaCivil(hoy, 1), daysUntil: 1, open: { view: 'revisiones' }, lastActivityAt: instante(hoy), activityCount: 19 }),
    base({ advisee: tomas, domain: 'training', kind: 'REVIEW_DUE_SOON', since: sumarDiasAlDiaCivil(hoy, 5), daysUntil: 5, open: { view: 'revisiones' }, lastActivityAt: instante(sumarDiasAlDiaCivil(hoy, -2)), activityCount: 2 }),
    base({ advisee: lucia, domain: 'anthropometry', kind: 'ANTHRO_DRAFT_PENDING', since: sumarDiasAlDiaCivil(hoy, -1), open: { view: 'preparacion' } }),
    base({ advisee: tomas, domain: 'nutrition', kind: 'FORM_REQUEST_OPEN', since: sumarDiasAlDiaCivil(hoy, -4), open: { view: 'solicitudes' } }),
  ];
  return { data: { today: hoy, timeZone: ZONA, period: { start: null, end: null }, partialView: false, items }, page: { limit: 50, nextCursor: null, hasMore: false } };
}

/** Un vínculo de ejemplo, aceptado y con acceso. */
function vinculo(profesional: Vinculo['professional'], asesorado: Vinculo['advisee'], area: 'NUTRICION' | 'ENTRENAMIENTO' | 'ANTROPOMETRIA', desde: string): Vinculo {
  const ALCANCE = {
    NUTRICION: { label: 'Nutrición', purpose: 'ACOMPANAMIENTO_NUTRICIONAL' },
    ENTRENAMIENTO: { label: 'Entrenamiento', purpose: 'PLANIFICACION_DEL_ENTRENAMIENTO' },
    ANTROPOMETRIA: { label: 'Antropometría', purpose: 'EVALUACION_ANTROPOMETRICA' },
  } as const;
  return {
    relationshipId: `${PREFIJO_DE_EJEMPLO}${asesorado.identityId.slice(PREFIJO_DE_EJEMPLO.length)}-${area.toLowerCase()}`,
    version: 'v1',
    professional: profesional,
    advisee: asesorado,
    scope: { code: area, label: ALCANCE[area].label },
    purpose: ALCANCE[area].purpose,
    relationshipState: 'ACEPTADO',
    consentState: 'ACTIVE',
    accessMode: 'CONTEXTUAL',
    pausedBy: null,
    acceptedAt: instante(desde),
  };
}

/**
 * Las personas que acompaña un profesional nuevo, de ejemplo (REL-05): Martina en Nutrición y Entrenamiento, Tomás en
 * Entrenamiento y Lucía en Antropometría. `profesional` es la cuenta que mira: el directorio la necesita para separar sus
 * vínculos como profesional.
 */
export function vinculosDeEjemplo(profesional: Vinculo['professional'], hoy: string): ListaDeVinculosResponse {
  const { martina, tomas, lucia } = PERSONAS_DE_EJEMPLO;
  return {
    data: [
      vinculo(profesional, martina, 'NUTRICION', sumarDiasAlDiaCivil(hoy, -60)),
      vinculo(profesional, martina, 'ENTRENAMIENTO', sumarDiasAlDiaCivil(hoy, -45)),
      vinculo(profesional, tomas, 'ENTRENAMIENTO', sumarDiasAlDiaCivil(hoy, -30)),
      vinculo(profesional, lucia, 'ANTROPOMETRIA', sumarDiasAlDiaCivil(hoy, -12)),
    ],
    page: PAGINA_UNICA,
  };
}

/** Los profesionales de una persona, de ejemplo: la Lic. Paula en Nutrición. Sin ningún dato de salud (DL-025). */
export function vinculosDeEjemploDeLaPersona(persona: Vinculo['advisee'], hoy: string): ListaDeVinculosResponse {
  return { data: [vinculo(PROFESIONAL_DE_EJEMPLO, persona, 'NUTRICION', sumarDiasAlDiaCivil(hoy, -30))], page: PAGINA_UNICA };
}

/** Las novedades de una persona, de ejemplo: qué pasó, quién y cuándo; nunca el contenido (UC-P30). */
export function novedadesDeEjemploDeLaPersona(hoy: string): ListaDeNovedadesResponse {
  const p = PROFESIONAL_DE_EJEMPLO;
  const novedad = (n: number, kind: string, title: string, body: string, fecha: string, view: string): Novedad => ({
    newsId: `${PREFIJO_DE_EJEMPLO}novedad-${n}`,
    kind,
    scope: 'NUTRICION',
    source: p,
    title,
    body,
    date: null,
    occurredAt: instante(fecha),
    recordedAt: instante(fecha),
    readAt: instante(fecha),
    open: { view, referenceId: null },
  });
  return {
    data: [
      novedad(1, 'REVIEW_RECORDED', `${p.displayName} registró una revisión`, 'Te la comparte por fuera de la app: el informe por correo y la presentación en una reunión.', sumarDiasAlDiaCivil(hoy, -2), 'NUTRITION_REVIEW'),
      novedad(2, 'PLAN_ACTIVATED', `${p.displayName} activó tu plan de Nutrición`, 'Lo ves en la app de BE.', sumarDiasAlDiaCivil(hoy, -20), 'NUTRITION'),
      novedad(3, 'RELATIONSHIP_REQUEST_RECEIVED', `${p.displayName} te envió una solicitud de vínculo`, 'Para acompañarte en Nutrición.', sumarDiasAlDiaCivil(hoy, -31), 'RELATIONSHIPS'),
    ],
    page: PAGINA_UNICA,
    unreadCount: 0,
  };
}
