import type { FinalidadDeMedio, Prisma, PrismaClient } from '@prisma/client';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { AlmacenDeMediosEnPostgres } from './almacen-de-medios';
import { GuardadoIlegible, sha256, webpDesdeLoGuardado, type ImagenGuardable } from './procesamiento-de-imagen';

/**
 * Imágenes en WebP (pedido de Dirección del 2026-12-02) · los medios de antes, de JPEG a WebP, con cuidado (revisión del
 * mismo día: dos MEDIAS y dos BAJAS). Lo usa el comando `comando-de-medios.ts` (`a-webp` y `a-webp-deshacer`); nunca la
 * API ni una migración (en el despliegue no hay sharp).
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
 * cada una muestra el WebP. Las migraciones `20261202180000_medios_en_webp` y `20261203140000_originales_de_medios_en_webp`
 * lo permiten solo así:
 * - una fila de `recodificacion_de_medio` por medio (de solo agregar) con lo que estaba guardado (tipo, bytes, medidas y
 *   SHA-256) y lo que queda, quién lo corrió, cuándo y **dónde quedó el original** (`clave_del_original`);
 * - **el original no se pierde:** el JPEG queda al lado, en `original_de_medio` con la clave «original/<medio>»; la base
 *   comprueba que es exactamente lo de antes y no confirma una recodificación sin él. Así hay vuelta atrás:
 *   `deshacerConversionAWebp` (una fila de `reversion_de_recodificacion`) vuelve a poner el original, dentro de la base, y
 *   lo borra de al lado. Borrar los originales sin deshacer queda para otro subcomando explícito, más adelante
 *   (`a-webp-borrar-originales`, sin programar); mientras tanto la conversión no achica la base: la achica cuando se borren.
 *   Suprimir el medio borra también su original (08:451);
 * - la base comprueba que lo de antes es lo guardado de verdad (el SHA-256 de los bytes lo calcula ella) y deja reescribir
 *   los bytes y los datos de lo guardado solo con esos mismos valores, a la ida mientras no se deshizo y a la vuelta con
 *   su reversión; lo recibido, el estado y los momentos no cambian. Al confirmar, comprueba que el medio y sus bytes
 *   quedaron los dos en lo nuevo (o, al deshacer, los dos en lo de antes): no hay conversión a medias.
 *
 * **La imagen de una receta no se toca** (REC-D02, WP-RECETARIO-E-IMAGENES §3: «lo de antes no se reescribe nunca»): la
 * de antes sigue con su JPEG de 1600 px y sus variantes WebP (la grande de 1200 y la miniatura de 400) se generan la
 * primera vez que se piden. El informe dice cuántas quedan así.
 *
 * **En seco no se descarga ninguna foto** (`estimarConversionAWebp`): una sola consulta sobre los metadatos de la base
 * (cantidad, bytes y tipo, por finalidad) y el ahorro estimado con un factor fijo y declarado (`AHORRO_ESTIMADO`). Bajar
 * cada foto a la PC de quien opera para estimar exponía las fotos de las personas sin necesidad.
 *
 * **Con escritura, por finalidad** (`--finalidad`): la foto de una comida (de la persona) y la imagen de un ejercicio se
 * eligen por separado. La conversión de las fotos de comida de las personas la decide Elián.
 *
 * **Cómo corre:** por lotes chicos de ids (de a `lote`, en orden), y cada imagen en su transacción, con un tope de 60 s y
 * 10 s de espera (contra Render hay unos 470 ms de ida y vuelta y el tope de 5 s de Prisma ya cortó una carga). La CPU
 * (decodificar y codificar) va fuera de la transacción. Lo que ya está en WebP no se toca (idempotente), y lo deshecho
 * tampoco (no se vuelve a convertir); lo que cambió mientras tanto, se suprimió o no pesaría menos se saltea con su
 * motivo, y una falla no corta el resto. Si la transacción falla sin motivo conocido (por ejemplo, se perdió la
 * confirmación del COMMIT en un microcorte), se vuelve a leer el medio: si quedó como se pidió, cuenta como hecho
 * («confirmado al releer») y no como fallido.
 */

