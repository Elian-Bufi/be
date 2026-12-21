/**
 * DL-243 (ratificada por Dirección el 2026-12-18): invitar a una persona a varias áreas a la vez, con un solo código y un
 * solo QR. Por dentro, una invitación y una solicitud por área. Lógica pura, sin base ni red: la usan la API (API-INV-06 a
 * 10), el website (las casillas de «Invitar a una persona») y sus pruebas (`grupos-de-invitaciones.test.ts`, TEST-INVG-001
 * a 006).
 *
 * La regla de Antropometría es solo del grupo (no de REL-01 ni de las invitaciones sueltas, que la siguen admitiendo sola):
 * - al crear, nunca va sola: con Nutrición o Entrenamiento (`areasDelGrupo`);
 * - al invitar, viene marcada si está habilitada y se puede desmarcar; sin Nutrición ni Entrenamiento marcadas, se desmarca
 *   y se deshabilita (`areasMarcadasAlInvitar`);
 * - al usar, entra solo si al terminar la persona tiene con ese profesional Nutrición o Entrenamiento: un vínculo vigente o
 *   una solicitud de este mismo uso (`planDeUso`).
 */
import { ALCANCES, type Alcance } from './alcance';
import type { EstadoDeInvitacion, EstadoDeInvitacionEnLaLista, MotivoDelSalteo } from './contratos-invitaciones';

/** De 1 a 3 áreas por grupo: una por área del catálogo. */
export const MAXIMO_DE_AREAS_POR_GRUPO = 3;

/** Las áreas con las que va Antropometría (las Especialidades). */
export const AREAS_QUE_ACOMPANAN_A_ANTROPOMETRIA: readonly Alcance[] = ['NUTRICION', 'ENTRENAMIENTO'];

/** Si el área acompaña a Antropometría: Nutrición o Entrenamiento. */
export function acompanaAAntropometria(area: Alcance): boolean {
  return AREAS_QUE_ACOMPANAN_A_ANTROPOMETRIA.includes(area);
}

/** En el orden del catálogo: Nutrición, Entrenamiento, Antropometría. */
const enOrden = (areas: readonly Alcance[]): Alcance[] => [...areas].sort((a, b) => ALCANCES.indexOf(a) - ALCANCES.indexOf(b));

// ─── Al crear (API-INV-06) ─────────────────────────────────────────────────────────────────────────────────────────

/** Un problema de las áreas pedidas, con la ruta del pedido: el issue de 422 VALIDATION_FAILED (o 400 por la cantidad). */
export interface ProblemaDeLasAreas {
  readonly code: 'SCOPE_REPEATED' | 'SCOPE_NEEDS_COMPANION' | 'TOO_FEW_SCOPES' | 'TOO_MANY_SCOPES';
  readonly path: string;
}

/**
 * TEST-INVG-001 · las áreas de un grupo: de 1 a 3, sin repetir, y Antropometría acompañada de Nutrición o Entrenamiento.
 * Devuelve las áreas en el orden del catálogo, o todos los problemas a la vez (cada repetida con su ruta `scopes[i].code`).
 */
export function areasDelGrupo(areas: readonly Alcance[]): { readonly ok: true; readonly areas: readonly Alcance[] } | { readonly ok: false; readonly problemas: readonly ProblemaDeLasAreas[] } {
  if (areas.length === 0) return { ok: false, problemas: [{ code: 'TOO_FEW_SCOPES', path: 'scopes' }] };
  if (areas.length > MAXIMO_DE_AREAS_POR_GRUPO) return { ok: false, problemas: [{ code: 'TOO_MANY_SCOPES', path: 'scopes' }] };
  const problemas: ProblemaDeLasAreas[] = [];
  areas.forEach((area, i) => {
    if (areas.indexOf(area) !== i) problemas.push({ code: 'SCOPE_REPEATED', path: `scopes[${i}].code` });
  });
  if (areas.includes('ANTROPOMETRIA') && !areas.some(acompanaAAntropometria)) problemas.push({ code: 'SCOPE_NEEDS_COMPANION', path: 'scopes' });
  return problemas.length > 0 ? { ok: false, problemas } : { ok: true, areas: enOrden([...new Set(areas)]) };
}

