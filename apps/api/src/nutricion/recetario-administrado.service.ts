import { Injectable } from '@nestjs/common';
import { clasificarReceta } from './filtros-de-recetas';
import {
  CalcularRecetaRequestSchema,
  CodigoDeError,
  ConsultarRecetarioAdministradoRequestSchema,
  CrearRecetaDelRecetarioRequestSchema,
  DisponibilidadDeRecetaRequestSchema,
  FotoDeRecetaDelRecetarioRequestSchema,
  IntencionDeFotoDelRecetarioRequestSchema,
  LIMITES_DE_MEDIO,
  METODO_DE_CALCULO_NUTRICIONAL,
  QuitarFotoDeRecetaDelRecetarioRequestSchema,
  TipoDeImagenSchema,
  VersionarRecetaDelRecetarioRequestSchema,
  type AutorEnElRecetario,
  type CalculoDeRecetaResponse,
  type CambioDeDisponibilidad,
  type IngredienteDeRecetaEntrada,
  type ListaDelRecetarioAdministradoResponse,
  type Procedencia,
  type RecetaDelRecetarioAdministrada,
  type ValidationIssue,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import type { ActorAdministrativo } from '../administracion/sesion-administrativa.guard';
import { CON_MARCA, SIN_MARCA, sinMarcas } from '../http/busqueda';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { MediosService } from '../medios/medios.service';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { esToken } from '../vinculo/lectura';
import { asociarImagen, ESTADO_VIGENTE_EN_EL_RECETARIO } from './piezas-del-recetario';
import { leerRecetas, RECURSO_RECETA, versionesVigentes } from './lectura-recetas';
import { RecetasService } from './recetas.service';

type Tx = Prisma.TransactionClient;
type Cliente = Tx | PrismaService;
const CASO_DE_USO = 'UC-P10';

/** El cursor de la lista: el lugar en el orden alfabético, en base64url (como API-RCT-01). */
function leerDesde(cursor: string | undefined): number {
  if (cursor === undefined) return 0;
  const texto = /^[A-Za-z0-9_-]{1,40}$/.test(cursor) ? Buffer.from(cursor, 'base64url').toString('utf8') : '';
  const n = /^\d{1,7}$/.test(texto) ? Number(texto) : -1;
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw errores.cursorInvalido();
  return n;
}

/** API-RCT-11 declara 422 para un tipo o un tamaño no admitidos, como API-MED-01: se reconocen antes que el esquema. */
function rechazarTipoOTamanoNoAdmitido(cuerpo: unknown): void {
  if (!cuerpo || typeof cuerpo !== 'object') return;
  const { contentType, byteSize } = cuerpo as Record<string, unknown>;
  if (typeof contentType === 'string' && !TipoDeImagenSchema.safeParse(contentType).success) {
    throw errores.tipoDeArchivoNoAdmitido([{ code: 'FILE_TYPE_NOT_ALLOWED', path: 'contentType' }]);
  }
  if (typeof byteSize === 'number' && Number.isFinite(byteSize) && byteSize > LIMITES_DE_MEDIO.bytesMaximos) throw errores.tamanoDeArchivoNoAdmitido();
}

/** Un nombre como se compara: sin marcas, en minúsculas y con un espacio entre palabras (como el buscador). */
const comparable = (nombre: string): string => sinMarcas(nombre).toLowerCase().replace(/\s+/g, ' ').trim();

const noEncontrada = () => new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'RECETA_DEL_RECETARIO_NO_ENCONTRADA');

