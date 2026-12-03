import { Inject, Injectable } from '@nestjs/common';
import {
  CambiarAlimentoDeBeRequestSchema,
  CodigoDeError,
  composicionNormalizada,
  ConsultarCatalogoDeAlimentosRequestSchema,
  CrearAlimentoDeBeRequestSchema,
  diferenciaDeNombresAlternativos,
  DisponibilidadDeAlimentoDeBeRequestSchema,
  editableSegunElOrigen,
  GRUPO_API,
  GRUPO_EN_LA_BASE,
  mismaComposicion,
  problemasDeComposicion,
  problemasDeNombresAlternativos,
  type AlimentoDeBeAdministrado,
  type AlimentoDeBeAdministradoResponse,
  type CambioDelAlimentoDeBe,
  type Composicion,
  type FuenteExternaDeAlimento,
  type GrupoDeAlimento,
  type GrupoDeAlimentoEnLaBase,
  type ListaDelCatalogoDeAlimentosResponse,
  type MedidaCasera,
  type NombreAlternativoPedido,
  type OrigenDeAlimentoDeBe,
  type UsoEnElRecetario,
  type ValidationIssue,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import type { ActorAdministrativo } from '../administracion/sesion-administrativa.guard';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { buscarEnCatalogo, CON_MARCA, leerBusqueda, leerCursorDeBusqueda, SIN_MARCA, sinMarcas } from '../http/busqueda';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { ALIMENTO_DE_UN_ITEM_EXTERNO } from '../integraciones/item-externo';
import { ofreceDemostracion, sinLoDeDemostracion } from '../plataforma/catalogo-de-demostracion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import { esToken } from '../vinculo/lectura';
import { RECURSO_ALIMENTO } from './alimentos.service';
import { VERSION_VIGENTE } from './catalogo.service';

type Tx = Prisma.TransactionClient;
type Cliente = Tx | PrismaService;

/** RF-027: el catálogo nutricional (UC-P10), como la carga a mano, la revisión y «Sumar al canon». */
const CASO_DE_USO = 'UC-P10';

/**
 * La marca de lo que hace Administración sobre el catálogo de alimentos de BE, la misma que DL-207 en los ejercicios:
 * `carga: CURADURIA_BE` y `via: ADMINISTRACION`, con quién (su identidad y su nombre administrativo). En las versiones, el
 * grupo y las medidas, `autor_id` NULL quiere decir «BE»: por una migración o, con esta marca, por Administración.
 */
export const VIA_ADMINISTRACION = 'ADMINISTRACION';

/**
 * El cerrojo de los nombres del catálogo de alimentos de BE: el alta, el renombre, la vuelta a disponible y «Sumar al canon»
 * (API-ALI-09) se ordenan acá, así dos a la vez no dejan dos disponibles con el mismo nombre. Se toma después del alimento
 * (`FOR NO KEY UPDATE`), nunca antes.
 */
export async function cerrojoDeNombresDeAlimentosDeBe(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalogo-de-alimentos-de-be:nombres'))`;
}

/** Un nombre como lo compara la base: sin marcas, en minúsculas y con un espacio entre palabras (como el buscador). */
const comparableEnLaBase = (nombre: Prisma.Sql): Prisma.Sql => Prisma.sql`btrim(regexp_replace(lower(translate(${nombre}, ${CON_MARCA}, ${SIN_MARCA})), '[[:space:]]+', ' ', 'g'))`;
const comparableAca = (nombre: string): string => sinMarcas(nombre).replace(/\s+/g, ' ').trim();

/**
 * Que no haya otro alimento de BE disponible con ese nombre (sin tildes, mayúsculas ni espacios de más): lo sembrado y lo
 * del canon, sin profesional que lo cargue, en su versión vigente, y lo de demostración solo donde se ofrece. Se llama con el
 * cerrojo de los nombres tomado. 422 NAME_ALREADY_IN_CATALOG.
 */
export async function exigirNombreLibreEnElCatalogoDeBe(tx: Tx, nombre: string, salvo: string | null, ofrece: boolean): Promise<void> {
  const [otro] = await tx.$queryRaw<{ id: string }[]>`
    SELECT e."id"::text AS "id" FROM "version_de_elemento_nutricional" v JOIN "elemento_de_catalogo_nutricional" e ON e."id" = v."elemento_id"
     WHERE ${VERSION_VIGENTE} AND v."disponibilidad" = 'DISPONIBLE'
       AND e."creado_por_id" IS NULL AND e."procedencia" <> 'PROFESSIONAL_MANUAL' AND ${sinLoDeDemostracion(ofrece)}
       AND ${comparableEnLaBase(Prisma.sql`v."nombre"`)} = ${comparableAca(nombre)}
       ${salvo ? Prisma.sql`AND e."id" <> ${salvo}::uuid` : Prisma.empty}
     LIMIT 1`;
  if (otro) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Ya hay un alimento disponible con ese nombre en el catálogo de BE.', { issues: [{ code: 'NAME_ALREADY_IN_CATALOG', path: 'name' }] }, 'NOMBRE_REPETIDO');
}

/** Qué es cada alimento de BE `e` para Administración (el canon manda sobre lo demás). */
const ORIGEN = Prisma.sql`(CASE WHEN EXISTS (SELECT 1 FROM "alimento_del_canon" k WHERE k."elemento_id" = e."id") THEN 'CANON'
  WHEN ${ALIMENTO_DE_UN_ITEM_EXTERNO} THEN 'OPEN_FOOD_FACTS'
  WHEN e."procedencia" = 'BE_SYNTHETIC_SEED' THEN 'DEMO'
  ELSE 'OFFICIAL_TABLE' END)`;

/** La versión vigente `v` del alimento `e`, con su fila del canon, su grupo y sus medidas vigentes. */
const TABLAS = Prisma.sql`"version_de_elemento_nutricional" v
  JOIN "elemento_de_catalogo_nutricional" e ON e."id" = v."elemento_id"
  LEFT JOIN "alimento_del_canon" can ON can."elemento_id" = e."id"
  LEFT JOIN LATERAL (SELECT g."grupo" FROM "grupo_de_alimento" g WHERE g."elemento_id" = e."id" ORDER BY g."numero" DESC LIMIT 1) gru ON TRUE
  LEFT JOIN LATERAL (SELECT m."medidas" FROM "medidas_caseras_de_alimento" m WHERE m."elemento_id" = e."id" ORDER BY m."numero" DESC LIMIT 1) med ON TRUE`;

/** Los nombres alternativos vigentes (sin retiro) del alimento `e`, para el buscador. */
const NOMBRES_ALTERNATIVOS = Prisma.sql`SELECT n."nombre" FROM "nombre_alternativo_de_alimento" n
  WHERE n."elemento_id" = e."id" AND NOT EXISTS (SELECT 1 FROM "retiro_de_nombre_alternativo_de_alimento" r WHERE r."nombre_id" = n."id")`;

const ORIGEN_DEL_NOMBRE = { SIEMBRA_DE_BE: 'BE', PROVEEDOR: 'PROVIDER', PROFESIONAL: 'PROFESSIONAL' } as const;

interface FilaBase {
  readonly elementoId: string;
  readonly versionId: string;
  readonly nombre: string;
  readonly composicion: Composicion;
  readonly disponible: boolean;
  readonly origen: OrigenDeAlimentoDeBe;
  readonly fuenteExterna: FuenteExternaDeAlimento | null;
  readonly fuenteDelCanon: string | null;
  readonly grupo: GrupoDeAlimentoEnLaBase | null;
  readonly medidas: MedidaCasera[] | null;
  readonly cambios: number;
  readonly creado: Date;
  readonly actualizado: Date;
}

interface NombreAlternativoLeido {
  readonly id: string;
  readonly elementoId: string;
  readonly nombre: string;
  readonly idioma: 'ES' | 'EN';
  readonly region: string | null;
  readonly origen: 'SIEMBRA_DE_BE' | 'PROVEEDOR' | 'PROFESIONAL';
}

/** La procedencia de una versión, como la guarda la base: lo que hay que conservar al emitir la siguiente. */
interface ProcedenciaDeVersion {
  readonly fuenteExterna?: unknown;
  readonly correspondencia?: unknown;
  readonly recurso?: unknown;
  readonly canon?: { readonly fuente?: string; readonly origenId?: string | null };
  readonly via?: string;
  readonly administrador?: string;
  readonly carga?: string;
  readonly motivo?: string;
}

const medidasOrdenadas = (m: readonly MedidaCasera[]): MedidaCasera[] => [...m].sort((a, b) => a.kind.localeCompare(b.kind)).map((x) => ({ kind: x.kind, amount: x.amount }));
const mismasMedidas = (a: readonly MedidaCasera[], b: readonly MedidaCasera[]): boolean => JSON.stringify(medidasOrdenadas(a)) === JSON.stringify(medidasOrdenadas(b));

/**
 * DL-215 (pedido de Dirección del 2026-12-02) · el catálogo de alimentos de BE en la consola de Administración (API-ALI-10 a
 * 14), con la autorización de WP-ADMINISTRACION (la sesión administrativa con el segundo factor la exige el controlador) y
 * el patrón de los ejercicios de todos (DL-207):
 * - **Qué es «de BE».** Lo que no cargó a mano un profesional: la tabla oficial (USDA, sembrada por migraciones), el canon
 *   (Administración), lo importado de Open Food Facts (de todos, DL-141 D-1) y la demostración, solo donde se ofrece (UF-09).
 *   Una carga a mano es de quien la cargó (NUA-D14): acá no existe (404); se revisa en API-ALI-05 a 09.
 * - **El alta** crea un alimento del canon, como «Sumar al canon» (API-ALI-09) pero sin partir de cargas a mano: un
 *   elemento CONTROLLED_IMPORT sin profesional, su versión, su fila del canon (con la fuente y el administrador; la base lo
 *   exige), su grupo y sus medidas sin autor, y sus otros nombres como siembra de BE.
 * - **Los cambios** son historia por adición: el nombre, los valores y la fuente, una versión nueva (la de la tabla oficial
 *   y la de Open Food Facts copian su fuente externa y su correspondencia: de eso dependen «Verificado» y el origen de la
 *   fila, RF-060); el grupo y las medidas, la fila siguiente; los otros nombres, un retiro y nombres nuevos. Lo que el
 *   origen no deja cambiar es un 422 con su ruta (`editableSegunElOrigen`). Lo igual no agrega nada.
 * - **La baja** es una versión RETIRADO con el mismo nombre y los mismos valores; **volver a darlo de alta**, una DISPONIBLE.
 *   Las instantáneas de los planes activados, las recetas y los registros citan su versión y no cambian (REG-06-101).
 * - **El nombre** no se repite entre los alimentos de BE disponibles, en el alta, al renombrar y al volver a dar de alta,
 *   siempre con el cerrojo de los nombres (lo que la revisión de #354 dejó pendiente en los ejercicios).
 * - Cada escritura toma el alimento con `FOR NO KEY UPDATE`, va contra la versión que se vio (`expectedVersion`: 409
 *   VERSION_CONFLICT si cambió) y lleva su clave de idempotencia. Todo queda auditado, sin los textos.
 */
@Injectable()
export class CatalogoDeBeAdministradoService {
  /** UF-09: si este ambiente ofrece el catálogo de demostración (solo `test` y desarrollo). */
  private readonly ofrece: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
    @Inject(ENTORNO) entorno: Entorno,
  ) {
    this.ofrece = ofreceDemostracion(entorno);
  }

  /** El alimento `e` es de BE (no una carga a mano) y este ambiente lo ofrece. */
  private get deBe(): Prisma.Sql {
    return Prisma.sql`e."procedencia" <> 'PROFESSIONAL_MANUAL' AND (e."creado_por_id" IS NULL OR ${ALIMENTO_DE_UN_ITEM_EXTERNO}) AND ${sinLoDeDemostracion(this.ofrece)}`;
  }

  // ─── API-ALI-10 ──────────────────────────────────────────────────────────────────────────────
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaDelCatalogoDeAlimentosResponse> {
    const pedido = validarCuerpo(ConsultarCatalogoDeAlimentosRequestSchema, cuerpo ?? {});
    const cursor = leerCursorDeBusqueda(pedido.cursor);
    const estado = pedido.state ?? 'AVAILABLE';
    const conEstado = estado === 'ALL' ? Prisma.sql`TRUE` : Prisma.sql`v."disponibilidad" = ${estado === 'RETIRED' ? 'RETIRADO' : 'DISPONIBLE'}::"DisponibilidadDeElemento"`;
    const conOrigen = pedido.origin ? Prisma.sql`${ORIGEN} = ${pedido.origin}` : Prisma.sql`TRUE`;
    const conGrupo = pedido.group ? Prisma.sql`gru."grupo" = ${GRUPO_EN_LA_BASE[pedido.group]}::"GrupoDeAlimento"` : Prisma.sql`TRUE`;
    const { filas, page } = await buscarEnCatalogo<{ elementoId: string; versionId: string; momentoDeRegistro: Date }>(
      this.prisma,
      {
        columnas: Prisma.sql`e."id"::text AS "elementoId", v."id"::text AS "versionId", v."momento_de_registro" AS "momentoDeRegistro"`,
        tablas: TABLAS,
        visibles: Prisma.sql`${VERSION_VIGENTE} AND ${this.deBe} AND ${conEstado} AND ${conOrigen} AND ${conGrupo}`,
        nombresAlternativos: NOMBRES_ALTERNATIVOS,
      },
      leerBusqueda((pedido.q ?? '').slice(0, 80)),
      pedido.limit ?? 25,
      cursor,
    );
    const leidos = await this.leer(this.prisma, filas.map((f) => f.elementoId));
    await this.auditar(this.prisma, 'API-ALI-10', 'EXITO', null, actor.identidadId, null, ctx);
    return { data: filas.flatMap((f) => leidos.get(f.elementoId) ?? []), page };
  }

  // ─── API-ALI-11 ──────────────────────────────────────────────────────────────────────────────
  async detalle(actor: ActorAdministrativo, catalogItemId: string, ctx: ContextoDeSolicitud): Promise<AlimentoDeBeAdministradoResponse> {
    const id = esUuid(catalogItemId) ? catalogItemId.toLowerCase() : null;
    const leido = id ? (await this.leer(this.prisma, [id])).get(id) : undefined;
    if (!leido) {
      await this.auditar(this.prisma, 'API-ALI-11', 'RECHAZO', 'ALIMENTO_NO_ENCONTRADO', actor.identidadId, null, ctx);
      throw errores.recursoNoEncontrado();
    }
    await this.auditar(this.prisma, 'API-ALI-11', 'EXITO', null, actor.identidadId, leido.catalogItemId, ctx);
    return { data: await this.conDetalle(this.prisma, leido) };
  }

  // ─── API-ALI-12 ──────────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAdministrativo, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CrearAlimentoDeBeRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-ALI-12');
    return this.escribir(actor, 'API-ALI-12', clave, { pedido }, null, ctx, async (tx) => {
      const alternativos = pedido.alternativeNames ?? [];
      const issues: ValidationIssue[] = [...problemasDeComposicion(pedido.composition), ...problemasDeNombresAlternativos(pedido.name, alternativos)];
      if (issues.length > 0) throw errores.validacionFallida(issues);
      await cerrojoDeNombresDeAlimentosDeBe(tx);
      await exigirNombreLibreEnElCatalogoDeBe(tx, pedido.name, null, this.ofrece);
      const momento = await momentoDeLaBase(tx);
      const elemento = await tx.elementoDeCatalogoNutricional.create({ data: { procedencia: 'CONTROLLED_IMPORT', creadoPorId: null, momentoDeRegistro: momento }, select: { id: true } });
      await tx.versionDeElementoNutricional.create({
        data: {
          elementoId: elemento.id,
          nombre: pedido.name,
          composicion: composicionNormalizada(pedido.composition) as unknown as Prisma.InputJsonValue,
          disponibilidad: 'DISPONIBLE',
          procedencia: { ...procedencia, cambio: ['ALTA'], canon: { fuente: pedido.source, origenId: null } } as Prisma.InputJsonValue,
          momentoDeRegistro: momento,
        },
      });
      // La fila del canon: la fuente con la que nació y quién (la base exige un administrador con su rol vigente).
      await tx.alimentoDelCanon.create({ data: { elementoId: elemento.id, fuente: pedido.source, origenId: null, administradorId: actor.identidadId, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento } });
      if (pedido.group) await this.asignarGrupo(tx, elemento.id, pedido.group, procedencia, momento);
      if (pedido.householdMeasures && pedido.householdMeasures.length > 0) await this.asignarMedidas(tx, elemento.id, pedido.householdMeasures, procedencia, momento);
      await this.sumarNombres(tx, elemento.id, alternativos, procedencia, momento);
      await this.auditar(tx, 'API-ALI-12', 'EXITO', null, actor.identidadId, elemento.id, ctx);
      return { estadoHttp: 201, cuerpo: { data: await this.leerUno(tx, elemento.id, true) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-ALI-13 ──────────────────────────────────────────────────────────────────────────────
  cambiar(actor: ActorAdministrativo, catalogItemId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CambiarAlimentoDeBeRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-ALI-13');
    return this.escribir(actor, 'API-ALI-13', clave, { catalogItemId, pedido }, catalogItemId, ctx, async (tx) => {
      const { vigente, procedenciaVigente } = await this.tomar(tx, catalogItemId, pedido.expectedVersion);
      if (!vigente.available) throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, 'Este alimento está dado de baja: para cambiarlo, primero hay que volver a darlo de alta.', undefined, 'DADO_DE_BAJA');
      const puede = editableSegunElOrigen(vigente.origin);
      const nombre = pedido.name ?? vigente.name;
      const cambiaNombre = pedido.name !== undefined && pedido.name !== vigente.name;
      const cambiaComposicion = pedido.composition !== undefined && !mismaComposicion(pedido.composition, vigente.composition);
      const fuenteVigente = vigente.source.citation;
      const cambiaFuente = pedido.source !== undefined && pedido.source !== fuenteVigente;
      const cambiaGrupo = pedido.group !== undefined && pedido.group !== vigente.foodGroup;
      const cambianMedidas = pedido.householdMeasures !== undefined && !mismasMedidas(pedido.householdMeasures, vigente.householdMeasures);
      // Lo que el origen no deja cambiar: un 422 con su ruta (lo igual a lo vigente no es un cambio y pasa).
      const issues: ValidationIssue[] = [];
      if (cambiaNombre && !puede.name) issues.push({ code: 'NOT_EDITABLE_FOR_ORIGIN', path: 'name' });
      if (pedido.composition !== undefined) {
        if (pedido.composition.referenceAmount !== vigente.composition.referenceAmount) issues.push({ code: 'REFERENCE_AMOUNT_FIXED', path: 'composition.referenceAmount' });
        else if (cambiaComposicion && !puede.composition) issues.push({ code: 'COMPOSITION_LOCKED_TO_SOURCE', path: 'composition' });
        else if (cambiaComposicion) issues.push(...problemasDeComposicion(pedido.composition));
      }
      if (cambiaFuente && !puede.source) issues.push({ code: 'NOT_EDITABLE_FOR_ORIGIN', path: 'source' });
      // Los valores nuevos del canon citan de dónde salen (la fuente puede ser la misma, pero se pide a la vista).
      if (cambiaComposicion && puede.composition && pedido.source === undefined) issues.push({ code: 'SOURCE_REQUIRED', path: 'source' });
      if (!puede.details && (cambiaGrupo || cambianMedidas || pedido.alternativeNames !== undefined)) {
        for (const campo of ['group', 'householdMeasures', 'alternativeNames'] as const) if (pedido[campo] !== undefined) issues.push({ code: 'NOT_EDITABLE_FOR_ORIGIN', path: campo });
      }
      if (pedido.alternativeNames) issues.push(...problemasDeNombresAlternativos(nombre, pedido.alternativeNames));
      if (issues.length > 0) throw errores.validacionFallida(issues);
      if (cambiaNombre && comparableAca(pedido.name!) !== comparableAca(vigente.name)) {
        await cerrojoDeNombresDeAlimentosDeBe(tx);
        await exigirNombreLibreEnElCatalogoDeBe(tx, pedido.name!, vigente.catalogItemId, this.ofrece);
      }
      const momento = await momentoDeLaBase(tx);
      let cambio = false;
      const queCambia = [...(cambiaNombre ? ['NOMBRE'] : []), ...(cambiaComposicion ? ['VALORES'] : []), ...(cambiaFuente ? ['FUENTE'] : [])];
      if (queCambia.length > 0) {
        await tx.versionDeElementoNutricional.create({
          data: {
            elementoId: vigente.catalogItemId,
            predecesoraId: vigente.versionId,
            nombre,
            composicion: composicionNormalizada(cambiaComposicion ? pedido.composition! : vigente.composition) as unknown as Prisma.InputJsonValue,
            disponibilidad: 'DISPONIBLE',
            procedencia: { ...procedencia, ...this.loQueSeConserva(procedenciaVigente, vigente, cambiaFuente ? pedido.source! : null), cambio: queCambia } as Prisma.InputJsonValue,
            momentoDeRegistro: momento,
          },
        });
        cambio = true;
      }
      if (cambiaGrupo) cambio = (await this.asignarGrupo(tx, vigente.catalogItemId, pedido.group!, procedencia, momento)) || cambio;
      if (cambianMedidas) cambio = (await this.asignarMedidas(tx, vigente.catalogItemId, pedido.householdMeasures!, procedencia, momento)) || cambio;
      if (pedido.alternativeNames) {
        const vigentes = await this.nombresVigentes(tx, [vigente.catalogItemId]);
        const { retirar, sumar } = diferenciaDeNombresAlternativos(
          vigentes.map((n) => ({ ...n, name: n.nombre, language: n.idioma })),
          pedido.alternativeNames,
        );
        for (const n of retirar) {
          await tx.retiroDeNombreAlternativoDeAlimento.create({ data: { nombreId: n.id, motivo: 'Lo quitó Administración', profesionalId: null, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento } });
        }
        await this.sumarNombres(tx, vigente.catalogItemId, sumar, procedencia, momento);
        if (retirar.length > 0 || sumar.length > 0) cambio = true;
      }
      await this.auditar(tx, 'API-ALI-13', 'EXITO', cambio ? null : 'SIN_CAMBIOS', actor.identidadId, vigente.catalogItemId, ctx);
      return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.catalogItemId, true) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── API-ALI-14 ──────────────────────────────────────────────────────────────────────────────
  cambiarDisponibilidad(actor: ActorAdministrativo, catalogItemId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(DisponibilidadDeAlimentoDeBeRequestSchema, cuerpo);
    const procedencia = this.procedencia(actor, ctx, 'API-ALI-14');
    return this.escribir(actor, 'API-ALI-14', clave, { catalogItemId, pedido }, catalogItemId, ctx, async (tx) => {
      const { vigente, procedenciaVigente } = await this.tomar(tx, catalogItemId, pedido.expectedVersion);
      const queda = pedido.decision === 'RETIRE' ? 'RETIRADO' : 'DISPONIBLE';
      if ((queda === 'DISPONIBLE') === vigente.available) {
        throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, queda === 'RETIRADO' ? 'Ese alimento ya está dado de baja.' : 'Ese alimento ya está disponible.', undefined, 'MISMO_ESTADO');
      }
      // Volver a darlo de alta no puede dejar dos disponibles con el mismo nombre (el hueco de CEJ-05).
      if (queda === 'DISPONIBLE') {
        await cerrojoDeNombresDeAlimentosDeBe(tx);
        await exigirNombreLibreEnElCatalogoDeBe(tx, vigente.name, vigente.catalogItemId, this.ofrece);
      }
      const motivo = queda === 'RETIRADO' && pedido.reason ? pedido.reason : null;
      await tx.versionDeElementoNutricional.create({
        data: {
          elementoId: vigente.catalogItemId,
          predecesoraId: vigente.versionId,
          nombre: vigente.name,
          composicion: vigente.composition as unknown as Prisma.InputJsonValue,
          disponibilidad: queda,
          procedencia: { ...procedencia, ...this.loQueSeConserva(procedenciaVigente, vigente, null), cambio: [queda === 'RETIRADO' ? 'BAJA' : 'ALTA_DE_NUEVO'], ...(motivo ? { motivo } : {}) } as Prisma.InputJsonValue,
          momentoDeRegistro: await momentoDeLaBase(tx),
        },
      });
      await this.auditar(tx, 'API-ALI-14', 'EXITO', queda === 'RETIRADO' ? 'DADO_DE_BAJA' : 'DADO_DE_ALTA', actor.identidadId, vigente.catalogItemId, ctx);
      return { estadoHttp: 200, cuerpo: { data: await this.leerUno(tx, vigente.catalogItemId, true) } as unknown as Prisma.InputJsonValue };
    });
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  /** La procedencia de cada fila que escribe Administración: la de la solicitud, la marca de la curaduría y quién. */
  private procedencia(actor: ActorAdministrativo, ctx: ContextoDeSolicitud, operacion: string): Record<string, unknown> {
    return { ...procedenciaDe(ctx, CASO_DE_USO, operacion), carga: 'CURADURIA_BE', via: VIA_ADMINISTRACION, administradorId: actor.identidadId, administrador: actor.nombreVisible };
  }

  /**
   * Lo que una versión nueva conserva de la anterior: la fuente externa, la correspondencia y el recurso de la tabla oficial
   * y de Open Food Facts (RF-060: el histórico no pierde su fuente; «Verificado» y el origen de la fila dependen de eso), y
   * en el canon la fuente (la nueva, si cambió) y de qué carga partió.
   */
  private loQueSeConserva(anterior: ProcedenciaDeVersion, vigente: AlimentoDeBeAdministrado, fuenteNueva: string | null): Record<string, unknown> {
    return {
      ...(anterior.fuenteExterna !== undefined ? { fuenteExterna: anterior.fuenteExterna } : {}),
      ...(anterior.correspondencia !== undefined ? { correspondencia: anterior.correspondencia } : {}),
      ...(anterior.recurso !== undefined ? { recurso: anterior.recurso } : {}),
      ...(vigente.origin === 'CANON' ? { canon: { fuente: fuenteNueva ?? vigente.source.citation, origenId: anterior.canon?.origenId ?? null } } : {}),
    };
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
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, operacion, 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, recursoId && esUuid(recursoId) ? recursoId.toLowerCase() : null, ctx);
      throw e;
    }
  }

  /**
   * El alimento de BE, bloqueado (los cambios del mismo alimento se ordenan acá), y tal como se ve, con la procedencia de su
   * versión vigente: si no es de BE o no existe, 404; si su versión no es la que se vio, 409 VERSION_CONFLICT.
   */
  private async tomar(tx: Tx, catalogItemId: string, esperada: string): Promise<{ vigente: AlimentoDeBeAdministrado; procedenciaVigente: ProcedenciaDeVersion }> {
    const [e] = esUuid(catalogItemId)
      ? await tx.$queryRaw<{ id: string }[]>`
          SELECT e."id"::text AS "id" FROM "elemento_de_catalogo_nutricional" e
           WHERE e."id" = ${catalogItemId.toLowerCase()}::uuid AND ${this.deBe}
           FOR NO KEY UPDATE OF e`
      : [];
    if (!e) throw new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'ALIMENTO_NO_ENCONTRADO');
    const vigente = await this.leerUno(tx, e.id);
    if (!esToken(esperada, Number(vigente.version.slice(1)))) throw errores.conflictoDeVersion();
    const version = await tx.versionDeElementoNutricional.findUniqueOrThrow({ where: { id: vigente.versionId }, select: { procedencia: true } });
    const procedenciaVigente = (typeof version.procedencia === 'object' && version.procedencia !== null ? version.procedencia : {}) as ProcedenciaDeVersion;
    return { vigente, procedenciaVigente };
  }

  /** El grupo siguiente, sin autor (BE), con la procedencia de Administración. Si ya es ese, nada. */
  private async asignarGrupo(tx: Tx, elementoId: string, grupo: GrupoDeAlimento, procedencia: Record<string, unknown>, momento: Date): Promise<boolean> {
    const ultimo = await tx.grupoDeAlimentoAsignado.findFirst({ where: { elementoId }, orderBy: { numero: 'desc' }, select: { numero: true, grupo: true } });
    if (ultimo?.grupo === GRUPO_EN_LA_BASE[grupo]) return false;
    await tx.grupoDeAlimentoAsignado.create({ data: { elementoId, numero: (ultimo?.numero ?? 0) + 1, grupo: GRUPO_EN_LA_BASE[grupo], autorId: null, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento } });
    return true;
  }

  /** Las medidas caseras siguientes (una lista vacía las quita), sin autor (BE). Si son las mismas, nada. */
  private async asignarMedidas(tx: Tx, elementoId: string, medidas: readonly MedidaCasera[], procedencia: Record<string, unknown>, momento: Date): Promise<boolean> {
    const ultima = await tx.medidasCaserasDeAlimento.findFirst({ where: { elementoId }, orderBy: { numero: 'desc' }, select: { numero: true, medidas: true } });
    if (JSON.stringify(ultima?.medidas ?? []) === JSON.stringify(medidasOrdenadas(medidas))) return false;
    await tx.medidasCaserasDeAlimento.create({
      data: { elementoId, numero: (ultima?.numero ?? 0) + 1, medidas: medidasOrdenadas(medidas) as unknown as Prisma.InputJsonValue, autorId: null, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento },
    });
    return true;
  }

  /** Otros nombres curados por BE (sin proveedor ni profesional: el origen SIEMBRA_DE_BE, con la procedencia de Administración). */
  private async sumarNombres(tx: Tx, elementoId: string, nombres: readonly NombreAlternativoPedido[], procedencia: Record<string, unknown>, momento: Date): Promise<void> {
    if (nombres.length === 0) return;
    await tx.nombreAlternativoDeAlimento.createMany({
      data: nombres.map((n) => ({
        elementoId,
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
      SELECT n."id"::text AS "id", n."elemento_id"::text AS "elementoId", n."nombre", n."idioma"::text AS "idioma", n."region", n."origen"::text AS "origen"
        FROM "nombre_alternativo_de_alimento" n
       WHERE n."elemento_id" = ANY(${[...ids]}::uuid[])
         AND NOT EXISTS (SELECT 1 FROM "retiro_de_nombre_alternativo_de_alimento" r WHERE r."nombre_id" = n."id")
       ORDER BY n."momento_de_registro", n."nombre"`;
  }

  /** Uno; con `detalle`, su historia, sus equivalencias y lo que lo usa en el Recetario. */
  private async leerUno(cliente: Cliente, elementoId: string, detalle = false): Promise<AlimentoDeBeAdministrado> {
    const leido = (await this.leer(cliente, [elementoId])).get(elementoId);
    if (!leido) throw errores.interno();
    return detalle ? this.conDetalle(cliente, leido) : leido;
  }

  /** Los alimentos de BE pedidos, como los ve Administración, por identidad. Lo que no es de BE no vuelve. */
  private async leer(cliente: Cliente, elementoIds: readonly string[]): Promise<Map<string, AlimentoDeBeAdministrado>> {
    const ids = [...new Set(elementoIds)].filter(esUuid).map((id) => id.toLowerCase());
    if (ids.length === 0) return new Map();
    const filas = await cliente.$queryRaw<FilaBase[]>`
      SELECT e."id"::text AS "elementoId", v."id"::text AS "versionId", v."nombre", v."composicion", (v."disponibilidad" = 'DISPONIBLE') AS "disponible",
             ${ORIGEN} AS "origen", v."procedencia" -> 'fuenteExterna' AS "fuenteExterna",
             CASE WHEN can."elemento_id" IS NOT NULL THEN COALESCE(v."procedencia" -> 'canon' ->> 'fuente', can."fuente") END AS "fuenteDelCanon",
             gru."grupo"::text AS "grupo", med."medidas" AS "medidas", e."momento_de_registro" AS "creado",
             ((SELECT count(*) FROM "version_de_elemento_nutricional" x WHERE x."elemento_id" = e."id")
              + (SELECT count(*) FROM "grupo_de_alimento" x WHERE x."elemento_id" = e."id")
              + (SELECT count(*) FROM "medidas_caseras_de_alimento" x WHERE x."elemento_id" = e."id")
              + (SELECT count(*) FROM "nombre_alternativo_de_alimento" x WHERE x."elemento_id" = e."id")
              + (SELECT count(*) FROM "retiro_de_nombre_alternativo_de_alimento" x JOIN "nombre_alternativo_de_alimento" n ON n."id" = x."nombre_id" WHERE n."elemento_id" = e."id"))::int AS "cambios",
             GREATEST(v."momento_de_registro",
                      (SELECT max(x."momento_de_registro") FROM "grupo_de_alimento" x WHERE x."elemento_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "medidas_caseras_de_alimento" x WHERE x."elemento_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "nombre_alternativo_de_alimento" x WHERE x."elemento_id" = e."id"),
                      (SELECT max(x."momento_de_registro") FROM "retiro_de_nombre_alternativo_de_alimento" x JOIN "nombre_alternativo_de_alimento" n ON n."id" = x."nombre_id" WHERE n."elemento_id" = e."id")) AS "actualizado"
        FROM ${TABLAS}
       WHERE e."id" = ANY(${ids}::uuid[]) AND ${VERSION_VIGENTE} AND ${this.deBe}`;
    if (filas.length === 0) return new Map();
    const nombres = await this.nombresVigentes(cliente, filas.map((f) => f.elementoId));
    return new Map(
      filas.map((f) => [
        f.elementoId,
        {
          catalogItemId: f.elementoId,
          versionId: f.versionId,
          version: `v${f.cambios}`,
          name: f.nombre,
          composition: f.composicion,
          foodGroup: f.grupo ? GRUPO_API[f.grupo] : null,
          householdMeasures: f.medidas ?? [],
          alternativeNames: nombres
            .filter((n) => n.elementoId === f.elementoId)
            .map((n) => ({ nameId: n.id, name: n.nombre, language: n.idioma, region: n.region, origin: ORIGEN_DEL_NOMBRE[n.origen] })),
          available: f.disponible,
          origin: f.origen,
          source: { citation: f.fuenteDelCanon, external: f.fuenteExterna ?? null },
          editable: editableSegunElOrigen(f.origen),
          createdAt: f.creado.toISOString(),
          updatedAt: f.actualizado.toISOString(),
        } satisfies AlimentoDeBeAdministrado,
      ]),
    );
  }

  /** El detalle: la historia (lo más nuevo primero), cuántas cargas a mano lo tienen como equivalente y el Recetario. */
  private async conDetalle(cliente: Cliente, a: AlimentoDeBeAdministrado): Promise<AlimentoDeBeAdministrado> {
    // En serie: dentro de una transacción, las consultas van por la misma conexión.
    const history = await this.historia(cliente, a);
    const [cuenta] = await cliente.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS "n" FROM "elemento_de_catalogo_nutricional" c
       CROSS JOIN LATERAL (SELECT r."resultado", r."equivalente_id" FROM "revision_administrativa_de_alimento" r WHERE r."elemento_id" = c."id" ORDER BY r."numero" DESC LIMIT 1) rev
       WHERE rev."resultado" = 'EQUIVALENTE' AND rev."equivalente_id" = ${a.catalogItemId}::uuid`;
    const usos = await cliente.$queryRaw<{ recipeId: string; name: string; available: boolean; versionCitada: string | null }[]>`
      SELECT DISTINCT ON (r."receta_id") r."receta_id"::text AS "recipeId", vr."nombre" AS "name", ing ->> 'catalogItemVersionId' AS "versionCitada",
             COALESCE((SELECT d."estado" = 'DISPONIBLE' FROM "disponibilidad_de_receta_del_recetario" d WHERE d."receta_id" = r."receta_id" ORDER BY d."numero" DESC LIMIT 1), TRUE) AS "available"
        FROM "receta_del_recetario" r
        JOIN "version_de_receta" vr ON vr."receta_id" = r."receta_id" AND NOT EXISTS (SELECT 1 FROM "version_de_receta" s WHERE s."predecesora_id" = vr."id")
       CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(vr."ingredientes") = 'array' THEN vr."ingredientes" ELSE '[]'::jsonb END) ing
       WHERE ing ->> 'catalogItemId' = ${a.catalogItemId}
       ORDER BY r."receta_id", (ing ->> 'catalogItemVersionId') = ${a.versionId} DESC
       LIMIT 50`;
    const recipeBookUses: UsoEnElRecetario[] = usos
      .map((u) => ({ recipeId: u.recipeId, name: u.name, available: u.available, current: u.versionCitada === a.versionId }))
      .sort((x, y) => x.name.localeCompare(y.name, 'es'));
    return { ...a, history, equivalentOf: cuenta?.n ?? 0, recipeBookUses };
  }

  /**
   * La historia de un alimento, leída de lo que ya guarda la base (todo es por adición): sus versiones, comparadas con la
   * anterior (el nombre, los valores, la fuente del canon y la disponibilidad), su grupo, sus medidas y sus otros nombres.
   * Quién: el nombre administrativo que dejó Administración en la procedencia (o, en el canon que nació de «Sumar al canon»,
   * el de quien lo sumó); sin él, BE.
   */
  private async historia(cliente: Cliente, a: AlimentoDeBeAdministrado): Promise<CambioDelAlimentoDeBe[]> {
    const id = a.catalogItemId;
    const versiones = await cliente.$queryRaw<{ id: string; predecesoraId: string | null; nombre: string; composicion: Composicion; disponible: boolean; procedencia: ProcedenciaDeVersion; momento: Date }[]>`
      SELECT v."id"::text AS "id", v."predecesora_id"::text AS "predecesoraId", v."nombre", v."composicion", (v."disponibilidad" = 'DISPONIBLE') AS "disponible", v."procedencia", v."momento_de_registro" AS "momento"
        FROM "version_de_elemento_nutricional" v WHERE v."elemento_id" = ${id}::uuid`;
    const [canon] = await cliente.$queryRaw<{ fuente: string; administrador: string | null }[]>`
      SELECT can."fuente", (SELECT r."nombre_visible" FROM "rol_administrativo" r WHERE r."identidad_id" = can."administrador_id" ORDER BY r."momento_de_registro" DESC LIMIT 1) AS "administrador"
        FROM "alimento_del_canon" can WHERE can."elemento_id" = ${id}::uuid`;
    const grupos = await cliente.$queryRaw<{ grupo: GrupoDeAlimentoEnLaBase; procedencia: ProcedenciaDeVersion; momento: Date }[]>`
      SELECT g."grupo"::text AS "grupo", g."procedencia", g."momento_de_registro" AS "momento" FROM "grupo_de_alimento" g WHERE g."elemento_id" = ${id}::uuid ORDER BY g."numero"`;
    const medidas = await cliente.$queryRaw<{ procedencia: ProcedenciaDeVersion; momento: Date }[]>`
      SELECT m."procedencia", m."momento_de_registro" AS "momento" FROM "medidas_caseras_de_alimento" m WHERE m."elemento_id" = ${id}::uuid ORDER BY m."numero"`;
    const nombres = await cliente.$queryRaw<{ nombre: string; procedencia: ProcedenciaDeVersion; momento: Date; retiroMotivo: string | null; retiroProcedencia: ProcedenciaDeVersion | null; retiroMomento: Date | null }[]>`
      SELECT n."nombre", n."procedencia", n."momento_de_registro" AS "momento", r."motivo" AS "retiroMotivo", r."procedencia" AS "retiroProcedencia", r."momento_de_registro" AS "retiroMomento"
        FROM "nombre_alternativo_de_alimento" n LEFT JOIN "retiro_de_nombre_alternativo_de_alimento" r ON r."nombre_id" = n."id"
       WHERE n."elemento_id" = ${id}::uuid`;
    const quien = (p: ProcedenciaDeVersion | null | undefined): string | null => (p?.via === VIA_ADMINISTRACION && typeof p.administrador === 'string' ? p.administrador : null);
    const cambios: CambioDelAlimentoDeBe[] = [];
    const de = (kind: CambioDelAlimentoDeBe['kind'], detail: string | null, by: string | null, at: Date, reason: string | null = null) => cambios.push({ kind, detail, by, at: at.toISOString(), reason });

    // Las versiones, en el orden de su cadena.
    const porPredecesora = new Map(versiones.map((v) => [v.predecesoraId, v]));
    let anterior: (typeof versiones)[number] | undefined;
    for (let v = porPredecesora.get(null); v; anterior = v, v = porPredecesora.get(v.id)) {
      const by = quien(v.procedencia);
      if (!anterior) {
        if (a.origin === 'CANON') de('ADDED', null, by ?? canon?.administrador ?? null, v.momento);
        else if (a.origin === 'OPEN_FOOD_FACTS') de('IMPORTED', null, null, v.momento);
        else de('SEEDED', null, null, v.momento);
        continue;
      }
      if (v.nombre !== anterior.nombre) de('NAME', v.nombre, by, v.momento);
      if (!mismaComposicion(v.composicion, anterior.composicion)) de('COMPOSITION', null, by, v.momento);
      const fuente = v.procedencia.canon?.fuente;
      const fuenteAnterior = anterior.procedencia.canon?.fuente ?? (anterior.procedencia.canon ? canon?.fuente : undefined);
      if (typeof fuente === 'string' && fuente !== fuenteAnterior) de('SOURCE', fuente, by, v.momento);
      if (v.disponible !== anterior.disponible) de(v.disponible ? 'REINSTATED' : 'RETIRED', null, by, v.momento, v.disponible ? null : (v.procedencia.motivo ?? null));
    }
    for (const g of grupos) de('GROUP', GRUPO_API[g.grupo], quien(g.procedencia), g.momento);
    for (const m of medidas) de('MEASURES', null, quien(m.procedencia), m.momento);
    for (const n of nombres) {
      de('ALTERNATIVE_NAME_ADDED', n.nombre, quien(n.procedencia), n.momento);
      if (n.retiroMomento) de('ALTERNATIVE_NAME_REMOVED', n.nombre, quien(n.retiroProcedencia), n.retiroMomento, n.retiroMotivo);
    }
    // Lo más nuevo primero; a igual momento, en el orden en que se escribió.
    return cambios
      .map((c, i) => ({ c, i }))
      .sort((x, y) => (x.c.at === y.c.at ? y.i - x.i : x.c.at < y.c.at ? 1 : -1))
      .slice(0, 100)
      .map((x) => x.c);
  }

  private auditar(cliente: Cliente, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actorId: string, recursoId: string | null, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId: null, recursoTipo: RECURSO_ALIMENTO, recursoId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
