import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  AbrirPreparacionDePlantillaRequestSchema,
  CodigoDeError,
  CodigoDeProblemaDeLaPlantillaDeComidas as Problema,
  COMIDAS_EN_BLANCO,
  comidasConIdentificadores,
  comidasDeLaEstructura,
  comidasParaCompletarAlAdaptar,
  comidasSinCambios,
  CrearPreparacionDePlantillaRequestSchema,
  GuardarPreparacionDePlantillaDeComidasRequestSchema,
  nombreNormalizadoDePlantilla,
  problemasDeBorrador,
  problemasParaGuardarLaPlantillaDeComidas,
  sinCantidades,
  VersionDeLaPreparacionRequestSchema,
  type EstructuraDePlanEntrada,
  type PreparacionDePlantillaDeComidas,
  type ResumenDePreparacionDePlantillaDeComidas,
  type RevisionDePreparacion,
  type ValidationIssue,
} from '@be/domain';
import { randomUUID } from 'node:crypto';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { leerConsultaDeLista, paginar } from '../http/paginacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { CatalogoService } from './catalogo.service';
import { EjecutorNutricional, esUuid } from './ejecutor';
import { conLosAlimentosDeLasRecetas, contenidoDeLasComidas, idsDeCatalogo, PlantillasNutricionalesService, recetasCitadas, sinRepetirLaPorcion } from './plantillas.service';

type Tx = Prisma.TransactionClient;
const RECURSO = 'PreparacionDePlantillaNutricional';
const RECURSO_DE_LA_PLANTILLA = 'PlantillaDePlanNutricional';
const CASO_DE_USO = 'UC-P10';
const token = (n: number): string => `v${n}`;
const MAXIMO_DEL_NOMBRE = 120;

const INCLUIR = { plantilla: { select: { nombre: true, descripcion: true, estado: true } }, versionBase: { select: { numero: true } } } as const;
type PreparacionFila = Prisma.PreparacionDePlantillaNutricionalGetPayload<{ include: typeof INCLUIR }>;

const archivada = (): ErrorDeApi => new ErrorDeApi(422, CodigoDeError.TEMPLATE_ARCHIVED, 'Esa plantilla está archivada: reactivala para cambiarla.');

/**
 * DL-266 — La preparación de una plantilla de comidas, sin persona (API-TPN-06 a 13). El mismo molde que la de entrenamiento
 * (`PreparacionesDePlantillaService`, DL-182):
 *
 * - **Es del profesional y de nadie más:** lo ajeno responde 404, sin distinguirlo de lo inexistente.
 * - **No toca ninguna versión mientras se prepara.** El autoguardado valida la estructura como el borrador de un plan. Un
 *   alimento que ya estaba y dejó de estar disponible se conserva, y lo dice la revisión; uno que se suma ahora tiene que
 *   estarlo. Guardar crea la plantilla o la versión siguiente con las escrituras de `PlantillasNutricionalesService`.
 * - **Concurrencia:** `expectedVersion` y la condición en la base. De dos escrituras con la misma versión, una sola; la otra,
 *   409. Abrir la de una plantilla bloquea la plantilla: dos «Editar» a la vez dan la misma preparación.
 * - **Las cantidades escritas se conservan** en la preparación; el interruptor decide si van a la versión (D-2 de DL-108).
 */
@Injectable()
export class PreparacionesDePlantillaDeComidasService {
  constructor(
    private readonly ejecutor: EjecutorNutricional,
    private readonly catalogo: CatalogoService,
    private readonly plantillas: PlantillasNutricionalesService,
  ) {}

