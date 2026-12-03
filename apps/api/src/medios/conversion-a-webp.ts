import type { FinalidadDeMedio, Prisma, PrismaClient } from '@prisma/client';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { AlmacenDeMediosEnPostgres } from './almacen-de-medios';
import { GuardadoIlegible, sha256, webpDesdeLoGuardado, type ImagenGuardable } from './procesamiento-de-imagen';

/**
 * Imágenes en WebP (pedido de Dirección del 2026-12-02) · los medios de antes, de JPEG a WebP. Lo usa el comando
 * `comando-de-medios.ts a-webp`; nunca la API ni una migración (en el despliegue no hay sharp).
 *
 * **El modelo de datos** (DL-120, DL-191): `medio` guarda lo declarado, lo recibido (el SHA-256 de la subida identifica
 * una subida repetida y la huella de una receta) y lo guardado; `contenido_de_medio`, los bytes. La base los dejaba
 * escribir una sola vez. Lo referencian por su id la imagen de una receta (y su historia, de solo agregar), la foto de una
 * comida (hasta tres por comida, de solo agregar), la imagen de un ejercicio (su historia), la propuesta al recetario y,
 * por la receta o el ejercicio, las instantáneas de los planes y lo registrado en una sesión.
 *
 * **Por qué el mismo medio y no uno nuevo:** un medio nuevo obligaría a una asociación nueva en cada historia, y la foto de
 * una comida no la admite (la base corta en tres y no deja reasociar); las instantáneas de los planes y lo registrado
 * seguirían citando el JPEG. Con el mismo `mediaId` y su contenido reemplazado, ninguna referencia cambia ni se rompe:
 * cada una muestra el WebP. La migración `20261202180000_medios_en_webp` lo permite solo así:
 * - una fila de `recodificacion_de_medio` por medio (de solo agregar) con lo que estaba guardado (tipo, bytes, medidas y
 *   SHA-256) y lo que queda, quién lo corrió y cuándo: el rastro del JPEG que se reemplaza;
 * - la base comprueba que lo de antes es lo guardado de verdad (el SHA-256 de los bytes lo calcula ella) y deja reescribir
 *   los bytes y los datos de lo guardado solo con esos mismos valores; lo recibido, el estado y los momentos no cambian.
 * El JPEG reemplazado no se conserva: ya era una recodificación de BE (la subida original nunca se guardó), y conservarlo
 * duplicaría lo que se quiere achicar. Su huella, su tamaño y sus medidas quedan en el rastro.
 *
 * La base además comprueba, al confirmar, que el medio y sus bytes quedaron los dos en lo nuevo: no hay conversión a medias.
 *
 * **La imagen de una receta no se toca** (REC-D02, WP-RECETARIO-E-IMAGENES §3: «lo de antes no se reescribe nunca»): la
 * de antes sigue con su JPEG de 1600 px y sus variantes WebP (la grande de 1200 y la miniatura de 400) se generan la
 * primera vez que se piden; pasarla a WebP reemplazaría los 1600 px por la grande de 1200, sin vuelta atrás. El informe
 * dice cuántas quedan así.
 *
 * **Cómo corre:** por lotes chicos de ids (de a `lote`, en orden), y cada imagen en su transacción, con un tope de 60 s y
 * 10 s de espera (contra Render hay unos 470 ms de ida y vuelta y el tope de 5 s de Prisma ya cortó una carga). La CPU
 * (decodificar y codificar) va fuera de la transacción. Lo que ya está en WebP no se toca (idempotente); lo que cambió
 * mientras tanto, se suprimió o no pesaría menos se saltea con su motivo, y una falla no corta el resto. Si la transacción
 * falla sin motivo conocido (por ejemplo, se perdió la confirmación del COMMIT en un microcorte), se vuelve a leer el
 * medio: si quedó en WebP con este mismo rastro, cuenta como convertido («confirmado al releer») y no como fallido.
 */

type Tx = Prisma.TransactionClient;

