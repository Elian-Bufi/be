import { Injectable } from '@nestjs/common';
import {
  CambiarEjercicioDeTodosRequestSchema,
  CodigoDeError,
  ConsultarEjerciciosDeTodosRequestSchema,
  CrearEjercicioDeTodosRequestSchema,
  diferenciaDeNombresAlternativos,
  DisponibilidadDeEjercicioDeTodosRequestSchema,
  EquipamientoSchema,
  GrupoMuscularSchema,
  ImagenDeEjercicioDeTodosRequestSchema,
  IntencionDeImagenDeEjercicioDeTodosRequestSchema,
  LIMITES_DE_MEDIO,
  ArticulacionesSchema,
  ordenarZonasDeEjercicio,
  PatronDeMovimientoSchema,
  problemasDeNombresAlternativos,
  problemasDeZonas,
  type CambioDeEjercicioDeTodos,
  type ClasificacionDeEjercicio,
  type EjercicioDeAdministracion,
  type EjercicioDeAdministracionResponse,
  type IntencionDeSubidaResponse,
  type ListaDeEjerciciosDeTodosResponse,
  type NombreAlternativoPedido,
  type ValidationIssue,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import { asignarZonas, zonasDeEjercicios, type RelacionConZona } from '../entrenamiento/catalogo-visual';
import { imagenesDeEjercicios, REVISION_TECNICA_DESDE_API } from '../entrenamiento/lectura-por-serie';
import { buscarEnCatalogo, CON_MARCA, leerBusqueda, leerCursorDeBusqueda, SIN_MARCA, sinMarcas } from '../http/busqueda';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { RutasFirmadas } from '../medios/rutas-firmadas';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { esToken } from '../vinculo/lectura';
import type { ActorAdministrativo } from './sesion-administrativa.guard';

type Tx = Prisma.TransactionClient;
type Cliente = Tx | PrismaService;

/** RF-037: el catálogo de ejercicios (UC-P15), como la carga a mano y las Plantillas de BE. */
const CASO_DE_USO = 'UC-P15';
const RECURSO = 'EjercicioDeCatalogo';

/**
 * La marca de lo que hace Administración sobre el catálogo de todos. `carga: CURADURIA_BE` es la que la base exige para
 * las zonas y la imagen de lo que no cargó un profesional (migración 20261102120000); `via: ADMINISTRACION` dice que no fue
 * el comando del operador sino la consola, con quién (su identidad y su nombre administrativo).
 */
export const VIA_ADMINISTRACION = 'ADMINISTRACION';
/**
 * DL-234: la fuente de la primera versión de un ejercicio propio del catálogo de BE, sembrado por una migración porque wger
 * no tiene uno equivalente (`scripts/catalogo-base/generar-ejercicios-ampliacion.mjs`). Es CONTROLLED_IMPORT sin
 * profesional, como lo de Administración, pero no lo cargó nadie desde la consola: su origen es «BE».
 */
export const FUENTE_PROPIA_DE_BE = 'catalogo-propio-de-be';

/** El ejercicio `e` es del catálogo de todos: cualquiera que no cargó a mano un profesional. */
const DE_TODOS = Prisma.sql`e."procedencia" <> 'PROFESSIONAL_MANUAL'`;
/** La versión `v` es la vigente (la terminal de su cadena). */
const VIGENTE = Prisma.sql`NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")`;

/** Los nombres alternativos vigentes (sin retiro) del ejercicio `e`, para el buscador. */
const NOMBRES_ALTERNATIVOS = Prisma.sql`SELECT n."nombre" FROM "nombre_alternativo_de_ejercicio" n
  WHERE n."ejercicio_id" = e."id" AND NOT EXISTS (SELECT 1 FROM "retiro_de_nombre_alternativo_de_ejercicio" r WHERE r."nombre_id" = n."id")`;

/** Un nombre como lo compara la base: sin marcas, en minúsculas y con un espacio entre palabras (como el buscador). */
const comparableEnLaBase = (nombre: Prisma.Sql): Prisma.Sql => Prisma.sql`btrim(regexp_replace(lower(translate(${nombre}, ${CON_MARCA}, ${SIN_MARCA})), '[[:space:]]+', ' ', 'g'))`;
const comparableAca = (nombre: string): string => sinMarcas(nombre).replace(/\s+/g, ' ').trim();

interface FilaBase {
  readonly ejercicioId: string;
  readonly versionId: string;
  readonly nombre: string;
  readonly disponible: boolean;
  readonly procedencia: string;
  readonly deAdministracion: boolean;
  /** DL-234: un ejercicio propio del catálogo de BE, sembrado por una migración porque wger no tiene uno equivalente. */
  readonly propioDeBe: boolean;
  readonly cambios: number;
  readonly creado: Date;
  readonly actualizado: Date;
  readonly clasificacion: { grupoMuscular: string | null; equipamiento: string[] | null; patron: string | null; articulaciones: string | null } | null;
}

interface NombreAlternativoLeido {
  readonly id: string;
  readonly ejercicioId: string;
  readonly nombre: string;
  readonly idioma: 'ES' | 'EN';
  readonly region: string | null;
  readonly origen: 'SIEMBRA_DE_BE' | 'PROVEEDOR' | 'PROFESIONAL';
}

const ORIGEN_DEL_NOMBRE = { SIEMBRA_DE_BE: 'BE', PROVEEDOR: 'PROVIDER', PROFESIONAL: 'PROFESSIONAL' } as const;

/** La clasificación vigente, como la responde el contrato: lo que la base no sabe decir, `null` (o sin equipamiento). */
function clasificacionApi(c: FilaBase['clasificacion']): ClasificacionDeEjercicio {
  const grupo = GrupoMuscularSchema.safeParse(c?.grupoMuscular);
  const patron = PatronDeMovimientoSchema.safeParse(c?.patron);
  const articulaciones = ArticulacionesSchema.safeParse(c?.articulaciones);
  return {
    muscleGroup: grupo.success ? grupo.data : null,
    equipment: (c?.equipamiento ?? []).flatMap((q) => {
      const x = EquipamientoSchema.safeParse(q);
      return x.success ? [x.data] : [];
    }),
    movementPattern: patron.success ? patron.data : null,
    joints: articulaciones.success ? articulaciones.data : null,
  };
}

const mismaClasificacion = (a: ClasificacionDeEjercicio, b: ClasificacionDeEjercicio): boolean =>
  a.muscleGroup === b.muscleGroup && a.movementPattern === b.movementPattern && a.joints === b.joints && [...new Set(a.equipment)].sort().join() === [...new Set(b.equipment)].sort().join();

const mismasZonas = (a: readonly RelacionConZona[], b: readonly RelacionConZona[]): boolean => {
  const x = ordenarZonasDeEjercicio([...a]);
  const y = ordenarZonasDeEjercicio([...b]);
  return x.length === y.length && x.every((z, i) => z.zoneId === y[i]!.zoneId && z.role === y[i]!.role);
};

/**
 * DL-207 (pedido de Dirección del 2026-12-01) · el catálogo de ejercicios de todos desde la consola de Administración
 * (API-CEJ-01 a 05), con la autorización de WP-ADMINISTRACION (la sesión administrativa con el segundo factor la exige el
 * controlador) y la lógica de la curaduría del operador (`entrenamiento/curaduria.ts`):
 * - **Qué es «de todos».** Todo lo que no cargó a mano un profesional: lo de wger (el catálogo base y lo importado, que es
 *   de todos por DL-141 D-1), lo que cargó Administración y lo de demostración. Lo de un profesional no existe acá (404).
 * - **El alta** crea un ejercicio de BE como el canon de los alimentos (API-ALI-09): CONTROLLED_IMPORT y sin profesional
 *   que lo cargue, así lo ven todos los profesionales y las personas también en producción (lo `BE_SYNTHETIC_SEED` es la
 *   demostración, que producción no ofrece: UF-09). La procedencia de cada fila dice que lo hizo Administración y quién.
 * - **Los cambios** son historia por adición: el nombre, una versión nueva; la clasificación, la siguiente; las zonas, una
 *   asignación nueva para la versión vigente; los nombres alternativos, un retiro y nombres nuevos. Lo igual no agrega nada.
 * - **La baja** es una versión RETIRADO con el mismo nombre; **volver a darlo de alta**, una DISPONIBLE. Las instantáneas de
 *   los planes activados y las sesiones registradas citan su versión y no cambian (REG-06-112).
 * - Cada escritura toma el ejercicio con `FOR NO KEY UPDATE`, va contra la versión que se vio (`expectedVersion`, «v» y la
 *   cantidad de cambios de todas sus historias: 409 VERSION_CONFLICT si cambió) y lleva su clave de idempotencia. Todo
 *   queda auditado, sin los textos.
 */
@Injectable()
export class EjerciciosDeTodosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    private readonly rutas: RutasFirmadas,
  ) {}

  // ─── API-CEJ-01 ──────────────────────────────────────────────────────────────────────────────
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaDeEjerciciosDeTodosResponse> {
    const pedido = validarCuerpo(ConsultarEjerciciosDeTodosRequestSchema, cuerpo ?? {});
    const cursor = leerCursorDeBusqueda(pedido.cursor);
    // DL-212: `ALL` trae los disponibles y los dados de baja.
    const disponibilidad = pedido.state === 'ALL' ? Prisma.empty : Prisma.sql`AND v."disponibilidad" = ${pedido.state === 'RETIRED' ? 'RETIRADO' : 'DISPONIBLE'}::"DisponibilidadDeElemento"`;
    const { filas, page } = await buscarEnCatalogo<{ ejercicioId: string; versionId: string; momentoDeRegistro: Date }>(
      this.prisma,
      {
        columnas: Prisma.sql`e."id"::text AS "ejercicioId", v."id"::text AS "versionId", v."momento_de_registro" AS "momentoDeRegistro"`,
        tablas: Prisma.sql`"version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"`,
        visibles: Prisma.sql`${VIGENTE} AND ${DE_TODOS} ${disponibilidad}`,
        nombresAlternativos: NOMBRES_ALTERNATIVOS,
      },
      leerBusqueda((pedido.q ?? '').slice(0, 80)),
      pedido.limit ?? 25,
      cursor,
    );
    const leidos = await this.leer(this.prisma, filas.map((f) => f.ejercicioId));
    await this.auditar(this.prisma, 'API-CEJ-01', 'EXITO', null, actor.identidadId, null, ctx);
    // Cada uno con la ruta firmada de su imagen (corrección del 2/12): la lista muestra la miniatura de cada fila sin pedir
    // el detalle de a uno. Es la imagen que BE curó para el catálogo de todos, no un dato de nadie.
    const data = filas.flatMap((f) => {
      const e = leidos.get(f.ejercicioId);
      return e ? [this.conRuta(e)] : [];
    });
    return { data, page };
  }

  // ─── API-CEJ-02 ──────────────────────────────────────────────────────────────────────────────
  async detalle(actor: ActorAdministrativo, exerciseId: string, ctx: ContextoDeSolicitud): Promise<EjercicioDeAdministracionResponse> {
    const id = esUuid(exerciseId) ? exerciseId.toLowerCase() : null;
    const leido = id ? (await this.leer(this.prisma, [id])).get(id) : undefined;
    if (!leido) {
      await this.auditar(this.prisma, 'API-CEJ-02', 'RECHAZO', 'EJERCICIO_NO_ENCONTRADO', actor.identidadId, null, ctx);
      throw errores.recursoNoEncontrado();
    }
    const history = await this.historia(this.prisma, leido.exerciseId);
    await this.auditar(this.prisma, 'API-CEJ-02', 'EXITO', null, actor.identidadId, leido.exerciseId, ctx);
    return { data: { ...this.conRuta(leido), history } };
  }

  // ─── API-CEJ-03 ──────────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAdministrativo, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CrearEjercicioDeTodosRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-CEJ-03');
    return this.escribir(actor, 'API-CEJ-03', clave, { pedido }, null, ctx, async (tx) => {
      // Se validan como llegaron (las rutas de los problemas son las del pedido) y se guardan en el orden de lectura.
      const zonas = ordenarZonasDeEjercicio([...(pedido.muscleZones ?? [])]);
      const alternativos = pedido.alternativeNames ?? [];
      const issues: ValidationIssue[] = [...problemasDeZonas(pedido.muscleZones ?? []), ...problemasDeNombresAlternativos(pedido.name, alternativos)];
      if (issues.length > 0) throw errores.validacionFallida(issues);
      // Las altas, los renombres y las reactivaciones se ordenan entre sí: dos con el mismo nombre a la vez no pasan las dos.
      await this.nombreLibre(tx, pedido.name, null);
      const momento = await momentoDeLaBase(tx);
      const ejercicio = await tx.ejercicioDeCatalogo.create({ data: { procedencia: 'CONTROLLED_IMPORT', creadoPorId: null, momentoDeRegistro: momento }, select: { id: true } });
      const version = await tx.versionDeEjercicio.create({
        data: { ejercicioId: ejercicio.id, nombre: pedido.name, disponibilidad: 'DISPONIBLE', procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento },
        select: { id: true },
      });
      if (pedido.classification) await this.clasificar(tx, ejercicio.id, 1, pedido.classification, procedencia, momento);
      if (zonas.length > 0) await asignarZonas(tx, { ejercicioId: ejercicio.id, versionDeEjercicioId: version.id, numero: 1, autorId: null, procedencia, zonas });
      await this.sumarNombres(tx, ejercicio.id, alternativos, procedencia, momento);
      await this.auditar(tx, 'API-CEJ-03', 'EXITO', null, actor.identidadId, ejercicio.id, ctx);
      return { estadoHttp: 201, cuerpo: { data: await this.leerUno(tx, ejercicio.id) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-CEJ-04 ──────────────────────────────────────────────────────────────────────────────
  cambiar(actor: ActorAdministrativo, exerciseId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CambiarEjercicioDeTodosRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-CEJ-04');
    return this.escribir(actor, 'API-CEJ-04', clave, { exerciseId, pedido }, exerciseId, ctx, async (tx) => {
      const vigente = await this.tomar(tx, exerciseId, pedido.expectedVersion);
      if (!vigente.available) throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'Este ejercicio está dado de baja: para cambiarlo, primero hay que volver a darlo de alta.', undefined, 'DADO_DE_BAJA');
      const nombre = pedido.name ?? vigente.name;
      const zonas = pedido.muscleZones ? ordenarZonasDeEjercicio([...pedido.muscleZones]) : null;
      const issues: ValidationIssue[] = [...(pedido.muscleZones ? problemasDeZonas(pedido.muscleZones) : []),...(pedido.alternativeNames ? problemasDeNombresAlternativos(nombre, pedido.alternativeNames) : [])];
      if (issues.length > 0) throw errores.validacionFallida(issues);
      const momento = await momentoDeLaBase(tx);
      let versionId = vigente.versionId;
      let cambio = false;
      if (pedido.name !== undefined && pedido.name !== vigente.name) {
        if (comparableAca(pedido.name) !== comparableAca(vigente.name)) await this.nombreLibre(tx, pedido.name, vigente.exerciseId);
        const nueva = await tx.versionDeEjercicio.create({
          data: { ejercicioId: vigente.exerciseId, predecesoraId: vigente.versionId, nombre: pedido.name, disponibilidad: 'DISPONIBLE', procedencia: { ...procedencia, cambio: 'NOMBRE' } as Prisma.InputJsonValue, momentoDeRegistro: momento },
          select: { id: true },
        });
        versionId = nueva.id;
        cambio = true;
      }
      if (pedido.classification && !mismaClasificacion(pedido.classification, vigente.classification)) {
        const ultima = await tx.clasificacionDeEjercicio.findFirst({ where: { ejercicioId: vigente.exerciseId }, orderBy: { numero: 'desc' }, select: { numero: true } });
        await this.clasificar(tx, vigente.exerciseId, (ultima?.numero ?? 0) + 1, pedido.classification, procedencia, momento);
        cambio = true;
      }
      if (zonas && !mismasZonas(zonas, vigente.muscleZones)) {
        const ultima = await tx.asignacionDeZonasDeEjercicio.findFirst({ where: { ejercicioId: vigente.exerciseId }, orderBy: { numero: 'desc' }, select: { numero: true } });
        await asignarZonas(tx, { ejercicioId: vigente.exerciseId, versionDeEjercicioId: versionId, numero: (ultima?.numero ?? 0) + 1, autorId: null, procedencia, zonas });
        cambio = true;
      }
      if (pedido.alternativeNames) {
        const vigentes = await this.nombresVigentes(tx, [vigente.exerciseId]);
        const { retirar, sumar } = diferenciaDeNombresAlternativos(
          vigentes.map((n) => ({ ...n, name: n.nombre, language: n.idioma })),
          pedido.alternativeNames,
        );
        for (const n of retirar) {
          await tx.retiroDeNombreAlternativoDeEjercicio.create({ data: { nombreId: n.id, motivo: 'Lo quitó Administración', profesionalId: null, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento } });
        }
        await this.sumarNombres(tx, vigente.exerciseId, sumar, procedencia, momento);
        if (retirar.length > 0 || sumar.length > 0) cambio = true;
      }
      if (cambio) await this.auditar(tx, 'API-CEJ-04', 'EXITO', null, actor.identidadId, vigente.exerciseId, ctx);
      else await this.auditar(tx, 'API-CEJ-04', 'EXITO', 'SIN_CAMBIOS', actor.identidadId, vigente.exerciseId, ctx);
      return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.exerciseId) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-CEJ-05 ──────────────────────────────────────────────────────────────────────────────
  cambiarDisponibilidad(actor: ActorAdministrativo, exerciseId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(DisponibilidadDeEjercicioDeTodosRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-CEJ-05');
    return this.escribir(actor, 'API-CEJ-05', clave, { exerciseId, pedido }, exerciseId, ctx, async (tx) => {
      const vigente = await this.tomar(tx, exerciseId, pedido.expectedVersion);
      const queda = pedido.decision === 'RETIRE' ? 'RETIRADO' : 'DISPONIBLE';
      if ((queda === 'DISPONIBLE') === vigente.available) {
        throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, queda === 'RETIRADO' ? 'Ese ejercicio ya está dado de baja.' : 'Ese ejercicio ya está disponible.', undefined, 'MISMO_ESTADO');
      }
      // DL-212 (lo pendiente de la revisión de #354): volver a darlo de alta no repite el nombre de otro disponible.
      if (queda === 'DISPONIBLE') await this.nombreLibre(tx, vigente.name, vigente.exerciseId);
      await tx.versionDeEjercicio.create({
        data: {
          ejercicioId: vigente.exerciseId,
          predecesoraId: vigente.versionId,
          nombre: vigente.name,
          disponibilidad: queda,
          procedencia: { ...procedencia, cambio: queda === 'RETIRADO' ? 'BAJA' : 'ALTA_DE_NUEVO' } as Prisma.InputJsonValue,
          momentoDeRegistro: await momentoDeLaBase(tx),
        },
      });
      await this.auditar(tx, 'API-CEJ-05', 'EXITO', queda === 'RETIRADO' ? 'DADO_DE_BAJA' : 'DADO_DE_ALTA', actor.identidadId, vigente.exerciseId, ctx);
      return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.exerciseId) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-CEJ-06 ──────────────────────────────────────────────────────────────────────────────
  /**
   * La intención de subir la imagen de un ejercicio de todos, como API-MED-01: el medio, de la cuenta administradora, con
   * finalidad REFERENCIA_DE_EJERCICIO y su autoría, y la ruta firmada para subir los bytes (API-MED-02, que los procesa
   * como cualquier subida: sin metadatos, WebP de 1600 px con su miniatura). El ejercicio tiene que ser de todos y estar
   * disponible.
   */
  intencionDeImagen(actor: ActorAdministrativo, exerciseId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(IntencionDeImagenDeEjercicioDeTodosRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-CEJ-06');
    return this.escribir(actor, 'API-CEJ-06', clave, { exerciseId, pedido }, exerciseId, ctx, async (tx) => {
      const vigente = await this.tomar(tx, exerciseId, null);
      if (!vigente.available) throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'Este ejercicio está dado de baja: para cambiarlo, primero hay que volver a darlo de alta.', undefined, 'DADO_DE_BAJA');
      const medio = await tx.medio.create({
        data: {
          propietarioId: actor.identidadId,
          finalidad: 'REFERENCIA_DE_EJERCICIO',
          procedenciaDeImagen: pedido.provenance === 'AI_GENERATED' ? 'GENERADA_POR_IA' : 'APORTADA_POR_LA_PERSONA',
          autoria: pedido.authorship,
          tipoDeclarado: pedido.contentType,
          bytesDeclarados: pedido.byteSize,
          procedencia: procedencia as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      const vence = this.rutas.vencimiento('SUBIDA');
      await this.auditar(tx, 'API-CEJ-06', 'EXITO', null, actor.identidadId, vigente.exerciseId, ctx);
      const data: IntencionDeSubidaResponse['data'] = {
        mediaId: medio.id,
        uploadPath: `/media/uploads/${this.rutas.firmar(medio.id, 'SUBIDA', vence)}`,
        method: 'PUT',
        contentType: pedido.contentType,
        maxBytes: LIMITES_DE_MEDIO.bytesMaximos,
        expiresAt: vence.toISOString(),
      };
      return { estadoHttp: 201, cuerpo: { data } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-CEJ-07 ──────────────────────────────────────────────────────────────────────────────
  /**
   * Asociar la imagen subida o retirarla, contra la versión que se vio, como la curaduría del operador (DL-162): una fila
   * nueva de la historia de la imagen, para la versión vigente del ejercicio, con la procedencia CURADURIA_BE y la cuenta
   * administradora como autora y dueña del medio (la base lo exige). La misma imagen que ya tiene, o retirar sin imagen, no
   * agrega nada. Retirar no borra el medio: lo ya registrado conserva la imagen que tenía.
   */
  cambiarImagen(actor: ActorAdministrativo, exerciseId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(ImagenDeEjercicioDeTodosRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-CEJ-07');
    return this.escribir(actor, 'API-CEJ-07', clave, { exerciseId, pedido }, exerciseId, ctx, async (tx) => {
      const vigente = await this.tomar(tx, exerciseId, pedido.expectedVersion);
      if (!vigente.available) throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'Este ejercicio está dado de baja: para cambiarlo, primero hay que volver a darlo de alta.', undefined, 'DADO_DE_BAJA');
      const asociar = pedido.mediaId !== null;
      const issues: ValidationIssue[] = asociar
        ? [
            ...(pedido.altText === undefined ? [{ code: 'ALT_TEXT_REQUIRED', path: 'altText' }] : []),
            ...(pedido.license === undefined ? [{ code: 'LICENSE_REQUIRED', path: 'license' }] : []),
            ...(pedido.technicalReview === undefined ? [{ code: 'TECHNICAL_REVIEW_REQUIRED', path: 'technicalReview' }] : []),
          ]
        : [
            ...(pedido.altText !== undefined ? [{ code: 'NOT_EXPECTED_WHEN_REMOVING', path: 'altText' }] : []),
            ...(pedido.license !== undefined ? [{ code: 'NOT_EXPECTED_WHEN_REMOVING', path: 'license' }] : []),
            ...(pedido.technicalReview !== undefined ? [{ code: 'NOT_EXPECTED_WHEN_REMOVING', path: 'technicalReview' }] : []),
          ];
      if (issues.length > 0) throw errores.validacionFallida(issues);
      const ultima = await tx.asociacionDeImagenDeEjercicio.findFirst({ where: { ejercicioId: vigente.exerciseId }, orderBy: { numero: 'desc' }, select: { numero: true } });
      const numero = (ultima?.numero ?? 0) + 1;
      if (!asociar) {
        if (vigente.image) {
          await tx.asociacionDeImagenDeEjercicio.create({
            data: { ejercicioId: vigente.exerciseId, versionDeEjercicioId: vigente.versionId, numero, cambio: 'RETIRAR', autorId: actor.identidadId, procedencia: procedencia as Prisma.InputJsonValue },
          });
          await this.auditar(tx, 'API-CEJ-07', 'EXITO', 'IMAGEN_RETIRADA', actor.identidadId, vigente.exerciseId, ctx);
        } else await this.auditar(tx, 'API-CEJ-07', 'EXITO', 'SIN_CAMBIOS', actor.identidadId, vigente.exerciseId, ctx);
        return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.exerciseId, true) } as unknown as Prisma.InputJsonValue };
      }
      const mediaId = (pedido.mediaId as string).toLowerCase();
      // Un medio de esta cuenta, disponible y de imagen de ejercicio: ni la imagen de una receta ni el medio de otro.
      const medio = esUuid(mediaId) ? await tx.medio.findUnique({ where: { id: mediaId }, select: { propietarioId: true, estado: true, finalidad: true } }) : null;
      if (!medio || medio.propietarioId !== actor.identidadId || medio.estado !== 'DISPONIBLE' || medio.finalidad !== 'REFERENCIA_DE_EJERCICIO') {
        throw errores.referenciaDeMedioInvalida([{ code: 'MEDIA_NOT_USABLE', path: 'mediaId' }]);
      }
      const igual =
        vigente.image?.mediaId === mediaId &&
        vigente.image.altText === pedido.altText &&
        vigente.image.technicalReview === pedido.technicalReview &&
        JSON.stringify(vigente.image.license) === JSON.stringify(pedido.license);
      if (!igual) {
        await tx.asociacionDeImagenDeEjercicio.create({
          data: {
            ejercicioId: vigente.exerciseId,
            versionDeEjercicioId: vigente.versionId,
            numero,
            cambio: 'ASOCIAR',
            medioId: mediaId,
            textoAlternativo: pedido.altText as string,
            licencia: pedido.license as unknown as Prisma.InputJsonValue,
            revisionTecnica: REVISION_TECNICA_DESDE_API[pedido.technicalReview!],
            autorId: actor.identidadId,
            procedencia: procedencia as Prisma.InputJsonValue,
          },
        });
      }
      await this.auditar(tx, 'API-CEJ-07', 'EXITO', igual ? 'SIN_CAMBIOS' : 'IMAGEN_ASOCIADA', actor.identidadId, vigente.exerciseId, ctx);
      return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.exerciseId, true) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  /** La procedencia de cada fila que escribe Administración: la de la solicitud, la marca de la curaduría y quién. */
  private procedencia(actor: ActorAdministrativo, ctx: ContextoDeSolicitud, operacion: string): Record<string, unknown> {
    return { ...procedenciaDe(ctx, CASO_DE_USO, operacion), carga: 'CURADURIA_BE', via: VIA_ADMINISTRACION, administradorId: actor.identidadId, administrador: actor.nombreVisible };
  }

  /** Una escritura con su clave de idempotencia, en una transacción; un rechazo queda auditado con su motivo. */
  private async escribir(
    actor: ActorAdministrativo,
    operacion: string,
    clave: string | undefined,
    huella: unknown,
    recursoId: string | null,
    ctx: ContextoDeSolicitud,
    efecto: (tx: Tx) => Promise<ResultadoIdempotente>,
  ): Promise<ResultadoIdempotente> {
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    try {
      return await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave: clave as string, huella: IdempotenciaService.huella(huella) }, efecto);
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, operacion, 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, recursoId && esUuid(recursoId) ? recursoId : null, ctx);
      throw e;
    }
  }

  /**
   * El ejercicio de todos, bloqueado (los cambios del mismo ejercicio se ordenan acá), y tal como se ve: si no es de todos o
   * no existe, 404; si su versión no es la que se vio, 409 VERSION_CONFLICT.
   */
  private async tomar(tx: Tx, exerciseId: string, esperada: string | null): Promise<EjercicioDeAdministracion> {
    const [e] = esUuid(exerciseId)
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT e."id"::text AS "id" FROM "ejercicio_de_catalogo" e
           WHERE e."id" = ${exerciseId}::uuid AND ${DE_TODOS}
           FOR NO KEY UPDATE OF e`
      : [];
    if (!e) throw new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'EJERCICIO_NO_ENCONTRADO');
    const vigente = await this.leerUno(tx, e.id);
    if (esperada !== null && !esToken(esperada, Number(vigente.version.slice(1)))) throw errores.conflictoDeVersion();
    return vigente;
  }

  /**
   * Que no haya otro ejercicio de todos disponible con ese nombre (sin tildes, mayúsculas ni espacios de más). DL-212: toma
   * antes el cerrojo de los nombres, el mismo para el alta (CEJ-03), el renombre (CEJ-04) y la reactivación (CEJ-05), hasta
   * el final de la transacción: dos de esos caminos a la vez con el mismo nombre no pasan los dos.
   */
  private async nombreLibre(tx: Tx, nombre: string, salvo: string | null): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalogo-de-ejercicios-de-todos:nombres'))`;
    const [otro] = await tx.$queryRaw<{ id: string }[]>`
      SELECT e."id"::text AS "id" FROM "version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE ${VIGENTE} AND ${DE_TODOS} AND v."disponibilidad" = 'DISPONIBLE'
         AND ${comparableEnLaBase(Prisma.sql`v."nombre"`)} = ${comparableAca(nombre)}
         ${salvo ? Prisma.sql`AND e."id" <> ${salvo}::uuid` : Prisma.empty}
       LIMIT 1`;
    if (otro) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Ya hay un ejercicio disponible con ese nombre.', { issues: [{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }] }, 'NOMBRE_REPETIDO');
  }

  private async clasificar(tx: Tx, ejercicioId: string, numero: number, c: ClasificacionDeEjercicio, procedencia: Record<string, unknown>, momento: Date): Promise<void> {
    await tx.clasificacionDeEjercicio.create({
      data: {
        ejercicioId,
        numero,
        grupoMuscular: c.muscleGroup,
        equipamiento: [...new Set(c.equipment)],
        patron: c.movementPattern,
        articulaciones: c.joints,
        procedencia: procedencia as Prisma.InputJsonValue,
        momentoDeRegistro: momento,
      },
    });
  }

  /** Nombres alternativos curados por BE (sin proveedor ni profesional: el origen SIEMBRA_DE_BE, con la procedencia de Administración). */
  private async sumarNombres(tx: Tx, ejercicioId: string, nombres: readonly NombreAlternativoPedido[], procedencia: Record<string, unknown>, momento: Date): Promise<void> {
    if (nombres.length === 0) return;
    await tx.nombreAlternativoDeEjercicio.createMany({
      data: nombres.map((n) => ({
        ejercicioId,
        nombre: n.name.trim(),
        idioma: n.language,
        region: n.region ?? null,
        origen: 'SIEMBRA_DE_BE' as const,
        procedencia: procedencia as Prisma.InputJsonValue,
        momentoDeRegistro: momento,
      })),
    });
  }

  private async nombresVigentes(cliente: Cliente, ids: readonly string[]): Promise<NombreAlternativoLeido[]> {
    if (ids.length === 0) return [];
    return cliente.$queryRaw<NombreAlternativoLeido[]>`
      SELECT n."id"::text AS "id", n."ejercicio_id"::text AS "ejercicioId", n."nombre", n."idioma"::text AS "idioma", n."region", n."origen"::text AS "origen"
        FROM "nombre_alternativo_de_ejercicio" n
       WHERE n."ejercicio_id" = ANY(${[...ids]}::uuid[])
         AND NOT EXISTS (SELECT 1 FROM "retiro_de_nombre_alternativo_de_ejercicio" r WHERE r."nombre_id" = n."id")
       ORDER BY n."momento_de_registro", n."nombre"`;
  }

  /**
   * DL-212 · la historia de un ejercicio, leída de sus historias por adición, del cambio más nuevo al más viejo: las versiones
   * (el alta, el nombre, la baja y la vuelta), la clasificación, las zonas, la imagen y los nombres alternativos. Quién: el
   * administrador que dice la procedencia (`via: ADMINISTRACION`), un profesional (un nombre que sumó él) o BE (la siembra,
   * wger y la curaduría del operador).
   */
  private async historia(cliente: Cliente, ejercicioId: string): Promise<CambioDeEjercicioDeTodos[]> {
    type Fila = { tipo: string; detalle: string | null; administrador: string | null; via: string | null; profesional: boolean; momento: Date; orden: number };
    const filas = await cliente.$queryRaw<Fila[]>`
      SELECT * FROM (
        SELECT CASE WHEN v."predecesora_id" IS NULL THEN 'CREATED'
                    WHEN v."disponibilidad" <> p."disponibilidad" THEN (CASE WHEN v."disponibilidad" = 'RETIRADO' THEN 'RETIRED' ELSE 'REINSTATED' END)
                    WHEN v."nombre" <> p."nombre" THEN 'RENAMED' ELSE NULL END AS "tipo",
               CASE WHEN v."predecesora_id" IS NULL OR v."nombre" <> p."nombre" THEN v."nombre" ELSE NULL END AS "detalle",
               v."procedencia" ->> 'administrador' AS "administrador", v."procedencia" ->> 'via' AS "via", FALSE AS "profesional",
               v."momento_de_registro" AS "momento", 0 AS "orden"
          FROM "version_de_ejercicio" v LEFT JOIN "version_de_ejercicio" p ON p."id" = v."predecesora_id"
         WHERE v."ejercicio_id" = ${ejercicioId}::uuid
        UNION ALL
        SELECT 'CLASSIFIED', NULL, c."procedencia" ->> 'administrador', c."procedencia" ->> 'via', FALSE, c."momento_de_registro", 1
          FROM "clasificacion_de_ejercicio" c WHERE c."ejercicio_id" = ${ejercicioId}::uuid
        UNION ALL
        SELECT 'ZONES', NULL, z."procedencia" ->> 'administrador', z."procedencia" ->> 'via', FALSE, z."momento_de_registro", 2
          FROM "asignacion_de_zonas_de_ejercicio" z WHERE z."ejercicio_id" = ${ejercicioId}::uuid
        UNION ALL
        SELECT CASE WHEN i."cambio" = 'RETIRAR' THEN 'IMAGE_REMOVED' ELSE 'IMAGE_ADDED' END, NULL, i."procedencia" ->> 'administrador', i."procedencia" ->> 'via', FALSE, i."momento_de_registro", 3
          FROM "asociacion_de_imagen_de_ejercicio" i WHERE i."ejercicio_id" = ${ejercicioId}::uuid
        UNION ALL
        SELECT 'ALTERNATIVE_NAME_ADDED', n."nombre", n."procedencia" ->> 'administrador', n."procedencia" ->> 'via', n."origen" = 'PROFESIONAL', n."momento_de_registro", 4
          FROM "nombre_alternativo_de_ejercicio" n WHERE n."ejercicio_id" = ${ejercicioId}::uuid
        UNION ALL
        SELECT 'ALTERNATIVE_NAME_REMOVED', n."nombre", r."procedencia" ->> 'administrador', r."procedencia" ->> 'via', r."profesional_id" IS NOT NULL, r."momento_de_registro", 5
          FROM "retiro_de_nombre_alternativo_de_ejercicio" r JOIN "nombre_alternativo_de_ejercicio" n ON n."id" = r."nombre_id" WHERE n."ejercicio_id" = ${ejercicioId}::uuid
      ) h
      WHERE h."tipo" IS NOT NULL
      ORDER BY h."momento" DESC, h."orden" DESC
      LIMIT 100`;
    return filas.map((f) => {
      const deAdministracion = f.via === VIA_ADMINISTRACION;
      return {
        change: f.tipo as CambioDeEjercicioDeTodos['change'],
        detail: f.detalle,
        actor: deAdministracion ? 'ADMINISTRATION' : f.profesional ? 'PROFESSIONAL' : 'BE',
        administratorName: deAdministracion ? f.administrador : null,
        recordedAt: f.momento.toISOString(),
      };
    });
  }

  /** Uno, con la ruta firmada para ver su imagen si conRuta (API-CEJ-02 y 07). */
  private async leerUno(tx: Cliente, ejercicioId: string, conRuta = false): Promise<EjercicioDeAdministracion> {
    const leido = (await this.leer(tx, [ejercicioId])).get(ejercicioId);
    if (!leido) throw errores.interno();
    return conRuta ? this.conRuta(leido) : leido;
  }

  /** La ruta firmada de lectura de la imagen vigente (API-MED-04), de vida corta: la consola la muestra en la lista y al editar. */
  private conRuta(e: EjercicioDeAdministracion): EjercicioDeAdministracion {
    return { ...e, imagePath: e.image ? `/media/content/${this.rutas.firmar(e.image.mediaId, 'LECTURA', this.rutas.vencimiento('LECTURA'))}` : null };
  }

  /** Los ejercicios de todos pedidos, como los ve Administración, por identidad. Lo que no es de todos no vuelve. */
  private async leer(cliente: Cliente, ejercicioIds: readonly string[]): Promise<Map<string, EjercicioDeAdministracion>> {
    const ids = [...new Set(ejercicioIds)].filter(esUuid).map((id) => id.toLowerCase());
    if (ids.length === 0) return new Map();
    const filas = await cliente.$queryRaw<FilaBase[]>`
      SELECT e."id"::text AS "ejercicioId", v."id"::text AS "versionId", v."nombre", (v."disponibilidad" = 'DISPONIBLE') AS "disponible",
             e."procedencia"::text AS "procedencia", e."momento_de_registro" AS "creado",
             COALESCE((SELECT r."procedencia" ->> 'via' FROM "version_de_ejercicio" r WHERE r."ejercicio_id" = e."id" AND r."predecesora_id" IS NULL) = ${VIA_ADMINISTRACION}, FALSE) AS "deAdministracion",
             COALESCE((SELECT r."procedencia" ->> 'fuente' FROM "version_de_ejercicio" r WHERE r."ejercicio_id" = e."id" AND r."predecesora_id" IS NULL) = ${FUENTE_PROPIA_DE_BE}, FALSE) AS "propioDeBe",
             ((SELECT count(*) FROM "version_de_ejercicio" x WHERE x."ejercicio_id" = e."id")
              + (SELECT count(*) FROM "clasificacion_de_ejercicio" x WHERE x."ejercicio_id" = e."id")
              + (SELECT count(*) FROM "asignacion_de_zonas_de_ejercicio" x WHERE x."ejercicio_id" = e."id")
              + (SELECT count(*) FROM "asociacion_de_imagen_de_ejercicio" x WHERE x."ejercicio_id" = e."id")
              + (SELECT count(*) FROM "nombre_alternativo_de_ejercicio" x WHERE x."ejercicio_id" = e."id")
              + (SELECT count(*) FROM "retiro_de_nombre_alternativo_de_ejercicio" x JOIN "nombre_alternativo_de_ejercicio" n ON n."id" = x."nombre_id" WHERE n."ejercicio_id" = e."id"))::int AS "cambios",
             GREATEST(v."momento_de_registro",
                      (SELECT max(x."momento_de_registro") FROM "clasificacion_de_ejercicio" x WHERE x."ejercicio_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "asignacion_de_zonas_de_ejercicio" x WHERE x."ejercicio_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "asociacion_de_imagen_de_ejercicio" x WHERE x."ejercicio_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "nombre_alternativo_de_ejercicio" x WHERE x."ejercicio_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "retiro_de_nombre_alternativo_de_ejercicio" x JOIN "nombre_alternativo_de_ejercicio" n ON n."id" = x."nombre_id" WHERE n."ejercicio_id" = e."id")) AS "actualizado",
             (SELECT jsonb_build_object('grupoMuscular', c."grupo_muscular", 'equipamiento', COALESCE(to_jsonb(c."equipamiento"), '[]'::jsonb), 'patron', c."patron", 'articulaciones', c."articulaciones")
                FROM "clasificacion_de_ejercicio" c WHERE c."ejercicio_id" = e."id" ORDER BY c."numero" DESC LIMIT 1) AS "clasificacion"
        FROM "version_de_ejercicio" v
        JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE e."id" = ANY(${ids}::uuid[]) AND ${VIGENTE} AND ${DE_TODOS}`;
    if (filas.length === 0) return new Map();
    const deTodos = filas.map((f) => f.ejercicioId);
    const lector = cliente as Tx;
    // En serie: dentro de una transacción, las consultas van por la misma conexión.
    const zonas = await zonasDeEjercicios(lector, deTodos);
    const imagenes = await imagenesDeEjercicios(lector, deTodos, null);
    const nombres = await this.nombresVigentes(cliente, deTodos);
    return new Map(
      filas.map((f) => [
        f.ejercicioId,
        {
          exerciseId: f.ejercicioId,
          versionId: f.versionId,
          version: `v${f.cambios}`,
          name: f.nombre,
          available: f.disponible,
          origin: f.procedencia === 'BE_SYNTHETIC_SEED' ? 'DEMO' : f.deAdministracion ? 'ADMINISTRATION' : f.propioDeBe ? 'BE' : 'WGER',
          alternativeNames: nombres
            .filter((n) => n.ejercicioId === f.ejercicioId)
            .map((n) => ({ nameId: n.id, name: n.nombre, language: n.idioma, region: n.region, origin: ORIGEN_DEL_NOMBRE[n.origen] })),
          classification: clasificacionApi(f.clasificacion),
          muscleZones: zonas.get(f.ejercicioId)?.zonas ?? [],
          image: imagenes.get(f.ejercicioId)?.imagen ?? null,
          createdAt: f.creado.toISOString(),
          updatedAt: f.actualizado.toISOString(),
        } satisfies EjercicioDeAdministracion,
      ]),
    );
  }

  private auditar(cliente: Cliente, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actorId: string, recursoId: string | null, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId: null, recursoTipo: RECURSO, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
