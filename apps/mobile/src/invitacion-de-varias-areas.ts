/**
 * DL-243 (ratificada por Dirección el 2026-12-18), capa 3: la invitación de varias áreas en la APK, la lógica pura (sin
 * React Native), la que usa `pantallas/invitacion.tsx` y prueban TEST-INVG-040 y 041.
 *
 * - **Lo que se ve** (API-INV-08, un grupo o una suelta): quién invita y todas sus áreas; dónde ya trabajan juntos, una
 *   línea que lo dice; dónde ya había una solicitud suya pendiente, que se acepta con el mismo botón. Un área que el
 *   profesional perdió no llega en la respuesta y no se nombra (punto 4 de la ratificación: se saltea en silencio).
 * - **Un toque** (`usarYAceptar`): usa el grupo (API-INV-09) y acepta cada solicitud con API-REL-03, de a una y cada una con
 *   su clave, también la que ya estaba pendiente (ahora trae su versión). Usar no acepta nada y aceptar no da acceso
 *   (INV-06-53): después, una sola pantalla de permisos con todos los componentes (`rutaDeLosPermisos`).
 * - **A medias:** si una aceptación falla, lo aceptado queda (la historia solo se agrega: no se deshace nada). Sin respuesta,
 *   esa y las que siguen esperan con su misma clave para «Reintentar lo que falta»; un rechazo definitivo deja esa solicitud
 *   en Vínculos, como hoy. El grupo ya usado no se vuelve a usar: el reintento acepta solo lo que falta.
 */
import {
  COPY,
  COPY_INVITACION,
  type GrupoUsadoResponse,
  type Resultado,
  type SecretoDeInvitacionRequest,
  type VistaPreviaDelGrupoResponse,
} from '@be/domain';

export type VistaDelGrupo = VistaPreviaDelGrupoResponse['data'];
export type GrupoUsado = GrupoUsadoResponse['data'];
type SolicitudDelGrupo = GrupoUsado['requests'][number];

// ─── Lo que se ve antes de decidir ─────────────────────────────────────────────────────────────────────────────────

/** Lo que dice la invitación, con las áreas por su nombre. */
export interface LoQueSeVe {
  /** «Lucía te invita a acompañarte en Nutrición y Antropometría.» Todas las áreas que llegan. */
  readonly teInvita: string;
  /** «En Entrenamiento ya trabajan juntos.», o `null`. */
  readonly yaTrabajanJuntos: string | null;
  /** Las áreas con una solicitud suya ya pendiente, que se aceptan con el mismo botón, o `null`. */
  readonly yaHabiaSolicitud: string | null;
  /** Lo que implica aceptar (10-B04:265), con las áreas que se suman; `null` si no se suma ninguna (sin el botón). */
  readonly confirmar: string | null;
  /** Por qué ya no sirve (vencida, usada, anulada), o `null` si está pendiente. */
  readonly noSirve: string | null;
  /**
   * La usó esta misma persona (API-INV-08 `usedByYou`) y cerró la app antes de aceptar todo: en lugar de «ya se usó», se
   * dice que lo que falta la espera en Vínculos, con el botón para ir. Con otra persona, `false` y el mensaje de siempre.
   */
  readonly yaLaUsaste: boolean;
  /** Con todas las áreas con vínculo vigente, lo que se dice en lugar del botón; si no, `null`. */
  readonly nadaParaAceptar: string | null;
}

export function loQueSeVe(v: VistaDelGrupo): LoQueSeVe {
  const nombre = v.professional.displayName;
  const etiquetas = (filtro: (a: VistaDelGrupo['areas'][number]) => boolean) => v.areas.filter(filtro).map((a) => a.scope.label);
  const juntos = etiquetas((a) => a.status === 'ALREADY_LINKED');
  const pendientes = etiquetas((a) => a.status === 'PENDING_REQUEST');
  const seSuman = etiquetas((a) => a.status !== 'ALREADY_LINKED');
  return {
    teInvita: COPY_INVITACION.teInvitaA(nombre, v.areas.map((a) => a.scope.label)),
    yaTrabajanJuntos: juntos.length > 0 && seSuman.length > 0 ? COPY_INVITACION.yaTrabajanJuntos(juntos) : null,
    yaHabiaSolicitud: pendientes.length > 0 ? COPY_INVITACION.yaHabiaSolicitud(pendientes) : null,
    confirmar: seSuman.length > 0 ? COPY_INVITACION.confirmarAceptacionDeVariasAreas(nombre, seSuman) : null,
    noSirve: v.state === 'USED' && v.usedByYou ? COPY_INVITACION.yaLaUsaste : noSirve(v.state),
    yaLaUsaste: v.state === 'USED' && v.usedByYou,
    nadaParaAceptar: seSuman.length > 0 ? null : v.areas.length > 1 ? COPY_INVITACION.nadaParaAceptar : COPY_INVITACION.yaVinculados,
  };
}