export interface CorridaDeLaConversion {
  readonly operador: string | null;
  readonly comando: string;
  readonly appEnv: string | null;
  readonly momento: string;
}

export interface OpcionesDeLaConversion {
  /** Sin esto, en seco: dice lo que haría y no escribe nada. */
  readonly escribir: boolean;
  /** Cuántos medios se leen por consulta (de 1 a 50). */
  readonly lote: number;
  readonly corrida: CorridaDeLaConversion;
  /** Una línea por medio, para ver el avance en una corrida larga. */
  readonly alAvanzar?: (linea: string) => void;
}

export type MotivoParaSaltear = 'YA_EN_WEBP' | 'NO_DISPONIBLE' | 'CAMBIO_MIENTRAS_TANTO' | 'SIN_BYTES' | 'HUELLA_DISTINTA' | 'EL_WEBP_NO_PESA_MENOS';
export type MotivoDeFalla = 'ILEGIBLE' | 'NO_SE_PUDO_GUARDAR';

export interface MedioConvertido {
  readonly mediaId: string;
  readonly finalidad: FinalidadDeMedio;
  readonly antes: { readonly bytes: number; readonly ancho: number; readonly alto: number };
  readonly despues: { readonly bytes: number; readonly ancho: number; readonly alto: number };
  /** La transacción dio error, pero al releer el medio quedó en WebP con este rastro (se perdió la confirmación del COMMIT). */
  readonly confirmadoAlReleer?: true;
}

export interface InformeDeLaConversion {
  readonly escribir: boolean;
  /** Los medios disponibles que ya estaban en WebP al empezar: no se tocan. */
  readonly yaEnWebp: number;
  /** Las imágenes de receta disponibles en JPEG: no se tocan (REC-D02; sus variantes WebP se generan cuando se piden). */
  readonly recetasSinTocar: number;
  /** Los JPEG disponibles que se miraron. */
  readonly revisados: number;
  /** Con escritura, los convertidos; en seco, los que se convertirían. */
  readonly convertidos: readonly MedioConvertido[];
  readonly salteados: readonly { readonly mediaId: string; readonly motivo: MotivoParaSaltear }[];
  readonly fallidos: readonly { readonly mediaId: string; readonly motivo: MotivoDeFalla }[];
  /** Lo que pesan hoy los convertidos (o convertibles) y lo que pesarían después, en bytes. */
  readonly bytesAntes: number;
  readonly bytesDespues: number;
}

export const LOTE_POR_OMISION = 10;
export const LOTE_MAXIMO = 50;
/** Cada imagen en su transacción, con el tope que aguanta una base remota (HALLAZGO-P2028). */
export const TIEMPOS_DE_LA_CONVERSION = { timeout: 60_000, maxWait: 10_000 } as const;

interface Candidato {
  readonly id: string;
  readonly finalidad: FinalidadDeMedio;
  readonly bytes: number;
  readonly ancho: number;
  readonly alto: number;
  readonly sha256: string;
}

class Salteado extends Error {
  constructor(readonly motivo: MotivoParaSaltear) {
    super(motivo);
  }
}

