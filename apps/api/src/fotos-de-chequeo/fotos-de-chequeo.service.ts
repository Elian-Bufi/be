import { Inject, Injectable } from '@nestjs/common';
import {
  CodigoDeError,
  CuerpoVacioSchema,
  FINALIDAD_DE_ALCANCE,
  GuardarChequeoRequestSchema,
  LIMITES_DE_FOTOS_DE_CHEQUEO,
  posesEnOrden,
  problemasDelChequeo,
  type ChequeoPropio,
  type ChequeosDeLaPersonaResponse,
  type FotoParaElProfesional,
  type FotosParaElProfesionalResponse,
  type MisFotosDeChequeoResponse,
} from '@be/domain';
import type { Prisma } from '@prisma/client';
import { DenegacionDelPdp, PdpService } from '../autorizacion/pdp.service';
import { fotosDeChequeoDe, fotosDeChequeoParaElProfesional, type Entorno } from '../config/entorno';
import { ENTORNO } from '../config/tokens';
import { exigirA3Vigente } from '../consentimiento/a3-del-titular';
import { nombresDe } from '../historia-anterior/autorizaciones';
import type { ContextoDeSolicitud } from '../http/contexto';
import { ErrorDeApi, errores } from '../http/errores';
import { sinParametrosDeQuery } from '../http/validacion';
import { ALMACEN_DE_MEDIOS, type AlmacenDeMedios } from '../medios/almacen-de-medios';
import { RutasFirmadas } from '../medios/rutas-firmadas';
import { fechaLocalEn } from '../nutricion/zona';
import { AuditoriaService } from '../plataforma/auditoria.service';
import { esUuid } from '../plataforma/ejecutor';
import type { ResultadoIdempotente } from '../plataforma/idempotencia.service';
import { momentoDeLaBase } from '../prisma/concurrencia';
import type { ActorAutenticado } from '../sesion/sesion.guard';
import { EjecutorDeFotosDeChequeo } from './ejecutor';
import {
  permisoActivo,
  permisosDeLaPersona,
  POSE_API,
  POSE_EN_LA_BASE,
  RECURSO_DE_LA_FOTO,
  RECURSO_DE_LAS_FOTOS,
  RECURSO_DEL_CHEQUEO,
  suprimirFotos,
  tomarLasFotos,
} from './persistencia';

type Tx = Prisma.TransactionClient;

/** La persona, sobre lo suyo (como su foto de comida, UC-P12); el profesional, al revisar (UC-P13). */
const DE_LA_PERSONA = 'UC-P12';
const DEL_PROFESIONAL = 'UC-P13';

/**
 * Con la función apagada (o un profesional sin ella), cada operación es el 404 de lo inexistente: nada nuevo se ve. Una
 * lectura apagada no deja fila en la auditoría (la APK nueva pregunta al abrir «Mi evolución», y no hay nada que
 * reconstruir); una escritura apagada, sí, con su motivo (`rechazarApagada`).
 */
const apagada = (): ErrorDeApi => new ErrorDeApi(404, CodigoDeError.RESOURCE_NOT_FOUND, 'Recurso no encontrado.');
const MOTIVO_APAGADA = 'FOTOS_DE_CHEQUEO_APAGADAS';

/** La fecha civil de un chequeo (columna `date`). */
const fechaDe = (d: Date): string => d.toISOString().slice(0, 10);

/** Lo que se lee de una foto viva, para firmar sus rutas. */
interface FotoViva {
  readonly id: string;
  readonly pose: keyof typeof POSE_API;
  readonly medioId: string;
  readonly ancho: number;
  readonly alto: number;
}