  // ─── API-TPN-06 ──────────────────────────────────────────────────────────
  crear(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPN-06',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: CrearPreparacionDePlantillaRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        let partida: Pick<Prisma.PreparacionDePlantillaNutricionalUncheckedCreateInput, 'nombre' | 'descripcion' | 'cantidades'> & { estructura: EstructuraDePlanEntrada } = { estructura: COMIDAS_EN_BLANCO };
        if (pedido.fromTemplateVersionId) {
          // «Desde una existente» es una copia: otra plantilla, con su propio nombre. Una archivada también se copia.
          const id = pedido.fromTemplateVersionId;
          const v = esUuid(id)
            ? await tx.versionDePlantillaDePlanNutricional.findUnique({ where: { id }, include: { plantilla: { select: { profesionalId: true, nombre: true, descripcion: true } } } })
            : null;
          if (!v || v.plantilla.profesionalId !== actor.identidadId) {
            throw this.ejecutor.noRevelable({ operacion: 'API-TPN-06', actorId: actor.identidadId, recurso: { tipo: 'VersionDePlantillaDePlanNutricional', id } }, ctx);
          }
          partida = { estructura: v.estructura as unknown as EstructuraDePlanEntrada, nombre: nombreDeLaCopia(v.plantilla.nombre), descripcion: v.plantilla.descripcion, cantidades: v.cantidades };
        }
        const fila = await tx.preparacionDePlantillaNutricional.create({
          data: {
            ...partida,
            profesionalId: actor.identidadId,
            estructura: aColumna(comidasConIdentificadores(partida.estructura, randomUUID)),
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
            momentoDeActualizacion: await momentoDeLaBase(tx),
          },
          include: INCLUIR,
        });
        return { estadoHttp: 201, cuerpo: { data: await this.conElementos(tx, actor.identidadId, fila) }, sujetoId: null, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-TPN-07 ──────────────────────────────────────────────────────────
  abrir(actor: ActorAutenticado, templateId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO_DE_LA_PLANTILLA, id: templateId };
    return this.ejecutor.escribir({
      operacion: 'API-TPN-07',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: AbrirPreparacionDePlantillaRequestSchema,
      cuerpo: cuerpo ?? {},
      efecto: async (tx, _pedido, procedencia) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const encontrada = await this.plantillas.propia(tx, actor.identidadId, templateId);
        if (!encontrada) throw this.ejecutor.noRevelable({ operacion: 'API-TPN-07', actorId: actor.identidadId, recurso }, ctx);
        // Una por plantilla. La plantilla bloqueada ordena dos «Editar» a la vez: el segundo encuentra la del primero.
        await tx.$queryRaw`SELECT 1 FROM "plantilla_de_plan_nutricional" WHERE "id" = ${encontrada.id}::uuid FOR NO KEY UPDATE`;
        const existente = await tx.preparacionDePlantillaNutricional.findUnique({ where: { plantillaId: encontrada.id }, include: INCLUIR });
        if (existente) return { estadoHttp: 200, cuerpo: { data: await this.conElementos(tx, actor.identidadId, existente) }, sujetoId: null, recurso: { tipo: RECURSO, id: existente.id } };
        // Se lee de nuevo ya bloqueada: mientras se esperaba pudo archivarse o recibir una versión.
        const plantilla = await this.plantillas.propia(tx, actor.identidadId, encontrada.id);
        if (plantilla?.estado === 'ARCHIVADA') throw archivada();
        const vigente = plantilla?.versiones[0];
        if (!vigente) throw new Error(`Plantilla ${encontrada.id} sin versiones`);
        const fila = await tx.preparacionDePlantillaNutricional.create({
          data: {
            profesionalId: actor.identidadId,
            plantillaId: encontrada.id,
            versionBaseId: vigente.id,
            estructura: aColumna(comidasConIdentificadores(vigente.estructura as unknown as EstructuraDePlanEntrada, randomUUID)),
            cantidades: vigente.cantidades,
            procedencia: procedencia as unknown as Prisma.InputJsonValue,
            momentoDeActualizacion: await momentoDeLaBase(tx),
          },
          include: INCLUIR,
        });
        return { estadoHttp: 201, cuerpo: { data: await this.conElementos(tx, actor.identidadId, fila) }, sujetoId: null, recurso: { tipo: RECURSO, id: fila.id } };
      },
    });
  }