/**
 * ABM del Recetario de BE (pedido de Dirección del 2026-12-01; API-RCT-06 a 12) · Administración da de alta, modifica, da
 * de baja y vuelve a dar de alta las recetas del Recetario de BE, y les carga la foto. Con la autorización de
 * WP-ADMINISTRACION: la sesión administrativa con el segundo factor la exige el controlador; acá no se decide nada de
 * autorización con lo que manda el cliente. Sigue el patrón de las propuestas (API-RCT-04 y 05):
 * - **El cálculo y la validación** son los de una receta propia (`RecetasService.ingredientesCalculados`: cada ingrediente
 *   por identidad y versión del catálogo, recalculado con SUM_SOURCE_PER_100G_V1), más la regla del recetario: lo cargado a
 *   mano por un profesional no entra (REC-D09), como al sumar una propuesta.
 * - **Modificar** emite una versión nueva e inmutable: los planes activados (su instantánea), las opciones de los borradores
 *   (citan la versión) y las copias (son recetas propias) no cambian.
 * - **La foto** va en la receta, no en la versión: un medio de referencia que subió este administrador (API-RCT-11 y
 *   API-MED-02), asociado con una fila más de la historia de la imagen.
 * - **Dar de baja** no borra nada: una fila más en `disponibilidad_de_receta_del_recetario`. Dada de baja, no se ofrece a
 *   los profesionales (API-RCT-01 y 02), y lo que ya la usa la sigue mostrando.
 * - **DL-212:** el nombre no se repite entre las disponibles (el alta, el renombre y la vuelta, con un mismo cerrojo); la
 *   foto se puede quitar (API-RCT-13); cada versión y cada cambio de la foto dicen quién; la lista filtra también «Todas».
 * - Toda escritura va contra la versión del recurso que se vio (`expectedVersion`, 409) y con su clave de idempotencia; la
 *   receta se bloquea antes de escribir, así dos cambios a la vez se ordenan. La auditoría registra cada operación sin los
 *   textos.
 */
