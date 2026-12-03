import { LIMITES_DE_MEDIO, normalizarIdentificadorLocal, type TipoDeImagen } from '@be/domain';
import type { Prisma, PrismaClient, ProcedenciaDeImagen } from '@prisma/client';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorDeApi } from '../http/errores';
import { AlmacenDeMediosEnPostgres } from '../medios/almacen-de-medios';
import { procesarImagen, sha256 } from '../medios/procesamiento-de-imagen';
import { imagenesVigentes } from './lectura-recetas';
import { asociarImagen } from './piezas-del-recetario';

/**
 * Comandos que corren desde una PC contra la base de Render (2/12: unos 470 ms de ida y vuelta): con el tope de 5 s de Prisma
 * la transacción interactiva vencía (P2028) mientras guardaba la foto y su miniatura. Más tiempo, no más trabajo.
 */
const TRANSACCION_DE_CARGA = { timeout: 60_000, maxWait: 10_000 } as const;

/**
 * ABM del Recetario de BE (pedido de Dirección del 2026-12-01) · las fotos de las recetas sembradas, en lote, por su código
 * editorial: `R001-avena-cocida.jpg` va a la receta con clave de semilla R001 (las 16 originales también como
 * `01-avena-cocida.jpg`, como en la herramienta de fotos de la entrega). Lo corre a mano quien opera la base
 * (`comando-del-recetario.ts fotos`), nunca la API ni una migración.
 * - **En seco por omisión:** sin `--confirmo-escritura` dice qué haría y no toca la base.
 * - **Idempotente:** si la receta ya tiene esa misma foto (el mismo SHA-256 de lo recibido), no hace nada; con otra foto, la
 *   deja salvo `--reemplazar`; el mismo archivo ya subido por el mismo administrador se reusa (una sola copia por huella,
 *   REC-D04).
 * - **El mismo procesamiento que una subida por la API** (API-MED-02): se valida, se recodifica en WebP en sus dos variantes
 *   y se guarda sin metadatos; la foto queda a nombre del administrador que se indica (con su rol vigente), con la
 *   procedencia declarada, y se asocia a la receta con una fila más de su historia de imágenes.
 * - Cada foto es su propia transacción: si una falla, las demás siguen y el informe lo dice.
 */

const TIPO_POR_EXTENSION: Readonly<Record<string, TipoDeImagen>> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** El código de la receta que nombra el archivo (`R001-…` o, para las 16 originales, `01-…`), o `null`. */
export function codigoDelArchivo(archivo: string): string | null {
  if (!/\.(png|jpe?g|webp)$/i.test(archivo)) return null;
  const r = /^R(\d{3})-/i.exec(archivo);
  if (r) return `R${r[1]}`;
  const n = /^(\d{1,2})-/.exec(archivo);
  return n && Number(n[1]) >= 1 && Number(n[1]) <= 16 ? `R${String(Number(n[1])).padStart(3, '0')}` : null;
}

/** El tipo de imagen por la extensión del archivo. */
export function tipoDelArchivo(archivo: string): TipoDeImagen | null {
  const ext = /\.([a-z]+)$/i.exec(archivo)?.[1]?.toLowerCase() ?? '';
  return TIPO_POR_EXTENSION[ext] ?? null;
}

/** Qué archivo va a cada receta: los que no nombran ninguna se informan, y un código con dos archivos no se carga. */
export function planDeFotos(archivos: readonly string[]): { readonly porCodigo: ReadonlyMap<string, string>; readonly ignorados: readonly string[]; readonly repetidos: readonly string[] } {
  const porCodigo = new Map<string, string[]>();
  const ignorados: string[] = [];
  for (const a of [...archivos].sort()) {
    const codigo = codigoDelArchivo(a);
    if (!codigo) ignorados.push(a);
    else porCodigo.set(codigo, [...(porCodigo.get(codigo) ?? []), a]);
  }
  const repetidos = [...porCodigo].filter(([, l]) => l.length > 1).map(([c]) => c);
  return { porCodigo: new Map([...porCodigo].filter(([, l]) => l.length === 1).map(([c, l]) => [c, l[0]!])), ignorados, repetidos };
}

