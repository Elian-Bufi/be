/**
 * DL-243 (capa 2, el website) · «Tus invitaciones» por grupo, sin React: la lista de API-INV-02 trae una invitación por
 * área, con su `groupId`; acá se juntan las de un mismo grupo en un renglón y se decide qué se puede anular.
 *
 * - **Un renglón por grupo**, con sus áreas en una frase («Nutrición y Antropometría») y el estado del grupo; debajo, cada
 *   área con el suyo. Una invitación suelta (de antes, o de API-INV-01) sigue en su propio renglón, como siempre.
 * - **El estado del grupo** sale de sus áreas: pendiente mientras quede alguna pendiente; usado si alguien lo usó (un área
 *   usada o salteada); vencido si venció sin usarse; anulado si se anularon todas.
 * - **Anular:** el grupo entero (API-INV-10) mientras esté pendiente; un área sola (API-INV-03) solo si quedan otras
 *   pendientes (con una sola, anular el área es anular el grupo). Anular la última de Nutrición o Entrenamiento se lleva
 *   también Antropometría y el grupo: el website lo avisa antes de confirmar (`anularLaAreaAnulaElGrupo`).
 */
import { acompanaAAntropometria, type EstadoDeInvitacion, type InvitacionEnLaLista } from '@be/domain';

export type RenglonDeInvitaciones =
  | {
      readonly tipo: 'grupo';
      readonly groupId: string;
      /** Una por área, en el orden del catálogo. */
      readonly invitaciones: readonly InvitacionEnLaLista[];
      readonly estado: EstadoDeInvitacion;
      readonly expiresAt: string;
    }
  | { readonly tipo: 'suelta'; readonly invitacion: InvitacionEnLaLista };

const ORDEN_DEL_CATALOGO = ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'];

/** El estado de un grupo, a partir del de sus áreas en la lista. */
export function estadoDelGrupoEnLaLista(invitaciones: readonly Pick<InvitacionEnLaLista, 'state'>[]): EstadoDeInvitacion {
  const estados = invitaciones.map((i) => i.state);
  if (estados.includes('PENDING')) return 'PENDING';
  if (estados.includes('USED') || estados.includes('SKIPPED')) return 'USED';
  if (estados.includes('EXPIRED')) return 'EXPIRED';
  return 'REVOKED';
}

/**
 * TEST-INVG-061 · la lista de API-INV-02, un renglón por grupo, en el orden en que llegó (la más nueva primero). Con más
 * páginas (`hayMas`), el último grupo puede venir cortado: se deja afuera, para no mostrar un grupo con menos áreas de las
 * que tiene ni decidir mal qué se anula con él.
 */
export function agruparInvitaciones(items: readonly InvitacionEnLaLista[], hayMas = false): readonly RenglonDeInvitaciones[] {
  const ultimoGrupo = hayMas ? (items[items.length - 1]?.groupId ?? null) : null;
  const renglones: RenglonDeInvitaciones[] = [];
  const porGrupo = new Map<string, InvitacionEnLaLista[]>();
  for (const i of items) {
    if (i.groupId === null) {
      renglones.push({ tipo: 'suelta', invitacion: i });
      continue;
    }
    if (i.groupId === ultimoGrupo) continue;
    const delGrupo = porGrupo.get(i.groupId);
    if (delGrupo) {
      delGrupo.push(i);
      continue;
    }
    const nuevo = [i];
    porGrupo.set(i.groupId, nuevo);
    // El renglón se arma ahora, en su lugar; sus áreas se completan con las que siguen.
    renglones.push({ tipo: 'grupo', groupId: i.groupId, invitaciones: nuevo, estado: 'PENDING', expiresAt: i.expiresAt });
  }
  return renglones.map((r) => {
    if (r.tipo === 'suelta') return r;
    const invitaciones = [...r.invitaciones].sort((a, b) => ORDEN_DEL_CATALOGO.indexOf(a.scope.code) - ORDEN_DEL_CATALOGO.indexOf(b.scope.code));
    return { ...r, invitaciones, estado: estadoDelGrupoEnLaLista(invitaciones) };
  });
}

/** Si se puede anular una sola área del grupo (API-INV-03): ella pendiente y alguna otra también. */
export function sePuedeAnularSoloEstaArea(invitaciones: readonly InvitacionEnLaLista[], invitationId: string): boolean {
  const pendientes = invitaciones.filter((i) => i.state === 'PENDING');
  return pendientes.length > 1 && pendientes.some((i) => i.invitationId === invitationId);
}

/**
 * Si anular esta área se lleva el grupo entero: es la última pendiente de Nutrición o Entrenamiento y queda Antropometría
 * pendiente (la API la anula en la misma transacción, API-INV-03 de DL-243).
 */
export function anularLaAreaAnulaElGrupo(invitaciones: readonly InvitacionEnLaLista[], invitationId: string): boolean {
  const esta = invitaciones.find((i) => i.invitationId === invitationId);
  if (!esta || esta.state !== 'PENDING' || !acompanaAAntropometria(esta.scope.code)) return false;
  const otrasQueAcompanan = invitaciones.filter((i) => i.invitationId !== invitationId && i.state === 'PENDING' && acompanaAAntropometria(i.scope.code));
  return otrasQueAcompanan.length === 0;
}