/**
 * API-FCH-01 a 06 — las fotos de chequeo (DL-235, ratificada por Dirección el 2026-12-10; RF-INF-08 y 09, RN-INF-04 y 06, RNF-INF-04 y 05). Lo que
 * garantiza este servicio, con la base detrás (migración 20261207120100):
 * - **subirlas es MED** (API-MED-01 con CHECK_IN_PHOTO y API-MED-02): la misma conversión a WebP sin metadatos, la misma
 *   miniatura, el mismo almacenamiento privado. Acá se agrupan en un chequeo con su fecha (API-FCH-02);
 * - **privadas:** cada foto sale solo por una ruta firmada de 15 minutos, sin caché (API-MED-04), y cada ruta firmada queda
 *   en la auditoría, una por foto (la de la persona y la del profesional);
 * - **quién las ve:** la persona, con su A3; un profesional, solo con el permiso propio de las fotos ACTIVO (API-CMP-02,
 *   CHECK_IN_PHOTOS) y el PDP de siempre (`decidirAlgunAlcanceEnTransaccion`: vínculo aceptado, ni en pausa ni terminado,
 *   B2, las cuentas y el A3). Sin el permiso, el mismo 404 que lo inexistente, con la decisión denegada registrada en la
 *   dimensión del consentimiento (la persona puede saber quién intentó);
 * - **retirar corta en el acto:** el permiso, la lectura y el borrado toman el cerrojo de las fotos de la persona
 *   (`tomarLasFotos`), así que lo que empieza después de un retiro o de un borrado ya no ve nada;
 * - **borrar es de verdad:** API-FCH-03 y 04 suprimen el medio (se borran sus bytes, su miniatura y cualquier original) y
 *   dejan la fila de la foto con su momento: una revisión que la citó recibe WITHDRAWN («foto retirada»);
 * - **nada sale por otro lado:** ninguna operación publica una novedad ni manda un aviso o un correo, y ninguna foto va a
 *   una IA (legajo §23).
 */