  // ─── API-TPN-08 ──────────────────────────────────────────────────────────
  listar(actor: ActorAutenticado, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ data: ResumenDePreparacionDePlantillaDeComidas[]; page: unknown }> {
    const consulta = leerConsultaDeLista(query, {});
    return this.ejecutor.leer({
      operacion: 'API-TPN-08',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const filas = await tx.preparacionDePlantillaNutricional.findMany({
          where: {
            profesionalId: actor.identidadId,
            ...(consulta.cursor ? { OR: [{ momentoDeRegistro: { lt: consulta.cursor.momento } }, { momentoDeRegistro: consulta.cursor.momento, id: { lt: consulta.cursor.id } }] } : {}),
          },
          orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }],
          take: consulta.limit + 1,
          include: INCLUIR,
        });
        const { pagina, page } = paginar(filas, consulta.limit);
        return { data: pagina.map(resumenApi), page };
      },
    });
  }

  // ─── API-TPN-09 ──────────────────────────────────────────────────────────
  consultar(actor: ActorAutenticado, draftId: string, ctx: ContextoDeSolicitud): Promise<{ data: PreparacionDePlantillaDeComidas }> {
    const recurso = { tipo: RECURSO, id: draftId };
    return this.ejecutor.leer({
      operacion: 'API-TPN-09',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => ({ data: await this.conElementos(tx, actor.identidadId, await this.exigida(tx, 'API-TPN-09', actor, draftId, ctx)) }),
    });
  }

  // ─── API-TPN-10 ──────────────────────────────────────────────────────────
  guardar(actor: ActorAutenticado, draftId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: draftId };
    return this.ejecutor.escribir({
      operacion: 'API-TPN-10',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: GuardarPreparacionDePlantillaDeComidasRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const fila = await this.exigida(tx, 'API-TPN-10', actor, draftId, ctx, pedido.expectedVersion);
        // El nombre y la descripción de una plantilla existente son de la plantilla (API-TPN-05), no de sus cambios.
        if (fila.plantillaId !== null && (pedido.name !== undefined || pedido.description !== undefined)) {
          throw errores.validacionFallida([{ code: 'TEMPLATE_METADATA_NOT_IN_DRAFT', path: pedido.name !== undefined ? 'name' : 'description' }]);
        }
        const estructura = await this.estructuraParaPreparar(tx, actor.identidadId, estructuraDe(fila), pedido.structure);
        // La condición en la base: de dos guardados con la misma versión, el segundo espera la fila y ya no la encuentra.
        const r = await tx.preparacionDePlantillaNutricional.updateMany({
          where: { id: fila.id, version: fila.version },
          data: {
            estructura: aColumna(estructura),
            ...(pedido.name !== undefined ? { nombre: pedido.name || null } : {}),
            ...(pedido.description !== undefined ? { descripcion: pedido.description || null } : {}),
            ...(pedido.copyQuantities !== undefined ? { cantidades: pedido.copyQuantities ? ('COPIADAS' as const) : ('NO_COPIADAS' as const) } : {}),
            version: { increment: 1 },
            momentoDeActualizacion: await momentoDeLaBase(tx),
          },
        });
        if (r.count === 0) throw errores.conflictoDeVersion();
        const guardada = await tx.preparacionDePlantillaNutricional.findUniqueOrThrow({ where: { id: fila.id }, include: INCLUIR });
        return { estadoHttp: 200, cuerpo: { data: await this.conElementos(tx, actor.identidadId, guardada) }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-TPN-11 ──────────────────────────────────────────────────────────
  /** Revisar no guarda nada y no es un estado: 200 aunque haya problemas. */
  revisar(actor: ActorAutenticado, draftId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: draftId };
    return this.ejecutor.escribir({
      operacion: 'API-TPN-11',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: VersionDeLaPreparacionRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const fila = await this.exigida(tx, 'API-TPN-11', actor, draftId, ctx, pedido.expectedVersion);
        const { issues, toComplete } = await this.revision(tx, actor.identidadId, fila);
        const data: RevisionDePreparacion = { valid: issues.length === 0, version: token(fila.version), issues, toComplete };
        return { estadoHttp: 200, cuerpo: { data }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-TPN-12 ──────────────────────────────────────────────────────────
  publicar(actor: ActorAutenticado, draftId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPN-12',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: RECURSO, id: draftId },
      clave,
      esquema: VersionDeLaPreparacionRequestSchema,
      cuerpo,
      huellaExtra: { draftId },
      efecto: async (tx, pedido, procedencia) => {
        const fila = await this.exigida(tx, 'API-TPN-12', actor, draftId, ctx, pedido.expectedVersion);
        // La preparación queda tomada por este pedido: otro guardado o un autoguardado con la misma versión espera y da 409.
        const tomada = await tx.preparacionDePlantillaNutricional.updateMany({ where: { id: fila.id, version: fila.version }, data: { version: { increment: 1 } } });
        if (tomada.count === 0) throw errores.conflictoDeVersion();
        // La plantilla tiene que seguir en la versión de la que partió esta preparación: un conflicto se dice antes que todo lo demás.
        const plantilla = fila.plantillaId === null ? null : await this.plantillas.propia(tx, actor.identidadId, fila.plantillaId);
        if (fila.plantillaId !== null && !plantilla) throw errores.recursoNoEncontrado();
        if (plantilla && plantilla.versiones[0]?.id !== fila.versionBaseId) throw errores.conflictoDeVersion();
        const { issues } = await this.revision(tx, actor.identidadId, fila);
        // El nombre tomado y la plantilla archivada tienen su código propio, como en API-TPN-01 y 04.
        if (issues.some((x) => x.code === Problema.TEMPLATE_ARCHIVED)) throw archivada();
        const impiden = issues.filter((x) => x.code !== Problema.TEMPLATE_NAME_TAKEN);
        if (impiden.length > 0) throw new ErrorDeApi(422, CodigoDeError.OPERATION_NOT_READY, 'Hay elementos por corregir antes de guardar la plantilla.', { issues: impiden });
        const version = { ...loQueIriaALaVersion(fila), origen: null };
        let plantillaId = plantilla?.id;
        if (plantilla) await this.plantillas.agregarVersion(tx, actor.identidadId, plantilla, version, procedencia);
        else {
          const nombre = (fila.nombre ?? '').trim();
          await this.plantillas.exigirNombreLibre(tx, actor.identidadId, nombre, null);
          plantillaId = await this.plantillas.crearConSuPrimeraVersion(tx, actor.identidadId, { ...version, nombre, descripcion: fila.descripcion }, procedencia);
        }
        await tx.preparacionDePlantillaNutricional.delete({ where: { id: fila.id } });
        return { estadoHttp: 201, cuerpo: { data: await this.plantillas.leer(tx, actor.identidadId, plantillaId!, ctx) }, sujetoId: null, recurso: { tipo: RECURSO_DE_LA_PLANTILLA, id: plantillaId! } };
      },
    });
  }

  // ─── API-TPN-13 ──────────────────────────────────────────────────────────
  descartar(actor: ActorAutenticado, draftId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: draftId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPN-13',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: VersionDeLaPreparacionRequestSchema,
      cuerpo,
      huellaExtra: { draftId },
      efecto: async (tx, pedido) => {
        const fila = await this.exigida(tx, 'API-TPN-13', actor, draftId, ctx, pedido.expectedVersion);
        const r = await tx.preparacionDePlantillaNutricional.deleteMany({ where: { id: fila.id, version: fila.version } });
        if (r.count === 0) throw errores.conflictoDeVersion();
        return { estadoHttp: 200, cuerpo: { data: { draftId: fila.id, discardedAt: (await momentoDeLaBase(tx)).toISOString() } }, sujetoId: null, recurso };
      },
    });
  }

  // ─── Apoyo ───────────────────────────────────────────────────────────────

  /** La preparación propia, para un profesional de Nutrición y, si se pide, en la versión que tiene a la vista. */
  private async exigida(tx: Tx, operacion: string, actor: ActorAutenticado, draftId: string, ctx: ContextoDeSolicitud, versionEsperada?: string): Promise<PreparacionFila> {
    await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
    const fila = esUuid(draftId) ? await tx.preparacionDePlantillaNutricional.findFirst({ where: { id: draftId, profesionalId: actor.identidadId }, include: INCLUIR }) : null;
    if (!fila) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso: { tipo: RECURSO, id: draftId } }, ctx);
    if (versionEsperada !== undefined && versionEsperada !== token(fila.version)) throw errores.conflictoDeVersion();
    return fila;
  }

  /**
   * La estructura que se guarda en la preparación: con sus identificadores y validada como el borrador de un plan. Un alimento
   * que la preparación **ya** citaba y dejó de estar disponible se conserva (NUA-D17); uno que se suma ahora tiene que estarlo.
   */
  private async estructuraParaPreparar(tx: Tx, profesionalId: string, anterior: EstructuraDePlanEntrada, entrada: EstructuraDePlanEntrada): Promise<EstructuraDePlanEntrada> {
    const estructura = comidasConIdentificadores(entrada, randomUUID);
    const contenido = await contenidoDeLasComidas(tx, profesionalId, estructura);
    const ids = idsDeCatalogo(contenido);
    const disponibles = await this.catalogo.disponibles(tx, profesionalId, ids);
    const yaCitados = new Set(idsDeCatalogo(await contenidoDeLasComidas(tx, profesionalId, anterior)));
    const problemas = problemasDeBorrador(contenido, new Set([...disponibles.keys(), ...ids.filter((id) => yaCitados.has(id))]));
    if (problemas.length > 0) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Hay elementos de la plantilla que no se pueden guardar.', { issues: problemas });
    return sinRepetirLaPorcion(estructura, contenido);
  }

  /** Lo que impide guardar la plantilla y lo que queda para completar al adaptarla. Sin las reglas que dependen de una persona. */
  private async revision(tx: Tx, profesionalId: string, fila: PreparacionFila): Promise<{ issues: ValidationIssue[]; toComplete: ValidationIssue[] }> {
    const estructura = estructuraDe(fila);
    const contenido = await contenidoDeLasComidas(tx, profesionalId, estructura);
    const disponibles = await this.catalogo.disponibles(tx, profesionalId, idsDeCatalogo(contenido));
    const nueva = fila.plantillaId === null;
    const nombre = nueva ? (fila.nombre ?? '') : (fila.plantilla?.nombre ?? '');
    const issues: ValidationIssue[] = [...problemasParaGuardarLaPlantillaDeComidas({ nueva, nombre, estructura }), ...problemasDeBorrador(contenido, new Set(disponibles.keys()))];
    if (nueva && nombre.trim() !== '') {
      const existente = await tx.plantillaDePlanNutricional.findUnique({ where: { profesionalId_nombreNormalizado: { profesionalId, nombreNormalizado: nombreNormalizadoDePlantilla(nombre) } }, select: { id: true } });
      if (existente) issues.push({ code: Problema.TEMPLATE_NAME_TAKEN, path: 'name' });
    }
    if (!nueva && fila.versionBaseId) {
      // No se guarda una versión igual a la de base.
      const base = await tx.versionDePlantillaDePlanNutricional.findUnique({ where: { id: fila.versionBaseId }, select: { estructura: true, cantidades: true } });
      const iria = loQueIriaALaVersion(fila);
      if (base && comidasSinCambios({ estructura: base.estructura as unknown as EstructuraDePlanEntrada, conCantidades: base.cantidades === 'COPIADAS' }, { estructuraQueIria: iria.estructura, conCantidades: iria.conCantidades })) {
        issues.push({ code: Problema.TEMPLATE_UNCHANGED, path: 'dayTypes' });
      }
    }
    if (!nueva && fila.plantilla?.estado === 'ARCHIVADA') issues.push({ code: Problema.TEMPLATE_ARCHIVED, path: 'templateId' });
    return { issues, toComplete: comidasParaCompletarAlAdaptar(contenido) };
  }

  /** La preparación con el nombre y la disponibilidad de cada alimento, y las recetas que cita. */
  private async conElementos(tx: Tx, profesionalId: string, fila: PreparacionFila): Promise<PreparacionDePlantillaDeComidas> {
    const estructura = estructuraDe(fila);
    const contenido = await contenidoDeLasComidas(tx, profesionalId, estructura);
    const ids = idsDeCatalogo(contenido);
    const items: PreparacionDePlantillaDeComidas['items'] = {};
    for (const [id, e] of await this.catalogo.retirados(tx, profesionalId, ids)) items[id] = { name: e.name, available: false };
    for (const [id, e] of await this.catalogo.disponibles(tx, profesionalId, ids)) items[id] = { name: e.name, available: true };
    return { ...resumenApi(fila), structure: conLosAlimentosDeLasRecetas(estructura, contenido), items, recipes: await recetasCitadas(tx, contenido) };
  }
}

