import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  CAPACIDAD_RECETAS_EN_PLANTILLAS,
  CodigoDeError,
  comidasDeLaEstructura,
  CrearPlantillaNutricionalRequestSchema,
  EditarPlantillaRequestSchema,
  nombreNormalizadoDePlantilla,
  normalizarEstructura,
  NuevaVersionDePlantillaNutricionalRequestSchema,
  problemasDeBorrador,
  sinCantidades,
  type ContenidoDePlan,
  type EstructuraDePlanEntrada,
  type OrigenDePlantilla,
  type PlantillaNutricional,
  type ResumenDePlantillaNutricional,
  type ValidationIssue,
} from '@be/domain';
import { randomUUID } from 'node:crypto';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { leerConsultaDeLista, paginar } from '../http/paginacion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase, sinDuplicar } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { CatalogoService } from './catalogo.service';
import { EjecutorNutricional } from './ejecutor';
import { registrarEventoDeNutricion } from './eventos';
import { conOpcionesDeReceta, recetaAdaptada, recetasDelBorrador, recetasDelRecetario } from './opciones-de-receta';

type Tx = Prisma.TransactionClient;
const RECURSO = 'PlantillaDePlanNutricional';
const CASO_DE_USO = 'UC-P10';
const token = (n: number): string => `v${n}`;
const nombreTomado = (): ErrorDeApi => new ErrorDeApi(409, CodigoDeError.TEMPLATE_NAME_TAKEN, 'Ya tenés una plantilla con ese nombre.');
const UUID = /^[0-9a-f-]{36}$/i;

export type PlantillaFila = Prisma.PlantillaDePlanNutricionalGetPayload<{ include: { versiones: true } }>;

/**
 * PF-09 · DL-108 — Plantillas de plan de comidas del profesional (API-TPN-01 a 05), el mismo molde que las de
 * entrenamiento: propias (lo ajeno es 404 neutral; un asesorado o un profesional de otra área, 403), estructura con la
 * misma forma que API-NUT-07, validada como un borrador (forma y elementos del catálogo disponibles para este
 * profesional) y guardada tal como entró; las **cantidades** se quitan salvo pedido explícito (D-2 en nutrición: la
 * cantidad es de cada persona); nada del asesorado (D-5). Versiones inmutables; nombre único; `expectedVersion`.
 *
 * DL-258 (reemplaza a DL-119 en este punto): una opción puede citar una versión de receta propia o del Recetario de BE, con
 * la misma regla que el plan. Se guarda la cita, sin ítems, salvo que se hayan copiado adaptados; al leerla salen los
 * alimentos de una porción, y al aplicarla el plan la arma como cualquier opción de receta.
 */
@Injectable()
export class PlantillasNutricionalesService {
  constructor(
    private readonly ejecutor: EjecutorNutricional,
    private readonly catalogo: CatalogoService,
  ) {}

