/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · lo que las fotos de chequeo necesitan de la base, sin reglas de negocio propias (las decide
 * `fotos-de-chequeo.ts` de @be/domain y el servicio): el cerrojo de las fotos de una persona, el permiso propio por
 * profesional (sus versiones, darlo y retirarlo) y la supresión de las fotos, que borra los bytes de verdad.
 *
 * Lo usan la familia FCH, la familia CMP (dar y retirar el permiso, API-CMP-02 y 03), el cierre de la cuenta y la
 * supresión resuelta por Administración (API-ADM-17).
 */
import { type PoseDeChequeo, type Procedencia } from '@be/domain';
import type { AutorizacionDeFotosDeChequeo as FilaDelPermiso, PoseDeChequeo as PoseEnLaBase, Prisma } from '@prisma/client';
import type { AlmacenDeMedios } from '../medios/almacen-de-medios';

type Tx = Prisma.TransactionClient;

/** Cómo quedan en la auditoría y en el registro de supresiones. */
export const RECURSO_DE_LA_FOTO = 'FotoDeChequeo';
export const RECURSO_DEL_CHEQUEO = 'ChequeoCorporal';
export const RECURSO_DEL_PERMISO = 'AutorizacionDeFotosDeChequeo';
/** El conjunto de las fotos de una persona, en una lectura del profesional (API-FCH-05). */
export const RECURSO_DE_LAS_FOTOS = 'FotosDeChequeo';

export const POSE_EN_LA_BASE: Readonly<Record<PoseDeChequeo, PoseEnLaBase>> = { FRONT: 'FRENTE', SIDE: 'PERFIL', BACK: 'ESPALDA' };
export const POSE_API: Readonly<Record<PoseEnLaBase, PoseDeChequeo>> = { FRENTE: 'FRONT', PERFIL: 'SIDE', ESPALDA: 'BACK' };

/**
 * El cerrojo de las fotos de una persona, en el orden único después de los de las autorizaciones de siempre (hábitos, lo de
 * otras áreas, la historia anterior): exclusivo para dar o retirar el permiso y para borrar; compartido para leer. Así un
 * retiro o un borrado que confirma deja a la lectura que llega después sin nada, y una lectura en curso termina antes
 * (RN-INF-06: retirar corta en el acto).
 */
export async function tomarLasFotos(tx: Tx, personaId: string, modo: 'escribir' | 'leer'): Promise<void> {
  const clave = `fotos-de-chequeo|${personaId.toLowerCase()}`;
  if (modo === 'escribir') await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${clave}, 0))`;
  else await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${clave}, 0))`;
}

// ─── El permiso propio ──────────────────────────────────────────────────────────────────────────────────────────────

export interface PermisoDeUnProfesional {
  /** La última versión. */
  readonly fila: FilaDelPermiso;
  /** Si está ACTIVA, desde cuándo sin cortes (la primera ACTIVA de la racha); si no, cuándo se retiró. */
  readonly desde: Date;
}

/** La última versión del permiso de cada profesional que alguna vez lo tuvo con esta persona. */
export async function permisosDeLaPersona(tx: Tx, personaId: string): Promise<Map<string, PermisoDeUnProfesional>> {
  const filas = await tx.autorizacionDeFotosDeChequeo.findMany({ where: { asesoradoId: personaId }, orderBy: [{ profesionalId: 'asc' }, { version: 'desc' }] });
  const porProfesional = new Map<string, FilaDelPermiso[]>();
  for (const f of filas) porProfesional.set(f.profesionalId, [...(porProfesional.get(f.profesionalId) ?? []), f]);
  const permisos = new Map<string, PermisoDeUnProfesional>();
  for (const [profesionalId, versiones] of porProfesional) {
    const ultima = versiones[0]!;
    let desde = ultima.momentoDeOcurrencia;
    if (ultima.estado === 'ACTIVA') {
      for (const v of versiones) {
        if (v.estado !== 'ACTIVA') break;
        desde = v.momentoDeOcurrencia;
      }
    }
    permisos.set(profesionalId, { fila: ultima, desde });
  }
  return permisos;
}

/** El permiso de un profesional con esta persona, si hoy está ACTIVO; `null` si no. */
export async function permisoActivo(tx: Tx, personaId: string, profesionalId: string): Promise<PermisoDeUnProfesional | null> {
  const p = (await permisosDeLaPersona(tx, personaId)).get(profesionalId.toLowerCase()) ?? null;
  return p?.fila.estado === 'ACTIVA' ? p : null;
}

