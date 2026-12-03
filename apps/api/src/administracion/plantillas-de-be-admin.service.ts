import { Injectable } from '@nestjs/common';
import {
  armarPlantillaDeBe,
  claveParaUnaPlantillaDeBe,
  CodigoDeError,
  ConsultarPlantillasDeBeRequestSchema,
  contenidoDeLaPlantillaDeBe,
  contenidoGuardado,
  CrearPlantillaDeBeRequestSchema,
  DecidirSobrePlantillaDeBeRequestSchema,
  nombreDePlantillaComparable,
  normalizarEstructuraDeEntrenamiento,
  PlanificacionDeLaPlantillaSchema,
  plantillaDeBeParaLaApi,
  plantillaDesdeElContenido,
  problemasDeLaPlantillaDeBe,
  VersionarPlantillaDeBeRequestSchema,
  type ContenidoDePlantillaDeBe,
  type ListaDePlantillasDeBeParaAdministrarResponse,
  type PlantillaDeBe,
  type PlantillaDeBeParaAdministrar,
  type ValidationIssue,
} from '@be/domain';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  catalogoDeLasPlantillasDeBe,
  decisionesSobreLasPlantillasDeBe,
  ejerciciosQueNoEstan,
  estadoVigente,
  plantillasDeBeLeidas,
  type DecisionLeida,
  type PlantillaLeida,
} from '../entrenamiento/plantillas-de-be';
import { procedenciaDe, type ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { validarCuerpo } from '../http/validacion';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { IdempotenciaService, type ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAdministrativo } from './sesion-administrativa.guard';

type Tx = Prisma.TransactionClient;
const CASO_DE_USO = 'UC-P15';
const RECURSO = 'PlantillaDeBe';

/** Un valor como texto con las claves ordenadas y sin lo indefinido: el JSONB de la base no guarda el orden de las claves. */
function canonico(x: unknown): string {
  const ordenar = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, y]) => y !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, y]) => [k, ordenar(y)])) : v;
  return JSON.stringify(ordenar(x));
}

const noEncontrada = () => new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.', undefined, 'PLANTILLA_DE_BE_NO_ENCONTRADA');

/**
 * DL-199 (WP-EDITOR-ENTRENAMIENTO-TANDA-3, ET3-05) y DL-212 · Administración y las Plantillas de BE de Entrenamiento, con la
 * autorización de WP-ADMINISTRACION (la sesión administrativa con el segundo factor la exige el controlador):
 * - **API-TPB-03:** todas, con su estado, su historia (quién, cuándo y por qué), su contenido editable y sus versiones; con
 *   la búsqueda por nombre y el filtro de ofrecidas, retiradas o todas.
 * - **API-TPB-04:** ofrecerla o retirarla. Volver a ofrecerla exige el nombre libre entre las ofrecidas (DL-212).
 * - **DL-212 · API-TPB-05 y 06:** darla de alta (nace ofrecida, con una clave que sale del nombre) y emitir una versión nueva
 *   de su contenido, contra la versión que se vio. Lo igual no agrega nada. El contenido se valida con las reglas del
 *   dominio, cada ejercicio tiene que estar disponible en el catálogo de este entorno y la estructura armada pasa la misma
 *   normalización que un plan (API-TRN-07). El nombre no se repite entre las ofrecidas: el alta, el renombre y la vuelta
 *   toman el mismo cerrojo.
 * Cambiarla o retirarla no toca los planes que ya salieron de ella (son de cada persona). Todo queda auditado, sin los textos.
 */