  // ─── API-TPN-01 ──────────────────────────────────────────────────────────
  crear(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPN-01',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: CrearPlantillaNutricionalRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const estructura = await this.estructuraVerificada(tx, actor.identidadId, pedido.structure, pedido.copyQuantities === true);
        if (pedido.origin) await this.exigirVersionDePlanPropia(tx, actor.identidadId, pedido.origin.planVersionId);
        await this.exigirNombreLibre(tx, actor.identidadId, pedido.name, null);
        const id = await this.crearConSuPrimeraVersion(
          tx,
          actor.identidadId,
          { nombre: pedido.name, descripcion: pedido.description ?? null, estructura, conCantidades: pedido.copyQuantities === true, origen: pedido.origin ?? null },
          procedencia,
        );
        return { estadoHttp: 201, cuerpo: { data: await this.leer(tx, actor.identidadId, id, ctx) }, sujetoId: null, recurso: { tipo: RECURSO, id } };
      },
    });
  }

  // ─── API-TPN-02 ──────────────────────────────────────────────────────────
  listar(actor: ActorAutenticado, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ data: ResumenDePlantillaNutricional[]; page: unknown }> {
    const consulta = leerConsultaDeLista(query, { state: ['ACTIVE', 'ARCHIVED'] });
    return this.ejecutor.leer({
      operacion: 'API-TPN-02',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const filas = await tx.plantillaDePlanNutricional.findMany({
          where: {
            profesionalId: actor.identidadId,
            ...(consulta.filtros.state ? { estado: consulta.filtros.state === 'ACTIVE' ? 'ACTIVA' : 'ARCHIVADA' } : {}),
            ...(consulta.cursor ? { OR: [{ momentoDeRegistro: { lt: consulta.cursor.momento } }, { momentoDeRegistro: consulta.cursor.momento, id: { lt: consulta.cursor.id } }] } : {}),
          },
          orderBy: [{ momentoDeRegistro: 'desc' }, { id: 'desc' }],
          take: consulta.limit + 1,
          include: { versiones: { orderBy: { numero: 'desc' }, take: 1 } },
        });
        const { pagina, page } = paginar(filas, consulta.limit);
        return { data: pagina.map((p) => resumenApi(p)), page };
      },
    });
  }

  // ─── API-TPN-03 ──────────────────────────────────────────────────────────
  consultar(actor: ActorAutenticado, templateId: string, ctx: ContextoDeSolicitud): Promise<{ data: PlantillaNutricional }> {
    const recurso = { tipo: RECURSO, id: templateId };
    return this.ejecutor.leer({
      operacion: 'API-TPN-03',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const fila = await this.propia(tx, actor.identidadId, templateId);
        if (!fila) throw this.ejecutor.noRevelable({ operacion: 'API-TPN-03', actorId: actor.identidadId, recurso }, ctx);
        return { data: await this.conElementos(tx, actor.identidadId, fila, ctx) };
      },
    });
  }

  // ─── API-TPN-04 ──────────────────────────────────────────────────────────
  nuevaVersion(actor: ActorAutenticado, templateId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: templateId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-TPN-04',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: NuevaVersionDePlantillaNutricionalRequestSchema,
      cuerpo,
      huellaExtra: { templateId },
      efecto: async (tx, pedido, procedencia) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const fila = await this.propia(tx, actor.identidadId, templateId);
        if (!fila) throw this.ejecutor.noRevelable({ operacion: 'API-TPN-04', actorId: actor.identidadId, recurso }, ctx);
        if (pedido.expectedVersion !== token(fila.version)) throw errores.conflictoDeVersion();
        if (fila.estado === 'ARCHIVADA') throw archivada();
        const estructura = await this.estructuraVerificada(tx, actor.identidadId, pedido.structure, pedido.copyQuantities === true);
        if (pedido.origin) await this.exigirVersionDePlanPropia(tx, actor.identidadId, pedido.origin.planVersionId);
        await this.agregarVersion(tx, actor.identidadId, fila, { estructura, conCantidades: pedido.copyQuantities === true, origen: pedido.origin ?? null }, procedencia);
        return { estadoHttp: 201, cuerpo: { data: await this.leer(tx, actor.identidadId, fila.id, ctx) }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-TPN-05 ──────────────────────────────────────────────────────────
  editar(actor: ActorAutenticado, templateId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: RECURSO, id: templateId };
    return this.ejecutor.escribir({
      operacion: 'API-TPN-05',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: EditarPlantillaRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        await this.catalogo.exigirProfesionalDeNutricion(tx, actor.identidadId);
        const fila = await this.propia(tx, actor.identidadId, templateId);
        if (!fila) throw this.ejecutor.noRevelable({ operacion: 'API-TPN-05', actorId: actor.identidadId, recurso }, ctx);
        if (pedido.expectedVersion !== token(fila.version)) throw errores.conflictoDeVersion();
        if (pedido.name !== undefined) await this.exigirNombreLibre(tx, actor.identidadId, pedido.name, fila.id);
        const momento = await momentoDeLaBase(tx);
        await this.avanzarVersion(tx, fila, {
          ...(pedido.name !== undefined ? { nombre: pedido.name, nombreNormalizado: nombreNormalizadoDePlantilla(pedido.name) } : {}),
          ...(pedido.description !== undefined ? { descripcion: pedido.description } : {}),
          ...(pedido.state !== undefined ? { estado: pedido.state === 'ACTIVE' ? ('ACTIVA' as const) : ('ARCHIVADA' as const) } : {}),
          momentoDeActualizacion: momento,
        });
        await this.evento(tx, 'PlantillaDePlanEditada', actor.identidadId, fila.id, procedencia, momento);
        return { estadoHttp: 200, cuerpo: { data: await this.leer(tx, actor.identidadId, fila.id, ctx) }, sujetoId: null, recurso };
      },
    });
  }

  /** La versión de plantilla que API-NUT-07 aplica con `fromTemplateVersionId`: propia y activa; ajena o inexistente, 404; archivada, 422. */
  async versionParaAplicar(tx: Tx, profesionalId: string, templateVersionId: string): Promise<{ plantillaId: string; versionId: string; estructura: EstructuraDePlanEntrada }> {
    const v = UUID.test(templateVersionId)
      ? await tx.versionDePlantillaDePlanNutricional.findUnique({ where: { id: templateVersionId }, include: { plantilla: { select: { id: true, profesionalId: true, estado: true } } } })
      : null;
    if (!v || v.plantilla.profesionalId !== profesionalId) throw errores.recursoNoEncontrado();
    if (v.plantilla.estado === 'ARCHIVADA') throw archivada();
    return { plantillaId: v.plantilla.id, versionId: v.id, estructura: v.estructura as unknown as EstructuraDePlanEntrada };
  }

  // ─── Lo que comparte con la preparación de una plantilla (DL-266) ────────────────────────────

  /** Crea la plantilla con su versión 1, con la estructura ya verificada: API-TPN-01 y API-TPN-12. Devuelve su identificador. */
  async crearConSuPrimeraVersion(tx: Tx, profesionalId: string, p: LoQueSeGuarda & { readonly nombre: string; readonly descripcion: string | null }, procedencia: unknown): Promise<string> {
    const momento = await momentoDeLaBase(tx);
    const plantilla = await sinDuplicar(
      tx.plantillaDePlanNutricional.create({
        data: { profesionalId, nombre: p.nombre, nombreNormalizado: nombreNormalizadoDePlantilla(p.nombre), descripcion: p.descripcion, momentoDeActualizacion: momento },
      }),
      nombreTomado,
    );
    await tx.versionDePlantillaDePlanNutricional.create({ data: datosDeLaVersion(plantilla.id, 1, profesionalId, p, procedencia) });
    await this.evento(tx, 'PlantillaDePlanCreada', profesionalId, plantilla.id, procedencia, momento);
    return plantilla.id;
  }

  /** Agrega la versión siguiente, con la estructura ya verificada: API-TPN-04 y API-TPN-12. */
  async agregarVersion(tx: Tx, profesionalId: string, fila: PlantillaFila, p: LoQueSeGuarda, procedencia: unknown): Promise<void> {
    const momento = await momentoDeLaBase(tx);
    await this.avanzarVersion(tx, fila, { momentoDeActualizacion: momento });
    const numero = (fila.versiones[0]?.numero ?? 0) + 1;
    await sinDuplicar(tx.versionDePlantillaDePlanNutricional.create({ data: datosDeLaVersion(fila.id, numero, profesionalId, p, procedencia) }), errores.conflictoDeVersion);
    await this.evento(tx, 'PlantillaDePlanVersionada', profesionalId, fila.id, procedencia, momento);
  }

  propia(tx: Tx, profesionalId: string, templateId: string): Promise<PlantillaFila | null> {
    if (!UUID.test(templateId)) return Promise.resolve(null);
    return tx.plantillaDePlanNutricional.findFirst({ where: { id: templateId, profesionalId }, include: { versiones: { orderBy: { numero: 'desc' }, take: 1 } } });
  }

  async leer(tx: Tx, profesionalId: string, templateId: string, ctx: ContextoDeSolicitud): Promise<PlantillaNutricional> {
    const fila = await this.propia(tx, profesionalId, templateId);
    if (!fila) throw errores.recursoNoEncontrado();
    return this.conElementos(tx, profesionalId, fila, ctx);
  }

  /**
   * El detalle con el nombre vigente de cada elemento del catálogo y su disponibilidad para este profesional. Una opción de
   * receta sale con los alimentos de su porción (DL-258): quien no sabe de recetas en plantillas muestra igual qué se come.
   */
  private async conElementos(tx: Tx, profesionalId: string, fila: PlantillaFila, ctx: ContextoDeSolicitud): Promise<PlantillaNutricional> {
    const base = plantillaApi(fila);
    const contenido = await contenidoDeLasComidas(tx, profesionalId, base.structure);
    const ids = [...new Set(idsDeCatalogo(contenido))];
    const disponibles = ids.length > 0 ? await this.catalogo.disponibles(tx, profesionalId, ids) : new Map();
    const items: PlantillaNutricional['items'] = {};
    for (const [id, e] of disponibles) items[id] = { name: e.name, available: true };
    const structure = conLosAlimentosDeLasRecetas(base.structure, contenido);
    if (!ctx.capacidades.has(CAPACIDAD_RECETAS_EN_PLANTILLAS)) return { ...base, structure, items };
    return { ...base, structure, items, recipes: await recetasCitadas(tx, contenido) };
  }

  /** Valida como un borrador (forma y elementos disponibles) y devuelve la estructura que se guarda: sin cantidades salvo pedido. */
  private async estructuraVerificada(tx: Tx, profesionalId: string, entrada: EstructuraDePlanEntrada, conCantidades: boolean): Promise<EstructuraDePlanEntrada> {
    const guardar = conCantidades ? entrada : sinCantidades(entrada);
    // DL-258: la misma regla que el plan (una receta propia o del Recetario de BE, con una porción que se puede prescribir).
    const contenido = await contenidoDeLasComidas(tx, profesionalId, guardar);
    const disponibles = await this.catalogo.disponibles(tx, profesionalId, idsDeCatalogo(contenido));
    const problemas: ValidationIssue[] = problemasDeBorrador(contenido, new Set(disponibles.keys()));
    if (problemas.length > 0) throw new ErrorDeApi(422, CodigoDeError.VALIDATION_FAILED, 'Hay elementos de la plantilla que no se pueden guardar.', { issues: problemas });
    return sinRepetirLaPorcion(guardar, contenido);
  }

  private async exigirVersionDePlanPropia(tx: Tx, profesionalId: string, planVersionId: string): Promise<void> {
    const v = UUID.test(planVersionId) ? await tx.versionDePlanNutricional.findUnique({ where: { id: planVersionId }, select: { estado: true, plan: { select: { profesionalId: true } } } }) : null;
    // Una versión descartada no existe para nadie: como origen, el mismo rechazo que una inexistente (TB-47).
    if (!v || v.estado === 'DESCARTADA' || v.plan.profesionalId !== profesionalId) throw errores.validacionFallida([{ code: 'TEMPLATE_ORIGIN_NOT_OWN', path: 'origin.planVersionId' }]);
  }

  async exigirNombreLibre(tx: Tx, profesionalId: string, nombre: string, salvoId: string | null): Promise<void> {
    const existente = await tx.plantillaDePlanNutricional.findUnique({ where: { profesionalId_nombreNormalizado: { profesionalId, nombreNormalizado: nombreNormalizadoDePlantilla(nombre) } }, select: { id: true } });
    if (existente && existente.id !== salvoId) throw nombreTomado();
  }

  /** Como en entrenamiento: escribe solo si la plantilla sigue en la versión leída (si no, 409), y el nombre lo decide la base. */
  private async avanzarVersion(tx: Tx, fila: PlantillaFila, data: Prisma.PlantillaDePlanNutricionalUpdateManyMutationInput): Promise<void> {
    const r = await sinDuplicar(tx.plantillaDePlanNutricional.updateMany({ where: { id: fila.id, version: fila.version }, data: { ...data, version: { increment: 1 } } }), nombreTomado);
    if (r.count === 0) throw errores.conflictoDeVersion();
  }

  private evento(tx: Tx, tipo: 'PlantillaDePlanCreada' | 'PlantillaDePlanVersionada' | 'PlantillaDePlanEditada', actorId: string, plantillaId: string, procedencia: unknown, momento: Date): Promise<void> {
    return registrarEventoDeNutricion(tx, {
      tipo,
      profesionalId: actorId,
      asesoradoId: null,
      recurso: { tipo: RECURSO, id: plantillaId },
      estadoPrevio: null,
      estadoPosterior: null,
      actorId,
      procedencia: procedencia as Parameters<typeof registrarEventoDeNutricion>[1]['procedencia'],
      momento,
    });
  }
}