type Tx = Prisma.TransactionClient;

/**
 * Las finalidades que se pueden convertir: todas menos la imagen de una receta (REC-D02), el certificado de un pedido para
 * ser profesional (DL-218), que nace en WebP o es un PDF que se guarda tal cual, y la foto de perfil (DL-219) y la foto de
 * chequeo (DL-235), que nacieron después del 2026-12-02 y siempre están en WebP: no hay JPEG de antes que convertir.
 */
export type FinalidadConvertible = Exclude<FinalidadDeMedio, 'RECETA_REFERENCIA' | 'CERTIFICADO_PROFESIONAL' | 'FOTO_DE_PERFIL' | 'FOTO_DE_CHEQUEO'>;
export const FINALIDADES_CONVERTIBLES = ['EVIDENCIA_DE_INGESTA', 'REFERENCIA_DE_EJERCICIO'] as const satisfies readonly FinalidadConvertible[];

/** Cómo se informan: la comida de la persona, el ejercicio (o catálogo) y, si la base tuviera otra, «otras». */
export type GrupoDeFinalidad = 'comida' | 'ejercicio' | 'otras';
/** Exhaustivo: una finalidad nueva en el enum no compila hasta decidir en qué grupo va. */
export const GRUPO_DE_FINALIDAD: Readonly<Record<FinalidadConvertible, GrupoDeFinalidad>> = { EVIDENCIA_DE_INGESTA: 'comida', REFERENCIA_DE_EJERCICIO: 'ejercicio' };
const ORDEN_DE_GRUPOS: readonly GrupoDeFinalidad[] = ['comida', 'ejercicio', 'otras'];

/**
 * El ahorro con que se estima en seco, fijo y declarado: lo que pesó de menos el WebP frente al JPEG de calidad 82 de
 * antes en la medición del 2026-12-02 (~42 %). Es una estimación: el número real lo da la corrida con escritura.
 */
export const AHORRO_ESTIMADO = 0.42;

export interface CorridaDeLaConversion {
  readonly operador: string | null;
  readonly comando: string;
  readonly appEnv: string | null;
  readonly momento: string;
}

// ─── En seco: solo metadatos ────────────────────────────────────────────────────────────────────────────────────────────

export interface GrupoEstimado {
  readonly grupo: GrupoDeFinalidad;
  /** Las finalidades de la base que entran en el grupo (con datos o elegidas). */
  readonly finalidades: readonly string[];
  /** En JPEG, sin recodificar: lo que se convertiría. */
  readonly medios: number;
  readonly bytesHoy: number;
  /** `bytesHoy` con el ahorro estimado. */
  readonly bytesEstimados: number;
  readonly yaEnWebp: number;
  /** En JPEG porque se deshizo su recodificación: no se vuelven a convertir. */
  readonly deshechos: number;
}

export interface EstimacionDeLaConversion {
  readonly factorDeAhorro: number;
  /** Las elegidas con `--finalidad`, o null: todas. */
  readonly finalidades: readonly FinalidadConvertible[] | null;
  readonly grupos: readonly GrupoEstimado[];
  /** Las imágenes de receta disponibles en JPEG: no se tocan (REC-D02). */
  readonly recetasSinTocar: number;
  readonly medios: number;
  readonly bytesHoy: number;
  readonly bytesEstimados: number;
}

const estimado = (bytes: number): number => Math.round(bytes * (1 - AHORRO_ESTIMADO));

/**
 * Lo que convertiría, sin descargar ninguna foto: una consulta de agregados sobre `medio` (cantidad, bytes y tipo por
 * finalidad) y el ahorro con el factor declarado. No lee `contenido_de_medio` ni abre transacciones.
 */