export type ProcedenciaDeLasFotos = 'generada-por-ia' | 'aportada';
const PROCEDENCIA_EN_LA_BASE: Readonly<Record<ProcedenciaDeLasFotos, ProcedenciaDeImagen>> = { 'generada-por-ia': 'GENERADA_POR_IA', aportada: 'APORTADA_POR_LA_PERSONA' };

export interface OpcionesDeLasFotos {
  readonly carpeta: string;
  readonly escribir: boolean;
  readonly reemplazar: boolean;
  /** El correo de la cuenta administradora (con su rol vigente) a cuyo nombre quedan las fotos. */
  readonly administrador: string;
  readonly procedencia: ProcedenciaDeLasFotos;
  readonly autoria: string | null;
  /** Quién, desde dónde y cuándo: va en la procedencia de cada medio y de cada asociación. */
  readonly corrida: Record<string, unknown>;
}

export interface InformeDeLasFotos {
  readonly cargadas: readonly string[];
  /** En seco: las que se cargarían. */
  readonly seCargarian: readonly string[];
  readonly yaEstaban: readonly string[];
  /** Con otra foto: se dejan salvo `--reemplazar`. */
  readonly conOtraFoto: readonly string[];
  readonly sinReceta: readonly string[];
  readonly ignorados: readonly string[];
  readonly repetidos: readonly string[];
  readonly conProblemas: readonly { readonly codigo: string; readonly motivo: string }[];
}

export class ErrorDeLasFotos extends Error {}

type Tx = Prisma.TransactionClient;

/** La cuenta administradora por su correo, con el rol vigente; si no, un error que se dice tal cual. */
async function administradorDe(prisma: PrismaClient, correo: string): Promise<string> {
  const referencia = normalizarIdentificadorLocal(correo);
  const metodo = await prisma.metodoDeAcceso.findUnique({ where: { tipo_referencia: { tipo: 'LOCAL', referencia } }, select: { identidadId: true } });
  const rol = metodo ? await prisma.rolAdministrativo.findFirst({ where: { identidadId: metodo.identidadId, estado: 'VIGENTE' }, select: { id: true } }) : null;
  if (!metodo || !rol) throw new ErrorDeLasFotos('No hay una cuenta administradora vigente con ese correo (--administrador).');
  return metodo.identidadId;
}