/** Una versión nueva del permiso de un par, que sucede a `anterior` (la base exige el orden, el texto y el vínculo). */
export async function agregarVersionDelPermiso(
  tx: Tx,
  p: {
    readonly personaId: string;
    readonly profesionalId: string;
    readonly anterior: FilaDelPermiso | null;
    readonly estado: 'ACTIVA' | 'RETIRADA';
    readonly texto: { readonly id: string; readonly hash: string } | null;
    readonly procedencia: Procedencia;
    readonly momento: Date;
  },
): Promise<FilaDelPermiso> {
  return tx.autorizacionDeFotosDeChequeo.create({
    data: {
      asesoradoId: p.personaId,
      profesionalId: p.profesionalId,
      version: (p.anterior?.version ?? 0) + 1,
      predecesoraId: p.anterior?.id ?? null,
      estado: p.estado,
      versionDeTextoId: p.estado === 'ACTIVA' ? (p.texto?.id ?? null) : null,
      hashDelTexto: p.estado === 'ACTIVA' ? (p.texto?.hash ?? null) : null,
      actorId: p.personaId,
      procedencia: p.procedencia as unknown as Prisma.InputJsonValue,
      momentoDeOcurrencia: p.momento,
    },
  });
}

/**
 * Retirar el permiso de un profesional (API-CMP-03), con el cerrojo de las fotos ya tomado. `null` si no se las
 * compartía: retirar dos veces no escribe dos veces.
 */
export async function retirarElPermiso(tx: Tx, p: { readonly personaId: string; readonly profesionalId: string; readonly procedencia: Procedencia; readonly momento: Date }): Promise<FilaDelPermiso | null> {
  const actual = (await permisosDeLaPersona(tx, p.personaId)).get(p.profesionalId.toLowerCase()) ?? null;
  if (actual?.fila.estado !== 'ACTIVA') return null;
  return agregarVersionDelPermiso(tx, { personaId: p.personaId, profesionalId: actual.fila.profesionalId, anterior: actual.fila, estado: 'RETIRADA', texto: null, procedencia: p.procedencia, momento: p.momento });
}

/** El cierre de la cuenta retira cada permiso activo (DL-235, como los hábitos y lo de otras áreas). */
export async function retirarLosPermisosPorCierre(tx: Tx, p: { readonly personaId: string; readonly procedencia: Procedencia; readonly momento: Date }): Promise<number> {
  await tomarLasFotos(tx, p.personaId, 'escribir');
  let retirados = 0;
  for (const [profesionalId, permiso] of await permisosDeLaPersona(tx, p.personaId)) {
    if (permiso.fila.estado !== 'ACTIVA') continue;
    await agregarVersionDelPermiso(tx, { personaId: p.personaId, profesionalId, anterior: permiso.fila, estado: 'RETIRADA', texto: null, procedencia: p.procedencia, momento: p.momento });
    retirados++;
  }
  return retirados;
}

// ─── Borrar de verdad ───────────────────────────────────────────────────────────────────────────────────────────────

export interface QuienSuprime {
  readonly sujetoId: string;
  /** `PEDIDO_DEL_TITULAR`, `CIERRE_DE_CUENTA`, `SUPRESION_DEL_TITULAR` o `SIN_CHEQUEO_EN_PLAZO`. */
  readonly motivo: string;
  readonly fundamento: string;
  readonly ejecutor: string;
}

/**
 * Suprime fotos de chequeo: cada medio pasa a SUPRIMIDO y el almacenamiento borra sus bytes, su miniatura y cualquier
 * original (08:451); cada una queda en el registro de supresiones, y la fila de la foto, con su momento de supresión (lo que
 * una revisión que la citó lee como «foto retirada»). Después, el chequeo que se quedó sin fotos también se da por
 * suprimido. Las ya suprimidas no se tocan. Devuelve los ids de las fotos suprimidas ahora.
 */
export async function suprimirFotos(tx: Tx, almacen: AlmacenDeMedios, fotoIds: readonly string[], quien: QuienSuprime, momento: Date): Promise<string[]> {
  const ids = [...new Set(fotoIds.map((x) => x.toLowerCase()))].sort();
  if (ids.length === 0) return [];
  // Los medios, con su cerrojo y en orden: una lectura que estaba firmando una ruta termina antes.
  const filas = await tx.$queryRaw<{ id: string; medio_id: string; chequeo_id: string }[]>`
    SELECT f."id"::text AS "id", f."medio_id"::text AS "medio_id", f."chequeo_id"::text AS "chequeo_id"
      FROM "foto_de_chequeo" f JOIN "medio" m ON m."id" = f."medio_id"
     WHERE f."id" = ANY(${ids}::uuid[]) AND f."momento_de_supresion" IS NULL
     ORDER BY m."id" FOR NO KEY UPDATE OF m`;
  for (const f of filas) {
    await tx.registroDeSupresion.create({ data: { categoria: RECURSO_DE_LA_FOTO, sujetoId: quien.sujetoId, fundamento: quien.fundamento, ejecutor: quien.ejecutor, momentoDeOcurrencia: momento } });
    await tx.medio.update({ where: { id: f.medio_id }, data: { estado: 'SUPRIMIDO', momentoDeSupresion: momento, motivoDeSupresion: quien.motivo } });
    await almacen.suprimir(tx, f.medio_id);
    await tx.fotoDeChequeo.update({ where: { id: f.id }, data: { momentoDeSupresion: momento } });
  }
  await suprimirChequeosVacios(tx, [...new Set(filas.map((f) => f.chequeo_id))], momento);
  return filas.map((f) => f.id);
}

