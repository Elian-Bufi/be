import { Inject, Injectable } from '@nestjs/common';
import {
  ArticulacionesSchema,
  CrearEjercicioRequestSchema,
  EquipamientoSchema,
  GrupoMuscularSchema,
  PatronDeMovimientoSchema,
  type ClasificacionDeEjercicio,
  esZonaMuscular,
  ordenarZonasDeEjercicio,
  problemasDeZonas,
  type EjercicioDeCatalogo,
  type EjercicioEncontrado,
  type FichasVisualesRequest,
  type FichaVisualDeEjercicio,
  type ValidationIssue,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import { PdpService } from '../autorizacion/pdp.service';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import type { ContextoDeSolicitud } from '../http/contexto';
import { buscarEnCatalogo, CORRESPONDENCIA, leerBusqueda, leerCursorDeBusqueda, origenEnElBuscador, type ConNombreAlternativo, type ConOrigenEnLaBase } from '../http/busqueda';
import { errores } from '../http/errores';
import { leerConsultaDeLista } from '../http/paginacion';
import { EJERCICIO_DE_UN_ITEM_EXTERNO } from '../integraciones/item-externo';
import { ofreceDemostracion, sinLoDeDemostracion } from '../plataforma/catalogo-de-demostracion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { asignarZonas, fichasVisuales, visualDeEjercicios } from './catalogo-visual';
import { EjecutorDeEntrenamiento } from './ejecutor';
import { registrarEventoDeEntrenamiento } from './eventos';
import { ejercicioApi, type FilaDeEjercicio } from './lectura-entrenamiento';
import { esProfesionalDeEntrenamiento } from './profesional-de-entrenamiento';

type Cliente = Prisma.TransactionClient | PrismaService;

/** Quién mira el catálogo, y por eso qué ejercicios cargados a mano alcanza a ver. */
export type Ambito = 'PROFESIONAL' | 'ASESORADO';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Los ejercicios `e` que ve quien tiene estos creadores visibles: lo de BE, sin profesional que lo cargue (lo sembrado, el
 * catálogo base de wger y, desde DL-207, lo que da de alta Administración), lo importado de wger, que es de todos (DL-141
 * D-1), y lo cargado a mano por ellos. La consulta tiene que llamar `e` al ejercicio. Es la misma regla que la de los
 * alimentos (`alimentoVisible`): sin creador, es de todos.
 * UF-09 (DL-169): fuera de `test` y de desarrollo, sin lo sembrado como demostración (`ofrece` en falso).
 */
export function ejercicioVisible(creadores: readonly string[], ofrece: boolean): Prisma.Sql {
  return Prisma.sql`((e."creado_por_id" IS NULL AND e."procedencia" <> 'PROFESSIONAL_MANUAL') OR ${EJERCICIO_DE_UN_ITEM_EXTERNO} OR e."creado_por_id" = ANY(${[...creadores]}::uuid[])) AND ${sinLoDeDemostracion(ofrece)}`;
}

/** DL-141 D-2: los nombres alternativos vigentes (sin retiro) del ejercicio `e`, para el buscador. */
const NOMBRES_ALTERNATIVOS = Prisma.sql`SELECT n."nombre" FROM "nombre_alternativo_de_ejercicio" n
  WHERE n."ejercicio_id" = e."id" AND NOT EXISTS (SELECT 1 FROM "retiro_de_nombre_alternativo_de_ejercicio" r WHERE r."nombre_id" = n."id")`;

/** Las columnas de una fila de ejercicio (`FilaDeEjercicio`), con la versión `v` y el ejercicio `e`. */
const COLUMNAS = Prisma.sql`e."id"::text AS "ejercicioId", v."id"::text AS "versionId", v."nombre", (v."disponibilidad" = 'DISPONIBLE') AS "disponible",
       e."procedencia"::text AS "procedencia", e."creado_por_id"::text AS "creadoPorId", v."momento_de_registro" AS "momentoDeRegistro",
       v."procedencia" -> 'fuenteExterna' AS "fuenteExterna"`;

/**
 * Las del buscador suman la correspondencia con la fuente, para el origen de la fila (DL-141 D-6), y (DL-197) la
 * clasificación de la versión, que solo se responde si se pidió (`withClassification`).
 */
const COLUMNAS_DEL_BUSCADOR = Prisma.sql`${COLUMNAS}, ${CORRESPONDENCIA},
       (SELECT jsonb_build_object('grupoMuscular', c."grupo_muscular", 'equipamiento', COALESCE(to_jsonb(c."equipamiento"), '[]'::jsonb), 'patron', c."patron", 'articulaciones', c."articulaciones")
          FROM "clasificacion_de_ejercicio" c WHERE c."ejercicio_id" = e."id" ORDER BY c."numero" DESC LIMIT 1) AS "clasificacion"`;

/** DL-197: las columnas de la clasificación, como las lee el buscador. */
interface ConClasificacion {
  readonly grupoMuscular: string | null;
  readonly equipamiento: readonly string[] | null;
  readonly patron: string | null;
  readonly articulaciones: string | null;
}

/** DL-197 (ET1-D12): la clasificación de la fila en el contrato; lo que la base no sabe decir, `null` (o sin equipamiento). */
function clasificacionApi(c: ConClasificacion | null): ClasificacionDeEjercicio {
  const f: ConClasificacion = c ?? { grupoMuscular: null, equipamiento: [], patron: null, articulaciones: null };
  const grupo = GrupoMuscularSchema.safeParse(f.grupoMuscular);
  const patron = PatronDeMovimientoSchema.safeParse(f.patron);
  const articulaciones = ArticulacionesSchema.safeParse(f.articulaciones);
  return {
    muscleGroup: grupo.success ? grupo.data : null,
    equipment: (f.equipamiento ?? []).flatMap((e) => {
      const x = EquipamientoSchema.safeParse(e);
      return x.success ? [x.data] : [];
    }),
    movementPattern: patron.success ? patron.data : null,
    joints: articulaciones.success ? articulaciones.data : null,
  };
}

/**
 * Catálogo propio de ejercicios (RF-037; API-TRN-13 y API-INT-TRN-01).
 * - Ejercicio con identificador estable y versiones inmutables; la prescripción cita una **versión** (09v10:323,
 *   336), y la instantánea congela su nombre al activar: un cambio de catálogo no la reescribe (REG-06-112).
 * - Ámbitos, como en nutrición (REG-06-135): lo sembrado es global; lo que carga un profesional es suyo. Lo importado
 *   de wger es de todos, uno por ejercicio de wger, con su fuente (DL-141 D-1).
 * - **El asesorado también lo consulta**, a diferencia del nutricional: para sustituir un ejercicio tiene que poder
 *   buscar el que realmente hizo (B10-06:762-768). Ve lo sembrado, lo importado (como lo sembrado: es del catálogo de
 *   todos, con una fuente pública, y no dice quién lo importó) y lo que cargaron los profesionales de sus planes
 *   **activados** con los que el acceso sigue vigente: un borrador no le existe (09v10:683) y, revocado el
 *   consentimiento, lo de ese profesional deja de verse (08:979).
 * - El catálogo **no calcula**: sin porcentaje de músculo trabajado ni volumen (09v10:854).
 * - UF-09 (DL-169): en producción no ofrece ni acepta lo sembrado como demostración, tampoco al asesorado; en `test`, sí.
 */
/**
 * DL-196 parte B (EE-D41): el ejercicio trabaja la zona, como principal o secundaria, en su asignación vigente (la de número
 * más alto, como `zonasDeEjercicios`).
 */
function conLaZona(zona: string): Prisma.Sql {
  return Prisma.sql`AND EXISTS (
    SELECT 1 FROM "asignacion_de_zonas_de_ejercicio" a
      JOIN "zona_de_ejercicio" z ON z."asignacion_id" = a."id"
     WHERE a."ejercicio_id" = e."id" AND z."zona_id" = ${zona}
       AND a."numero" = (SELECT MAX(a2."numero") FROM "asignacion_de_zonas_de_ejercicio" a2 WHERE a2."ejercicio_id" = e."id"))`;
}

@Injectable()
export class CatalogoDeEjerciciosService {
  /** UF-09: si este ambiente ofrece el catálogo de demostración (solo `test` y desarrollo). */
  private readonly ofrece: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ejecutor: EjecutorDeEntrenamiento,
    private readonly pdp: PdpService,
    @Inject(ENTORNO) entorno: Entorno,
  ) {
    this.ofrece = ofreceDemostracion(entorno);
  }

  /** Lo que ven estos creadores, con la regla del ambiente (UF-09). Lo usan también los habituales de entrenamiento. */
  visibles(creadores: readonly string[]): Prisma.Sql {
    return ejercicioVisible(creadores, this.ofrece);
  }

  // ─── API-TRN-13 y su búsqueda ──────────────────────────────────────────────────────────────
  /**
   * El buscador tolera tildes, mayúsculas, el orden de las palabras, los plurales y los errores de tipeo
   * (`http/busqueda.ts`; DL-139), y busca también en los nombres alternativos (DL-141), también para el asesorado que
   * busca qué hizo en lugar de lo prescripto. Sin texto, el catálogo entero, lo más nuevo primero. Responde con la forma
   * de siempre: la APK instalada la lee con un esquema congelado.
   */
  async listar(actor: ActorAutenticado, query: Record<string, unknown>): Promise<{ data: EjercicioDeCatalogo[]; page: unknown }> {
    const { filas, page } = await this.buscarFilas(actor, query);
    const visual = await visualDeEjercicios(this.lector(), filas.map((f) => f.ejercicioId));
    return { data: filas.map((f) => ejercicioApi(f, visual(f.ejercicioId))), page };
  }

  /**
   * API-TRN-13-BUSQUEDA: las mismas filas, y cada una con el nombre alternativo que coincidió (DL-141 D-2) y su origen:
   * quién lo cargó y si su correspondencia con la fuente es aproximada (D-6). La lee el website y, desde DL-151, la
   * sustitución de la APK: cuando se publique una APK con esa lectura, su forma queda congelada (DL-152) y un campo nuevo
   * va en otra operación.
   */
  async buscar(actor: ActorAutenticado, query: Record<string, unknown>, zona: string | null = null, conClasificacion = false): Promise<{ data: EjercicioEncontrado[]; page: unknown }> {
    // DL-196 parte B (EE-D41): el filtro por zona de la silueta; una zona que no es de las 17 es un 422.
    if (zona !== null && !esZonaMuscular(zona)) throw errores.validacionFallida([{ code: 'INVALID_FILTER', path: 'zoneId' }]);
    const { filas, page } = await this.buscarFilas(actor, query, zona);
    const visual = await visualDeEjercicios(this.lector(), filas.map((f) => f.ejercicioId));
    return {
      data: filas.map((f) => ({
        ...ejercicioApi(f, visual(f.ejercicioId)),
        matchedAlternativeName: f.nombreAlternativo,
        origin: origenEnElBuscador(f, actor.identidadId),
        // DL-197 (ET1-D12): solo si se pidió: la APK 0.32 busca con esta operación y su esquema estricto no la conoce.
        ...(conClasificacion ? { classification: clasificacionApi((f as unknown as { clasificacion: ConClasificacion | null }).clasificacion) } : {}),
        // DL-199 (ET3-27): quién lo cargó, con la clasificación (la lectura del website): el «Catálogo de BE» es lo de nadie.
        ...(conClasificacion ? { loadedByProfessional: f.creadoPorId !== null } : {}),
      })),
      page,
    };
  }

  // ─── API-EJE-05 ────────────────────────────────────────────────────────────────────────────
  /**
   * La ficha visual (zonas e imagen vigentes) de los ejercicios pedidos que el actor ve en el catálogo, en el orden pedido
   * y sin repetir. Lo que no ve no existe para él: no se responde, igual que lo inexistente. Es la lectura del website.
   */
  async fichas(actor: ActorAutenticado, pedido: FichasVisualesRequest): Promise<{ data: FichaVisualDeEjercicio[] }> {
    const creadores = await this.creadoresVisibles(this.prisma, actor.identidadId, 'CUALQUIERA');
    const ids = [...new Set(pedido.exerciseIds.filter((id) => UUID.test(id)).map((id) => id.toLowerCase()))];
    if (ids.length === 0) return { data: [] };
    const filas = await this.prisma.$queryRaw<FilaDeEjercicio[]>`
      SELECT ${COLUMNAS}
        FROM "version_de_ejercicio" v
        JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE e."id" = ANY(${ids}::uuid[])
         AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")
         AND ${this.visibles(creadores)}`;
    const porId = new Map(filas.map((f) => [f.ejercicioId, f]));
    return { data: await fichasVisuales(this.lector(), ids.flatMap((id) => porId.get(id) ?? [])) };
  }

  private async buscarFilas(actor: ActorAutenticado, query: Record<string, unknown>, zona: string | null = null): Promise<{ filas: readonly (FilaDeEjercicio & ConOrigenEnLaBase & ConNombreAlternativo)[]; page: unknown }> {
    const { q: crudo, cursor: cursorEscrito, ...resto } = query;
    if (crudo !== undefined && typeof crudo !== 'string') throw errores.solicitudInvalida([{ code: 'INVALID_FILTER', path: 'q' }]);
    const consulta = leerConsultaDeLista(resto, {});
    const cursor = leerCursorDeBusqueda(cursorEscrito);
    const q = (crudo ?? '').trim().slice(0, 80);
    const creadores = await this.creadoresVisibles(this.prisma, actor.identidadId, 'CUALQUIERA');
    return buscarEnCatalogo<FilaDeEjercicio & ConOrigenEnLaBase>(
      this.prisma,
      {
        columnas: COLUMNAS_DEL_BUSCADOR,
        tablas: Prisma.sql`"version_de_ejercicio" v JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"`,
        visibles: Prisma.sql`NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")
           AND v."disponibilidad" = 'DISPONIBLE'
           AND ${this.visibles(creadores)}
           ${zona === null ? Prisma.empty : conLaZona(zona)}`,
        nombresAlternativos: NOMBRES_ALTERNATIVOS,
      },
      leerBusqueda(q),
      consulta.limit,
      cursor,
    );
  }

  // ─── API-INT-TRN-01 ────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-INT-TRN-01',
      casoDeUso: 'UC-P15',
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: CrearEjercicioRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        if (!(await this.esProfesionalDeEntrenamiento(tx, actor.identidadId))) throw errores.accionNoPermitida();
        // DL-081: cada zona es una de las 17, sin repetirse; cero zonas es legítimo (REG-06-139). El material didáctico
        // se asocia después, con su medio (API-EJE-02): acá cualquier referencia es a algo que no existe.
        const issues: ValidationIssue[] = [
          ...problemasDeZonas(pedido.muscleZones),
          ...pedido.didacticResources.map((_, i) => ({ code: 'DIDACTIC_RESOURCE_UNKNOWN', path: `didacticResources[${i}].resourceVersionId` })),
        ];
        if (issues.length > 0) throw errores.validacionFallida(issues);
        const ejercicio = await tx.ejercicioDeCatalogo.create({ data: { procedencia: 'PROFESSIONAL_MANUAL', creadoPorId: actor.identidadId } });
        const version = await tx.versionDeEjercicio.create({
          data: {
            ejercicioId: ejercicio.id,
            nombre: pedido.name,
            disponibilidad: 'DISPONIBLE',
            procedencia: { ...procedencia, carga: 'MANUAL' } as unknown as Prisma.InputJsonValue,
          },
        });
        // DL-197 (ET1-D14): la clasificación de un propio, si se eligió: su primera clasificación.
        if (pedido.classification) {
          await tx.clasificacionDeEjercicio.create({
            data: {
              ejercicioId: ejercicio.id,
              numero: 1,
              grupoMuscular: pedido.classification.muscleGroup,
              equipamiento: [...new Set(pedido.classification.equipment)],
              patron: pedido.classification.movementPattern,
              articulaciones: pedido.classification.joints,
              procedencia: procedencia as unknown as Prisma.InputJsonValue,
            },
          });
        }
        // Las zonas declaradas al cargarlo son su primera asignación, para esta versión (REG-06-139).
        if (pedido.muscleZones.length > 0) {
          await asignarZonas(tx, { ejercicioId: ejercicio.id, versionDeEjercicioId: version.id, numero: 1, autorId: actor.identidadId, procedencia, zonas: pedido.muscleZones });
        }
        await registrarEventoDeEntrenamiento(tx, {
          tipo: 'EjercicioDeCatalogoCreado',
          profesionalId: actor.identidadId,
          asesoradoId: null,
          recurso: { tipo: 'EjercicioDeCatalogo', id: ejercicio.id },
          estadoPrevio: null,
          estadoPosterior: null,
          actorId: actor.identidadId,
          procedencia,
          momento: await momentoDeLaBase(tx),
        });
        const item = ejercicioApi(
          {
            ejercicioId: ejercicio.id,
            versionId: version.id,
            nombre: version.nombre,
            disponible: true,
            procedencia: 'PROFESSIONAL_MANUAL',
            creadoPorId: actor.identidadId,
            momentoDeRegistro: version.momentoDeRegistro,
            fuenteExterna: null,
          },
          { muscleZones: ordenarZonasDeEjercicio(pedido.muscleZones), didacticResources: [] },
        );
        return { estadoHttp: 201, cuerpo: { data: item }, sujetoId: null, recurso: { tipo: 'EjercicioDeCatalogo', id: ejercicio.id } };
      },
    });
  }

  /**
   * Las versiones de ejercicio que un actor puede citar, por identificador de versión: para prescribir (el
   * profesional: lo sembrado, lo importado y lo propio) o para declarar lo que realmente hizo (el asesorado: lo sembrado,
   * lo importado y lo de sus profesionales). Una versión fuera de su ámbito no existe para él.
   * - Al registrar o corregir una ejecución, el asesorado cita lo sembrado, lo importado y lo del profesional **de ese
   *   plan**: el catálogo manual de otro profesional no entra en un registro que después lee un tercero. Lo importado sí:
   *   es de todos (DL-141 D-1), así que quien lea el registro también lo ve.
   */
  async citables(cliente: Cliente, actorId: string, ambito: Ambito, versionIds: readonly string[], profesionalDelPlan?: string): Promise<Map<string, FilaDeEjercicio>> {
    const validos = [...new Set(versionIds)].filter((id) => UUID.test(id)).map((id) => id.toLowerCase());
    if (validos.length === 0) return new Map();
    const creadores = ambito === 'ASESORADO' && profesionalDelPlan ? [profesionalDelPlan] : await this.creadoresVisibles(cliente, actorId, ambito);
    const filas = await cliente.$queryRaw<FilaDeEjercicio[]>`
      SELECT ${COLUMNAS}
        FROM "version_de_ejercicio" v
        JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE v."id" = ANY(${validos}::uuid[])
         AND ${this.visibles(creadores)}`;
    return new Map(filas.map((f) => [f.versionId, f]));
  }

  /**
   * PG-16 (DL-173): el ejercicio del catálogo (no una versión) que un profesional puede citar en una nota propia: el que
   * ve en el buscador. Devuelve su identificador, o `null` si no existe o no lo ve. Sin el perfil de Entrenamiento ve solo
   * lo de todos (lo sembrado y lo importado), y no se responde 403: la nota lo dice con su propio motivo.
   */
  async ejercicioCitable(cliente: Cliente, actorId: string, ejercicioId: string): Promise<string | null> {
    if (!UUID.test(ejercicioId)) return null;
    const creadores = (await this.esProfesionalDeEntrenamiento(cliente, actorId)) ? [actorId] : [];
    const [fila] = await cliente.$queryRaw<{ id: string }[]>`
      SELECT e."id"::text AS "id" FROM "ejercicio_de_catalogo" e
       WHERE e."id" = ${ejercicioId.toLowerCase()}::uuid
         AND ${this.visibles(creadores)}`;
    return fila?.id ?? null;
  }

  /**
   * DL-141 D-1: el ejercicio de un ítem externo de wger, en su versión vigente y tal como lo ve cualquier profesional (es
   * de todos). Lo usa la importación para ofrecer el que ya está y para apuntar la resolución a él.
   */
  async vigenteDelEjercicio(cliente: Cliente, ejercicioId: string): Promise<EjercicioDeCatalogo | null> {
    const [fila] = await cliente.$queryRaw<FilaDeEjercicio[]>`
      SELECT ${COLUMNAS}
        FROM "version_de_ejercicio" v
        JOIN "ejercicio_de_catalogo" e ON e."id" = v."ejercicio_id"
       WHERE e."id" = ${ejercicioId}::uuid
         AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")`;
    if (!fila) return null;
    const visual = await visualDeEjercicios(cliente as Prisma.TransactionClient, [fila.ejercicioId]);
    return ejercicioApi(fila, visual(fila.ejercicioId));
  }

  /**
   * Solo un profesional con Entrenamiento verificado y habilitado carga ejercicios (RF-037). El criterio vive en
   * `profesional-de-entrenamiento.ts`: la intención de subida de una imagen de ejercicio (DL-123) usa el mismo.
   */
  esProfesionalDeEntrenamiento(cliente: Cliente, identidadId: string): Promise<boolean> {
    return esProfesionalDeEntrenamiento(cliente, identidadId);
  }

  /** El cliente de la base fuera de una transacción, para las lecturas de lo visual (zonas e imagen), que piden uno. */
  private lector(): Prisma.TransactionClient {
    return this.prisma as unknown as Prisma.TransactionClient;
  }

  /**
   * De quién son los ejercicios cargados a mano que este actor puede ver. Si no es profesional de entrenamiento ni
   * tiene un plan de entrenamiento, el catálogo no es para él: 403 (09v10 §42: «técnico/según lectura»).
   */
  private async creadoresVisibles(cliente: Cliente, actorId: string, ambito: Ambito | 'CUALQUIERA'): Promise<string[]> {
    const creadores = new Set<string>();
    if (ambito !== 'ASESORADO' && (await this.esProfesionalDeEntrenamiento(cliente, actorId))) creadores.add(actorId);
    let esAsesorado = false;
    if (ambito !== 'PROFESIONAL') {
      // Un plan que alguna vez se activó: un borrador solo no le da al asesorado acceso al catálogo (09v10:683).
      const planes = await cliente.planDeEntrenamiento.findMany({ where: { asesoradoId: actorId, versionEfectivaId: { not: null } }, select: { profesionalId: true } });
      esAsesorado = planes.length > 0;
      for (const p of planes) {
        if ((await this.pdp.evaluarSinRegistrar(cliente, p.profesionalId, actorId, 'ENTRENAMIENTO')).permitida) creadores.add(p.profesionalId);
      }
    }
    if (!creadores.has(actorId) && !esAsesorado) throw errores.accionNoPermitida();
    return [...creadores];
  }
}