/** Lo que lleva una versión, con la estructura ya verificada. */
export interface LoQueSeGuarda {
  readonly estructura: EstructuraDePlanEntrada;
  readonly conCantidades: boolean;
  readonly origen: OrigenDePlantilla | null;
}

const datosDeLaVersion = (plantillaId: string, numero: number, autorId: string, p: LoQueSeGuarda, procedencia: unknown) => ({
  plantillaId,
  numero,
  estructura: p.estructura as unknown as Prisma.InputJsonValue,
  cantidades: p.conCantidades ? ('COPIADAS' as const) : ('NO_COPIADAS' as const),
  ...(p.origen ? { origen: p.origen as unknown as Prisma.InputJsonValue } : {}),
  autorId,
  procedencia: procedencia as Prisma.InputJsonValue,
});

/** La estructura normalizada, con las opciones de receta resueltas en los alimentos de una porción. */
export const contenidoDeLasComidas = (tx: Tx, profesionalId: string, estructura: EstructuraDePlanEntrada): Promise<ContenidoDePlan> =>
  conOpcionesDeReceta(tx, profesionalId, estructura, normalizarEstructura(estructura, randomUUID));

/** Por versión citada, la receta y de dónde es. */
export async function recetasCitadas(tx: Tx, contenido: ContenidoDePlan): Promise<NonNullable<PlantillaNutricional['recipes']>> {
  const citadas = await recetasDelBorrador(tx, contenido);
  const delRecetario = await recetasDelRecetario(tx, [...citadas.values()].map((r) => r.recipeId));
  const recipes: NonNullable<PlantillaNutricional['recipes']> = {};
  for (const [id, r] of citadas) recipes[id] = { ...r, origin: delRecetario.has(r.recipeId) ? 'BE_RECIPE_BOOK' : 'OWN' };
  return recipes;
}