/** Los chequeos que ya no tienen ninguna foto sin suprimir, dados por suprimidos (la base lo exige en ese orden). */
async function suprimirChequeosVacios(tx: Tx, chequeoIds: readonly string[], momento: Date): Promise<void> {
  if (chequeoIds.length === 0) return;
  await tx.$executeRaw`
    UPDATE "chequeo_corporal" c SET "momento_de_supresion" = ${momento}
     WHERE c."id" = ANY(${[...chequeoIds]}::uuid[]) AND c."momento_de_supresion" IS NULL
       AND NOT EXISTS (SELECT 1 FROM "foto_de_chequeo" f WHERE f."chequeo_id" = c."id" AND f."momento_de_supresion" IS NULL)`;
}

/**
 * Todas las fotos de chequeo de una persona, suprimidas (el cierre de la cuenta y la supresión resuelta por
 * Administración), con el cerrojo de sus fotos. También las subidas que ningún chequeo usa todavía. Devuelve cuántas.
 */
export async function suprimirTodasLasFotos(tx: Tx, almacen: AlmacenDeMedios, personaId: string, quien: QuienSuprime, momento: Date): Promise<number> {
  await tomarLasFotos(tx, personaId, 'escribir');
  const fotos = await tx.fotoDeChequeo.findMany({ where: { chequeo: { asesoradoId: personaId }, momentoDeSupresion: null }, select: { id: true } });
  const suprimidas = await suprimirFotos(tx, almacen, fotos.map((f) => f.id), quien, momento);
  const sueltas = await suprimirMediosSueltos(tx, almacen, { propietarioId: personaId, antesDe: null }, quien, momento);
  return suprimidas.length + sueltas;
}

/**
 * Las fotos subidas (API-MED-01 y 02 con CHECK_IN_PHOTO) que ningún chequeo usa: de una persona, o de todas las que se
 * subieron antes de `antesDe` (la tarea programada). Se borran los bytes y queda el registro, como las demás.
 */
export async function suprimirMediosSueltos(
  tx: Tx,
  almacen: AlmacenDeMedios,
  filtro: { readonly propietarioId: string | null; readonly antesDe: Date | null },
  quien: Omit<QuienSuprime, 'sujetoId'> & { readonly sujetoId?: string },
  momento: Date,
): Promise<number> {
  const sueltos = await tx.medio.findMany({
    where: {
      finalidad: 'FOTO_DE_CHEQUEO',
      estado: { in: ['PENDIENTE', 'DISPONIBLE'] },
      fotoDeChequeo: null,
      ...(filtro.propietarioId ? { propietarioId: filtro.propietarioId } : {}),
      ...(filtro.antesDe ? { momentoDeRegistro: { lt: filtro.antesDe } } : {}),
    },
    select: { id: true, propietarioId: true },
    orderBy: { id: 'asc' },
  });
  let suprimidos = 0;
  for (const m of sueltos) {
    // Con el cerrojo del medio, el mismo que toman la subida (API-MED-02) y el chequeo que lo usa (API-FCH-02): una subida
    // que termina a la vez espera y después encuentra el medio suprimido (404); uno que un chequeo tomó entre tanto, queda.
    // Revisión del PR 381: si el chequeo usa el medio, se ve recién en una sentencia **aparte, después** de tomar el
    // cerrojo. En READ COMMITTED, un EXISTS en la misma sentencia del FOR UPDATE se evalúa con la foto de antes de esperar:
    // no veía la foto que el chequeo acababa de confirmar, y la borraba.
    const [vivo] = await tx.$queryRaw<{ estado: string }[]>`SELECT m."estado"::text AS "estado" FROM "medio" m WHERE m."id" = ${m.id}::uuid FOR NO KEY UPDATE OF m`;
    if (!vivo || vivo.estado === 'SUPRIMIDO') continue;
    const [usado] = await tx.$queryRaw<{ usado: boolean }[]>`SELECT EXISTS (SELECT 1 FROM "foto_de_chequeo" f WHERE f."medio_id" = ${m.id}::uuid) AS "usado"`;
    if (usado?.usado) continue;
    await tx.registroDeSupresion.create({ data: { categoria: RECURSO_DE_LA_FOTO, sujetoId: quien.sujetoId ?? m.propietarioId, fundamento: quien.fundamento, ejecutor: quien.ejecutor, momentoDeOcurrencia: momento } });
    await tx.medio.update({ where: { id: m.id }, data: { estado: 'SUPRIMIDO', momentoDeSupresion: momento, motivoDeSupresion: quien.motivo } });
    await almacen.suprimir(tx, m.id);
    suprimidos++;
  }
  return suprimidos;
}