export async function estimarConversionAWebp(prisma: PrismaClient, o: { readonly finalidades: readonly FinalidadConvertible[] | null }): Promise<EstimacionDeLaConversion> {
  const filas = await prisma.$queryRaw<{ finalidad: string; jpeg: number; bytes: number; webp: number; deshechos: number }[]>`
    SELECT m."finalidad"::text AS "finalidad",
           (count(*) FILTER (WHERE m."tipo_procesado" = 'image/jpeg' AND r."medio_id" IS NULL))::int AS "jpeg",
           COALESCE(sum(m."bytes_procesados") FILTER (WHERE m."tipo_procesado" = 'image/jpeg' AND r."medio_id" IS NULL), 0)::float8 AS "bytes",
           (count(*) FILTER (WHERE m."tipo_procesado" = 'image/webp'))::int AS "webp",
           (count(*) FILTER (WHERE m."tipo_procesado" = 'image/jpeg' AND r."medio_id" IS NOT NULL))::int AS "deshechos"
      FROM "medio" m LEFT JOIN "recodificacion_de_medio" r ON r."medio_id" = m."id"
     WHERE m."estado" = 'DISPONIBLE'
     GROUP BY m."finalidad"`;
  const elegidas = o.finalidades ? new Set<string>(o.finalidades) : null;
  const porGrupo = new Map<GrupoDeFinalidad, { finalidades: string[]; medios: number; bytesHoy: number; yaEnWebp: number; deshechos: number }>();
  // Sin --finalidad, los tres grupos aunque estén vacíos; con --finalidad, los de lo elegido.
  for (const g of ORDEN_DE_GRUPOS) if (!elegidas) porGrupo.set(g, { finalidades: [], medios: 0, bytesHoy: 0, yaEnWebp: 0, deshechos: 0 });
  for (const f of o.finalidades ?? []) {
    const g = GRUPO_DE_FINALIDAD[f];
    const grupo = porGrupo.get(g) ?? { finalidades: [], medios: 0, bytesHoy: 0, yaEnWebp: 0, deshechos: 0 };
    grupo.finalidades.push(f);
    porGrupo.set(g, grupo);
  }
  let recetasSinTocar = 0;
  for (const fila of filas) {
    if (fila.finalidad === 'RECETA_REFERENCIA') {
      recetasSinTocar += Number(fila.jpeg);
      continue;
    }
    if (elegidas && !elegidas.has(fila.finalidad)) continue;
    const g: GrupoDeFinalidad = GRUPO_DE_FINALIDAD[fila.finalidad as FinalidadConvertible] ?? 'otras';
    const grupo = porGrupo.get(g)!;
    if (!grupo.finalidades.includes(fila.finalidad)) grupo.finalidades.push(fila.finalidad);
    grupo.medios += Number(fila.jpeg);
    grupo.bytesHoy += Number(fila.bytes);
    grupo.yaEnWebp += Number(fila.webp);
    grupo.deshechos += Number(fila.deshechos);
  }
  const grupos: GrupoEstimado[] = ORDEN_DE_GRUPOS.filter((g) => porGrupo.has(g)).map((g) => {
    const x = porGrupo.get(g)!;
    return { grupo: g, finalidades: x.finalidades, medios: x.medios, bytesHoy: x.bytesHoy, bytesEstimados: estimado(x.bytesHoy), yaEnWebp: x.yaEnWebp, deshechos: x.deshechos };
  });
  const bytesHoy = grupos.reduce((n, g) => n + g.bytesHoy, 0);
  return {
    factorDeAhorro: AHORRO_ESTIMADO,
    finalidades: o.finalidades ? [...o.finalidades] : null,
    grupos,
    recetasSinTocar,
    medios: grupos.reduce((n, g) => n + g.medios, 0),
    bytesHoy,
    bytesEstimados: grupos.reduce((n, g) => n + g.bytesEstimados, 0),
  };
}

// ─── Con escritura: la conversión, con el original al lado ──────────────────────────────────────────────────────────────

export interface OpcionesDeLaConversion {
  /** Qué se convierte: al menos una (sin elegir, el comando se niega). */
  readonly finalidades: readonly FinalidadConvertible[];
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
  /** Dónde quedó el JPEG de antes (la vuelta atrás). */
  readonly claveDelOriginal: string;
  /** La transacción dio error, pero al releer el medio quedó en WebP con este rastro (se perdió la confirmación del COMMIT). */
  readonly confirmadoAlReleer?: true;
}

