import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  CambiarGimnasioRequestSchema,
  CambiarMaquinaRequestSchema,
  CodigoDeError,
  CodigoDeMaquinaSchema,
  elSalonGuardado,
  GuardarSalonRequestSchema,
  LARGO_DEL_CODIGO_DE_MAQUINA,
  LETRAS_DEL_CODIGO_DE_MAQUINA,
  loQueVeQuienEscanea,
  NombrarGimnasioRequestSchema,
  SIN_SALON,
  SumarMaquinasRequestSchema,
  TOPES_DE_LAS_MAQUINAS,
  type Gimnasio,
  type Maquina,
  type MaquinaEnElSalonResponse,
  type MaquinaPublicaResponse,
  type MaquinasDelGimnasio,
  type PlanoParaQuienEscanea,
  type Salon,
  type SalonGuardado,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { ejercicioVisible } from '../entrenamiento/catalogo.service';
import { zonasDeEjercicios } from '../entrenamiento/catalogo-visual';
import { EjecutorDeEntrenamiento, esUuid } from '../entrenamiento/ejecutor';
import { imagenesDeEjercicios } from '../entrenamiento/lectura-por-serie';
import { exigirProfesionalDeEntrenamiento } from '../entrenamiento/profesional-de-entrenamiento';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { MediosService } from '../medios/medios.service';
import { ofreceDemostracion } from '../plataforma/catalogo-de-demostracion';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { conReintento, momentoDeLaBase } from '../prisma/concurrencia';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { token } from '../vinculo/lectura';

type Tx = Prisma.TransactionClient;

const CASO_DE_USO = 'DL-272';
const CASO_DEL_SALON = 'DL-273';
const GIMNASIO = 'Gimnasio';
const MAQUINA = 'MaquinaDeGimnasio';
const SALON = 'SalonDeGimnasio';

/** Lo mismo que devuelve la base: los identificadores en minúscula y sin el «menos cero», que JSON no guarda. */
const comoSeGuarda = (plan: Salon): Salon => JSON.parse(JSON.stringify({ ...plan, eq: plan.eq.map((q) => (q.maq ? { ...q, maq: q.maq.toLowerCase() } : q)) })) as Salon;

/** Cómo se llama en la base lo que se eligió del plano. */
const EL_PLANO = { HIDDEN: 'OCULTO', VISIBLE: 'A_LA_VISTA' } as const satisfies Record<PlanoParaQuienEscanea, string>;

/** Al azar y no en orden: el código de una máquina no dice cuál es el de otra. */
const codigoNuevo = (): string => Array.from({ length: LARGO_DEL_CODIGO_DE_MAQUINA }, () => LETRAS_DEL_CODIGO_DE_MAQUINA[randomInt(LETRAS_DEL_CODIGO_DE_MAQUINA.length)]).join('');

/**
 * DL-272 — Las máquinas de un gimnasio (API-MAQ-01 a 08) y, desde DL-273, su salón en 3D (09 a 11).
 * - **Administrar no es ver la salud** (DL-268): acá no hay ninguna persona. De cada máquina se sabe qué se hace en ella y cuántas
 *   veces se abrió su página, por día. Ni quién, ni desde dónde: la tabla no tiene dónde guardarlo.
 * - **Un gimnasio es de quien lo carga.** Ajeno o inexistente, el mismo 404.
 * - **Lo que se ve al escanear es público,** así que solo van ejercicios del catálogo de todos, con la foto que curó BE. Del salón, cuál
 *   es esa máquina y dónde hay otros equipos: ni qué máquinas son, ni sus códigos, ni sus cuentas. Y solo si el gimnasio eligió mostrarlo.
 * - **El salón se guarda contra la versión que se vio:** si otra persona guardó en el medio, no se pisa.
 */