@Injectable()
export class RecetarioAdministradoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly medios: MediosService,
    private readonly recetas: RecetasService,
  ) {}

  // ─── API-RCT-06 ──────────────────────────────────────────────────────────────────────────────
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaDelRecetarioAdministradoResponse> {
    const pedido = validarCuerpo(ConsultarRecetarioAdministradoRequestSchema, cuerpo ?? {});
    const limite = pedido.limit ?? 20;
    const desde = leerDesde(pedido.cursor);
    const texto = pedido.q ? sinMarcas(pedido.q).toLowerCase().replace(/\s+/g, ' ').trim() : '';
    const conTexto = texto ? Prisma.sql`lower(translate(v."nombre", ${CON_MARCA}, ${SIN_MARCA})) LIKE ${`%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`}` : Prisma.sql`TRUE`;
    // DL-212: `ALL` trae las disponibles y las dadas de baja.
    const conEstado =
      pedido.availability === 'ALL' ? Prisma.sql`TRUE` : Prisma.sql`${ESTADO_VIGENTE_EN_EL_RECETARIO(Prisma.raw('r."id"'))} = ${pedido.availability === 'WITHDRAWN' ? 'DADA_DE_BAJA' : 'DISPONIBLE'}`;
    const filas = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT r."id"::text AS "id"
        FROM "receta" r
        JOIN "receta_del_recetario" rr ON rr."receta_id" = r."id"
        JOIN "version_de_receta" v ON v."receta_id" = r."id"
       WHERE NOT EXISTS (SELECT 1 FROM "version_de_receta" s WHERE s."predecesora_id" = v."id")
         AND ${conEstado}
         AND ${conTexto}
       ORDER BY lower(translate(v."nombre", ${CON_MARCA}, ${SIN_MARCA})), r."id"
       OFFSET ${desde} LIMIT ${limite + 1}`;
    const hayMas = filas.length > limite;
    const data = await this.leer(this.prisma, filas.slice(0, limite).map((f) => f.id));
    await this.auditar(this.prisma, 'API-RCT-06', 'EXITO', null, actor.identidadId, null, ctx);
    return { data, page: { limit: limite, nextCursor: hayMas ? Buffer.from(String(desde + limite), 'utf8').toString('base64url') : null, hasMore: hayMas } };
  }

  // ─── API-RCT-07 ──────────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAdministrativo, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CrearRecetaDelRecetarioRequestSchema, cuerpo);
    return this.escribir('API-RCT-07', actor, null, clave, { pedido }, ctx, async (tx, procedencia) => {
      const { guardados, calculo } = await this.ingredientesDelRecetario(tx, actor, pedido.servings, pedido.ingredients);
      // DL-212: después de lo que dice la receta, el nombre libre entre las disponibles.
      await this.nombreLibre(tx, pedido.name, null);
      const momento = await momentoDeLaBase(tx);
      const delRecetario = { ...procedencia, recetario: { alta: 'ADMINISTRACION' } };
      const receta = await tx.receta.create({ data: { profesionalId: null, momentoDeActualizacion: momento } });
      await tx.versionDeReceta.create({
        data: {
          recetaId: receta.id,
          numero: 1,
          nombre: pedido.name,
          descripcion: pedido.description || null,
          porciones: pedido.servings,
          pasos: pedido.steps as unknown as Prisma.InputJsonValue,
          ingredientes: guardados as unknown as Prisma.InputJsonValue,
          metodoDeCalculo: METODO_DE_CALCULO_NUTRICIONAL,
          resultado: calculo as unknown as Prisma.InputJsonValue,
          autorId: actor.identidadId,
          procedencia: delRecetario as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.recetaDelRecetario.create({
        data: { recetaId: receta.id, propuestaId: null, administradorId: actor.identidadId, claveDeSemilla: null, procedencia: delRecetario as unknown as Prisma.InputJsonValue, momentoDeRegistro: momento },
      });
      // DL-238: el tipo de comida que marcó Administración.
      if (pedido.mealTypes !== undefined) await clasificarReceta(tx, receta.id, pedido.mealTypes, actor.identidadId, momento);
      return { estadoHttp: 201, recetaId: receta.id, motivo: 'CREADA' };
    });
  }

  // ─── API-RCT-08 ──────────────────────────────────────────────────────────────────────────────
  versionar(actor: ActorAdministrativo, recipeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(VersionarRecetaDelRecetarioRequestSchema, cuerpo);
    return this.escribir('API-RCT-08', actor, recipeId, clave, { recipeId, pedido }, ctx, async (tx, procedencia) => {
      const r = await this.bloquear(tx, recipeId);
      if (!esToken(pedido.expectedVersion, r.version)) throw errores.conflictoDeVersion();
      const anterior = (await versionesVigentes(tx, [r.id])).get(r.id);
      if (!anterior) throw errores.interno();
      const { guardados, calculo } = await this.ingredientesDelRecetario(tx, actor, pedido.servings, pedido.ingredients);
      // DL-212: renombrar una disponible no repite el nombre de otra disponible (una dada de baja no compite: al volver, sí).
      if (comparable(pedido.name) !== comparable(anterior.nombre) && (await this.disponible(tx, r.id))) await this.nombreLibre(tx, pedido.name, r.id);
      const momento = await momentoDeLaBase(tx);
      await tx.versionDeReceta.create({
        data: {
          recetaId: r.id,
          predecesoraId: anterior.id,
          numero: anterior.numero + 1,
          nombre: pedido.name,
          descripcion: pedido.description || null,
          porciones: pedido.servings,
          pasos: pedido.steps as unknown as Prisma.InputJsonValue,
          ingredientes: guardados as unknown as Prisma.InputJsonValue,
          metodoDeCalculo: METODO_DE_CALCULO_NUTRICIONAL,
          resultado: calculo as unknown as Prisma.InputJsonValue,
          autorId: actor.identidadId,
          procedencia: procedencia as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.receta.update({ where: { id: r.id }, data: { version: r.version + 1, momentoDeActualizacion: momento } });
      if (pedido.mealTypes !== undefined) await clasificarReceta(tx, r.id, pedido.mealTypes, actor.identidadId, momento);
      return { estadoHttp: 200, recetaId: r.id, motivo: 'VERSIONADA' };
    });
  }

  // ─── API-RCT-09 ──────────────────────────────────────────────────────────────────────────────
  asociarFoto(actor: ActorAdministrativo, recipeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(FotoDeRecetaDelRecetarioRequestSchema, cuerpo);
    return this.escribir('API-RCT-09', actor, recipeId, clave, { recipeId, pedido }, ctx, async (tx, procedencia) => {
      const r = await this.bloquear(tx, recipeId);
      if (!esToken(pedido.expectedVersion, r.version)) throw errores.conflictoDeVersion();
      // Un medio que subió este administrador, disponible y de referencia. La foto de una comida no sirve: es del titular.
      const problemas = await this.medios.problemasDeReferencia(tx, actor.identidadId, [pedido.mediaId], 'RECETA_REFERENCIA', () => 'mediaId');
      if (problemas.length > 0) throw errores.referenciaDeMedioInvalida(problemas);
      const momento = await momentoDeLaBase(tx);
      await asociarImagen(tx, r.id, pedido.mediaId, actor.identidadId, procedencia);
      await tx.receta.update({ where: { id: r.id }, data: { version: r.version + 1, momentoDeActualizacion: momento } });
      return { estadoHttp: 200, recetaId: r.id, motivo: 'FOTO_ASOCIADA' };
    });
  }

  // ─── API-RCT-13 ──────────────────────────────────────────────────────────────────────────────
  /**
   * DL-212 · quitar la foto: una fila RETIRAR más en la historia de la imagen (el medio no se borra; las copias tienen la
   * suya). Sin foto vigente, 200 sin cambios y sin tocar la versión del recurso.
   */
  quitarFoto(actor: ActorAdministrativo, recipeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(QuitarFotoDeRecetaDelRecetarioRequestSchema, cuerpo);
    return this.escribir('API-RCT-13', actor, recipeId, clave, { recipeId, pedido }, ctx, async (tx, procedencia) => {
      const r = await this.bloquear(tx, recipeId);
      if (!esToken(pedido.expectedVersion, r.version)) throw errores.conflictoDeVersion();
      const ultima = await tx.asociacionDeImagenDeReceta.findFirst({ where: { recetaId: r.id }, orderBy: { numero: 'desc' }, select: { numero: true, cambio: true } });
      if (!ultima || ultima.cambio === 'RETIRAR') return { estadoHttp: 200, recetaId: r.id, motivo: 'SIN_CAMBIOS' };
      const momento = await momentoDeLaBase(tx);
      await tx.asociacionDeImagenDeReceta.create({
        data: { recetaId: r.id, numero: ultima.numero + 1, cambio: 'RETIRAR', medioId: null, autorId: actor.identidadId, procedencia: procedencia as unknown as Prisma.InputJsonValue },
      });
      await tx.receta.update({ where: { id: r.id }, data: { version: r.version + 1, momentoDeActualizacion: momento } });
      return { estadoHttp: 200, recetaId: r.id, motivo: 'FOTO_QUITADA' };
    });
  }

  // ─── API-RCT-10 ──────────────────────────────────────────────────────────────────────────────
  cambiarDisponibilidad(actor: ActorAdministrativo, recipeId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(DisponibilidadDeRecetaRequestSchema, cuerpo);
    const motivo = pedido.reason?.trim() || null;
    if (pedido.decision === 'RESTORE' && motivo) {
      return this.auditar(this.prisma, 'API-RCT-10', 'RECHAZO', 'VALIDATION_FAILED', actor.identidadId, esUuid(recipeId) ? recipeId.toLowerCase() : null, ctx).then(() => {
        throw errores.validacionFallida([{ code: 'REASON_NOT_EXPECTED', path: 'reason' }]);
      });
    }
    return this.escribir('API-RCT-10', actor, recipeId, clave, { recipeId, pedido }, ctx, async (tx, procedencia) => {
      const r = await this.bloquear(tx, recipeId);
      if (!esToken(pedido.expectedVersion, r.version)) throw errores.conflictoDeVersion();
      const ultima = await tx.disponibilidadDeRecetaDelRecetario.findFirst({ where: { recetaId: r.id }, orderBy: { numero: 'desc' }, select: { numero: true, estado: true } });
      const vigente = ultima?.estado ?? 'DISPONIBLE';
      const pedida = pedido.decision === 'WITHDRAW' ? 'DADA_DE_BAJA' : 'DISPONIBLE';
      if (vigente === pedida) {
        throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, pedida === 'DISPONIBLE' ? 'Esa receta ya está disponible.' : 'Esa receta ya está dada de baja.', undefined, 'MISMO_ESTADO');
      }
      // DL-212: volver a darla de alta no repite el nombre de otra disponible.
      if (pedida === 'DISPONIBLE') {
        const nombre = (await versionesVigentes(tx, [r.id])).get(r.id)?.nombre;
        if (nombre) await this.nombreLibre(tx, nombre, r.id);
      }
      const momento = await momentoDeLaBase(tx);
      await tx.disponibilidadDeRecetaDelRecetario.create({
        data: {
          recetaId: r.id,
          numero: (ultima?.numero ?? 0) + 1,
          estado: pedida,
          motivo: pedida === 'DADA_DE_BAJA' ? motivo : null,
          administradorId: actor.identidadId,
          procedencia: procedencia as unknown as Prisma.InputJsonValue,
          momentoDeRegistro: momento,
        },
      });
      await tx.receta.update({ where: { id: r.id }, data: { version: r.version + 1, momentoDeActualizacion: momento } });
      return { estadoHttp: 200, recetaId: r.id, motivo: pedida };
    });
  }

  // ─── API-RCT-11 ──────────────────────────────────────────────────────────────────────────────
  async intencionDeFoto(actor: ActorAdministrativo, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    rechazarTipoOTamanoNoAdmitido(cuerpo);
    const pedido = validarCuerpo(IntencionDeFotoDelRecetarioRequestSchema, cuerpo);
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, 'API-RCT-11');
    return this.idempotencia.ejecutar({ operacion: 'API-RCT-11', ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella({ pedido }) }, async (tx) => {
      const data = await this.medios.intencionDeFotoDelRecetario(tx, actor.identidadId, pedido, procedencia as unknown as Record<string, unknown>);
      await this.auditoria.registrar(
        { operacion: 'API-RCT-11', resultado: 'EXITO', motivo: null, actorId: actor.identidadId, sujetoId: null, recursoTipo: 'Medio', recursoId: data.mediaId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
        tx,
      );
      return { estadoHttp: 201, cuerpo: { data } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-RCT-12 ──────────────────────────────────────────────────────────────────────────────
  async calcular(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<CalculoDeRecetaResponse> {
    const pedido = validarCuerpo(CalcularRecetaRequestSchema, cuerpo);
    const { calculo } = await this.prisma.$transaction((tx) => this.ingredientesDelRecetario(tx, actor, pedido.servings, pedido.ingredients));
    await this.auditar(this.prisma, 'API-RCT-12', 'EXITO', null, actor.identidadId, null, ctx);
    return { data: calculo };
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  /**
   * Una escritura de Administración: la clave de idempotencia, la transacción con su procedencia, la auditoría del éxito y
   * la del rechazo (con el motivo del error), y la receta leída en la forma de lo que ve Administración.
   */
  private async escribir(
    operacion: string,
    actor: ActorAdministrativo,
    recipeId: string | null,
    clave: string | undefined,
    huella: Record<string, unknown>,
    ctx: ContextoDeSolicitud,
    efecto: (tx: Tx, procedencia: Procedencia) => Promise<{ estadoHttp: number; recetaId: string; motivo: string }>,
  ): Promise<ResultadoIdempotente> {
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const intentada = recipeId && esUuid(recipeId) ? recipeId.toLowerCase() : null;
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, operacion);
    try {
      return await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella(huella) }, async (tx) => {
        const hecho = await efecto(tx, procedencia);
        await this.auditar(tx, operacion, 'EXITO', hecho.motivo, actor.identidadId, hecho.recetaId, ctx);
        const [leida] = await this.leer(tx, [hecho.recetaId]);
        return { estadoHttp: hecho.estadoHttp, cuerpo: { data: leida! } as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, operacion, 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, intentada, ctx);
      throw e;
    }
  }

  /**
   * La receta del recetario, bloqueada: las versiones, la foto y la disponibilidad se ordenan acá. Una receta propia de un
   * profesional, o una que no existe, es el mismo 404.
   */
  private async bloquear(tx: Tx, recipeId: string): Promise<{ id: string; version: number }> {
    const [r] = esUuid(recipeId)
      ? await tx.$queryRaw<{ id: string; version: number }[]>`
          SELECT r."id"::text AS "id", r."version" FROM "receta" r
           WHERE r."id" = ${recipeId}::uuid AND r."profesional_id" IS NULL
             AND EXISTS (SELECT 1 FROM "receta_del_recetario" rr WHERE rr."receta_id" = r."id")
             FOR NO KEY UPDATE OF r`
      : [];
    if (!r) throw noEncontrada();
    return r;
  }

  /** Si la receta del recetario se ofrece hoy (la última fila de su disponibilidad). */
  private async disponible(tx: Tx, recetaId: string): Promise<boolean> {
    const ultima = await tx.disponibilidadDeRecetaDelRecetario.findFirst({ where: { recetaId }, orderBy: { numero: 'desc' }, select: { estado: true } });
    return (ultima?.estado ?? 'DISPONIBLE') === 'DISPONIBLE';
  }

  /**
   * DL-212 · que no haya otra receta del recetario **disponible** con ese nombre (sin tildes, mayúsculas ni espacios de más).
   * Toma antes el cerrojo de los nombres del recetario, el mismo para el alta (RCT-07), el renombre (RCT-08) y la vuelta
   * (RCT-10): dos de esos caminos a la vez con el mismo nombre no pasan los dos. 422 NAME_ALREADY_IN_RECIPE_BOOK.
   */
  private async nombreLibre(tx: Tx, nombre: string, salvo: string | null): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('recetario-de-be:nombres'))`;
    const [otra] = await tx.$queryRaw<{ id: string }[]>`
      SELECT r."id"::text AS "id"
        FROM "receta" r
        JOIN "receta_del_recetario" rr ON rr."receta_id" = r."id"
        JOIN "version_de_receta" v ON v."receta_id" = r."id"
       WHERE NOT EXISTS (SELECT 1 FROM "version_de_receta" s WHERE s."predecesora_id" = v."id")
         AND ${ESTADO_VIGENTE_EN_EL_RECETARIO(Prisma.raw('r."id"'))} = 'DISPONIBLE'
         AND btrim(regexp_replace(lower(translate(v."nombre", ${CON_MARCA}, ${SIN_MARCA})), '[[:space:]]+', ' ', 'g')) = ${comparable(nombre)}
         ${salvo ? Prisma.sql`AND r."id" <> ${salvo}::uuid` : Prisma.empty}
       LIMIT 1`;
    if (otra) {
      throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Ya hay una receta disponible con ese nombre en el Recetario de BE.', { issues: [{ code: 'NAME_ALREADY_IN_RECIPE_BOOK', path: 'name' }] }, 'NOMBRE_REPETIDO');
    }
  }

  /**
   * Los ingredientes y el cálculo, con la validación de una receta propia (por identidad y versión del catálogo, cada
   * referencia inválida con su ruta) y la del recetario: lo cargado a mano por un profesional no entra (REC-D09).
   */
  private async ingredientesDelRecetario(tx: Tx, actor: ActorAdministrativo, porciones: number, entrada: readonly IngredienteDeRecetaEntrada[]) {
    const resultado = await this.recetas.ingredientesCalculados(tx, actor.identidadId, porciones, entrada);
    const propios = await tx.elementoDeCatalogoNutricional.findMany({ where: { id: { in: entrada.map((i) => i.catalogItemId) }, procedencia: 'PROFESSIONAL_MANUAL' }, select: { id: true } });
    const deMano = new Set(propios.map((p) => p.id));
    const issues: ValidationIssue[] = [];
    entrada.forEach((i, n) => {
      if (deMano.has(i.catalogItemId)) issues.push({ code: 'OWN_FOOD_NOT_PROPOSABLE', path: `ingredients[${n}].catalogItemId` });
    });
    if (issues.length > 0) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Una receta del Recetario de BE no lleva alimentos cargados a mano.', { issues });
    return resultado;
  }

  /** Las recetas del recetario, en el orden de `ids`, en la forma de lo que ve Administración. */
  private async leer(cliente: Cliente, ids: readonly string[]): Promise<RecetaDelRecetarioAdministrada[]> {
    if (ids.length === 0) return [];
    const c = cliente as Tx;
    // Una consulta después de la otra: dentro de una escritura van por la conexión de la transacción.
    const filas = await c.receta.findMany({ where: { id: { in: [...ids] } } });
    const porId = new Map(filas.map((r) => [r.id, r]));
    const ordenadas = ids.flatMap((id) => (porId.has(id) ? [porId.get(id)!] : []));
    const recetas = await leerRecetas(c, ordenadas, (medioId) => this.medios.rutasParaRevisar(medioId));
    const versiones = await c.versionDeReceta.findMany({
      where: { recetaId: { in: [...ids] } },
      orderBy: { numero: 'asc' },
      select: { id: true, recetaId: true, numero: true, nombre: true, momentoDeRegistro: true, autorId: true },
    });
    const delRecetario = await c.recetaDelRecetario.findMany({ where: { recetaId: { in: [...ids] } }, select: { recetaId: true, propuestaId: true, claveDeSemilla: true } });
    const cambios = await c.disponibilidadDeRecetaDelRecetario.findMany({ where: { recetaId: { in: [...ids] } }, orderBy: { numero: 'asc' } });
    // DL-212: la historia de la foto (cada carga y cada retiro) y quién escribió cada versión.
    const fotos = await c.asociacionDeImagenDeReceta.findMany({ where: { recetaId: { in: [...ids] } }, orderBy: { numero: 'asc' }, select: { recetaId: true, cambio: true, autorId: true, momentoDeRegistro: true } });
    const personas = [...new Set([...cambios.map((x) => x.administradorId), ...versiones.flatMap((v) => (v.autorId ? [v.autorId] : [])), ...fotos.map((f) => f.autorId)])];
    const roles = personas.length ? await c.rolAdministrativo.findMany({ where: { identidadId: { in: personas } }, orderBy: { momentoDeRegistro: 'desc' }, select: { identidadId: true, nombreVisible: true } }) : [];
    const nombres = new Map<string, string>();
    for (const r of roles) if (!nombres.has(r.identidadId)) nombres.set(r.identidadId, r.nombreVisible);
    /** Quién: una cuenta administradora, con su nombre; sin persona, BE (la semilla); otra persona, un profesional (sin su nombre). */
    const autor = (id: string | null): { author: AutorEnElRecetario; authorName: string | null } =>
      id === null ? { author: 'BE', authorName: null } : nombres.has(id) ? { author: 'ADMINISTRATION', authorName: nombres.get(id)! } : { author: 'PROFESSIONAL', authorName: null };
    const origen = new Map(delRecetario.map((d) => [d.recetaId, d]));
    return recetas.map((r) => {
      const historia: CambioDeDisponibilidad[] = cambios
        .filter((x) => x.recetaId === r.recipeId)
        .map((x) => ({ availability: x.estado === 'DADA_DE_BAJA' ? 'WITHDRAWN' : 'AVAILABLE', reason: x.motivo, decidedAt: x.momentoDeRegistro.toISOString(), administratorName: nombres.get(x.administradorId) ?? null }));
      const o = origen.get(r.recipeId);
      return {
        ...r,
        versions: versiones
          .filter((v) => v.recetaId === r.recipeId)
          .map((v) => ({ recipeVersionId: v.id, versionNumber: v.numero, name: v.nombre, recordedAt: v.momentoDeRegistro.toISOString(), ...autor(v.autorId) })),
        availability: historia[historia.length - 1]?.availability ?? 'AVAILABLE',
        source: o?.claveDeSemilla ? 'SEED' : o?.propuestaId ? 'PROPOSAL' : 'ADMINISTRATION',
        seedKey: o?.claveDeSemilla ?? null,
        availabilityHistory: historia,
        imageHistory: fotos
          .filter((f) => f.recetaId === r.recipeId)
          .map((f) => ({ change: f.cambio === 'RETIRAR' ? ('REMOVED' as const) : ('ADDED' as const), recordedAt: f.momentoDeRegistro.toISOString(), ...autor(f.autorId) })),
      };
    });
  }

  private auditar(cliente: Cliente, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actorId: string, recursoId: string | null, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId: null, recursoTipo: RECURSO_RECETA, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