export interface InformeDeLaConversion {
  readonly finalidades: readonly FinalidadConvertible[];
  /** Los medios disponibles de esas finalidades que ya estaban en WebP al empezar: no se tocan. */
  readonly yaEnWebp: number;
  /** Los de esas finalidades en JPEG porque se deshizo su recodificación: no se vuelven a convertir. */
  readonly deshechosSinTocar: number;
  /** Las imágenes de receta disponibles en JPEG: no se tocan (REC-D02; sus variantes WebP se generan cuando se piden). */
  readonly recetasSinTocar: number;
  /** Los JPEG disponibles que se miraron. */
  readonly revisados: number;
  readonly convertidos: readonly MedioConvertido[];
  readonly salteados: readonly { readonly mediaId: string; readonly motivo: MotivoParaSaltear }[];
  readonly fallidos: readonly { readonly mediaId: string; readonly motivo: MotivoDeFalla }[];
  /** Lo que pesaban los convertidos y lo que pesan, en bytes (los originales siguen guardados al lado). */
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

class Salteado<M extends string = MotivoParaSaltear> extends Error {
  constructor(readonly motivo: M) {
    super(motivo);
  }
}

function validarLote(lote: number): void {
  if (!Number.isInteger(lote) || lote < 1 || lote > LOTE_MAXIMO) throw new RangeError(`el lote va de 1 a ${LOTE_MAXIMO}`);
}

function validarFinalidades(finalidades: readonly string[]): void {
  for (const f of finalidades) if (!(FINALIDADES_CONVERTIBLES as readonly string[]).includes(f)) throw new RangeError(`finalidad no convertible: ${f}`);
}

export async function convertirMediosAWebp(prisma: PrismaClient, o: OpcionesDeLaConversion): Promise<InformeDeLaConversion> {
  validarLote(o.lote);
  if (o.finalidades.length === 0) throw new RangeError('convertir pide al menos una finalidad');
  validarFinalidades(o.finalidades);
  if (!o.corrida.operador?.trim()) throw new RangeError('convertir pide el operador');
  const finalidades = [...new Set(o.finalidades)];
  const almacen = new AlmacenDeMediosEnPostgres();
  const [cuentas] = await prisma.$queryRaw<{ webp: number; deshechos: number; recetas: number }[]>`
    SELECT (count(*) FILTER (WHERE m."tipo_procesado" = 'image/webp' AND m."finalidad"::text = ANY(${finalidades}::text[])))::int AS "webp",
           (count(*) FILTER (WHERE m."tipo_procesado" = 'image/jpeg' AND m."finalidad"::text = ANY(${finalidades}::text[])
                               AND EXISTS (SELECT 1 FROM "recodificacion_de_medio" r WHERE r."medio_id" = m."id")))::int AS "deshechos",
           (count(*) FILTER (WHERE m."tipo_procesado" = 'image/jpeg' AND m."finalidad" = 'RECETA_REFERENCIA'))::int AS "recetas"
      FROM "medio" m WHERE m."estado" = 'DISPONIBLE'`;
  const convertidos: MedioConvertido[] = [];
  const salteados: { mediaId: string; motivo: MotivoParaSaltear }[] = [];
  const fallidos: { mediaId: string; motivo: MotivoDeFalla }[] = [];
  let revisados = 0;
  let cursor: string | null = null;
  for (;;) {
    // Por id, de a un lote: lo convertido sale de la consulta y el cursor no vuelve atrás. Lo que tiene recodificación
    // y sigue en JPEG se deshizo: no se vuelve a convertir.
    const lote: Candidato[] = await prisma.$queryRaw<Candidato[]>`
      SELECT m."id"::text AS "id", m."finalidad", m."bytes_procesados" AS "bytes", m."ancho_procesado" AS "ancho", m."alto_procesado" AS "alto", m."sha256_procesado" AS "sha256"
        FROM "medio" m
       WHERE m."estado" = 'DISPONIBLE' AND m."tipo_procesado" = 'image/jpeg' AND m."finalidad"::text = ANY(${finalidades}::text[])
         AND NOT EXISTS (SELECT 1 FROM "recodificacion_de_medio" r WHERE r."medio_id" = m."id")
         AND (${cursor}::uuid IS NULL OR m."id" > ${cursor}::uuid)
       ORDER BY m."id"
       LIMIT ${o.lote}`;
    if (lote.length === 0) break;
    cursor = lote[lote.length - 1]!.id;
    for (const c of lote) {
      revisados++;
      try {
        const hecho = await convertirUno(prisma, almacen, c, o);
        convertidos.push(hecho);
        const releido = hecho.confirmadoAlReleer ? ' (confirmado al releer)' : '';
        o.alAvanzar?.(`✓ convertido   ${c.id} (${c.finalidad}): ${kb(hecho.antes.bytes)} → ${kb(hecho.despues.bytes)}; el original, en ${hecho.claveDelOriginal}${releido}`);
      } catch (e) {
        if (e instanceof Salteado) {
          salteados.push({ mediaId: c.id, motivo: e.motivo as MotivoParaSaltear });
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
    finalidades,
    yaEnWebp: Number(cuentas?.webp ?? 0),
    deshechosSinTocar: Number(cuentas?.deshechos ?? 0),
    recetasSinTocar: Number(cuentas?.recetas ?? 0),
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
  // La única descarga: con escritura, para recodificar en la PC de quien opera (en el despliegue no hay sharp).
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
    claveDelOriginal: almacen.claveDelOriginal(c.id),
  };
  try {
    await guardarConversion(prisma, almacen, c, o, guardado, procesada, miniatura);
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
  guardado: Buffer,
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
        procedencia: { ...o.corrida, accion: 'a-webp', finalidades: [...o.finalidades], pedido: 'imágenes en WebP (Dirección, 2026-12-02)' } as Prisma.InputJsonValue,
        momentoDeRegistro: await momentoDeLaBase(tx),
        claveDelOriginal: almacen.claveDelOriginal(c.id),
      },
    });
    // El JPEG de antes, al lado: sin él, la base no confirma (la vuelta atrás de `a-webp-deshacer`).
    await almacen.guardarOriginal(tx, c.id, { tipo: 'image/jpeg', sha256: c.sha256, contenido: guardado });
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

// ─── Deshacer: el original vuelve a su lugar ────────────────────────────────────────────────────────────────────────────

export interface OpcionesDeLaReversion {
  /** Sin esto, en seco: dice lo que restauraría, sin descargar ni escribir nada. */
  readonly escribir: boolean;
  /** Las recodificaciones de esas finalidades, o null: todas (en seco). */
  readonly finalidades: readonly FinalidadConvertible[] | null;
  /** Las de esos medios, o null. Con escritura, el comando pide `finalidades` o `medios`. */
  readonly medios: readonly string[] | null;
  readonly lote: number;
  readonly corrida: CorridaDeLaConversion;
  readonly alAvanzar?: (linea: string) => void;
}

export type MotivoParaNoDeshacer = 'SIN_ORIGINAL' | 'NO_DISPONIBLE' | 'CAMBIO_MIENTRAS_TANTO';

export interface MedioRestaurado {
  readonly mediaId: string;
  readonly finalidad: FinalidadDeMedio;
  /** Lo que pesa hoy (lo nuevo) y lo que vuelve a pesar (el original). */
  readonly bytesNuevos: number;
  readonly bytesAnteriores: number;
  readonly confirmadoAlReleer?: true;
}

export interface InformeDeLaReversion {
  readonly escribir: boolean;
  /** Las recodificaciones sin deshacer que entraron en lo elegido. */
  readonly elegidas: number;
  /** Con escritura, los restaurados; en seco, los que se restaurarían. */
  readonly restaurados: readonly MedioRestaurado[];
  readonly salteados: readonly { readonly mediaId: string; readonly motivo: MotivoParaNoDeshacer }[];
  readonly fallidos: readonly { readonly mediaId: string; readonly motivo: 'NO_SE_PUDO_GUARDAR' }[];
}

interface Recodificada {
  readonly id: string;
  readonly finalidad: FinalidadDeMedio;
  readonly estado: string;
  readonly tipo: string | null;
  readonly sha256Actual: string | null;
  readonly tipoAnterior: string;
  readonly bytesAnteriores: number;
  readonly anchoAnterior: number;
  readonly altoAnterior: number;
  readonly sha256Anterior: string;
  readonly bytesNuevos: number;
  readonly sha256Nuevo: string;
  readonly conOriginal: boolean;
}

/**
 * Vuelve a poner el original de las recodificaciones elegidas (por finalidad o por medio). En seco lee solo metadatos
 * (la recodificación, el medio y si hay original, sin sus bytes). Con escritura, cada medio en su transacción: la
 * reversión, el original de vuelta en su lugar (dentro de la base: los bytes no viajan), los datos de lo guardado como
 * antes y el original borrado de al lado. La miniatura WebP que dejó la conversión se queda: es la misma imagen.
 */
export async function deshacerConversionAWebp(prisma: PrismaClient, o: OpcionesDeLaReversion): Promise<InformeDeLaReversion> {
  validarLote(o.lote);
  if (o.finalidades) validarFinalidades(o.finalidades);
  if (o.escribir && !o.corrida.operador?.trim()) throw new RangeError('deshacer pide el operador');
  if (o.escribir && !o.finalidades?.length && !o.medios?.length) throw new RangeError('deshacer con escritura pide finalidades o medios');
  const almacen = new AlmacenDeMediosEnPostgres();
  const finalidades = o.finalidades ? [...new Set(o.finalidades)] : null;
  const medios = o.medios ? [...new Set(o.medios)] : null;
  const restaurados: MedioRestaurado[] = [];
  const salteados: { mediaId: string; motivo: MotivoParaNoDeshacer }[] = [];
  const fallidos: { mediaId: string; motivo: 'NO_SE_PUDO_GUARDAR' }[] = [];
  let elegidas = 0;
  let cursor: string | null = null;
  for (;;) {
    const lote: Recodificada[] = await prisma.$queryRaw<Recodificada[]>`
      SELECT r."medio_id"::text AS "id", m."finalidad", m."estado"::text AS "estado", m."tipo_procesado" AS "tipo", m."sha256_procesado" AS "sha256Actual",
             r."tipo_anterior" AS "tipoAnterior", r."bytes_anteriores" AS "bytesAnteriores", r."ancho_anterior" AS "anchoAnterior", r."alto_anterior" AS "altoAnterior",
             r."sha256_anterior" AS "sha256Anterior", r."bytes_nuevos" AS "bytesNuevos", r."sha256_nuevo" AS "sha256Nuevo",
             EXISTS (SELECT 1 FROM "original_de_medio" o WHERE o."medio_id" = r."medio_id") AS "conOriginal"
        FROM "recodificacion_de_medio" r JOIN "medio" m ON m."id" = r."medio_id"
       WHERE NOT EXISTS (SELECT 1 FROM "reversion_de_recodificacion" v WHERE v."medio_id" = r."medio_id")
         AND (${finalidades}::text[] IS NULL OR m."finalidad"::text = ANY(${finalidades}::text[]))
         AND (${medios}::uuid[] IS NULL OR r."medio_id" = ANY(${medios}::uuid[]))
         AND (${cursor}::uuid IS NULL OR r."medio_id" > ${cursor}::uuid)
       ORDER BY r."medio_id"
       LIMIT ${o.lote}`;
    if (lote.length === 0) break;
    cursor = lote[lote.length - 1]!.id;
    for (const r of lote) {
      elegidas++;
      const hecho: MedioRestaurado = { mediaId: r.id, finalidad: r.finalidad, bytesNuevos: r.bytesNuevos, bytesAnteriores: r.bytesAnteriores };
      try {
        if (!r.conOriginal) throw new Salteado<MotivoParaNoDeshacer>('SIN_ORIGINAL');
        if (r.estado !== 'DISPONIBLE') throw new Salteado<MotivoParaNoDeshacer>('NO_DISPONIBLE');
        if (r.tipo !== 'image/webp' || r.sha256Actual !== r.sha256Nuevo) throw new Salteado<MotivoParaNoDeshacer>('CAMBIO_MIENTRAS_TANTO');
        if (!o.escribir) {
          restaurados.push(hecho);
          o.alAvanzar?.(`→ restauraría  ${r.id} (${r.finalidad}): ${kb(r.bytesNuevos)} → ${kb(r.bytesAnteriores)}`);
          continue;
        }
        let releido = false;
        try {
          await restaurarUno(prisma, almacen, r, o);
        } catch (e) {
          if (e instanceof Salteado || !(await quedoRestaurado(prisma, r))) throw e;
          releido = true;
        }
        restaurados.push(releido ? { ...hecho, confirmadoAlReleer: true } : hecho);
        o.alAvanzar?.(`✓ restaurado   ${r.id} (${r.finalidad}): ${kb(r.bytesNuevos)} → ${kb(r.bytesAnteriores)}${releido ? ' (confirmado al releer)' : ''}`);
      } catch (e) {
        if (e instanceof Salteado) {
          salteados.push({ mediaId: r.id, motivo: e.motivo as MotivoParaNoDeshacer });
          o.alAvanzar?.(`=  salteado     ${r.id}: ${e.motivo}`);
        } else {
          fallidos.push({ mediaId: r.id, motivo: 'NO_SE_PUDO_GUARDAR' });
          o.alAvanzar?.(`✗  falló        ${r.id}: NO_SE_PUDO_GUARDAR`);
        }
      }
    }
  }
  return { escribir: o.escribir, elegidas, restaurados, salteados, fallidos };
}

async function restaurarUno(prisma: PrismaClient, almacen: AlmacenDeMediosEnPostgres, r: Recodificada, o: OpcionesDeLaReversion): Promise<void> {
  await prisma.$transaction(async (tx: Tx) => {
    const [ahora] = await tx.$queryRaw<{ estado: string; tipo: string | null; sha256: string | null }[]>`
      SELECT "estado"::text AS "estado", "tipo_procesado" AS "tipo", "sha256_procesado" AS "sha256" FROM "medio" WHERE "id" = ${r.id}::uuid FOR NO KEY UPDATE`;
    if (ahora?.estado !== 'DISPONIBLE') throw new Salteado<MotivoParaNoDeshacer>('NO_DISPONIBLE');
    if (ahora.tipo !== 'image/webp' || ahora.sha256 !== r.sha256Nuevo) throw new Salteado<MotivoParaNoDeshacer>('CAMBIO_MIENTRAS_TANTO');
    await tx.reversionDeRecodificacion.create({
      data: {
        medioId: r.id,
        operador: o.corrida.operador!.trim(),
        procedencia: { ...o.corrida, accion: 'a-webp-deshacer', pedido: 'imágenes en WebP, con vuelta atrás (revisión del 2026-12-02)' } as Prisma.InputJsonValue,
        momentoDeRegistro: await momentoDeLaBase(tx),
      },
    });
    if (!(await almacen.restaurarOriginal(tx, r.id))) throw new Salteado<MotivoParaNoDeshacer>('SIN_ORIGINAL');
    await tx.medio.update({
      where: { id: r.id },
      data: { tipoProcesado: r.tipoAnterior, bytesProcesados: r.bytesAnteriores, anchoProcesado: r.anchoAnterior, altoProcesado: r.altoAnterior, sha256Procesado: r.sha256Anterior },
    });
  }, TIEMPOS_DE_LA_CONVERSION);
}

/** Releído fuera de la transacción: hay reversión y el medio volvió a lo de antes. Si no se puede leer, no. */
async function quedoRestaurado(prisma: PrismaClient, r: Recodificada): Promise<boolean> {
  try {
    const [medio, reversion] = await Promise.all([
      prisma.medio.findUnique({ where: { id: r.id }, select: { sha256Procesado: true } }),
      prisma.reversionDeRecodificacion.findUnique({ where: { medioId: r.id }, select: { medioId: true } }),
    ]);
    return medio?.sha256Procesado === r.sha256Anterior && reversion !== null;
  } catch {
    return false;
  }
}