@Injectable()
export class FotosDeChequeoService {
  constructor(
    private readonly ejecutor: EjecutorDeFotosDeChequeo,
    private readonly pdp: PdpService,
    private readonly auditoria: AuditoriaService,
    private readonly rutas: RutasFirmadas,
    @Inject(ALMACEN_DE_MEDIOS) private readonly almacen: AlmacenDeMedios,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  // ─── API-FCH-01 · lo de la persona ───────────────────────────────────────────────────────────
  mias(actor: ActorAutenticado, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<MisFotosDeChequeoResponse> {
    return this.ejecutor.leer({
      operacion: 'API-FCH-01',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        if (!fotosDeChequeoDe(this.entorno).activas) throw apagada();
        sinParametrosDeQuery(query);
        const personaId = actor.identidadId;
        // Las fotos del cuerpo son un dato de salud: sin A3 vigente, 403 (08:406). Borrarlas no lo pide.
        await exigirA3Vigente(tx, personaId);
        await tomarLasFotos(tx, personaId, 'leer');
        const vence = this.rutas.vencimiento('LECTURA');
        // Revisión del PR 381: sin tope, para que pueda ver y borrar también los más viejos.
        const chequeos = await this.chequeosVivos(tx, personaId, 'desc', { tope: false });
        const checkIns = chequeos.map((c) => this.chequeoPropio(c, vence));
        // Las rutas firmadas de lo propio quedan en la auditoría en una fila por lectura (las del profesional, una por foto).
        if (checkIns.length > 0) {
          await this.auditoria.registrar(
            { operacion: 'API-FCH-01', resultado: 'EXITO', motivo: 'RUTAS_FIRMADAS', actorId: personaId, sujetoId: personaId, recursoTipo: RECURSO_DE_LAS_FOTOS, recursoId: personaId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
            tx,
          );
        }
        return {
          data: {
            today: fechaLocalEn(await momentoDeLaBase(tx)),
            checkIns,
            expiresAt: vence.toISOString(),
            sharedWith: await this.conQuienesLasComparte(tx, personaId),
          },
        };
      },
    });
  }

  // ─── API-FCH-02 · un chequeo nuevo ──────────────────────────────────────────────────────────
  guardar(actor: ActorAutenticado, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    if (!fotosDeChequeoDe(this.entorno).activas) return this.rechazarApagada('API-FCH-02', actor, ctx);
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-FCH-02',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: null,
      clave,
      esquema: GuardarChequeoRequestSchema,
      cuerpo,
      huellaExtra: {},
      efecto: async (tx, pedido, procedencia) => {
        const personaId = actor.identidadId;
        await exigirA3Vigente(tx, personaId, { bloquear: true });
        await tomarLasFotos(tx, personaId, 'escribir');
        const momento = await momentoDeLaBase(tx);
        const problemas = problemasDelChequeo(pedido, fechaLocalEn(momento));
        if (problemas.length > 0) throw errores.validacionFallida(problemas);
        // Cada foto: un medio propio, disponible, de esta finalidad y que ningún chequeo usa. Con el cerrojo de cada medio,
        // el mismo que toma el barrido de las sueltas: una foto no se suprime mientras se la agrega.
        const ids = pedido.photos.map((f) => f.mediaId.toLowerCase());
        const validos = ids.filter(esUuid);
        const libres = validos.length
          ? await tx.$queryRaw<{ id: string }[]>`
              SELECT m."id"::text AS "id" FROM "medio" m
               WHERE m."id" = ANY(${validos}::uuid[]) AND m."propietario_id" = ${personaId}::uuid AND m."finalidad" = 'FOTO_DE_CHEQUEO'
                 AND m."estado" = 'DISPONIBLE' AND NOT EXISTS (SELECT 1 FROM "foto_de_chequeo" f WHERE f."medio_id" = m."id")
               ORDER BY m."id" FOR NO KEY UPDATE OF m`
          : [];
        const ok = new Set(libres.map((m) => m.id));
        const invalidos = ids.flatMap((id, i) => (ok.has(id) ? [] : [{ code: 'MEDIA_REFERENCE_INVALID', path: `photos[${i}].mediaId` }]));
        if (invalidos.length > 0) throw errores.validacionFallida(invalidos);
        const chequeo = await tx.chequeoCorporal.create({
          data: { asesoradoId: personaId, fecha: new Date(`${pedido.takenOn}T00:00:00.000Z`), procedencia: procedencia as unknown as Prisma.InputJsonValue },
        });
        for (const f of posesEnOrden(pedido.photos)) {
          await tx.fotoDeChequeo.create({ data: { chequeoId: chequeo.id, pose: POSE_EN_LA_BASE[f.pose], medioId: f.mediaId.toLowerCase() } });
        }
        const [vivo] = await this.chequeosVivos(tx, personaId, 'desc', { soloId: chequeo.id });
        if (!vivo) throw errores.interno();
        const vence = this.rutas.vencimiento('LECTURA');
        await this.auditarRutas(tx, 'API-FCH-02', personaId, personaId, vivo.fotos.map((f) => f.id), ctx);
        return { estadoHttp: 201, cuerpo: { data: { checkIn: this.chequeoPropio(vivo, vence), expiresAt: vence.toISOString() } }, sujetoId: personaId, recurso: { tipo: RECURSO_DEL_CHEQUEO, id: chequeo.id } };
      },
    });
  }