/** El nombre sugerido de una copia: «Semana tipo · copia», sin pasar el tope del contrato. */
function nombreDeLaCopia(nombre: string): string {
  const sufijo = ' · copia';
  return `${nombre.slice(0, MAXIMO_DEL_NOMBRE - sufijo.length).trimEnd()}${sufijo}`;
}

const estructuraDe = (fila: PreparacionFila): EstructuraDePlanEntrada => fila.estructura as unknown as EstructuraDePlanEntrada;
const aColumna = (e: EstructuraDePlanEntrada): Prisma.InputJsonValue => e as unknown as Prisma.InputJsonValue;

/** Lo que iría a la versión al guardarla: la estructura, sin cantidades si el interruptor está apagado (D-2 de DL-108). */
function loQueIriaALaVersion(fila: PreparacionFila): { readonly estructura: EstructuraDePlanEntrada; readonly conCantidades: boolean } {
  const conCantidades = fila.cantidades === 'COPIADAS';
  return { estructura: conCantidades ? estructuraDe(fila) : sinCantidades(estructuraDe(fila)), conCantidades };
}

function resumenApi(fila: PreparacionFila): ResumenDePreparacionDePlantillaDeComidas {
  const nueva = fila.plantillaId === null;
  return {
    draftId: fila.id,
    templateId: fila.plantillaId,
    baseVersionId: fila.versionBaseId,
    baseVersionNumber: fila.versionBase?.numero ?? null,
    version: token(fila.version),
    name: nueva ? (fila.nombre ?? '') : (fila.plantilla?.nombre ?? ''),
    description: nueva ? fila.descripcion : (fila.plantilla?.descripcion ?? null),
    templateState: nueva ? null : fila.plantilla?.estado === 'ARCHIVADA' ? 'ARCHIVED' : 'ACTIVE',
    copyQuantities: fila.cantidades === 'COPIADAS',
    mealCount: comidasDeLaEstructura(estructuraDe(fila)),
    createdAt: fila.momentoDeRegistro.toISOString(),
    updatedAt: fila.momentoDeActualizacion.toISOString(),
  };
}