export async function convertirMediosAWebp(prisma: PrismaClient, o: OpcionesDeLaConversion): Promise<InformeDeLaConversion> {
  if (!Number.isInteger(o.lote) || o.lote < 1 || o.lote > LOTE_MAXIMO) throw new RangeError(`el lote va de 1 a ${LOTE_MAXIMO}`);
  if (o.escribir && !o.corrida.operador?.trim()) throw new RangeError('escribir pide el operador');
  const almacen = new AlmacenDeMediosEnPostgres();
  const yaEnWebp = await prisma.medio.count({ where: { estado: 'DISPONIBLE', tipoProcesado: 'image/webp' } });
  const recetasSinTocar = await prisma.medio.count({ where: { estado: 'DISPONIBLE', tipoProcesado: 'image/jpeg', finalidad: 'RECETA_REFERENCIA' } });
  const convertidos: MedioConvertido[] = [];
  const salteados: { mediaId: string; motivo: MotivoParaSaltear }[] = [];
  const fallidos: { mediaId: string; motivo: MotivoDeFalla }[] = [];
  let revisados = 0;
  let cursor: string | null = null;
  for (;;) {
    // Por id, de a un lote: lo convertido sale de la consulta y el cursor no vuelve atrás (en seco tampoco se repite).
    const lote: Candidato[] = await prisma.$queryRaw<Candidato[]>`
      SELECT "id"::text AS "id", "finalidad", "bytes_procesados" AS "bytes", "ancho_procesado" AS "ancho", "alto_procesado" AS "alto", "sha256_procesado" AS "sha256"
        FROM "medio"
       WHERE "estado" = 'DISPONIBLE' AND "tipo_procesado" = 'image/jpeg' AND "finalidad" <> 'RECETA_REFERENCIA'
         AND (${cursor}::uuid IS NULL OR "id" > ${cursor}::uuid)
       ORDER BY "id"
       LIMIT ${o.lote}`;
    if (lote.length === 0) break;
    cursor = lote[lote.length - 1]!.id;
    for (const c of lote) {
      revisados++;
      try {
        const hecho = await convertirUno(prisma, almacen, c, o);
        convertidos.push(hecho);
        const releido = hecho.confirmadoAlReleer ? ' (confirmado al releer)' : '';
        o.alAvanzar?.(`${o.escribir ? '✓ convertido' : '→ convertiría'}  ${c.id} (${c.finalidad}): ${kb(hecho.antes.bytes)} → ${kb(hecho.despues.bytes)}${releido}`);
      } catch (e) {
        if (e instanceof Salteado) {
          salteados.push({ mediaId: c.id, motivo: e.motivo });
          o.alAvanzar?.(`=  salteado     ${c.id}: ${e.motivo}`);
        } else {
          // Sin el detalle de la base: un mensaje de Prisma puede nombrar la URL o el host.
          const motivo: MotivoDeFalla = e instanceof GuardadoIlegible ? 'ILEGIBLE' : 'NO_SE_PUDO_GUARDAR';
          fallidos.push({ mediaId: c.id, motivo });
          o.alAvanzar?.(`✗  falló        ${c.id}: ${motivo}`);
        }
      }
    }
  }
  return {
    escribir: o.escribir,
    yaEnWebp,
    recetasSinTocar,
    revisados,
    convertidos,
    salteados,
    fallidos,
    bytesAntes: convertidos.reduce((n, c) => n + c.antes.bytes, 0),
    bytesDespues: convertidos.reduce((n, c) => n + c.despues.bytes, 0),
  };
}

