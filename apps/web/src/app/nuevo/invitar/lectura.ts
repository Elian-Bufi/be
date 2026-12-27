/**
 * Invitar a alguien, pedir un vínculo y lo que se mandó, sin React ni red: qué áreas se marcan, cómo se dice cada invitación y qué
 * quiere decir cada respuesta.
 * - **Una invitación es un renglón,** aunque sea de varias áreas: por dentro la API guarda una por área (DL-243).
 * - **De un pedido que no salió no se dice por qué:** si ese código no es de nadie, la respuesta es la misma que si esa cuenta no puede
 *   recibirlo.
 */
import { areasMarcadasAlInvitar, COPY_INVITACION, COPY_VINCULO, puedeInvitarConEstasAreas, type Alcance, type EstadoDeInvitacion, type InvitacionEnLaLista, type Resultado, type SolicitudDeVinculo } from '@be/domain';
import { agruparInvitaciones, estadoDelGrupoEnLaLista } from '../../pro/invitaciones-por-grupo';

const ZONA = 'America/Argentina/Buenos_Aires';

// ─── Las áreas ────────────────────────────────────────────────────────────────────────────────

/** Qué ve el profesional de cada una, si la persona lo acepta. */
export const QUE_COMPARTE: Readonly<Record<Alcance, string>> = {
  NUTRICION: 'comidas, plan y revisiones',
  ENTRENAMIENTO: 'sesiones, plan y revisiones',
  ANTROPOMETRIA: 'tomas y cálculos',
};

/** «Nutrición, Entrenamiento y Antropometría». */
export const enFrase = (cosas: readonly string[]): string => (cosas.length < 2 ? (cosas[0] ?? '') : `${cosas.slice(0, -1).join(', ')} y ${cosas.at(-1)}`);

/** Las que quedan marcadas después de tocar una: sin Nutrición ni Entrenamiento, Antropometría se va con ellas. */
export function alTocarUna(disponibles: readonly Alcance[], marcadas: readonly Alcance[], area: Alcance): readonly Alcance[] {
  const tocadas = marcadas.includes(area) ? marcadas.filter((a) => a !== area) : [...marcadas, area];
  return lasMarcadas(disponibles, tocadas);
}
export const lasMarcadas = (disponibles: readonly Alcance[], marcadas: readonly Alcance[]): readonly Alcance[] =>
  areasMarcadasAlInvitar(disponibles, marcadas)
    .filter((c) => c.marcada)
    .map((c) => c.area);

/** Por qué esta cuenta no puede invitar, si no puede. */
export const porQueNoInvita = (disponibles: readonly Alcance[]): string | null => (puedeInvitarConEstasAreas(disponibles) ? null : disponibles.length === 0 ? COPY_INVITACION.sinAreasParaInvitar : COPY_INVITACION.soloAntropometria);

// ─── Las que se mandaron ──────────────────────────────────────────────────────────────────────

export interface UnaInvitacion {
  readonly clave: string;
  /** `null`: una suelta, de las de antes. */
  readonly groupId: string | null;
  /** Una por área, en el orden de BE. */
  readonly partes: readonly InvitacionEnLaLista[];
  readonly estado: EstadoDeInvitacion;
  readonly creada: string;
  readonly vence: string;
}

const enOrden = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const armar = (items: readonly InvitacionEnLaLista[]): UnaInvitacion[] =>
  agruparInvitaciones(items).map((r) => {
    const partes = r.tipo === 'grupo' ? r.invitaciones : [r.invitacion];
    const primera = partes[0] as InvitacionEnLaLista;
    return {
      clave: r.tipo === 'grupo' ? `grupo-${r.groupId}` : `suelta-${r.invitacion.invitationId}`,
      groupId: r.tipo === 'grupo' ? r.groupId : null,
      partes,
      estado: estadoDelGrupoEnLaLista(partes),
      creada: primera.createdAt,
      vence: primera.expiresAt,
    };
  });

/** Las que todavía se pueden usar: primero la que vence antes. */
export const lasQueEsperan = (items: readonly InvitacionEnLaLista[]): UnaInvitacion[] =>
  armar(items)
    .filter((i) => i.estado === 'PENDING')
    .sort((a, b) => enOrden(a.vence, b.vence));
/** Las usadas, las vencidas y las anuladas, en el orden en que llegan: la más nueva primero. */
export const lasQueYaPasaron = (items: readonly InvitacionEnLaLista[]): UnaInvitacion[] => armar(items).filter((i) => i.estado !== 'PENDING');