/** Carga (o, en seco, dice qué cargaría) las fotos de la carpeta en las recetas sembradas. */
export async function cargarFotosDelRecetario(prisma: PrismaClient, o: OpcionesDeLasFotos): Promise<InformeDeLasFotos> {
  let archivos: string[];
  try {
    archivos = readdirSync(o.carpeta).filter((a) => statSync(join(o.carpeta, a)).isFile());
  } catch {
    throw new ErrorDeLasFotos('No se pudo leer la carpeta de las fotos (--carpeta).');
  }
  const administradorId = await administradorDe(prisma, o.administrador);
  const plan = planDeFotos(archivos);
  const informe = { cargadas: [] as string[], seCargarian: [] as string[], yaEstaban: [] as string[], conOtraFoto: [] as string[], sinReceta: [] as string[], conProblemas: [] as { codigo: string; motivo: string }[] };
  const almacen = new AlmacenDeMediosEnPostgres();
  const procedencia = PROCEDENCIA_EN_LA_BASE[o.procedencia];
  for (const [codigo, archivo] of [...plan.porCodigo].sort(([a], [b]) => a.localeCompare(b))) {
    const fila = await prisma.recetaDelRecetario.findUnique({ where: { claveDeSemilla: codigo }, select: { recetaId: true } });
    if (!fila) {
      informe.sinReceta.push(codigo);
      continue;
    }
    const tipo = tipoDelArchivo(archivo)!;
    const bytes = readFileSync(join(o.carpeta, archivo));
    if (bytes.length === 0 || bytes.length > LIMITES_DE_MEDIO.bytesMaximos) {
      informe.conProblemas.push({ codigo, motivo: 'el archivo está vacío o supera los 10 MB' });
      continue;
    }
    const huella = sha256(bytes);
    const vigente = (await imagenesVigentes(prisma as unknown as Tx, [fila.recetaId])).get(fila.recetaId) ?? null;
    if (vigente) {
      const medio = await prisma.medio.findUnique({ where: { id: vigente.mediaId }, select: { sha256Original: true } });
      if (medio?.sha256Original === huella) {
        informe.yaEstaban.push(codigo);
        continue;
      }
      if (!o.reemplazar) {
        informe.conOtraFoto.push(codigo);
        continue;
      }
    }
    if (!o.escribir) {
      informe.seCargarian.push(codigo);
      continue;
    }
    try {
      // El mismo procesamiento que API-MED-02 (CPU fuera de la transacción): valida, recodifica y arma las dos variantes.
      const imagen = await procesarImagen(bytes, tipo, 'VARIANTES_WEBP');
      const deLaCorrida = { ...o.corrida, archivo, codigo, foto: 'ABM del Recetario de BE · fotos en lote' };
      await prisma.$transaction(async (tx) => {
        // La receta se bloquea: una foto de la consola a la vez se ordena con esta.
        const [r] = await tx.$queryRaw<{ version: number }[]>`SELECT "version" FROM "receta" WHERE "id" = ${fila.recetaId}::uuid FOR NO KEY UPDATE`;
        if (!r) throw new ErrorDeLasFotos('la receta no está');
        // Una sola copia por huella del mismo dueño (REC-D04): el mismo archivo ya subido se reusa.
        const igual = await tx.medio.findFirst({
          where: { propietarioId: administradorId, finalidad: 'RECETA_REFERENCIA', estado: 'DISPONIBLE', sha256Original: imagen.original.sha256, procedenciaDeImagen: procedencia, autoria: o.autoria },
          orderBy: { momentoDeSubida: 'asc' },
          select: { id: true },
        });
        let medioId = igual?.id ?? null;
        if (!medioId) {
          const medio = await tx.medio.create({
            data: {
              propietarioId: administradorId,
              finalidad: 'RECETA_REFERENCIA',
              procedenciaDeImagen: procedencia,
              autoria: o.autoria,
              tipoDeclarado: tipo,
              bytesDeclarados: bytes.length,
              procedencia: deLaCorrida as unknown as Prisma.InputJsonValue,
            },
          });
          await almacen.guardar(tx, medio.id, imagen.procesada.contenido);
          if (imagen.miniatura) await almacen.guardarVariante(tx, medio.id, 'MINIATURA', imagen.miniatura);
          const [ahora] = await tx.$queryRaw<{ ahora: Date }[]>`SELECT clock_timestamp() AS "ahora"`;
          await tx.medio.update({
            where: { id: medio.id },
            data: {
              estado: 'DISPONIBLE',
              tipoOriginal: imagen.original.tipo,
              bytesOriginales: imagen.original.bytes,
              anchoOriginal: imagen.original.ancho,
              altoOriginal: imagen.original.alto,
              sha256Original: imagen.original.sha256,
              tipoProcesado: imagen.procesada.tipo,
              bytesProcesados: imagen.procesada.bytes,
              anchoProcesado: imagen.procesada.ancho,
              altoProcesado: imagen.procesada.alto,
              sha256Procesado: imagen.procesada.sha256,
              momentoDeSubida: ahora!.ahora,
            },
          });
          medioId = medio.id;
        }
        await asociarImagen(tx, fila.recetaId, medioId, administradorId, deLaCorrida);
        await tx.receta.update({ where: { id: fila.recetaId }, data: { version: r.version + 1, momentoDeActualizacion: new Date() } });
      }, TRANSACCION_DE_CARGA);
      informe.cargadas.push(codigo);
    } catch (e) {
      // Sin el detalle de la base: un mensaje de Prisma puede nombrar la URL o el host.
      const motivo = e instanceof ErrorDeApi ? `la imagen no sirve (${e.code})` : e instanceof ErrorDeLasFotos ? e.message : 'no se pudo guardar';
      informe.conProblemas.push({ codigo, motivo });
    }
  }
  return { ...informe, ignorados: plan.ignorados, repetidos: plan.repetidos };
}