const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} kB`;

async function convertirUno(prisma: PrismaClient, almacen: AlmacenDeMediosEnPostgres, c: Candidato, o: OpcionesDeLaConversion): Promise<MedioConvertido> {
  const fila = await prisma.contenidoDeMedio.findUnique({ where: { medioId: c.id }, select: { bytes: true } });
  if (!fila) throw new Salteado('SIN_BYTES');
  const guardado = Buffer.from(fila.bytes);
  if (sha256(guardado) !== c.sha256 || guardado.length !== c.bytes) throw new Salteado('HUELLA_DISTINTA');
  // La CPU, fuera de la transacción. La imagen de una receta no llega acá (la consulta la deja afuera: REC-D02).
  const { procesada, miniatura } = await webpDesdeLoGuardado(guardado, 'WEBP');
  if (procesada.bytes >= guardado.length) throw new Salteado('EL_WEBP_NO_PESA_MENOS');
  const resultado: MedioConvertido = {
    mediaId: c.id,
    finalidad: c.finalidad,
    antes: { bytes: c.bytes, ancho: c.ancho, alto: c.alto },
    despues: { bytes: procesada.bytes, ancho: procesada.ancho, alto: procesada.alto },
  };
  if (!o.escribir) return resultado;
  try {
    await guardarConversion(prisma, almacen, c, o, procesada, miniatura);
  } catch (e) {
    if (e instanceof Salteado) throw e;
    // Pudo haberse perdido solo la confirmación del COMMIT: si el medio quedó en WebP con este rastro, quedó convertido.
    if (await quedoConvertido(prisma, c.id, procesada.sha256)) return { ...resultado, confirmadoAlReleer: true };
    throw e;
  }
  return resultado;
}

/** Releído fuera de la transacción: el medio está en WebP con lo nuevo y su recodificación dice lo mismo. Si no se puede leer, no. */
async function quedoConvertido(prisma: PrismaClient, medioId: string, sha256Nuevo: string): Promise<boolean> {
  try {
    const [medio, rastro] = await Promise.all([
      prisma.medio.findUnique({ where: { id: medioId }, select: { tipoProcesado: true, sha256Procesado: true } }),
      prisma.recodificacionDeMedio.findUnique({ where: { medioId }, select: { sha256Nuevo: true } }),
    ]);
    return medio?.tipoProcesado === 'image/webp' && medio.sha256Procesado === sha256Nuevo && rastro?.sha256Nuevo === sha256Nuevo;
  } catch {
    return false;
  }
}

async function guardarConversion(
  prisma: PrismaClient,
  almacen: AlmacenDeMediosEnPostgres,
  c: Candidato,
  o: OpcionesDeLaConversion,
  procesada: ImagenGuardable<'image/webp'>,
  miniatura: ImagenGuardable<'image/webp'>,
): Promise<void> {
  await prisma.$transaction(async (tx: Tx) => {
    // El medio se bloquea: una supresión o una lectura que genera variantes a la vez se ordenan con esta.
    const [ahora] = await tx.$queryRaw<{ estado: string; tipo: string | null; sha256: string | null }[]>`
      SELECT "estado"::text AS "estado", "tipo_procesado" AS "tipo", "sha256_procesado" AS "sha256" FROM "medio" WHERE "id" = ${c.id}::uuid FOR NO KEY UPDATE`;
    if (ahora?.estado !== 'DISPONIBLE') throw new Salteado('NO_DISPONIBLE');
    if (ahora.tipo === 'image/webp') throw new Salteado('YA_EN_WEBP');
    if (ahora.sha256 !== c.sha256) throw new Salteado('CAMBIO_MIENTRAS_TANTO');
    await tx.recodificacionDeMedio.create({
      data: {
        medioId: c.id,
        tipoAnterior: 'image/jpeg',
        bytesAnteriores: c.bytes,
        anchoAnterior: c.ancho,
        altoAnterior: c.alto,
        sha256Anterior: c.sha256,
        tipoNuevo: procesada.tipo,
        bytesNuevos: procesada.bytes,
        anchoNuevo: procesada.ancho,
        altoNuevo: procesada.alto,
        sha256Nuevo: procesada.sha256,
        operador: o.corrida.operador!.trim(),
        procedencia: { ...o.corrida, accion: 'a-webp', pedido: 'imágenes en WebP (Dirección, 2026-12-02)' } as Prisma.InputJsonValue,
        momentoDeRegistro: await momentoDeLaBase(tx),
      },
    });
    // Prisma pide un Uint8Array sobre un ArrayBuffer propio: se copia una vez.
    await tx.contenidoDeMedio.update({ where: { medioId: c.id }, data: { bytes: new Uint8Array(procesada.contenido) } });
    await tx.medio.update({
      where: { id: c.id },
      data: { tipoProcesado: procesada.tipo, bytesProcesados: procesada.bytes, anchoProcesado: procesada.ancho, altoProcesado: procesada.alto, sha256Procesado: procesada.sha256 },
    });
    // La miniatura, si no estaba (pudo generarse ya, perezosa, la primera vez que se pidió).
    await almacen.guardarVariante(tx, c.id, 'MINIATURA', miniatura);
  }, TIEMPOS_DE_LA_CONVERSION);
}