/** Las áreas que siguen en pie. En una que ya pasó, todas las que tenía. */
export const susPartes = (i: UnaInvitacion): readonly InvitacionEnLaLista[] => (i.estado === 'PENDING' ? i.partes.filter((p) => p.state === 'PENDING') : i.partes);
export const susAreas = (i: UnaInvitacion): readonly Alcance[] => susPartes(i).map((p) => p.scope.code as Alcance);
export const deQueEs = (i: UnaInvitacion): string => enFrase(susPartes(i).map((p) => p.scope.label));

const enEsaZona = (iso: string, como: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('es-AR', { ...como, timeZone: ZONA }).format(new Date(iso));
/** «3 de enero». */
export const elDia = (iso: string): string => enEsaZona(iso, { day: 'numeric', month: 'long' });
/** «el 3 de enero a las 14:30». */
export const elDiaYLaHora = (iso: string): string => `el ${elDia(iso)} a las ${enEsaZona(iso, { hour: '2-digit', minute: '2-digit', hour12: false })}`;

/** En qué terminó. Si alguien la usó, quién: la respuesta trae el pedido que nació de ella. */
export function enQueTermino(i: UnaInvitacion, solicitudes: readonly SolicitudDeVinculo[], nombreDe: (quien: SolicitudDeVinculo['advisee']) => string): string {
  if (i.estado === 'EXPIRED') return `Venció ${elDiaYLaHora(i.vence)}, sin usarse`;
  if (i.estado === 'REVOKED') return 'La anulaste: el enlace y el código ya no sirven';
  const pedidos = new Set(i.partes.map((p) => p.relationshipRequestId).filter((x) => x !== null));
  const suya = solicitudes.find((s) => pedidos.has(s.relationshipRequestId));
  return suya ? `La usó ${nombreDe(suya.advisee)}` : 'Ya la usaron';
}

/** Las áreas que no entraron al usarla, con el motivo. */
export const loQueNoEntro = (i: UnaInvitacion): string[] => i.partes.filter((p) => p.state === 'SKIPPED').map((p) => `${p.scope.label} no entró${p.skipReason ? `: ${COPY_INVITACION.motivoDelSalteo[p.skipReason]}` : ''}`);

// ─── Pedir un vínculo ─────────────────────────────────────────────────────────────────────────

/** Tiene la forma de un código de vínculo: 36 lugares, con sus guiones. */
const CODIGO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LARGO_DEL_CODIGO = 36;
/** Pegado suele venir con espacios o con un renglón de más. */
export const elCodigo = (texto: string): string => texto.replace(/\s+/g, '').toLowerCase();
export function queTieneDeMalo(texto: string, propio: string): string | null {
  const codigo = elCodigo(texto);
  if (codigo === '') return 'Falta su código.';
  if (!CODIGO.test(codigo)) return 'No parece un código de vínculo: son 36 letras y números, con guiones. Pegalo entero.';
  return codigo === propio.toLowerCase() ? 'Ese es tu código. Hace falta el de la otra persona.' : null;
}

/** Cómo quedó el pedido de un área. `quedo`: no hay que volver a mandarlo. */
export interface ComoQuedo {
  readonly quedo: boolean;
  readonly enDuda: boolean;
  readonly dice: string;
}
/** `yaLoTienen`: se miró, y hay un vínculo en esa área. */
export function comoQuedo(r: Resultado<object>, yaLoTienen = false): ComoQuedo {
  if (r.ok) return { quedo: true, enDuda: false, dice: 'deduplicated' in ((r.datos as { readonly data?: object }).data ?? {}) ? 'Ya se lo habías pedido: sigue esperando su respuesta.' : 'Pedido enviado.' };
  if (r.tipo !== 'API' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return { quedo: false, enDuda: true, dice: 'No pudimos confirmar si salió. Reintentá: si ya estaba, no se manda otro.' };
  if (r.codigo === 'RESOURCE_CONFLICT') return yaLoTienen ? { quedo: true, enDuda: false, dice: 'Ya tienen un vínculo en esta área: no hizo falta pedirlo.' } : { quedo: false, enDuda: false, dice: 'El pedido no salió. Probá de nuevo.' };
  return { quedo: false, enDuda: false, dice: r.status >= 400 && r.status < 500 ? COPY_VINCULO.solicitudNoDisponible.replace('el identificador y el alcance', 'el código y las áreas') : 'No se pudo enviar el pedido. Probá de nuevo en un rato.' };
}