@Injectable()
export class PlantillasDeBeAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotencia: IdempotenciaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ─── API-TPB-03 ──────────────────────────────────────────────────────────────────────────────
  async consultar(actor: ActorAdministrativo, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ListaDePlantillasDeBeParaAdministrarResponse> {
    const pedido = validarCuerpo(ConsultarPlantillasDeBeRequestSchema, cuerpo ?? {});
    const todas = await this.leer(this.prisma);
    const texto = pedido.q ? nombreDePlantillaComparable(pedido.q) : '';
    const estado = pedido.state ?? 'ALL';
    const data = todas.filter((p) => (estado === 'ALL' || p.state === estado) && (!texto || nombreDePlantillaComparable(p.name).includes(texto)));
    await this.auditar(this.prisma, 'API-TPB-03', 'EXITO', null, actor.identidadId, ctx);
    return { data };
  }

  // ─── API-TPB-04 ──────────────────────────────────────────────────────────────────────────────
  async decidir(actor: ActorAdministrativo, clave: string, cuerpo: unknown, claveDeIdempotencia: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(DecidirSobrePlantillaDeBeRequestSchema, cuerpo);
    if (!IdempotenciaService.claveValida(claveDeIdempotencia)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
    const motivo = pedido.reason?.trim() || null;
    if (pedido.decision === 'PUBLISH' && motivo) {
      await this.auditar(this.prisma, 'API-TPB-04', 'RECHAZO', 'VALIDATION_FAILED', actor.identidadId, ctx);
      throw errores.validacionFallida([{ code: 'REASON_NOT_EXPECTED', path: 'reason' }]);
    }
    const procedencia = procedenciaDe(ctx, CASO_DE_USO, 'API-TPB-04');
    return this.escribir('API-TPB-04', actor, claveDeIdempotencia as string, { clave, pedido }, ctx, async (tx) => {
      const plantilla = await this.tomar(tx, clave);
      const estado = estadoVigente(await decisionesSobreLasPlantillasDeBe(tx), plantilla.plantilla.clave);
      const pedida = pedido.decision === 'PUBLISH' ? 'PUBLISHED' : 'WITHDRAWN';
      if (estado === pedida) {
        throw new ErrorDeApi(422, CodigoDeError.INVALID_STATE_TRANSITION, pedida === 'PUBLISHED' ? 'Esa plantilla ya se ofrece.' : 'Esa plantilla ya está retirada.', undefined, 'MISMO_ESTADO');
      }
      // DL-212: volver a ofrecerla no repite el nombre de otra ofrecida.
      if (pedida === 'PUBLISHED') await this.nombreLibre(tx, plantilla.plantilla.nombre, plantilla.plantilla.clave);
      await tx.decisionSobrePlantillaDeBe.create({
        data: {
          clave: plantilla.plantilla.clave,
          estado: pedida === 'PUBLISHED' ? 'PUBLICADA' : 'RETIRADA',
          motivo: pedida === 'WITHDRAWN' ? motivo : null,
          administradorId: actor.identidadId,
          procedencia: procedencia as unknown as Prisma.InputJsonValue,
          momentoDeRegistro: await momentoDeLaBase(tx),
        },
      });
      return { estadoHttp: 200, clave: plantilla.plantilla.clave, motivo: pedida === 'PUBLISHED' ? 'PUBLICADA' : 'RETIRADA' };
    });
  }

  // ─── API-TPB-05 ──────────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAdministrativo, cuerpo: unknown, claveDeIdempotencia: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(CrearPlantillaDeBeRequestSchema, cuerpo);
    this.exigirClave(claveDeIdempotencia);
    const procedencia = { ...procedenciaDe(ctx, CASO_DE_USO, 'API-TPB-05'), via: 'ADMINISTRACION', administrador: actor.nombreVisible };
    return this.escribir('API-TPB-05', actor, claveDeIdempotencia as string, { pedido }, ctx, async (tx) => {
      this.validar(pedido.content);
      await this.nombreLibre(tx, pedido.content.name, null);
      // La clave sale del nombre; si ya está tomada (también por una retirada), suma «-2», «-3»…
      const tomadas = new Set((await tx.plantillaDeBeGuardada.findMany({ select: { clave: true } })).map((p) => p.clave));
      const clave = claveParaUnaPlantillaDeBe(pedido.content.name, tomadas);
      const plantilla = plantillaDesdeElContenido(clave, 1, pedido.content);
      await this.exigirQueSeArme(tx, plantilla);
      const momento = await momentoDeLaBase(tx);
      await tx.plantillaDeBeGuardada.create({ data: { clave, administradorId: actor.identidadId, procedencia: procedencia as Prisma.InputJsonValue, momentoDeRegistro: momento } });
      await this.guardarVersion(tx, plantilla, actor, procedencia, momento);
      return { estadoHttp: 201, clave, motivo: 'CREADA' };
    });
  }

  // ─── API-TPB-06 ──────────────────────────────────────────────────────────────────────────────
  versionar(actor: ActorAdministrativo, clave: string, cuerpo: unknown, claveDeIdempotencia: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const pedido = validarCuerpo(VersionarPlantillaDeBeRequestSchema, cuerpo);
    this.exigirClave(claveDeIdempotencia);
    const procedencia = { ...procedenciaDe(ctx, CASO_DE_USO, 'API-TPB-06'), via: 'ADMINISTRACION', administrador: actor.nombreVisible };
    return this.escribir('API-TPB-06', actor, claveDeIdempotencia as string, { clave, pedido }, ctx, async (tx) => {
      const vigente = await this.tomar(tx, clave);
      if (vigente.plantilla.version !== pedido.expectedVersion) throw errores.conflictoDeVersion();
      this.validar(pedido.content);
      const nueva = plantillaDesdeElContenido(vigente.plantilla.clave, vigente.plantilla.version + 1, pedido.content);
      // Lo igual no agrega nada.
      if (canonico(contenidoGuardado(nueva)) === canonico(contenidoGuardado(vigente.plantilla)) && nueva.nombre === vigente.plantilla.nombre) {
        return { estadoHttp: 200, clave: vigente.plantilla.clave, motivo: 'SIN_CAMBIOS' };
      }
      const ofrecida = estadoVigente(await decisionesSobreLasPlantillasDeBe(tx), vigente.plantilla.clave) === 'PUBLISHED';
      if (ofrecida && nombreDePlantillaComparable(nueva.nombre) !== nombreDePlantillaComparable(vigente.plantilla.nombre)) await this.nombreLibre(tx, nueva.nombre, vigente.plantilla.clave);
      await this.exigirQueSeArme(tx, nueva);
      await this.guardarVersion(tx, nueva, actor, procedencia, await momentoDeLaBase(tx));
      return { estadoHttp: 200, clave: vigente.plantilla.clave, motivo: 'VERSIONADA' };
    });
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  private exigirClave(clave: string | undefined): void {
    if (!IdempotenciaService.claveValida(clave)) throw errores.solicitudInvalida([{ code: 'IDEMPOTENCY_KEY_REQUIRED', path: 'Idempotency-Key' }], { header: 'Idempotency-Key' });
  }

  /** Una escritura con su clave de idempotencia, en una transacción, auditada (el rechazo, con su motivo), y la plantilla leída. */
  private async escribir(
    operacion: string,
    actor: ActorAdministrativo,
    clave: string,
    huella: unknown,
    ctx: ContextoDeSolicitud,
    efecto: (tx: Tx) => Promise<{ estadoHttp: number; clave: string; motivo: string }>,
  ): Promise<ResultadoIdempotente> {
    try {
      return await this.idempotencia.ejecutar({ operacion, ambito: actor.identidadId, clave, huella: IdempotenciaService.huella(huella) }, async (tx) => {
        const hecho = await efecto(tx);
        await this.auditar(tx, operacion, 'EXITO', hecho.motivo, actor.identidadId, ctx);
        const [leida] = await this.leer(tx, [hecho.clave]);
        if (!leida) throw errores.interno();
        return { estadoHttp: hecho.estadoHttp, cuerpo: { data: leida } as unknown as Prisma.InputJsonValue };
      });
    } catch (e) {
      if (e instanceof ErrorDeApi) await this.auditar(this.prisma, operacion, 'RECHAZO', e.motivoDeAuditoria ?? e.code, actor.identidadId, ctx);
      throw e;
    }
  }

  /** La plantilla de esa clave, con los cambios sobre ella ordenados (un cerrojo por clave); si no existe, 404. */
  private async tomar(tx: Tx, clave: string): Promise<PlantillaLeida> {
    if (!/^BE-[A-Z0-9-]{2,60}$/.test(clave)) throw noEncontrada();
    const cerrojo = `plantilla-de-be:${clave}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${cerrojo}))`;
    const [leida] = await plantillasDeBeLeidas(tx, [clave]);
    if (!leida) throw noEncontrada();
    return leida;
  }

  /** Las reglas del dominio que el esquema no dice, cada una con su ruta. */
  private validar(c: ContenidoDePlantillaDeBe): void {
    const issues = problemasDeLaPlantillaDeBe(c);
    if (issues.length > 0) throw errores.validacionFallida(issues);
  }

  /**
   * Cada ejercicio, disponible en el catálogo de este entorno (uno dado de baja o que no está: 422 EXERCISE_NOT_AVAILABLE,
   * con su lugar), y la estructura armada, como la de un plan (la normalización de API-TRN-07) con su planificación.
   */
  private async exigirQueSeArme(tx: Tx, p: PlantillaDeBe): Promise<void> {
    const catalogo = await catalogoDeLasPlantillasDeBe(tx, [p]);
    const faltan: ValidationIssue[] = ejerciciosQueNoEstan(p, catalogo).map((x) => ({ code: 'EXERCISE_NOT_AVAILABLE', path: `content.phases[${x.fase}].sessions[${x.sesion}].exercises[${x.ejercicio}].exerciseId` }));
    if (faltan.length > 0) throw errores.validacionFallida(faltan);
    const armada = armarPlantillaDeBe(p, catalogo);
    const normalizada = normalizarEstructuraDeEntrenamiento(armada.estructura, randomUUID);
    const planificacion = PlanificacionDeLaPlantillaSchema.safeParse(armada.planificacion);
    if (!normalizada.ok || !planificacion.success) {
      throw errores.validacionFallida([{ code: 'TEMPLATE_STRUCTURE_INVALID', path: 'content.phases' }, ...(normalizada.ok ? [] : normalizada.issues.slice(0, 5).map((i) => ({ code: i.code, path: `content.${i.path}` })))]);
    }
  }

  /**
   * Que no haya otra plantilla **ofrecida** con ese nombre (sin tildes, mayúsculas ni espacios de más). Toma antes el
   * cerrojo de los nombres, el mismo para el alta, el renombre y la vuelta: dos a la vez con el mismo nombre no pasan las dos.
   */
  private async nombreLibre(tx: Tx, nombre: string, salvo: string | null): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('plantillas-de-be:nombres'))`;
    const buscado = nombreDePlantillaComparable(nombre);
    const decisiones = await decisionesSobreLasPlantillasDeBe(tx);
    const otra = (await plantillasDeBeLeidas(tx)).find(
      (l) => l.plantilla.clave !== salvo && estadoVigente(decisiones, l.plantilla.clave) === 'PUBLISHED' && nombreDePlantillaComparable(l.plantilla.nombre) === buscado,
    );
    if (otra) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Ya hay una Plantilla de BE ofrecida con ese nombre.', { issues: [{ code: 'NAME_ALREADY_IN_CATALOG', path: 'content.name' }] }, 'NOMBRE_REPETIDO');
  }

  private async guardarVersion(tx: Tx, p: PlantillaDeBe, actor: ActorAdministrativo, procedencia: Record<string, unknown>, momento: Date): Promise<void> {
    await tx.versionDePlantillaDeBe.create({
      data: {
        clave: p.clave,
        numero: p.version,
        nombre: p.nombre,
        nombreNormalizado: nombreDePlantillaComparable(p.nombre),
        contenido: contenidoGuardado(p) as unknown as Prisma.InputJsonValue,
        administradorId: actor.identidadId,
        procedencia: procedencia as Prisma.InputJsonValue,
        momentoDeRegistro: momento,
      },
    });
  }

  /** Las plantillas, en la forma de lo que ve Administración: su estado, su historia, su contenido y sus versiones. */
  private async leer(cliente: Tx | PrismaService, claves?: readonly string[]): Promise<PlantillaDeBeParaAdministrar[]> {
    const c = cliente as Tx;
    // En serie: dentro de una escritura, las consultas van por la conexión de la transacción.
    const leidas = await plantillasDeBeLeidas(c, claves);
    const decisiones = await decisionesSobreLasPlantillasDeBe(c);
    const catalogo = await catalogoDeLasPlantillasDeBe(
      c,
      leidas.map((l) => l.plantilla),
    );
    const ids = [...new Set([...[...decisiones.values()].flatMap((l) => l.map((d) => d.administradorId)), ...leidas.flatMap((l) => l.versiones.flatMap((v) => (v.administradorId ? [v.administradorId] : [])))])];
    const roles = ids.length === 0 ? [] : await c.rolAdministrativo.findMany({ where: { identidadId: { in: ids } }, orderBy: { momentoDeRegistro: 'desc' }, select: { identidadId: true, nombreVisible: true } });
    const nombres = new Map<string, string>();
    for (const r of roles) if (!nombres.has(r.identidadId)) nombres.set(r.identidadId, r.nombreVisible);
    const historia = (l: readonly DecisionLeida[] | undefined) =>
      (l ?? []).map((d) => ({ state: d.estado, reason: d.motivo, decidedAt: d.momento.toISOString(), administratorName: nombres.get(d.administradorId) ?? null }));
    return leidas.map((l) => ({
      ...plantillaDeBeParaLaApi(l.plantilla, catalogo, estadoVigente(decisiones, l.plantilla.clave), l.versiones[0]?.administradorId ? 'VALIDATED' : 'PROPOSAL'),
      history: historia(decisiones.get(l.plantilla.clave)),
      content: contenidoDeLaPlantillaDeBe(l.plantilla),
      versions: l.versiones.map((v) => ({
        version: v.numero,
        name: v.nombre,
        recordedAt: v.momento.toISOString(),
        author: v.administradorId ? ('ADMINISTRATION' as const) : ('BE' as const),
        administratorName: v.administradorId ? (nombres.get(v.administradorId) ?? null) : null,
      })),
    }));
  }

  private auditar(cliente: Tx | PrismaService, operacion: string, resultado: 'EXITO' | 'RECHAZO', motivo: string | null, actorId: string, ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrar(
      { operacion, resultado, motivo, actorId, sujetoId: null, recursoTipo: RECURSO, recursoId: null, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
      cliente as Tx,
    );
  }
}