function noSirve(estado: VistaDelGrupo['state']): string | null {
  if (estado === 'EXPIRED') return COPY_INVITACION.vencida;
  if (estado === 'USED') return COPY_INVITACION.usada;
  if (estado === 'REVOKED') return COPY_INVITACION.anuladaParaLaPersona;
  return null;
}

/**
 * Por qué no se pudo ver o usar la invitación, dicho para la persona. El mismo 404 para todo lo que no se revela (un
 * código mal escrito, uno ajeno, un grupo de áreas que el profesional ya no atiende).
 */
export function motivoDe(r: Resultado<unknown>, areas = 1): string {
  if (r.ok) return COPY.noDisponible;
  if (r.tipo !== 'API') return COPY.resultadoIncierto;
  switch (r.codigo) {
    case 'RESOURCE_NOT_FOUND':
      return COPY_INVITACION.noEncontrada;
    case 'INVITATION_EXPIRED':
      return COPY_INVITACION.vencida;
    case 'INVITATION_USED':
      return COPY_INVITACION.usada;
    case 'INVITATION_REVOKED':
      return COPY_INVITACION.anuladaParaLaPersona;
    case 'COUNTERPART_NOT_ELIGIBLE':
      return COPY_INVITACION.propia;
    case 'RESOURCE_CONFLICT':
      return areas > 1 ? COPY_INVITACION.nadaParaAceptar : COPY_INVITACION.yaVinculados;
    case 'RATE_LIMITED':
      return COPY_INVITACION.muchosIntentos;
    default:
      return COPY.noDisponible;
  }
}

// ─── Un toque: usar y aceptar todo ─────────────────────────────────────────────────────────────────────────────────

/** Sin respuesta, o con una que no se reconoce: no se sabe si ocurrió, y el reintento va con la misma clave (09:253-262). */
const incierto = (r: Resultado<unknown>) => !r.ok && (r.tipo !== 'API' || r.codigo === 'RESPUESTA_NO_RECONOCIDA');
/** Un fallo del servicio o el límite de intentos: no pasó, y se puede volver a probar (con otra clave). */
const pasajero = (r: Resultado<unknown>) => !r.ok && r.tipo === 'API' && (r.status >= 500 || r.codigo === 'RATE_LIMITED');

/**
 * Cómo quedó cada solicitud del toque:
 * - `por-aceptar`: todavía no se aceptó (sin intentar, sin respuesta o con un fallo pasajero); `clave` es la de su próximo
 *   intento: la misma si no hubo respuesta;
 * - `aceptada`, con el componente del vínculo que nació;
 * - `en-vinculos`: la API la rechazó (cambió, caducó, ya se decidió): queda en Vínculos, como hoy.
 */
export type EstadoDeLaSolicitud =
  | { readonly tipo: 'por-aceptar'; readonly clave: string }
  | { readonly tipo: 'aceptada'; readonly relationshipId: string }
  | { readonly tipo: 'en-vinculos' };

export interface SolicitudDelToque {
  readonly solicitud: SolicitudDelGrupo;
  readonly estado: EstadoDeLaSolicitud;
}

/** El grupo ya usado y cómo quedó cada solicitud. Con él, un reintento no vuelve a usar el grupo. */
export interface Toque {
  readonly usado: GrupoUsado;
  readonly solicitudes: readonly SolicitudDelToque[];
}

/** Lo que el toque necesita de la API (el cliente de `@be/domain`). */
export interface ApiDelToque {
  usarInvitacionOGrupo(token: string, secreto: SecretoDeInvitacionRequest, claveDeIdempotencia: string): Promise<Resultado<GrupoUsadoResponse>>;
  aceptarSolicitud(token: string, solicitudId: string, versionMostrada: string, claveDeIdempotencia: string): Promise<Resultado<{ readonly data: { readonly relationshipId: string } }>>;
}

/** La clave del uso del grupo (`useClaveDeIntento`): un resultado incierto la conserva para el reintento. */
export interface IntentoDeUso {
  actual(): string;
  registrar(r: Resultado<unknown>): void;
}

export type ResultadoDelToque =
  /** La sesión se perdió: la pantalla ya salió. */
  | { readonly tipo: 'cortado' }
  /** No se pudo usar la invitación: nada cambió. */
  | { readonly tipo: 'sin-usar'; readonly resultado: Resultado<unknown> }
  | { readonly tipo: 'usado'; readonly toque: Toque };