const archivada = (): ErrorDeApi => new ErrorDeApi(422, CodigoDeError.TEMPLATE_ARCHIVED, 'Esa plantilla está archivada: reactivala para usarla.');

function resumenApi(p: PlantillaFila): ResumenDePlantillaNutricional {
  const v = p.versiones[0];
  if (!v) throw new Error(`Plantilla ${p.id} sin versiones`);
  const estructura = v.estructura as unknown as EstructuraDePlanEntrada;
  return {
    templateId: p.id,
    versionId: v.id,
    versionNumber: v.numero,
    version: token(p.version),
    name: p.nombre,
    description: p.descripcion,
    state: p.estado === 'ACTIVA' ? 'ACTIVE' : 'ARCHIVED',
    copiedQuantities: v.cantidades === 'COPIADAS',
    origin: (v.origen as OrigenDePlantilla | null) ?? null,
    mealCount: comidasDeLaEstructura(estructura),
    createdAt: p.momentoDeRegistro.toISOString(),
    updatedAt: p.momentoDeActualizacion.toISOString(),
  };
}

function plantillaApi(p: PlantillaFila): PlantillaNutricional {
  const v = p.versiones[0];
  return { ...resumenApi(p), structure: (v?.estructura as unknown as EstructuraDePlanEntrada) ?? { dayTypes: [] }, items: {} };
}