  // ─── API-FCH-03 · borrar un chequeo ─────────────────────────────────────────────────────────
  borrarChequeo(actor: ActorAutenticado, chequeoId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    if (!fotosDeChequeoDe(this.entorno).activas) return this.rechazarApagada('API-FCH-03', actor, ctx);
    const recurso = { tipo: RECURSO_DEL_CHEQUEO, id: chequeoId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-FCH-03',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: CuerpoVacioSchema,
      cuerpo,
      huellaExtra: { chequeoId },
      efecto: async (tx) => {
        const personaId = actor.identidadId;
        await tomarLasFotos(tx, personaId, 'escribir');
        const chequeo = esUuid(chequeoId) ? await tx.chequeoCorporal.findFirst({ where: { id: chequeoId.toLowerCase(), asesoradoId: personaId }, include: { fotos: true } }) : null;
        // Uno ajeno o inexistente: el mismo 404.
        if (!chequeo) throw this.ejecutor.noRevelable({ operacion: 'API-FCH-03', actorId: personaId, recurso }, ctx);
        const momento = await momentoDeLaBase(tx);
        const suprimidas = await suprimirFotos(
          tx,
          this.almacen,
          chequeo.fotos.filter((f) => f.momentoDeSupresion === null).map((f) => f.id),
          { sujetoId: personaId, motivo: 'PEDIDO_DEL_TITULAR', fundamento: '08:451 · supresión a pedido del titular de un chequeo y sus fotos (DL-235)', ejecutor: 'API-FCH-03' },
          momento,
        );
        const despues = await tx.chequeoCorporal.findUniqueOrThrow({ where: { id: chequeo.id }, select: { momentoDeSupresion: true } });
        const borrado = despues.momentoDeSupresion ?? momento;
        return { estadoHttp: 200, cuerpo: { data: { checkInId: chequeo.id, deletedPhotos: suprimidas.length, deletedAt: borrado.toISOString() } }, sujetoId: personaId, recurso: { tipo: RECURSO_DEL_CHEQUEO, id: chequeo.id } };
      },
    });
  }

  // ─── API-FCH-04 · borrar una foto ───────────────────────────────────────────────────────────
  borrarFoto(actor: ActorAutenticado, chequeoId: string, fotoId: string, cuerpo: unknown, clave: string | undefined, ctx: ContextoDeSolicitud): Promise<ResultadoIdempotente> {
    if (!fotosDeChequeoDe(this.entorno).activas) return this.rechazarApagada('API-FCH-04', actor, ctx);
    const recurso = { tipo: RECURSO_DE_LA_FOTO, id: fotoId };
    return this.ejecutor.escribirIdempotente({
      operacion: 'API-FCH-04',
      casoDeUso: DE_LA_PERSONA,
      actor,
      ctx,
      recursoIntentado: recurso,
      clave,
      esquema: CuerpoVacioSchema,
      cuerpo,
      huellaExtra: { chequeoId, fotoId },
      efecto: async (tx) => {
        const personaId = actor.identidadId;
        await tomarLasFotos(tx, personaId, 'escribir');
        const foto =
          esUuid(chequeoId) && esUuid(fotoId)
            ? await tx.fotoDeChequeo.findFirst({ where: { id: fotoId.toLowerCase(), chequeoId: chequeoId.toLowerCase(), chequeo: { asesoradoId: personaId } } })
            : null;
        if (!foto) throw this.ejecutor.noRevelable({ operacion: 'API-FCH-04', actorId: personaId, recurso }, ctx);
        const momento = await momentoDeLaBase(tx);
        if (foto.momentoDeSupresion === null) {
          await suprimirFotos(tx, this.almacen, [foto.id], { sujetoId: personaId, motivo: 'PEDIDO_DEL_TITULAR', fundamento: '08:451 · supresión a pedido del titular de una foto de chequeo (DL-235)', ejecutor: 'API-FCH-04' }, momento);
        }
        const [ahora, chequeo] = await Promise.all([
          tx.fotoDeChequeo.findUniqueOrThrow({ where: { id: foto.id }, select: { momentoDeSupresion: true } }),
          tx.chequeoCorporal.findUniqueOrThrow({ where: { id: foto.chequeoId }, select: { momentoDeSupresion: true } }),
        ]);
        return {
          estadoHttp: 200,
          cuerpo: { data: { checkInId: foto.chequeoId, photoId: foto.id, deletedAt: (ahora.momentoDeSupresion ?? momento).toISOString(), checkInDeleted: chequeo.momentoDeSupresion !== null } },
          sujetoId: personaId,
          recurso: { tipo: RECURSO_DE_LA_FOTO, id: foto.id },
        };
      },
    });
  }

  // ─── API-FCH-05 · lo que puede comparar el profesional ──────────────────────────────────────
  deLaPersona(actor: ActorAutenticado, adviseeId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<ChequeosDeLaPersonaResponse> {
    const recurso = { tipo: RECURSO_DE_LAS_FOTOS, id: adviseeId };
    return this.ejecutor.leer({
      operacion: 'API-FCH-05',
      casoDeUso: DEL_PROFESIONAL,
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        sinParametrosDeQuery(query);
        const { personaId, desde } = await this.decidirElProfesional(tx, 'API-FCH-05', actor, adviseeId, ctx);
        // Los más nuevos (hasta el tope), de la fecha más vieja a la más nueva.
        const chequeos = await this.chequeosVivos(tx, personaId, 'asc', { tope: true });
        // La lectura del profesional queda en la auditoría (además de las decisiones del PDP): qué fechas y poses vio.
        await this.auditoria.registrar(
          { operacion: 'API-FCH-05', resultado: 'EXITO', actorId: actor.identidadId, sujetoId: personaId, recursoTipo: RECURSO_DE_LAS_FOTOS, recursoId: personaId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
          tx,
        );
        return {
          data: {
            sharedSince: desde.toISOString(),
            checkIns: chequeos.map((c) => ({ checkInId: c.id, takenOn: fechaDe(c.fecha), photos: c.fotos.map((f) => ({ photoId: f.id, pose: POSE_API[f.pose] })) })),
          },
        };
      },
    });
  }

  // ─── API-FCH-06 · las fotos que va a mirar ──────────────────────────────────────────────────
  paraMirar(actor: ActorAutenticado, adviseeId: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<FotosParaElProfesionalResponse> {
    const recurso = { tipo: RECURSO_DE_LAS_FOTOS, id: adviseeId };
    return this.ejecutor.leer({
      operacion: 'API-FCH-06',
      casoDeUso: DEL_PROFESIONAL,
      actor,
      ctx,
      recursoIntentado: recurso,
      lectura: async (tx) => {
        const pedidas = leerLasFotosPedidas(query);
        const { personaId } = await this.decidirElProfesional(tx, 'API-FCH-06', actor, adviseeId, ctx);
        const filas = await tx.fotoDeChequeo.findMany({
          where: { id: { in: pedidas.filter(esUuid) }, momentoDeSupresion: null, chequeo: { asesoradoId: personaId, momentoDeSupresion: null }, medio: { estado: 'DISPONIBLE' } },
          select: { id: true, pose: true, medioId: true, chequeo: { select: { fecha: true } }, medio: { select: { anchoProcesado: true, altoProcesado: true } } },
        });
        const porId = new Map(filas.map((f) => [f.id, f] as const));
        const vence = this.rutas.vencimiento('LECTURA');
        const photos: FotoParaElProfesional[] = pedidas.map((id) => {
          const f = porId.get(id);
          // Borrada, de otra persona o inexistente: retirada, sin más datos (RN-INF-04: nunca se reemplaza por otra).
          if (!f || !f.medio.anchoProcesado || !f.medio.altoProcesado) return { photoId: id, status: 'WITHDRAWN' as const };
          // Revisión del PR 381: rutas que no son al portador (API-FCH-07): de este profesional y opacas.
          const rutas = this.rutasDelProfesional(f.id, actor.identidadId, personaId, vence);
          return { photoId: f.id, status: 'AVAILABLE' as const, pose: POSE_API[f.pose], takenOn: fechaDe(f.chequeo.fecha), width: f.medio.anchoProcesado, height: f.medio.altoProcesado, image: rutas.image, thumbnail: rutas.thumbnail };
        });
        // Cada foto servida, en la auditoría: una fila por foto, con la persona como sujeto (RNF-INF-05).
        await this.auditarRutas(tx, 'API-FCH-06', actor.identidadId, personaId, photos.filter((p) => p.status === 'AVAILABLE').map((p) => p.photoId), ctx);
        return { data: { photos, expiresAt: vence.toISOString() } };
      },
    });
  }

  // ─── API-FCH-07 · los bytes de una foto, para el profesional ─────────────────────────────────
  /**
   * Revisión del PR 381 (regla 6: dejar de compartir corta en el acto). La ruta de API-FCH-06 no es al portador: la
   * firma lleva el profesional, la persona, la foto y la variante, y servirla exige la sesión de **ese** profesional y
   * **vuelve a decidir** el acceso: el interruptor, el PDP (vínculo aceptado, ni en pausa ni terminado, B2, cuentas, A3) y el
   * permiso propio ACTIVO, con el cerrojo compartido de las fotos. Un retiro, una pausa o un borrado cortan la próxima
   * entrega, aunque la ruta no haya vencido. Cada entrega queda en la auditoría. Sin caché (no-store).
   */
  contenidoParaElProfesional(actor: ActorAutenticado, adviseeId: string, token: string, query: Record<string, unknown>, ctx: ContextoDeSolicitud): Promise<{ readonly bytes: Buffer; readonly tipo: 'image/webp' | 'image/jpeg' }> {
    return this.ejecutor.leer({
      operacion: 'API-FCH-07',
      casoDeUso: DEL_PROFESIONAL,
      actor,
      ctx,
      recursoIntentado: null,
      lectura: async (tx) => {
        sinParametrosDeQuery(query);
        const ruta = this.rutas.verificarFotoParaElProfesional(token);
        // Vencida, alterada, de otro profesional o de otra persona: el mismo 404 que lo inexistente.
        if (!ruta || ruta.profesionalId !== actor.identidadId || !esUuid(adviseeId) || ruta.personaId !== adviseeId.toLowerCase()) {
          throw this.ejecutor.noRevelable({ operacion: 'API-FCH-07', actorId: actor.identidadId, recurso: ruta ? { tipo: RECURSO_DE_LA_FOTO, id: ruta.fotoId } : null }, ctx);
        }
        const { personaId } = await this.decidirElProfesional(tx, 'API-FCH-07', actor, adviseeId, ctx);
        const foto = await tx.fotoDeChequeo.findFirst({
          where: { id: ruta.fotoId, momentoDeSupresion: null, chequeo: { asesoradoId: personaId, momentoDeSupresion: null }, medio: { estado: 'DISPONIBLE' } },
          select: { id: true, medioId: true, medio: { select: { tipoProcesado: true } } },
        });
        if (!foto) throw this.ejecutor.noRevelable({ operacion: 'API-FCH-07', actorId: actor.identidadId, recurso: { tipo: RECURSO_DE_LA_FOTO, id: ruta.fotoId } }, ctx);
        const miniatura = ruta.variante === 'thumbnail' ? await this.almacen.leerVariante(tx, foto.medioId, 'MINIATURA') : null;
        const bytes = miniatura ?? (await this.almacen.leer(tx, foto.medioId));
        if (!bytes) throw this.ejecutor.noRevelable({ operacion: 'API-FCH-07', actorId: actor.identidadId, recurso: { tipo: RECURSO_DE_LA_FOTO, id: foto.id } }, ctx);
        // Cada entrega, en la auditoría: quién, de quién y qué foto (RNF-INF-05).
        await this.auditoria.registrar(
          { operacion: 'API-FCH-07', resultado: 'EXITO', motivo: 'FOTO_ENTREGADA', actorId: actor.identidadId, sujetoId: personaId, recursoTipo: RECURSO_DE_LA_FOTO, recursoId: foto.id, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion },
          tx,
        );
        return { bytes, tipo: miniatura || foto.medio.tipoProcesado === 'image/webp' ? ('image/webp' as const) : ('image/jpeg' as const) };
      },
    });
  }

  // ─── Piezas comunes ──────────────────────────────────────────────────────────────────────────

  /**
   * El profesional y la persona: la función prendida para él, el PDP en algún área (que registra cada decisión) y el permiso
   * propio de las fotos ACTIVO, con el cerrojo compartido de las fotos (un retiro en curso termina antes). Sin el permiso, la
   * denegación queda registrada en la dimensión del consentimiento y responde el mismo 404 que lo inexistente.
   */
  private async decidirElProfesional(tx: Tx, operacion: string, actor: ActorAutenticado, adviseeId: string, ctx: ContextoDeSolicitud): Promise<{ readonly personaId: string; readonly desde: Date }> {
    const yo = actor.identidadId;
    if (!fotosDeChequeoParaElProfesional(this.entorno, yo)) throw apagada();
    if (!esUuid(adviseeId)) throw this.ejecutor.noRevelable({ operacion, actorId: yo, recurso: null }, ctx);
    const personaId = adviseeId.toLowerCase();
    await this.pdp.decidirAlgunAlcanceEnTransaccion(tx, { operacion, actorDeLaDecision: yo, profesionalId: yo, titularId: personaId, recurso: { tipo: RECURSO_DE_LAS_FOTOS, id: personaId } }, ctx);
    await tomarLasFotos(tx, personaId, 'leer');
    const permiso = await permisoActivo(tx, personaId, yo);
    if (!permiso) {
      throw new DenegacionDelPdp({
        operacion,
        resultado: 'DENEGADA',
        actorId: yo,
        sujetoId: personaId,
        alcance: 'ANTROPOMETRIA',
        finalidad: FINALIDAD_DE_ALCANCE.ANTROPOMETRIA,
        dimensionesDesfavorables: ['CONSENTIMIENTO'],
        recursoTipo: RECURSO_DE_LAS_FOTOS,
        recursoId: personaId,
        superficie: ctx.superficie,
        requestId: ctx.requestId,
        momentoDeOcurrencia: new Date(),
      });
    }
    return { personaId, desde: permiso.desde };
  }

  /**
   * Los chequeos con alguna foto viva, con sus fotos vivas en el orden de las poses. Revisión del PR 381: el tope (`tope`)
   * se corta siempre del lado de los más nuevos (se ordena del más nuevo al más viejo antes de cortar) y después se dan
   * en el orden pedido; sin tope, todos (lo de la persona, que tiene que poder ver y borrar también los más viejos).
   */
  private async chequeosVivos(tx: Tx, personaId: string, orden: 'asc' | 'desc', opciones: { readonly tope?: boolean; readonly soloId?: string } = {}) {
    const { tope = true, soloId } = opciones;
    const filas = await tx.chequeoCorporal.findMany({
      where: { asesoradoId: personaId, momentoDeSupresion: null, ...(soloId ? { id: soloId } : {}) },
      orderBy: [{ fecha: 'desc' }, { momentoDeRegistro: 'desc' }, { id: 'desc' }],
      ...(tope ? { take: LIMITES_DE_FOTOS_DE_CHEQUEO.chequeosPorLectura } : {}),
      select: {
        id: true,
        fecha: true,
        momentoDeRegistro: true,
        fotos: { where: { momentoDeSupresion: null, medio: { estado: 'DISPONIBLE' } }, select: { id: true, pose: true, medioId: true, medio: { select: { anchoProcesado: true, altoProcesado: true } } } },
      },
    });
    if (orden === 'asc') filas.reverse();
    return filas
      .map((c) => ({
        id: c.id,
        fecha: c.fecha,
        momentoDeRegistro: c.momentoDeRegistro,
        fotos: posesEnOrden(c.fotos.map((f) => ({ ...f, pose: POSE_API[f.pose] }))).map((f): FotoViva => ({ id: f.id, pose: POSE_EN_LA_BASE[f.pose], medioId: f.medioId, ancho: f.medio.anchoProcesado ?? 0, alto: f.medio.altoProcesado ?? 0 })),
      }))
      .filter((c) => c.fotos.length > 0);
  }

  private chequeoPropio(c: { readonly id: string; readonly fecha: Date; readonly momentoDeRegistro: Date; readonly fotos: readonly FotoViva[] }, vence: Date): ChequeoPropio {
    return {
      checkInId: c.id,
      takenOn: fechaDe(c.fecha),
      recordedAt: c.momentoDeRegistro.toISOString(),
      photos: c.fotos.map((f) => ({ photoId: f.id, pose: POSE_API[f.pose], mediaId: f.medioId, width: Math.max(1, f.ancho), height: Math.max(1, f.alto), ...this.rutasDe(f.medioId, vence) })),
    };
  }

  /** API-FCH-07: las dos rutas de una foto para un profesional, opacas y de él solo. 15 minutos, sin caché. */
  private rutasDelProfesional(fotoId: string, profesionalId: string, personaId: string, vence: Date): { readonly image: string; readonly thumbnail: string } {
    const ruta = (variante: 'large' | 'thumbnail') => `/advisees/${personaId}/check-in-photos/content/${this.rutas.firmarFotoParaElProfesional({ fotoId, profesionalId, personaId, variante, vence })}`;
    return { image: ruta('large'), thumbnail: ruta('thumbnail') };
  }

  /** Las dos rutas firmadas de una foto (API-MED-04): lo guardado y la miniatura. Privadas: 15 minutos y sin caché. */
  private rutasDe(medioId: string, vence: Date): { readonly image: string; readonly thumbnail: string } {
    return {
      image: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'large' })}`,
      thumbnail: `/media/content/${this.rutas.firmar(medioId, 'LECTURA', vence, { variante: 'thumbnail' })}`,
    };
  }

  /** Cada ruta firmada, una fila de auditoría por foto, en la transacción de la lectura. */
  private auditarRutas(tx: Tx, operacion: string, actorId: string, sujetoId: string, fotoIds: readonly string[], ctx: ContextoDeSolicitud): Promise<void> {
    return this.auditoria.registrarVarias(
      fotoIds.map((id) => ({ operacion, resultado: 'EXITO' as const, motivo: 'RUTA_FIRMADA', actorId, sujetoId, recursoTipo: RECURSO_DE_LA_FOTO, recursoId: id, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion })),
      tx,
    );
  }

  /** Los profesionales con los que hoy las comparte: el permiso ACTIVO y algún componente de su vínculo sin terminar. */
  private async conQuienesLasComparte(tx: Tx, personaId: string): Promise<MisFotosDeChequeoResponse['data']['sharedWith']> {
    const activos = [...(await permisosDeLaPersona(tx, personaId)).entries()].filter(([, p]) => p.fila.estado === 'ACTIVA');
    if (activos.length === 0) return [];
    const vivos = await tx.alcanceDeVinculo.findMany({ where: { vinculo: { asesoradoId: personaId, profesionalId: { in: activos.map(([id]) => id) } }, estado: { not: 'FINALIZADO' } }, select: { vinculo: { select: { profesionalId: true } } } });
    const conVinculo = new Set(vivos.map((v) => v.vinculo.profesionalId));
    const quienes = activos.filter(([id]) => conVinculo.has(id));
    const nombres = await nombresDe(tx, quienes.map(([id]) => id));
    return quienes.map(([id, p]) => ({ professional: { identityId: id, displayName: nombres.get(id) ?? 'Profesional' }, since: p.desde.toISOString() }));
  }

  /** Una escritura con la función apagada: el 404 de lo inexistente, auditado como rechazo con su motivo. */
  private async rechazarApagada(operacion: string, actor: ActorAutenticado, ctx: ContextoDeSolicitud): Promise<never> {
    await this.auditoria.registrar({ operacion, resultado: 'RECHAZO', motivo: MOTIVO_APAGADA, actorId: actor.identidadId, superficie: ctx.superficie, requestId: ctx.requestId, momentoDeOcurrencia: ctx.momentoDeRecepcion });
    throw apagada();
  }
}

/**
 * API-FCH-06 · `photoIds`, de 1 a 12 identificadores separados por comas, sin repetir (en el orden pedido). Otro parámetro,
 * o más de 12, es 400 INVALID_REQUEST. Un id que no tiene la forma de un uuid no es un error: es una foto que no existe
 * (WITHDRAWN), como cualquier otra.
 */
function leerLasFotosPedidas(query: Record<string, unknown>): string[] {
  const { photoIds, ...resto } = query ?? {};
  sinParametrosDeQuery(resto);
  if (typeof photoIds !== 'string' || photoIds.trim() === '') throw errores.solicitudInvalida([{ code: 'REQUIRED', path: 'photoIds' }]);
  const ids = [...new Set(photoIds.split(',').map((x) => x.trim().toLowerCase()).filter((x) => x.length > 0))];
  if (ids.length === 0 || ids.length > LIMITES_DE_FOTOS_DE_CHEQUEO.fotosPorAcceso || ids.some((x) => x.length > 64)) throw errores.solicitudInvalida([{ code: 'INVALID_VALUE', path: 'photoIds' }]);
  return ids;
}