export async function usarYAceptar(p: {
  readonly api: ApiDelToque;
  readonly token: string;
  readonly secreto: SecretoDeInvitacionRequest;
  readonly uso: IntentoDeUso;
  /** Una clave nueva para cada aceptación. */
  readonly nuevaClave: () => string;
  /** Si el resultado es de sesión perdida, sale y devuelve `true` (`useSesionPerdida`). */
  readonly cortar: (r: Resultado<unknown>) => boolean;
  /** Un toque anterior que quedó a medias: el grupo ya se usó, solo se acepta lo que falta. */
  readonly previo?: Toque | null;
}): Promise<ResultadoDelToque> {
  let toque = p.previo ?? null;
  if (!toque) {
    // 1) Usar el grupo o la suelta: una solicitud por área, cada una con su versión (también la que ya estaba pendiente).
    const usada = await p.api.usarInvitacionOGrupo(p.token, p.secreto, p.uso.actual());
    p.uso.registrar(usada);
    if (!usada.ok) return p.cortar(usada) ? { tipo: 'cortado' } : { tipo: 'sin-usar', resultado: usada };
    toque = { usado: usada.datos.data, solicitudes: usada.datos.data.requests.map((solicitud) => ({ solicitud, estado: { tipo: 'por-aceptar', clave: p.nuevaClave() } })) };
  }
  // 2) Aceptar cada una con REL-03, de a una y en el orden de la API (Nutrición, Entrenamiento, Antropometría).
  const solicitudes: SolicitudDelToque[] = [];
  let sinRed = false;
  for (const x of toque.solicitudes) {
    if (x.estado.tipo !== 'por-aceptar' || sinRed) {
      solicitudes.push(x);
      continue;
    }
    const r = await p.api.aceptarSolicitud(p.token, x.solicitud.relationshipRequestId, x.solicitud.version, x.estado.clave);
    if (r.ok) {
      solicitudes.push({ solicitud: x.solicitud, estado: { tipo: 'aceptada', relationshipId: r.datos.data.relationshipId } });
    } else if (p.cortar(r)) {
      return { tipo: 'cortado' };
    } else if (incierto(r)) {
      // Sin respuesta: esta conserva su clave, y las que siguen esperan al reintento (sin red, fallarían igual).
      solicitudes.push(x);
      sinRed = true;
    } else if (pasajero(r)) {
      solicitudes.push({ solicitud: x.solicitud, estado: { tipo: 'por-aceptar', clave: p.nuevaClave() } });
    } else {
      solicitudes.push({ solicitud: x.solicitud, estado: { tipo: 'en-vinculos' } });
    }
  }
  return { tipo: 'usado', toque: { usado: toque.usado, solicitudes } };
}

// ─── Después del toque ─────────────────────────────────────────────────────────────────────────────────────────────

/** Los componentes aceptados en el toque, en el orden de la API. */
export function aceptados(t: Toque): readonly string[] {
  return t.solicitudes.flatMap((x) => (x.estado.tipo === 'aceptada' ? [x.estado.relationshipId] : []));
}

/** Si todas las solicitudes del toque quedaron aceptadas. */
export function todoAceptado(t: Toque): boolean {
  return t.solicitudes.every((x) => x.estado.tipo === 'aceptada');
}

/**
 * La pantalla de permisos (DL-239) con los componentes aceptados: una sola, con todos. Con uno, la de siempre
 * (`relationshipId`); con varios, `relationshipIds` (API-CMP-01 y 02). `vinculoId` es el primero, al que vuelve «Atrás».
 */
export function rutaDeLosPermisos(ids: readonly string[]): { readonly nombre: 'consentimiento'; readonly vinculoId: string; readonly vinculoIds?: readonly string[]; readonly recienAceptado: true } | null {
  const [primero] = ids;
  if (!primero) return null;
  return ids.length > 1 ? { nombre: 'consentimiento', vinculoId: primero, vinculoIds: ids, recienAceptado: true } : { nombre: 'consentimiento', vinculoId: primero, recienAceptado: true };
}

/** El toque a medias, dicho para la persona: qué quedó hecho, qué falta y dónde sigue, con las salidas que corresponden. */
export interface AMedias {
  readonly lineas: readonly string[];
  /** «Reintentar lo que falta»: hay alguna sin aceptar que se puede volver a probar desde acá. */
  readonly reintentar: boolean;
  /** «Seguir con los permisos»: los de lo que ya quedó aceptado. */
  readonly permisos: readonly string[];
}

export function aMedias(t: Toque): AMedias {
  const de = (tipo: EstadoDeLaSolicitud['tipo']) => t.solicitudes.filter((x) => x.estado.tipo === tipo).map((x) => x.solicitud.scope.label);
  const hechas = de('aceptada');
  const porReintentar = de('por-aceptar');
  const enVinculos = de('en-vinculos');
  const juntos = t.usado.skipped.map((s) => s.scope.label);
  const A = COPY_INVITACION.aMedias;
  return {
    lineas: [
      ...(hechas.length > 0 ? [A.hecho(hechas)] : []),
      ...(porReintentar.length > 0 ? [A.porReintentar(porReintentar)] : []),
      ...(enVinculos.length > 0 ? [A.enVinculos(enVinculos)] : []),
      ...(juntos.length > 0 ? [COPY_INVITACION.yaTrabajanJuntos(juntos)] : []),
    ],
    reintentar: porReintentar.length > 0,
    permisos: aceptados(t),
  };
}
