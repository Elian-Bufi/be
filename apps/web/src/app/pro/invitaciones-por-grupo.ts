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
import { acompanaAAntropometria, type EstadoDeInvitacion, type InvitacionEnLaLista, type Resultado } from '@be/domain';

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
 * TEST-INVG-061 y 062 · la lista de API-INV-02, un renglón por grupo. Lo que tiene algo pendiente va arriba (un grupo con
 * alguna área pendiente, o una suelta pendiente); después, lo demás, en el orden en que llegó (la más nueva primero). Las
 * áreas de un grupo se juntan aunque hayan llegado en lecturas distintas (las pendientes primero; las otras, después o
 * con «Ver más»), y una invitación repetida se cuenta una vez.
 */
export function agruparInvitaciones(items: readonly InvitacionEnLaLista[]): readonly RenglonDeInvitaciones[] {
  const renglones: RenglonDeInvitaciones[] = [];
  const porGrupo = new Map<string, InvitacionEnLaLista[]>();
  const vistas = new Set<string>();
  for (const i of items) {
    if (vistas.has(i.invitationId)) continue;
    vistas.add(i.invitationId);
    if (i.groupId === null) {
      renglones.push({ tipo: 'suelta', invitacion: i });
      continue;
    }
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
  const armados = renglones.map((r): RenglonDeInvitaciones => {
    if (r.tipo === 'suelta') return r;
    const invitaciones = [...r.invitaciones].sort((a, b) => ORDEN_DEL_CATALOGO.indexOf(a.scope.code) - ORDEN_DEL_CATALOGO.indexOf(b.scope.code));
    return { ...r, invitaciones, estado: estadoDelGrupoEnLaLista(invitaciones) };
  });
  // Estable: dentro de cada parte se conserva el orden en que llegó.
  const pendiente = (r: RenglonDeInvitaciones) => (r.tipo === 'grupo' ? r.estado : r.invitacion.state) === 'PENDING';
  return [...armados.filter(pendiente), ...armados.filter((r) => !pendiente(r))];
}

// ─── Leer la lista (API-INV-02) ────────────────────────────────────────────────────────────────────────────────────

/** Lo que se muestra de entrada: hasta completar 30, contando las pendientes. */
export const CUANTAS_SE_MUESTRAN = 30;
/** Las pendientes se leen todas, de a 50 (el máximo de API-INV-02), hasta este tope. */
export const TOPE_DE_PENDIENTES = 200;
const POR_PAGINA_DE_PENDIENTES = 50;
/** Las páginas que lee, como mucho, una sola lectura de «las demás» (de entrada o con «Ver más»). */
const PAGINAS_POR_LECTURA = 4;

type ListaDeInvitaciones = { readonly data: readonly InvitacionEnLaLista[]; readonly page: { readonly nextCursor: string | null; readonly hasMore: boolean } };
type Falla = Extract<Resultado<ListaDeInvitaciones>, { ok: false }>;
/** API-INV-02 (`api.consultarInvitaciones` con el token ya puesto). */
export type ConsultarInvitaciones = (filtro: { state?: string; cursor?: string; limit?: string }) => Promise<Resultado<ListaDeInvitaciones>>;
/** Desde dónde sigue «Ver más»: `null`, no hay más; sin cursor, desde el principio de la lista. */
export type Siguiente = { readonly cursor?: string } | null;
export type Lectura = { readonly ok: true; readonly items: readonly InvitacionEnLaLista[]; readonly siguiente: Siguiente } | Falla;

/**
 * Las demás (la lista sin filtro), desde `desde`, salteando las que ya están: lee páginas hasta sumar `cuantas` nuevas, hasta
 * que no haya más o hasta un tope de páginas. Lo que trae una página se guarda entero: el cursor sigue después de ella.
 */
async function leerLasDemas(consultar: ConsultarInvitaciones, ya: ReadonlySet<string>, desde: { readonly cursor?: string }, cuantas: number): Promise<Lectura> {
  const nuevas: InvitacionEnLaLista[] = [];
  const vistas = new Set(ya);
  let cursor = desde.cursor;
  // Las repetidas (las pendientes, que la lista sin filtro vuelve a traer) no cuentan: a lo sumo llenan estas páginas de más.
  const paginas = PAGINAS_POR_LECTURA + Math.ceil(ya.size / CUANTAS_SE_MUESTRAN);
  for (let pagina = 0; pagina < paginas; pagina++) {
    const r = await consultar({ limit: String(CUANTAS_SE_MUESTRAN), ...(cursor ? { cursor } : {}) });
    if (!r.ok) return r;
    for (const i of r.datos.data) {
      if (vistas.has(i.invitationId)) continue;
      vistas.add(i.invitationId);
      nuevas.push(i);
    }
    if (!r.datos.page.hasMore || r.datos.page.nextCursor === null) return { ok: true, items: nuevas, siguiente: null };
    cursor = r.datos.page.nextCursor;
    if (nuevas.length >= cuantas) break;
  }
  return { ok: true, items: nuevas, siguiente: { cursor } };
}

/**
 * TEST-INVG-062 · lo que se lee al abrir: primero las pendientes, todas (`state=PENDING`, paginando, hasta el tope); después,
 * las demás hasta completar 30, sin repetir ninguna. Así las anuladas, las usadas y las vencidas no dejan afuera a la que
 * espera. Con 30 pendientes o más, las demás esperan a «Ver más», desde el principio.
 */
export async function leerInvitaciones(consultar: ConsultarInvitaciones): Promise<Lectura> {
  const pendientes: InvitacionEnLaLista[] = [];
  let cursor: string | undefined;
  do {
    const r = await consultar({ state: 'PENDING', limit: String(POR_PAGINA_DE_PENDIENTES), ...(cursor ? { cursor } : {}) });
    if (!r.ok) return r;
    pendientes.push(...r.datos.data);
    cursor = r.datos.page.hasMore && r.datos.page.nextCursor !== null ? r.datos.page.nextCursor : undefined;
  } while (cursor && pendientes.length < TOPE_DE_PENDIENTES);
  const faltan = CUANTAS_SE_MUESTRAN - pendientes.length;
  if (faltan <= 0) return { ok: true, items: pendientes, siguiente: {} };
  const demas = await leerLasDemas(consultar, new Set(pendientes.map((i) => i.invitationId)), {}, faltan);
  if (!demas.ok) return demas;
  return { ok: true, items: [...pendientes, ...demas.items], siguiente: demas.siguiente };
}

/** TEST-INVG-062 · «Ver más»: la página que sigue de las demás, sin repetir las que ya se ven. */
export async function leerMasInvitaciones(consultar: ConsultarInvitaciones, yaLeidas: readonly InvitacionEnLaLista[], desde: NonNullable<Siguiente>): Promise<Lectura> {
  const mas = await leerLasDemas(consultar, new Set(yaLeidas.map((i) => i.invitationId)), desde, CUANTAS_SE_MUESTRAN);
  if (!mas.ok) return mas;
  return { ok: true, items: [...yaLeidas, ...mas.items], siguiente: mas.siguiente };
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