@Injectable()
export class MaquinasService {
  private readonly registro = new Logger('Maquinas');
  private readonly ofrece: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ejecutor: EjecutorDeEntrenamiento,
    private readonly medios: MediosService,
    @Inject(ENTORNO) entorno: Entorno,
  ) {
    this.ofrece = ofreceDemostracion(entorno);
  }

  // ─── API-MAQ-01 ────────────────────────────────────────────────────────────────────────────
  listar(actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<{ data: Gimnasio[] }> {
    return this.ejecutor.leer({
      operacion: 'API-MAQ-01',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        await exigirProfesionalDeEntrenamiento(tx, actor.identidadId);
        return { data: await this.gimnasios(tx, { responsableId: actor.identidadId }) };
      },
    });
  }

  // ─── API-MAQ-02 ────────────────────────────────────────────────────────────────────────────
  crear(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-MAQ-02',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: NombrarGimnasioRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        await exigirProfesionalDeEntrenamiento(tx, actor.identidadId);
        // Dos altas a la vez contarían lo mismo: se ordenan, y el tope se respeta.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`gimnasios|${actor.identidadId}`}, 0))`;
        if ((await tx.gimnasio.count({ where: { responsableId: actor.identidadId } })) >= TOPES_DE_LAS_MAQUINAS.gimnasios) throw errores.validacionFallida([{ code: 'TOO_MANY_GYMS', path: '(body)' }]);
        const { id } = await tx.gimnasio.create({ data: { responsableId: actor.identidadId, nombre: pedido.name, procedencia: procedencia as unknown as Prisma.InputJsonValue }, select: { id: true } });
        const [data] = await this.gimnasios(tx, { id });
        return { estadoHttp: 201, cuerpo: { data }, sujetoId: null, recurso: { tipo: GIMNASIO, id } };
      },
    });
  }

  // ─── API-MAQ-03 ────────────────────────────────────────────────────────────────────────────
  consultar(actor: ActorAutenticado, gymId: string, ctx: ContextoDeSolicitud): Promise<{ data: MaquinasDelGimnasio }> {
    return this.ejecutor.leer({
      operacion: 'API-MAQ-03',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: { tipo: GIMNASIO, id: gymId },
      lectura: async (tx) => {
        const id = await this.propio(tx, 'API-MAQ-03', actor, gymId, ctx);
        const [gimnasio] = await this.gimnasios(tx, { id });
        return { data: { ...gimnasio!, items: await this.maquinas(tx, { gimnasioId: id }) } };
      },
    });
  }

  // ─── API-MAQ-04 ────────────────────────────────────────────────────────────────────────────
  cambiarGimnasio(actor: ActorAutenticado, gymId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: GIMNASIO, id: gymId };
    return this.ejecutor.escribir({
      operacion: 'API-MAQ-04',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: CambiarGimnasioRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const id = await this.propio(tx, 'API-MAQ-04', actor, gymId, ctx, true);
        await tx.gimnasio.update({ where: { id }, data: { ...(pedido.name !== undefined ? { nombre: pedido.name } : {}), ...(pedido.floorPlanForScanners ? { planoParaQuienEscanea: EL_PLANO[pedido.floorPlanForScanners] } : {}) } });
        const [data] = await this.gimnasios(tx, { id });
        return { estadoHttp: 200, cuerpo: { data }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-MAQ-05 ────────────────────────────────────────────────────────────────────────────
  sumar(actor: ActorAutenticado, gymId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: GIMNASIO, id: gymId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-MAQ-05',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: SumarMaquinasRequestSchema,
      cuerpo,
      huellaExtra: { gymId },
      efecto: async (tx, pedido, procedencia) => {
        const gimnasioId = await this.propio(tx, 'API-MAQ-05', actor, gymId, ctx, true);
        if ((await tx.maquinaDeGimnasio.count({ where: { gimnasioId } })) + pedido.machines.length > TOPES_DE_LAS_MAQUINAS.porGimnasio) throw errores.validacionFallida([{ code: 'TOO_MANY_MACHINES', path: 'machines' }]);
        await this.exigirDeTodos(tx, pedido.machines.map((m) => m.exerciseIds), new Set(), (i, j) => `machines.${i}.exerciseIds.${j}`);
        const ids: string[] = [];
        for (const m of pedido.machines) {
          const { id } = await tx.maquinaDeGimnasio.create({
            data: {
              gimnasioId,
              codigo: codigoNuevo(),
              nombre: m.name,
              lugar: m.spot,
              procedencia: procedencia as unknown as Prisma.InputJsonValue,
              ejercicios: { create: m.exerciseIds.map((ejercicioId, orden) => ({ ejercicioId, orden })) },
            },
            select: { id: true },
          });
          ids.push(id);
        }
        const nuevas = new Map((await this.maquinas(tx, { id: { in: ids } })).map((m) => [m.machineId, m]));
        return { estadoHttp: 201, cuerpo: { data: ids.map((id) => nuevas.get(id)!) }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-MAQ-06 ────────────────────────────────────────────────────────────────────────────
  cambiar(actor: ActorAutenticado, gymId: string, machineId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: MAQUINA, id: machineId };
    return this.ejecutor.escribir({
      operacion: 'API-MAQ-06',
      casoDeUso: CASO_DE_USO,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: CambiarMaquinaRequestSchema,
      cuerpo,
      efecto: async (tx, pedido) => {
        const gimnasioId = await this.propio(tx, 'API-MAQ-06', actor, gymId, ctx, true);
        const actual = esUuid(machineId) ? await tx.maquinaDeGimnasio.findFirst({ where: { id: machineId, gimnasioId }, include: { ejercicios: true } }) : null;
        if (!actual) throw this.ejecutor.noRevelable({ operacion: 'API-MAQ-06', actorId: actor.identidadId, recurso }, ctx);
        const { name, spot, exerciseIds, state } = pedido;
        if (exerciseIds) {
          await this.exigirDeTodos(tx, [exerciseIds], new Set(actual.ejercicios.map((e) => e.ejercicioId)), (_, j) => `exerciseIds.${j}`);
          await tx.ejercicioDeMaquina.deleteMany({ where: { maquinaId: actual.id } });
        }
        await tx.maquinaDeGimnasio.update({
          where: { id: actual.id },
          data: {
            ...(name !== undefined ? { nombre: name } : {}),
            ...(spot !== undefined ? { lugar: spot } : {}),
            ...(state ? { retiradaEn: state === 'ACTIVE' ? null : (actual.retiradaEn ?? new Date()) } : {}),
            ...(exerciseIds ? { ejercicios: { create: exerciseIds.map((ejercicioId, orden) => ({ ejercicioId, orden })) } } : {}),
          },
        });
        const [data] = await this.maquinas(tx, { id: actual.id });
        return { estadoHttp: 200, cuerpo: { data }, sujetoId: null, recurso };
      },
    });
  }

  // ─── API-MAQ-07 ────────────────────────────────────────────────────────────────────────────
  async publica(code: string): Promise<MaquinaPublicaResponse> {
    this.exigirCodigo(code);
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.maquinaDeGimnasio.findUnique({ where: { codigo: code }, select: { id: true, codigo: true, nombre: true, lugar: true, retiradaEn: true, gimnasioId: true, gimnasio: { select: { nombre: true, planoParaQuienEscanea: true } } } });
      if (!m || m.retiradaEn) throw errores.recursoNoEncontrado();
      const ejercicios = (await this.ejerciciosDe(tx, [m.id])).get(m.id) ?? [];
      const ids = ejercicios.map((e) => e.exerciseId);
      const zonas = await zonasDeEjercicios(tx, ids);
      const imagenes = await imagenesDeEjercicios(tx, ids, null);
      // Con la misma regla que API-MAQ-11: si acá dice que sí, allá el plano está.
      const salon = m.gimnasio.planoParaQuienEscanea === 'A_LA_VISTA' ? await tx.salonDeGimnasio.findFirst({ where: { gimnasioId: m.gimnasioId, contenido: { path: ['eq'], array_contains: [{ maq: m.id }] } }, select: { contenido: true } }) : null;
      return {
        data: {
          code: m.codigo,
          name: m.nombre,
          spot: m.lugar,
          gym: { name: m.gimnasio.nombre },
          onFloorPlan: this.enElPlano(salon?.contenido, m.id) !== null,
          exercises: ejercicios.map((e) => {
            const imagen = imagenes.get(e.exerciseId)?.imagen ?? null;
            const rutas = imagen ? this.medios.rutasDelCatalogoDeTodos(imagen.mediaId) : null;
            return {
              ...e,
              muscleZones: zonas.get(e.exerciseId)?.zonas ?? [],
              image: imagen && rutas ? { altText: imagen.altText, authorship: imagen.authorship, thumbnail: rutas.thumbnail, large: rutas.large } : null,
            };
          }),
        },
      };
    });
  }

  // ─── API-MAQ-08 ────────────────────────────────────────────────────────────────────────────
  /** Sin auditoría, a propósito: un renglón por apertura, con su hora, diría más de quien entrena que la cuenta del día. */
  async contarApertura(code: string): Promise<void> {
    this.exigirCodigo(code);
    const sumadas = await conReintento(
      () => this.prisma.$executeRaw`
        INSERT INTO "apertura_de_maquina" ("maquina_id", "dia", "cantidad")
        SELECT m."id", (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date, 1 FROM "maquina_de_gimnasio" m WHERE m."codigo" = ${code} AND m."retirada_en" IS NULL
        ON CONFLICT ("maquina_id", "dia") DO UPDATE SET "cantidad" = "apertura_de_maquina"."cantidad" + 1`,
    );
    if (sumadas === 0) throw errores.recursoNoEncontrado();
  }

  // ─── API-MAQ-09 ────────────────────────────────────────────────────────────────────────────
  salon(actor: ActorAutenticado, gymId: string, ctx: ContextoDeSolicitud): Promise<{ data: SalonGuardado }> {
    return this.ejecutor.leer({
      operacion: 'API-MAQ-09',
      casoDeUso: CASO_DEL_SALON,
      actor,
      ctx,
      recursoIntentado: { tipo: SALON, id: gymId },
      lectura: async (tx) => {
        const gimnasioId = await this.propio(tx, 'API-MAQ-09', actor, gymId, ctx);
        const s = await tx.salonDeGimnasio.findUnique({ where: { gimnasioId } });
        if (!s) return { data: { version: SIN_SALON, savedAt: null, plan: null } };
        const plan = elSalonGuardado(s.contenido);
        if (!plan) {
          this.registro.error(`El salón del gimnasio ${gimnasioId} (${token(s.version)}) no cumple el contrato de esta versión.`);
          throw errores.salonIlegible();
        }
        return { data: { version: token(s.version), savedAt: s.momentoDeActualizacion.toISOString(), plan } };
      },
    });
  }

  // ─── API-MAQ-10 ────────────────────────────────────────────────────────────────────────────
  guardarSalon(actor: ActorAutenticado, gymId: string, cuerpo: unknown, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    const recurso = { tipo: SALON, id: gymId };
    return this.ejecutor.escribir({
      operacion: 'API-MAQ-10',
      casoDeUso: CASO_DEL_SALON,
      actor,
      ctx,
      recursoIntentado: recurso,
      esquema: GuardarSalonRequestSchema,
      cuerpo,
      efecto: async (tx, pedido, procedencia) => {
        // Con el gimnasio tomado, dos que guardan a la vez pasan de a uno: también si ninguno lo había guardado antes.
        const gimnasioId = await this.propio(tx, 'API-MAQ-10', actor, gymId, ctx, true);
        const plan = comoSeGuarda(pedido.plan);
        const hay = await tx.salonDeGimnasio.findUnique({ where: { gimnasioId } });
        const quedo = (s: { version: number; momentoDeActualizacion: Date }) => ({ estadoHttp: 200 as const, cuerpo: { data: { version: token(s.version), savedAt: s.momentoDeActualizacion.toISOString() } }, sujetoId: null, recurso });
        if (pedido.expectedVersion !== (hay ? token(hay.version) : SIN_SALON)) {
          // La respuesta se perdió y el pedido volvió: lo que se quiere guardar ya es lo que está.
          if (hay && isDeepStrictEqual(hay.contenido, plan)) return quedo(hay);
          throw errores.conflictoDeVersion();
        }
        const unidas = plan.eq.flatMap((q, i) => (q.maq ? [{ maq: q.maq, i }] : []));
        const suyas = new Set((await tx.maquinaDeGimnasio.findMany({ where: { gimnasioId, id: { in: unidas.map((u) => u.maq) } }, select: { id: true } })).map((m) => m.id));
        const ajenas = unidas.filter((u) => !suyas.has(u.maq));
        if (ajenas.length > 0) throw errores.validacionFallida(ajenas.slice(0, 20).map((u) => ({ code: 'MACHINE_REFERENCE_INVALID', path: `plan.eq.${u.i}.maq` })));
        const datos = { contenido: plan as unknown as Prisma.InputJsonValue, procedencia: procedencia as unknown as Prisma.InputJsonValue, momentoDeActualizacion: await momentoDeLaBase(tx) };
        if (!hay) return quedo(await tx.salonDeGimnasio.create({ data: { gimnasioId, ...datos } }));
        return quedo(await tx.salonDeGimnasio.update({ where: { gimnasioId }, data: { ...datos, version: hay.version + 1 } }));
      },
    });
  }

  // ─── API-MAQ-11 ────────────────────────────────────────────────────────────────────────────
  async dondeEsta(code: string): Promise<MaquinaEnElSalonResponse> {
    this.exigirCodigo(code);
    const m = await this.prisma.maquinaDeGimnasio.findUnique({ where: { codigo: code }, select: { id: true, retiradaEn: true, gimnasio: { select: { planoParaQuienEscanea: true, salon: { select: { contenido: true } } } } } });
    const ve = m && !m.retiradaEn && m.gimnasio.planoParaQuienEscanea === 'A_LA_VISTA' ? this.enElPlano(m.gimnasio.salon?.contenido, m.id) : null;
    if (!ve) throw errores.recursoNoEncontrado();
    return { data: { code, ...ve } };
  }

  // ─── Apoyo ─────────────────────────────────────────────────────────────────────────────────
  /** Lo que ve quien escanea. Un salón que no se puede leer es, para el público, uno donde la máquina no está. */
  private enElPlano(contenido: unknown, machineId: string): ReturnType<typeof loQueVeQuienEscanea> {
    const salon = contenido ? elSalonGuardado(contenido) : null;
    return salon ? loQueVeQuienEscanea(salon, machineId) : null;
  }

  private exigirCodigo(code: string): void {
    if (!CodigoDeMaquinaSchema.safeParse(code).success) throw errores.recursoNoEncontrado();
  }

  /** El gimnasio propio. Para cambiar algo suyo se lo bloquea: los topes y dos cambios a la vez se ordenan acá. */
  private async propio(tx: Tx, operacion: string, actor: ActorAutenticado, gymId: string, ctx: ContextoDeSolicitud, paraCambiar = false): Promise<string> {
    await exigirProfesionalDeEntrenamiento(tx, actor.identidadId);
    const g = esUuid(gymId) ? await tx.gimnasio.findFirst({ where: { id: gymId, responsableId: actor.identidadId }, select: { id: true } }) : null;
    if (!g) throw this.ejecutor.noRevelable({ operacion, actorId: actor.identidadId, recurso: { tipo: GIMNASIO, id: gymId } }, ctx);
    if (paraCambiar) await tx.$queryRaw`SELECT 1 AS "x" FROM "gimnasio" WHERE "id" = ${g.id}::uuid FOR NO KEY UPDATE`;
    return g.id;
  }

  /** Todos del catálogo de todos y disponibles; los que la máquina ya tenía se aceptan aunque se hayan retirado. */
  private async exigirDeTodos(tx: Tx, listas: readonly (readonly string[])[], yaEstaban: ReadonlySet<string>, ruta: (i: number, j: number) => string): Promise<void> {
    const ids = [...new Set(listas.flat().map((id) => id.toLowerCase()))].filter((id) => !yaEstaban.has(id));
    if (ids.length === 0) return;
    const filas = await tx.$queryRaw<{ id: string }[]>`
      SELECT e."id"::text AS "id" FROM "ejercicio_de_catalogo" e
        JOIN "version_de_ejercicio" v ON v."ejercicio_id" = e."id" AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")
       WHERE e."id" = ANY(${ids}::uuid[]) AND v."disponibilidad" = 'DISPONIBLE' AND e."procedencia" <> 'PROFESSIONAL_MANUAL' AND ${ejercicioVisible([], this.ofrece)}`;
    const valen = new Set(filas.map((f) => f.id));
    const issues = listas.flatMap((l, i) => l.flatMap((id, j) => (valen.has(id.toLowerCase()) || yaEstaban.has(id.toLowerCase()) ? [] : [{ code: 'EXERCISE_REFERENCE_INVALID', path: ruta(i, j) }])));
    if (issues.length > 0) throw new ErrorDeApi(422, CodigoDeError.EXERCISE_REFERENCE_INVALID, 'Un ejercicio no está en el catálogo de todos.', { issues: issues.slice(0, 20) });
  }

  private async gimnasios(tx: Tx, donde: Prisma.GimnasioWhereInput): Promise<Gimnasio[]> {
    const filas = await tx.gimnasio.findMany({ where: donde, orderBy: [{ momentoDeRegistro: 'asc' }, { id: 'asc' }], include: { _count: { select: { maquinas: { where: { retiradaEn: null } } } } } });
    return filas.map((g) => ({ gymId: g.id, name: g.nombre, machines: g._count.maquinas, floorPlanForScanners: g.planoParaQuienEscanea === 'A_LA_VISTA' ? ('VISIBLE' as const) : ('HIDDEN' as const), createdAt: g.momentoDeRegistro.toISOString() }));
  }

  /** Los ejercicios de cada máquina, con el nombre de hoy. */
  private async ejerciciosDe(tx: Tx, maquinas: readonly string[]): Promise<Map<string, { exerciseId: string; name: string }[]>> {
    const filas = await tx.$queryRaw<{ maquinaId: string; exerciseId: string; name: string }[]>`
      SELECT em."maquina_id"::text AS "maquinaId", em."ejercicio_id"::text AS "exerciseId", v."nombre" AS "name"
        FROM "ejercicio_de_maquina" em
        JOIN "version_de_ejercicio" v ON v."ejercicio_id" = em."ejercicio_id" AND NOT EXISTS (SELECT 1 FROM "version_de_ejercicio" s WHERE s."predecesora_id" = v."id")
       WHERE em."maquina_id" = ANY(${[...maquinas]}::uuid[]) ORDER BY em."orden", em."ejercicio_id"`;
    const r = new Map<string, { exerciseId: string; name: string }[]>();
    for (const { maquinaId, ...e } of filas) r.set(maquinaId, [...(r.get(maquinaId) ?? []), e]);
    return r;
  }

  private async maquinas(tx: Tx, donde: Prisma.MaquinaDeGimnasioWhereInput): Promise<Maquina[]> {
    const filas = await tx.maquinaDeGimnasio.findMany({ where: donde, orderBy: [{ momentoDeRegistro: 'asc' }, { nombre: 'asc' }, { id: 'asc' }] });
    const ids = filas.map((m) => m.id);
    const ejercicios = await this.ejerciciosDe(tx, ids);
    const sumas = await tx.$queryRaw<{ maquinaId: string; siete: number; treinta: number; total: number }[]>`
      SELECT a."maquina_id"::text AS "maquinaId", SUM(a."cantidad")::int AS "total",
             COALESCE(SUM(a."cantidad") FILTER (WHERE a."dia" > h."hoy" - 7), 0)::int AS "siete",
             COALESCE(SUM(a."cantidad") FILTER (WHERE a."dia" > h."hoy" - 30), 0)::int AS "treinta"
        FROM "apertura_de_maquina" a, (SELECT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date AS "hoy") h
       WHERE a."maquina_id" = ANY(${ids}::uuid[]) GROUP BY a."maquina_id"`;
    const cuentas = new Map(sumas.map((c) => [c.maquinaId, c]));
    return filas.map((m) => {
      const c = cuentas.get(m.id);
      return {
        machineId: m.id,
        code: m.codigo,
        name: m.nombre,
        spot: m.lugar,
        state: m.retiradaEn ? 'RETIRED' : 'ACTIVE',
        exercises: ejercicios.get(m.id) ?? [],
        openings: { last7Days: c?.siete ?? 0, last30Days: c?.treinta ?? 0, total: c?.total ?? 0 },
        createdAt: m.momentoDeRegistro.toISOString(),
      };
    });
  }
}