/** Cambia los ítems de las opciones de receta de una estructura; `contenido` es la misma estructura, resuelta: se corresponden por posición. */
function enLasOpcionesDeReceta(
  estructura: EstructuraDePlanEntrada,
  contenido: ContenidoDePlan,
  itemsDe: (deEntrada: OpcionDeEntrada, resuelta: OpcionResuelta) => OpcionDeEntrada['items'],
): EstructuraDePlanEntrada {
  return {
    dayTypes: estructura.dayTypes.map((d, i) => ({
      ...d,
      meals: d.meals.map((m, j) => ({ ...m, options: m.options.map((o, k) => (o.recipeVersionId ? { ...o, items: itemsDe(o, contenido.dayTypes[i]!.meals[j]!.options[k]!) } : o)) })),
    })),
  };
}
type OpcionDeEntrada = EstructuraDePlanEntrada['dayTypes'][number]['meals'][number]['options'][number];
type OpcionResuelta = ContenidoDePlan['dayTypes'][number]['meals'][number]['options'][number];

/** Lo que se guarda: una opción que es la porción de su receta queda como la cita sola, sin una copia de sus ítems. */
export const sinRepetirLaPorcion = (estructura: EstructuraDePlanEntrada, contenido: ContenidoDePlan): EstructuraDePlanEntrada =>
  enLasOpcionesDeReceta(estructura, contenido, (o, resuelta) => (recetaAdaptada(resuelta) ? o.items : []));

/** Lo que se lee: la cita con los alimentos de una porción. Una opción adaptada ya trae los suyos. */
export const conLosAlimentosDeLasRecetas = (estructura: EstructuraDePlanEntrada, contenido: ContenidoDePlan): EstructuraDePlanEntrada =>
  enLasOpcionesDeReceta(estructura, contenido, (o, resuelta) =>
    o.items.length > 0 ? o.items : resuelta.items.map((it) => ({ catalogItemId: it.catalogItemId, quantity: it.quantity, preparationState: it.preparationState, note: it.note })),
  );

/** Los `catalogItemId` que un contenido normalizado referencia (la misma regla que el servicio de planes). */
export const idsDeCatalogo = (c: ContenidoDePlan): string[] => c.dayTypes.flatMap((d) => d.meals.flatMap((m) => m.options.flatMap((o) => o.items.map((i) => i.catalogItemId))));