/** Una casilla de «Área» al invitar. */
export interface CasillaDeArea {
  readonly area: Alcance;
  readonly marcada: boolean;
  /** Antropometría sin Nutrición ni Entrenamiento marcadas: deshabilitada (y desmarcada). */
  readonly habilitada: boolean;
}

/**
 * TEST-INVG-002 · qué viene marcado y qué se puede tocar al invitar. `disponibles`: las áreas de API-INV-07; `marcadas`:
 * las que tiene marcadas el profesional (al abrir, todas). Antropometría se puede desmarcar; si no queda marcada Nutrición
 * ni Entrenamiento, se desmarca y se deshabilita («Antropometría va con Nutrición o Entrenamiento»). Con Antropometría sola
 * habilitada no hay nada para marcar: el profesional no invita (ratificación de Dirección del 2026-12-18).
 */
export function areasMarcadasAlInvitar(disponibles: readonly Alcance[], marcadas: readonly Alcance[] = disponibles): readonly CasillaDeArea[] {
  const unicas = enOrden([...new Set(disponibles)]);
  const conCompania = unicas.some((a) => acompanaAAntropometria(a) && marcadas.includes(a));
  return unicas.map((area) => {
    if (area !== 'ANTROPOMETRIA') return { area, marcada: marcadas.includes(area), habilitada: true };
    return { area, marcada: conCompania && marcadas.includes(area), habilitada: conCompania };
  });
}

/** Si el profesional puede invitar con estas áreas habilitadas: alguna de Nutrición o Entrenamiento. */
export function puedeInvitarConEstasAreas(disponibles: readonly Alcance[]): boolean {
  return disponibles.some(acompanaAAntropometria);
}

// ─── El estado ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Cómo terminó un grupo, si terminó. */
export type ResolucionDeGrupo = 'USADO' | 'ANULADO';

/**
 * TEST-INVG-003 · el estado del grupo se deriva, como el de una invitación: la resolución manda sobre el vencimiento; sin
 * resolución, vence exactamente a su hora.
 */
/**
 * API-INV-08 `usedByYou`: si quien consulta es quien usó el grupo o la suelta. Solo con el estado USED y el actor de la
 * resolución igual a quien consulta; para cualquier otra persona, `false` (no revela quién lo usó). Así, quien lo usó y
 * cerró la app antes de aceptar todo vuelve a sus solicitudes en lugar de leer «ya se usó».
 */
export function usadoPorQuienConsulta(e: { readonly estado: EstadoDeInvitacion; readonly actorDelUso: string | null }, quienConsulta: string): boolean {
  return e.estado === 'USED' && e.actorDelUso !== null && e.actorDelUso.toLowerCase() === quienConsulta.toLowerCase();
}

export function estadoDelGrupo(g: { readonly resolucion: ResolucionDeGrupo | null; readonly venceEn: Date }, ahora: Date): EstadoDeInvitacion {
  if (g.resolucion === 'USADO') return 'USED';
  if (g.resolucion === 'ANULADO') return 'REVOKED';
  return g.venceEn.getTime() <= ahora.getTime() ? 'EXPIRED' : 'PENDING';
}

/** El estado de una invitación en la lista del profesional (API-INV-02): el de siempre, y SKIPPED si se salteó. */
export function estadoEnLaLista(i: { readonly resolucion: 'USADA' | 'REVOCADA' | 'SALTEADA' | null; readonly venceEn: Date }, ahora: Date): EstadoDeInvitacionEnLaLista {
  if (i.resolucion === 'SALTEADA') return 'SKIPPED';
  if (i.resolucion === 'USADA') return 'USED';
  if (i.resolucion === 'REVOCADA') return 'REVOKED';
  return i.venceEn.getTime() <= ahora.getTime() ? 'EXPIRED' : 'PENDING';
}

// ─── Al usar (API-INV-08 y 09) ─────────────────────────────────────────────────────────────────────────────────────

/** TEST-INVG-004 · el orden de uso: primero Nutrición y Entrenamiento; después, Antropometría. */
export function ordenDeUso(areas: readonly Alcance[]): readonly Alcance[] {
  return enOrden(areas);
}

/** Qué pasa con un área al usar el grupo: entra (una solicitud, nueva o la pendiente) o se saltea, con su motivo. */
export type DecisionAlUsar = { readonly area: Alcance; readonly decision: 'USAR' } | { readonly area: Alcance; readonly decision: 'SALTEAR'; readonly motivo: MotivoDelSalteo };

/**
 * TEST-INVG-004 · qué pasa con cada área pendiente del grupo al usarlo, en el orden de uso:
 * - si el profesional ya no puede atenderla, se saltea (AREA_NO_DISPONIBLE);
 * - si la persona ya tiene un vínculo vigente con él en esa área, se saltea (VINCULO_VIGENTE);
 * - si no, entra;
 * - Antropometría, además, entra solo si al terminar la persona tiene con él Nutrición o Entrenamiento: un vínculo vigente
 *   (en cualquier área, esté o no en el grupo) o una solicitud de este mismo uso. Si no, se saltea (SIN_AREA_QUE_ACOMPANE).
 * `disponibles`: las áreas que el profesional puede atender hoy; `conVinculo`: las áreas con vínculo vigente entre los dos.
 * `acompaniar: false`, para una invitación suelta: la regla de acompañar es solo del grupo (ratificación del 2026-12-18).
 */
export function planDeUso(p: {
  readonly areas: readonly Alcance[];
  readonly disponibles: ReadonlySet<Alcance>;
  readonly conVinculo: ReadonlySet<Alcance>;
  readonly acompaniar?: boolean;
}): readonly DecisionAlUsar[] {
  const decisiones: DecisionAlUsar[] = [];
  for (const area of ordenDeUso([...new Set(p.areas)])) {
    if (!p.disponibles.has(area)) decisiones.push({ area, decision: 'SALTEAR', motivo: 'AREA_NO_DISPONIBLE' });
    else if (p.conVinculo.has(area)) decisiones.push({ area, decision: 'SALTEAR', motivo: 'VINCULO_VIGENTE' });
    else if (area === 'ANTROPOMETRIA' && p.acompaniar !== false && !acompaniada(decisiones, p.conVinculo)) decisiones.push({ area, decision: 'SALTEAR', motivo: 'SIN_AREA_QUE_ACOMPANE' });
    else decisiones.push({ area, decision: 'USAR' });
  }
  return decisiones;
}

/** Si con lo decidido hasta acá la persona tiene con el profesional Nutrición o Entrenamiento. */
function acompaniada(decisiones: readonly DecisionAlUsar[], conVinculo: ReadonlySet<Alcance>): boolean {
  return AREAS_QUE_ACOMPANAN_A_ANTROPOMETRIA.some((a) => conVinculo.has(a)) || decisiones.some((d) => d.decision === 'USAR' && acompanaAAntropometria(d.area));
}

/**
 * Cómo termina un uso, según su plan: con alguna área que entra, se usa; si no entra ninguna, se revierte todo y el grupo
 * sigue sin usar: 409 RESOURCE_CONFLICT si alguna de las que se ven ya tenía vínculo (como hoy, cuando todas lo tienen) y
 * el mismo 404 si el profesional ya no puede atender ninguna. Un área que el profesional ya no atiende no se nombra: con
 * las que quedan, todas con vínculo, es el 409 de siempre.
 */
export function resultadoDelUso(plan: readonly DecisionAlUsar[]): 'USAR' | 'TODAS_CON_VINCULO' | 'NINGUNA_DISPONIBLE' {
  if (plan.some((d) => d.decision === 'USAR')) return 'USAR';
  return plan.some((d) => d.decision === 'SALTEAR' && d.motivo === 'VINCULO_VIGENTE') ? 'TODAS_CON_VINCULO' : 'NINGUNA_DISPONIBLE';
}

/**
 * Las áreas que ve la persona antes de decidir (API-INV-08): las del plan, sin las que el profesional ya no puede atender
 * ni Antropometría cuando no tiene con qué ir (eso solo pasa si él perdió Nutrición y Entrenamiento). Lo de la persona sí
 * se dice: dónde ya trabajan juntos.
 */
export function areasALaVista(plan: readonly DecisionAlUsar[]): readonly DecisionAlUsar[] {
  return plan.filter((d) => d.decision === 'USAR' || d.motivo === 'VINCULO_VIGENTE');
}
